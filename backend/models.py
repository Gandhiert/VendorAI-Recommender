"""SQLAlchemy ORM models untuk tabel vendors dan search_history."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import DateTime, Float, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

try:
    from backend.database import Base
except ImportError:
    from database import Base


class VendorORM(Base):
    """Tabel katalog vendor pengadaan Firaza."""

    __tablename__ = "vendors"

    vendor_id: Mapped[str] = mapped_column(String(50), primary_key=True, index=True)
    nama: Mapped[str] = mapped_column(String(200), nullable=False)
    kategori_produk: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    deskripsi_singkat: Mapped[str] = mapped_column(Text, nullable=False)
    harga_rata2: Mapped[int] = mapped_column(Integer, nullable=False)
    min_order: Mapped[int] = mapped_column(Integer, nullable=False)
    rating: Mapped[float] = mapped_column(Float, nullable=False)
    lead_time_hari: Mapped[int] = mapped_column(Integer, nullable=False)
    jumlah_transaksi: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    lokasi: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, index=True, default="baru")
    keunggulan: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)


class SearchHistoryORM(Base):
    """Tabel riwayat pencarian rekomendasi vendor."""

    __tablename__ = "search_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    kebutuhan_teks: Mapped[str] = mapped_column(Text, nullable=False)
    kategori: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    budget_maksimal: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    max_lead_time_hari: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    jumlah_kebutuhan: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    total_found: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    top_vendor_nama: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    top_match_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
