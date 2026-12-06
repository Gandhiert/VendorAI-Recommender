"""Layanan ranking mock untuk VendorAI-Recommender.

Bertanggung jawab memuat dataset vendor mock, memfilter kandidat berdasarkan
status, kategori, budget, dan lead time, lalu menghitung skor kecocokan berbobot.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Literal, Optional

try:
    from backend.schemas import (
        RankedVendor,
        RecommendationRequest,
        RecommendationResponse,
        ScoreBreakdown,
        Vendor,
        VendorStatus,
    )
except ImportError:
    from schemas import (
        RankedVendor,
        RecommendationRequest,
        RecommendationResponse,
        ScoreBreakdown,
        Vendor,
        VendorStatus,
    )


DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "mock_vendors.json"

STOPWORDS_ID = {
    "yang",
    "dan",
    "di",
    "ke",
    "dari",
    "untuk",
    "dengan",
    "pada",
    "atau",
    "ini",
    "itu",
    "saya",
    "kami",
    "kita",
    "butuh",
    "cari",
    "mencari",
    "ingin",
    "mau",
    "perlu",
    "vendor",
    "supplier",
    "pemasok",
    "produk",
    "barang",
    "pcs",
    "buah",
    "unit",
    "bisa",
    "ada",
    "yang",
    "secara",
    "dalam",
    "oleh",
    "agar",
    "supaya",
    "sebagai",
    "buat",
    "pengadaan",
    "firaza",
}


def load_mock_vendors() -> list[Vendor]:
    """Memuat seluruh data vendor dari file mock_vendors.json."""
    with DATA_FILE.open("r", encoding="utf-8") as file:
        raw_data = json.load(file)
    return [Vendor.model_validate(item) for item in raw_data]


def get_vendors(
    status: Optional[str] = None,
    kategori: Optional[str] = None,
) -> list[Vendor]:
    """Mengambil daftar vendor dengan filter opsional status dan kategori."""
    vendors = load_mock_vendors()

    if status and status.strip():
        normalized_status = status.strip().lower()
        vendors = [v for v in vendors if v.status.lower() == normalized_status]

    if kategori and kategori.strip():
        normalized_kategori = kategori.strip().lower()
        if normalized_kategori not in {"semua", "all"}:
            vendors = [v for v in vendors if v.kategori_produk.lower() == normalized_kategori]

    return vendors


def _extract_keywords(text: str) -> list[str]:
    """Mengekstrak kata kunci bermakna dari teks kebutuhan user."""
    tokens = re.findall(r"[a-zA-Z0-9]+", text.lower())
    keywords: list[str] = []
    for token in tokens:
        if len(token) >= 3 and token not in STOPWORDS_ID and token not in keywords:
            keywords.append(token)
    return keywords


def _clamp_score(value: float) -> float:
    return round(max(0.0, min(100.0, value)), 1)


def _compute_harga_score(
    vendor: Vendor,
    budget_maksimal: Optional[int],
    min_price: int,
    max_price: int,
) -> float:
    if budget_maksimal is not None:
        ratio = vendor.harga_rata2 / budget_maksimal
        if ratio <= 0.6:
            return 100.0
        if ratio <= 1.0:
            # Linear dari 100.0 (60% budget) ke 72.0 (100% budget)
            return _clamp_score(100.0 - ((ratio - 0.6) / 0.4) * 28.0)
        # Penalti bila melebihi budget
        return _clamp_score(72.0 - (ratio - 1.0) * 180.0)

    if max_price == min_price:
        return 80.0
    relative = (max_price - vendor.harga_rata2) / (max_price - min_price)
    return _clamp_score(60.0 + relative * 40.0)


def _compute_kualitas_score(vendor: Vendor) -> float:
    # Mapping rating 3.5 -> 50.0 hingga 5.0 -> 100.0
    return _clamp_score(50.0 + ((vendor.rating - 3.5) / 1.5) * 50.0)


def _compute_lead_time_score(vendor: Vendor, max_lead_time_hari: Optional[int]) -> float:
    if max_lead_time_hari is not None:
        if vendor.lead_time_hari <= max_lead_time_hari:
            ratio = vendor.lead_time_hari / max_lead_time_hari
            return _clamp_score(70.0 + (1.0 - ratio) * 30.0)
        over_days = vendor.lead_time_hari - max_lead_time_hari
        return _clamp_score(70.0 - over_days * 15.0)

    # Tanpa target spesifik: semakin cepat semakin tinggi skornya
    return _clamp_score(100.0 - max(0, vendor.lead_time_hari - 3) * 3.5)


def _compute_riwayat_score(vendor: Vendor) -> float:
    if vendor.jumlah_transaksi <= 0:
        return 0.0
    return _clamp_score(40.0 + min(vendor.jumlah_transaksi, 60) * 1.0)


def _compute_keyword_score(vendor: Vendor, keywords: list[str]) -> float:
    if not keywords:
        return 60.0

    searchable_text = " ".join(
        [
            vendor.nama,
            vendor.kategori_produk,
            vendor.deskripsi_singkat,
            vendor.lokasi,
            " ".join(vendor.keunggulan),
        ]
    ).lower()

    matched = sum(1 for kw in keywords if kw in searchable_text)
    ratio = matched / len(keywords)
    # Baseline 40 agar vendor yang relevan secara harga/rating tetap kompetitif
    return _clamp_score(40.0 + ratio * 60.0)


def _filter_by_constraints(
    candidates: list[Vendor],
    budget_maksimal: Optional[int],
    max_lead_time_hari: Optional[int],
) -> tuple[list[Vendor], bool]:
    """Memfilter kandidat berdasarkan budget dan lead time.

    Mengembalikan tuple (hasil_filter, is_relaxed_fallback).
    """
    strict_matches: list[Vendor] = []
    for vendor in candidates:
        budget_ok = budget_maksimal is None or vendor.harga_rata2 <= budget_maksimal
        lead_time_ok = max_lead_time_hari is None or vendor.lead_time_hari <= max_lead_time_hari
        if budget_ok and lead_time_ok:
            strict_matches.append(vendor)

    if strict_matches:
        return strict_matches, False

    # Jika tidak ada yang memenuhi secara ketat, cek alternatif terdekat (+20% budget, +3 hari lead time)
    relaxed_matches: list[Vendor] = []
    for vendor in candidates:
        budget_ok = budget_maksimal is None or vendor.harga_rata2 <= int(budget_maksimal * 1.2)
        lead_time_ok = max_lead_time_hari is None or vendor.lead_time_hari <= (max_lead_time_hari + 3)
        if budget_ok and lead_time_ok:
            relaxed_matches.append(vendor)

    return relaxed_matches, True


def rank_vendors(
    request: RecommendationRequest,
    target_status: VendorStatus = "existing",
) -> RecommendationResponse:
    # TODO [DATA SCIENCE]: Ganti logika di fungsi ini dengan model ML ranking tanpa mengubah format input & output.
    """Memfilter dan meranking vendor sesuai kebutuhan pengadaan user."""
    candidates = get_vendors(status=target_status, kategori=request.kategori)
    label_status = "vendor existing" if target_status == "existing" else "kandidat vendor baru"

    if not candidates:
        kategori_info = f" pada kategori '{request.kategori}'" if request.kategori else ""
        return RecommendationResponse(
            recommendations=[],
            total_found=0,
            message=f"Tidak ditemukan {label_status}{kategori_info} dalam katalog saat ini.",
        )

    filtered_candidates, is_relaxed = _filter_by_constraints(
        candidates=candidates,
        budget_maksimal=request.budget_maksimal,
        max_lead_time_hari=request.max_lead_time_hari,
    )

    if not filtered_candidates:
        saran = (
            " Coba longgarkan batas budget/lead time atau gunakan fitur pencarian kandidat vendor baru."
            if target_status == "existing"
            else " Coba longgarkan batas budget maksimal atau target lead time."
        )
        return RecommendationResponse(
            recommendations=[],
            total_found=0,
            message=f"Tidak ada {label_status} yang mendekati batas budget dan lead time Anda.{saran}",
        )

    keywords = _extract_keywords(request.kebutuhan_teks)
    prices = [v.harga_rata2 for v in filtered_candidates]
    min_price = min(prices)
    max_price = max(prices)

    ranked_items: list[RankedVendor] = []
    for vendor in filtered_candidates:
        harga_score = _compute_harga_score(vendor, request.budget_maksimal, min_price, max_price)
        kualitas_score = _compute_kualitas_score(vendor)
        lead_time_score = _compute_lead_time_score(vendor, request.max_lead_time_hari)
        riwayat_score = _compute_riwayat_score(vendor)
        keyword_score = _compute_keyword_score(vendor, keywords)

        if target_status == "existing":
            raw_match = (
                0.28 * harga_score
                + 0.22 * kualitas_score
                + 0.18 * lead_time_score
                + 0.17 * riwayat_score
                + 0.15 * keyword_score
            )
        else:
            # Untuk vendor baru (riwayat_score == 0), bobot didistribusikan ke dimensi yang tersedia
            raw_match = (
                0.32 * harga_score
                + 0.28 * kualitas_score
                + 0.20 * lead_time_score
                + 0.20 * keyword_score
            )

        # Penalti ringan bila jumlah kebutuhan di bawah MOQ vendor
        if request.jumlah_kebutuhan is not None and request.jumlah_kebutuhan < vendor.min_order:
            raw_match -= 8.0

        match_score = _clamp_score(raw_match)

        ranked_items.append(
            RankedVendor(
                vendor=vendor,
                match_score=match_score,
                score_breakdown=ScoreBreakdown(
                    harga_score=harga_score,
                    kualitas_score=kualitas_score,
                    lead_time_score=lead_time_score,
                    riwayat_score=riwayat_score,
                ),
            )
        )

    ranked_items.sort(
        key=lambda item: (-item.match_score, -item.vendor.rating, item.vendor.harga_rata2)
    )

    total_found = len(ranked_items)
    if is_relaxed:
        message = (
            f"Tidak ada {label_status} yang memenuhi seluruh batas budget/lead time secara ketat. "
            f"Menampilkan {total_found} kandidat terdekat dalam batas toleransi sebagai alternatif."
        )
    else:
        message = f"Ditemukan {total_found} {label_status} yang sesuai dengan kriteria pengadaan Anda."

    return RecommendationResponse(
        recommendations=ranked_items,
        total_found=total_found,
        message=message,
    )
