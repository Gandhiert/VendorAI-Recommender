import { Building2, Database, FlaskConical, Plus, Wifi, WifiOff } from 'lucide-react'

export default function Header({
  backendStatus,
  databaseType,
  totalVendors,
  onOpenAddVendor,
}) {
  const isOnline = backendStatus === 'online'
  const isChecking = backendStatus === 'checking'
  const isPostgres = databaseType === 'postgresql'

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-sm shadow-emerald-600/20">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                VendorAI Recommender
              </h1>
            </div>
            <p className="text-xs font-medium text-slate-500 sm:text-sm">
              Asisten Pengadaan Firaza &middot; Handuk, Sajadah &amp; Hampers
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800"
            title="Sistem menggunakan layanan scoring/explanation berbasis mock untuk tahap MVP"
          >
            <FlaskConical className="h-3.5 w-3.5 text-teal-600" />
            Mode MVP &middot; Mock AI
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              isChecking
                ? 'border-slate-200 bg-slate-50 text-slate-500'
                : isOnline
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {isOnline ? (
              <Wifi className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-rose-500" />
            )}
            {isChecking
              ? 'Memeriksa API...'
              : isOnline
                ? 'API Terhubung'
                : 'API Belum Aktif'}
          </span>

          {isOnline && databaseType && (
            <span
              title={
                typeof totalVendors === 'number'
                  ? `Database aktif: ${isPostgres ? 'PostgreSQL (Neon)' : 'SQLite Lokal'} (${totalVendors} vendor tersimpan)`
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                isPostgres
                  ? 'border-sky-200 bg-sky-50 text-sky-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <Database
                className={`h-3.5 w-3.5 ${isPostgres ? 'text-sky-600' : 'text-amber-600'}`}
              />
              {isPostgres ? 'PostgreSQL' : 'SQLite Lokal'}
              {typeof totalVendors === 'number' && (
                <span className="rounded-full bg-white/80 px-1.5 py-0.2 text-[10px] font-bold">
                  {totalVendors}
                </span>
              )}
            </span>
          )}

          <button
            type="button"
            onClick={onOpenAddVendor}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            Tambah Vendor
          </button>
        </div>
      </div>
    </header>
  )
}
