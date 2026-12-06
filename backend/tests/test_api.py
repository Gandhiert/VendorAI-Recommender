"""Verifikasi otomatis seluruh endpoint backend VendorAI-Recommender.

Menjalankan server uvicorn secara in-process pada port ephemeral lokal dan
memverifikasi status HTTP 200, kontrak JSON, logika filter/ranking,
penjelasan grounded, serta header CORS untuk frontend Vite.
"""

from __future__ import annotations

import socket
import sys
import threading
import time
import unittest
from pathlib import Path

import requests
import uvicorn

# Pastikan root project berada di sys.path agar import backend.main selalu berhasil
PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.main import app


def _find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


class TestVendorAIBackendAPI(unittest.TestCase):
    """Suite pengujian integrasi HTTP untuk seluruh endpoint backend."""

    server: uvicorn.Server
    thread: threading.Thread
    base_url: str

    @classmethod
    def setUpClass(cls) -> None:
        port = _find_free_port()
        cls.base_url = f"http://127.0.0.1:{port}"
        config = uvicorn.Config(app=app, host="127.0.0.1", port=port, log_level="error")
        cls.server = uvicorn.Server(config)
        cls.thread = threading.Thread(target=cls.server.run, daemon=True)
        cls.thread.start()

        # Tunggu sampai server siap menerima request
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

    def test_health_endpoint(self) -> None:
        resp = requests.get(f"{self.base_url}/api/health", timeout=5)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "ok")

    def test_get_vendors_all_and_schema(self) -> None:
        resp = requests.get(f"{self.base_url}/api/vendors", timeout=5)
        self.assertEqual(resp.status_code, 200)
        payload = resp.json()

        self.assertEqual(payload["total"], 15)
        self.assertEqual(len(payload["vendors"]), 15)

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

        existing_count = 0
        baru_count = 0
        for vendor in payload["vendors"]:
            self.assertTrue(required_fields.issubset(vendor.keys()))
            self.assertIn(vendor["kategori_produk"], {"Handuk", "Sajadah", "Hampers"})
            self.assertGreaterEqual(vendor["rating"], 3.8)
            self.assertLessEqual(vendor["rating"], 5.0)
            self.assertIsInstance(vendor["keunggulan"], list)
            self.assertGreater(len(vendor["keunggulan"]), 0)

            if vendor["status"] == "existing":
                existing_count += 1
                self.assertGreater(vendor["jumlah_transaksi"], 0)
            else:
                baru_count += 1
                self.assertEqual(vendor["jumlah_transaksi"], 0)

        self.assertEqual(existing_count, 10)
        self.assertEqual(baru_count, 5)

    def test_get_vendors_with_filters(self) -> None:
        resp_existing = requests.get(f"{self.base_url}/api/vendors", params={"status": "existing"}, timeout=5)
        self.assertEqual(resp_existing.status_code, 200)
        self.assertEqual(resp_existing.json()["total"], 10)

        resp_baru = requests.get(f"{self.base_url}/api/vendors", params={"status": "baru"}, timeout=5)
        self.assertEqual(resp_baru.status_code, 200)
        self.assertEqual(resp_baru.json()["total"], 5)

        resp_handuk = requests.get(f"{self.base_url}/api/vendors", params={"kategori": "Handuk"}, timeout=5)
        self.assertEqual(resp_handuk.status_code, 200)
        self.assertEqual(resp_handuk.json()["total"], 5)
        for v in resp_handuk.json()["vendors"]:
            self.assertEqual(v["kategori_produk"], "Handuk")

        resp_combo = requests.get(
            f"{self.base_url}/api/vendors",
            params={"status": "existing", "kategori": "Hampers"},
            timeout=5,
        )
        self.assertEqual(resp_combo.status_code, 200)
        self.assertEqual(resp_combo.json()["total"], 4)

    def test_post_recommendations_existing_vendors(self) -> None:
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

        # Pastikan terurut menurun berdasarkan match_score
        self.assertEqual(scores, sorted(scores, reverse=True))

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
        # 1. Uji end-to-end dari hasil /api/recommendations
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

        # 2. Uji skenario risiko tinggi (vendor baru, over budget, over lead time, di bawah MOQ)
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
        # Produk utama adalah Handuk meskipun ada kata 'hampers' sebagai konteks acara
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
