export default function VendorSkeleton({ count = 3 }) {
  return (
    <div className="space-y-4" aria-label="Memuat rekomendasi vendor">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row">
            <div className="flex-1 space-y-3">
              <div className="flex gap-2">
                <div className="h-5 w-8 rounded bg-slate-200" />
                <div className="h-5 w-28 rounded-full bg-slate-200" />
                <div className="h-5 w-20 rounded-full bg-slate-200" />
              </div>
              <div className="h-6 w-56 rounded bg-slate-200" />
              <div className="h-4 w-full max-w-xl rounded bg-slate-100" />
            </div>
            <div className="h-24 w-full rounded-xl bg-slate-100 sm:w-44" />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-5">
            {Array.from({ length: 5 }).map((__, colIdx) => (
              <div key={colIdx} className="space-y-1.5">
                <div className="h-3 w-16 rounded bg-slate-200" />
                <div className="h-4 w-20 rounded bg-slate-200" />
              </div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((__, barIdx) => (
              <div key={barIdx} className="space-y-1.5">
                <div className="h-3 w-16 rounded bg-slate-100" />
                <div className="h-2 w-full rounded-full bg-slate-200" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
