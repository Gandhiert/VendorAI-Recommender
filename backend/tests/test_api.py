"""Verifikasi otomatis seluruh endpoint backend VendorAI-Recommender.

PENTING: Test ini secara eksplisit mengarahkan DATABASE_URL ke file SQLite
sementara yang terisolasi SEBELUM mengimpor modul backend agar tidak pernah
menyentuh atau mengotori database PostgreSQL (Neon) milik developer.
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

# 1. Buat database SQLite sementara yang terisolasi SEBELUM import backend.*
_TEMP_DB_DIR = tempfile.TemporaryDirectory(prefix="vendorai_test_db_")
_TEMP_DB_FILE = Path(_TEMP_DB_DIR.name) / "test_vendor_ai.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_TEMP_DB_FILE.as_posix()}"

# Pastikan root project berada di sys.path agar import backend.main selalu berhasil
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


class TestVendorAIBackendAPI(unittest.TestCase):
    """Suite pengujian integrasi HTTP untuk seluruh endpoint backend (termasuk DB)."""

    server: uvicorn.Server
    thread: threading.Thread
    base_url: str

    @classmethod
    def setUpClass(cls) -> None:
        # Guard keamanan: pastikan test benar-benar berjalan di SQLite terisolasi, bukan Neon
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

    def test_health_endpoint_with_database_info(self) -> None:
        resp = requests.get(f"{self.base_url}/api/health", timeout=5)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "ok")
        self.assertEqual(data["database_type"], "sqlite")
        self.assertGreaterEqual(data["total_vendors"], 15)

    def test_get_vendors_all_and_schema(self) -> None:
        resp = requests.get(f"{self.base_url}/api/vendors", timeout=5)
        self.assertEqual(resp.status_code, 200)
        payload = resp.json()

        self.assertGreaterEqual(payload["total"], 15)
        self.assertEqual(len(payload["vendors"]), payload["total"])

        required_fields = {
            "vendor_id",
            "nama",
            "kategori_produk",
            "deskripsi_singkat",
            "harga_rata2",
            "min_order",
            "rating",
            "lead_time_hari",
            "jumlah_transaksi",
            "lokasi",
            "status",
            "keunggulan",
        }

        for vendor in payload["vendors"]:
            self.assertTrue(required_fields.issubset(vendor.keys()))
            self.assertIn(vendor["kategori_produk"], {"Handuk", "Sajadah", "Hampers"})
            self.assertGreaterEqual(vendor["rating"], 0.0)
            self.assertLessEqual(vendor["rating"], 5.0)
            self.assertIsInstance(vendor["keunggulan"], list)

    def test_get_vendors_with_filters(self) -> None:
        resp_existing = requests.get(f"{self.base_url}/api/vendors", params={"status": "existing"}, timeout=5)
        self.assertEqual(resp_existing.status_code, 200)
        self.assertGreaterEqual(resp_existing.json()["total"], 10)
        for v in resp_existing.json()["vendors"]:
            self.assertEqual(v["status"], "existing")

        resp_baru = requests.get(f"{self.base_url}/api/vendors", params={"status": "baru"}, timeout=5)
        self.assertEqual(resp_baru.status_code, 200)
        self.assertGreaterEqual(resp_baru.json()["total"], 4)
        for v in resp_baru.json()["vendors"]:
            self.assertEqual(v["status"], "baru")

        resp_handuk = requests.get(f"{self.base_url}/api/vendors", params={"kategori": "Handuk"}, timeout=5)
        self.assertEqual(resp_handuk.status_code, 200)
        self.assertGreaterEqual(resp_handuk.json()["total"], 5)
        for v in resp_handuk.json()["vendors"]:
            self.assertEqual(v["kategori_produk"], "Handuk")

    def test_post_recommendations_and_search_history_lifecycle(self) -> None:
        body = {
            "kebutuhan_teks": "Cari handuk katun combed premium dengan bordir logo untuk hampers korporat",
            "kategori": "Handuk",
            "budget_maksimal": 50000,
            "max_lead_time_hari": 10,
            "jumlah_kebutuhan": 150,
        }
        resp = requests.post(f"{self.base_url}/api/recommendations", json=body, timeout=5)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertGreater(data["total_found"], 0)
        self.assertEqual(data["total_found"], len(data["recommendations"]))
        self.assertTrue(isinstance(data["message"], str) and len(data["message"]) > 0)

        scores = []
        for item in data["recommendations"]:
            vendor = item["vendor"]
            breakdown = item["score_breakdown"]
            self.assertEqual(vendor["status"], "existing")
            self.assertEqual(vendor["kategori_produk"], "Handuk")
            self.assertLessEqual(vendor["harga_rata2"], 50000)
            self.assertLessEqual(vendor["lead_time_hari"], 10)
            self.assertGreaterEqual(item["match_score"], 0.0)
            self.assertLessEqual(item["match_score"], 100.0)
            for key in ("harga_score", "kualitas_score", "lead_time_score", "riwayat_score"):
                self.assertIn(key, breakdown)
                self.assertGreaterEqual(breakdown[key], 0.0)
                self.assertLessEqual(breakdown[key], 100.0)
            scores.append(item["match_score"])

        self.assertEqual(scores, sorted(scores, reverse=True))

        # Verifikasi riwayat tersimpan di GET /api/history
        hist_resp = requests.get(f"{self.base_url}/api/history", timeout=5)
        self.assertEqual(hist_resp.status_code, 200)
        hist_data = hist_resp.json()
        self.assertGreaterEqual(hist_data["total"], 1)
        latest = hist_data["history"][0]
        self.assertEqual(latest["kebutuhan_teks"], body["kebutuhan_teks"])
        self.assertEqual(latest["top_vendor_nama"], data["recommendations"][0]["vendor"]["nama"])

        # Verifikasi DELETE /api/history/{id}
        del_resp = requests.delete(f"{self.base_url}/api/history/{latest['id']}", timeout=5)
        self.assertEqual(del_resp.status_code, 200)
        self.assertTrue(del_resp.json()["deleted"])

        # Hapus ulang harus mengembalikan 404
        del_again = requests.delete(f"{self.base_url}/api/history/{latest['id']}", timeout=5)
        self.assertEqual(del_again.status_code, 404)

    def test_post_create_vendor_and_patch_status(self) -> None:
        create_payload = {
            "nama": "CV Uji Persisten Hampers",
            "kategori_produk": "Hampers",
            "deskripsi_singkat": "Produsen hardbox magnet premium dan pita satin custom untuk hampers Lebaran.",
            "harga_rata2": 29500,
            "min_order": 80,
            "rating": 4.8,
            "lead_time_hari": 5,
            "lokasi": "Bandung",
            "status": "baru",
            "keunggulan": ["Hardbox tebal rapi", "Gratis cetak kartu ucapan"],
        }
        create_resp = requests.post(f"{self.base_url}/api/vendors", json=create_payload, timeout=5)
        self.assertEqual(create_resp.status_code, 201)
        created = create_resp.json()
        self.assertTrue(created["vendor_id"].startswith("VND-"))
        self.assertEqual(created["status"], "baru")
        self.assertEqual(created["jumlah_transaksi"], 0)

        # Verifikasi vendor baru muncul di /api/discover-vendors
        disc_resp = requests.post(
            f"{self.base_url}/api/discover-vendors",
            json={
                "kebutuhan_teks": "Butuh hardbox magnet pita satin hampers",
                "kategori": "Hampers",
                "budget_maksimal": 35000,
            },
            timeout=5,
        )
        self.assertEqual(disc_resp.status_code, 200)
        discovered_ids = [item["vendor"]["vendor_id"] for item in disc_resp.json()["recommendations"]]
        self.assertIn(created["vendor_id"], discovered_ids)

        # Promosikan menjadi 'existing' melalui PATCH /api/vendors/{vendor_id}/status
        patch_resp = requests.patch(
            f"{self.base_url}/api/vendors/{created['vendor_id']}/status",
            json={"status": "existing"},
            timeout=5,
        )
        self.assertEqual(patch_resp.status_code, 200)
        self.assertEqual(patch_resp.json()["status"], "existing")

        # Verifikasi vendor kini muncul di rekomendasi existing
        rec_resp = requests.post(
            f"{self.base_url}/api/recommendations",
            json={
                "kebutuhan_teks": "Butuh hardbox magnet pita satin hampers",
                "kategori": "Hampers",
                "budget_maksimal": 35000,
            },
            timeout=5,
        )
        self.assertEqual(rec_resp.status_code, 200)
        existing_ids = [item["vendor"]["vendor_id"] for item in rec_resp.json()["recommendations"]]
        self.assertIn(created["vendor_id"], existing_ids)

        # Patch vendor tidak ada harus 404
        not_found = requests.patch(
            f"{self.base_url}/api/vendors/VND-99999/status",
            json={"status": "existing"},
            timeout=5,
        )
        self.assertEqual(not_found.status_code, 404)

    def test_post_recommendations_impossible_budget_returns_empty_gracefully(self) -> None:
        body = {
            "kebutuhan_teks": "Handuk premium murah sekali",
            "kategori": "Handuk",
            "budget_maksimal": 5000,
            "max_lead_time_hari": 2,
        }
        resp = requests.post(f"{self.base_url}/api/recommendations", json=body, timeout=5)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["total_found"], 0)
        self.assertEqual(data["recommendations"], [])
        self.assertIn("kandidat vendor baru", data["message"].lower())

    def test_post_discover_vendors_new_candidates(self) -> None:
        body = {
            "kebutuhan_teks": "Butuh sajadah travel ringan atau motif jacquard modern untuk koleksi hampers baru",
            "kategori": "Sajadah",
            "budget_maksimal": 65000,
            "max_lead_time_hari": 12,
            "jumlah_kebutuhan": 100,
        }
        resp = requests.post(f"{self.base_url}/api/discover-vendors", json=body, timeout=5)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertGreater(data["total_found"], 0)
        self.assertEqual(data["total_found"], len(data["recommendations"]))
        for item in data["recommendations"]:
            self.assertEqual(item["vendor"]["status"], "baru")
            self.assertEqual(item["vendor"]["jumlah_transaksi"], 0)
            self.assertEqual(item["score_breakdown"]["riwayat_score"], 0.0)
            self.assertGreater(item["match_score"], 0.0)

    def test_post_generate_explanation_grounded_and_risk_detection(self) -> None:
        req_body = {
            "kebutuhan_teks": "Butuh hardbox magnet foil emas untuk kemasan hampers handuk premium",
            "kategori": "Hampers",
            "budget_maksimal": 35000,
            "max_lead_time_hari": 8,
            "jumlah_kebutuhan": 120,
        }
        rec_resp = requests.post(f"{self.base_url}/api/recommendations", json=req_body, timeout=5)
        self.assertEqual(rec_resp.status_code, 200)
        top_match = rec_resp.json()["recommendations"][0]

        exp_payload = {
            "kebutuhan_user": req_body,
            "vendor": top_match["vendor"],
            "match_score": top_match["match_score"],
            "score_breakdown": top_match["score_breakdown"],
        }
        exp_resp = requests.post(f"{self.base_url}/api/generate-explanation", json=exp_payload, timeout=5)
        self.assertEqual(exp_resp.status_code, 200)
        exp_data = exp_resp.json()

        self.assertTrue(exp_data["is_mock"])
        self.assertIn(top_match["vendor"]["nama"], exp_data["ringkasan"])
        self.assertGreater(len(exp_data["alasan_cocok"]), 0)
        self.assertGreater(len(exp_data["catatan_risiko"]), 0)

        discover_resp = requests.get(f"{self.base_url}/api/vendors", params={"status": "baru"}, timeout=5)
        sample_new_vendor = discover_resp.json()["vendors"][0]
        tight_need = {
            "kebutuhan_teks": "Handuk organik bordir cepat kirim",
            "kategori": sample_new_vendor["kategori_produk"],
            "budget_maksimal": sample_new_vendor["harga_rata2"] - 5000,
            "max_lead_time_hari": max(1, sample_new_vendor["lead_time_hari"] - 2),
            "jumlah_kebutuhan": max(1, sample_new_vendor["min_order"] - 10),
        }
        risk_payload = {
            "kebutuhan_user": tight_need,
            "vendor": sample_new_vendor,
            "match_score": 52.5,
            "score_breakdown": {
                "harga_score": 45.0,
                "kualitas_score": 90.0,
                "lead_time_score": 40.0,
                "riwayat_score": 0.0,
            },
        }
        risk_resp = requests.post(f"{self.base_url}/api/generate-explanation", json=risk_payload, timeout=5)
        self.assertEqual(risk_resp.status_code, 200)
        risk_data = risk_resp.json()

        joined_risks = " ".join(risk_data["catatan_risiko"]).lower()
        self.assertIn("melebihi budget", joined_risks)
        self.assertIn("lebih lama", joined_risks)
        self.assertIn("moq", joined_risks)
        self.assertIn("kandidat baru", joined_risks)
        self.assertTrue(risk_data["is_mock"])

    def test_typo_sejadah_auto_detects_sajadah_when_kategori_none(self) -> None:
        body = {
            "kebutuhan_teks": "butuh sejadah travel",
            "kategori": None,
        }
        resp = requests.post(f"{self.base_url}/api/recommendations", json=body, timeout=5)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertGreater(data["total_found"], 0)
        top_vendor = data["recommendations"][0]["vendor"]
        self.assertEqual(top_vendor["kategori_produk"], "Sajadah")
        self.assertIn("travel", top_vendor["nama"].lower() + " " + top_vendor["deskripsi_singkat"].lower())
        for item in data["recommendations"]:
            self.assertEqual(item["vendor"]["kategori_produk"], "Sajadah")
        self.assertIn("Sajadah", data["message"])

    def test_typo_and_contextual_handuk_untuk_hampers(self) -> None:
        body = {
            "kebutuhan_teks": "butuh hnduk katun bordri untuk hampers lebaran",
            "kategori": None,
        }
        resp = requests.post(f"{self.base_url}/api/recommendations", json=body, timeout=5)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertGreater(data["total_found"], 0)
        self.assertEqual(data["recommendations"][0]["vendor"]["kategori_produk"], "Handuk")

    def test_cors_allows_vite_frontend_origin(self) -> None:
        resp = requests.options(
            f"{self.base_url}/api/recommendations",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
            timeout=5,
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.headers.get("access-control-allow-origin"), "http://localhost:5173")


if __name__ == "__main__":
    unittest.main(verbosity=2)
