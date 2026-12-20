import { useEffect, useState } from 'react'
import { AlertCircle, Building2, Loader2, MapPin, Save, X } from 'lucide-react'
import { CITY_PRESETS } from '../utils/formatters'

function buildInitialState(vendor) {
  if (!vendor) {
    return {
      nama_toko: '',
      keyword: 'handuk',
      tipe_toko: '',
      address: '',
      city: 'Surabaya',
      latitude: '-7.2575',
      longitude: '112.7521',
      telephone: '',
      website: '',
      jam_buka: '',
      link_gmaps: '',
      review: '4.5',
      review_count: '0',
    }
  }
  const loc = vendor.location || {}
  return {
    nama_toko: vendor.nama_toko || '',
    keyword: vendor.keyword || 'handuk',
    tipe_toko: vendor.tipe_toko || '',
    address: loc.address || '',
    city: loc.city || '',
    latitude: loc.latitude !== undefined && loc.latitude !== null ? String(loc.latitude) : '-7.2575',
    longitude: loc.longitude !== undefined && loc.longitude !== null ? String(loc.longitude) : '112.7521',
    telephone: vendor.telephone || '',
    website: vendor.website || '',
    jam_buka: vendor.jam_buka || '',
    link_gmaps: vendor.link_gmaps || '',
    review: vendor.review !== undefined && vendor.review !== null ? String(vendor.review) : '',
    review_count:
      vendor.review_count !== undefined && vendor.review_count !== null
        ? String(vendor.review_count)
        : '0',
  }
}

export default function VendorFormModal({
  isOpen,
  editingVendor,
  onClose,
  onSubmitVendor,
}) {
  const [form, setForm] = useState(() => buildInitialState(editingVendor))
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!isOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isSubmitting, onClose])

  if (!isOpen) return null

  const isEdit = Boolean(editingVendor)

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError(null)

    const lat = Number.parseFloat(form.latitude)
    const lon = Number.parseFloat(form.longitude)
    const rating = form.review !== '' ? Number.parseFloat(form.review) : null
    const revCount = form.review_count !== '' ? Number.parseInt(form.review_count, 10) : 0

    if (!form.nama_toko.trim()) {
      setError('Nama toko wajib diisi.')
      return
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
      setError('Koordinat latitude/longitude tidak valid.')
      return
    }
    if (rating !== null && (!Number.isFinite(rating) || rating < 0 || rating > 5)) {
      setError('Rating harus berada di antara 0.0 sampai 5.0.')
      return
    }

    const payload = {
      nama_toko: form.nama_toko.trim(),
      keyword: form.keyword,
      tipe_toko: form.tipe_toko.trim() || null,
      telephone: form.telephone.trim() || null,
      website: form.website.trim() || null,
      jam_buka: form.jam_buka.trim() || null,
      link_gmaps: form.link_gmaps.trim() || null,
      review: rating,
      review_count: Number.isFinite(revCount) && revCount >= 0 ? revCount : 0,
      location: {
        latitude: lat,
        longitude: lon,
        address: form.address.trim() || null,
        city: form.city.trim() || null,
      },
    }

    if (!isEdit) {
      payload.source = 'manual'
      payload.origin_source = 'manual'
    }

    setIsSubmitting(true)
    try {
      await onSubmitVendor(payload, editingVendor?.id || null)
      onClose()
    } catch (err) {
      setError(err.message || 'Gagal menyimpan data vendor ke MongoDB.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vendor-crud-modal-title"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="vendor-crud-modal-title"
                className="text-base font-bold text-slate-900 sm:text-lg"
              >
                {isEdit ? 'Edit Data Vendor MongoDB' : 'Tambah Vendor Baru ke MongoDB'}
              </h2>
              <p className="text-xs text-slate-500">
                Data akan tersimpan langsung ke koleksi{' '}
                <code className="font-mono">vendors</code> dan terindeks untuk pencarian AI.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Tutup modal vendor"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="db_nama_toko"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Nama Toko / Vendor <span className="text-rose-500">*</span>
                </label>
                <input
                  id="db_nama_toko"
                  type="text"
                  required
                  value={form.nama_toko}
                  onChange={(e) => updateField('nama_toko', e.target.value)}
                  placeholder="Contoh: CV Sentra Handuk Nusantara"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="db_keyword"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Kategori Produk <span className="text-rose-500">*</span>
                </label>
                <select
                  id="db_keyword"
                  value={form.keyword}
                  onChange={(e) => updateField('keyword', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="handuk">Handuk</option>
                  <option value="sarung">Sarung</option>
                  <option value="kardus">Kardus</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="db_tipe_toko"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Tipe Toko / Spesialisasi
                </label>
                <input
                  id="db_tipe_toko"
                  type="text"
                  value={form.tipe_toko}
                  onChange={(e) => updateField('tipe_toko', e.target.value)}
                  placeholder="Contoh: Grosir Handuk & Souvenir"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="db_address"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Alamat Lengkap
                </label>
                <textarea
                  id="db_address"
                  rows={2}
                  value={form.address}
                  onChange={(e) => updateField('address', e.target.value)}
                  placeholder="Jl. Slompretan No.11, Kota Surabaya, Jawa Timur"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                    Lokasi &amp; Koordinat (Preset Kota Cepat)
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {CITY_PRESETS.slice(0, 5).map((city) => (
                      <button
                        key={city.label}
                        type="button"
                        onClick={() => {
                          updateField('city', city.label)
                          updateField('latitude', String(city.lat))
                          updateField('longitude', String(city.lon))
                        }}
                        className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-emerald-300 hover:text-emerald-800"
                      >
                        {city.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label htmlFor="db_city" className="block text-[11px] text-slate-500">
                      Kota
                    </label>
                    <input
                      id="db_city"
                      type="text"
                      value={form.city}
                      onChange={(e) => updateField('city', e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="db_lat" className="block text-[11px] text-slate-500">
                      Latitude *
                    </label>
                    <input
                      id="db_lat"
                      type="number"
                      step="any"
                      required
                      value={form.latitude}
                      onChange={(e) => updateField('latitude', e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="db_lon" className="block text-[11px] text-slate-500">
                      Longitude *
                    </label>
                    <input
                      id="db_lon"
                      type="number"
                      step="any"
                      required
                      value={form.longitude}
                      onChange={(e) => updateField('longitude', e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="db_phone"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Nomor Telepon / WA
                </label>
                <input
                  id="db_phone"
                  type="text"
                  value={form.telephone}
                  onChange={(e) => updateField('telephone', e.target.value)}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="db_website"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Website
                </label>
                <input
                  id="db_website"
                  type="text"
                  value={form.website}
                  onChange={(e) => updateField('website', e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="db_rating"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Rating Google Maps (0 &ndash; 5)
                </label>
                <input
                  id="db_rating"
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  value={form.review}
                  onChange={(e) => updateField('review', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="db_review_count"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Jumlah Ulasan
                </label>
                <input
                  id="db_review_count"
                  type="number"
                  min="0"
                  value={form.review_count}
                  onChange={(e) => updateField('review_count', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="db_jam_buka"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Jam Buka
                </label>
                <input
                  id="db_jam_buka"
                  type="text"
                  value={form.jam_buka}
                  onChange={(e) => updateField('jam_buka', e.target.value)}
                  placeholder="08:00 - 17:00"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="db_gmaps"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Link Google Maps
                </label>
                <input
                  id="db_gmaps"
                  type="text"
                  value={form.link_gmaps}
                  onChange={(e) => updateField('link_gmaps', e.target.value)}
                  placeholder="https://maps.google.com/..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:px-6">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyimpan ke MongoDB...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  {isEdit ? 'Simpan Perubahan' : 'Tambah ke Database'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
