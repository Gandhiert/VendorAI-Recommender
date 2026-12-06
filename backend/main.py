"""Entry point FastAPI untuk VendorAI-Recommender (Studi Kasus Pengadaan Firaza)."""

from typing import Optional
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

try:
    from backend.schemas import (
        GenerateExplanationRequest,
        GenerateExplanationResponse,
        RecommendationRequest,
        RecommendationResponse,
        VendorListResponse,
    )
    from backend.services.genai_service import generate_vendor_explanation
    from backend.services.ranking_service import get_vendors, rank_vendors
except ImportError:
    from schemas import (
        GenerateExplanationRequest,
        GenerateExplanationResponse,
        RecommendationRequest,
        RecommendationResponse,
        VendorListResponse,
    )
    from services.genai_service import generate_vendor_explanation
    from services.ranking_service import get_vendors, rank_vendors


app = FastAPI(
    title="VendorAI-Recommender API",
    description=(
        "Backend API untuk sistem rekomendasi vendor pengadaan Firaza "
        "(Handuk, Sajadah, dan bahan/packaging Hampers) berbasis mock sebelum "
        "integrasi model Data Science dan LLM GenAI."
    ),
    version="1.0.0",
)

# Aktifkan CORS agar frontend Vite (http://localhost:5173) dapat mengakses backend tanpa error
ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", tags=["System"])
def health_check() -> dict[str, str]:
    """Cek status layanan backend secara lokal tanpa ketergantungan database/API eksternal."""
    return {"status": "ok", "mode": "mock"}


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
) -> VendorListResponse:
    """Mengembalikan daftar vendor dari katalog mock dengan filter opsional."""
    vendors = get_vendors(status=status, kategori=kategori)
    return VendorListResponse(vendors=vendors, total=len(vendors))


@app.post("/api/recommendations", response_model=RecommendationResponse, tags=["Recommendations"])
def get_recommendations(request: RecommendationRequest) -> RecommendationResponse:
    """Meranking vendor berstatus 'existing' sesuai kebutuhan pengadaan user."""
    return rank_vendors(request=request, target_status="existing")


@app.post("/api/discover-vendors", response_model=RecommendationResponse, tags=["Recommendations"])
def discover_new_vendors(request: RecommendationRequest) -> RecommendationResponse:
    """Mencari dan meranking kandidat vendor berstatus 'baru'."""
    return rank_vendors(request=request, target_status="baru")


@app.post(
    "/api/generate-explanation",
    response_model=GenerateExplanationResponse,
    tags=["GenAI Explanation"],
)
def generate_explanation(request: GenerateExplanationRequest) -> GenerateExplanationResponse:
    """Menghasilkan penjelasan rekomendasi yang grounded pada data vendor dan kebutuhan user."""
    return generate_vendor_explanation(request=request)
