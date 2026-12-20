import { useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bath,
  Box,
  Check,
  Compass,
  Loader2,
  MapPin,
  Package,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Shirt,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Truck,
  Zap,
} from 'lucide-react'
import {
  CURATED_CATEGORIES,
  QUICK_EXAMPLES,
  UNIT_OPTIONS,
  WEIGHT_PRESETS,
} from '../utils/formatters'
import LocationPicker from './LocationPicker'

const CATEGORY_ICONS = { sarung: Shirt, handuk: Bath, kardus: Box }

const STEPS = [
  { id: 0, label: 'Produk', icon: Package },
  { id: 1, label: 'Lokasi', icon: MapPin },
  { id: 2, label: 'Preferensi', icon: SlidersHorizontal },
]

export default function ProcurementWizard({
  formState,
  onChangeField,
  onChangeLocation,
  onApplyExample,
  onReset,
  onSubmit,
  onValidationError,
  isLoading,
}) {
  const [step, setStep] = useState(0)
  const quantityInputRef = useRef(null)

  const rawQuantity = String(formState.quantity ?? '').trim()
  const numericQuantity = rawQuantity === '' ? Number.NaN : Number(rawQuantity)
  const quantityValid =
    rawQuantity !== '' && Number.isInteger(numericQuantity) && numericQuantity >= 1

  let quantityError = null
  if (rawQuantity === '') {
    quantityError =
      'Kuantitas barang wajib diisi minimal 1. Pencarian vendor tidak dapat dilakukan.'
  } else if (!Number.isFinite(numericQuantity) || !Number.isInteger(numericQuantity)) {
    quantityError =
      'Kuantitas barang harus berupa bilangan bulat minimal 1. Pencarian vendor tidak dapat dilakukan.'
  } else if (numericQuantity < 0) {
    quantityError =
      'Kuantitas barang tidak boleh bernilai negatif. Pencarian vendor tidak dapat dilakukan.'
  } else if (numericQuantity === 0) {
    quantityError =
      'Kuantitas barang tidak boleh 0 (minimal 1). Pencarian vendor tidak dapat dilakukan.'
  }

  const parsedQuantity = quantityValid ? numericQuantity : 0
  const hasKeyword = formState.keyword.trim().length > 0 && formState.category.trim().length > 0
  const productValid = hasKeyword && quantityValid
  const canSubmit = productValid && !isLoading

  const blockInvalidShipKeys = (event) => {
    if (['-', '+', 'e', 'E', '.', ','].includes(event.key)) {
      event.preventDefault()
    }
  }

  const handleNonNegativeChange = (field, rawValue, { allowZero = true } = {}) => {
    const digitsOnly = String(rawValue).replace(/\D/g, '')
    if (digitsOnly === '') {
      onChangeField(field, '')
      return
    }
    const num = Number.parseInt(digitsOnly, 10)
    if (!allowZero && num <= 0) {
      onChangeField(field, '')
      return
    }
    onChangeField(field, String(num))
  }

  const focusQuantityError = () => {
    setStep(0)
    setTimeout(() => {
      quantityInputRef.current?.focus()
    }, 60)
    onValidationError?.(quantityError || 'Kuantitas barang tidak valid (minimal 1).')
  }

  const goNext = () => {
    if (step === 0 && !quantityValid) {
      focusQuantityError()
      return
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1))
  }
  const goBack = () => setStep((s) => Math.max(0, s - 1))

  const handleSubmit = (event) => {
    event?.preventDefault()
    if (isLoading) return
    if (!quantityValid) {
      focusQuantityError()
      return
    }
    if (!hasKeyword) {
      setStep(0)
      onValidationError?.('Kata kunci produk wajib diisi terlebih dahulu.')
      return
    }
    onSubmit()
  }

  const handleAddSpec = () =>
    onChangeField('specifications', [
      ...(formState.specifications || []),
      { key: '', value: '' },
    ])

  const handleUpdateSpec = (idx, field, val) =>
    onChangeField(
      'specifications',
      (formState.specifications || []).map((row, i) =>
        i === idx ? { ...row, [field]: val } : row
      )
    )

  const handleRemoveSpec = (idx) =>
    onChangeField(
      'specifications',
      (formState.specifications || []).filter((_, i) => i !== idx)
    )

  const handleApplyExample = (values) => {
    onApplyExample(values)
    setStep(2)
  }

  const activePreset =
    WEIGHT_PRESETS.find((p) => p.id === formState.weightPresetId) || WEIGHT_PRESETS[0]

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label="Form Kebutuhan Pengadaan"
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#D6CFC2] bg-[#F6F2EA] shadow-md shadow-[#162C25]/5"
    >
      {/* Header + Stepper (Warm Sand tint) */}
      <div className="border-b border-[#DFD8CA] bg-[#EFEAE0] px-5 pb-4 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#1D2421]">Kebutuhan Pengadaan</h2>
            <p className="mt-0.5 text-xs text-[#606863]">
              3 langkah singkat, lalu biarkan AI bekerja.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onReset()
              setStep(0)
            }}
            disabled={isLoading}
            title="Reset form"
            className="rounded-lg border border-[#D4CCBD] bg-[#FAF7F2] p-2 text-[#5B635E] transition hover:bg-[#FDFBF7] hover:text-[#1D2421] disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <ol className="mt-4 flex items-center">
          {STEPS.map((s, idx) => {
            const Icon = s.icon
            const isActive = step === s.id
            const isDone = step > s.id || (s.id === 0 && productValid && step !== 0)
            return (
              <li key={s.id} className="flex flex-1 items-center last:flex-none">
                <button
                  type="button"
                  onClick={() => setStep(s.id)}
                  className="group flex items-center gap-2"
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-all duration-300 ${
                      isActive
                        ? 'scale-110 border-[#1E5645] bg-[#1E5645] text-[#FAF7F0] shadow-md shadow-[#1E5645]/25'
                        : isDone
                          ? 'border-[#1E5645] bg-[#E3EEE9] text-[#184839]'
                          : 'border-[#CFC8B9] bg-[#FAF7F2] text-[#7D857F] group-hover:border-[#1E5645]/60'
                    }`}
                  >
                    {isDone && !isActive ? (
                      <Check className="h-4 w-4 stroke-[3]" />
                    ) : (
                      <Icon className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <span
                    className={`text-xs font-semibold transition ${
                      isActive ? 'text-[#1D2421]' : 'text-[#626A65]'
                    }`}
                  >
                    {s.label}
                  </span>
                </button>
                {idx < STEPS.length - 1 && (
                  <span className="mx-2 h-0.5 flex-1 overflow-hidden rounded-full bg-[#D9D2C5]">
                    <span
                      className={`block h-full rounded-full bg-[#1E5645] transition-all duration-500 ${
                        step > s.id ? 'w-full' : 'w-0'
                      }`}
                    />
                  </span>
                )}
              </li>
            )
          })}
        </ol>
      </div>

      {/* Step Content */}
      <div className="thin-scroll flex-1 overflow-y-auto px-5 py-5">
        {step === 0 && (
          <div key="step-0" className="animate-step-in space-y-5">
            {/* Contoh Cepat */}
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#646C67]">
                <Zap className="h-3.5 w-3.5 text-[#B88227]" />
                Contoh Cepat (1 klik)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_EXAMPLES.map((example) => (
                  <button
                    key={example.id}
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleApplyExample(example.values)}
                    title={example.description}
                    className="rounded-full border border-[#D4CCBD] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#3C4540] transition hover:-translate-y-0.5 hover:border-[#1E5645] hover:bg-[#E6F0EB] hover:text-[#184839] disabled:opacity-50"
                  >
                    {example.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Kategori */}
            <div>
              <span className="mb-2 block text-sm font-semibold text-[#2E3632]">
                Kategori Produk <span className="text-[#A63D40]">*</span>
              </span>
              <div className="grid grid-cols-3 gap-2">
                {CURATED_CATEGORIES.map((cat) => {
                  const active = formState.category === cat.id
                  const Icon = CATEGORY_ICONS[cat.id] || Package
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onChangeField('category', cat.id)}
                      className={`relative flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center transition-all duration-200 ${
                        active
                          ? 'border-[#1E5645] bg-[#E5EFEA] shadow-sm ring-2 ring-[#1E5645]/15'
                          : 'border-[#D8D1C4] bg-[#FAF7F2] hover:-translate-y-0.5 hover:border-[#1E5645]/50 hover:shadow-sm'
                      }`}
                    >
                      {active && (
                        <span className="absolute right-1.5 top-1.5 flex h-4 w-4 animate-pop items-center justify-center rounded-full bg-[#1E5645] text-[#FAF7F0]">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      )}
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
                          active
                            ? 'bg-[#1E5645] text-[#FAF7F0]'
                            : 'bg-[#ECE6DA] text-[#5C645F]'
                        }`}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          active ? 'text-[#184839]' : 'text-[#3B443F]'
                        }`}
                      >
                        {cat.label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Kata kunci */}
            <div>
              <label
                htmlFor="keyword"
                className="mb-1.5 block text-sm font-semibold text-[#2E3632]"
              >
                Kata Kunci Produk <span className="text-[#A63D40]">*</span>
              </label>
              <input
                id="keyword"
                type="text"
                value={formState.keyword}
                onChange={(e) => onChangeField('keyword', e.target.value)}
                placeholder="mis. sarung grosir, handuk bordir"
                className="w-full rounded-xl border border-[#CFC8B9] bg-[#FDFBF7] px-3.5 py-2.5 text-sm text-[#1D2421] placeholder:text-[#8E9590] transition focus:border-[#1E5645] focus:outline-none focus:ring-4 focus:ring-[#1E5645]/15"
              />
            </div>

            {/* Jumlah & Satuan */}
            <div className="grid grid-cols-5 gap-2">
              <div className="col-span-3">
                <label
                  htmlFor="quantity"
                  className="mb-1.5 block text-sm font-semibold text-[#2E3632]"
                >
                  Jumlah
                </label>
                <div
                  className={`flex items-center rounded-xl border bg-[#FDFBF7] transition focus-within:ring-4 ${
                    quantityError
                      ? 'border-[#A63D40] focus-within:border-[#A63D40] focus-within:ring-[#A63D40]/15'
                      : 'border-[#CFC8B9] focus-within:border-[#1E5645] focus-within:ring-[#1E5645]/15'
                  }`}
                >
                  <button
                    type="button"
                    disabled={!quantityValid || parsedQuantity <= 1}
                    onClick={() =>
                      onChangeField(
                        'quantity',
                        String(Math.max(1, (parsedQuantity || 1) - 10))
                      )
                    }
                    className="px-3 py-2.5 text-sm font-bold text-[#606863] transition hover:text-[#1E5645] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    −
                  </button>
                  <input
                    ref={quantityInputRef}
                    id="quantity"
                    type="number"
                    inputMode="numeric"
                    step="1"
                    value={formState.quantity}
                    onChange={(e) => onChangeField('quantity', e.target.value)}
                    placeholder="1"
                    aria-invalid={Boolean(quantityError)}
                    className="w-full min-w-0 bg-transparent py-2.5 text-center text-sm font-semibold text-[#1D2421] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onChangeField(
                        'quantity',
                        String(Math.max(1, (quantityValid ? parsedQuantity : 0) + 10))
                      )
                    }
                    className="px-3 py-2.5 text-sm font-bold text-[#606863] transition hover:text-[#1E5645]"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="col-span-2">
                <label
                  htmlFor="unit"
                  className="mb-1.5 block text-sm font-semibold text-[#2E3632]"
                >
                  Satuan
                </label>
                <select
                  id="unit"
                  value={formState.unit}
                  onChange={(e) => onChangeField('unit', e.target.value)}
                  className="w-full rounded-xl border border-[#CFC8B9] bg-[#FDFBF7] px-3 py-2.5 text-sm text-[#1D2421] focus:border-[#1E5645] focus:outline-none focus:ring-4 focus:ring-[#1E5645]/15"
                >
                  {UNIT_OPTIONS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </div>
              {quantityError && (
                <div
                  role="alert"
                  className="col-span-5 flex animate-fade-in items-start gap-2 rounded-xl border border-[#D9A7A8] bg-[#F7E7E7] px-3 py-2 text-xs font-medium text-[#7D282A]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#A63D40]" />
                  <span>{quantityError}</span>
                </div>
              )}
            </div>

            {/* Spesifikasi */}
            <div className="rounded-xl border border-dashed border-[#CCC4B5] bg-[#F1ECE2]/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#57605B]">
                  Spesifikasi (opsional)
                </span>
                <button
                  type="button"
                  onClick={handleAddSpec}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#1E5645] transition hover:bg-[#E4EFEA]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah
                </button>
              </div>
              {(formState.specifications || []).length > 0 && (
                <div className="mt-2.5 space-y-2">
                  {formState.specifications.map((row, idx) => (
                    <div key={idx} className="flex animate-fade-in items-center gap-1.5">
                      <input
                        type="text"
                        value={row.key}
                        onChange={(e) => handleUpdateSpec(idx, 'key', e.target.value)}
                        placeholder="bahan"
                        className="w-2/5 rounded-lg border border-[#CFC8B9] bg-[#FDFBF7] px-2.5 py-1.5 text-xs focus:border-[#1E5645] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={row.value}
                        onChange={(e) => handleUpdateSpec(idx, 'value', e.target.value)}
                        placeholder="katun combed"
                        className="flex-1 rounded-lg border border-[#CFC8B9] bg-[#FDFBF7] px-2.5 py-1.5 text-xs focus:border-[#1E5645] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveSpec(idx)}
                        aria-label="Hapus spesifikasi"
                        className="rounded-lg p-1.5 text-[#7A827C] transition hover:bg-[#F5E2E2] hover:text-[#A63D40]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {step === 1 && (
          <div key="step-1" className="animate-step-in space-y-4">
            <LocationPicker
              latitude={formState.latitude}
              longitude={formState.longitude}
              addressText={formState.address_text}
              maxDistanceKm={formState.max_distance_km}
              onChangeLocation={onChangeLocation}
              compact
            />

            <div className="rounded-xl border border-[#D8D1C4] bg-[#FAF7F2] p-3.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="max_distance_km"
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#555E59]"
                >
                  <Compass className="h-3.5 w-3.5 text-[#1E5645]" />
                  Radius Pencarian
                </label>
                <span className="rounded-full bg-[#1E5645] px-2.5 py-0.5 text-xs font-bold text-[#FAF7F0] tabular-nums">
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
                className="mt-3 w-full accent-[#1E5645]"
              />
              <div className="mt-2 flex gap-1.5">
                {['10', '15', '25', '36'].map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => onChangeField('max_distance_km', km)}
                    className={`flex-1 rounded-md py-1 text-[11px] font-semibold transition ${
                      String(formState.max_distance_km) === km
                        ? 'bg-[#1E5645] text-[#FAF7F0]'
                        : 'bg-[#ECE6DA] text-[#555E59] hover:bg-[#E1DACB]'
                    }`}
                  >
                    {km} km
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-[#6B736E]">
                Lingkaran putus-putus di peta menunjukkan area pencarian.
              </p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div key="step-2" className="animate-step-in space-y-5">
            {/* Prioritas Ranking */}
            <div>
              <span className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[#2E3632]">
                <Scale className="h-4 w-4 text-[#1E5645]" />
                Prioritas Ranking
              </span>
              <div className="grid grid-cols-2 gap-2">
                {WEIGHT_PRESETS.map((preset) => {
                  const active = formState.weightPresetId === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChangeField('weightPresetId', preset.id)}
                      className={`rounded-xl border p-2.5 text-left transition-all duration-200 ${
                        active
                          ? 'border-[#1E5645] bg-[#E5EFEA] ring-2 ring-[#1E5645]/15'
                          : 'border-[#D8D1C4] bg-[#FAF7F2] hover:-translate-y-0.5 hover:border-[#1E5645]/50'
                      }`}
                    >
                      <span
                        className={`block text-xs font-bold ${
                          active ? 'text-[#184839]' : 'text-[#2E3632]'
                        }`}
                      >
                        {preset.label}
                      </span>
                      <span className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-[#E3DDD0]">
                        <span
                          className="bg-[#3B718B]"
                          style={{ width: `${preset.weights.distance * 100}%` }}
                        />
                        <span
                          className="bg-[#C4923B]"
                          style={{ width: `${preset.weights.rating * 100}%` }}
                        />
                        <span
                          className="bg-[#4B5B82]"
                          style={{ width: `${preset.weights.review_count * 100}%` }}
                        />
                      </span>
                    </button>
                  )
                })}
              </div>
              <div className="mt-2 flex items-center gap-3 text-[10px] font-medium text-[#606863]">
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#3B718B]" /> Jarak
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#C4923B]" /> Rating
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#4B5B82]" /> Ulasan
                </span>
              </div>
            </div>

            {/* Ongkir */}
            <div className="rounded-xl border border-[#D8D1C4] bg-[#FAF7F2] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-[#2E3632]">
                  <Truck className="h-4 w-4 text-[#1E5645]" />
                  Estimasi Ongkir
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(formState.shippingEnabled)}
                  onClick={() =>
                    onChangeField('shippingEnabled', !formState.shippingEnabled)
                  }
                  className={`relative h-6 w-11 rounded-full transition-colors duration-300 ${
                    formState.shippingEnabled ? 'bg-[#1E5645]' : 'bg-[#C4BDB0]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#FAF7F2] shadow transition-all duration-300 ${
                      formState.shippingEnabled ? 'left-[22px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
              {formState.shippingEnabled && (
                <div className="mt-3 grid animate-fade-in grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="weightPerUnitGram"
                      className="block text-[11px] font-medium text-[#646C67]"
                    >
                      Berat / unit (gram)
                    </label>
                    <input
                      id="weightPerUnitGram"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      value={formState.weightPerUnitGram}
                      onKeyDown={blockInvalidShipKeys}
                      onChange={(e) =>
                        handleNonNegativeChange('weightPerUnitGram', e.target.value, {
                          allowZero: false,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-[#CFC8B9] bg-[#FDFBF7] px-2.5 py-1.5 text-xs text-[#1D2421] focus:border-[#1E5645] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="itemValueIdr"
                      className="block text-[11px] font-medium text-[#646C67]"
                    >
                      Nilai barang (Rp)
                    </label>
                    <input
                      id="itemValueIdr"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={formState.itemValueIdr}
                      onKeyDown={blockInvalidShipKeys}
                      onChange={(e) =>
                        handleNonNegativeChange('itemValueIdr', e.target.value, {
                          allowZero: true,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-[#CFC8B9] bg-[#FDFBF7] px-2.5 py-1.5 text-xs text-[#1D2421] focus:border-[#1E5645] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Ringkasan pilihan (Deep Forest Charcoal) */}
            <div className="rounded-xl border border-[#244339] bg-gradient-to-br from-[#162C25] to-[#1E3B31] p-4 text-[#F6F2EA] shadow-sm">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#DEC07A]">
                <Sparkles className="h-3.5 w-3.5" />
                Ringkasan Permintaan
              </p>
              <dl className="mt-2.5 space-y-1.5 text-xs">
                <SummaryRow
                  label="Produk"
                  value={
                    productValid
                      ? `${formState.keyword} · ${formState.quantity} ${formState.unit}`
                      : !quantityValid
                        ? `Kuantitas tidak valid (${rawQuantity || 'kosong'})`
                        : 'Belum diisi'
                  }
                  warn={!productValid}
                  onEdit={() => setStep(0)}
                />
                <SummaryRow
                  label="Kategori"
                  value={formState.category}
                  onEdit={() => setStep(0)}
                />
                <SummaryRow
                  label="Lokasi"
                  value={`${formState.address_text || 'Titik peta'} · ${formState.max_distance_km} km`}
                  onEdit={() => setStep(1)}
                />
                <SummaryRow label="Prioritas" value={activePreset.label} />
              </dl>
            </div>
          </div>
        )}
      </div>

      {/* Footer Navigasi */}
      <div className="space-y-2.5 border-t border-[#DFD8CA] bg-[#EFEAE0] px-5 py-4">
        {quantityError && step !== 0 && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#D9A7A8] bg-[#F7E7E7] px-3 py-2 text-[11px] font-medium text-[#7D282A]"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A63D40]" />
            <span>{quantityError}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goBack}
            disabled={step === 0}
            className="inline-flex items-center gap-1 rounded-xl border border-[#CFC8B9] bg-[#FAF7F2] px-3.5 py-2 text-xs font-semibold text-[#454E49] transition hover:bg-[#FDFBF7] disabled:invisible"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali
          </button>
          <div className="flex-1" />
          {step < STEPS.length - 1 && (
            <button
              type="button"
              onClick={goNext}
              disabled={step === 0 && !hasKeyword}
              className="inline-flex items-center gap-1 rounded-xl border border-[#BBD4C8] bg-[#E5EFEA] px-3.5 py-2 text-xs font-semibold text-[#184839] transition hover:bg-[#D7E8DF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Lanjut
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={isLoading || !hasKeyword}
          className={`group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl px-5 py-3 text-sm font-bold shadow-md transition ${
            !canSubmit && hasKeyword && !isLoading
              ? 'border border-[#D9A7A8] bg-[#EFE2E2] text-[#7D282A] shadow-none hover:bg-[#F7E7E7]'
              : 'bg-gradient-to-r from-[#1B4E3F] to-[#24604E] text-[#FAF7F0] shadow-[#162C25]/20 hover:from-[#164033] hover:to-[#1E5242] disabled:cursor-not-allowed disabled:from-[#BFB8AA] disabled:to-[#BFB8AA] disabled:shadow-none'
          }`}
        >
          {canSubmit && (
            <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
          )}
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              AI sedang bekerja...
            </>
          ) : !quantityValid && hasKeyword ? (
            <>
              <AlertCircle className="h-4 w-4" />
              Perbaiki Kuantitas (Minimal 1)
            </>
          ) : (
            <>
              <Search className="h-4 w-4" />
              Cari Rekomendasi Vendor
            </>
          )}
        </button>
      </div>
    </form>
  )
}

function SummaryRow({ label, value, warn = false, onEdit }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <dt className="w-16 shrink-0 text-[#9FB9AF]">{label}</dt>
      <dd
        className={`min-w-0 flex-1 truncate font-semibold capitalize ${
          warn ? 'text-[#E7C070]' : 'text-[#FAF7F0]'
        }`}
        title={value}
      >
        {value}
      </dd>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          className="shrink-0 text-[10px] font-semibold text-[#DEC07A] hover:text-[#F4DEAB]"
        >
          Ubah
        </button>
      )}
    </div>
  )
}
