import {
  Building2,
  Cpu,
  Database,
  FlaskConical,
  Wifi,
  WifiOff,
} from 'lucide-react'

export default function Header({
  backendStatus,
  databaseType,
  orchestratorMode,
}) {
  const isOnline = backendStatus === 'online'
  const isChecking = backendStatus === 'checking'
  const isPostgres = databaseType === 'postgresql'
  const isLiveAI = orchestratorMode === 'live' || orchestratorMode === 'remote'

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-sm shadow-emerald-600/20">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              VendorAI Recommender
            </h1>
            <p className="text-xs font-medium text-slate-500 sm:text-sm">
              Asisten Pengadaan Firaza &middot; Agentic AI Pipeline (Handuk, Sarung &amp; Kardus)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOnline && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                isLiveAI
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
              title={
                isLiveAI
                  ? 'Terhubung langsung ke Agentic Orchestrator (MongoDB Atlas + Model ML + Enrichment)'
                  : 'Berjalan pada mode simulasi berformat identik sambil menunggu MONGODB_URI dikonfigurasi'
              }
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
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                isPostgres
                  ? 'border-sky-200 bg-sky-50 text-sky-800'
                  : 'border-slate-200 bg-slate-100 text-slate-700'
              }`}
              title={`Riwayat pencarian tersimpan di ${isPostgres ? 'Neon PostgreSQL' : 'SQLite Lokal'}`}
            >
              <Database
                className={`h-3.5 w-3.5 ${isPostgres ? 'text-sky-600' : 'text-slate-500'}`}
              />
              {isPostgres ? 'Neon PostgreSQL' : 'SQLite Lokal'}
            </span>
          )}
        </div>
      </div>
    </header>
  )
}
