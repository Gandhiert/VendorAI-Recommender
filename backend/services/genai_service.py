"""Layanan penjelasan rekomendasi mock (grounded) untuk VendorAI-Recommender.

Menghasilkan ringkasan, alasan kecocokan, dan catatan risiko dalam Bahasa Indonesia
yang sepenuhnya berpijak pada data aktual vendor dan parameter kebutuhan user.
"""

from __future__ import annotations

import re

try:
    from backend.schemas import (
        GenerateExplanationRequest,
        GenerateExplanationResponse,
    )
    from backend.services.ranking_service import STOPWORDS_ID
except ImportError:
    from schemas import (
        GenerateExplanationRequest,
        GenerateExplanationResponse,
    )
    from services.ranking_service import STOPWORDS_ID


def _format_idr(amount: int) -> str:
    """Memformat integer menjadi format Rupiah Indonesia, mis. Rp 48.000."""
    return f"Rp {amount:,.0f}".replace(",", ".")


def _find_matched_keywords(kebutuhan_teks: str, vendor_text: str) -> list[str]:
    tokens = re.findall(r"[a-zA-Z0-9]+", kebutuhan_teks.lower())
    searchable = vendor_text.lower()
    matched: list[str] = []
    for token in tokens:
        if len(token) >= 3 and token not in STOPWORDS_ID and token in searchable and token not in matched:
            matched.append(token)
    return matched


def generate_vendor_explanation(
    request: GenerateExplanationRequest,
) -> GenerateExplanationResponse:
    # TODO [GENAI]: Ganti logika di fungsi ini dengan integrasi Gemini/OpenAI API dengan prompt yang grounded ke data vendor.
    """Menyusun penjelasan dinamis berbahasa Indonesia yang 100% grounded ke data vendor."""
    vendor = request.vendor
    kebutuhan = request.kebutuhan_user
    breakdown = request.score_breakdown
    match_score = request.match_score

    harga_str = _format_idr(vendor.harga_rata2)
    status_label = "vendor existing" if vendor.status == "existing" else "kandidat vendor baru"

    # 1. Susun ringkasan utama yang grounded pada angka nyata
    if vendor.status == "existing":
        riwayat_kalimat = f"didukung rekam jejak {vendor.jumlah_transaksi} transaksi sebelumnya bersama Firaza"
    else:
        riwayat_kalimat = "berstatus kandidat baru (0 transaksi historis dengan Firaza)"

    ringkasan_parts = [
        (
            f"{vendor.nama} ({status_label} kategori {vendor.kategori_produk} asal {vendor.lokasi}) "
            f"memperoleh skor kecocokan {match_score:.1f}/100."
        ),
        (
            f"Vendor ini menawarkan harga rata-rata {harga_str}/pcs dengan rating {vendor.rating:.1f}/5.0, "
            f"lead time {vendor.lead_time_hari} hari, MOQ {vendor.min_order} pcs, serta {riwayat_kalimat}."
        ),
    ]

    if kebutuhan.budget_maksimal is not None:
        budget_str = _format_idr(kebutuhan.budget_maksimal)
        selisih = kebutuhan.budget_maksimal - vendor.harga_rata2
        if selisih >= 0:
            ringkasan_parts.append(
                f"Harga tersebut berada di dalam batas budget Anda ({budget_str}/pcs) "
                f"dengan selisih hemat {_format_idr(selisih)}/pcs."
            )
        else:
            ringkasan_parts.append(
                f"Harga tersebut melebihi budget maksimal Anda ({budget_str}/pcs) "
                f"sebesar {_format_idr(abs(selisih))}/pcs sehingga perlu pertimbangan negosiasi."
            )

    ringkasan = " ".join(ringkasan_parts)

    # 2. Susun alasan kecocokan yang grounded
    alasan_cocok: list[str] = []

    if kebutuhan.budget_maksimal is not None:
        if vendor.harga_rata2 <= kebutuhan.budget_maksimal:
            hemat = kebutuhan.budget_maksimal - vendor.harga_rata2
            persen_hemat = (hemat / kebutuhan.budget_maksimal) * 100
            alasan_cocok.append(
                f"Efisiensi harga: rata-rata {harga_str}/pcs masih masuk budget {_format_idr(kebutuhan.budget_maksimal)}/pcs "
                f"(hemat {_format_idr(hemat)}/pcs atau {persen_hemat:.1f}%, skor harga {breakdown.harga_score:.1f}/100)."
            )
    else:
        alasan_cocok.append(
            f"Harga rata-rata {harga_str}/pcs dinilai kompetitif di kategorinya (skor harga {breakdown.harga_score:.1f}/100)."
        )

    alasan_cocok.append(
        f"Kualitas terjaga dengan rating {vendor.rating:.1f}/5.0 (skor kualitas {breakdown.kualitas_score:.1f}/100)."
    )

    if kebutuhan.max_lead_time_hari is not None:
        if vendor.lead_time_hari <= kebutuhan.max_lead_time_hari:
            selisih_hari = kebutuhan.max_lead_time_hari - vendor.lead_time_hari
            alasan_cocok.append(
                f"Lead time {vendor.lead_time_hari} hari memenuhi target maksimal {kebutuhan.max_lead_time_hari} hari "
                f"(lebih cepat {selisih_hari} hari, skor lead time {breakdown.lead_time_score:.1f}/100)."
            )
    elif vendor.lead_time_hari <= 8:
        alasan_cocok.append(
            f"Estimasi pengerjaan relatif cepat yaitu {vendor.lead_time_hari} hari (skor lead time {breakdown.lead_time_score:.1f}/100)."
        )

    if vendor.jumlah_transaksi > 0:
        alasan_cocok.append(
            f"Memiliki riwayat kerja sama terbukti sebanyak {vendor.jumlah_transaksi} transaksi dengan Firaza "
            f"(skor riwayat {breakdown.riwayat_score:.1f}/100)."
        )

    if kebutuhan.jumlah_kebutuhan is not None and kebutuhan.jumlah_kebutuhan >= vendor.min_order:
        alasan_cocok.append(
            f"Jumlah kebutuhan Anda ({kebutuhan.jumlah_kebutuhan} pcs) telah memenuhi syarat minimum order vendor ({vendor.min_order} pcs)."
        )

    vendor_profile_text = " ".join(
        [vendor.nama, vendor.kategori_produk, vendor.deskripsi_singkat, vendor.lokasi, " ".join(vendor.keunggulan)]
    )
    matched_keywords = _find_matched_keywords(kebutuhan.kebutuhan_teks, vendor_profile_text)
    if matched_keywords:
        top_kw = ", ".join(matched_keywords[:5])
        alasan_cocok.append(
            f"Profil vendor cocok dengan kata kunci kebutuhan Anda: {top_kw}."
        )

    if vendor.keunggulan:
        alasan_cocok.append(f"Keunggulan utama vendor: {vendor.keunggulan[0]}.")

    # 3. Susun catatan risiko yang objektif dan grounded
    catatan_risiko: list[str] = []

    if kebutuhan.budget_maksimal is not None:
        if vendor.harga_rata2 > kebutuhan.budget_maksimal:
            lebih = vendor.harga_rata2 - kebutuhan.budget_maksimal
            persen_lebih = (lebih / kebutuhan.budget_maksimal) * 100
            catatan_risiko.append(
                f"Harga rata-rata {harga_str}/pcs melebihi budget maksimal {_format_idr(kebutuhan.budget_maksimal)}/pcs "
                f"sebesar {_format_idr(lebih)}/pcs (+{persen_lebih:.1f}%). Pertimbangkan negosiasi harga volume."
            )
        elif vendor.harga_rata2 >= int(kebutuhan.budget_maksimal * 0.9):
            rasio_budget = (vendor.harga_rata2 / kebutuhan.budget_maksimal) * 100
            catatan_risiko.append(
                f"Harga {harga_str}/pcs sudah mencapai {rasio_budget:.1f}% dari batas budget {_format_idr(kebutuhan.budget_maksimal)}/pcs; "
                f"ruang margin untuk biaya tambahan (ongkir/custom) cukup tipis."
            )

    if kebutuhan.max_lead_time_hari is not None:
        if vendor.lead_time_hari > kebutuhan.max_lead_time_hari:
            telat = vendor.lead_time_hari - kebutuhan.max_lead_time_hari
            catatan_risiko.append(
                f"Lead time vendor ({vendor.lead_time_hari} hari) lebih lama {telat} hari dari batas target "
                f"{kebutuhan.max_lead_time_hari} hari."
            )
        elif vendor.lead_time_hari >= kebutuhan.max_lead_time_hari - 1:
            catatan_risiko.append(
                f"Lead time {vendor.lead_time_hari} hari sangat mendekati tenggat {kebutuhan.max_lead_time_hari} hari; "
                f"pastikan jadwal PO dan buffer pengiriman disepakati sejak awal."
            )
    elif vendor.lead_time_hari >= 10:
        catatan_risiko.append(
            f"Lead time pengerjaan cukup panjang ({vendor.lead_time_hari} hari); lakukan pemesanan lebih awal untuk menghindari keterlambatan."
        )

    if kebutuhan.jumlah_kebutuhan is not None and kebutuhan.jumlah_kebutuhan < vendor.min_order:
        kurang = vendor.min_order - kebutuhan.jumlah_kebutuhan
        catatan_risiko.append(
            f"Kebutuhan Anda ({kebutuhan.jumlah_kebutuhan} pcs) di bawah MOQ vendor ({vendor.min_order} pcs, selisih {kurang} pcs); "
            f"perlu negosiasi penurunan MOQ atau penyesuaian volume order."
        )

    if vendor.status == "baru" or vendor.jumlah_transaksi == 0:
        catatan_risiko.append(
            "Vendor berstatus kandidat baru dengan 0 transaksi historis bersama Firaza; "
            "disarankan meminta sampel fisik dan memulai dari PO uji coba skala kecil."
        )

    if vendor.rating < 4.3:
        catatan_risiko.append(
            f"Rating vendor saat ini {vendor.rating:.1f}/5.0 (di bawah 4.3); disarankan memperketat inspeksi QC saat barang diterima."
        )

    if kebutuhan.kategori and kebutuhan.kategori.strip().lower() not in {"semua", "all"}:
        if vendor.kategori_produk.lower() != kebutuhan.kategori.strip().lower():
            catatan_risiko.append(
                f"Kategori vendor ({vendor.kategori_produk}) berbeda dari kategori yang diminta ({kebutuhan.kategori})."
            )

    if not catatan_risiko:
        catatan_risiko.append(
            f"Tidak ada risiko mayor yang terdeteksi dari data angka saat ini; tetap verifikasi ketersediaan stok, "
            f"MOQ {vendor.min_order} pcs, dan estimasi ongkir dari {vendor.lokasi} sebelum PO final."
        )

    return GenerateExplanationResponse(
        ringkasan=ringkasan,
        alasan_cocok=alasan_cocok,
        catatan_risiko=catatan_risiko,
        is_mock=True,
    )
