import { useEffect, useState } from 'react'
import { AlertCircle, Building2, Loader2, Plus, X } from 'lucide-react'
import { createVendor } from '../services/api'

const INITIAL_VENDOR_FORM = {
  nama: '',
  kategori_produk: 'Handuk',
  status: 'baru',
  deskripsi_singkat: '',
  harga_rata2: '',
  min_order: '100',
  rating: '4.5',
  lead_time_hari: '7',
  lokasi: '',
  keunggulan_text: '',
}

export default function AddVendorModal({ isOpen, onClose, onVendorCreated }) {
  const [form, setForm] = useState(INITIAL_VENDOR_FORM)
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

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleClose = () => {
    if (isSubmitting) return
    setError(null)
    onClose()
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError(null)

    const harga = Number.parseInt(form.harga_rata2, 10)
    const minOrder = Number.parseInt(form.min_order, 10)
    const leadTime = Number.parseInt(form.lead_time_hari, 10)
    const rating = Number.parseFloat(form.rating)

    if (!form.nama.trim() || !form.deskripsi_singkat.trim() || !form.lokasi.trim()) {
      setError('Mohon lengkapi nama vendor, deskripsi singkat, dan lokasi.')
      return
    }
    if (!Number.isFinite(harga) || harga <= 0) {
      setError('Harga rata-rata per pcs harus berupa angka positif.')
      return
    }
    if (!Number.isFinite(minOrder) || minOrder < 1) {
      setError('Min. order (MOQ) minimal 1 pcs.')
      return
    }
    if (!Number.isFinite(leadTime) || leadTime < 1) {
      setError('Lead time minimal 1 hari.')
      return
    }
    if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
      setError('Rating harus berada di antara 0.0 hingga 5.0.')
      return
    }

    const keunggulanList = form.keunggulan_text
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean)

    const payload = {
      nama: form.nama.trim(),
      kategori_produk: form.kategori_produk,
      deskripsi_singkat: form.deskripsi_singkat.trim(),
      harga_rata2: harga,
      min_order: minOrder,
      rating,
      lead_time_hari: leadTime,
      jumlah_transaksi: form.status === 'existing' ? 1 : 0,
      lokasi: form.lokasi.trim(),
      status: form.status,
      keunggulan:
        keunggulanList.length > 0
          ? keunggulanList
          : [`Pemasok ${form.kategori_produk} asal ${form.lokasi.trim()}`],
    }

    setIsSubmitting(true)
    try {
      const created = await createVendor(payload)
      setForm(INITIAL_VENDOR_FORM)
      onVendorCreated(created)
      onClose()
    } catch (err) {
      setError(err.message || 'Gagal menyimpan vendor baru ke database.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-vendor-modal-title"
      onClick={handleClose}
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
                id="add-vendor-modal-title"
                className="text-base font-bold text-slate-900 sm:text-lg"
              >
                Tambah Vendor Baru ke Katalog
              </h2>
              <p className="text-xs text-slate-500">
                Vendor akan langsung tersimpan permanen di database dan ikut dalam ranking.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Tutup modal tambah vendor"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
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
                  htmlFor="vendor_nama"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Nama Vendor <span className="text-rose-500">*</span>
                </label>
                <input
                  id="vendor_nama"
                  type="text"
                  required
                  value={form.nama}
                  onChange={(e) => updateField('nama', e.target.value)}
                  placeholder="Contoh: CV Tenun Harmoni Bandung"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="vendor_kategori"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Kategori Produk <span className="text-rose-500">*</span>
                </label>
                <select
                  id="vendor_kategori"
                  value={form.kategori_produk}
                  onChange={(e) => updateField('kategori_produk', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="Handuk">Handuk</option>
                  <option value="Sajadah">Sajadah</option>
                  <option value="Hampers">Hampers</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="vendor_status"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Status Kemitraan <span className="text-rose-500">*</span>
                </label>
                <select
                  id="vendor_status"
                  value={form.status}
                  onChange={(e) => updateField('status', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="baru">Kandidat Baru</option>
                  <option value="existing">Vendor Existing</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="vendor_deskripsi"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Deskripsi Singkat &amp; Spesifikasi Produk{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="vendor_deskripsi"
                  rows={2}
                  required
                  value={form.deskripsi_singkat}
                  onChange={(e) => updateField('deskripsi_singkat', e.target.value)}
                  placeholder="Contoh: Produsen handuk katun combed GSM 500 dengan layanan bordir custom logo."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="vendor_harga"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Harga Rata-rata / pcs (Rp) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="vendor_harga"
                  type="number"
                  min="1000"
                  step="500"
                  required
                  value={form.harga_rata2}
                  onChange={(e) => updateField('harga_rata2', e.target.value)}
                  placeholder="42000"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="vendor_moq"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Min. Order / MOQ (pcs) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="vendor_moq"
                  type="number"
                  min="1"
                  required
                  value={form.min_order}
                  onChange={(e) => updateField('min_order', e.target.value)}
                  placeholder="100"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="vendor_rating"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Rating (0.0 &ndash; 5.0)
                </label>
                <input
                  id="vendor_rating"
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  required
                  value={form.rating}
                  onChange={(e) => updateField('rating', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="vendor_lead_time"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Lead Time (hari) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="vendor_lead_time"
                  type="number"
                  min="1"
                  max="90"
                  required
                  value={form.lead_time_hari}
                  onChange={(e) => updateField('lead_time_hari', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="vendor_lokasi"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Lokasi (Kota) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="vendor_lokasi"
                  type="text"
                  required
                  value={form.lokasi}
                  onChange={(e) => updateField('lokasi', e.target.value)}
                  placeholder="Contoh: Bandung"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="vendor_keunggulan"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Keunggulan Utama (pisahkan dengan baris baru atau koma)
                </label>
                <textarea
                  id="vendor_keunggulan"
                  rows={2}
                  value={form.keunggulan_text}
                  onChange={(e) => updateField('keunggulan_text', e.target.value)}
                  placeholder={'Gratis bordir logo custom\nBahan katun lembut GSM 500'}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:px-6">
            <button
              type="button"
              onClick={handleClose}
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
                  Menyimpan...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Simpan Vendor
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
