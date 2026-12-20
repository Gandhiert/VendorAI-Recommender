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
    <header className="sticky top-0 z-30 border-b border-[#244339] bg-[#162C25]/97 text-[#F6F2EA] shadow-md shadow-[#162C25]/15 backdrop-blur-md">
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#286855] to-[#1B4A3C] text-[#F7E7C4] shadow-sm ring-1 ring-[#D4A853]/35">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#FAF7F0] sm:text-xl">
                VendorAI Recommender
              </h1>
              <p className="text-xs font-medium text-[#A4C0B6] sm:text-sm">
                Asisten Pengadaan Firaza &middot; Handuk, Sarung &amp; Kardus
              </p>
            </div>
          </div>

          {/* Status Badges (Tenang & Elegan) */}
          <div className="flex flex-wrap items-center gap-2">
            {isOnline && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  isLiveAI
                    ? 'border-[#3B7361] bg-[#1F3F35] text-[#CDE5DC]'
                    : 'border-[#7E6334] bg-[#362C1B] text-[#EED4A2]'
                }`}
              >
                {isLiveAI ? (
                  <Cpu className="h-3.5 w-3.5 text-[#7CC2A9]" />
                ) : (
                  <FlaskConical className="h-3.5 w-3.5 text-[#DFB56B]" />
                )}
                {isLiveAI ? 'AI Orchestrator Live' : 'Mode Simulasi'}
              </span>
            )}

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                isChecking
                  ? 'border-white/15 bg-white/5 text-[#B4C8C1]'
                  : isOnline
                    ? 'border-[#336455] bg-[#1B382F] text-[#C8E0D7]'
                    : 'border-[#804143] bg-[#3A1E20] text-[#F1B8BA]'
              }`}
            >
              {isOnline ? (
                <Wifi className="h-3.5 w-3.5 text-[#7CC2A9]" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-[#E58A8D]" />
              )}
              {isChecking
                ? 'Memeriksa API...'
                : isOnline
                  ? 'API Terhubung'
                  : 'API Belum Aktif'}
            </span>

            {isOnline && databaseType && (
              <span
                className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-xs font-semibold text-[#D6E2DC] sm:inline-flex"
                title="Database riwayat pencarian"
              >
                <Database className="h-3.5 w-3.5 text-[#D8B46A]" />
                {isPostgres ? 'Neon + MongoDB' : 'SQLite Lokal'}
              </span>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav
          aria-label="Navigasi Utama"
          className="mt-3 flex items-center gap-1.5 border-t border-white/10 pt-2.5"
        >
          <button
            type="button"
            onClick={() => onChangeTab('recommend')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === 'recommend'
                ? 'bg-[#F5EFE4] text-[#162C25] shadow-sm'
                : 'text-[#B8CFC6] hover:bg-white/10 hover:text-[#FAF7F0]'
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
                ? 'bg-[#F5EFE4] text-[#162C25] shadow-sm'
                : 'text-[#B8CFC6] hover:bg-white/10 hover:text-[#FAF7F0]'
            }`}
          >
            <Database className="h-4 w-4" />
            Database Vendor
            {typeof mongoVendorCount === 'number' && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  activeTab === 'database'
                    ? 'bg-[#162C25]/12 text-[#162C25]'
                    : 'bg-white/12 text-[#E5EFEA]'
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
