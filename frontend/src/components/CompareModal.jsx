import { useEffect } from 'react'
import { CheckCircle2, Globe, MapPin, Phone, Scale, Star, X } from 'lucide-react'
import { formatRupiah, getRankingScoreTheme } from '../utils/formatters'

function getCheapestShippingPrice(vendor) {
  const opts = vendor.shipping?.cheapest_options || []
  if (opts.length === 0) return null
  return Math.min(...opts.map((o) => Number(o.total_price)))
}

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

  const bestScore = Math.max(...items.map((v) => Number(v.ranking_score ?? 0)))

  const distances = items
    .map((v) => v.location?.distance_km)
    .filter((d) => d !== null && d !== undefined)
  const closestDist = distances.length > 0 ? Math.min(...distances) : null

  const ratings = items
    .map((v) => v.business?.rating)
    .filter((r) => r !== null && r !== undefined)
  const highestRating = ratings.length > 0 ? Math.max(...ratings) : null

  const reviews = items
    .map((v) => v.business?.review_count)
    .filter((c) => c !== null && c !== undefined)
  const mostReviews = reviews.length > 0 ? Math.max(...reviews) : null

  const shipPrices = items
    .map(getCheapestShippingPrice)
    .filter((p) => p !== null && p !== undefined)
  const cheapestShip = shipPrices.length > 0 ? Math.min(...shipPrices) : null

  const rows = [
    {
      label: 'Skor Ranking CBF',
      isHighlighted: (v) => Number(v.ranking_score ?? 0) === bestScore,
      render: (v) => {
        const theme = getRankingScoreTheme(v.ranking_score)
        const isBest = Number(v.ranking_score ?? 0) === bestScore
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-base font-extrabold tabular-nums">
              {theme.percent.toFixed(1)}%
            </span>
            {isBest && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                <CheckCircle2 className="h-3 w-3" />
                Skor Tertinggi
              </span>
            )}
          </div>
        )
      },
    },
    {
      label: 'Jarak dari Lokasi Anda',
      isHighlighted: (v) =>
        closestDist !== null && v.location?.distance_km === closestDist,
      render: (v) => {
        const d = v.location?.distance_km
        if (d === null || d === undefined) return <span className="text-slate-400">-</span>
        const isBest = closestDist !== null && d === closestDist
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 font-bold tabular-nums">
              <MapPin className="h-3.5 w-3.5 text-sky-600" />
              {Number(d).toFixed(2).replace('.', ',')} km
            </span>
            {isBest && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                Terdekat
              </span>
            )}
          </div>
        )
      },
    },
    {
      label: 'Rating Google Maps',
      isHighlighted: (v) =>
        highestRating !== null && v.business?.rating === highestRating,
      render: (v) => {
        const r = v.business?.rating
        if (r === null || r === undefined) return <span className="text-slate-400">-</span>
        const isBest = highestRating !== null && r === highestRating
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 font-bold tabular-nums">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {Number(r).toFixed(1)} / 5.0
            </span>
            {isBest && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                Tertinggi
              </span>
            )}
          </div>
        )
      },
    },
    {
      label: 'Jumlah Ulasan',
      isHighlighted: (v) =>
        mostReviews !== null && v.business?.review_count === mostReviews,
      render: (v) => {
        const c = v.business?.review_count
        if (c === null || c === undefined) return <span className="text-slate-400">-</span>
        const isBest = mostReviews !== null && c === mostReviews
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold tabular-nums">{c} ulasan</span>
            {isBest && (
              <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                Terbanyak
              </span>
            )}
          </div>
        )
      },
    },
    {
      label: 'Ongkir Termurah',
      isHighlighted: (v) =>
        cheapestShip !== null && getCheapestShippingPrice(v) === cheapestShip,
      render: (v) => {
        const opt = v.shipping?.cheapest_options?.[0]
        if (!opt) return <span className="text-xs text-slate-400">Tidak tersedia</span>
        const isBest = cheapestShip !== null && Number(opt.total_price) === cheapestShip
        return (
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold tabular-nums">
                {formatRupiah(opt.total_price)}
              </span>
              {isBest && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                  Termurah
                </span>
              )}
            </div>
            <span className="block text-[11px] text-slate-500">
              {opt.courier} · {opt.service}
            </span>
          </div>
        )
      },
    },
    {
      label: 'Status & Harga Produk',
      isHighlighted: () => false,
      render: (v) => (
        <div className="space-y-0.5 text-xs">
          <span className="font-semibold capitalize text-slate-800">
            {(v.product?.match_status || 'not_found').replace(/_/g, ' ')}
          </span>
          <span className="block text-slate-600">
            {formatRupiah(v.product?.price) || 'Harga perlu dikonfirmasi'}
          </span>
        </div>
      ),
    },
    {
      label: 'Kontak',
      isHighlighted: () => false,
      render: (v) => (
        <div className="space-y-1 text-xs text-slate-700">
          <span className="flex items-center gap-1">
            <Phone className="h-3 w-3 text-slate-400" />
            {v.contact?.phone || 'Tidak tersedia'}
          </span>
          {v.contact?.website && (
            <a
              href={v.contact.website}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
            >
              <Globe className="h-3 w-3" />
              Kunjungi Website
            </a>
          )}
        </div>
      ),
    },
    {
      label: 'Ringkasan Ulasan',
      isHighlighted: () => false,
      render: (v) => (
        <p className="text-xs leading-relaxed text-slate-600">
          {v.business?.review_summary || '-'}
        </p>
      ),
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
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Scale className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="compare-modal-title"
                className="text-base font-bold text-slate-900 sm:text-lg"
              >
                Perbandingan Vendor Side-by-Side
              </h2>
              <p className="text-xs text-slate-500">
                Sorotan hijau menandakan nilai terbaik pada setiap kriteria.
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

        <div className="overflow-auto p-4 sm:p-6">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="w-44 py-3 pr-4 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Kriteria
                </th>
                {items.map((vendor) => (
                  <th
                    key={vendor.vendor_id}
                    className="min-w-52 px-4 py-3 align-top"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          Peringkat #{vendor.rank} &middot; {vendor.category}
                        </span>
                        <span className="mt-0.5 block text-sm font-bold text-slate-900">
                          {vendor.name}
                        </span>
                      </div>
                      {items.length > 2 && (
                        <button
                          type="button"
                          onClick={() => onRemoveItem(vendor.vendor_id)}
                          aria-label={`Keluarkan ${vendor.name}`}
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
                  {items.map((vendor) => {
                    const highlighted = row.isHighlighted(vendor)
                    return (
                      <td
                        key={`${row.label}-${vendor.vendor_id}`}
                        className={`px-4 py-3.5 align-top transition ${
                          highlighted
                            ? 'bg-emerald-50/70 text-emerald-950'
                            : 'text-slate-800'
                        }`}
                      >
                        {row.render(vendor)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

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
