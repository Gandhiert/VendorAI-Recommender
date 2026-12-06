import { useEffect } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react'
import { formatRupiah, getScoreTheme } from '../utils/formatters'

export default function ExplanationDrawer({
  isOpen,
  rankedItem,
  explanation,
  isLoading,
  error,
  onRetry,
  onClose,
}) {
  useEffect(() => {
    if (!isOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !rankedItem) return null

  const { vendor, match_score, score_breakdown } = rankedItem
  const scoreTheme = getScoreTheme(match_score)

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="explanation-drawer-title"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                <Sparkles className="h-3 w-3" />
                Penjelasan AI
              </span>
              {explanation?.is_mock && (
                <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-teal-700">
                  <FlaskConical className="h-3 w-3" />
                  Grounded Mock
                </span>
              )}
            </div>
            <h2
              id="explanation-drawer-title"
              className="text-lg font-bold text-slate-900"
            >
              {vendor.nama}
            </h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{vendor.kategori_produk}</span>
              <span>&middot;</span>
              <span className="inline-flex items-center gap-0.5">
                <MapPin className="h-3 w-3" />
                {vendor.lokasi}
              </span>
              <span>&middot;</span>
              <span className="font-semibold text-slate-700">
                {formatRupiah(vendor.harga_rata2)}/pcs
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel penjelasan"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drawer Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Score Snapshot */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Match Score Keseluruhan
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${scoreTheme.badge}`}
              >
                {match_score.toFixed(1)} / 100 &middot; {scoreTheme.label}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2 text-center">
              {[
                { label: 'Harga', val: score_breakdown.harga_score },
                { label: 'Kualitas', val: score_breakdown.kualitas_score },
                { label: 'Lead Time', val: score_breakdown.lead_time_score },
                { label: 'Riwayat', val: score_breakdown.riwayat_score },
              ].map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-lg border border-slate-200/80 bg-white px-2 py-2"
                >
                  <span className="block text-[11px] text-slate-500">
                    {metric.label}
                  </span>
                  <span className="mt-0.5 block text-sm font-bold text-slate-900 tabular-nums">
                    {metric.val.toFixed(0)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Loading State */}
          {isLoading && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/50 py-12 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                Menyusun analisis berbasis data vendor...
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Membandingkan harga, rating, lead time, dan MOQ terhadap kebutuhan Anda.
              </p>
            </div>
          )}

          {/* Error State */}
          {!isLoading && error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div className="flex-1">
                  <h3 className="text-sm font-bold text-rose-900">
                    Gagal Memuat Penjelasan AI
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-rose-700">
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={onRetry}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Coba Lagi
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Grounded Explanation Result */}
          {!isLoading && !error && explanation && (
            <div className="space-y-5">
              {/* Ringkasan */}
              <section className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Ringkasan Rekomendasi
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-800">
                  {explanation.ringkasan}
                </p>
              </section>

              {/* Alasan Cocok */}
              <section>
                <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Alasan Cocok untuk Kebutuhan Anda
                </h3>
                <ul className="space-y-2.5">
                  {explanation.alasan_cocok.map((reason, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-white p-3 text-sm leading-relaxed text-slate-700"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">
                        {idx + 1}
                      </span>
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Catatan Risiko */}
              <section>
                <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  Catatan Risiko &amp; Pertimbangan
                </h3>
                <ul className="space-y-2.5">
                  {explanation.catatan_risiko.map((risk, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/60 p-3 text-sm leading-relaxed text-amber-950"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <span>{risk}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:px-6">
          <span className="text-xs text-slate-500">
            Analisis berpijak 100% pada data katalog &amp; parameter Anda.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Tutup
          </button>
        </div>
      </aside>
    </div>
  )
}
