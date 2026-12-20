import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  Database,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react'
import {
  createDbVendor,
  deleteDbVendor,
  fetchDbVendors,
  updateDbVendor,
} from '../services/api'
import VendorFormModal from './VendorFormModal'

const ORIGIN_BADGE = {
  internal_db: {
    label: 'Dataset Awal',
    className: 'border-[#D7D0C3] bg-[#EDE8DE] text-[#525A55]',
  },
  google_places: {
    label: 'Rekomendasi AI',
    className: 'border-[#C5CFE0] bg-[#E9EEF5] text-[#2E3E5C]',
  },
  manual: {
    label: 'Input Manual',
    className: 'border-[#BDD4C8] bg-[#E5F0EA] text-[#1B4B3B]',
  },
}

export default function VendorDatabasePage({ onCountChange, onNotify }) {
  const [vendors, setVendors] = useState([])
  const [total, setTotal] = useState(0)
  const [totalAll, setTotalAll] = useState(0)
  const [byCategory, setByCategory] = useState({ handuk: 0, sarung: 0, kardus: 0 })
  const [storage, setStorage] = useState('mongodb')

  const [categoryFilter, setCategoryFilter] = useState('semua')
  const [originFilter, setOriginFilter] = useState('semua')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingVendor, setEditingVendor] = useState(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput), 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const [reloadTick, setReloadTick] = useState(0)

  const triggerReload = useCallback(() => {
    setIsLoading(true)
    setReloadTick((prev) => prev + 1)
  }, [])

  useEffect(() => {
    let isMounted = true
    fetchDbVendors({
      category: categoryFilter,
      origin: originFilter,
      search: debouncedSearch,
      limit: 150,
    })
      .then((res) => {
        if (!isMounted) return
        setError(null)
        setVendors(res.vendors || [])
        setTotal(res.total ?? 0)
        setTotalAll(res.total_all ?? 0)
        setByCategory(res.by_category || { handuk: 0, sarung: 0, kardus: 0 })
        setStorage(res.storage || 'mongodb')
        if (onCountChange) onCountChange(res.total_all ?? 0)
      })
      .catch((err) => {
        if (!isMounted) return
        setError(err.message || 'Gagal memuat data vendor dari MongoDB.')
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [categoryFilter, originFilter, debouncedSearch, reloadTick, onCountChange])

  const handleOpenAdd = () => {
    setEditingVendor(null)
    setIsModalOpen(true)
  }

  const handleOpenEdit = (vendor) => {
    setEditingVendor(vendor)
    setIsModalOpen(true)
  }

  const handleSubmitVendor = async (payload, vendorId) => {
    if (vendorId) {
      const updated = await updateDbVendor(vendorId, payload)
      onNotify?.('success', `Data vendor "${updated.nama_toko}" berhasil diperbarui di MongoDB.`)
    } else {
      const created = await createDbVendor(payload)
      onNotify?.('success', `Vendor "${created.nama_toko}" berhasil ditambahkan ke MongoDB.`)
    }
    triggerReload()
  }

  const handleDeleteVendor = async (vendor) => {
    setDeletingId(vendor.id)
    try {
      await deleteDbVendor(vendor.id)
      setConfirmDeleteId(null)
      onNotify?.('success', `Vendor "${vendor.nama_toko}" berhasil dihapus dari MongoDB.`)
      triggerReload()
    } catch (err) {
      onNotify?.('error', err.message || 'Gagal menghapus vendor.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section aria-label="Database Vendor MongoDB" className="space-y-5">
      {/* Header & Ringkasan Statistik */}
      <div className="rounded-2xl border border-[#D8D1C4] bg-[#FAF7F2] p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-[#1D2421] sm:text-xl">
                Database Vendor MongoDB
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#BDD4C8] bg-[#E5F0EA] px-2.5 py-0.5 text-xs font-semibold text-[#1B4B3B]">
                <Database className="h-3.5 w-3.5" />
                {storage === 'mongodb' ? 'MongoDB Atlas Live' : 'Mode Simulasi'}
              </span>
            </div>
            <p className="mt-1 text-sm text-[#5E6762]">
              Kelola koleksi vendor existing secara langsung. Vendor baru yang ditambahkan
              otomatis terindeks untuk pencarian Vector Search &amp; ranking AI.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={triggerReload}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFC8B9] bg-[#F5F1E9] px-3.5 py-2 text-xs font-semibold text-[#3B443F] transition hover:bg-[#ECE6DA] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5645] px-4 py-2 text-xs font-semibold text-[#FAF7F0] shadow-sm transition hover:bg-[#174437] sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              Tambah Vendor
            </button>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#244339] bg-[#162C25] p-3.5 text-[#FAF7F0]">
            <span className="text-xs font-medium text-[#A4C0B6]">Total Vendor</span>
            <p className="mt-1 text-2xl font-extrabold text-[#FAF7F0] tabular-nums">
              {totalAll}
            </p>
          </div>
          {[
            { key: 'handuk', label: 'Kategori Handuk', color: 'text-[#1E5645]' },
            { key: 'sarung', label: 'Kategori Sarung', color: 'text-[#2A5A6B]' },
            { key: 'kardus', label: 'Kategori Kardus', color: 'text-[#8C6120]' },
          ].map((stat) => (
            <div
              key={stat.key}
              className="rounded-xl border border-[#DFD8CA] bg-[#F1ECE2] p-3.5"
            >
              <span className="text-xs font-medium text-[#606863]">{stat.label}</span>
              <p className={`mt-1 text-2xl font-extrabold tabular-nums ${stat.color}`}>
                {byCategory[stat.key] ?? 0}
              </p>
            </div>
          ))}
        </div>

        {/* Search & Filter Controls */}
        <div className="mt-5 flex flex-col gap-3 border-t border-[#E3DDD0] pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A827C]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama toko, kota, alamat, atau ID..."
              className="w-full rounded-xl border border-[#CFC8B9] bg-[#FDFBF7] py-2 pl-9 pr-3.5 text-sm text-[#1D2421] placeholder:text-[#8E9590] focus:border-[#1E5645] focus:outline-none focus:ring-2 focus:ring-[#1E5645]/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filter Kategori */}
            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: 'semua', label: 'Semua' },
                { id: 'handuk', label: 'Handuk' },
                { id: 'sarung', label: 'Sarung' },
                { id: 'kardus', label: 'Kardus' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    categoryFilter === cat.id
                      ? 'bg-[#1E5645] text-[#FAF7F0]'
                      : 'border border-[#CFC8B9] bg-[#F5F1E9] text-[#4C5550] hover:border-[#1E5645]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Filter Sumber */}
            <select
              aria-label="Filter Sumber Vendor"
              value={originFilter}
              onChange={(e) => setOriginFilter(e.target.value)}
              className="rounded-xl border border-[#CFC8B9] bg-[#FDFBF7] px-3 py-1.5 text-xs font-semibold text-[#3B443F] focus:border-[#1E5645] focus:outline-none"
            >
              <option value="semua">Semua Sumber</option>
              <option value="internal_db">Dataset Awal</option>
              <option value="google_places">Rekomendasi AI</option>
              <option value="manual">Input Manual</option>
            </select>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="font-bold text-rose-950">Gagal Memuat Database Vendor</p>
            <p className="mt-0.5 text-xs">{error}</p>
          </div>
        </div>
      )}

      {/* Table / List */}
      <div className="overflow-hidden rounded-2xl border border-[#D8D1C4] bg-[#FAF7F2] shadow-sm">
        <div className="flex items-center justify-between border-b border-[#E3DDD0] bg-[#EFEAE0] px-5 py-3 text-xs font-semibold text-[#5E6762]">
          <span>
            Menampilkan <strong className="text-[#1D2421]">{vendors.length}</strong> dari{' '}
            <strong className="text-[#1D2421]">{total}</strong> vendor cocok
          </span>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
            <p className="mt-2.5 text-sm font-medium text-slate-600">
              Memuat data vendor dari MongoDB...
            </p>
          </div>
        ) : vendors.length === 0 ? (
          <div className="py-14 text-center">
            <p className="text-sm font-semibold text-slate-700">
              Tidak ada vendor yang cocok dengan filter Anda.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Coba ubah kata kunci pencarian atau tambahkan vendor baru.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DFD8CA] bg-[#F3EFE6] text-[11px] font-bold uppercase tracking-wider text-[#606863]">
                  <th className="px-5 py-3">Vendor</th>
                  <th className="px-4 py-3">Kategori &amp; Sumber</th>
                  <th className="px-4 py-3">Lokasi</th>
                  <th className="px-4 py-3">Rating</th>
                  <th className="px-4 py-3">Kontak</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D3]">
                {vendors.map((vendor) => {
                  const origin =
                    ORIGIN_BADGE[vendor.origin_source] || ORIGIN_BADGE.internal_db
                  const loc = vendor.location || {}
                  const isConfirming = confirmDeleteId === vendor.id
                  const isDeleting = deletingId === vendor.id

                  return (
                    <tr key={vendor.id} className="transition hover:bg-[#F3EFE6]">
                      <td className="max-w-xs px-5 py-3.5 align-top">
                        <p className="font-bold text-slate-900">{vendor.nama_toko}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {vendor.tipe_toko || 'Pemasok'} &middot;{' '}
                          <span className="font-mono text-[11px] text-slate-400">
                            {vendor.id}
                          </span>
                        </p>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-col items-start gap-1.5">
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-emerald-800">
                            {vendor.keyword}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${origin.className}`}
                          >
                            {vendor.origin_source === 'google_places' && (
                              <Sparkles className="h-3 w-3" />
                            )}
                            {origin.label}
                          </span>
                        </div>
                      </td>

                      <td className="max-w-xs px-4 py-3.5 align-top text-xs text-slate-600">
                        <p className="line-clamp-2 leading-relaxed">
                          {loc.address || loc.city || '-'}
                        </p>
                        {loc.latitude && loc.longitude && (
                          <span className="mt-0.5 block font-mono text-[10px] text-slate-400">
                            {Number(loc.latitude).toFixed(4)},{' '}
                            {Number(loc.longitude).toFixed(4)}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs">
                        {vendor.review !== null && vendor.review !== undefined ? (
                          <div className="inline-flex items-center gap-1 font-bold text-slate-900">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            <span>{Number(vendor.review).toFixed(1)}</span>
                            <span className="font-normal text-slate-400">
                              ({vendor.review_count ?? 0})
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs text-slate-600">
                        <div className="space-y-1">
                          {vendor.telephone && (
                            <span className="flex items-center gap-1">
                              <Phone className="h-3 w-3 text-slate-400" />
                              {vendor.telephone}
                            </span>
                          )}
                          <div className="flex flex-wrap items-center gap-2">
                            {vendor.website && (
                              <a
                                href={vendor.website}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-0.5 font-medium text-emerald-700 hover:underline"
                              >
                                <Globe className="h-3 w-3" />
                                Web
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                            {vendor.link_gmaps && (
                              <a
                                href={vendor.link_gmaps}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-0.5 font-medium text-sky-700 hover:underline"
                              >
                                <MapPin className="h-3 w-3" />
                                Maps
                              </a>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-right align-top">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleDeleteVendor(vendor)}
                              className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              {isDeleting ? 'Menghapus...' : 'Ya, Hapus'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(vendor)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-800"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(vendor.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:border-rose-200 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Hapus
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Vendor */}
      <VendorFormModal
        key={`${isModalOpen}-${editingVendor?.id || 'new'}`}
        isOpen={isModalOpen}
        editingVendor={editingVendor}
        onClose={() => setIsModalOpen(false)}
        onSubmitVendor={handleSubmitVendor}
      />
    </section>
  )
}
