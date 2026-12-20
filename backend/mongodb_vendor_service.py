"""Layanan CRUD langsung untuk koleksi ``vendors`` di MongoDB Atlas.

Mendukung dua mode otomatis:
- Mode LIVE (saat MONGODB_URI terkonfigurasi & tidak dipaksa simulasi):
  membaca, menambah (beserta GeoJSON 2dsphere + embedding 384-dim FastEmbed),
  memperbarui, dan menghapus langsung pada koleksi ``vendors`` di MongoDB Atlas.
- Mode SIMULASI (saat pengujian terisolasi / tanpa MongoDB):
  memakai penyimpanan in-memory dengan kontrak JSON 100% identik agar test
  suite tidak pernah menyentuh MongoDB Atlas produksi.
"""

from __future__ import annotations

import asyncio
import logging
import math
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import HTTPException, status as http_status

try:
    from backend.orchestrator_bridge import _SIMULATION_CATALOG, detect_orchestrator_mode
except ImportError:
    from orchestrator_bridge import _SIMULATION_CATALOG, detect_orchestrator_mode

logger = logging.getLogger(__name__)

_EMBEDDER_INSTANCE: Any = None
_SIM_STORE: list[dict[str, Any]] | None = None


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _normalize_store_name(value: Any) -> str:
    return " ".join(str(value or "").strip().lower().split())


def _normalize_url_key(value: Any) -> str:
    return str(value or "").strip().lower().rstrip("/")


def _use_live_mongodb() -> bool:
    return detect_orchestrator_mode() == "live"


def _init_sim_store() -> list[dict[str, Any]]:
    global _SIM_STORE
    if _SIM_STORE is None:
        _SIM_STORE = [
            {
                "id": item["vendor_id"],
                "keyword": item["category"],
                "nama_toko": item["name"],
                "tipe_toko": f"Grosir {item['category'].title()}",
                "keakuratan": 1.0,
                "jarak": None,
                "review": item["rating"],
                "review_count": item["review_count"],
                "review_user": [],
                "jam_buka": "08:00 - 17:00",
                "website": item["website"],
                "telephone": item["phone"],
                "link_gmaps": f"https://www.google.com/maps/search/?api=1&query={item['lat']},{item['lon']}",
                "place_id": None,
                "source": "internal_db",
                "origin_source": "internal_db",
                "location": {
                    "latitude": item["lat"],
                    "longitude": item["lon"],
                    "geo": {"type": "Point", "coordinates": [item["lon"], item["lat"]]},
                    "address": item["address"],
                    "city": "Surabaya" if "Surabaya" in item["address"] else "Bandung",
                    "district_name": None,
                    "district_code": None,
                },
                "updated_at": _utcnow().isoformat(),
            }
            for item in _SIMULATION_CATALOG
        ]
    return _SIM_STORE


def reset_simulation_vendor_store() -> None:
    """Helper pengujian untuk mereset store simulasi."""
    global _SIM_STORE
    _SIM_STORE = None


def _build_embedding_text(doc: dict[str, Any]) -> str:
    parts = [
        f"Kategori: {doc.get('keyword') or ''}",
        f"Nama Toko: {doc.get('nama_toko') or ''}",
        f"Tipe Toko: {doc.get('tipe_toko') or ''}",
    ]
    reviews = doc.get("review_user") or []
    if isinstance(reviews, list):
        snippets = [
            str(r.get("isi_review") or r.get("text") or "").strip()
            for r in reviews[:5]
            if isinstance(r, dict) and (r.get("isi_review") or r.get("text"))
        ]
        if snippets:
            parts.append("Ulasan Pelanggan: " + " | ".join(snippets))
    return "\n".join(parts)


async def _compute_embedding(text: str) -> Optional[list[float]]:
    """Hitung vektor embedding 384-dim memakai singleton FastEmbed yang sama dengan orchestrator."""
    global _EMBEDDER_INSTANCE
    try:
        embedder = _EMBEDDER_INSTANCE
        if embedder is None:
            try:
                from app.graph.deps import get_default_dependencies  # type: ignore

                embedder = get_default_dependencies().embedding_service
            except Exception:  # noqa: BLE001
                embedder = None

        if embedder is None:
            from app.config import get_settings  # type: ignore
            from app.services.retrieval_service import FastEmbedQueryEmbedder  # type: ignore

            settings = get_settings()
            embedder = FastEmbedQueryEmbedder(model_name=settings.embedding_model)

        _EMBEDDER_INSTANCE = embedder

        vec = await asyncio.wait_for(embedder.embed_query(text), timeout=25.0)
        norm = math.sqrt(sum(x * x for x in vec))
        if norm > 0:
            vec = [float(x / norm) for x in vec]
        return vec
    except asyncio.TimeoutError:
        logger.warning("Pembuatan embedding FastEmbed melebihi 25 detik; vendor tetap disimpan tanpa embedding.")
        return None
    except Exception as exc:  # noqa: BLE001
        logger.warning("Gagal membuat embedding FastEmbed untuk vendor baru (%s).", type(exc).__name__)
        return None


def _serialize_vendor_doc(doc: dict[str, Any]) -> dict[str, Any]:
    loc = doc.get("location") or {}
    updated = doc.get("updated_at")
    if isinstance(updated, datetime):
        updated = updated.isoformat()
    origin_source = doc.get("origin_source") or doc.get("source") or "internal_db"
    return {
        "id": str(doc.get("id") or ""),
        "keyword": str(doc.get("keyword") or "").lower(),
        "nama_toko": str(doc.get("nama_toko") or ""),
        "tipe_toko": doc.get("tipe_toko"),
        "keakuratan": doc.get("keakuratan"),
        "review": doc.get("review"),
        "review_count": doc.get("review_count"),
        "jam_buka": doc.get("jam_buka"),
        "website": doc.get("website"),
        "telephone": doc.get("telephone"),
        "link_gmaps": doc.get("link_gmaps"),
        "place_id": doc.get("place_id"),
        "source": doc.get("source") or "internal_db",
        "origin_source": origin_source,
        "location": {
            "latitude": loc.get("latitude"),
            "longitude": loc.get("longitude"),
            "address": loc.get("address"),
            "city": loc.get("city"),
            "district_name": loc.get("district_name"),
            "district_code": loc.get("district_code"),
        },
        "updated_at": updated,
    }


def _normalize_vendor_document(payload: dict[str, Any], *, existing_doc: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    """Menyusun dokumen 13 kolom standar + GeoJSON untuk MongoDB ``vendors``."""
    vendor_id = str(payload.get("id") or (existing_doc or {}).get("id") or "").strip()
    if not vendor_id:
        vendor_id = f"VND-{uuid.uuid4().hex[:8].upper()}"

    loc_in = payload.get("location") or {}
    existing_loc = (existing_doc or {}).get("location") or {}
    lat = float(loc_in.get("latitude", existing_loc.get("latitude", -7.2575)))
    lon = float(loc_in.get("longitude", existing_loc.get("longitude", 112.7521)))

    # Simpan sebagai internal_db agar langsung terbaca Atlas $vectorSearch existing,
    # sambil menyimpan origin_source asli (google_places / manual / internal_db) untuk badge UI.
    incoming_source = str(payload.get("source") or "").strip()
    origin_source = str(
        payload.get("origin_source")
        or (existing_doc or {}).get("origin_source")
        or (incoming_source if incoming_source in {"google_places", "manual", "internal_db"} else "manual")
    )

    doc: dict[str, Any] = {
        "id": vendor_id,
        "keyword": str(payload.get("keyword") or (existing_doc or {}).get("keyword") or "handuk").strip().lower(),
        "nama_toko": str(payload.get("nama_toko") or (existing_doc or {}).get("nama_toko") or "").strip(),
        "tipe_toko": payload.get("tipe_toko") if "tipe_toko" in payload else (existing_doc or {}).get("tipe_toko"),
        "keakuratan": payload.get("keakuratan") if "keakuratan" in payload else (existing_doc or {}).get("keakuratan", 1.0),
        "jarak": payload.get("jarak") if "jarak" in payload else (existing_doc or {}).get("jarak"),
        "review": payload.get("review") if "review" in payload else (existing_doc or {}).get("review"),
        "review_count": payload.get("review_count") if "review_count" in payload else (existing_doc or {}).get("review_count", 0),
        "review_user": payload.get("review_user") if "review_user" in payload else (existing_doc or {}).get("review_user", []),
        "jam_buka": payload.get("jam_buka") if "jam_buka" in payload else (existing_doc or {}).get("jam_buka"),
        "website": payload.get("website") if "website" in payload else (existing_doc or {}).get("website"),
        "telephone": payload.get("telephone") if "telephone" in payload else (existing_doc or {}).get("telephone"),
        "link_gmaps": payload.get("link_gmaps") if "link_gmaps" in payload else (existing_doc or {}).get("link_gmaps"),
        "place_id": payload.get("place_id") if "place_id" in payload else (existing_doc or {}).get("place_id"),
        "source": "internal_db",
        "origin_source": origin_source,
        "location": {
            "latitude": lat,
            "longitude": lon,
            "geo": {"type": "Point", "coordinates": [lon, lat]},
            "address": loc_in.get("address") if "address" in loc_in else existing_loc.get("address"),
            "city": loc_in.get("city") if "city" in loc_in else existing_loc.get("city"),
            "district_name": loc_in.get("district_name") if "district_name" in loc_in else existing_loc.get("district_name"),
            "district_code": loc_in.get("district_code") if "district_code" in loc_in else existing_loc.get("district_code"),
        },
        "updated_at": _utcnow(),
    }
    return doc


async def list_db_vendors(
    *,
    category: Optional[str] = None,
    search: Optional[str] = None,
    origin: Optional[str] = None,
    limit: int = 100,
    skip: int = 0,
) -> dict[str, Any]:
    """Mengambil daftar vendor langsung dari koleksi MongoDB ``vendors``."""
    safe_limit = max(1, min(200, int(limit)))
    safe_skip = max(0, int(skip))
    cat_filter = category.strip().lower() if category and category.strip().lower() not in {"semua", "all"} else None
    search_term = search.strip() if search and search.strip() else None
    origin_filter = origin.strip().lower() if origin and origin.strip().lower() not in {"semua", "all"} else None

    if not _use_live_mongodb():
        store = _init_sim_store()
        by_cat = {"handuk": 0, "sarung": 0, "kardus": 0}
        for d in store:
            kw = str(d.get("keyword") or "").lower()
            if kw in by_cat:
                by_cat[kw] += 1

        filtered = store
        if cat_filter:
            filtered = [d for d in filtered if str(d.get("keyword") or "").lower() == cat_filter]
        if origin_filter:
            filtered = [
                d for d in filtered
                if str(d.get("origin_source") or d.get("source") or "internal_db").lower() == origin_filter
            ]
        if search_term:
            q = search_term.lower()
            filtered = [
                d for d in filtered
                if q in str(d.get("nama_toko") or "").lower()
                or q in str(d.get("tipe_toko") or "").lower()
                or q in str((d.get("location") or {}).get("address") or "").lower()
                or q in str((d.get("location") or {}).get("city") or "").lower()
            ]
        page = filtered[safe_skip : safe_skip + safe_limit]
        return {
            "vendors": [_serialize_vendor_doc(d) for d in page],
            "total": len(filtered),
            "total_all": len(store),
            "by_category": by_cat,
            "storage": "simulation",
        }

    from app.database.mongodb import get_database  # type: ignore

    col = get_database()["vendors"]
    query: dict[str, Any] = {}
    if cat_filter:
        query["keyword"] = cat_filter
    if origin_filter:
        if origin_filter == "internal_db":
            query["$or"] = [
                {"origin_source": "internal_db"},
                {"origin_source": {"$exists": False}},
            ]
        else:
            query["origin_source"] = origin_filter
    if search_term:
        escaped = re.escape(search_term)
        regex = {"$regex": escaped, "$options": "i"}
        search_clause = {
            "$or": [
                {"nama_toko": regex},
                {"tipe_toko": regex},
                {"location.address": regex},
                {"location.city": regex},
                {"id": regex},
            ]
        }
        if "$or" in query:
            query = {"$and": [{"$or": query.pop("$or")}, search_clause, query]}
        else:
            query.update(search_clause)

    total_all = await col.count_documents({})
    total = await col.count_documents(query)

    # Statistik per kategori
    by_cat = {"handuk": 0, "sarung": 0, "kardus": 0}
    agg = await col.aggregate([{"$group": {"_id": "$keyword", "count": {"$sum": 1}}}])
    async for row in agg:
        key = str(row.get("_id") or "").lower()
        if key in by_cat:
            by_cat[key] = int(row.get("count") or 0)

    cursor = (
        col.find(query, {"_id": 0, "embedding": 0, "embedding_text": 0})
        .sort([("updated_at", -1), ("nama_toko", 1)])
        .skip(safe_skip)
        .limit(safe_limit)
    )
    docs = await cursor.to_list(length=safe_limit)

    return {
        "vendors": [_serialize_vendor_doc(d) for d in docs],
        "total": int(total),
        "total_all": int(total_all),
        "by_category": by_cat,
        "storage": "mongodb",
    }


async def create_db_vendor(payload: dict[str, Any]) -> dict[str, Any]:
    """Menambahkan vendor baru (dari form manual atau hasil Rekomendasi AI) ke MongoDB."""
    doc = _normalize_vendor_document(payload)
    if not doc["nama_toko"]:
        raise HTTPException(
            status_code=http_status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Nama toko wajib diisi.",
        )

    if not _use_live_mongodb():
        store = _init_sim_store()
        new_name_key = _normalize_store_name(doc["nama_toko"])
        new_kw = str(doc.get("keyword") or "").strip().lower()
        new_gmaps = _normalize_url_key(doc.get("link_gmaps"))
        for existing in store:
            same_id = existing["id"] == doc["id"]
            same_place = bool(doc.get("place_id") and existing.get("place_id") == doc["place_id"])
            same_name_cat = (
                _normalize_store_name(existing.get("nama_toko")) == new_name_key
                and str(existing.get("keyword") or "").strip().lower() == new_kw
            )
            same_gmaps = bool(new_gmaps and _normalize_url_key(existing.get("link_gmaps")) == new_gmaps)
            if same_id or same_place or same_name_cat or same_gmaps:
                raise HTTPException(
                    status_code=http_status.HTTP_409_CONFLICT,
                    detail=(
                        f"Data duplikat ditolak: vendor '{existing['nama_toko']}' "
                        f"(kategori {existing.get('keyword')}) sudah terdaftar di database."
                    ),
                )
        doc["updated_at"] = doc["updated_at"].isoformat()
        store.insert(0, doc)
        return _serialize_vendor_doc(doc)

    from app.database.mongodb import get_database  # type: ignore
    from pymongo.errors import DuplicateKeyError  # type: ignore

    col = get_database()["vendors"]

    # Skenario Uji 1: Cek duplikat ketat (id, place_id, link_gmaps, dan nama_toko + kategori)
    dup = await col.find_one({"id": doc["id"]}, {"_id": 0, "id": 1, "nama_toko": 1, "keyword": 1})
    if dup is None and doc.get("place_id"):
        dup = await col.find_one(
            {"place_id": doc["place_id"]}, {"_id": 0, "id": 1, "nama_toko": 1, "keyword": 1}
        )
    if dup is None and doc.get("link_gmaps"):
        dup = await col.find_one(
            {"link_gmaps": doc["link_gmaps"]}, {"_id": 0, "id": 1, "nama_toko": 1, "keyword": 1}
        )
    if dup is None:
        new_name_key = _normalize_store_name(doc["nama_toko"])
        same_cat_docs = await col.find(
            {"keyword": doc["keyword"]},
            {"_id": 0, "id": 1, "nama_toko": 1, "keyword": 1},
        ).to_list(length=5000)
        for cand in same_cat_docs:
            if _normalize_store_name(cand.get("nama_toko")) == new_name_key:
                dup = cand
                break

    if dup is not None:
        raise HTTPException(
            status_code=http_status.HTTP_409_CONFLICT,
            detail=(
                f"Data duplikat ditolak: vendor '{dup.get('nama_toko') or dup.get('id')}' "
                f"(kategori {dup.get('keyword') or doc['keyword']}) sudah terdaftar di database MongoDB."
            ),
        )

    embedding_text = _build_embedding_text(doc)
    embedding = await _compute_embedding(embedding_text)
    doc["embedding_text"] = embedding_text
    if embedding:
        doc["embedding"] = embedding

    try:
        await col.insert_one(dict(doc))
    except DuplicateKeyError as exc:
        raise HTTPException(
            status_code=http_status.HTTP_409_CONFLICT,
            detail=f"Data duplikat ditolak: vendor '{doc['nama_toko']}' sudah terdaftar di database MongoDB.",
        ) from exc
    return _serialize_vendor_doc(doc)


async def update_db_vendor(vendor_id: str, payload: dict[str, Any]) -> dict[str, Any]:
    """Memperbarui profil vendor di koleksi MongoDB ``vendors``."""
    if not _use_live_mongodb():
        store = _init_sim_store()
        for idx, existing in enumerate(store):
            if existing["id"] == vendor_id:
                updated = _normalize_vendor_document(payload, existing_doc=existing)
                updated["id"] = vendor_id
                new_name_key = _normalize_store_name(updated["nama_toko"])
                new_kw = str(updated.get("keyword") or "").strip().lower()
                for other in store:
                    if other["id"] == vendor_id:
                        continue
                    if (
                        _normalize_store_name(other.get("nama_toko")) == new_name_key
                        and str(other.get("keyword") or "").strip().lower() == new_kw
                    ):
                        raise HTTPException(
                            status_code=http_status.HTTP_409_CONFLICT,
                            detail=(
                                f"Data duplikat ditolak: vendor '{other['nama_toko']}' "
                                f"(kategori {other.get('keyword')}) sudah terdaftar di database."
                            ),
                        )
                updated["updated_at"] = updated["updated_at"].isoformat()
                store[idx] = updated
                return _serialize_vendor_doc(updated)
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail=f"Vendor '{vendor_id}' tidak ditemukan.",
        )

    from app.database.mongodb import get_database  # type: ignore

    col = get_database()["vendors"]
    existing = await col.find_one({"id": vendor_id}, {"_id": 0})
    if existing is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail=f"Vendor '{vendor_id}' tidak ditemukan di MongoDB.",
        )

    updated = _normalize_vendor_document(payload, existing_doc=existing)
    updated["id"] = vendor_id

    # Cek duplikat nama_toko + kategori terhadap vendor lain saat edit
    new_name_key = _normalize_store_name(updated["nama_toko"])
    same_cat_docs = await col.find(
        {"keyword": updated["keyword"], "id": {"$ne": vendor_id}},
        {"_id": 0, "id": 1, "nama_toko": 1, "keyword": 1},
    ).to_list(length=5000)
    for other in same_cat_docs:
        if _normalize_store_name(other.get("nama_toko")) == new_name_key:
            raise HTTPException(
                status_code=http_status.HTTP_409_CONFLICT,
                detail=(
                    f"Data duplikat ditolak: vendor '{other.get('nama_toko')}' "
                    f"(kategori {other.get('keyword')}) sudah terdaftar di database MongoDB."
                ),
            )

    embedding_text = _build_embedding_text(updated)
    embedding = await _compute_embedding(embedding_text)
    updated["embedding_text"] = embedding_text
    if embedding:
        updated["embedding"] = embedding
    elif existing.get("embedding"):
        updated["embedding"] = existing["embedding"]

    await col.replace_one({"id": vendor_id}, updated)
    return _serialize_vendor_doc(updated)


async def delete_db_vendor(vendor_id: str) -> dict[str, Any]:
    """Menghapus vendor dari koleksi MongoDB ``vendors``."""
    if not _use_live_mongodb():
        store = _init_sim_store()
        for idx, existing in enumerate(store):
            if existing["id"] == vendor_id:
                store.pop(idx)
                return {
                    "deleted": True,
                    "vendor_id": vendor_id,
                    "message": f"Vendor '{vendor_id}' berhasil dihapus.",
                }
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail=f"Vendor '{vendor_id}' tidak ditemukan.",
        )

    from app.database.mongodb import get_database  # type: ignore

    col = get_database()["vendors"]
    result = await col.delete_one({"id": vendor_id})
    if result.deleted_count == 0:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail=f"Vendor '{vendor_id}' tidak ditemukan di MongoDB.",
        )
    return {
        "deleted": True,
        "vendor_id": vendor_id,
        "message": f"Vendor '{vendor_id}' berhasil dihapus dari database MongoDB.",
    }
