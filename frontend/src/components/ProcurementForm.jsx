import {
  Compass,
  Layers,
  Loader2,
  Package,
  Plus,
  RotateCcw,
  Scale,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Truck,
} from 'lucide-react'
import {
  CURATED_CATEGORIES,
  QUICK_EXAMPLES,
  UNIT_OPTIONS,
  WEIGHT_PRESETS,
} from '../utils/formatters'
import LocationPicker from './LocationPicker'

export default function ProcurementForm({
  formState,
  onChangeField,
  onChangeLocation,
  onApplyExample,
  onReset,
  onSubmit,
  isLoading,
}) {
  const parsedQty = Number.parseInt(String(formState.quantity ?? '').trim(), 10)
  const canSubmit =
    formState.keyword.trim().length > 0 &&
    formState.category.trim().length > 0 &&
    Number.isInteger(parsedQty) &&
    parsedQty >= 1 &&
    !isLoading

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!canSubmit) return
    onSubmit()
  }

  const handleAddSpec = () => {
    const next = [...(formState.specifications || []), { key: '', value: '' }]
    onChangeField('specifications', next)
  }

  const handleUpdateSpec = (idx, field, val) => {
    const next = (formState.specifications || []).map((row, i) =>
      i === idx ? { ...row, [field]: val } : row
    )
    onChangeField('specifications', next)
  }

  const handleRemoveSpec = (idx) => {
    const next = (formState.specifications || []).filter((_, i) => i !== idx)
    onChangeField('specifications', next)
  }

  return (
    <section
      aria-label="Form Kebutuhan Pengadaan"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="mb-5 flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">
            Kebutuhan Pengadaan Vendor AI
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Isi kategori, kata kunci, spesifikasi, dan titik lokasi untuk menjalankan
            kurasi ML, ranking Hybrid CBF, serta cek ongkir otomatis.
          </p>
        </div>

        <button
          type="button"
          onClick={onReset}
          disabled={isLoading}
          className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Form
        </button>
      </div>

      {/* Contoh Cepat */}
      <div className="mb-5">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
          Contoh Cepat untuk Demo
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {QUICK_EXAMPLES.map((example) => (
            <button
              key={example.id}
              type="button"
              disabled={isLoading}
              onClick={() => onApplyExample(example.values)}
              className="group flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition hover:border-emerald-300 hover:bg-emerald-50/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:opacity-50"
            >
              <span className="text-sm font-semibold text-slate-800 group-hover:text-emerald-800">
                {example.label}
              </span>
              <span className="mt-0.5 text-xs text-slate-500">
                {example.description}
              </span>
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Kategori Produk Terkurasi (handuk / sarung / kardus) */}
        <div>
          <span className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
            <Layers className="h-4 w-4 text-slate-400" />
            Kategori Produk <span className="text-rose-500">*</span>
          </span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {CURATED_CATEGORIES.map((cat) => {
              const active = formState.category === cat.id
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onChangeField('category', cat.id)}
                  className={`flex flex-col items-start rounded-xl border px-4 py-2.5 text-left transition ${
                    active
                      ? 'border-emerald-600 bg-emerald-50/80 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`text-sm font-bold ${
                      active ? 'text-emerald-800' : 'text-slate-800'
                    }`}
                  >
                    {cat.label}
                  </span>
                  <span className="text-xs text-slate-500">{cat.hint}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Kata Kunci, Jumlah & Satuan */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label
              htmlFor="keyword"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Kata Kunci Produk <span className="text-rose-500">*</span>
            </label>
            <input
              id="keyword"
              type="text"
              required
              value={formState.keyword}
              onChange={(e) => onChangeField('keyword', e.target.value)}
              placeholder="Contoh: sarung grosir, handuk katun bordir, hardbox hampers"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="quantity"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700"
            >
              <Package className="h-4 w-4 text-slate-400" />
              Jumlah Barang
            </label>
            <input
              id="quantity"
              type="number"
              min="1"
              required
              value={formState.quantity}
              onChange={(e) => onChangeField('quantity', e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="unit"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Satuan
            </label>
            <select
              id="unit"
              value={formState.unit}
              onChange={(e) => onChangeField('unit', e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              {UNIT_OPTIONS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Spesifikasi Opsional (Key-Value) */}
        <div className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
              Spesifikasi Tambahan (Opsional)
            </span>
            <button
              type="button"
              onClick={handleAddSpec}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Spesifikasi
            </button>
          </div>

          {(formState.specifications || []).length > 0 && (
            <div className="mt-3 space-y-2">
              {formState.specifications.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={row.key}
                    onChange={(e) => handleUpdateSpec(idx, 'key', e.target.value)}
                    placeholder="Atribut (mis. bahan, warna)"
                    className="w-1/3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={row.value}
                    onChange={(e) => handleUpdateSpec(idx, 'value', e.target.value)}
                    placeholder="Nilai (mis. katun combed, putih)"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSpec(idx)}
                    aria-label="Hapus spesifikasi"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-100 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Lokasi Pengguna (Geolocation + Peta Interaktif) */}
        <LocationPicker
          latitude={formState.latitude}
          longitude={formState.longitude}
          addressText={formState.address_text}
          maxDistanceKm={formState.max_distance_km}
          onChangeLocation={onChangeLocation}
        />

        {/* Radius, Bobot Preferensi, & Opsi Ongkir */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Jarak Maksimal */}
          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="max_distance_km"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600"
              >
                <Compass className="h-3.5 w-3.5 text-emerald-600" />
                Radius Maksimal
              </label>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                {formState.max_distance_km} km
              </span>
            </div>
            <input
              id="max_distance_km"
              type="range"
              min="5"
              max="100"
              step="1"
              value={formState.max_distance_km}
              onChange={(e) => onChangeField('max_distance_km', e.target.value)}
              className="mt-3 w-full accent-emerald-600"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {['10', '15', '25', '36'].map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => onChangeField('max_distance_km', km)}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                    String(formState.max_distance_km) === km
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {km} km
                </button>
              ))}
            </div>
          </div>

          {/* Bobot Ranking */}
          <div className="rounded-xl border border-slate-200 p-3.5">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
              <Scale className="h-3.5 w-3.5 text-emerald-600" />
              Prioritas Ranking
            </span>
            <select
              aria-label="Prioritas Ranking"
              value={formState.weightPresetId}
              onChange={(e) => onChangeField('weightPresetId', e.target.value)}
              className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none"
            >
              {WEIGHT_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label} ({preset.description})
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[11px] text-slate-500">
              Model Hybrid CBF memadukan 70% bobot ini + 30% relevansi teks.
            </p>
          </div>

          {/* Opsi Estimasi Ongkir */}
          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                <Truck className="h-3.5 w-3.5 text-emerald-600" />
                Estimasi Ongkir
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(formState.shippingEnabled)}
                  onChange={(e) => onChangeField('shippingEnabled', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                Aktif
              </label>
            </div>

            {formState.shippingEnabled && (
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="weightPerUnitGram"
                    className="block text-[11px] font-medium text-slate-500"
                  >
                    Berat / unit (gram)
                  </label>
                  <input
                    id="weightPerUnitGram"
                    type="number"
                    min="1"
                    step="1"
                    value={formState.weightPerUnitGram}
                    onChange={(e) =>
                      onChangeField('weightPerUnitGram', e.target.value)
                    }
                    placeholder="500"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="itemValueIdr"
                    className="block text-[11px] font-medium text-slate-500"
                  >
                    Nilai barang (Rp)
                  </label>
                  <input
                    id="itemValueIdr"
                    type="number"
                    min="0"
                    step="1"
                    value={formState.itemValueIdr}
                    onChange={(e) => onChangeField('itemValueIdr', e.target.value)}
                    placeholder="200000"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Submit */}
        <div className="flex flex-col items-stretch justify-between gap-3 pt-1 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-500">
            Pipeline AI menghasilkan maksimal 3 vendor terbaik beserta ulasan Google Maps,
            info produk, dan opsi ongkir.
          </p>
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-emerald-600/25 transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menjalankan Pipeline AI...
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                Cari Rekomendasi Vendor AI
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  )
}
