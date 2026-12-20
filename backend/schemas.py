"""Kontrak API formal (Pydantic schemas) untuk VendorAI-Recommender (Tahap 5)."""

from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator


VendorCategory = Literal["Handuk", "Sajadah", "Hampers"]
VendorStatus = Literal["existing", "baru"]
DatabaseType = Literal["postgresql", "sqlite"]
OrchestratorMode = Literal["live", "remote", "simulation"]
ApiResponseStatus = Literal[
    "success",
    "partial_success",
    "no_recommendation",
    "validation_error",
    "processing_error",
]


# ============================================================================
# Skema Utama Tahap 5 — Kontrak Agentic Orchestrator (commit 5738145)
# ============================================================================


class LocationInput(BaseModel):
    """Koordinat dan alamat lokasi pengguna."""

    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    address_text: Optional[str] = None
    district_name: Optional[str] = None
    district_code: Optional[str] = None


class RankingWeights(BaseModel):
    """Bobot preferensi ranking (jumlah wajib = 1.0)."""

    distance: float = Field(default=0.40, ge=0.0, le=1.0)
    rating: float = Field(default=0.30, ge=0.0, le=1.0)
    review_count: float = Field(default=0.30, ge=0.0, le=1.0)

    @model_validator(mode="after")
    def check_sum_equals_one(self) -> "RankingWeights":
        total = round(self.distance + self.rating + self.review_count, 6)
        if abs(total - 1.0) > 1e-4:
            raise ValueError(
                "Total bobot ranking (distance + rating + review_count) harus sama dengan 1.0"
            )
        return self


class ProductQuery(BaseModel):
    """Detail produk yang dicari user."""

    category: str = Field(..., min_length=1, max_length=100, examples=["sarung"])
    keyword: str = Field(..., min_length=1, max_length=200, examples=["sarung grosir"])
    specifications: dict[str, str] = Field(default_factory=dict)
    quantity: int = Field(default=1, gt=0)
    unit: Optional[str] = Field(default="pcs")


class ShippingPreference(BaseModel):
    """Preferensi perhitungan estimasi ongkos kirim."""

    enabled: bool = True
    weight_per_unit_gram: Optional[float] = Field(default=None, gt=0)
    total_weight_gram: Optional[float] = Field(default=None, gt=0)
    item_value_idr: Optional[float] = Field(default=None, ge=0)


class OrchestratorRequest(BaseModel):
    """Request kanonik POST /api/v1/recommendations (identik dengan UserRequestSchema)."""

    product: ProductQuery
    user_location: LocationInput
    max_distance_km: float = Field(default=25.0, gt=0.0, le=500.0)
    top_k: int = Field(default=3, ge=1, le=3)
    weights: RankingWeights = Field(default_factory=RankingWeights)
    shipping: ShippingPreference = Field(default_factory=ShippingPreference)
    language: str = Field(default="id", pattern="^(id|en)$")


class PublicLocation(BaseModel):
    address: Optional[str] = None
    distance_km: Optional[float] = None


class PublicContact(BaseModel):
    phone: Optional[str] = None
    website: Optional[str] = None


class PublicBusiness(BaseModel):
    rating: Optional[float] = None
    review_count: Optional[int] = None
    review_summary: Optional[str] = None


class PublicProduct(BaseModel):
    match_status: Optional[str] = None
    product_name: Optional[str] = None
    price: Optional[float] = None
    weight: Optional[float] = None
    stock: Optional[str] = None


class PublicShippingOption(BaseModel):
    courier: Optional[str] = None
    service: Optional[str] = None
    total_price: float
    etd: Optional[str] = None


class PublicShipping(BaseModel):
    status: str
    cheapest_options: list[PublicShippingOption] = Field(default_factory=list, max_length=3)


class PublicVendor(BaseModel):
    vendor_id: str
    rank: int = Field(..., ge=1, le=3)
    name: Optional[str] = None
    category: Optional[str] = None
    ranking_score: float
    location: PublicLocation
    contact: PublicContact
    business: PublicBusiness
    product: PublicProduct
    shipping: PublicShipping
    reason: Optional[str] = None


class PublicSummary(BaseModel):
    total_vendors: int = 0
    recommendation: Optional[str] = None


class PublicEnrichmentMetadata(BaseModel):
    business_enrichment: Optional[str] = None
    product_enrichment: Optional[str] = None
    shipping_enrichment: Optional[str] = None


class PublicRecommendationResponse(BaseModel):
    """Response kanonik POST /api/v1/recommendations."""

    request_id: str
    status: ApiResponseStatus
    message: str
    summary: PublicSummary
    vendors: list[PublicVendor] = Field(default_factory=list)
    metadata: PublicEnrichmentMetadata
    orchestrator_mode: Optional[OrchestratorMode] = None


class MongoVendorLocationInput(BaseModel):
    """Koordinat dan alamat lokasi untuk CRUD koleksi vendors MongoDB."""

    latitude: float = Field(default=-7.2575, ge=-90.0, le=90.0)
    longitude: float = Field(default=112.7521, ge=-180.0, le=180.0)
    geo: Optional[dict[str, Any]] = None
    address: Optional[str] = None
    city: Optional[str] = None
    district_name: Optional[str] = None
    district_code: Optional[str] = None


class MongoVendorCreateRequest(BaseModel):
    """Payload untuk menambah vendor ke MongoDB (manual atau langsung dari vendor_record AI Discovery)."""

    id: Optional[str] = None
    keyword: Literal["handuk", "sarung", "kardus"] = Field(..., description="Kategori produk terkurasi")
    nama_toko: str = Field(..., min_length=2, max_length=200)
    tipe_toko: Optional[str] = None
    keakuratan: Optional[float] = Field(default=1.0, ge=0.0, le=1.0)
    jarak: Optional[float] = Field(default=None, ge=0.0)
    review: Optional[float] = Field(default=None, ge=0.0, le=5.0)
    review_count: Optional[int] = Field(default=0, ge=0)
    review_user: list[dict[str, Any]] = Field(default_factory=list)
    jam_buka: Optional[str] = None
    website: Optional[str] = None
    telephone: Optional[str] = None
    link_gmaps: Optional[str] = None
    place_id: Optional[str] = None
    source: Optional[str] = Field(default="manual")
    origin_source: Optional[str] = None
    location: MongoVendorLocationInput = Field(default_factory=MongoVendorLocationInput)


class MongoVendorUpdateRequest(BaseModel):
    """Payload untuk mengedit vendor yang sudah ada di koleksi MongoDB vendors."""

    keyword: Optional[Literal["handuk", "sarung", "kardus"]] = None
    nama_toko: Optional[str] = Field(default=None, min_length=2, max_length=200)
    tipe_toko: Optional[str] = None
    review: Optional[float] = Field(default=None, ge=0.0, le=5.0)
    review_count: Optional[int] = Field(default=None, ge=0)
    jam_buka: Optional[str] = None
    website: Optional[str] = None
    telephone: Optional[str] = None
    link_gmaps: Optional[str] = None
    location: Optional[MongoVendorLocationInput] = None


class MongoVendorItem(BaseModel):
    """Representasi ringkas satu dokumen vendor di MongoDB Atlas."""

    id: str
    keyword: str
    nama_toko: str
    tipe_toko: Optional[str] = None
    keakuratan: Optional[float] = None
    review: Optional[float] = None
    review_count: Optional[int] = None
    jam_buka: Optional[str] = None
    website: Optional[str] = None
    telephone: Optional[str] = None
    link_gmaps: Optional[str] = None
    place_id: Optional[str] = None
    source: str = "internal_db"
    origin_source: str = "internal_db"
    location: dict[str, Any] = Field(default_factory=dict)
    updated_at: Optional[str] = None


class MongoVendorListResponse(BaseModel):
    """Response daftar vendor langsung dari koleksi MongoDB vendors."""

    vendors: list[MongoVendorItem]
    total: int = Field(..., ge=0)
    total_all: int = Field(..., ge=0)
    by_category: dict[str, int] = Field(default_factory=dict)
    storage: Literal["mongodb", "simulation"]


class MongoVendorDeleteResponse(BaseModel):
    """Response penghapusan vendor MongoDB."""

    deleted: bool
    vendor_id: str
    message: str


class AiDiscoveryVendor(PublicVendor):
    """Vendor kandidat hasil AI Discovery lengkap dengan vendor_record siap insert MongoDB."""

    vendor_record: dict[str, Any]


class AiDiscoveryMetadata(PublicEnrichmentMetadata):
    mode: str = "ai_discovery"


class AiDiscoveryResponse(BaseModel):
    """Response kanonik POST /api/v1/ai-discovery."""

    request_id: str
    status: ApiResponseStatus
    message: str
    summary: PublicSummary
    vendors: list[AiDiscoveryVendor] = Field(default_factory=list, max_length=3)
    metadata: AiDiscoveryMetadata
    orchestrator_mode: Optional[OrchestratorMode] = None


class RecommendationHistoryItem(BaseModel):
    """Satu entri riwayat rekomendasi Agentic Orchestrator yang tersimpan di Neon."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    request_id: str
    category: str
    keyword: str
    quantity: int
    unit: Optional[str] = None
    address_text: Optional[str] = None
    latitude: float
    longitude: float
    max_distance_km: float
    status: str
    total_vendors: int
    top_vendor_name: Optional[str] = None
    top_ranking_score: Optional[float] = None
    mode: str
    request_payload: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime


class RecommendationHistoryListResponse(BaseModel):
    """Daftar riwayat pencarian rekomendasi terbaru."""

    history: list[RecommendationHistoryItem]
    total: int = Field(..., ge=0)


class HealthResponse(BaseModel):
    """Status layanan backend, database aktif, dan status orchestrator AI."""

    status: str = Field(..., examples=["ok"])
    mode: OrchestratorMode = Field(..., examples=["live"])
    database_type: DatabaseType
    total_vendors: int = Field(..., ge=0)
    orchestrator_mode: OrchestratorMode = Field(default="simulation")
    mongodb_configured: bool = False
    llm_configured: bool = False
    curation_model_loaded: bool = False
    ranking_model_loaded: bool = False


class DeleteResponse(BaseModel):
    """Response standar untuk penghapusan item."""

    deleted: bool
    id: int
    message: str


# ============================================================================
# Skema Legacy (Tahap 1–4) — Dipertahankan untuk kompatibilitas mundur
# ============================================================================


class Vendor(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    vendor_id: str
    nama: str
    kategori_produk: VendorCategory
    deskripsi_singkat: str = Field(..., min_length=1)
    harga_rata2: int = Field(..., gt=0)
    min_order: int = Field(..., ge=1)
    rating: float = Field(..., ge=0.0, le=5.0)
    lead_time_hari: int = Field(..., ge=1)
    jumlah_transaksi: int = Field(..., ge=0)
    lokasi: str
    status: VendorStatus
    keunggulan: list[str] = Field(default_factory=list)


class VendorCreateRequest(BaseModel):
    vendor_id: Optional[str] = None
    nama: str = Field(..., min_length=2, max_length=200)
    kategori_produk: VendorCategory
    deskripsi_singkat: str = Field(..., min_length=5)
    harga_rata2: int = Field(..., gt=0)
    min_order: int = Field(..., ge=1)
    rating: float = Field(default=4.5, ge=0.0, le=5.0)
    lead_time_hari: int = Field(..., ge=1)
    jumlah_transaksi: int = Field(default=0, ge=0)
    lokasi: str = Field(..., min_length=2, max_length=120)
    status: VendorStatus = Field(default="baru")
    keunggulan: list[str] = Field(default_factory=list)


class VendorStatusUpdateRequest(BaseModel):
    status: VendorStatus


class VendorListResponse(BaseModel):
    vendors: list[Vendor]
    total: int = Field(..., ge=0)


class RecommendationRequest(BaseModel):
    kebutuhan_teks: str = Field(..., min_length=1)
    kategori: Optional[str] = None
    budget_maksimal: Optional[int] = Field(default=None, gt=0)
    max_lead_time_hari: Optional[int] = Field(default=None, gt=0)
    jumlah_kebutuhan: Optional[int] = Field(default=None, gt=0)


class ScoreBreakdown(BaseModel):
    harga_score: float = Field(..., ge=0.0, le=100.0)
    kualitas_score: float = Field(..., ge=0.0, le=100.0)
    lead_time_score: float = Field(..., ge=0.0, le=100.0)
    riwayat_score: float = Field(..., ge=0.0, le=100.0)


class RankedVendor(BaseModel):
    vendor: Vendor
    match_score: float = Field(..., ge=0.0, le=100.0)
    score_breakdown: ScoreBreakdown


class RecommendationResponse(BaseModel):
    recommendations: list[RankedVendor]
    total_found: int = Field(..., ge=0)
    message: str


class GenerateExplanationRequest(BaseModel):
    kebutuhan_user: RecommendationRequest
    vendor: Vendor
    match_score: float = Field(..., ge=0.0, le=100.0)
    score_breakdown: ScoreBreakdown


class GenerateExplanationResponse(BaseModel):
    ringkasan: str
    alasan_cocok: list[str]
    catatan_risiko: list[str]
    is_mock: bool = True
