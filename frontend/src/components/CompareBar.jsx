import { Scale, Trash2, X } from 'lucide-react'

export default function CompareBar({
  selectedItems,
  onOpenCompare,
  onRemoveItem,
  onReset,
}) {
  if (selectedItems.length < 2) return null

  return (
    <div
      role="region"
      aria-label="Bar Perbandingan Vendor"
      className="fixed inset-x-0 bottom-4 z-40 mx-auto max-w-4xl px-4"
    >
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-slate-700/80 bg-slate-900/95 px-4 py-3.5 text-white shadow-2xl shadow-slate-900/30 backdrop-blur-md sm:flex-row sm:items-center sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/20 px-3 py-1.5 text-sm font-bold text-emerald-300">
            <Scale className="h-4 w-4" />
            <span>{selectedItems.length} Vendor dipilih</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {selectedItems.map(({ vendor }) => (
              <span
                key={vendor.vendor_id}
                className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200"
              >
                <span className="max-w-36 truncate">{vendor.nama}</span>
                <button
                  type="button"
                  onClick={() => onRemoveItem(vendor.vendor_id)}
                  aria-label={`Hapus ${vendor.nama} dari perbandingan`}
                  className="rounded-full p-0.5 text-slate-400 transition hover:bg-slate-700 hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 hover:text-white sm:text-sm"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Reset
          </button>

          <button
            type="button"
            onClick={onOpenCompare}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-emerald-400 sm:text-sm"
          >
            <Scale className="h-4 w-4" />
            Bandingkan Sekarang
          </button>
        </div>
      </div>
    </div>
  )
}
