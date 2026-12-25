# VendorAI-Recommender — Frontend

Dashboard React + Vite untuk sistem rekomendasi vendor pengadaan Firaza (Handuk, Sarung, dan Kardus). Aplikasi ini memanggil backend FastAPI melalui `VITE_API_BASE_URL`.

## Prasyarat

- Node.js 20+ (disarankan versi LTS)
- npm
- Backend FastAPI yang sudah berjalan secara lokal di `http://localhost:8000`, atau URL backend produksi

## Setup lokal

Dari root repositori:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Dashboard tersedia di [http://localhost:5173](http://localhost:5173).

### Environment variable

Salin `frontend/.env.example` menjadi `frontend/.env`, lalu sesuaikan URL backend:

```env
VITE_API_BASE_URL=http://localhost:8000
```

| Variable | Keterangan |
| --- | --- |
| `VITE_API_BASE_URL` | Base URL backend FastAPI. Default jika kosong: `http://localhost:8000`. |

Untuk produksi di Vercel, set `VITE_API_BASE_URL` ke URL backend Railway, misalnya `https://vendorai-recommender-production.up.railway.app`.

## Skrip npm

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan Vite |
| `npm run build` | Membuat production build ke `frontend/dist` |
| `npm run preview` | Meninjau hasil production build secara lokal |
| `npm run lint` | Menjalankan ESLint |

## Tautan terkait

- Aplikasi live: [https://vendor-ai-nu.vercel.app](https://vendor-ai-nu.vercel.app)
- Dokumentasi API: [https://vendorai-recommender-production.up.railway.app/docs](https://vendorai-recommender-production.up.railway.app/docs)
- Panduan setup lengkap: [`../README.md`](../README.md)
