import { useEffect, useState } from 'react'
import { CheckCircle2, Clock, Cpu, Loader2, Sparkles } from 'lucide-react'

const RECOMMENDATION_STEPS = [
  'Mencari vendor existing relevan di MongoDB Atlas Vector Search...',
  'Menjalankan kurasi Model 1 pada kandidat vendor existing...',
  'Menentukan Rank 1, 2, 3 terbaik menggunakan Model Hybrid CBF...',
  'Enrichment paralel: profil bisnis, ekstraksi produk web, & tarif ongkir...',
  'Menyusun ringkasan ulasan pelanggan & alasan rekomendasi AI...',
]

const DISCOVERY_STEPS = [
  'Mencari kandidat vendor eksternal baru melalui Google Places API...',
  'Menyaring kandidat baru menggunakan Model 1 Curation...',
  'Menentukan Rank 1, 2, 3 kandidat baru terbaik menggunakan Hybrid CBF...',
  'Enrichment paralel: kontak, ulasan Google Maps, produk web, & ongkir...',
  'Menyiapkan ringkasan AI & data vendor siap simpan ke MongoDB...',
]

export default function PipelineLoading({ variant = 'recommendation' }) {
  const [elapsedSec, setElapsedSec] = useState(0)
  const isDiscovery = variant === 'discovery'
  const steps = isDiscovery ? DISCOVERY_STEPS : RECOMMENDATION_STEPS

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  const activeStep = Math.min(steps.length - 1, Math.floor(elapsedSec / 6))
  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0')
  const secs = String(elapsedSec % 60).padStart(2, '0')

  return (
    <section
      aria-label="Proses Pipeline AI sedang berjalan"
      className={`rounded-2xl border bg-white p-6 shadow-sm ${
        isDiscovery ? 'border-indigo-200' : 'border-emerald-200'
      }`}
    >
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              isDiscovery
                ? 'bg-indigo-50 text-indigo-600'
                : 'bg-emerald-50 text-emerald-600'
            }`}
          >
            {isDiscovery ? (
              <Sparkles className="h-5 w-5 animate-pulse" />
            ) : (
              <Cpu className="h-5 w-5 animate-pulse" />
            )}
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {isDiscovery
                ? 'Rekomendasi AI Sedang Mencari Kandidat Vendor Baru...'
                : 'Menganalisis Vendor Existing dari Database...'}
            </h3>
            <p className="text-xs text-slate-500">
              Proses enrichment data bisnis, ulasan AI, dan tarif ongkir biasanya memakan waktu 15&ndash;50 detik.
            </p>
          </div>
        </div>

        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs font-semibold text-slate-700">
          <Clock
            className={`h-3.5 w-3.5 ${isDiscovery ? 'text-indigo-600' : 'text-emerald-600'}`}
          />
          {mins}:{secs}
        </span>
      </div>

      <ol className="mt-4 space-y-2.5">
        {steps.map((label, idx) => {
          const isDone = idx < activeStep
          const isCurrent = idx === activeStep
          return (
            <li
              key={label}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition sm:text-sm ${
                isCurrent
                  ? isDiscovery
                    ? 'border border-indigo-200 bg-indigo-50/70 text-indigo-950'
                    : 'border border-emerald-200 bg-emerald-50/70 text-emerald-950'
                  : isDone
                    ? 'text-slate-600'
                    : 'text-slate-400'
              }`}
            >
              {isDone ? (
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 ${
                    isDiscovery ? 'text-indigo-600' : 'text-emerald-600'
                  }`}
                />
              ) : isCurrent ? (
                <Loader2
                  className={`h-4 w-4 shrink-0 animate-spin ${
                    isDiscovery ? 'text-indigo-600' : 'text-emerald-600'
                  }`}
                />
              ) : (
                <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300" />
              )}
              <span>{label}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
