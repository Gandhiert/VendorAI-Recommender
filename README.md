# VendorAI-Recommender — Asisten Pengadaan Firaza

**VendorAI-Recommender** adalah sistem rekomendasi vendor pengadaan B2B berbasis AI untuk proyek **Capstone Asah 2026** dengan studi kasus tim pengadaan **Firaza** (produk utama: **Handuk**, **Sajadah**, dan **bahan/packaging Hampers**).

Aplikasi ini sudah terhubung penuh dengan **PostgreSQL (Neon)** (dengan **fallback otomatis ke SQLite lokal** jika `DATABASE_URL` belum diisi) sehingga seluruh tim dapat menjalankan aplikasi dengan mudah, sekaligus siap diintegrasikan langsung dengan model ranking **Tim Data Science** dan LLM explanation **Tim GenAI**.

---

## Status Pengembangan (Roadmap)

- [x] **Tahap 1**: Arsitektur backend FastAPI modular + kontrak Pydantic + mock ranking & grounded explanation
- [x] **Tahap 2**: Dashboard Frontend React + Vite + Tailwind CSS (Compare View, AI Explanation Drawer, Discover New Vendors)
- [x] **Tahap 3**: Dokumentasi & Panduan Integrasi Tim ([`docs/TEAM_INTEGRATION_GUIDE.md`](docs/TEAM_INTEGRATION_GUIDE.md))
- [x] **Tahap 4**: Persistensi Database **PostgreSQL (Neon)** + fallback SQLite lokal, auto-seeding katalog, riwayat pencarian, tambah vendor baru, dan promosi kandidat baru → vendor existing
- [ ] **Tahap 5**: Integrasi Model ML Ranking (Tim Data Science) & Gemini API Explanation (Tim GenAI)

---

## Fitur Utama

- **Persistensi Database PostgreSQL (Neon) + Fallback SQLite Lokal**: Otomatis membaca `DATABASE_URL` dari `backend/.env` dengan proteksi auto-suspend Neon (`pool_pre_ping=True`, `pool_recycle=300`), serta auto-seeding 15 vendor Firaza saat database masih kosong.
- **Form Kebutuhan Pengadaan Pintar**: Input deskripsi bebas, 3 tombol **Contoh Cepat** (*Handuk Bordir*, *Sajadah Travel*, *Box Hampers*), filter kategori (`Semua`, `Handuk`, `Sajadah`, `Hampers`), batas budget maksimal per pcs, target lead time maksimal, dan jumlah kebutuhan (pcs).
- **Deteksi Typo, Sinonim & Peringatan Kategori**: Backend mendukung toleransi typo & sinonim domain Firaza (mis. `"sejadah"` → `"Sajadah"`, `"towel"` → `"Handuk"`, `"parsel"`/`"hardbox"` → `"Hampers"`) serta deteksi kategori otomatis saat filter `Semua` aktif. Frontend juga menampilkan peringatan 1-klik bila teks kebutuhan bertolak belakang dengan filter kategori aktif.
- **Ranking Vendor Existing (`POST /api/recommendations`)**: Menampilkan kartu peringkat vendor dengan `match_score` (0–100), metrik kunci, serta rincian visual `score_breakdown` (*Harga*, *Kualitas*, *Lead Time*, *Riwayat*).
- **Pencarian & Promosi Kandidat Vendor Baru (`POST /api/discover-vendors` & `PATCH /api/vendors/{id}/status`)**: Temukan kandidat vendor baru (0 transaksi historis), lalu klik **"Simpan ke Vendor Existing"** untuk menyimpannya permanen sebagai mitra existing di database.
- **Tambah Vendor Baru (`POST /api/vendors`)**: Modal **"+ Tambah Vendor"** di header untuk menambahkan pemasok baru langsung ke katalog database.
- **Riwayat Pencarian Terakhir (`GET /api/history` & `DELETE /api/history/{id}`)**: Setiap pencarian otomatis tersimpan; klik salah satu riwayat untuk mengisi ulang form dan mengulang pencarian dalam 1 klik.
- **Perbandingan Vendor Side-by-Side (Compare View)**: Pilih 2–3 vendor lintas existing & kandidat baru untuk membandingkan seluruh kriteria berdampingan dengan highlight otomatis nilai terbaik.
- **Penjelasan AI Grounded (`POST /api/generate-explanation`)**: Panel drawer yang menampilkan *Ringkasan Rekomendasi*, *Alasan Cocok*, dan *Catatan Risiko & Pertimbangan* yang 100% berpijak pada angka aktual vendor.

---

## Arsitektur & Struktur Folder

```text
VendorAI-Recommender/
├── README.md                              # Dokumentasi utama proyek
├── docs/
│   └── TEAM_INTEGRATION_GUIDE.md          # Kontrak API & panduan handover Tim DS & GenAI
├── backend/                               # FastAPI + SQLAlchemy 2.0 + Pydantic v2
│   ├── main.py                            # Entry point FastAPI, lifespan auto-seed, CORS, & endpoints
│   ├── database.py                        # Koneksi PostgreSQL (Neon / psycopg v3) & fallback SQLite
│   ├── models.py                          # ORM Models: tabel `vendors` dan `search_history`
│   ├── schemas.py                         # Kontrak formal Request/Response API (Pydantic)
│   ├── requirements.txt                   # Daftar dependency Python backend
│   ├── .env.example                       # Template variabel environment (DB, Gemini API, CORS)
│   ├── data/
│   │   └── mock_vendors.json              # Data seed awal 15 vendor Indonesia (10 existing, 5 baru)
│   ├── services/
│   │   ├── ranking_service.py             # [TITIK INTEGRASI DATA SCIENCE] Logika ranking mock
│   │   └── genai_service.py               # [TITIK INTEGRASI GENAI] Logika penjelasan grounded mock
│   └── tests/
│       └── test_api.py                    # Suite verifikasi otomatis (SQLite sementara terisolasi)
└── frontend/                              # React 19 + Vite + Tailwind CSS v4 + Lucide Icons
    ├── .env.example                       # Template VITE_API_BASE_URL
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx                        # Orkestrasi dashboard, state, modal, drawer & toast
        ├── services/
        │   └── api.js                     # Klien HTTP fetch ke FastAPI
        ├── utils/
        │   └── formatters.js              # Format Rupiah, deteksi kategori, preset Contoh Cepat
        └── components/
            ├── Header.jsx                 # Header dashboard, badge status API/DB, & tombol Tambah Vendor
            ├── ProcurementForm.jsx        # Form spesifikasi kebutuhan & peringatan kategori
            ├── SearchHistory.jsx          # Panel riwayat pencarian terakhir (replay & hapus)
            ├── AddVendorModal.jsx         # Modal tambah vendor baru ke database
            ├── VendorCard.jsx             # Kartu ranking vendor, Compare, AI & Simpan ke Existing
            ├── VendorSkeleton.jsx         # Loading skeleton state
            ├── CompareBar.jsx             # Floating bar bawah (2–3 vendor dipilih)
            ├── CompareModal.jsx           # Modal perbandingan side-by-side
            └── ExplanationDrawer.jsx      # Drawer penjelasan AI grounded
```

### Titik Integrasi Tim
- **Tim Data Science:** Ganti logika di fungsi `rank_vendors()` pada [`backend/services/ranking_service.py`](backend/services/ranking_service.py) (ditandai `# TODO [DATA SCIENCE]`).
- **Tim GenAI:** Ganti logika di fungsi `generate_vendor_explanation()` pada [`backend/services/genai_service.py`](backend/services/genai_service.py) (ditandai `# TODO [GENAI]`).
- Baca detail kontrak JSON, kolom dataset, dan aturan grounding di **[`docs/TEAM_INTEGRATION_GUIDE.md`](docs/TEAM_INTEGRATION_GUIDE.md)**.

---

## Konfigurasi Database PostgreSQL (Neon) vs SQLite Lokal

1. **Menggunakan PostgreSQL (Neon):**
   - Salin `backend/.env.example` menjadi `backend/.env` (file `backend/.env` sudah masuk `.gitignore` agar kredensial aman tidak ter-commit).
   - Tempel connection string Neon dari dashboard Neon ke variabel `DATABASE_URL`:
     ```env
     DATABASE_URL=postgresql://user:password@ep-xxxxx.aws.neon.tech/neondb?sslmode=require
     ```
   - Backend otomatis menormalisasi prefix `postgres://` atau `postgresql://` menjadi `postgresql+psycopg://` untuk driver `psycopg` v3, mengaktifkan `pool_pre_ping=True` & `pool_recycle=300`, lalu membuat tabel & melakukan seed 15 vendor awal secara otomatis saat startup pertama.
2. **Tanpa Setup Neon (Fallback SQLite Lokal):**
   - Jika `backend/.env` belum dibuat atau `DATABASE_URL` dikosongkan, backend otomatis menggunakan file lokal `backend/vendor_ai.db` (juga diabaikan oleh `.gitignore`) sehingga tim DS & GenAI bisa langsung jalan tanpa konfigurasi database eksternal.

---

## Cara Menjalankan Secara Lokal

### Prasyarat
- **Python 3.10+** (beserta `pip`)
- **Node.js 18+** (beserta `npm`)

### 1. Menjalankan Backend (FastAPI)
Buka **Terminal 1** di folder root repository (`VendorAI-Recommender`):

```bash
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```

Setelah berjalan:
- **Swagger UI (Dokumentasi API Interaktif):** http://localhost:8000/docs
- **Health Check & Info DB:** http://localhost:8000/api/health
- **Katalog Vendor:** http://localhost:8000/api/vendors

### 2. Menjalankan Frontend (React + Vite)
Buka **Terminal 2** di folder root repository:

```bash
cd frontend
npm install
npm run dev
```

Buka aplikasi di browser:
- **Frontend Dashboard:** http://localhost:5173

*(Secara default frontend menghubungi `http://localhost:8000`. Jika port backend berbeda, salin `frontend/.env.example` menjadi `frontend/.env` lalu ubah `VITE_API_BASE_URL`.)*

---

## Verifikasi & Pengujian

### Automated Test Backend (Terisolasi dari Neon)
Jalankan dari folder root repository — suite pengujian otomatis memakai database SQLite sementara sehingga tidak mengotori database Neon:
```bash
python backend/tests/test_api.py
```

### Lint & Production Build Frontend
Jalankan dari folder `frontend/`:
```bash
cd frontend
npm run lint
npm run build
```
