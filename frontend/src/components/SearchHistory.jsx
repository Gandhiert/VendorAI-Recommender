import { Clock, Eye, History, MapPin, Sparkles, Trash2, Trophy } from 'lucide-react'

function formatHistoryTime(isoString) {
  if (!isoString) return ''
  try {
    const date = new Date(isoString)
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export default function SearchHistory({
  historyItems,
  isLoading,
  deletingId,
  onSelectHistory,
  onDeleteHistory,
}) {
  if (!isLoading && (!historyItems || historyItems.length === 0)) {
    return null
  }

  return (
    <section
      aria-label="Riwayat Pencarian Terakhir"
      className="rounded-2xl border border-[#D8D1C4] bg-[#FAF7F2] p-4 shadow-sm sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#1E5645]" />
          <h2 className="text-sm font-bold text-[#1D2421]">
            Riwayat Rekomendasi Tersimpan
          </h2>
          {historyItems.length > 0 && (
            <span className="rounded-full bg-[#EAE4D9] px-2 py-0.5 text-[11px] font-semibold text-[#555E59]">
              {historyItems.length}
            </span>
          )}
        </div>
        <span className="text-xs text-[#737B75]">
          Klik riwayat untuk membuka hasil tersimpan secara instan
        </span>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-xl border border-slate-100 bg-slate-50"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {historyItems.map((item) => {
            const isDeleting = deletingId === item.id
            const isDiscoveryHistory = String(item.mode || '').includes('ai_discovery')

            return (
              <div
                key={item.id}
                className="group relative flex flex-col justify-between rounded-xl border border-[#DCD5C8] bg-[#F1ECE2] p-3 transition hover:border-[#1E5645] hover:bg-[#E8F0EC]"
              >
                <button
                  type="button"
                  onClick={() => onSelectHistory(item)}
                  className="w-full pr-7 text-left focus:outline-none"
                >
                  <p className="line-clamp-1 text-xs font-bold text-[#1D2421] group-hover:text-[#184839]">
                    {item.keyword} ({item.quantity} {item.unit || 'pcs'})
                  </p>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#5F6863]">
                    <span className="rounded-md bg-[#FAF7F2] px-1.5 py-0.5 font-semibold capitalize text-[#3A433E] ring-1 ring-[#D6CFC2]">
                      {item.category}
                    </span>

                    {isDiscoveryHistory && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-[#E9EEF5] px-1.5 py-0.5 font-semibold text-[#2E3E5C] ring-1 ring-[#C5CFE0]">
                        <Sparkles className="h-2.5 w-2.5" />
                        Rekomendasi AI
                      </span>
                    )}

                    {item.address_text && (
                      <span className="inline-flex max-w-36 items-center gap-0.5 truncate">
                        <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                        <span className="truncate">{item.address_text}</span>
                      </span>
                    )}

                    <span className="inline-flex items-center gap-0.5">
                      <Clock className="h-3 w-3 text-slate-400" />
                      {formatHistoryTime(item.created_at)}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#DCD5C8] pt-1.5 text-[11px]">
                    {item.top_vendor_name ? (
                      <span className="inline-flex min-w-0 items-center gap-1 font-medium text-[#1C4D3D]">
                        <Trophy className="h-3 w-3 shrink-0 text-[#B88227]" />
                        <span className="shrink-0 font-bold">Rank 1:</span>
                        <span className="truncate">{item.top_vendor_name}</span>
                      </span>
                    ) : (
                      <span className="text-[#7D857F]">0 vendor cocok</span>
                    )}
                    <Eye className="h-3.5 w-3.5 shrink-0 text-[#7D857F] transition group-hover:text-[#1E5645]" />
                  </div>
                </button>

                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={(e) => {
                    e.stopPropagation()
                    onDeleteHistory(item.id)
                  }}
                  aria-label="Hapus riwayat pencarian"
                  title="Hapus riwayat"
                  className="absolute right-2 top-2 rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-100 hover:text-rose-600 disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
