import {
  AlertCircle,
  Award,
  Check,
  CheckCircle2,
  Database,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquareQuote,
  Package,
  Phone,
  Plus,
  Scale,
  Sparkles,
  Star,
  Tag,
  Trophy,
  Truck,
} from 'lucide-react'
import { buildWhatsAppLink, formatRupiah } from '../utils/formatters'

const PRODUCT_MATCH_BADGE = {
  matched: {
    label: 'Produk Cocok',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  partially_matched: {
    label: 'Cocok Sebagian',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  not_matched: {
    label: 'Tidak Cocok',
    className: 'border-rose-200 bg-rose-50 text-rose-700',
  },
  not_found: {
    label: 'Belum Ditemukan Online',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  },
}

const SHIPPING_STATUS_BADGE = {
  available: {
    label: 'Tersedia',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  not_requested: {
    label: 'Tidak Diminta',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  },
  skipped: {
    label: 'Dilewati',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  },
  unavailable: {
    label: 'Tidak Tersedia',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  failed: {
    label: 'Gagal Cek Ongkir',
    className: 'border-rose-200 bg-rose-50 text-rose-700',
  },
}

function getRankPresentation(rank) {
  if (rank === 1) {
    return {
      title: 'Rank 1',
      subtitle: 'Rekomendasi Utama',
      pill: 'bg-emerald-600 text-white',
      box: 'border-emerald-200 bg-emerald-50/80 text-emerald-900',
      iconColor: 'text-emerald-600',
      Icon: Trophy,
    }
  }
  if (rank === 2) {
    return {
      title: 'Rank 2',
      subtitle: 'Alternatif Terbaik',
      pill: 'bg-teal-700 text-white',
      box: 'border-teal-200 bg-teal-50/70 text-teal-900',
      iconColor: 'text-teal-600',
      Icon: Award,
    }
  }
  return {
    title: `Rank ${rank}`,
    subtitle: 'Opsi Tambahan',
    pill: 'bg-slate-800 text-white',
    box: 'border-slate-200 bg-slate-50 text-slate-800',
    iconColor: 'text-slate-600',
    Icon: Award,
  }
}

export default function VendorCard({
  vendor,
  keyword,
  isDiscovery = false,
  isSavedToDb = false,
  isSavingToDb = false,
  onSaveToDatabase,
  isSelectedForCompare,
  compareLimitReached,
  onToggleCompare,
}) {
  const rankMeta = getRankPresentation(vendor.rank)
  const RankIcon = rankMeta.Icon
  const compareDisabled = !isSelectedForCompare && compareLimitReached

  const location = vendor.location || {}
  const contact = vendor.contact || {}
  const business = vendor.business || {}
  const product = vendor.product || {}
  const shipping = vendor.shipping || { status: 'unavailable', cheapest_options: [] }

  const productBadge =
    PRODUCT_MATCH_BADGE[product.match_status] || PRODUCT_MATCH_BADGE.not_found
  const shippingBadge =
    SHIPPING_STATUS_BADGE[shipping.status] || SHIPPING_STATUS_BADGE.unavailable

  const waLink = buildWhatsAppLink(contact.phone, vendor.name, keyword)
  const mapsSearchUrl =
    vendor.vendor_record?.link_gmaps ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${vendor.name || ''} ${location.address || ''}`.trim()
    )}`

  const hasAnyProductDetail = Boolean(
    product.product_name ||
      (product.price !== null && product.price !== undefined) ||
      (product.weight !== null && product.weight !== undefined) ||
      product.stock
  )

  return (
    <article
      className={`rounded-2xl border bg-white p-5 transition-all duration-200 sm:p-6 ${
        isSelectedForCompare
          ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-md'
          : isDiscovery
            ? 'border-indigo-200/90 shadow-sm hover:border-indigo-300 hover:shadow-md'
            : vendor.rank === 1
              ? 'border-emerald-200 shadow-sm hover:border-emerald-300 hover:shadow-md'
              : 'border-slate-200 shadow-sm hover:border-slate-300 hover:shadow-md'
      }`}
    >
      {/* Header Row: Rank, Name, Badges & Clean Rank Card (Tanpa Skor CBF Mentah) */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex h-6 items-center justify-center rounded-md px-2.5 text-xs font-extrabold ${rankMeta.pill}`}
            >
              {rankMeta.title}
            </span>

            {isDiscovery ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                <Sparkles className="h-3 w-3" />
                Rekomendasi AI &middot; Kandidat Baru
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                <Database className="h-3 w-3" />
                Vendor Existing
              </span>
            )}

            {vendor.category && (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
                <Tag className="h-3 w-3 text-slate-400" />
                {vendor.category}
              </span>
            )}

            {location.distance_km !== null && location.distance_km !== undefined && (
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                <MapPin className="h-3 w-3 text-sky-600" />
                {Number(location.distance_km).toFixed(2).replace('.', ',')} km
              </span>
            )}

            {business.rating !== null && business.rating !== undefined && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                {Number(business.rating).toFixed(1)}
                {business.review_count !== null &&
                  business.review_count !== undefined && (
                    <span className="font-normal text-amber-700">
                      ({business.review_count} ulasan)
                    </span>
                  )}
              </span>
            )}
          </div>

          <h3 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
            {vendor.name || 'Vendor Tanpa Nama'}
          </h3>

          {location.address && (
            <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <span>{location.address}</span>
            </p>
          )}
        </div>

        {/* Clean Rank Badge Box (pengganti skor CBF mentah) */}
        <div
          className={`flex w-full shrink-0 items-center gap-3 rounded-xl border px-4 py-3 sm:w-48 ${rankMeta.box}`}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs">
            <RankIcon className={`h-5 w-5 ${rankMeta.iconColor}`} />
          </div>
          <div className="min-w-0">
            <span className="block text-base font-extrabold leading-tight">
              {rankMeta.title}
            </span>
            <span className="mt-0.5 block text-[11px] font-semibold opacity-80">
              {rankMeta.subtitle}
            </span>
          </div>
        </div>
      </div>

      {/* Alasan Rekomendasi AI */}
      {vendor.reason && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-3 text-xs leading-relaxed text-slate-800 sm:text-sm">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <div>
            <span className="font-bold text-emerald-900">Alasan Rekomendasi: </span>
            {vendor.reason}
          </div>
        </div>
      )}

      {/* Grid 2 Kolom: Ulasan Bisnis + Info Produk & Ongkir */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          {/* Ringkasan Ulasan Google Maps */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
              <MessageSquareQuote className="h-3.5 w-3.5 text-teal-600" />
              Ringkasan Ulasan Pelanggan (AI)
            </div>
            {business.review_summary ? (
              <p className="text-xs leading-relaxed text-slate-700 sm:text-sm">
                {business.review_summary}
              </p>
            ) : (
              <p className="text-xs italic text-slate-400">
                Ringkasan ulasan belum tersedia untuk vendor ini.
              </p>
            )}
          </div>

          {/* Info Produk */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                <Package className="h-3.5 w-3.5 text-emerald-600" />
                Informasi Produk
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${productBadge.className}`}
              >
                {productBadge.label}
              </span>
            </div>

            {hasAnyProductDetail ? (
              <dl className="grid grid-cols-2 gap-2 text-xs">
                {product.product_name && (
                  <div className="col-span-2">
                    <dt className="text-slate-400">Nama Produk</dt>
                    <dd className="font-semibold text-slate-800">
                      {product.product_name}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-slate-400">Estimasi Harga</dt>
                  <dd className="font-bold text-slate-900">
                    {formatRupiah(product.price) || (
                      <span className="font-normal italic text-amber-700">
                        Perlu konfirmasi
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Berat / Stok</dt>
                  <dd className="font-medium text-slate-700">
                    {product.weight ? `${product.weight} g` : 'Berat: konfirmasi'}
                    {' · '}
                    {product.stock || 'Stok: konfirmasi'}
                  </dd>
                </div>
              </dl>
            ) : (
              <div className="flex items-start gap-2 rounded-lg bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>
                  Harga, berat, dan stok belum ditemukan di situs vendor. Silakan
                  konfirmasi langsung melalui WhatsApp atau telepon di bawah.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Estimasi Ongkir Termurah */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-3.5">
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                <Truck className="h-3.5 w-3.5 text-emerald-600" />
                Opsi Pengiriman Termurah
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${shippingBadge.className}`}
              >
                {shippingBadge.label}
              </span>
            </div>

            {shipping.cheapest_options && shipping.cheapest_options.length > 0 ? (
              <ul className="space-y-2">
                {shipping.cheapest_options.map((opt, idx) => (
                  <li
                    key={`${opt.courier}-${opt.service}-${idx}`}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-xs ${
                      idx === 0
                        ? 'border-emerald-200 bg-emerald-50/60'
                        : 'border-slate-100 bg-slate-50/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900">
                          {opt.courier || 'Kurir'}
                        </span>
                        {idx === 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            Termurah
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] text-slate-500">
                        {opt.service || 'Reguler'}
                        {opt.etd ? ` · Estimasi ${opt.etd} hari` : ' · ETD konfirmasi'}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-extrabold text-slate-900 tabular-nums">
                      {formatRupiah(opt.total_price)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
                {shipping.status === 'not_requested'
                  ? 'Perhitungan ongkir dimatikan pada form pencarian.'
                  : 'Estimasi ongkir belum tersedia untuk rute/wilayah ini.'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer Actions: Bandingkan, Tambah ke Database (khusus Rekomendasi AI), & Kontak Cepat */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleCompare(vendor)}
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
            {isSelectedForCompare ? 'Dipilih' : 'Bandingkan'}
          </button>

          {/* Tombol Tambah ke Database MongoDB — muncul di setiap hasil Rekomendasi AI */}
          {isDiscovery && onSaveToDatabase && (
            isSavedToDb ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 sm:text-sm">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Tersimpan di Database
              </span>
            ) : (
              <button
                type="button"
                disabled={isSavingToDb}
                onClick={() => onSaveToDatabase(vendor)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:opacity-60 sm:text-sm"
              >
                {isSavingToDb ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Tambah ke Database
                  </>
                )}
              </button>
            )
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {waLink && (
            <a
              href={waLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
          )}

          {contact.phone && (
            <a
              href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              <Phone className="h-3.5 w-3.5 text-slate-500" />
              {contact.phone}
            </a>
          )}

          {contact.website && (
            <a
              href={contact.website}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-800"
            >
              <Globe className="h-3.5 w-3.5 text-slate-500" />
              Website
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          <a
            href={mapsSearchUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <MapPin className="h-3.5 w-3.5 text-emerald-400" />
            Maps
          </a>
        </div>
      </div>
    </article>
  )
}
