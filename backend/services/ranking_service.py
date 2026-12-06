"""Layanan ranking mock untuk VendorAI-Recommender.

Bertanggung jawab memuat dataset vendor mock, memfilter kandidat berdasarkan
status, kategori (termasuk deteksi otomatis dari teks bila kategori 'Semua'),
budget, dan lead time, lalu menghitung skor kecocokan berbobot dengan toleransi
typo dan sinonim domain Firaza.
"""

from __future__ import annotations

import difflib
import json
import re
from pathlib import Path
from typing import Optional

try:
    from backend.schemas import (
        RankedVendor,
        RecommendationRequest,
        RecommendationResponse,
        ScoreBreakdown,
        Vendor,
        VendorCategory,
        VendorStatus,
    )
except ImportError:
    from schemas import (
        RankedVendor,
        RecommendationRequest,
        RecommendationResponse,
        ScoreBreakdown,
        Vendor,
        VendorCategory,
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
    "secara",
    "dalam",
    "oleh",
    "agar",
    "supaya",
    "sebagai",
    "buat",
    "pengadaan",
    "firaza",
    "lebaran",
    "ramadhan",
}

# Kamus normalisasi typo umum & sinonim ringan domain Firaza -> istilah kanonik
SYNONYM_MAP: dict[str, str] = {
    # Sajadah
    "sejadah": "sajadah",
    "sajaddah": "sajadah",
    "sajdah": "sajadah",
    "sejdah": "sajadah",
    "sholat": "sajadah",
    "salat": "sajadah",
    "solat": "sajadah",
    "shalat": "sajadah",
    "mushola": "sajadah",
    # Handuk
    "anduk": "handuk",
    "handukk": "handuk",
    "hnduk": "handuk",
    "towel": "handuk",
    "towels": "handuk",
    "terry": "handuk",
    "bath": "handuk",
    "bambu": "bamboo",
    # Hampers / Packaging
    "hamper": "hampers",
    "hampres": "hampers",
    "parcel": "hampers",
    "parsel": "hampers",
    "kado": "hampers",
    "giftbox": "hardbox",
    "hardbok": "hardbox",
    "kotak": "box",
    "dus": "box",
    "kardus": "box",
    "kemasan": "packaging",
    "bungkus": "packaging",
    "tas": "paperbag",
}

# Kata pemicu kategori beserta bobot (2 = kata produk inti, 1 = kata konteks)
CATEGORY_TRIGGERS: dict[VendorCategory, dict[str, int]] = {
    "Handuk": {
        "handuk": 3,
        "anduk": 3,
        "towel": 3,
        "terry": 2,
        "gsm": 2,
        "microfiber": 2,
        "combed": 2,
    },
    "Sajadah": {
        "sajadah": 3,
        "sejadah": 3,
        "sajaddah": 3,
        "sholat": 3,
        "salat": 3,
        "solat": 3,
        "shalat": 3,
        "chenille": 2,
        "velvet": 2,
        "rumbai": 2,
        "jacquard": 2,
    },
    "Hampers": {
        "hardbox": 3,
        "rigid": 3,
        "packaging": 3,
        "kemasan": 3,
        "paperbag": 3,
        "besek": 3,
        "rotan": 3,
        "mika": 3,
        "hangtag": 3,
        "corrugated": 3,
        "box": 2,
        "kotak": 2,
        "pita": 2,
        "parcel": 2,
        "parsel": 2,
        "kado": 2,
        "hampers": 1,
        "hamper": 1,
    },
}

_ALL_TRIGGER_WORDS: list[str] = sorted(
    {word for words in CATEGORY_TRIGGERS.values() for word in words}
)


def load_mock_vendors() -> list[Vendor]:
    """Memuat seluruh data vendor dari file mock_vendors.json."""
    with DATA_FILE.open("r", encoding="utf-8") as file:
        raw_data = json.load(file)
    return [Vendor.model_validate(item) for item in raw_data]


def filter_vendors(
    vendors: list[Vendor],
    status: Optional[str] = None,
    kategori: Optional[str] = None,
) -> list[Vendor]:
    """Memfilter daftar vendor di memori berdasarkan status dan kategori opsional."""
    filtered = vendors

    if status and status.strip():
        normalized_status = status.strip().lower()
        filtered = [v for v in filtered if v.status.lower() == normalized_status]

    if kategori and kategori.strip():
        normalized_kategori = kategori.strip().lower()
        if normalized_kategori not in {"semua", "all"}:
            filtered = [v for v in filtered if v.kategori_produk.lower() == normalized_kategori]

    return filtered


def get_vendors(
    status: Optional[str] = None,
    kategori: Optional[str] = None,
) -> list[Vendor]:
    """Mengambil daftar vendor dari mock_vendors.json dengan filter opsional."""
    return filter_vendors(load_mock_vendors(), status=status, kategori=kategori)


def _build_catalog_vocabulary(vendors: list[Vendor]) -> list[str]:
    """Membangun daftar kosakata unik dari katalog vendor untuk fuzzy matching typo."""
    vocab: set[str] = set(_ALL_TRIGGER_WORDS) | set(SYNONYM_MAP.values())
    for vendor in vendors:
        text = " ".join(
            [
                vendor.nama,
                vendor.kategori_produk,
                vendor.deskripsi_singkat,
                vendor.lokasi,
                " ".join(vendor.keunggulan),
            ]
        ).lower()
        for token in re.findall(r"[a-zA-Z0-9]+", text):
            if len(token) >= 3 and token not in STOPWORDS_ID:
                vocab.add(token)
    return sorted(vocab)


def normalize_keywords(text: str, vocabulary: Optional[list[str]] = None) -> list[str]:
    """Mengekstrak & menormalisasi kata kunci (sinonim + toleransi typo via difflib)."""
    raw_tokens = re.findall(r"[a-zA-Z0-9]+", text.lower())
    normalized: list[str] = []

    for token in raw_tokens:
        if len(token) < 3 or token in STOPWORDS_ID:
            continue

        canonical = SYNONYM_MAP.get(token, token)
        if canonical not in normalized:
            normalized.append(canonical)

        # Jika token belum persis cocok di kosakata, coba cari typo terdekat via difflib
        if vocabulary and canonical not in vocabulary and len(canonical) >= 4:
            close = difflib.get_close_matches(canonical, vocabulary, n=1, cutoff=0.78)
            if close:
                matched_word = SYNONYM_MAP.get(close[0], close[0])
                if matched_word not in normalized:
                    normalized.append(matched_word)

    return normalized


def detect_category_from_text(text: str) -> Optional[VendorCategory]:
    """Mendeteksi kategori dominan dari kebutuhan_teks dengan toleransi typo/sinonim.

    Mengembalikan nama kategori jika teks jelas mengarah ke satu kategori dominan,
    atau None jika ambigu/tidak terdeteksi.
    """
    tokens = re.findall(r"[a-zA-Z0-9]+", text.lower())
    scores: dict[VendorCategory, int] = {"Handuk": 0, "Sajadah": 0, "Hampers": 0}

    for token in tokens:
        if len(token) < 3:
            continue

        candidates = [token]
        if token in SYNONYM_MAP:
            candidates.append(SYNONYM_MAP[token])
        elif len(token) >= 4:
            close = difflib.get_close_matches(token, _ALL_TRIGGER_WORDS, n=1, cutoff=0.78)
            if close:
                candidates.append(close[0])
                if close[0] in SYNONYM_MAP:
                    candidates.append(SYNONYM_MAP[close[0]])

        # Catat skor tertinggi untuk token ini per kategori agar tidak double-count
        for cat, trigger_weights in CATEGORY_TRIGGERS.items():
            best_weight = max((trigger_weights.get(c, 0) for c in candidates), default=0)
            scores[cat] += best_weight

    ranked_cats = sorted(scores.items(), key=lambda pair: pair[1], reverse=True)
    top_cat, top_score = ranked_cats[0]
    second_score = ranked_cats[1][1]

    # Hanya pilih otomatis bila ada satu kategori yang jelas unggul
    if top_score > 0 and top_score > second_score:
        return top_cat
    return None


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


def _compute_keyword_score(
    vendor: Vendor,
    keywords: list[str],
    detected_category: Optional[VendorCategory],
) -> float:
    searchable_text = " ".join(
        [
            vendor.nama,
            vendor.kategori_produk,
            vendor.deskripsi_singkat,
            vendor.lokasi,
            " ".join(vendor.keunggulan),
        ]
    ).lower()
    vendor_tokens = set(re.findall(r"[a-zA-Z0-9]+", searchable_text))

    if not keywords:
        base_score = 60.0
    else:
        matched = 0.0
        for kw in keywords:
            if kw in searchable_text:
                matched += 1.0
            elif len(kw) >= 4 and difflib.get_close_matches(kw, vendor_tokens, n=1, cutoff=0.8):
                matched += 0.85
        ratio = matched / len(keywords)
        # Rentang lebar (15 - 100) agar kecocokan teks benar-benar membedakan relevansi
        base_score = 15.0 + ratio * 85.0

    # Bonus/penalti ringan jika kategori terdeteksi dari teks
    if detected_category is not None:
        if vendor.kategori_produk == detected_category:
            base_score = min(100.0, base_score + 10.0)
        else:
            base_score = max(0.0, base_score - 25.0)

    return _clamp_score(base_score)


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
    vendors: Optional[list[Vendor]] = None,
) -> RecommendationResponse:
    # TODO [DATA SCIENCE]: Ganti logika di fungsi ini dengan model ML ranking tanpa mengubah format input & output.
    """Memfilter dan meranking vendor sesuai kebutuhan pengadaan user."""
    source_vendors = vendors if vendors is not None else load_mock_vendors()
    all_status_vendors = filter_vendors(source_vendors, status=target_status)
    vocabulary = _build_catalog_vocabulary(all_status_vendors)

    explicit_category = (
        request.kategori.strip()
        if request.kategori and request.kategori.strip().lower() not in {"semua", "all"}
        else None
    )
    detected_category = detect_category_from_text(request.kebutuhan_teks)

    # Jika user memilih Semua / None namun teks jelas merujuk 1 kategori, prioritaskan kategori tersebut
    effective_category = explicit_category or detected_category
    auto_filtered_category = explicit_category is None and detected_category is not None

    candidates = filter_vendors(
        all_status_vendors,
        status=target_status,
        kategori=effective_category,
    )
    label_status = "vendor existing" if target_status == "existing" else "kandidat vendor baru"

    if not candidates:
        kategori_info = f" pada kategori '{effective_category}'" if effective_category else ""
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

    keywords = normalize_keywords(request.kebutuhan_teks, vocabulary=vocabulary)
    prices = [v.harga_rata2 for v in filtered_candidates]
    min_price = min(prices)
    max_price = max(prices)

    ranked_items: list[RankedVendor] = []
    for vendor in filtered_candidates:
        harga_score = _compute_harga_score(vendor, request.budget_maksimal, min_price, max_price)
        kualitas_score = _compute_kualitas_score(vendor)
        lead_time_score = _compute_lead_time_score(vendor, request.max_lead_time_hari)
        riwayat_score = _compute_riwayat_score(vendor)
        keyword_score = _compute_keyword_score(vendor, keywords, detected_category)

        # Bobot relevansi teks/produk dibuat dominan agar hasil selalu sesuai produk yang diminta
        if target_status == "existing":
            raw_match = (
                0.35 * keyword_score
                + 0.22 * harga_score
                + 0.18 * kualitas_score
                + 0.13 * lead_time_score
                + 0.12 * riwayat_score
            )
        else:
            raw_match = (
                0.38 * keyword_score
                + 0.24 * harga_score
                + 0.22 * kualitas_score
                + 0.16 * lead_time_score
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
    auto_cat_note = (
        f" (kategori '{detected_category}' terdeteksi otomatis dari deskripsi Anda)"
        if auto_filtered_category
        else ""
    )

    if is_relaxed:
        message = (
            f"Tidak ada {label_status} yang memenuhi seluruh batas budget/lead time secara ketat. "
            f"Menampilkan {total_found} kandidat terdekat dalam batas toleransi sebagai alternatif{auto_cat_note}."
        )
    else:
        message = (
            f"Ditemukan {total_found} {label_status} yang sesuai dengan kriteria pengadaan Anda{auto_cat_note}."
        )

    return RecommendationResponse(
        recommendations=ranked_items,
        total_found=total_found,
        message=message,
    )
