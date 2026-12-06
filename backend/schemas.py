"""Kontrak API formal (Pydantic schemas) untuk VendorAI-Recommender."""

from typing import Literal, Optional
from pydantic import BaseModel, Field


VendorCategory = Literal["Handuk", "Sajadah", "Hampers"]
VendorStatus = Literal["existing", "baru"]


class Vendor(BaseModel):
    """Representasi profil vendor pengadaan Firaza."""

    vendor_id: str = Field(..., examples=["VND-001"])
    nama: str = Field(..., examples=["PT Terry Loom Nusantara"])
    kategori_produk: VendorCategory = Field(..., examples=["Handuk"])
    deskripsi_singkat: str = Field(..., min_length=1)
    harga_rata2: int = Field(..., gt=0, description="Harga rata-rata per pcs dalam IDR")
    min_order: int = Field(..., ge=1, description="Minimum order quantity (pcs)")
    rating: float = Field(..., ge=0.0, le=5.0, description="Rating kualitas vendor (0.0 - 5.0)")
    lead_time_hari: int = Field(..., ge=1, description="Estimasi waktu pengerjaan & pengiriman (hari)")
    jumlah_transaksi: int = Field(..., ge=0, description="Total transaksi historis dengan Firaza (0 untuk vendor baru)")
    lokasi: str = Field(..., examples=["Bandung"])
    status: VendorStatus = Field(..., description="Status kemitraan vendor: 'existing' atau 'baru'")
    keunggulan: list[str] = Field(default_factory=list, description="Daftar keunggulan utama vendor")


class VendorListResponse(BaseModel):
    """Response untuk endpoint daftar vendor."""

    vendors: list[Vendor]
    total: int = Field(..., ge=0)


class RecommendationRequest(BaseModel):
    """Input kebutuhan pengadaan dari user."""

    kebutuhan_teks: str = Field(
        ...,
        min_length=1,
        description="Deskripsi kebutuhan pengadaan (spesifikasi produk, bahan, warna, bordir, dll.)",
        examples=["Butuh handuk katun combed premium dengan bordir logo untuk hampers Ramadhan"],
    )
    kategori: Optional[str] = Field(
        default=None,
        description="Kategori produk opsional: Handuk, Sajadah, atau Hampers",
        examples=["Handuk"],
    )
    budget_maksimal: Optional[int] = Field(
        default=None,
        gt=0,
        description="Batas maksimal harga per pcs dalam IDR",
        examples=[50000],
    )
    max_lead_time_hari: Optional[int] = Field(
        default=None,
        gt=0,
        description="Batas maksimal lead time pengerjaan & pengiriman dalam hari",
        examples=[10],
    )
    jumlah_kebutuhan: Optional[int] = Field(
        default=None,
        gt=0,
        description="Perkiraan jumlah unit (pcs) yang akan dipesan",
        examples=[150],
    )


class ScoreBreakdown(BaseModel):
    """Rincian skor per dimensi penilaian (skala 0 - 100)."""

    harga_score: float = Field(..., ge=0.0, le=100.0)
    kualitas_score: float = Field(..., ge=0.0, le=100.0)
    lead_time_score: float = Field(..., ge=0.0, le=100.0)
    riwayat_score: float = Field(..., ge=0.0, le=100.0)


class RankedVendor(BaseModel):
    """Item vendor yang telah dilengkapi skor kecocokan dan breakdown."""

    vendor: Vendor
    match_score: float = Field(..., ge=0.0, le=100.0)
    score_breakdown: ScoreBreakdown


class RecommendationResponse(BaseModel):
    """Response standar untuk rekomendasi vendor existing maupun kandidat vendor baru."""

    recommendations: list[RankedVendor]
    total_found: int = Field(..., ge=0)
    message: str


class GenerateExplanationRequest(BaseModel):
    """Input untuk menghasilkan penjelasan rekomendasi berbasis data vendor."""

    kebutuhan_user: RecommendationRequest
    vendor: Vendor
    match_score: float = Field(..., ge=0.0, le=100.0)
    score_breakdown: ScoreBreakdown


class GenerateExplanationResponse(BaseModel):
    """Response penjelasan rekomendasi yang terstruktur dan grounded."""

    ringkasan: str
    alasan_cocok: list[str]
    catatan_risiko: list[str]
    is_mock: bool = Field(default=True, description="True jika dihasilkan oleh layanan mock")
