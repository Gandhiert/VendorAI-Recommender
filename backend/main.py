"""Entry point FastAPI terpadu untuk VendorAI-Recommender (Tahap 5).

Menggabungkan:
- Agentic Procurement Orchestrator (`POST /api/v1/recommendations`) dengan dukungan
  mode Live (MongoDB Atlas + LangGraph + ML + Google Places + Ongkir) maupun
  mode Simulasi lokal bila MONGODB_URI belum dikonfigurasi.
- Persistensi riwayat rekomendasi (`recommendation_history`) di Neon PostgreSQL
  (atau SQLite lokal fallback).
- Endpoint legacy Tahap 1–4 tetap dipertahankan agar kompatibel mundur.
"""

from __future__ import annotations

import os
import re
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request, status as http_status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

try:
    from backend.database import Base, SessionLocal, engine, get_db, get_db_info
    from backend.db_models import RecommendationHistoryORM, SearchHistoryORM, VendorORM
    from backend.mongodb_vendor_service import (
        create_db_vendor,
        delete_db_vendor,
        list_db_vendors,
        update_db_vendor,
    )
    from backend.orchestrator_bridge import (
        get_orchestrator_health_info,
        run_ai_discovery,
        run_recommendation,
        startup_orchestrator,
    )
    from backend.schemas import (
        AiDiscoveryResponse,
        DeleteResponse,
        GenerateExplanationRequest,
        GenerateExplanationResponse,
        HealthResponse,
        MongoVendorCreateRequest,
        MongoVendorDeleteResponse,
        MongoVendorItem,
        MongoVendorListResponse,
        MongoVendorUpdateRequest,
        OrchestratorRequest,
        PublicRecommendationResponse,
        RecommendationHistoryItem,
        RecommendationHistoryListResponse,
        RecommendationRequest,
        RecommendationResponse,
        Vendor,
        VendorCreateRequest,
        VendorListResponse,
        VendorStatusUpdateRequest,
    )
    from backend.services.genai_service import generate_vendor_explanation
    from backend.services.ranking_service import load_mock_vendors, rank_vendors
except ImportError:
    from database import Base, SessionLocal, engine, get_db, get_db_info
    from db_models import RecommendationHistoryORM, SearchHistoryORM, VendorORM
    from mongodb_vendor_service import (
        create_db_vendor,
        delete_db_vendor,
        list_db_vendors,
        update_db_vendor,
    )
    from orchestrator_bridge import (
        get_orchestrator_health_info,
        run_ai_discovery,
        run_recommendation,
        startup_orchestrator,
    )
    from schemas import (
        AiDiscoveryResponse,
        DeleteResponse,
        GenerateExplanationRequest,
        GenerateExplanationResponse,
        HealthResponse,
        MongoVendorCreateRequest,
        MongoVendorDeleteResponse,
        MongoVendorItem,
        MongoVendorListResponse,
        MongoVendorUpdateRequest,
        OrchestratorRequest,
        PublicRecommendationResponse,
        RecommendationHistoryItem,
        RecommendationHistoryListResponse,
        RecommendationRequest,
        RecommendationResponse,
        Vendor,
        VendorCreateRequest,
        VendorListResponse,
        VendorStatusUpdateRequest,
    )
    from services.genai_service import generate_vendor_explanation
    from services.ranking_service import load_mock_vendors, rank_vendors


def _init_database_and_seed() -> None:
    """Membuat tabel SQLAlchemy jika belum ada dan mengisi seed vendor awal bila kosong."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        existing_count = db.query(func.count(VendorORM.vendor_id)).scalar() or 0
        if existing_count == 0:
            mock_vendors = load_mock_vendors()
            db.add_all(
                [
                    VendorORM(
                        vendor_id=v.vendor_id,
                        nama=v.nama,
                        kategori_produk=v.kategori_produk,
                        deskripsi_singkat=v.deskripsi_singkat,
                        harga_rata2=v.harga_rata2,
                        min_order=v.min_order,
                        rating=v.rating,
                        lead_time_hari=v.lead_time_hari,
                        jumlah_transaksi=v.jumlah_transaksi,
                        lokasi=v.lokasi,
                        status=v.status,
                        keunggulan=v.keunggulan,
                    )
                    for v in mock_vendors
                ]
            )
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _init_database_and_seed()
    startup_orchestrator()
    yield


app = FastAPI(
    title="VendorAI-Recommender API",
    description=(
        "Backend API terpadu untuk sistem rekomendasi vendor pengadaan Firaza "
        "(Agentic AI Orchestrator: MongoDB Atlas Vector Search, Model Curation & "
        "Hybrid CBF, Enrichment Bisnis/Produk/Ongkir, serta riwayat Neon PostgreSQL)."
    ),
    version="2.0.0",
    lifespan=lifespan,
)

# Aktifkan CORS agar frontend Vite lokal & Vercel dapat mengakses backend tanpa error
_DEFAULT_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "https://vendor-ai-nu.vercel.app",
]
_env_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]
ALLOWED_ORIGINS = list(dict.fromkeys(_DEFAULT_ORIGINS + _env_origins))
_origin_regex = os.getenv("ALLOWED_ORIGIN_REGEX", "").strip() or None

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def _unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    """Pastikan error tak terduga tetap mengembalikan JSON valid di dalam layer CORS."""
    return JSONResponse(
        status_code=http_status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "detail": f"Terjadi kesalahan internal server ({type(exc).__name__}). Silakan coba lagi."
        },
    )


def _fetch_all_vendors_from_db(db: Session) -> list[Vendor]:
    rows = db.query(VendorORM).order_by(VendorORM.vendor_id.asc()).all()
    return [Vendor.model_validate(row) for row in rows]


def _generate_next_vendor_id(db: Session) -> str:
    existing_ids = [row[0] for row in db.query(VendorORM.vendor_id).all()]
    max_num = 0
    for vid in existing_ids:
        match = re.match(r"^VND-(\d+)$", str(vid).strip().upper())
        if match:
            max_num = max(max_num, int(match.group(1)))
    next_num = max_num + 1
    candidate = f"VND-{next_num:03d}"
    while candidate in existing_ids:
        next_num += 1
        candidate = f"VND-{next_num:03d}"
    return candidate


@app.get("/", tags=["System"])
def root() -> dict[str, str]:
    """Halaman status ringkas agar domain root tidak mengembalikan 404."""
    return {
        "service": "VendorAI-Recommender API",
        "version": "2.0.0",
        "docs": "/docs",
        "health": "/api/health",
        "recommend_endpoint": "POST /api/v1/recommendations",
    }


@app.get("/api/health", response_model=HealthResponse, tags=["System"])
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    """Cek status layanan backend, database aktif, dan kesiapan Orchestrator AI."""
    db_info = get_db_info()
    orch_info = get_orchestrator_health_info()
    total_vendors = db.query(func.count(VendorORM.vendor_id)).scalar() or 0
    return HealthResponse(
        status="ok",
        mode=orch_info["orchestrator_mode"],
        database_type=db_info["database_type"],
        total_vendors=int(total_vendors),
        orchestrator_mode=orch_info["orchestrator_mode"],
        mongodb_configured=orch_info["mongodb_configured"],
        llm_configured=orch_info["llm_configured"],
        curation_model_loaded=orch_info["curation_model_loaded"],
        ranking_model_loaded=orch_info["ranking_model_loaded"],
    )


# ============================================================================
# Endpoint Utama Tahap 5 — Agentic Orchestrator (/api/v1/recommendations)
# ============================================================================


@app.post(
    "/api/v1/recommendations",
    response_model=PublicRecommendationResponse,
    tags=["Agentic Orchestrator"],
)
@app.post(
    "/api/v1/recommend",
    response_model=PublicRecommendationResponse,
    include_in_schema=False,
)
async def create_orchestrator_recommendation(
    payload: OrchestratorRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> JSONResponse:
    """Jalankan pipeline rekomendasi Agentic AI & simpan riwayat ke Neon PostgreSQL."""
    payload_dict = payload.model_dump(mode="json")
    request_id_header = request.headers.get("X-Request-ID") or str(uuid.uuid4())

    http_code, body, active_mode = await run_recommendation(
        payload_dict,
        request_id_header=request_id_header,
    )

    # Simpan riwayat rekomendasi valid (HTTP 200) ke Neon PostgreSQL agar bisa dibuka ulang instan
    if http_code == 200 and isinstance(body, dict) and body.get("request_id"):
        vendors = body.get("vendors") or []
        top_vendor = vendors[0] if vendors else None
        req_id = str(body["request_id"])
        existing_row = (
            db.query(RecommendationHistoryORM)
            .filter(RecommendationHistoryORM.request_id == req_id)
            .first()
        )
        if existing_row is None:
            entry = RecommendationHistoryORM(
                request_id=req_id,
                category=payload.product.category.strip().lower(),
                keyword=payload.product.keyword.strip(),
                quantity=payload.product.quantity,
                unit=payload.product.unit,
                address_text=payload.user_location.address_text,
                latitude=payload.user_location.latitude,
                longitude=payload.user_location.longitude,
                max_distance_km=payload.max_distance_km,
                status=str(body.get("status") or "success"),
                total_vendors=len(vendors),
                top_vendor_name=top_vendor.get("name") if isinstance(top_vendor, dict) else None,
                top_ranking_score=(
                    float(top_vendor["ranking_score"])
                    if isinstance(top_vendor, dict) and top_vendor.get("ranking_score") is not None
                    else None
                ),
                mode=active_mode,
                request_payload=payload_dict,
                response_payload=body,
                created_at=datetime.now(timezone.utc),
            )
            db.add(entry)
            db.commit()

    return JSONResponse(status_code=http_code, content=body)


@app.post(
    "/api/v1/ai-discovery",
    response_model=AiDiscoveryResponse,
    tags=["Agentic Orchestrator"],
)
async def create_ai_discovery_recommendation(
    payload: OrchestratorRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> JSONResponse:
    """Jalankan AI Discovery (kandidat eksternal Google Places + vendor_record siap CRUD)."""
    payload_dict = payload.model_dump(mode="json")
    request_id_header = request.headers.get("X-Request-ID") or str(uuid.uuid4())

    http_code, body, active_mode = await run_ai_discovery(
        payload_dict,
        request_id_header=request_id_header,
    )

    if http_code == 200 and isinstance(body, dict) and body.get("request_id"):
        vendors = body.get("vendors") or []
        top_vendor = vendors[0] if vendors else None
        req_id = str(body["request_id"])
        existing_row = (
            db.query(RecommendationHistoryORM)
            .filter(RecommendationHistoryORM.request_id == req_id)
            .first()
        )
        if existing_row is None:
            entry = RecommendationHistoryORM(
                request_id=req_id,
                category=payload.product.category.strip().lower(),
                keyword=payload.product.keyword.strip(),
                quantity=payload.product.quantity,
                unit=payload.product.unit,
                address_text=payload.user_location.address_text,
                latitude=payload.user_location.latitude,
                longitude=payload.user_location.longitude,
                max_distance_km=payload.max_distance_km,
                status=str(body.get("status") or "partial_success"),
                total_vendors=len(vendors),
                top_vendor_name=top_vendor.get("name") if isinstance(top_vendor, dict) else None,
                top_ranking_score=(
                    float(top_vendor["ranking_score"])
                    if isinstance(top_vendor, dict) and top_vendor.get("ranking_score") is not None
                    else None
                ),
                mode=f"{active_mode}:ai_discovery",
                request_payload=payload_dict,
                response_payload=body,
                created_at=datetime.now(timezone.utc),
            )
            db.add(entry)
            db.commit()

    return JSONResponse(status_code=http_code, content=body)


# ============================================================================
# CRUD Langsung Koleksi `vendors` di MongoDB Atlas (Tahap 6)
# ============================================================================


@app.get(
    "/api/v1/db/vendors",
    response_model=MongoVendorListResponse,
    tags=["MongoDB Vendor CRUD"],
)
async def list_mongodb_vendors(
    category: Optional[str] = Query(
        default=None, description="Filter kategori: handuk, sarung, atau kardus"
    ),
    search: Optional[str] = Query(
        default=None, description="Cari berdasarkan nama toko, alamat, kota, atau ID"
    ),
    origin: Optional[str] = Query(
        default=None, description="Filter sumber: internal_db, google_places, atau manual"
    ),
    limit: int = Query(default=100, ge=1, le=200),
    skip: int = Query(default=0, ge=0),
) -> MongoVendorListResponse:
    """Mengambil seluruh daftar vendor langsung dari koleksi MongoDB Atlas `vendors`."""
    data = await list_db_vendors(
        category=category,
        search=search,
        origin=origin,
        limit=limit,
        skip=skip,
    )
    return MongoVendorListResponse.model_validate(data)


@app.post(
    "/api/v1/db/vendors",
    response_model=MongoVendorItem,
    status_code=http_status.HTTP_201_CREATED,
    tags=["MongoDB Vendor CRUD"],
)
async def create_mongodb_vendor(payload: MongoVendorCreateRequest) -> MongoVendorItem:
    """Menambahkan vendor baru (input manual atau vendor_record dari Rekomendasi AI) ke MongoDB."""
    created = await create_db_vendor(payload.model_dump(mode="json"))
    return MongoVendorItem.model_validate(created)


@app.put(
    "/api/v1/db/vendors/{vendor_id}",
    response_model=MongoVendorItem,
    tags=["MongoDB Vendor CRUD"],
)
async def update_mongodb_vendor(
    vendor_id: str,
    payload: MongoVendorUpdateRequest,
) -> MongoVendorItem:
    """Memperbarui data vendor langsung di koleksi MongoDB Atlas `vendors`."""
    updated = await update_db_vendor(
        vendor_id,
        payload.model_dump(mode="json", exclude_unset=True),
    )
    return MongoVendorItem.model_validate(updated)


@app.delete(
    "/api/v1/db/vendors/{vendor_id}",
    response_model=MongoVendorDeleteResponse,
    tags=["MongoDB Vendor CRUD"],
)
async def delete_mongodb_vendor(vendor_id: str) -> MongoVendorDeleteResponse:
    """Menghapus vendor langsung dari koleksi MongoDB Atlas `vendors`."""
    res = await delete_db_vendor(vendor_id)
    return MongoVendorDeleteResponse.model_validate(res)


@app.get(
    "/api/v1/recommendations/{request_id}",
    response_model=PublicRecommendationResponse,
    tags=["Agentic Orchestrator"],
)
def get_orchestrator_recommendation_by_id(
    request_id: str,
    db: Session = Depends(get_db),
) -> JSONResponse:
    """Mengambil kembali hasil rekomendasi tersimpan berdasarkan request_id."""
    entry = (
        db.query(RecommendationHistoryORM)
        .filter(RecommendationHistoryORM.request_id == request_id)
        .first()
    )
    if entry is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail=f"Rekomendasi dengan request_id '{request_id}' tidak ditemukan.",
        )
    return JSONResponse(status_code=200, content=entry.response_payload)


@app.get("/api/history", response_model=RecommendationHistoryListResponse, tags=["Search History"])
def get_search_history(db: Session = Depends(get_db)) -> RecommendationHistoryListResponse:
    """Mengembalikan 10 riwayat pencarian rekomendasi Agentic AI terbaru dari Neon."""
    rows = (
        db.query(RecommendationHistoryORM)
        .order_by(RecommendationHistoryORM.created_at.desc(), RecommendationHistoryORM.id.desc())
        .limit(10)
        .all()
    )
    items = [RecommendationHistoryItem.model_validate(row) for row in rows]
    return RecommendationHistoryListResponse(history=items, total=len(items))


@app.delete("/api/history/{history_id}", response_model=DeleteResponse, tags=["Search History"])
def delete_search_history(
    history_id: int,
    db: Session = Depends(get_db),
) -> DeleteResponse:
    """Menghapus satu entri riwayat pencarian berdasarkan ID."""
    entry = (
        db.query(RecommendationHistoryORM)
        .filter(RecommendationHistoryORM.id == history_id)
        .first()
    )
    if entry is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail=f"Riwayat pencarian dengan ID {history_id} tidak ditemukan.",
        )

    db.delete(entry)
    db.commit()
    return DeleteResponse(
        deleted=True,
        id=history_id,
        message=f"Riwayat pencarian #{history_id} berhasil dihapus.",
    )


# ============================================================================
# Endpoint Legacy (Tahap 1–4) — Dipertahankan untuk kompatibilitas mundur
# ============================================================================


@app.get("/api/vendors", response_model=VendorListResponse, tags=["Legacy Catalog"])
def list_vendors(
    status: Optional[str] = Query(default=None),
    kategori: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
) -> VendorListResponse:
    query = db.query(VendorORM)
    if status and status.strip():
        query = query.filter(func.lower(VendorORM.status) == status.strip().lower())
    if kategori and kategori.strip():
        normalized_cat = kategori.strip().lower()
        if normalized_cat not in {"semua", "all"}:
            query = query.filter(func.lower(VendorORM.kategori_produk) == normalized_cat)
    rows = query.order_by(VendorORM.vendor_id.asc()).all()
    vendors = [Vendor.model_validate(row) for row in rows]
    return VendorListResponse(vendors=vendors, total=len(vendors))


@app.post(
    "/api/vendors",
    response_model=Vendor,
    status_code=http_status.HTTP_201_CREATED,
    tags=["Legacy Catalog"],
)
def create_vendor(
    payload: VendorCreateRequest,
    db: Session = Depends(get_db),
) -> Vendor:
    vendor_id = (
        payload.vendor_id.strip()
        if payload.vendor_id and payload.vendor_id.strip()
        else _generate_next_vendor_id(db)
    )
    existing = db.query(VendorORM).filter(VendorORM.vendor_id == vendor_id).first()
    if existing is not None:
        raise HTTPException(
            status_code=http_status.HTTP_409_CONFLICT,
            detail=f"Vendor dengan vendor_id '{vendor_id}' sudah terdaftar.",
        )
    cleaned_keunggulan = [item.strip() for item in payload.keunggulan if item and item.strip()]
    new_vendor = VendorORM(
        vendor_id=vendor_id,
        nama=payload.nama.strip(),
        kategori_produk=payload.kategori_produk,
        deskripsi_singkat=payload.deskripsi_singkat.strip(),
        harga_rata2=payload.harga_rata2,
        min_order=payload.min_order,
        rating=round(payload.rating, 1),
        lead_time_hari=payload.lead_time_hari,
        jumlah_transaksi=0 if payload.status == "baru" else payload.jumlah_transaksi,
        lokasi=payload.lokasi.strip(),
        status=payload.status,
        keunggulan=cleaned_keunggulan,
    )
    db.add(new_vendor)
    db.commit()
    db.refresh(new_vendor)
    return Vendor.model_validate(new_vendor)


@app.patch("/api/vendors/{vendor_id}/status", response_model=Vendor, tags=["Legacy Catalog"])
def update_vendor_status(
    vendor_id: str,
    payload: VendorStatusUpdateRequest,
    db: Session = Depends(get_db),
) -> Vendor:
    vendor = db.query(VendorORM).filter(VendorORM.vendor_id == vendor_id).first()
    if vendor is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail=f"Vendor '{vendor_id}' tidak ditemukan.",
        )
    vendor.status = payload.status
    db.commit()
    db.refresh(vendor)
    return Vendor.model_validate(vendor)


@app.post("/api/recommendations", response_model=RecommendationResponse, tags=["Legacy Catalog"])
def get_legacy_recommendations(
    request: RecommendationRequest,
    db: Session = Depends(get_db),
) -> RecommendationResponse:
    all_vendors = _fetch_all_vendors_from_db(db)
    result = rank_vendors(request=request, target_status="existing", vendors=all_vendors)
    top_item = result.recommendations[0] if result.recommendations else None
    history_entry = SearchHistoryORM(
        kebutuhan_teks=request.kebutuhan_teks.strip(),
        kategori=(
            request.kategori
            if request.kategori and request.kategori.lower() not in {"semua", "all"}
            else None
        ),
        budget_maksimal=request.budget_maksimal,
        max_lead_time_hari=request.max_lead_time_hari,
        jumlah_kebutuhan=request.jumlah_kebutuhan,
        total_found=result.total_found,
        top_vendor_nama=top_item.vendor.nama if top_item else None,
        top_match_score=top_item.match_score if top_item else None,
        created_at=datetime.now(timezone.utc),
    )
    db.add(history_entry)
    db.commit()
    return result


@app.post("/api/discover-vendors", response_model=RecommendationResponse, tags=["Legacy Catalog"])
def discover_legacy_new_vendors(
    request: RecommendationRequest,
    db: Session = Depends(get_db),
) -> RecommendationResponse:
    all_vendors = _fetch_all_vendors_from_db(db)
    return rank_vendors(request=request, target_status="baru", vendors=all_vendors)


@app.post(
    "/api/generate-explanation",
    response_model=GenerateExplanationResponse,
    tags=["Legacy Catalog"],
)
def generate_legacy_explanation(
    request: GenerateExplanationRequest,
) -> GenerateExplanationResponse:
    return generate_vendor_explanation(request=request)
