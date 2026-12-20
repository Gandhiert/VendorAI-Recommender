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
  success: 'border-[#BDD4C8] bg-[#E6F0EB] text-[#1C4D3D]',
  partial: 'border-[#E2CCA2] bg-[#F6ECDA] text-[#7A5218]',
  not_found: 'border-[#D7D0C3] bg-[#EDE8DE] text-[#575F5A]',
  skipped: 'border-[#D7D0C3] bg-[#EDE8DE] text-[#575F5A]',
  unavailable: 'border-[#D7D0C3] bg-[#EDE8DE] text-[#575F5A]',
  failed: 'border-[#E0B8B8] bg-[#F7E6E6] text-[#8F3538]',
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
          ? 'border-[#BDD4C8] bg-gradient-to-br from-[#F3F7F4] via-[#FAF7F2] to-[#EFECE3]'
          : isPartial
            ? 'border-[#D6CEBE] bg-gradient-to-br from-[#F6F3EB] via-[#FAF7F2] to-[#F3EDE0]'
            : 'border-[#D8D1C4] bg-[#FAF7F2]'
      }`}
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1E5645] text-[#F6E8C8] shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#1D2421] sm:text-lg">
                Ringkasan Rekomendasi AI
              </h2>

              {isSuccess ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#BDD4C8] bg-[#E5F0EA] px-2.5 py-0.5 text-xs font-bold text-[#1B4B3B]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Data Lengkap
                </span>
              ) : isPartial ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#E2CCA2] bg-[#F6ECDA] px-2.5 py-0.5 text-xs font-bold text-[#7A5218]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Sebagian Data Perlu Konfirmasi
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#D7D0C3] bg-[#EDE8DE] px-2.5 py-0.5 text-xs font-bold text-[#525A55]">
                  <Info className="h-3.5 w-3.5" />
                  Tidak Ditemukan
                </span>
              )}

              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  isLive
                    ? 'border-[#C5D8CE] bg-[#FDFBF7] text-[#1E5645]'
                    : 'border-[#E2CCA2] bg-[#FDFBF7] text-[#8B6020]'
                }`}
              >
                {isLive ? <Cpu className="h-3 w-3" /> : <FlaskConical className="h-3 w-3" />}
                {isLive ? 'Live Orchestrator' : 'Simulasi'}
              </span>
            </div>

            {summary?.recommendation && (
              <p className="mt-2 text-sm leading-relaxed text-[#363F3A]">
                {summary.recommendation}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Metadata Enrichment & Request ID */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E3DDD1] pt-3.5">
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
            className="rounded-md bg-[#EAE4D9] px-2 py-1 font-mono text-[11px] text-[#666E69]"
            title="ID pelacakan rekomendasi (tersimpan di Neon PostgreSQL)"
          >
            ID: {request_id.slice(0, 8)}
          </span>
        )}
      </div>
    </section>
  )
}
