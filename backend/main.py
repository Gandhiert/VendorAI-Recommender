"""Entry point FastAPI untuk VendorAI-Recommender (Studi Kasus Pengadaan Firaza)."""

from __future__ import annotations

import os
import re
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query, status as http_status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func
from sqlalchemy.orm import Session

try:
    from backend.database import Base, SessionLocal, engine, get_db, get_db_info
    from backend.models import SearchHistoryORM, VendorORM
    from backend.schemas import (
        DeleteResponse,
        GenerateExplanationRequest,
        GenerateExplanationResponse,
        HealthResponse,
        RecommendationRequest,
        RecommendationResponse,
        SearchHistoryItem,
        SearchHistoryListResponse,
        Vendor,
        VendorCreateRequest,
        VendorListResponse,
        VendorStatusUpdateRequest,
    )
    from backend.services.genai_service import generate_vendor_explanation
    from backend.services.ranking_service import load_mock_vendors, rank_vendors
except ImportError:
    from database import Base, SessionLocal, engine, get_db, get_db_info
    from models import SearchHistoryORM, VendorORM
    from schemas import (
        DeleteResponse,
        GenerateExplanationRequest,
        GenerateExplanationResponse,
        HealthResponse,
        RecommendationRequest,
        RecommendationResponse,
        SearchHistoryItem,
        SearchHistoryListResponse,
        Vendor,
        VendorCreateRequest,
        VendorListResponse,
        VendorStatusUpdateRequest,
    )
    from services.genai_service import generate_vendor_explanation
    from services.ranking_service import load_mock_vendors, rank_vendors


def _seed_vendors_if_empty() -> None:
    """Membuat tabel jika belum ada dan mengisi seed 15 vendor mock bila tabel kosong."""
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
    _seed_vendors_if_empty()
    yield


app = FastAPI(
    title="VendorAI-Recommender API",
    description=(
        "Backend API untuk sistem rekomendasi vendor pengadaan Firaza "
        "(Handuk, Sajadah, dan bahan/packaging Hampers) terhubung ke database "
        "PostgreSQL (Neon) dengan fallback SQLite lokal."
    ),
    version="1.1.0",
    lifespan=lifespan,
)

# Aktifkan CORS agar frontend Vite (http://localhost:5173) dapat mengakses backend tanpa error
_DEFAULT_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]
_env_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]
ALLOWED_ORIGINS = list(dict.fromkeys(_DEFAULT_ORIGINS + _env_origins))

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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


@app.get("/api/health", response_model=HealthResponse, tags=["System"])
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    """Cek status layanan backend, jenis database aktif, dan total vendor."""
    db_info = get_db_info()
    total_vendors = db.query(func.count(VendorORM.vendor_id)).scalar() or 0
    return HealthResponse(
        status="ok",
        mode="mock",
        database_type=db_info["database_type"],
        total_vendors=int(total_vendors),
    )


@app.get("/api/vendors", response_model=VendorListResponse, tags=["Vendors"])
def list_vendors(
    status: Optional[str] = Query(
        default=None,
        description="Filter status vendor opsional: 'existing' atau 'baru'",
    ),
    kategori: Optional[str] = Query(
        default=None,
        description="Filter kategori produk opsional: 'Handuk', 'Sajadah', atau 'Hampers'",
    ),
    db: Session = Depends(get_db),
) -> VendorListResponse:
    """Mengembalikan daftar vendor dari database dengan filter opsional."""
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
    tags=["Vendors"],
)
def create_vendor(
    payload: VendorCreateRequest,
    db: Session = Depends(get_db),
) -> Vendor:
    """Menambahkan vendor baru ke katalog database (auto-generate vendor_id jika kosong)."""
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


@app.patch(
    "/api/vendors/{vendor_id}/status",
    response_model=Vendor,
    tags=["Vendors"],
)
def update_vendor_status(
    vendor_id: str,
    payload: VendorStatusUpdateRequest,
    db: Session = Depends(get_db),
) -> Vendor:
    """Mengubah status vendor (mis. mempromosikan kandidat 'baru' menjadi 'existing')."""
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


@app.post("/api/recommendations", response_model=RecommendationResponse, tags=["Recommendations"])
def get_recommendations(
    request: RecommendationRequest,
    db: Session = Depends(get_db),
) -> RecommendationResponse:
    """Meranking vendor berstatus 'existing' dari database dan menyimpan ke search_history."""
    all_vendors = _fetch_all_vendors_from_db(db)
    result = rank_vendors(request=request, target_status="existing", vendors=all_vendors)

    top_item = result.recommendations[0] if result.recommendations else None
    history_entry = SearchHistoryORM(
        kebutuhan_teks=request.kebutuhan_teks.strip(),
        kategori=request.kategori if request.kategori and request.kategori.lower() not in {"semua", "all"} else None,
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


@app.post("/api/discover-vendors", response_model=RecommendationResponse, tags=["Recommendations"])
def discover_new_vendors(
    request: RecommendationRequest,
    db: Session = Depends(get_db),
) -> RecommendationResponse:
    """Mencari dan meranking kandidat vendor berstatus 'baru' dari database."""
    all_vendors = _fetch_all_vendors_from_db(db)
    return rank_vendors(request=request, target_status="baru", vendors=all_vendors)


@app.post(
    "/api/generate-explanation",
    response_model=GenerateExplanationResponse,
    tags=["GenAI Explanation"],
)
def generate_explanation(request: GenerateExplanationRequest) -> GenerateExplanationResponse:
    """Menghasilkan penjelasan rekomendasi yang grounded pada data vendor dan kebutuhan user."""
    return generate_vendor_explanation(request=request)


@app.get("/api/history", response_model=SearchHistoryListResponse, tags=["Search History"])
def get_search_history(db: Session = Depends(get_db)) -> SearchHistoryListResponse:
    """Mengembalikan 10 riwayat pencarian rekomendasi terbaru."""
    rows = (
        db.query(SearchHistoryORM)
        .order_by(SearchHistoryORM.created_at.desc(), SearchHistoryORM.id.desc())
        .limit(10)
        .all()
    )
    items = [SearchHistoryItem.model_validate(row) for row in rows]
    return SearchHistoryListResponse(history=items, total=len(items))


@app.delete("/api/history/{history_id}", response_model=DeleteResponse, tags=["Search History"])
def delete_search_history(
    history_id: int,
    db: Session = Depends(get_db),
) -> DeleteResponse:
    """Menghapus satu entri riwayat pencarian berdasarkan ID."""
    entry = db.query(SearchHistoryORM).filter(SearchHistoryORM.id == history_id).first()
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
