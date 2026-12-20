import {
  Award,
  Check,
  CheckCircle2,
  ChevronRight,
  Database,
  Loader2,
  MapPin,
  MessageSquareQuote,
  Plus,
  Scale,
  Sparkles,
  Star,
  Trophy,
  Truck,
} from 'lucide-react'
import { formatRupiah } from '../utils/formatters'

const RANK_THEME = {
  1: {
    label: 'Rekomendasi Utama',
    medal: 'from-[#E5C17B] to-[#BC8832] text-[#3A2506]',
    ring: 'hover:border-[#C7A05B]',
    Icon: Trophy,
  },
  2: {
    label: 'Alternatif Terbaik',
    medal: 'from-[#DCDAD4] to-[#ACA9A1] text-[#282B29]',
    ring: 'hover:border-[#ACA9A1]',
    Icon: Award,
  },
  3: {
    label: 'Opsi Tambahan',
    medal: 'from-[#DEB99D] to-[#B67E57] text-[#3A2010]',
    ring: 'hover:border-[#C79A79]',
    Icon: Award,
  },
}

const PRODUCT_DOT = {
  matched: { label: 'Produk cocok', dot: 'bg-[#2A725B]' },
  partially_matched: { label: 'Cocok sebagian', dot: 'bg-[#C4923B]' },
  not_matched: { label: 'Tidak cocok', dot: 'bg-[#A63D40]' },
  not_found: { label: 'Produk perlu konfirmasi', dot: 'bg-[#B4ACA0]' },
}

export default function VendorTile({
  vendor,
  index = 0,
  isDiscovery = false,
  isSelectedForCompare = false,
  compareLimitReached = false,
  onToggleCompare,
  onOpenDetail,
  isSavedToDb = false,
  isSavingToDb = false,
  onSaveToDatabase,
}) {
  const theme = RANK_THEME[vendor.rank] || RANK_THEME[3]
  const RankIcon = theme.Icon
  const business = vendor.business || {}
  const location = vendor.location || {}
  const product = vendor.product || {}
  const cheapest = vendor.shipping?.cheapest_options?.[0]
  const productDot = PRODUCT_DOT[product.match_status] || PRODUCT_DOT.not_found
  const compareDisabled = !isSelectedForCompare && compareLimitReached
  const rating = Number(business.rating)
  const hasRating = Number.isFinite(rating) && rating > 0

  const stop = (fn) => (event) => {
    event.stopPropagation()
    fn?.()
  }

  return (
    <article
      onClick={() => onOpenDetail?.(vendor)}
      style={{ animationDelay: `${index * 90}ms` }}
      className={`group relative flex animate-fade-up cursor-pointer flex-col overflow-hidden rounded-2xl border bg-[#FAF7F2] shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-[#162C25]/8 ${
        isSelectedForCompare
          ? 'border-[#1E5645] ring-2 ring-[#1E5645]/25'
          : `border-[#DAD3C6] ${theme.ring}`
      }`}
    >
      {/* Band atas hangat */}
      <div
        className={`flex items-center justify-between gap-2 border-b px-4 py-3 ${
          isDiscovery
            ? 'border-[#D5DBE6] bg-gradient-to-r from-[#E9EEF5] to-[#EFF1F6]'
            : 'border-[#D3E0D9] bg-gradient-to-r from-[#E6EFEA] to-[#EEF3EE]'
        }`}
      >
        <div className="flex items-center gap-2">
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br shadow-sm ${theme.medal}`}
          >
            <RankIcon className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-extrabold text-[#1D2421]">Rank {vendor.rank}</p>
            <p className="text-[10px] font-semibold text-[#5E6762]">{theme.label}</p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
            isDiscovery
              ? 'bg-[#2E3E5C] text-[#F2F5FA]'
              : 'bg-[#1E5645] text-[#F3F8F5]'
          }`}
        >
          {isDiscovery ? (
            <Sparkles className="h-2.5 w-2.5" />
          ) : (
            <Database className="h-2.5 w-2.5" />
          )}
          {isDiscovery ? 'Kandidat Baru' : 'Existing'}
        </span>
      </div>

      {/* Isi */}
      <div className="flex flex-1 flex-col px-4 pb-4 pt-3.5">
        <h3
          className="line-clamp-2 min-h-[2.5rem] text-[15px] font-bold leading-tight text-[#1D2421] transition group-hover:text-[#1E5645]"
          title={vendor.name}
        >
          {vendor.name || 'Vendor Tanpa Nama'}
        </h3>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          {location.distance_km !== null && location.distance_km !== undefined && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#CBD8DF] bg-[#E9F0F3] px-2 py-0.5 font-semibold text-[#2A4A5B]">
              <MapPin className="h-3 w-3" />
              {Number(location.distance_km).toFixed(1).replace('.', ',')} km
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E5D3AD] bg-[#F7EEDB] px-2 py-0.5 font-semibold text-[#775017]">
            <Star
              className={`h-3 w-3 ${
                hasRating ? 'fill-[#C99335] text-[#B88227]' : 'text-[#D3BC8E]'
              }`}
            />
            {hasRating ? rating.toFixed(1) : '–'}
            <span className="font-normal text-[#8E6930]">
              ({business.review_count ?? 0})
            </span>
          </span>
          {vendor.category && (
            <span className="rounded-full bg-[#ECE6DA] px-2 py-0.5 font-semibold capitalize text-[#525B56]">
              {vendor.category}
            </span>
          )}
        </div>

        <div className="mt-3 flex-1 rounded-xl border border-[#E4DDD0] bg-[#F1ECE2] p-2.5">
          <p className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#6E7670]">
            <MessageSquareQuote className="h-3 w-3 text-[#2E5D4E]" />
            Kata Pelanggan
          </p>
          {business.review_summary ? (
            <p className="line-clamp-3 text-xs leading-relaxed text-[#353E39]">
              {business.review_summary}
            </p>
          ) : (
            <p className="text-xs italic text-[#7B827C]">Belum ada ulasan untuk dirangkum.</p>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-lg border border-[#E3DDD0] bg-[#F5F1E9] px-2.5 py-2">
            <p className="flex items-center gap-1 text-[#6C746F]">
              <Truck className="h-3 w-3" /> Ongkir mulai
            </p>
            <p className="mt-0.5 truncate font-bold text-[#1D2421] tabular-nums">
              {cheapest ? formatRupiah(cheapest.total_price) : '—'}
            </p>
          </div>
          <div className="rounded-lg border border-[#E3DDD0] bg-[#F5F1E9] px-2.5 py-2">
            <p className="text-[#6C746F]">Info produk</p>
            <p className="mt-0.5 flex items-center gap-1.5 truncate font-semibold text-[#3B443F]">
              <span className={`h-2 w-2 shrink-0 rounded-full ${productDot.dot}`} />
              <span className="truncate">{productDot.label}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Aksi */}
      <div className="flex items-center gap-1.5 border-t border-[#E4DDD0] bg-[#F3EFE6] px-3 py-2.5">
        <button
          type="button"
          onClick={stop(() => onToggleCompare?.(vendor))}
          disabled={compareDisabled}
          aria-pressed={isSelectedForCompare}
          title={compareDisabled ? 'Maksimal 3 vendor' : 'Bandingkan'}
          className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition ${
            isSelectedForCompare
              ? 'border-[#1E5645] bg-[#1E5645] text-[#FAF7F0]'
              : compareDisabled
                ? 'cursor-not-allowed border-[#DCD5C8] text-[#ABA497]'
                : 'border-[#CFC8B9] bg-[#FAF7F2] text-[#454E49] hover:border-[#1E5645] hover:text-[#1E5645]'
          }`}
        >
          {isSelectedForCompare ? (
            <Check className="h-3.5 w-3.5 stroke-[3]" />
          ) : (
            <Scale className="h-3.5 w-3.5" />
          )}
          {isSelectedForCompare ? 'Dipilih' : 'Banding'}
        </button>

        {isDiscovery && onSaveToDatabase && (
          isSavedToDb ? (
            <span className="inline-flex h-8 animate-pop items-center gap-1 rounded-lg border border-[#BDD4C8] bg-[#E5F0EA] px-2.5 text-[11px] font-bold text-[#1C4D3D]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Tersimpan
            </span>
          ) : (
            <button
              type="button"
              disabled={isSavingToDb}
              onClick={stop(() => onSaveToDatabase(vendor))}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#2E3E5C] px-2.5 text-[11px] font-semibold text-[#F4F6FA] transition hover:bg-[#233048] disabled:opacity-60"
            >
              {isSavingToDb ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Simpan DB
            </button>
          )
        )}

        <span className="ml-auto inline-flex items-center gap-0.5 text-[11px] font-bold text-[#1E5645] transition group-hover:gap-1.5">
          Detail
          <ChevronRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </article>
  )
}
