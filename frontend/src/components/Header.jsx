import {
  Building2,
  Compass,
  Cpu,
  Database,
  FlaskConical,
  Wifi,
  WifiOff,
} from 'lucide-react'

export default function Header({
  activeTab,
  onChangeTab,
  backendStatus,
  databaseType,
  orchestratorMode,
  mongoVendorCount,
}) {
  const isOnline = backendStatus === 'online'
  const isChecking = backendStatus === 'checking'
  const isPostgres = databaseType === 'postgresql'
  const isLiveAI = orchestratorMode === 'live' || orchestratorMode === 'remote'

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-sm shadow-emerald-600/20">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                VendorAI Recommender
              </h1>
              <p className="text-xs font-medium text-slate-500 sm:text-sm">
                Asisten Pengadaan Firaza &middot; Handuk, Sarung &amp; Kardus
              </p>
            </div>
          </div>

          {/* Status Badges */}
          <div className="flex flex-wrap items-center gap-2">
            {isOnline && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  isLiveAI
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {isLiveAI ? (
                  <Cpu className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <FlaskConical className="h-3.5 w-3.5 text-amber-600" />
                )}
                {isLiveAI ? 'AI Orchestrator Live' : 'Mode Simulasi'}
              </span>
            )}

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
                className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold sm:inline-flex ${
                  isPostgres
                    ? 'border-sky-200 bg-sky-50 text-sky-800'
                    : 'border-slate-200 bg-slate-100 text-slate-700'
                }`}
                title="Database riwayat pencarian"
              >
                <Database
                  className={`h-3.5 w-3.5 ${isPostgres ? 'text-sky-600' : 'text-slate-500'}`}
                />
                {isPostgres ? 'Neon + MongoDB' : 'SQLite Lokal'}
              </span>
            )}
          </div>
        </div>

        {/* Navigation Tabs: Rekomendasi Vendor vs Database Vendor */}
        <nav
          aria-label="Navigasi Utama"
          className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-2.5"
        >
          <button
            type="button"
            onClick={() => onChangeTab('recommend')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === 'recommend'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Compass className="h-4 w-4" />
            Rekomendasi Vendor
          </button>

          <button
            type="button"
            onClick={() => onChangeTab('database')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === 'database'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Database className="h-4 w-4" />
            Database Vendor
            {typeof mongoVendorCount === 'number' && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  activeTab === 'database'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {mongoVendorCount}
              </span>
            )}
          </button>
        </nav>
      </div>
    </header>
  )
}
