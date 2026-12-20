"""Verifikasi otomatis seluruh endpoint backend VendorAI-Recommender (Tahap 5).

PENTING: Test ini mengarahkan DATABASE_URL ke SQLite sementara yang terisolasi
dan mengaktifkan ORCHESTRATOR_FORCE_SIMULATION=true SEBELUM import backend.*
agar tidak pernah menyentuh database Neon PostgreSQL atau MongoDB Atlas nyata.
"""

from __future__ import annotations

import os
import socket
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path

# 1. Isolasi database & orchestrator SEBELUM import backend.*
_TEMP_DB_DIR = tempfile.TemporaryDirectory(prefix="vendorai_test_db_")
_TEMP_DB_FILE = Path(_TEMP_DB_DIR.name) / "test_vendor_ai.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_TEMP_DB_FILE.as_posix()}"
os.environ["ORCHESTRATOR_FORCE_SIMULATION"] = "true"

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import requests
import uvicorn

from backend.database import engine, get_db_info
from backend.main import app


def _find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


class TestVendorAIBackendV2(unittest.TestCase):
    """Suite pengujian integrasi HTTP untuk seluruh endpoint Tahap 5 + Legacy."""

    server: uvicorn.Server
    thread: threading.Thread
    base_url: str

    @classmethod
    def setUpClass(cls) -> None:
        assert get_db_info()["database_type"] == "sqlite", (
            "Test suite HARUS berjalan di SQLite sementara agar tidak menyentuh Neon!"
        )

        port = _find_free_port()
        cls.base_url = f"http://127.0.0.1:{port}"
        config = uvicorn.Config(app=app, host="127.0.0.1", port=port, log_level="error")
        cls.server = uvicorn.Server(config)
        cls.thread = threading.Thread(target=cls.server.run, daemon=True)
        cls.thread.start()

        deadline = time.time() + 10.0
        while time.time() < deadline:
            try:
                resp = requests.get(f"{cls.base_url}/api/health", timeout=0.5)
                if resp.status_code == 200:
                    return
            except requests.RequestException:
                time.sleep(0.1)
        raise RuntimeError("Server uvicorn gagal menyala dalam batas waktu pengujian.")

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.should_exit = True
        cls.thread.join(timeout=5.0)
        engine.dispose()
        _TEMP_DB_DIR.cleanup()

    def test_root_and_health_endpoints(self) -> None:
        root_resp = requests.get(f"{self.base_url}/", timeout=5)
        self.assertEqual(root_resp.status_code, 200)
        self.assertEqual(root_resp.json()["recommend_endpoint"], "POST /api/v1/recommendations")

        health_resp = requests.get(f"{self.base_url}/api/health", timeout=5)
        self.assertEqual(health_resp.status_code, 200)
        data = health_resp.json()
        self.assertEqual(data["status"], "ok")
        self.assertEqual(data["database_type"], "sqlite")
        self.assertEqual(data["orchestrator_mode"], "simulation")
        self.assertGreaterEqual(data["total_vendors"], 15)

    def test_v1_recommendations_and_history_roundtrip(self) -> None:
        payload = {
            "product": {
                "category": "sarung",
                "keyword": "sarung grosir",
                "specifications": {"bahan": "katun tenun"},
                "quantity": 50,
                "unit": "pcs",
            },
            "user_location": {
                "latitude": -7.2575,
                "longitude": 112.7521,
                "address_text": "Surabaya, Jawa Timur",
            },
            "max_distance_km": 15,
            "top_k": 3,
            "weights": {"distance": 0.4, "rating": 0.3, "review_count": 0.3},
            "shipping": {
                "enabled": True,
                "weight_per_unit_gram": 500,
                "item_value_idr": 200000,
            },
            "language": "id",
        }
        resp = requests.post(f"{self.base_url}/api/v1/recommendations", json=payload, timeout=10)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertIn(data["status"], {"success", "partial_success"})
        self.assertTrue(data["request_id"])
        self.assertEqual(data["summary"]["total_vendors"], len(data["vendors"]))
        self.assertGreater(len(data["vendors"]), 0)
        self.assertLessEqual(len(data["vendors"]), 3)

        # Verifikasi struktur PublicVendor sesuai kontrak commit 5738145
        for idx, vendor in enumerate(data["vendors"], start=1):
            self.assertEqual(vendor["rank"], idx)
            self.assertEqual(vendor["category"], "sarung")
            self.assertGreaterEqual(vendor["ranking_score"], 0.0)
            self.assertLessEqual(vendor["ranking_score"], 1.0)
            self.assertIn("address", vendor["location"])
            self.assertIn("distance_km", vendor["location"])
            self.assertIn("phone", vendor["contact"])
            self.assertIn("rating", vendor["business"])
            self.assertIn("review_summary", vendor["business"])
            self.assertIn("match_status", vendor["product"])
            self.assertEqual(vendor["shipping"]["status"], "available")
            self.assertGreater(len(vendor["shipping"]["cheapest_options"]), 0)
            self.assertTrue(vendor["reason"])

        # Verifikasi GET /api/v1/recommendations/{request_id} mengembalikan hasil identik
        cached_resp = requests.get(
            f"{self.base_url}/api/v1/recommendations/{data['request_id']}", timeout=5
        )
        self.assertEqual(cached_resp.status_code, 200)
        self.assertEqual(cached_resp.json()["request_id"], data["request_id"])
        self.assertEqual(
            cached_resp.json()["vendors"][0]["vendor_id"], data["vendors"][0]["vendor_id"]
        )

        # Verifikasi tersimpan di GET /api/history dan bisa dihapus
        hist_resp = requests.get(f"{self.base_url}/api/history", timeout=5)
        self.assertEqual(hist_resp.status_code, 200)
        hist = hist_resp.json()
        self.assertGreaterEqual(hist["total"], 1)
        latest = hist["history"][0]
        self.assertEqual(latest["request_id"], data["request_id"])
        self.assertEqual(latest["category"], "sarung")
        self.assertEqual(latest["top_vendor_name"], data["vendors"][0]["name"])

        del_resp = requests.delete(f"{self.base_url}/api/history/{latest['id']}", timeout=5)
        self.assertEqual(del_resp.status_code, 200)
        self.assertTrue(del_resp.json()["deleted"])

    def test_v1_recommend_alias_and_handuk_category(self) -> None:
        payload = {
            "product": {
                "category": "handuk",
                "keyword": "handuk katun bordir",
                "specifications": {"bahan": "katun combed"},
                "quantity": 100,
                "unit": "pcs",
            },
            "user_location": {"latitude": -7.2575, "longitude": 112.7521},
            "max_distance_km": 25,
        }
        resp = requests.post(f"{self.base_url}/api/v1/recommend", json=payload, timeout=10)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertGreater(len(data["vendors"]), 0)
        self.assertEqual(data["vendors"][0]["category"], "handuk")

    def test_v1_unsupported_category_returns_no_recommendation(self) -> None:
        payload = {
            "product": {"category": "katering", "keyword": "nasi kotak", "quantity": 50},
            "user_location": {"latitude": -7.2575, "longitude": 112.7521},
        }
        resp = requests.post(f"{self.base_url}/api/v1/recommendations", json=payload, timeout=5)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "no_recommendation")
        self.assertEqual(data["vendors"], [])

    def test_v1_invalid_weights_returns_422(self) -> None:
        payload = {
            "product": {"category": "kardus", "keyword": "kardus box"},
            "user_location": {"latitude": -7.2575, "longitude": 112.7521},
            "weights": {"distance": 0.8, "rating": 0.5, "review_count": 0.5},
        }
        resp = requests.post(f"{self.base_url}/api/v1/recommendations", json=payload, timeout=5)
        self.assertEqual(resp.status_code, 422)

    def test_v1_ai_discovery_and_mongodb_vendor_crud(self) -> None:
        # 1. Jalankan AI Discovery (tombol "Rekomendasi AI")
        disc_payload = {
            "product": {
                "category": "kardus",
                "keyword": "kardus box hampers",
                "specifications": {},
                "quantity": 20,
                "unit": "pcs",
            },
            "user_location": {
                "latitude": -6.919932,
                "longitude": 107.646475,
                "address_text": "Bandung",
            },
            "max_distance_km": 25,
            "top_k": 3,
            "shipping": {"enabled": True, "weight_per_unit_gram": 400, "item_value_idr": 150000},
            "language": "id",
        }
        disc_resp = requests.post(
            f"{self.base_url}/api/v1/ai-discovery", json=disc_payload, timeout=10
        )
        self.assertEqual(disc_resp.status_code, 200)
        disc_data = disc_resp.json()
        self.assertEqual(disc_data["metadata"]["mode"], "ai_discovery")
        self.assertGreater(len(disc_data["vendors"]), 0)

        first_candidate = disc_data["vendors"][0]
        self.assertIn("vendor_record", first_candidate)
        vendor_record = first_candidate["vendor_record"]
        self.assertEqual(vendor_record["keyword"], "kardus")

        # 2. Simpan kandidat hasil AI Discovery langsung ke MongoDB CRUD (POST /api/v1/db/vendors)
        create_resp = requests.post(
            f"{self.base_url}/api/v1/db/vendors", json=vendor_record, timeout=10
        )
        self.assertEqual(create_resp.status_code, 201)
        created = create_resp.json()
        self.assertEqual(created["id"], vendor_record["id"])
        self.assertEqual(created["source"], "internal_db")
        self.assertEqual(created["origin_source"], "google_places")

        # Simpan duplikat harus mengembalikan 409 Conflict
        dup_resp = requests.post(
            f"{self.base_url}/api/v1/db/vendors", json=vendor_record, timeout=10
        )
        self.assertEqual(dup_resp.status_code, 409)

        # 3. Verifikasi muncul di GET /api/v1/db/vendors dengan filter kategori & search
        list_resp = requests.get(
            f"{self.base_url}/api/v1/db/vendors",
            params={"category": "kardus", "search": created["nama_toko"]},
            timeout=5,
        )
        self.assertEqual(list_resp.status_code, 200)
        list_data = list_resp.json()
        self.assertGreaterEqual(list_data["total"], 1)
        self.assertEqual(list_data["vendors"][0]["id"], created["id"])

        # 4. Edit vendor via PUT /api/v1/db/vendors/{vendor_id}
        put_resp = requests.put(
            f"{self.base_url}/api/v1/db/vendors/{created['id']}",
            json={
                "nama_toko": f"{created['nama_toko']} (Verified)",
                "telephone": "0811-9999-8888",
            },
            timeout=10,
        )
        self.assertEqual(put_resp.status_code, 200)
        self.assertIn("(Verified)", put_resp.json()["nama_toko"])
        self.assertEqual(put_resp.json()["telephone"], "0811-9999-8888")

        # 5. Hapus vendor via DELETE /api/v1/db/vendors/{vendor_id}
        del_resp = requests.delete(
            f"{self.base_url}/api/v1/db/vendors/{created['id']}", timeout=5
        )
        self.assertEqual(del_resp.status_code, 200)
        self.assertTrue(del_resp.json()["deleted"])

        # Hapus kedua kali harus 404
        del_again = requests.delete(
            f"{self.base_url}/api/v1/db/vendors/{created['id']}", timeout=5
        )
        self.assertEqual(del_again.status_code, 404)

    def test_uat_scenarios_duplicate_vendor_and_invalid_quantity(self) -> None:
        # Skenario Uji 1: Data vendor yang sama (nama + kategori sama meski beda kapital/spasi, tanpa id/place_id) ditolak 409
        manual_dup_payload = {
            "nama_toko": "  surya   baru  ",
            "keyword": "sarung",
            "tipe_toko": "Toko Grosir",
            "location": {"latitude": -7.24, "longitude": 112.74, "city": "Surabaya"},
        }
        dup_resp = requests.post(
            f"{self.base_url}/api/v1/db/vendors", json=manual_dup_payload, timeout=5
        )
        self.assertEqual(dup_resp.status_code, 409)
        self.assertIn("duplikat", dup_resp.json()["detail"].lower())

        # Skenario Uji 2: Kuantitas 0 atau negatif ditolak 422
        for bad_qty in (0, -5):
            bad_req = {
                "product": {"category": "sarung", "keyword": "sarung grosir", "quantity": bad_qty},
                "user_location": {"latitude": -7.2575, "longitude": 112.7521},
            }
            resp = requests.post(
                f"{self.base_url}/api/v1/recommendations", json=bad_req, timeout=5
            )
            self.assertEqual(resp.status_code, 422)

    def test_legacy_vendors_and_cors(self) -> None:
        vendors_resp = requests.get(f"{self.base_url}/api/vendors", timeout=5)
        self.assertEqual(vendors_resp.status_code, 200)
        self.assertGreaterEqual(vendors_resp.json()["total"], 15)

        cors_resp = requests.options(
            f"{self.base_url}/api/v1/recommendations",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
            timeout=5,
        )
        self.assertEqual(cors_resp.status_code, 200)
        self.assertEqual(
            cors_resp.headers.get("access-control-allow-origin"), "http://localhost:5173"
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
