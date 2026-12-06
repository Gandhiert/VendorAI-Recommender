import {
  Award,
  Check,
  Clock,
  History,
  Loader2,
  MapPin,
  Package,
  Scale,
  Sparkles,
  Star,
  Tag,
  UserCheck,
} from 'lucide-react'
import { formatRupiah, getScoreTheme } from '../utils/formatters'

const BREAKDOWN_ITEMS = [
  { key: 'harga_score', label: 'Harga', color: 'bg-emerald-500' },
  { key: 'kualitas_score', label: 'Kualitas', color: 'bg-teal-500' },
  { key: 'lead_time_score', label: 'Lead Time', color: 'bg-sky-500' },
  { key: 'riwayat_score', label: 'Riwayat', color: 'bg-indigo-500' },
]

export default function VendorCard({
  rankedItem,
  rank,
  isSelectedForCompare,
  compareLimitReached,
  isPromoting = false,
  onToggleCompare,
  onOpenExplanation,
  onPromoteVendor,
}) {
  const { vendor, match_score, score_breakdown } = rankedItem
  const scoreTheme = getScoreTheme(match_score)
  const isNewVendor = vendor.status === 'baru'
  const compareDisabled = !isSelectedForCompare && compareLimitReached

  return (
    <article
      className={`group relative flex flex-col justify-between rounded-2xl border bg-white p-5 transition-all duration-200 ${
        isSelectedForCompare
          ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-md'
          : isNewVendor
            ? 'border-indigo-200/80 shadow-sm hover:border-indigo-300 hover:shadow-md'
            : 'border-slate-200 shadow-sm hover:border-emerald-300 hover:shadow-md'
      }`}
    >
      <div>
        {/* Top Row: Rank, Name, Badges & Match Score */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-slate-900 px-2 text-xs font-bold text-white">
                #{rank}
              </span>

              {isNewVendor ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                  <Sparkles className="h-3 w-3" />
                  Kandidat Baru
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <Award className="h-3 w-3" />
                  Vendor Existing
                </span>
              )}

              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                <Tag className="h-3 w-3 text-slate-400" />
                {vendor.kategori_produk}
              </span>

              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {vendor.lokasi}
              </span>
            </div>

            <h3 className="text-lg font-bold tracking-tight text-slate-900">
              {vendor.nama}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              {vendor.deskripsi_singkat}
            </p>
          </div>

          {/* Match Score Box */}
          <div className="w-full shrink-0 rounded-xl border border-slate-100 bg-slate-50/90 p-3.5 sm:w-44">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Match Score
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${scoreTheme.badge}`}
              >
                {scoreTheme.label}
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className={`text-2xl font-extrabold tabular-nums ${scoreTheme.text}`}>
                {match_score.toFixed(1)}
              </span>
              <span className="text-xs font-medium text-slate-400">/ 100</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all duration-500 ${scoreTheme.bar}`}
                style={{ width: `${Math.min(100, Math.max(0, match_score))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Key Procurement Metrics */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-100 bg-slate-50/60 p-3 sm:grid-cols-5">
          <div>
            <span className="block text-[11px] font-medium text-slate-500">
              Harga Rata-rata
            </span>
            <span className="mt-0.5 block text-sm font-bold text-slate-900 tabular-nums">
              {formatRupiah(vendor.harga_rata2)}
              <span className="text-xs font-normal text-slate-500">/pcs</span>
            </span>
          </div>

          <div>
            <span className="block text-[11px] font-medium text-slate-500">
              Rating Kualitas
            </span>
            <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-slate-900 tabular-nums">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {vendor.rating.toFixed(1)}
              <span className="text-xs font-normal text-slate-400">/5.0</span>
            </span>
          </div>

          <div>
            <span className="block text-[11px] font-medium text-slate-500">
              Lead Time
            </span>
            <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-slate-900 tabular-nums">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              {vendor.lead_time_hari} hari
            </span>
          </div>

          <div>
            <span className="block text-[11px] font-medium text-slate-500">
              Min. Order (MOQ)
            </span>
            <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-slate-900 tabular-nums">
              <Package className="h-3.5 w-3.5 text-slate-400" />
              {vendor.min_order} pcs
            </span>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <span className="block text-[11px] font-medium text-slate-500">
              Riwayat Transaksi
            </span>
            <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-slate-900 tabular-nums">
              <History className="h-3.5 w-3.5 text-slate-400" />
              {vendor.jumlah_transaksi > 0
                ? `${vendor.jumlah_transaksi} transaksi`
                : '0 (Belum ada)'}
            </span>
          </div>
        </div>

        {/* Score Breakdown Mini Bars */}
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Rincian Skor Penilaian
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {BREAKDOWN_ITEMS.map((item) => {
              const value = score_breakdown[item.key] ?? 0
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600">{item.label}</span>
                    <span className="font-bold text-slate-800 tabular-nums">
                      {value.toFixed(0)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Keunggulan Tags */}
        {vendor.keunggulan?.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {vendor.keunggulan.map((point, index) => (
              <span
                key={index}
                className="inline-flex items-center rounded-lg bg-slate-100/80 px-2.5 py-1 text-xs text-slate-600"
              >
                &bull; {point}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => onToggleCompare(rankedItem)}
          disabled={compareDisabled}
          aria-pressed={isSelectedForCompare}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
            isSelectedForCompare
              ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
              : compareDisabled
                ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/40 hover:text-emerald-800'
          }`}
        >
          <span
            className={`flex h-4 w-4 items-center justify-center rounded border ${
              isSelectedForCompare
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-300 bg-white'
            }`}
          >
            {isSelectedForCompare && <Check className="h-3 w-3 stroke-[3]" />}
          </span>
          <Scale className="h-3.5 w-3.5" />
          {isSelectedForCompare
            ? 'Dipilih untuk Bandingkan'
            : compareDisabled
              ? 'Maks. 3 Vendor'
              : 'Bandingkan'}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {isNewVendor && onPromoteVendor && (
            <button
              type="button"
              disabled={isPromoting}
              onClick={() => onPromoteVendor(vendor)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 disabled:opacity-60 sm:text-sm"
            >
              {isPromoting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  Simpan ke Vendor Existing
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenExplanation(rankedItem)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 sm:text-sm"
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
            Kenapa Direkomendasikan?
          </button>
        </div>
      </div>
    </article>
  )
}
