import { useEffect } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

export default function VendorDetailDrawer({
  isOpen,
  vendors = [],
  activeIndex = 0,
  title = 'Detail Vendor',
  onClose,
  onNavigate,
  renderCard,
}) {
  const total = vendors.length
  const vendor = vendors[activeIndex]

  useEffect(() => {
    if (!isOpen) return undefined
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowRight' && activeIndex < total - 1) onNavigate(activeIndex + 1)
      if (event.key === 'ArrowLeft' && activeIndex > 0) onNavigate(activeIndex - 1)
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKey)
    }
  }, [isOpen, activeIndex, total, onClose, onNavigate])

  if (!isOpen || !vendor) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Tutup detail"
        onClick={onClose}
        className="absolute inset-0 animate-fade-in bg-[#121D19]/50 backdrop-blur-[2px]"
      />

      <aside className="relative flex h-full w-full max-w-3xl animate-slide-in-right flex-col bg-[#E9E4DB] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#244339] bg-[#162C25] px-5 py-3.5 text-[#FAF7F0]">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9FB9AF]">
              {title}
            </p>
            <p className="truncate text-sm font-bold text-[#FAF7F0]">{vendor.name}</p>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Indikator posisi */}
            <div className="mr-1 hidden items-center gap-1 sm:flex">
              {vendors.map((v, idx) => (
                <button
                  key={v.vendor_id}
                  type="button"
                  onClick={() => onNavigate(idx)}
                  aria-label={`Rank ${v.rank}`}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    idx === activeIndex
                      ? 'w-6 bg-[#D8B46A]'
                      : 'w-2 bg-white/30 hover:bg-white/50'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => onNavigate(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label="Vendor sebelumnya"
              className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-[#E5EFEA] transition hover:bg-white/20 disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate(activeIndex + 1)}
              disabled={activeIndex >= total - 1}
              aria-label="Vendor berikutnya"
              className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-[#E5EFEA] transition hover:bg-white/20 disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="ml-1 rounded-lg bg-[#F5EFE4] p-1.5 text-[#162C25] transition hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div key={vendor.vendor_id} className="thin-scroll flex-1 animate-fade-in overflow-y-auto p-4 sm:p-5">
          {renderCard(vendor)}
          <p className="mt-3 text-center text-[11px] text-[#6A726C]">
            Tip: gunakan tombol ← → di keyboard untuk pindah vendor, Esc untuk menutup.
          </p>
        </div>
      </aside>
    </div>
  )
}
