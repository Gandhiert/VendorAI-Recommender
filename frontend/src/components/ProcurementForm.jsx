import {
  AlertTriangle,
  Clock,
  Layers,
  Loader2,
  Package,
  RotateCcw,
  Search,
  Sparkles,
  Wallet,
} from 'lucide-react'
import {
  CATEGORIES,
  QUICK_EXAMPLES,
  detectCategoryFromText,
} from '../utils/formatters'

export default function ProcurementForm({
  formState,
  onChangeField,
  onApplyExample,
  onReset,
  onSubmit,
  isLoading,
}) {
  const canSubmit = formState.kebutuhan_teks.trim().length > 0 && !isLoading
  const detectedCategory = detectCategoryFromText(formState.kebutuhan_teks)
  const hasCategoryMismatch =
    Boolean(detectedCategory) &&
    formState.kategori !== 'Semua' &&
    formState.kategori !== detectedCategory

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!canSubmit) return
    onSubmit()
  }

  return (
    <section
      aria-label="Form Kebutuhan Pengadaan"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="mb-5 flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">
            Spesifikasi Kebutuhan Pengadaan
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Jelaskan kebutuhan barang Firaza untuk mendapatkan rekomendasi vendor paling sesuai.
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

      {/* Tombol Contoh Cepat */}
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
        {/* Deskripsi kebutuhan */}
        <div>
          <label
            htmlFor="kebutuhan_teks"
            className="mb-1.5 block text-sm font-semibold text-slate-700"
          >
            Deskripsi Kebutuhan <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="kebutuhan_teks"
            name="kebutuhan_teks"
            rows={3}
            required
            value={formState.kebutuhan_teks}
            onChange={(e) => onChangeField('kebutuhan_teks', e.target.value)}
            placeholder="Contoh: Butuh 200 pcs handuk bordir katun combed untuk hampers Lebaran..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        {/* Filter Kategori */}
        <div>
          <span className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
            <Layers className="h-4 w-4 text-slate-400" />
            Kategori Produk
          </span>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((category) => {
              const active = formState.kategori === category
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onChangeField('kategori', category)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-800'
                  }`}
                >
                  {category}
                </button>
              )
            })}
          </div>

          {hasCategoryMismatch && (
            <div
              role="status"
              className="mt-3 flex flex-col justify-between gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-950 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  Deskripsi kebutuhan Anda tampak mengarah ke kategori{' '}
                  <strong>{detectedCategory}</strong>, sementara filter kategori saat ini
                  masih <strong>{formState.kategori}</strong>.
                </span>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeField('kategori', detectedCategory)}
                  className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
                >
                  Ubah ke {detectedCategory}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeField('kategori', 'Semua')}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
                >
                  Ubah ke Semua
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Parameter Numerik */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="budget_maksimal"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700"
            >
              <Wallet className="h-4 w-4 text-slate-400" />
              Budget Maksimal / pcs (Rp)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-medium text-slate-400">
                Rp
              </span>
              <input
                id="budget_maksimal"
                type="number"
                min="1000"
                step="500"
                value={formState.budget_maksimal}
                onChange={(e) => onChangeField('budget_maksimal', e.target.value)}
                placeholder="50000"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="max_lead_time_hari"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700"
            >
              <Clock className="h-4 w-4 text-slate-400" />
              Target Lead Time Maks. (hari)
            </label>
            <input
              id="max_lead_time_hari"
              type="number"
              min="1"
              max="90"
              value={formState.max_lead_time_hari}
              onChange={(e) => onChangeField('max_lead_time_hari', e.target.value)}
              placeholder="10"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="jumlah_kebutuhan"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700"
            >
              <Package className="h-4 w-4 text-slate-400" />
              Jumlah Kebutuhan (pcs)
            </label>
            <input
              id="jumlah_kebutuhan"
              type="number"
              min="1"
              value={formState.jumlah_kebutuhan}
              onChange={(e) => onChangeField('jumlah_kebutuhan', e.target.value)}
              placeholder="150"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex flex-col items-stretch justify-between gap-3 pt-1 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-500">
            Parameter budget, lead time, dan jumlah bersifat opsional namun membantu akurasi ranking.
          </p>
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-emerald-600/25 transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menganalisis Vendor...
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
    </section>
  )
}
