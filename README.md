# VendorAI-Recommender — Asisten Pengadaan Firaza

**VendorAI-Recommender** adalah sistem rekomendasi vendor pengadaan B2B berbasis AI untuk proyek **Capstone Asah 2026** dengan studi kasus tim pengadaan **Firaza** (produk utama: **Handuk**, **Sajadah**, dan **bahan/packaging Hampers**).

Aplikasi ini dirancang secara modular agar berjalan end-to-end pada tahap **MVP** menggunakan layanan mock lokal (tanpa mewajibkan PostgreSQL atau API key eksternal), sekaligus siap diintegrasikan langsung dengan model ranking **Tim Data Science** dan LLM explanation **Tim GenAI**.

---

## Fitur Utama (MVP Saat Ini)

- **Form Kebutuhan Pengadaan Pintar**: Input deskripsi bebas, 3 tombol **Contoh Cepat** (*Handuk Bordir*, *Sajadah Travel*, *Box Hampers*), filter kategori (`Semua`, `Handuk`, `Sajadah`, `Hampers`), batas budget maksimal per pcs, target lead time maksimal, dan jumlah kebutuhan (pcs).
- **Deteksi Typo, Sinonim & Peringatan Kategori**: Backend mendukung toleransi typo & sinonim domain Firaza (mis. `"sejadah"` → `"Sajadah"`, `"towel"` → `"Handuk"`, `"parsel"`/`"hardbox"` → `"Hampers"`) serta deteksi kategori otomatis saat filter `Semua` aktif. Frontend juga menampilkan peringatan 1-klik bila teks kebutuhan bertolak belakang dengan filter kategori aktif.
- **Ranking Vendor Existing (`POST /api/recommendations`)**: Menampilkan kartu peringkat vendor dengan `match_score` (0–100), metrik kunci (harga Rupiah, rating, lead time, MOQ, jumlah transaksi), serta rincian visual `score_breakdown` (*Harga*, *Kualitas*, *Lead Time*, *Riwayat*).
- **Pencarian Kandidat Vendor Baru (`POST /api/discover-vendors`)**: Alur *"Kurang Cocok? Cari Kandidat Vendor Baru"* untuk memindai pemasok baru (0 transaksi historis) dengan badge pembeda yang jelas.
- **Perbandingan Vendor Side-by-Side (Compare View)**: Pilih 2–3 vendor lintas existing & kandidat baru untuk membandingkan seluruh kriteria berdampingan dengan highlight otomatis nilai terbaik (*Skor Tertinggi*, *Termurah*, *Tertinggi*, *Tercepat*, *MOQ Terendah*, *Terbanyak*).
- **Penjelasan AI Grounded (`POST /api/generate-explanation`)**: Panel drawer yang menampilkan *Ringkasan Rekomendasi*, *Alasan Cocok*, dan *Catatan Risiko & Pertimbangan* yang 100% berpijak pada angka aktual vendor dan parameter kebutuhan user.

---

## Arsitektur & Struktur Folder

```text
VendorAI-Recommender/
├── README.md                              # Dokumentasi utama proyek
├── docs/
│   └── TEAM_INTEGRATION_GUIDE.md          # Kontrak API & panduan handover Tim DS & GenAI
├── backend/                               # FastAPI + Pydantic v2
│   ├── main.py                            # Entry point FastAPI, CORS, & routing endpoint
│   ├── schemas.py                         # Kontrak formal Request/Response API (Pydantic)
│   ├── requirements.txt                   # Daftar dependency Python backend
│   ├── .env.example                       # Template variabel environment (DB, Gemini API, CORS)
│   ├── data/
│   │   └── mock_vendors.json              # 15 vendor dummy Indonesia (10 existing, 5 baru)
│   ├── services/
│   │   ├── ranking_service.py             # [TITIK INTEGRASI DATA SCIENCE] Logika ranking mock
│   │   └── genai_service.py               # [TITIK INTEGRASI GENAI] Logika penjelasan grounded mock
│   └── tests/
│       └── test_api.py                    # Suite verifikasi otomatis seluruh endpoint & CORS
└── frontend/                              # React 19 + Vite + Tailwind CSS v4 + Lucide Icons
    ├── .env.example                       # Template VITE_API_BASE_URL
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx                        # Orkestrasi dashboard, state, modal & drawer
        ├── services/
        │   └── api.js                     # Klien HTTP fetch ke FastAPI
        ├── utils/
        │   └── formatters.js              # Format Rupiah, deteksi kategori, preset Contoh Cepat
        └── components/
            ├── Header.jsx                 # Header dashboard & indikator status API/MVP
            ├── ProcurementForm.jsx        # Form spesifikasi kebutuhan & peringatan kategori
            ├── VendorCard.jsx             # Kartu ranking vendor & score breakdown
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

## Cara Menjalankan Secara Lokal

### Prasyarat
- **Python 3.10+** (beserta `pip`)
- **Node.js 18+** (beserta `npm`)

### 1. Menjalankan Backend (FastAPI)
Buka **Terminal 1** di folder root repository (`VendorAI-Recommender`):

```bash
# Install dependency Python (opsional jika sudah terpasang di environment)
pip install -r backend/requirements.txt

# Jalankan server FastAPI
uvicorn backend.main:app --reload --port 8000
```

Setelah berjalan:
- **Swagger UI (Dokumentasi API Interaktif):** http://localhost:8000/docs
- **Health Check:** http://localhost:8000/api/health
- **Katalog Vendor:** http://localhost:8000/api/vendors

*(Opsional untuk tahap integrasi DB/LLM: salin `backend/.env.example` menjadi `backend/.env` dan lengkapi kredensialnya. Pada mode MVP saat ini, file `.env` tidak wajib diisi.)*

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

### Automated Test Backend
Jalankan dari folder root repository (tidak membutuhkan server terpisah):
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
