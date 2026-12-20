# VendorAI-Recommender — Asisten Pengadaan Firaza

**VendorAI-Recommender** adalah sistem rekomendasi vendor pengadaan B2B berbasis **Agentic AI** untuk proyek **Capstone Asah 2026** (studi kasus pengadaan **Firaza**: **Handuk**, **Sarung**, dan **Kardus/Packaging Hampers**).

### Live Production
- **Web Aplikasi (Vercel):** https://vendor-ai-nu.vercel.app
- **API & Swagger UI (Railway):** https://vendorai-recommender-production.up.railway.app/docs

---

## Status Pengembangan (Roadmap)

- [x] **Tahap 1**: Arsitektur backend FastAPI modular + kontrak Pydantic
- [x] **Tahap 2**: Dashboard Frontend React + Vite + Tailwind CSS + Compare View
- [x] **Tahap 3**: Dokumentasi & Panduan Integrasi Tim ([`docs/TEAM_INTEGRATION_GUIDE.md`](docs/TEAM_INTEGRATION_GUIDE.md))
- [x] **Tahap 4**: Persistensi Database **Neon PostgreSQL** + fallback SQLite lokal
- [x] **Tahap 5**: Integrasi penuh **Agentic Procurement Orchestrator** (MongoDB Atlas Vector Search, Model 1 Curation `.joblib`, Google Places, Model 2 Hybrid CBF `.joblib`, Parallel Enrichment Bisnis/Produk/Ongkir, Review Summarizer & Synthesis LLM) + Peta Lokasi Interaktif (Leaflet/OSM) & Geolocation
- [x] **Tahap 6**: Pemecahan alur **Rekomendasi Existing** (`POST /api/v1/recommendations`) & **Rekomendasi AI** (`POST /api/v1/ai-discovery` via Google Places + tombol **"+ Tambah ke Database"**), halaman **Database Vendor** (CRUD langsung ke MongoDB Atlas + auto-embedding FastEmbed 384-dim), dan tampilan bersih **Rank 1 / Rank 2 / Rank 3** tanpa skor mentah CBF

---

## Arsitektur Sistem Terpadu

```text
React + Vite + Tailwind + Leaflet (Vercel)
      │  POST /api/v1/recommendations          (Vendor Existing — MongoDB Atlas)
      │  POST /api/v1/ai-discovery             (Rekomendasi AI — Google Places + vendor_record)
      │  GET/POST/PUT/DELETE /api/v1/db/vendors (CRUD langsung koleksi `vendors` MongoDB)
      │  GET  /api/v1/recommendations/{request_id}
      │  GET/DELETE /api/history, GET /api/health
      ▼
Unified FastAPI Backend (Railway — Root Directory: /backend)
      ├── Neon PostgreSQL (riwayat rekomendasi `recommendation_history` + cache hasil instan)
      ├── MongoDB Atlas CRUD Service (`backend/mongodb_vendor_service.py` + GeoJSON + FastEmbed)
      └── Agentic AI Orchestrator (`backend/app/`, LangGraph — 2 Graph Terpisah)
            ├── Flow Existing: MongoDB Atlas Vector Search (`vendors` 120+ data + 384-dim embeddings)
            ├── Flow AI Discovery: Google Places API (kandidat vendor baru di luar DB existing)
            ├── Model 1 Curation (`backend/models/curation/firaza_vendor_classifier.joblib`)
            ├── Model 2 Ranking Hybrid CBF (`backend/models/ranking-cbf/vendor_cbf_artifact.joblib`)
            ├── Enrichment Paralel (Google Places, AI Web Extractor, Ongkir `api.co.id`)
            └── Review Summarizer & Synthesis Agent (OpenRouter / OpenAI-compatible LLM)
```

> **Mode Dual Otomatis:** Jika `MONGODB_URI` sudah diisi di `backend/.env` / Railway Variables, backend otomatis berjalan dalam **Mode Live Orchestrator**. Jika belum diisi (misal saat testing lokal cepat), backend otomatis fallback ke **Mode Simulasi** dengan format JSON 100% identik `PublicRecommendationResponse`.

---

## Struktur Folder

```text
VendorAI-Recommender/
├── README.md
├── docs/
│   └── TEAM_INTEGRATION_GUIDE.md
├── backend/                                 # FastAPI + SQLAlchemy + LangGraph Orchestrator
│   ├── main.py                              # Unified FastAPI app, CORS, & endpoints
│   ├── orchestrator_bridge.py               # Bridge otomatis: Live AI / Remote / Simulasi (Existing & AI Discovery)
│   ├── mongodb_vendor_service.py            # CRUD langsung ke MongoDB Atlas (`vendors`) + auto-embedding FastEmbed
│   ├── database.py                          # Koneksi Neon PostgreSQL + fallback SQLite
│   ├── db_models.py                         # ORM Models (`recommendation_history`, `vendors`, dll.)
│   ├── schemas.py                           # Kontrak Pydantic v2 (Recommendations, AI Discovery, & MongoDB CRUD)
│   ├── requirements.txt                     # Dependency terpadu (tanpa Gradio agar ringan)
│   ├── .python-version                      # Pin Python 3.12 untuk Railway
│   ├── .env.example                         # Template seluruh environment variable
│   ├── app/                                 # Paket Agentic Pipeline (LangGraph, Agents, Services, Tools)
│   ├── models/                              # Artefak ML (.joblib) Model 1 Curation & Model 2 Hybrid CBF
│   ├── dataset/                             # Dataset bersih (`handuk_sarung_kardus_combine_clean.xlsx`)
│   ├── data/                                # `district_code_mapping.json` & `mock_vendors.json`
│   ├── scripts/                             # `init_mongodb_indexes.py` & `seed_mongodb_vectors.py`
│   └── tests/
│       └── test_api.py                      # Suite pengujian otomatis (SQLite sementara + simulasi)
└── frontend/                                # React 19 + Vite + Tailwind CSS v4 + Leaflet
    ├── .env.example
    └── src/
        ├── App.jsx
        ├── services/api.js
        ├── utils/formatters.js
        └── components/
            ├── Header.jsx                   # Navigasi 2 Tab (Rekomendasi Vendor & Database Vendor) + badge status
            ├── ProcurementForm.jsx          # Kategori terkurasi, kata kunci, spesifikasi, bobot & ongkir
            ├── LocationPicker.jsx           # Peta interaktif Leaflet/OSM, GPS Geolocation, & preset kota
            ├── PipelineLoading.jsx          # Loading bertahap (Existing vs AI Discovery) + timer
            ├── SummaryBanner.jsx            # Ringkasan AI keseluruhan & metadata enrichment
            ├── VendorCard.jsx               # Kartu Rank 1/2/3, ulasan AI, produk, ongkir, & tombol "+ Tambah ke Database"
            ├── VendorDatabasePage.jsx       # Halaman UI CRUD Database Vendor MongoDB Atlas (filter, search, edit, hapus)
            ├── VendorFormModal.jsx          # Modal Tambah / Edit data vendor MongoDB
            ├── CompareBar.jsx               # Floating bar perbandingan Top-3
            ├── CompareModal.jsx             # Modal perbandingan side-by-side + highlight nilai terbaik
            └── SearchHistory.jsx            # Riwayat rekomendasi tersimpan dari Neon (muat ulang instan)
```

---

## Cara Setup & Seed MongoDB Atlas (Sekali Saja)

1. Buat cluster gratis **M0 Free** di [MongoDB Atlas](https://cloud.mongodb.com), buat Database User, dan izinkan **Network Access `0.0.0.0/0`**.
2. Salin `backend/.env.example` menjadi `backend/.env` dan isi variabel berikut:
   - `DATABASE_URL` (Neon PostgreSQL)
   - `MONGODB_URI` & `MONGODB_DB_NAME=procurement_recommender`
   - `OPENROUTER_API_KEY` (atau `LLM_BASE_URL` + `LLM_API_KEY` OpenAI-compatible)
   - `GOOGLE_PLACES_API_KEY`
   - `SHIPPING_API_KEY` (`api.co.id`)
3. Jalankan inisialisasi indeks & seeding 120 vendor dari folder `backend/`:
   ```bash
   cd backend
   pip install -r requirements.txt
   python scripts/init_mongodb_indexes.py
   python scripts/seed_mongodb_vectors.py
   ```
4. Untuk produksi di **Railway**, tambahkan variabel yang sama di tab **Railway → Variables** (`DATABASE_URL`, `ALLOWED_ORIGINS`, `MONGODB_URI`, `MONGODB_DB_NAME`, `OPENROUTER_API_KEY`, `LLM_MODEL`, `GOOGLE_PLACES_API_KEY`, `SHIPPING_API_KEY`).

---

## Cara Menjalankan Secara Lokal

### 1. Backend (FastAPI)
```bash
uvicorn backend.main:app --reload --port 8000
```
- Swagger UI: http://localhost:8000/docs
- Health Check: http://localhost:8000/api/health

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
- Dashboard: http://localhost:5173

---

## Verifikasi & Pengujian

```bash
# Automated test backend (terisolasi pada SQLite sementara & mode simulasi)
python backend/tests/test_api.py

# Lint & production build frontend
cd frontend
npm run lint
npm run build
```
