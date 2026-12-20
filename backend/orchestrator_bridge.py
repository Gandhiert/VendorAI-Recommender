"""Bridge terpadu untuk menjalankan Agentic Procurement Orchestrator.

Mendukung 3 mode otomatis tanpa perlu mengubah kode:
1. ``remote``: meneruskan ke ORCHESTRATOR_BASE_URL eksternal (mis. HF Space)
   dengan Bearer token aman di sisi server.
2. ``live``: menjalankan pipeline LangGraph + MongoDB Atlas + Model ML (.joblib)
   + Google Places + Shipping Adapter yang sudah tertanam di ``backend/app/``.
3. ``simulation``: fallback lokal dengan format 100% identik
   ``PublicRecommendationResponse`` saat MONGODB_URI belum dikonfigurasi
   atau saat pengujian otomatis terisolasi.
"""

from __future__ import annotations

import logging
import math
import os
import sys
import uuid
from pathlib import Path
from typing import Any, Literal, Optional

import requests

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

logger = logging.getLogger(__name__)

OrchestratorMode = Literal["live", "remote", "simulation"]

_SUPPORTED_CATEGORIES = {"handuk", "sarung", "kardus"}

_HTTP_STATUS_BY_DOMAIN = {
    "success": 200,
    "partial_success": 200,
    "no_recommendation": 200,
    "validation_error": 422,
    "processing_error": 500,
}

# Dataset simulasi realistis (berbasis format respons asli commit 5738145)
_SIMULATION_CATALOG: list[dict[str, Any]] = [
    # --- SARUNG (Surabaya & sekitarnya) ---
    {
        "vendor_id": "VND-FB36CAEF",
        "name": "Surya Baru",
        "category": "sarung",
        "keywords": ["sarung", "grosir", "tenun", "wadimor", "atlas", "katun"],
        "lat": -7.2392,
        "lon": 112.7418,
        "address": "Jl. Slompretan No.11, RT.002/RW.02, Bongkaran, Kec. Pabean Cantian, Kota Surabaya, Jawa Timur 60161, Indonesia",
        "phone": "0812-3531-1666",
        "website": "https://suryabaru.id/",
        "rating": 4.4,
        "review_count": 179,
        "review_summary": "Pelanggan menilai Surya Baru menawarkan pilihan sarung yang luas dan harga yang kompetitif, namun layanan kadang ramai terutama di jam sibuk dan area parkir terbatas. Secara keseluruhan sangat direkomendasikan untuk belanja grosir.",
        "product": {
            "match_status": "partially_matched",
            "product_name": "Sarung Tenun Grosir Aneka Motif",
            "price": None,
            "weight": None,
            "stock": None,
        },
        "base_shipping": 5100.0,
    },
    {
        "vendor_id": "VND-91D65687",
        "name": "Grosir Sarung Murah Mili Rezeki",
        "category": "sarung",
        "keywords": ["sarung", "murah", "grosir", "eceran", "lebaran", "souvenir"],
        "lat": -7.2874,
        "lon": 112.7224,
        "address": "Jl. Kembang Kuning Kramat I No.8A 10A, Pakis, Kec. Sawahan, Kota Surabaya, Jawa Timur 60256, Indonesia",
        "phone": "0812-1705-1442",
        "website": "https://business.google.com/website/sarung-murah-grosir/",
        "rating": 4.9,
        "review_count": 190,
        "review_summary": "Pelanggan memuji Grosir Sarung Murah Mili Rezeki atas harga yang sangat murah, kualitas kain bagus, layanan ramah, pengiriman cepat, serta kemudahan order online ke berbagai daerah.",
        "product": {
            "match_status": "not_found",
            "product_name": None,
            "price": None,
            "weight": None,
            "stock": None,
        },
        "base_shipping": 5100.0,
    },
    {
        "vendor_id": "VND-680ACA32",
        "name": "Toko Sarung Donggala Abdillah",
        "category": "sarung",
        "keywords": ["sarung", "donggala", "tenun", "premium", "sutera", "songket"],
        "lat": -7.2588,
        "lon": 112.7322,
        "address": "Blauran 3 No.21, RT.003/RW.02, Genteng, Kec. Genteng, Kota Surabaya, Jawa Timur 60275, Indonesia",
        "phone": "0812-3412-3030",
        "website": "https://m.facebook.com/sarung.donggala.1",
        "rating": 4.7,
        "review_count": 38,
        "review_summary": "Pelanggan menilai Toko Sarung Donggala Abdillah memiliki layanan ramah, harga terjangkau, pilihan motif lengkap, serta suasana toko yang nyaman untuk pembelian partai.",
        "product": {
            "match_status": "not_found",
            "product_name": None,
            "price": None,
            "weight": None,
            "stock": None,
        },
        "base_shipping": 5100.0,
    },
    # --- HANDUK ---
    {
        "vendor_id": "VND-HND01A2B",
        "name": "Sentra Handuk Terry Surabaya",
        "category": "handuk",
        "keywords": ["handuk", "katun", "combed", "bordir", "souvenir", "hotel", "gsm", "mandi"],
        "lat": -7.2465,
        "lon": 112.7375,
        "address": "Jl. Karet No.48, Bongkaran, Kec. Pabean Cantian, Kota Surabaya, Jawa Timur 60161, Indonesia",
        "phone": "0813-3021-8890",
        "website": "https://sentrahanduksurabaya.id/",
        "rating": 4.8,
        "review_count": 215,
        "review_summary": "Pelanggan memuji kelembutan bahan katun combed, kerapian bordir custom logo untuk hampers & souvenir, serta ketepatan waktu pengerjaan pesanan partai besar.",
        "product": {
            "match_status": "matched",
            "product_name": "Handuk Mandi Katun Combed GSM 500 (70x140 cm)",
            "price": 46500.0,
            "weight": 420.0,
            "stock": "Tersedia (PO bordir 5-7 hari)",
        },
        "base_shipping": 5500.0,
    },
    {
        "vendor_id": "VND-HND02C3D",
        "name": "Grosir Handuk & Souvenir Kapas Mulia",
        "category": "handuk",
        "keywords": ["handuk", "grosir", "murah", "souvenir", "pengajian", "microfiber", "bordir"],
        "lat": -7.2712,
        "lon": 112.7480,
        "address": "Jl. Pucang Anom Timur No.19, Kertajaya, Kec. Gubeng, Kota Surabaya, Jawa Timur 60282, Indonesia",
        "phone": "0811-3456-7721",
        "website": "https://kapasmulia.co.id/",
        "rating": 4.6,
        "review_count": 142,
        "review_summary": "Pembeli menyoroti harga grosir yang bersaing dan pilihan warna pastel yang lengkap; waktu respons WhatsApp kadang sedikit lambat saat musim Ramadhan.",
        "product": {
            "match_status": "partially_matched",
            "product_name": "Handuk Katun Carded GSM 400 Warna Pastel",
            "price": 31000.0,
            "weight": 350.0,
            "stock": None,
        },
        "base_shipping": 5100.0,
    },
    {
        "vendor_id": "VND-HND03E4F",
        "name": "CV Terry Loom Nusantara Bandung",
        "category": "handuk",
        "keywords": ["handuk", "katun", "bamboo", "premium", "bordir", "hampers", "bandung"],
        "lat": -6.9175,
        "lon": 107.6191,
        "address": "Jl. Industri Barat No.12, Cicendo, Kota Bandung, Jawa Barat 40174, Indonesia",
        "phone": "0812-2100-4455",
        "website": "https://terryloom.id/",
        "rating": 4.9,
        "review_count": 264,
        "review_summary": "Kualitas handuk setara hotel bintang lima dengan daya serap tinggi dan jahitan sangat rapi; cocok untuk paket hampers korporat premium.",
        "product": {
            "match_status": "matched",
            "product_name": "Handuk Bamboo Cotton Premium GSM 550",
            "price": 52000.0,
            "weight": 480.0,
            "stock": "Tersedia",
        },
        "base_shipping": 9000.0,
    },
    # --- KARDUS ---
    {
        "vendor_id": "VND-KRD01A9B",
        "name": "Pabrik Kardus & Box Kemas Jaya",
        "category": "kardus",
        "keywords": ["kardus", "box", "hardbox", "packaging", "hampers", "diecut", "corrugated", "custom"],
        "lat": -7.2951,
        "lon": 112.7615,
        "address": "Jl. Raya Rungkut Industri III No.27, Kutisari, Kec. Tenggilis Mejoyo, Kota Surabaya, Jawa Timur 60291, Indonesia",
        "phone": "0813-5780-2211",
        "website": "https://kemasjaya.id/",
        "rating": 4.8,
        "review_count": 186,
        "review_summary": "Pelanggan mengapresiasi ketebalan kardus corrugated dan hardbox yang kokoh, hasil sablon logo tajam, serta layanan konsultasi ukuran custom yang cepat.",
        "product": {
            "match_status": "matched",
            "product_name": "Box Hampers Die-Cut E-Flute Custom Sablon (30x25x10 cm)",
            "price": 14500.0,
            "weight": 220.0,
            "stock": "Tersedia",
        },
        "base_shipping": 5100.0,
    },
    {
        "vendor_id": "VND-KRD02C8D",
        "name": "CV Prima Karton & Hardbox Surabaya",
        "category": "kardus",
        "keywords": ["kardus", "karton", "hardbox", "magnet", "foil", "hampers", "kemasan"],
        "lat": -7.2504,
        "lon": 112.7190,
        "address": "Jl. Margomulyo Indah Blok B-14, Tandes, Kota Surabaya, Jawa Timur 60186, Indonesia",
        "phone": "0812-3009-6612",
        "website": "https://primakarton.co.id/",
        "rating": 4.7,
        "review_count": 124,
        "review_summary": "Kualitas hardbox magnet dan cetak hotprint rapi dengan harga pabrik; minimal order untuk ukuran custom cukup ketat namun sesuai kualitas.",
        "product": {
            "match_status": "partially_matched",
            "product_name": "Rigid Hardbox Magnet Kemasan Hampers",
            "price": 32000.0,
            "weight": 350.0,
            "stock": None,
        },
        "base_shipping": 5500.0,
    },
    {
        "vendor_id": "VND-KRD03E7F",
        "name": "Toko Dus & Packaging Sentosa",
        "category": "kardus",
        "keywords": ["kardus", "dus", "box", "kraft", "polos", "packing", "murah", "ready"],
        "lat": -7.2660,
        "lon": 112.7420,
        "address": "Jl. Kaliasin Pompa No.8, Kedungdoro, Kec. Tegalsari, Kota Surabaya, Jawa Timur 60261, Indonesia",
        "phone": "0857-3112-9040",
        "website": None,
        "rating": 4.5,
        "review_count": 97,
        "review_summary": "Stok kardus polos dan box hampers siap kirim selalu lengkap dengan harga ekonomis, cocok untuk kebutuhan mendesak tanpa harus menunggu cetak custom.",
        "product": {
            "match_status": "not_found",
            "product_name": None,
            "price": None,
            "weight": None,
            "stock": None,
        },
        "base_shipping": 5100.0,
    },
]

_orchestrator_runtime_status: dict[str, Any] = {
    "models_initialized": False,
    "curation_model_loaded": False,
    "ranking_model_loaded": False,
    "embedded_import_ok": False,
    "embedded_import_error": None,
}


def _env_truthy(name: str) -> bool:
    return os.getenv(name, "").strip().lower() in {"1", "true", "yes", "on"}


def _is_mongodb_configured() -> bool:
    uri = os.getenv("MONGODB_URI", "").strip()
    if not uri:
        return False
    # Abaikan placeholder .env.example
    if "<user>" in uri or "<password>" in uri or "<cluster>" in uri:
        return False
    return True


def _is_llm_configured() -> bool:
    key = (os.getenv("OPENROUTER_API_KEY") or os.getenv("LLM_API_KEY") or "").strip()
    if not key or "your_" in key.lower():
        return False
    return True


def _get_remote_url() -> str:
    return os.getenv("ORCHESTRATOR_BASE_URL", "").strip().rstrip("/")


def detect_orchestrator_mode() -> OrchestratorMode:
    """Menentukan mode orchestrator aktif secara otomatis."""
    if _env_truthy("ORCHESTRATOR_FORCE_SIMULATION"):
        return "simulation"
    if _get_remote_url():
        return "remote"
    if _is_mongodb_configured() and _orchestrator_runtime_status["embedded_import_ok"]:
        return "live"
    return "simulation"


def startup_orchestrator() -> None:
    """Inisialisasi Model 1 & Model 2 (.joblib) saat FastAPI startup bila tersedia."""
    try:
        from app.models.model_loader import model_loader  # type: ignore

        model_loader.load()
        _orchestrator_runtime_status["embedded_import_ok"] = True
        _orchestrator_runtime_status["models_initialized"] = True
        _orchestrator_runtime_status["curation_model_loaded"] = bool(model_loader.curation_ready)
        _orchestrator_runtime_status["ranking_model_loaded"] = bool(model_loader.ranking_ready)
        _orchestrator_runtime_status["embedded_import_error"] = None
    except Exception as exc:  # noqa: BLE001
        _orchestrator_runtime_status["embedded_import_ok"] = False
        _orchestrator_runtime_status["embedded_import_error"] = f"{type(exc).__name__}: {exc}"
        logger.warning(
            "Embedded orchestrator packages/models belum siap (%s); berjalan di mode fallback/remote.",
            type(exc).__name__,
        )


def get_orchestrator_health_info() -> dict[str, Any]:
    """Ringkasan status orchestrator tanpa mengekspos rahasia."""
    return {
        "orchestrator_mode": detect_orchestrator_mode(),
        "mongodb_configured": _is_mongodb_configured(),
        "llm_configured": _is_llm_configured(),
        "curation_model_loaded": bool(_orchestrator_runtime_status["curation_model_loaded"]),
        "ranking_model_loaded": bool(_orchestrator_runtime_status["ranking_model_loaded"]),
    }


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def _format_comma_num(val: float, decimals: int = 1) -> str:
    return f"{val:.{decimals}f}".replace(".", ",")


def _run_simulation(payload: dict[str, Any]) -> tuple[int, dict[str, Any], OrchestratorMode]:
    """Menghasilkan respons simulasi 100% identik PublicRecommendationResponse."""
    request_id = str(uuid.uuid4())
    product = payload.get("product") or {}
    user_loc = payload.get("user_location") or {}
    weights = payload.get("weights") or {"distance": 0.4, "rating": 0.3, "review_count": 0.3}
    shipping_pref = payload.get("shipping") or {"enabled": True}

    category = str(product.get("category") or "").strip().lower()
    keyword = str(product.get("keyword") or "").strip().lower()
    quantity = int(product.get("quantity") or 1)
    max_distance_km = float(payload.get("max_distance_km") or 25.0)
    top_k = min(3, max(1, int(payload.get("top_k") or 3)))

    user_lat = float(user_loc.get("latitude", -7.2575))
    user_lon = float(user_loc.get("longitude", 112.7521))

    # Guardrail konsisten dengan commit 5738145: kategori didukung hanya handuk/sarung/kardus
    if category not in _SUPPORTED_CATEGORIES:
        return (
            200,
            {
                "request_id": request_id,
                "status": "no_recommendation",
                "message": (
                    f"Kategori '{category}' belum didukung oleh model kurasi saat ini. "
                    "Gunakan kategori handuk, sarung, atau kardus."
                ),
                "summary": {
                    "total_vendors": 0,
                    "recommendation": (
                        "Tidak ada rekomendasi vendor karena kategori produk di luar cakupan "
                        "dataset terkurasi (handuk, sarung, kardus)."
                    ),
                },
                "vendors": [],
                "metadata": {
                    "business_enrichment": "skipped",
                    "product_enrichment": "skipped",
                    "shipping_enrichment": "skipped",
                },
                "orchestrator_mode": "simulation",
            },
            "simulation",
        )

    candidates = []
    for item in _SIMULATION_CATALOG:
        if item["category"] != category:
            continue
        dist = _haversine_km(user_lat, user_lon, item["lat"], item["lon"])
        # Jika user di luar Surabaya untuk demo simulasi, tetap tampilkan vendor jika <= max_distance_km
        if dist <= max_distance_km:
            candidates.append((item, dist))

    if not candidates:
        return (
            200,
            {
                "request_id": request_id,
                "status": "no_recommendation",
                "message": (
                    f"Tidak ditemukan vendor kategori '{category}' dalam radius "
                    f"{max_distance_km:.0f} km dari lokasi Anda."
                ),
                "summary": {
                    "total_vendors": 0,
                    "recommendation": (
                        f"Belum ada vendor {category} tervalidasi dalam radius {max_distance_km:.0f} km. "
                        "Coba perbesar batas jarak maksimal atau pilih titik lokasi di sekitar Surabaya/Bandung."
                    ),
                },
                "vendors": [],
                "metadata": {
                    "business_enrichment": "skipped",
                    "product_enrichment": "skipped",
                    "shipping_enrichment": "skipped",
                },
                "orchestrator_mode": "simulation",
            },
            "simulation",
        )

    max_reviews = max(item["review_count"] for item, _ in candidates) or 1
    kw_tokens = [tok for tok in keyword.split() if len(tok) >= 3]

    scored: list[tuple[float, dict[str, Any], float]] = []
    for item, dist in candidates:
        s_dist = max(0.0, 1.0 - (dist / max(max_distance_km, 1.0)))
        s_rating = max(0.0, min(1.0, (item["rating"] - 3.0) / 2.0))
        s_reviews = math.log1p(item["review_count"]) / max(math.log1p(max_reviews), 1e-6)

        base_score = (
            float(weights.get("distance", 0.4)) * s_dist
            + float(weights.get("rating", 0.3)) * s_rating
            + float(weights.get("review_count", 0.3)) * s_reviews
        )
        searchable = " ".join(
            [item["name"], item["category"], " ".join(item["keywords"]), item["review_summary"]]
        ).lower()
        kw_hits = sum(1 for tok in kw_tokens if tok in searchable)
        s_text = (kw_hits / len(kw_tokens)) if kw_tokens else 0.75

        final_score = round(max(0.0, min(1.0, 0.70 * base_score + 0.30 * s_text)), 6)
        scored.append((final_score, item, dist))

    scored.sort(key=lambda row: (-row[0], row[2], -row[1]["review_count"], row[1]["vendor_id"]))
    selected = scored[:top_k]

    shipping_enabled = bool(shipping_pref.get("enabled", True))
    weight_per_unit = float(shipping_pref.get("weight_per_unit_gram") or 400.0)
    total_weight_kg = max(
        1,
        math.ceil(
            float(shipping_pref.get("total_weight_gram") or (weight_per_unit * quantity)) / 1000.0
        ),
    )

    vendors_out: list[dict[str, Any]] = []
    matched_products = 0
    partial_products = 0
    total_count = len(selected)

    for rank_idx, (score, item, dist) in enumerate(selected, start=1):
        prod = dict(item["product"])
        match_status = prod.get("match_status")
        if match_status == "matched":
            matched_products += 1
            prod_note = "Data produk dan estimasi harga tersedia dari katalog vendor"
        elif match_status == "partially_matched":
            partial_products += 1
            prod_note = "Data produknya baru cocok sebagian, sehingga harga, berat, dan stok perlu dikonfirmasi"
        else:
            prod_note = "Data produknya belum ditemukan, sehingga harga dan ketersediaan perlu dikonfirmasi"

        if shipping_enabled:
            unit_ship = item["base_shipping"] * total_weight_kg
            shipping_obj = {
                "status": "available",
                "cheapest_options": [
                    {
                        "courier": "SiCepat",
                        "service": "Harga Mulai Lima Ribu",
                        "total_price": round(unit_ship, 1),
                        "etd": "3-5",
                    },
                    {
                        "courier": "JNT Express",
                        "service": "EZ",
                        "total_price": round(unit_ship + 100.0 * total_weight_kg, 1),
                        "etd": "2-4",
                    },
                    {
                        "courier": "SiCepat",
                        "service": "Regular",
                        "total_price": round(unit_ship + 400.0 * total_weight_kg, 1),
                        "etd": "1-2",
                    },
                ],
            }
            ship_note = "pilihan pengiriman tersedia."
        else:
            shipping_obj = {"status": "not_requested", "cheapest_options": []}
            ship_note = "estimasi pengiriman tidak diminta."

        reason = (
            f"{item['name']} berada di peringkat {rank_idx} dari {total_count} "
            f"dengan rating Google Maps {_format_comma_num(item['rating'], 1)} dari {item['review_count']} ulasan "
            f"dan berjarak {_format_comma_num(dist, 2)} km dari lokasi Anda. "
            f"{prod_note}; {ship_note}"
        )

        vendors_out.append(
            {
                "vendor_id": item["vendor_id"],
                "rank": rank_idx,
                "name": item["name"],
                "category": item["category"],
                "ranking_score": score,
                "location": {"address": item["address"], "distance_km": dist},
                "contact": {"phone": item["phone"], "website": item["website"]},
                "business": {
                    "rating": item["rating"],
                    "review_count": item["review_count"],
                    "review_summary": item["review_summary"],
                },
                "product": prod,
                "shipping": shipping_obj,
                "reason": reason,
            }
        )

    if matched_products == total_count:
        overall_status = "success"
        prod_meta = "success"
    elif matched_products > 0 or partial_products > 0:
        overall_status = "partial_success"
        prod_meta = "partial"
    else:
        overall_status = "partial_success"
        prod_meta = "unavailable"

    top_v = vendors_out[0]
    if top_v["product"]["match_status"] == "matched":
        top_summary_tail = "data produk dan estimasi harganya sudah terverifikasi."
    elif top_v["product"]["match_status"] == "partially_matched":
        top_summary_tail = (
            "data produknya baru cocok sebagian, sehingga harga, berat, dan stok perlu dikonfirmasi."
        )
    else:
        top_summary_tail = "data produknya belum ditemukan secara online, sehingga harga dan stok perlu dikonfirmasi langsung."

    summary_text = (
        f"{top_v['name']} menjadi rekomendasi utama (peringkat 1 dari {total_count}) "
        f"dengan jarak {_format_comma_num(top_v['location']['distance_km'], 2)} km "
        f"dan rating {_format_comma_num(top_v['business']['rating'], 1)}; {top_summary_tail}"
    )

    return (
        200,
        {
            "request_id": request_id,
            "status": overall_status,
            "message": "Rekomendasi vendor berhasil dibuat.",
            "summary": {
                "total_vendors": total_count,
                "recommendation": summary_text,
            },
            "vendors": vendors_out,
            "metadata": {
                "business_enrichment": "success",
                "product_enrichment": prod_meta,
                "shipping_enrichment": "success" if shipping_enabled else "skipped",
            },
            "orchestrator_mode": "simulation",
        },
        "simulation",
    )


async def _run_embedded_live(
    payload: dict[str, Any],
) -> tuple[int, dict[str, Any], OrchestratorMode]:
    """Menjalankan pipeline LangGraph Orchestrator asli di dalam proses FastAPI."""
    from app.database.mongodb import get_database  # type: ignore
    from app.database.repositories import RecommendationLogRepository  # type: ignore
    from app.graph.runner import run_recommendation_with_trace  # type: ignore
    from app.services.recommendation_service import RecommendationService  # type: ignore
    from app.services.response_formatter import format_public_recommendation_response  # type: ignore

    service = RecommendationService(
        log_repository=RecommendationLogRepository(get_database()),
        runner=run_recommendation_with_trace,
    )
    result = await service.submit(payload)
    formatted = format_public_recommendation_response(result)
    formatted["orchestrator_mode"] = "live"
    domain_status = str(formatted.get("status") or "processing_error")
    http_code = _HTTP_STATUS_BY_DOMAIN.get(domain_status, 500)
    return http_code, formatted, "live"


def _run_remote(
    payload: dict[str, Any],
    request_id_header: Optional[str] = None,
) -> tuple[int, dict[str, Any], OrchestratorMode]:
    """Meneruskan request ke Orchestrator eksternal (mis. Hugging Face Space)."""
    base_url = _get_remote_url()
    token = os.getenv("ORCHESTRATOR_SERVICE_TOKEN", "").strip()
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if request_id_header:
        headers["X-Request-ID"] = request_id_header

    try:
        resp = requests.post(
            f"{base_url}/api/v1/recommendations",
            json=payload,
            headers=headers,
            timeout=120,
        )
    except requests.Timeout:
        return (
            504,
            {
                "detail": (
                    "Orchestrator AI membutuhkan waktu terlalu lama (timeout 120 detik). "
                    "Silakan coba lagi sebentar lagi."
                )
            },
            "remote",
        )
    except requests.RequestException:
        return (
            502,
            {"detail": "Gagal menghubungi layanan Orchestrator AI eksternal."},
            "remote",
        )

    if resp.status_code == 401:
        logger.error("Token ORCHESTRATOR_SERVICE_TOKEN ditolak (401) oleh orchestrator remote.")
        return (
            502,
            {"detail": "Konfigurasi autentikasi layanan AI sedang bermasalah. Hubungi admin."},
            "remote",
        )

    try:
        body = resp.json()
    except ValueError:
        return (
            502,
            {"detail": f"Respons tidak valid dari Orchestrator AI (HTTP {resp.status_code})."},
            "remote",
        )

    if isinstance(body, dict) and "vendors" in body:
        body["orchestrator_mode"] = "remote"
    return resp.status_code, body, "remote"


async def _run_embedded_live_discovery(
    payload: dict[str, Any],
) -> tuple[int, dict[str, Any], OrchestratorMode]:
    """Menjalankan pipeline AI Discovery (Google Places eksternal) secara embedded."""
    from app.database.mongodb import get_database  # type: ignore
    from app.database.repositories import RecommendationLogRepository  # type: ignore
    from app.graph.runner import run_ai_discovery_with_trace  # type: ignore
    from app.services.recommendation_service import RecommendationService  # type: ignore
    from app.services.response_formatter import format_ai_discovery_response  # type: ignore

    payload_copy = dict(payload)
    payload_copy["top_k"] = max(1, min(3, int(payload_copy.get("top_k") or 3)))
    payload_copy["_route"] = "ai_discovery"

    service = RecommendationService(
        log_repository=RecommendationLogRepository(get_database()),
        runner=run_ai_discovery_with_trace,
    )
    result = await service.submit(payload_copy)
    formatted = format_ai_discovery_response(result)
    formatted["orchestrator_mode"] = "live"
    domain_status = str(formatted.get("status") or "processing_error")
    http_code = _HTTP_STATUS_BY_DOMAIN.get(domain_status, 500)
    return http_code, formatted, "live"


def _run_simulation_discovery(
    payload: dict[str, Any],
) -> tuple[int, dict[str, Any], OrchestratorMode]:
    """Simulasi AI Discovery (Google Places) lengkap dengan vendor_record siap CRUD."""
    request_id = str(uuid.uuid4())
    product = payload.get("product") or {}
    user_loc = payload.get("user_location") or {}
    shipping_pref = payload.get("shipping") or {"enabled": True}

    category = str(product.get("category") or "handuk").strip().lower()
    if category not in _SUPPORTED_CATEGORIES:
        return (
            200,
            {
                "request_id": request_id,
                "status": "no_recommendation",
                "message": (
                    f"Kategori '{category}' belum didukung. Gunakan handuk, sarung, atau kardus."
                ),
                "summary": {
                    "total_vendors": 0,
                    "recommendation": "Tidak ada kandidat eksternal karena kategori di luar cakupan.",
                },
                "vendors": [],
                "metadata": {
                    "mode": "ai_discovery",
                    "business_enrichment": "skipped",
                    "product_enrichment": "skipped",
                    "shipping_enrichment": "skipped",
                },
                "orchestrator_mode": "simulation",
            },
            "simulation",
        )

    user_lat = float(user_loc.get("latitude", -6.1865))
    user_lon = float(user_loc.get("longitude", 106.8341))
    city_label = str(user_loc.get("address_text") or "Lokasi Anda").split(",")[0].strip() or "Kota Anda"
    shipping_enabled = bool(shipping_pref.get("enabled", True))

    templates = [
        (f"Sentra Grosir {category.title()} Nusantara {city_label}", 0.012, 0.009, 4.8, 86, "0812-8801-2345"),
        (f"Toko {category.title()} Berkarya {city_label}", -0.018, 0.014, 4.6, 52, "0813-7745-9012"),
    ]

    vendors_out: list[dict[str, Any]] = []
    for idx, (name, dlat, dlon, rating, rev_count, phone) in enumerate(templates, start=1):
        lat = round(user_lat + dlat, 6)
        lon = round(user_lon + dlon, 6)
        dist = _haversine_km(user_lat, user_lon, lat, lon)
        vid = f"VND-AI{category[:2].upper()}{idx}{uuid.uuid4().hex[:4].upper()}"
        place_id = f"ChIJ_SIM_{category}_{idx}_{abs(int(lat * 100))}"
        address = f"Jl. Niaga Utama No.{10 * idx}, {city_label}, Indonesia"

        shipping_obj = (
            {
                "status": "available",
                "cheapest_options": [
                    {
                        "courier": "JNT Cargo",
                        "service": "Standard",
                        "total_price": 18500.0 + idx * 1500.0,
                        "etd": "1-3",
                    },
                    {
                        "courier": "SiCepat",
                        "service": "GOKIL",
                        "total_price": 21000.0 + idx * 1500.0,
                        "etd": "2-4",
                    },
                ],
            }
            if shipping_enabled
            else {"status": "not_requested", "cheapest_options": []}
        )

        vendor_record = {
            "id": vid,
            "keyword": category,
            "nama_toko": name,
            "tipe_toko": f"Grosir {category.title()}",
            "keakuratan": 1.0,
            "jarak": dist,
            "review": rating,
            "review_count": rev_count,
            "review_user": [],
            "jam_buka": "08:30 - 17:30",
            "website": None,
            "telephone": phone,
            "link_gmaps": f"https://www.google.com/maps/search/?api=1&query={lat},{lon}",
            "place_id": place_id,
            "source": "google_places",
            "location": {
                "latitude": lat,
                "longitude": lon,
                "geo": {"type": "Point", "coordinates": [lon, lat]},
                "address": address,
                "city": city_label,
                "district_name": None,
                "district_code": None,
            },
        }

        vendors_out.append(
            {
                "vendor_id": vid,
                "rank": idx,
                "name": name,
                "category": category,
                "ranking_score": round(0.86 - (idx - 1) * 0.08, 6),
                "location": {"address": address, "distance_km": dist},
                "contact": {"phone": phone, "website": None},
                "business": {
                    "rating": rating,
                    "review_count": rev_count,
                    "review_summary": (
                        f"Pelanggan menilai {name} responsif melayani pembelian partai {category} "
                        "dengan kualitas barang rapi dan lokasi mudah dijangkau."
                    ),
                },
                "product": {
                    "match_status": "not_found",
                    "product_name": None,
                    "price": None,
                    "weight": None,
                    "stock": None,
                },
                "shipping": shipping_obj,
                "reason": (
                    f"{name} ditemukan oleh AI di sekitar {city_label} (peringkat {idx} dari {len(templates)}) "
                    f"dengan rating Google Maps {_format_comma_num(rating, 1)} dari {rev_count} ulasan "
                    f"dan jarak {_format_comma_num(dist, 2)} km. Klik 'Tambah ke Database' untuk menyimpannya."
                ),
                "vendor_record": vendor_record,
            }
        )

    return (
        200,
        {
            "request_id": request_id,
            "status": "partial_success",
            "message": "Kandidat vendor eksternal berhasil ditemukan melalui AI Discovery.",
            "summary": {
                "total_vendors": len(vendors_out),
                "recommendation": (
                    f"{vendors_out[0]['name']} menjadi kandidat eksternal terbaik di sekitar {city_label}. "
                    "Anda dapat menyimpan kandidat yang sesuai langsung ke Database Vendor MongoDB."
                ),
            },
            "vendors": vendors_out,
            "metadata": {
                "mode": "ai_discovery",
                "business_enrichment": "success",
                "product_enrichment": "not_found",
                "shipping_enrichment": "success" if shipping_enabled else "skipped",
            },
            "orchestrator_mode": "simulation",
        },
        "simulation",
    )


async def run_ai_discovery(
    payload: dict[str, Any],
    request_id_header: Optional[str] = None,
) -> tuple[int, dict[str, Any], OrchestratorMode]:
    """Menjalankan AI Discovery (kandidat eksternal Google Places + vendor_record)."""
    mode = detect_orchestrator_mode()
    if mode == "remote":
        base_url = _get_remote_url()
        token = os.getenv("ORCHESTRATOR_SERVICE_TOKEN", "").strip()
        headers = {"Content-Type": "application/json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        if request_id_header:
            headers["X-Request-ID"] = request_id_header
        try:
            resp = requests.post(
                f"{base_url}/api/v1/ai-discovery",
                json=payload,
                headers=headers,
                timeout=120,
            )
            body = resp.json()
            if isinstance(body, dict):
                body["orchestrator_mode"] = "remote"
            return resp.status_code, body, "remote"
        except Exception:  # noqa: BLE001
            return 502, {"detail": "Gagal menghubungi layanan AI Discovery eksternal."}, "remote"

    if mode == "live":
        try:
            return await _run_embedded_live_discovery(payload)
        except Exception as exc:  # noqa: BLE001
            logger.exception("Pipeline live AI discovery gagal: %s", type(exc).__name__)
            return (
                500,
                {
                    "request_id": str(uuid.uuid4()),
                    "status": "processing_error",
                    "message": (
                        "Terjadi kendala saat menjalankan AI Discovery (Google Places). "
                        "Pastikan GOOGLE_PLACES_API_KEY & koneksi internet aktif."
                    ),
                    "summary": {"total_vendors": 0, "recommendation": None},
                    "vendors": [],
                    "metadata": {
                        "mode": "ai_discovery",
                        "business_enrichment": "failed",
                        "product_enrichment": "failed",
                        "shipping_enrichment": "failed",
                    },
                    "orchestrator_mode": "live",
                },
                "live",
            )

    return _run_simulation_discovery(payload)


async def run_recommendation(
    payload: dict[str, Any],
    request_id_header: Optional[str] = None,
) -> tuple[int, dict[str, Any], OrchestratorMode]:
    """Entry point tunggal yang otomatis memilih mode live, remote, atau simulation."""
    mode = detect_orchestrator_mode()
    if mode == "remote":
        return _run_remote(payload, request_id_header=request_id_header)
    if mode == "live":
        try:
            return await _run_embedded_live(payload)
        except Exception as exc:  # noqa: BLE001
            logger.exception("Pipeline live orchestrator gagal: %s", type(exc).__name__)
            return (
                500,
                {
                    "request_id": str(uuid.uuid4()),
                    "status": "processing_error",
                    "message": (
                        "Terjadi kendala saat menjalankan pipeline rekomendasi AI. "
                        "Pastikan MongoDB Atlas & API key sudah aktif."
                    ),
                    "summary": {"total_vendors": 0, "recommendation": None},
                    "vendors": [],
                    "metadata": {
                        "business_enrichment": "failed",
                        "product_enrichment": "failed",
                        "shipping_enrichment": "failed",
                    },
                    "orchestrator_mode": "live",
                },
                "live",
            )
    return _run_simulation(payload)
