import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FlaskConical,
  Info,
  Package,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react'

const META_BADGE_STYLE = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  partial: 'border-amber-200 bg-amber-50 text-amber-800',
  not_found: 'border-slate-200 bg-slate-100 text-slate-600',
  skipped: 'border-slate-200 bg-slate-100 text-slate-600',
  unavailable: 'border-slate-200 bg-slate-100 text-slate-600',
  failed: 'border-rose-200 bg-rose-50 text-rose-700',
}

const META_LABEL = {
  success: 'Lengkap',
  partial: 'Sebagian',
  not_found: 'Belum Ditemukan',
  skipped: 'Dilewati',
  unavailable: 'Tidak Tersedia',
  failed: 'Gagal',
}

export default function SummaryBanner({ result }) {
  if (!result) return null

  const { status, summary, metadata, request_id, orchestrator_mode } = result
  const isSuccess = status === 'success'
  const isPartial = status === 'partial_success'
  const isLive = orchestrator_mode === 'live' || orchestrator_mode === 'remote'

  const metaItems = [
    { label: 'Profil Bisnis', value: metadata?.business_enrichment, icon: Store },
    { label: 'Info Produk', value: metadata?.product_enrichment, icon: Package },
    { label: 'Ongkir', value: metadata?.shipping_enrichment, icon: Truck },
  ]

  return (
    <section
      aria-label="Ringkasan Rekomendasi AI"
      className={`rounded-2xl border p-5 shadow-sm ${
        isSuccess
          ? 'border-emerald-200 bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/50'
          : isPartial
            ? 'border-teal-200 bg-gradient-to-br from-teal-50/70 via-white to-amber-50/40'
            : 'border-slate-200 bg-white'
      }`}
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                Ringkasan Rekomendasi AI
              </h2>

              {isSuccess ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Data Lengkap
                </span>
              ) : isPartial ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Sebagian Data Perlu Konfirmasi
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                  <Info className="h-3.5 w-3.5" />
                  Tidak Ditemukan
                </span>
              )}

              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  isLive
                    ? 'border-emerald-200 bg-white text-emerald-700'
                    : 'border-amber-200 bg-white text-amber-700'
                }`}
              >
                {isLive ? (
                  <Cpu className="h-3 w-3" />
                ) : (
                  <FlaskConical className="h-3 w-3" />
                )}
                {isLive ? 'Live Orchestrator' : 'Simulasi'}
              </span>
            </div>

            {summary?.recommendation && (
              <p className="mt-2 text-sm leading-relaxed text-slate-800">
                {summary.recommendation}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Metadata Enrichment & Request ID */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200/70 pt-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {metaItems.map((item) => {
            const Icon = item.icon
            const val = item.value || 'skipped'
            const style = META_BADGE_STYLE[val] || META_BADGE_STYLE.skipped
            return (
              <span
                key={item.label}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${style}`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}:</span>
                <strong>{META_LABEL[val] || val}</strong>
              </span>
            )
          })}
        </div>

        {request_id && (
          <span
            className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-500"
            title="ID pelacakan rekomendasi (tersimpan di Neon PostgreSQL)"
          >
            ID: {request_id.slice(0, 8)}
          </span>
        )}
      </div>
    </section>
  )
}
