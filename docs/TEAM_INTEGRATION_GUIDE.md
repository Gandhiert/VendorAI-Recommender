# Panduan Integrasi Tim — VendorAI-Recommender

Dokumen ini menjadi acuan kontrak teknis bagi **Tim Data Science (DS)**, **Tim GenAI**, dan **Tim Full-Stack** pada proyek Capstone Asah 2026 **VendorAI-Recommender** (studi kasus pengadaan **Firaza**: Handuk, Sajadah, dan bahan/packaging Hampers).

> **Prinsip Utama Arsitektur:**
> Frontend dan routing FastAPI (`backend/main.py`) sudah terikat pada kontrak Pydantic di `backend/schemas.py`. Tim Data Science dan Tim GenAI cukup mengganti implementasi internal di file service masing-masing **tanpa mengubah nama field, tipe data, maupun struktur JSON input/output**.

---

## 1. Kontrak API Lengkap

Base URL lokal default: `http://localhost:8000`
Dokumentasi interaktif Swagger UI: `http://localhost:8000/docs`

### 1.1 `GET /api/health`
Mengecek status layanan backend.

**Response `200 OK`:**
```json
{
  "status": "ok",
  "mode": "mock"
}
```

---

### 1.2 `GET /api/vendors`
Mengambil daftar katalog vendor dengan filter opsional.

- **Query Parameters:**
  - `status` *(opsional)*: `"existing"` atau `"baru"`
  - `kategori` *(opsional)*: `"Handuk"`, `"Sajadah"`, atau `"Hampers"`

**Contoh Request:**
`GET /api/vendors?status=existing&kategori=Handuk`

**Response `200 OK` (`VendorListResponse`):**
```json
{
  "vendors": [
    {
      "vendor_id": "VND-001",
      "nama": "PT Terry Loom Nusantara",
      "kategori_produk": "Handuk",
      "deskripsi_singkat": "Produsen handuk katun combed 100% GSM 500-550 kualitas hotel dan souvenir premium dengan layanan bordir logo custom untuk kebutuhan hampers korporat.",
      "harga_rata2": 48000,
      "min_order": 100,
      "rating": 4.9,
      "lead_time_hari": 7,
      "jumlah_transaksi": 42,
      "lokasi": "Bandung",
      "status": "existing",
      "keunggulan": [
        "Bahan katun combed 100% GSM 500-550 lembut dan daya serap tinggi",
        "Gratis bordir logo custom untuk pemesanan minimal 100 pcs",
        "Rekam jejak pengiriman tepat waktu dan QC ketat"
      ]
    }
  ],
  "total": 3
}
```

---

### 1.3 `POST /api/recommendations`
Meranking vendor berstatus **`"existing"`** berdasarkan kebutuhan pengadaan user.

**Request Body (`RecommendationRequest`):**
```json
{
  "kebutuhan_teks": "Butuh 150 pcs handuk katun combed premium dengan bordir logo untuk hampers Lebaran",
  "kategori": "Handuk",
  "budget_maksimal": 50000,
  "max_lead_time_hari": 10,
  "jumlah_kebutuhan": 150
}
```
*Catatan:* Hanya `kebutuhan_teks` yang wajib (`min_length=1`). Field `kategori`, `budget_maksimal`, `max_lead_time_hari`, dan `jumlah_kebutuhan` boleh bernilai `null`.

**Response `200 OK` (`RecommendationResponse`):**
```json
{
  "recommendations": [
    {
      "vendor": {
        "vendor_id": "VND-001",
        "nama": "PT Terry Loom Nusantara",
        "kategori_produk": "Handuk",
        "deskripsi_singkat": "Produsen handuk katun combed 100% GSM 500-550 kualitas hotel dan souvenir premium dengan layanan bordir logo custom untuk kebutuhan hampers korporat.",
        "harga_rata2": 48000,
        "min_order": 100,
        "rating": 4.9,
        "lead_time_hari": 7,
        "jumlah_transaksi": 42,
        "lokasi": "Bandung",
        "status": "existing",
        "keunggulan": [
          "Bahan katun combed 100% GSM 500-550 lembut dan daya serap tinggi",
          "Gratis bordir logo custom untuk pemesanan minimal 100 pcs",
          "Rekam jejak pengiriman tepat waktu dan QC ketat"
        ]
      },
      "match_score": 88.4,
      "score_breakdown": {
        "harga_score": 74.8,
        "kualitas_score": 96.7,
        "lead_time_score": 79.0,
        "riwayat_score": 82.0
      }
    }
  ],
  "total_found": 3,
  "message": "Ditemukan 3 vendor existing yang sesuai dengan kriteria pengadaan Anda."
}
```

---

### 1.4 `POST /api/discover-vendors`
Mencari dan meranking kandidat vendor berstatus **`"baru"`** (digunakan saat vendor existing belum sesuai kebutuhan user).

- **Request Body:** Sama persis dengan `POST /api/recommendations` (`RecommendationRequest`).
- **Response `200 OK`:** Sama persis dengan `POST /api/recommendations` (`RecommendationResponse`), namun seluruh item pada `recommendations` memiliki `vendor.status == "baru"` dan `vendor.jumlah_transaksi == 0`.

---

### 1.5 `POST /api/generate-explanation`
Menghasilkan penjelasan rekomendasi terstruktur yang grounded pada data vendor dan kebutuhan user.

**Request Body (`GenerateExplanationRequest`):**
```json
{
  "kebutuhan_user": {
    "kebutuhan_teks": "Butuh 150 pcs handuk katun combed premium dengan bordir logo untuk hampers Lebaran",
    "kategori": "Handuk",
    "budget_maksimal": 50000,
    "max_lead_time_hari": 10,
    "jumlah_kebutuhan": 150
  },
  "vendor": {
    "vendor_id": "VND-001",
    "nama": "PT Terry Loom Nusantara",
    "kategori_produk": "Handuk",
    "deskripsi_singkat": "Produsen handuk katun combed 100% GSM 500-550 kualitas hotel dan souvenir premium dengan layanan bordir logo custom untuk kebutuhan hampers korporat.",
    "harga_rata2": 48000,
    "min_order": 100,
    "rating": 4.9,
    "lead_time_hari": 7,
    "jumlah_transaksi": 42,
    "lokasi": "Bandung",
    "status": "existing",
    "keunggulan": [
      "Bahan katun combed 100% GSM 500-550 lembut dan daya serap tinggi",
      "Gratis bordir logo custom untuk pemesanan minimal 100 pcs",
      "Rekam jejak pengiriman tepat waktu dan QC ketat"
    ]
  },
  "match_score": 88.4,
  "score_breakdown": {
    "harga_score": 74.8,
    "kualitas_score": 96.7,
    "lead_time_score": 79.0,
    "riwayat_score": 82.0
  }
}
```

**Response `200 OK` (`GenerateExplanationResponse`):**
```json
{
  "ringkasan": "PT Terry Loom Nusantara (vendor existing kategori Handuk asal Bandung) memperoleh skor kecocokan 88.4/100. Vendor ini menawarkan harga rata-rata Rp 48.000/pcs dengan rating 4.9/5.0, lead time 7 hari, MOQ 100 pcs, serta didukung rekam jejak 42 transaksi sebelumnya bersama Firaza. Harga tersebut berada di dalam batas budget Anda (Rp 50.000/pcs) dengan selisih hemat Rp 2.000/pcs.",
  "alasan_cocok": [
    "Efisiensi harga: rata-rata Rp 48.000/pcs masih masuk budget Rp 50.000/pcs (hemat Rp 2.000/pcs atau 4.0%, skor harga 74.8/100).",
    "Kualitas terjaga dengan rating 4.9/5.0 (skor kualitas 96.7/100).",
    "Lead time 7 hari memenuhi target maksimal 10 hari (lebih cepat 3 hari, skor lead time 79.0/100).",
    "Memiliki riwayat kerja sama terbukti sebanyak 42 transaksi dengan Firaza (skor riwayat 82.0/100)."
  ],
  "catatan_risiko": [
    "Harga Rp 48.000/pcs sudah mencapai 96.0% dari batas budget Rp 50.000/pcs; ruang margin untuk biaya tambahan (ongkir/custom) cukup tipis."
  ],
  "is_mock": true
}
```

---

## 2. Panduan untuk Tim Data Science (Ranking Model)

### File Target
- **Utama:** `backend/services/ranking_service.py`
- **Referensi Skema:** `backend/schemas.py`
- **Dataset Mock Saat Ini:** `backend/data/mock_vendors.json`

### Titik Integrasi
Cari fungsi utama bertanda `# TODO [DATA SCIENCE]` di `backend/services/ranking_service.py`:

```python
def rank_vendors(
    request: RecommendationRequest,
    target_status: VendorStatus = "existing",
) -> RecommendationResponse:
    # TODO [DATA SCIENCE]: Ganti logika di fungsi ini dengan model ML ranking tanpa mengubah format input & output.
```

### Kolom Dataset yang Dibutuhkan (`Vendor` Schema)
Baik saat menggunakan CSV/Parquet maupun saat sudah bermigrasi ke PostgreSQL, pastikan data vendor menyediakan 12 kolom wajib berikut:

| Kolom | Tipe | Batasan / Keterangan |
| :--- | :--- | :--- |
| `vendor_id` | `str` | ID unik vendor (mis. `"VND-001"`) |
| `nama` | `str` | Nama resmi vendor |
| `kategori_produk` | `Literal["Handuk", "Sajadah", "Hampers"]` | Harus salah satu dari 3 kategori Firaza |
| `deskripsi_singkat` | `str` | Deskripsi spesifikasi produk (bahan, GSM, bordir, kemasan, dll.) |
| `harga_rata2` | `int` | Harga rata-rata per pcs dalam IDR (`> 0`) |
| `min_order` | `int` | Minimum order quantity / MOQ dalam pcs (`>= 1`) |
| `rating` | `float` | Rating kualitas vendor (`0.0` – `5.0`) |
| `lead_time_hari` | `int` | Estimasi waktu pengerjaan & kirim dalam hari (`>= 1`) |
| `jumlah_transaksi` | `int` | Jumlah PO historis bersama Firaza (`0` untuk vendor `"baru"`) |
| `lokasi` | `str` | Kota/kabupaten di Indonesia |
| `status` | `Literal["existing", "baru"]` | Membedakan vendor lama vs kandidat baru |
| `keunggulan` | `list[str]` | Daftar poin keunggulan vendor |

### Kontrak Input & Output yang Tidak Boleh Dilanggar
1. **Jangan ubah signature** `rank_vendors(request: RecommendationRequest, target_status: VendorStatus = "existing") -> RecommendationResponse`.
2. **Filter `target_status` harus ketat:**
   - Saat `target_status == "existing"`, semua item di `recommendations` wajib berstatus `"existing"`.
   - Saat `target_status == "baru"`, semua item di `recommendations` wajib berstatus `"baru"` (dengan `jumlah_transaksi == 0`).
3. **Rentang skor wajib `0.0` sampai `100.0`** pada `match_score` dan seluruh komponen `score_breakdown` (`harga_score`, `kualitas_score`, `lead_time_score`, `riwayat_score`) karena Pydantic memvalidasi `ge=0.0, le=100.0`.
4. **Urutan hasil:** `recommendations` harus diurutkan menurun berdasarkan `match_score` tertinggi.
5. **Handling 0 hasil:** Jika tidak ada vendor yang sesuai, tetap kembalikan `RecommendationResponse(recommendations=[], total_found=0, message="...")` (jangan melempar exception `500`).
6. **Penanganan teks & typo:** Pertahankan dukungan pencocokan semantik/embedding atau normalisasi typo (mis. `"sejadah"` → `"Sajadah"`) terutama saat `request.kategori` bernilai `None`.
7. **Verifikasi setelah integrasi:** Jalankan `python backend/tests/test_api.py` dan pastikan seluruh test suite lulus.

---

## 3. Panduan untuk Tim GenAI (LLM Explanation)

### File Target
- **Utama:** `backend/services/genai_service.py`
- **Referensi Skema:** `backend/schemas.py`
- **Template Environment:** `backend/.env.example`

### Titik Integrasi
Cari fungsi utama bertanda `# TODO [GENAI]` di `backend/services/genai_service.py`:

```python
def generate_vendor_explanation(
    request: GenerateExplanationRequest,
) -> GenerateExplanationResponse:
    # TODO [GENAI]: Ganti logika di fungsi ini dengan integrasi Gemini/OpenAI API dengan prompt yang grounded ke data vendor.
```

### Konfigurasi API Key di `.env`
1. Salin `backend/.env.example` menjadi `backend/.env` (file `.env` sudah masuk `.gitignore` sehingga aman tidak ter-commit).
2. Isi variabel `GEMINI_API_KEY`:
   ```env
   GEMINI_API_KEY=AIzaSy...
   ```
3. Muat environment secara aman menggunakan `python-dotenv` relatif terhadap lokasi file (bukan CWD):
   ```python
   import os
   from pathlib import Path
   from dotenv import load_dotenv

   load_dotenv(Path(__file__).resolve().parent.parent / ".env")
   GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
   ```
4. **Rekomendasi Fallback:** Jika `GEMINI_API_KEY` belum diisi atau terjadi timeout/rate-limit dari API LLM, jatuh kembali (*graceful fallback*) ke generator mock lokal dengan `is_mock=True` agar demo/aplikasi tidak pernah crash. Saat respons benar-benar dihasilkan oleh LLM, set **`is_mock=False`**.

### Aturan Grounding Ketat (Anti-Halusinasi)
Setiap penjelasan yang dihasilkan LLM wajib mengikuti aturan berikut:
1. **100% Berpijak pada Input Request:** LLM hanya boleh menyebut angka yang ada di `request.vendor`, `request.kebutuhan_user`, `request.match_score`, dan `request.score_breakdown`.
2. **Dilarang Mengarang Fakta:** Jangan mengarang diskon, sertifikasi, kapasitas pabrik, kontak telepon, atau riwayat transaksi yang tidak tercantum pada field `vendor` (terutama `deskripsi_singkat` & `keunggulan`).
3. **Transparansi Risiko Wajib Dicek:**
   - Jika `harga_rata2 > budget_maksimal` atau mendekati batas budget (`>= 90%`), wajib tampilkan di `catatan_risiko` dengan nominal selisih yang akurat.
   - Jika `lead_time_hari > max_lead_time_hari`, wajib sebutkan selisih hari keterlambatannya.
   - Jika `jumlah_kebutuhan < min_order`, wajib sebutkan kesenjangan MOQ-nya.
   - Jika `vendor.status == "baru"` atau `vendor.jumlah_transaksi == 0`, wajib beri catatan bahwa belum ada riwayat transaksi dengan Firaza dan sarankan permintaan sampel/PO uji coba.
4. **Structured JSON Output:** Gunakan *Structured Outputs / JSON Schema* dari Gemini SDK agar respons selalu valid terhadap `GenerateExplanationResponse`:
   - `ringkasan: str` (1 paragraf singkat Bahasa Indonesia profesional)
   - `alasan_cocok: list[str]` (3–6 poin berbasis angka nyata)
   - `catatan_risiko: list[str]` (minimal 1 poin objektif)
   - `is_mock: bool` (`False` untuk respons real LLM, `True` untuk fallback mock)
5. **Verifikasi setelah integrasi:** Jalankan `python backend/tests/test_api.py` (sesuaikan assertion `is_mock` jika pengujian dijalankan dalam mode live LLM).
