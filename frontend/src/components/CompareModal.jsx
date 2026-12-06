import { useEffect } from 'react'
import {
  Award,
  CheckCircle2,
  MapPin,
  Scale,
  Sparkles,
  Star,
  X,
} from 'lucide-react'
import { formatRupiah } from '../utils/formatters'

export default function CompareModal({ isOpen, items, onClose, onRemoveItem }) {
  useEffect(() => {
    if (!isOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || items.length < 2) return null

  const bestMatchScore = Math.max(...items.map((item) => item.match_score))
  const lowestPrice = Math.min(...items.map((item) => item.vendor.harga_rata2))
  const highestRating = Math.max(...items.map((item) => item.vendor.rating))
  const fastestLeadTime = Math.min(...items.map((item) => item.vendor.lead_time_hari))
  const lowestMoq = Math.min(...items.map((item) => item.vendor.min_order))
  const mostTransactions = Math.max(
    ...items.map((item) => item.vendor.jumlah_transaksi)
  )

  const rows = [
    {
      label: 'Match Score',
      render: (item) => {
        const isBest = item.match_score === bestMatchScore
        return (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-extrabold tabular-nums">
              {item.match_score.toFixed(1)} / 100
            </span>
            {isBest && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                <CheckCircle2 className="h-3 w-3" />
                Skor Tertinggi
              </span>
            )}
          </div>
        )
      },
      isHighlighted: (item) => item.match_score === bestMatchScore,
    },
    {
      label: 'Harga Rata-rata / pcs',
      render: (item) => {
        const isBest = item.vendor.harga_rata2 === lowestPrice
        return (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold tabular-nums">
              {formatRupiah(item.vendor.harga_rata2)}
            </span>
            {isBest && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                Termurah
              </span>
            )}
          </div>
        )
      },
      isHighlighted: (item) => item.vendor.harga_rata2 === lowestPrice,
    },
    {
      label: 'Rating Kualitas',
      render: (item) => {
        const isBest = item.vendor.rating === highestRating
        return (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-bold tabular-nums">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {item.vendor.rating.toFixed(1)} / 5.0
            </span>
            {isBest && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                Tertinggi
              </span>
            )}
          </div>
        )
      },
      isHighlighted: (item) => item.vendor.rating === highestRating,
    },
    {
      label: 'Lead Time',
      render: (item) => {
        const isBest = item.vendor.lead_time_hari === fastestLeadTime
        return (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold tabular-nums">
              {item.vendor.lead_time_hari} hari
            </span>
            {isBest && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                Tercepat
              </span>
            )}
          </div>
        )
      },
      isHighlighted: (item) => item.vendor.lead_time_hari === fastestLeadTime,
    },
    {
      label: 'Min. Order (MOQ)',
      render: (item) => {
        const isBest = item.vendor.min_order === lowestMoq
        return (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold tabular-nums">
              {item.vendor.min_order} pcs
            </span>
            {isBest && (
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                MOQ Terendah
              </span>
            )}
          </div>
        )
      },
      isHighlighted: (item) => item.vendor.min_order === lowestMoq,
    },
    {
      label: 'Riwayat Transaksi',
      render: (item) => {
        const isBest =
          mostTransactions > 0 && item.vendor.jumlah_transaksi === mostTransactions
        return (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold tabular-nums">
              {item.vendor.jumlah_transaksi > 0
                ? `${item.vendor.jumlah_transaksi} transaksi`
                : '0 (Belum ada)'}
            </span>
            {isBest && (
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                Terbanyak
              </span>
            )}
          </div>
        )
      },
      isHighlighted: (item) =>
        mostTransactions > 0 && item.vendor.jumlah_transaksi === mostTransactions,
    },
    {
      label: 'Lokasi',
      render: (item) => (
        <span className="inline-flex items-center gap-1 font-medium text-slate-700">
          <MapPin className="h-3.5 w-3.5 text-slate-400" />
          {item.vendor.lokasi}
        </span>
      ),
      isHighlighted: () => false,
    },
    {
      label: 'Status Vendor',
      render: (item) =>
        item.vendor.status === 'baru' ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3 w-3" />
            Kandidat Baru
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            <Award className="h-3 w-3" />
            Vendor Existing
          </span>
        ),
      isHighlighted: () => false,
    },
    {
      label: 'Keunggulan Utama',
      render: (item) => (
        <ul className="space-y-1 text-xs leading-relaxed text-slate-600">
          {(item.vendor.keunggulan || []).map((point, idx) => (
            <li key={idx} className="flex items-start gap-1.5">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      ),
      isHighlighted: () => false,
    },
  ]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Scale className="h-4 w-4" />
            </div>
            <div>
              <h2 id="compare-modal-title" className="text-base font-bold text-slate-900 sm:text-lg">
                Perbandingan Vendor Side-by-Side
              </h2>
              <p className="text-xs text-slate-500">
                Sorotan hijau menandakan nilai terbaik pada setiap kriteria pengadaan.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal perbandingan"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Comparison Table */}
        <div className="overflow-auto p-4 sm:p-6">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="w-44 py-3 pr-4 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Kriteria
                </th>
                {items.map(({ vendor }) => (
                  <th
                    key={vendor.vendor_id}
                    className="min-w-52 px-4 py-3 align-top"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          {vendor.kategori_produk} &middot; {vendor.vendor_id}
                        </span>
                        <span className="mt-0.5 block text-sm font-bold text-slate-900">
                          {vendor.nama}
                        </span>
                      </div>
                      {items.length > 2 && (
                        <button
                          type="button"
                          onClick={() => onRemoveItem(vendor.vendor_id)}
                          aria-label={`Keluarkan ${vendor.nama}`}
                          className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.label}>
                  <td className="py-3.5 pr-4 align-top text-xs font-semibold text-slate-600">
                    {row.label}
                  </td>
                  {items.map((item) => {
                    const highlighted = row.isHighlighted(item)
                    return (
                      <td
                        key={`${row.label}-${item.vendor.vendor_id}`}
                        className={`px-4 py-3.5 align-top transition ${
                          highlighted
                            ? 'bg-emerald-50/70 text-emerald-950'
                            : 'text-slate-800'
                        }`}
                      >
                        {row.render(item)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Tutup Perbandingan
          </button>
        </div>
      </div>
    </div>
  )
}
