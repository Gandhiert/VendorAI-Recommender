import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Database,
  History,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  SearchX,
  Sparkles,
  Terminal,
  Trophy,
  X,
} from 'lucide-react'
import CompareBar from './components/CompareBar'
import CompareModal from './components/CompareModal'
import Header from './components/Header'
import PipelineLoading from './components/PipelineLoading'
import ProcurementWizard from './components/ProcurementWizard'
import SearchHistory from './components/SearchHistory'
import SummaryBanner from './components/SummaryBanner'
import VendorCard from './components/VendorCard'
import VendorDatabasePage from './components/VendorDatabasePage'
import VendorDetailDrawer from './components/VendorDetailDrawer'
import VendorTile from './components/VendorTile'
import {
  checkBackendHealth,
  createDbVendor,
  deleteSearchHistory,
  fetchAiDiscovery,
  fetchDbVendors,
  fetchOrchestratorRecommendations,
  fetchRecommendationById,
  fetchSearchHistory,
} from './services/api'
import { buildOrchestratorPayload } from './utils/formatters'

const INITIAL_FORM_STATE = {
  category: 'sarung',
  keyword: '',
  quantity: '50',
  unit: 'pcs',
  specifications: [],
  latitude: -7.2575,
  longitude: 112.7521,
  address_text: 'Surabaya, Jawa Timur',
  max_distance_km: '25',
  weightPresetId: 'balanced',
  shippingEnabled: true,
  weightPerUnitGram: '500',
  itemValueIdr: '200000',
}

const MAX_COMPARE_VENDORS = 3

const HOW_IT_WORKS = [
  {
    icon: Search,
    title: 'Isi kebutuhan',
    desc: 'Pilih kategori, kata kunci & jumlah — atau klik Contoh Cepat.',
  },
  {
    icon: MapPin,
    title: 'Tentukan lokasi',
    desc: 'Geser pin di peta & atur radius pencarian vendor.',
  },
  {
    icon: Cpu,
    title: 'AI bekerja',
    desc: 'Vector Search, kurasi ML, ranking CBF, ulasan AI & ongkir otomatis.',
  },
]

export default function App() {
  const [activeTab, setActiveTab] = useState('recommend')
  const [backendStatus, setBackendStatus] = useState('checking')
  const [databaseType, setDatabaseType] = useState(null)
  const [orchestratorMode, setOrchestratorMode] = useState(null)
  const [mongoVendorCount, setMongoVendorCount] = useState(null)

  const [formState, setFormState] = useState(INITIAL_FORM_STATE)
  const [lastPayload, setLastPayload] = useState(null)

  // Tab hasil di workspace kanan: existing | ai | history
  const [resultTab, setResultTab] = useState('existing')

  // Alur 1: Rekomendasi Vendor Existing
  const [hasSearched, setHasSearched] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  // Alur 2: Rekomendasi AI (Google Places)
  const [hasDiscovered, setHasDiscovered] = useState(false)
  const [isLoadingDiscovery, setIsLoadingDiscovery] = useState(false)
  const [discoveryError, setDiscoveryError] = useState(null)
  const [discoveryResult, setDiscoveryResult] = useState(null)

  const [savedVendorIds, setSavedVendorIds] = useState({})
  const [savingVendorId, setSavingVendorId] = useState(null)

  const [historyItems, setHistoryItems] = useState([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [deletingHistoryId, setDeletingHistoryId] = useState(null)

  const [compareItems, setCompareItems] = useState([])
  const [isCompareOpen, setIsCompareOpen] = useState(false)

  // Drawer detail vendor: { list: 'existing' | 'ai', index }
  const [drawer, setDrawer] = useState(null)

  const [toast, setToast] = useState(null)
  const toastTimerRef = useRef(null)
  const workspaceRef = useRef(null)

  const showToast = useCallback((type, message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ type, message })
    toastTimerRef.current = setTimeout(() => setToast(null), 4500)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const scrollToWorkspaceOnMobile = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setTimeout(() => {
        workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 60)
    }
  }

  const loadHistory = useCallback(async () => {
    setIsLoadingHistory(true)
    try {
      const res = await fetchSearchHistory()
      setHistoryItems(res.history || [])
    } catch {
      // Abaikan jika backend belum aktif
    } finally {
      setIsLoadingHistory(false)
    }
  }, [])

  const refreshMongoCount = useCallback(async () => {
    try {
      const res = await fetchDbVendors({ limit: 1 })
      if (typeof res?.total_all === 'number') setMongoVendorCount(res.total_all)
    } catch {
      // Abaikan
    }
  }, [])

  const verifyHealth = useCallback(async () => {
    setBackendStatus('checking')
    try {
      const info = await checkBackendHealth()
      setBackendStatus('online')
      setDatabaseType(info.database_type || null)
      setOrchestratorMode(info.orchestrator_mode || info.mode || 'simulation')
      loadHistory()
      refreshMongoCount()
    } catch {
      setBackendStatus('offline')
      setDatabaseType(null)
      setOrchestratorMode(null)
    }
  }, [loadHistory, refreshMongoCount])

  useEffect(() => {
    let isMounted = true
    checkBackendHealth()
      .then((info) => {
        if (!isMounted) return
        setBackendStatus('online')
        setDatabaseType(info.database_type || null)
        setOrchestratorMode(info.orchestrator_mode || info.mode || 'simulation')
        return Promise.all([fetchSearchHistory(), fetchDbVendors({ limit: 1 })])
      })
      .then((results) => {
        if (!isMounted || !results) return
        const [histRes, dbRes] = results
        if (histRes?.history) setHistoryItems(histRes.history)
        if (typeof dbRes?.total_all === 'number') setMongoVendorCount(dbRes.total_all)
      })
      .catch(() => {
        if (isMounted) setBackendStatus('offline')
      })
    return () => {
      isMounted = false
    }
  }, [])

  const handleFieldChange = (field, value) => {
    setFormState((prev) => ({ ...prev, [field]: value }))
  }

  const handleLocationChange = ({ latitude, longitude, address_text }) => {
    setFormState((prev) => ({
      ...prev,
      latitude,
      longitude,
      address_text: address_text !== undefined ? address_text : prev.address_text,
    }))
  }

  const handleApplyExample = (values) => setFormState(values)

  const handleResetForm = () => {
    setFormState(INITIAL_FORM_STATE)
    setLastPayload(null)
    setHasSearched(false)
    setResult(null)
    setError(null)
    setHasDiscovered(false)
    setDiscoveryResult(null)
    setDiscoveryError(null)
    setCompareItems([])
    setIsCompareOpen(false)
    setResultTab('existing')
  }

  const validateFormQuantity = () => {
    const raw = String(formState.quantity ?? '').trim()
    const num = raw === '' ? Number.NaN : Number(raw)
    if (raw === '' || !Number.isInteger(num) || num < 1) {
      const msg =
        num < 0
          ? 'Kuantitas barang tidak boleh bernilai negatif. Pencarian vendor tidak dapat dilakukan.'
          : num === 0
            ? 'Kuantitas barang tidak boleh 0 (minimal 1). Pencarian vendor tidak dapat dilakukan.'
            : 'Kuantitas barang wajib diisi bilangan bulat minimal 1.'
      showToast('error', msg)
      return false
    }
    return true
  }

  // Alur 1: Rekomendasi Vendor Existing
  const handleSubmitSearch = async () => {
    if (!validateFormQuantity()) return
    const payload = buildOrchestratorPayload(formState)
    if (!payload.product.keyword) return

    setLastPayload(payload)
    setHasSearched(true)
    setIsLoading(true)
    setError(null)
    setResult(null)
    setHasDiscovered(false)
    setDiscoveryResult(null)
    setDiscoveryError(null)
    setCompareItems([])
    setIsCompareOpen(false)
    setResultTab('existing')
    scrollToWorkspaceOnMobile()

    try {
      const response = await fetchOrchestratorRecommendations(payload)
      setResult(response)
      setBackendStatus('online')
      if (response.orchestrator_mode) setOrchestratorMode(response.orchestrator_mode)
      loadHistory()
    } catch (err) {
      setError(err.message || 'Gagal menjalankan rekomendasi vendor existing.')
      if (err.isConnectionError) setBackendStatus('offline')
    } finally {
      setIsLoading(false)
    }
  }

  // Alur 2: Rekomendasi AI
  const handleRunAiDiscovery = async () => {
    if (!lastPayload && !validateFormQuantity()) return
    const payload = lastPayload || buildOrchestratorPayload(formState)
    if (!payload.product.keyword) {
      showToast('error', 'Isi kata kunci produk terlebih dahulu di panel kiri.')
      return
    }

    setResultTab('ai')
    setHasDiscovered(true)
    setIsLoadingDiscovery(true)
    setDiscoveryError(null)
    setDiscoveryResult(null)
    scrollToWorkspaceOnMobile()

    try {
      const response = await fetchAiDiscovery(payload)
      setDiscoveryResult(response)
      setBackendStatus('online')
      if (response.orchestrator_mode) setOrchestratorMode(response.orchestrator_mode)
      loadHistory()
    } catch (err) {
      setDiscoveryError(err.message || 'Gagal menjalankan Rekomendasi AI (Google Places).')
      if (err.isConnectionError) setBackendStatus('offline')
    } finally {
      setIsLoadingDiscovery(false)
    }
  }

  const handleSaveDiscoveredVendorToDb = async (vendor) => {
    const vid = vendor.vendor_id
    const record = vendor.vendor_record
    if (!record) {
      showToast('error', 'Data vendor_record tidak tersedia untuk disimpan.')
      return
    }
    setSavingVendorId(vid)
    try {
      const saved = await createDbVendor({
        ...record,
        source: 'google_places',
        origin_source: 'google_places',
      })
      setSavedVendorIds((prev) => ({ ...prev, [vid]: true }))
      setMongoVendorCount((prev) => (typeof prev === 'number' ? prev + 1 : prev))
      showToast('success', `"${saved.nama_toko}" berhasil ditambahkan ke Database Vendor!`)
    } catch (err) {
      if (err.status === 409) {
        setSavedVendorIds((prev) => ({ ...prev, [vid]: true }))
        showToast(
          'error',
          err.message ||
            `Data duplikat ditolak: "${vendor.name}" sudah terdaftar di Database Vendor.`
        )
      } else {
        showToast('error', err.message || 'Gagal menyimpan vendor ke MongoDB.')
      }
    } finally {
      setSavingVendorId(null)
    }
  }

  const handleSelectHistory = async (item) => {
    const req = item.request_payload || {}
    const prod = req.product || {}
    const loc = req.user_location || {}
    const ship = req.shipping || {}
    const specRows = Object.entries(prod.specifications || {}).map(([key, value]) => ({
      key,
      value: String(value),
    }))

    const nextForm = {
      ...formState,
      category: item.category || prod.category || 'sarung',
      keyword: item.keyword || prod.keyword || '',
      quantity: String(item.quantity || prod.quantity || 1),
      unit: item.unit || prod.unit || 'pcs',
      specifications: specRows,
      latitude: Number(loc.latitude ?? item.latitude ?? formState.latitude),
      longitude: Number(loc.longitude ?? item.longitude ?? formState.longitude),
      address_text: loc.address_text || item.address_text || formState.address_text,
      max_distance_km: String(item.max_distance_km || req.max_distance_km || 25),
      shippingEnabled: ship.enabled !== undefined ? Boolean(ship.enabled) : true,
      weightPerUnitGram: ship.weight_per_unit_gram
        ? String(ship.weight_per_unit_gram)
        : formState.weightPerUnitGram,
      itemValueIdr:
        ship.item_value_idr !== null && ship.item_value_idr !== undefined
          ? String(ship.item_value_idr)
          : formState.itemValueIdr,
    }
    setFormState(nextForm)
    setLastPayload(buildOrchestratorPayload(nextForm))
    setCompareItems([])
    setIsCompareOpen(false)

    const isDiscoveryItem = String(item.mode || '').includes('ai_discovery')

    try {
      const cached = await fetchRecommendationById(item.request_id)
      if (isDiscoveryItem) {
        setHasDiscovered(true)
        setDiscoveryError(null)
        setDiscoveryResult(cached)
        setResultTab('ai')
      } else {
        setHasSearched(true)
        setError(null)
        setResult(cached)
        setResultTab('existing')
      }
      showToast('success', 'Hasil rekomendasi tersimpan dimuat secara instan.')
    } catch (err) {
      showToast('error', err.message || 'Gagal membuka riwayat tersimpan.')
    }
  }

  const handleDeleteHistory = async (historyId) => {
    setDeletingHistoryId(historyId)
    try {
      await deleteSearchHistory(historyId)
      setHistoryItems((prev) => prev.filter((item) => item.id !== historyId))
      showToast('success', 'Riwayat pencarian berhasil dihapus.')
    } catch (err) {
      showToast('error', err.message || 'Gagal menghapus riwayat.')
    } finally {
      setDeletingHistoryId(null)
    }
  }

  const handleToggleCompare = (vendor) => {
    const targetId = vendor.vendor_id
    setCompareItems((prev) => {
      const exists = prev.some((v) => v.vendor_id === targetId)
      if (exists) {
        const updated = prev.filter((v) => v.vendor_id !== targetId)
        if (updated.length < 2) setIsCompareOpen(false)
        return updated
      }
      if (prev.length >= MAX_COMPARE_VENDORS) return prev
      return [...prev, vendor]
    })
  }

  const handleRemoveCompareById = (vendorId) => {
    setCompareItems((prev) => {
      const updated = prev.filter((v) => v.vendor_id !== vendorId)
      if (updated.length < 2) setIsCompareOpen(false)
      return updated
    })
  }

  const handleResetCompare = () => {
    setCompareItems([])
    setIsCompareOpen(false)
  }

  const isVendorSelected = (vendorId) => compareItems.some((v) => v.vendor_id === vendorId)

  const existingVendors = result?.vendors || []
  const discoveryVendors = discoveryResult?.vendors || []

  const drawerVendors = drawer?.list === 'ai' ? discoveryVendors : existingVendors
  const closeDrawer = useCallback(() => setDrawer(null), [])
  const navigateDrawer = useCallback(
    (index) => setDrawer((prev) => (prev ? { ...prev, index } : prev)),
    []
  )

  const renderDrawerCard = (vendor) => {
    const isAi = drawer?.list === 'ai'
    return (
      <VendorCard
        vendor={vendor}
        keyword={formState.keyword}
        isDiscovery={isAi}
        isSavedToDb={Boolean(savedVendorIds[vendor.vendor_id])}
        isSavingToDb={savingVendorId === vendor.vendor_id}
        onSaveToDatabase={isAi ? handleSaveDiscoveredVendorToDb : undefined}
        isSelectedForCompare={isVendorSelected(vendor.vendor_id)}
        compareLimitReached={compareItems.length >= MAX_COMPARE_VENDORS}
        onToggleCompare={handleToggleCompare}
      />
    )
  }

  const renderTiles = (vendors, listKey) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
      {vendors.map((vendor, idx) => (
        <VendorTile
          key={vendor.vendor_id}
          vendor={vendor}
          index={idx}
          isDiscovery={listKey === 'ai'}
          isSelectedForCompare={isVendorSelected(vendor.vendor_id)}
          compareLimitReached={compareItems.length >= MAX_COMPARE_VENDORS}
          onToggleCompare={handleToggleCompare}
          onOpenDetail={() => setDrawer({ list: listKey, index: idx })}
          isSavedToDb={Boolean(savedVendorIds[vendor.vendor_id])}
          isSavingToDb={savingVendorId === vendor.vendor_id}
          onSaveToDatabase={listKey === 'ai' ? handleSaveDiscoveredVendorToDb : undefined}
        />
      ))}
    </div>
  )

  const RESULT_TABS = [
    {
      id: 'existing',
      label: 'Vendor Existing',
      icon: Database,
      count: result ? existingVendors.length : null,
      loading: isLoading,
      activeClass: 'bg-[#1E5645] text-[#FAF7F0] shadow-sm',
      badgeActiveClass: 'bg-white/20 text-[#FAF7F0]',
      dotClass: 'bg-[#7CC2A9]',
    },
    {
      id: 'ai',
      label: 'Rekomendasi AI',
      icon: Sparkles,
      count: discoveryResult ? discoveryVendors.length : null,
      loading: isLoadingDiscovery,
      activeClass: 'bg-[#2E3E5C] text-[#F5F7FB] shadow-sm',
      badgeActiveClass: 'bg-white/20 text-[#F5F7FB]',
      dotClass: 'bg-[#A6BAE0]',
    },
    {
      id: 'history',
      label: 'Riwayat',
      icon: History,
      count: historyItems.length || null,
      loading: false,
      activeClass: 'bg-[#162C25] text-[#FAF7F0] shadow-sm',
      badgeActiveClass: 'bg-white/20 text-[#FAF7F0]',
      dotClass: 'bg-[#D8B46A]',
    },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#ECE7DF] via-[#E8E2D8] to-[#E2DBD0] text-[#1D2421]">
      <Header
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        backendStatus={backendStatus}
        databaseType={databaseType}
        orchestratorMode={orchestratorMode}
        mongoVendorCount={mongoVendorCount}
      />

      {toast && (
        <div className="fixed right-4 top-28 z-[60] max-w-md animate-fade-up">
          <div
            role="status"
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-lg ${
              toast.type === 'error'
                ? 'border-[#D9A7A8] bg-[#F7E7E7] text-[#6E2628]'
                : 'border-[#B4D1C2] bg-[#E5F0EA] text-[#173D30]'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#A63D40]" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1E5645]" />
            )}
            <span className="flex-1 text-xs font-medium leading-relaxed sm:text-sm">
              {toast.message}
            </span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Tutup notifikasi"
              className="rounded p-0.5 opacity-60 transition hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main
        className={`mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 ${
          activeTab === 'recommend' && compareItems.length >= 2 ? 'pb-32' : 'pb-10'
        }`}
      >
        {backendStatus === 'offline' && (
          <div className="mb-5 flex animate-fade-up flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-950 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">Server backend FastAPI belum terdeteksi berjalan.</p>
                <p className="mt-0.5 text-xs text-amber-800">
                  Jalankan{' '}
                  <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                    uvicorn backend.main:app --reload --port 8000
                  </code>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={verifyHealth}
              className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Cek Ulang
            </button>
          </div>
        )}

        {activeTab === 'database' ? (
          <div className="animate-fade-in">
            <VendorDatabasePage onCountChange={setMongoVendorCount} onNotify={showToast} />
          </div>
        ) : (
          <div className="grid animate-fade-in grid-cols-1 gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
            {/* PANEL KIRI: Wizard (sticky di desktop) */}
            <aside className="lg:sticky lg:top-[132px] lg:h-[calc(100vh-148px)]">
              <ProcurementWizard
                formState={formState}
                onChangeField={handleFieldChange}
                onChangeLocation={handleLocationChange}
                onApplyExample={handleApplyExample}
                onReset={handleResetForm}
                onSubmit={handleSubmitSearch}
                onValidationError={(msg) => showToast('error', msg)}
                isLoading={isLoading}
              />
            </aside>

            {/* WORKSPACE KANAN: Tab hasil */}
            <section ref={workspaceRef} className="min-w-0 scroll-mt-32">
              {/* Segmented Tabs */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-2xl border border-[#D4CCBD] bg-[#F4EFE6] p-1 shadow-sm">
                  {RESULT_TABS.map((tab) => {
                    const Icon = tab.icon
                    const isActive = resultTab === tab.id
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setResultTab(tab.id)}
                        className={`relative inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all duration-200 sm:px-4 sm:text-sm ${
                          isActive
                            ? tab.activeClass
                            : 'text-[#59625D] hover:bg-[#EAE4D9] hover:text-[#1D2421]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="hidden sm:inline">{tab.label}</span>
                        {tab.loading ? (
                          <span className="relative flex h-2 w-2">
                            <span
                              className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${tab.dotClass}`}
                            />
                            <span
                              className={`relative inline-flex h-2 w-2 rounded-full ${tab.dotClass}`}
                            />
                          </span>
                        ) : (
                          tab.count !== null && (
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                isActive
                                  ? tab.badgeActiveClass
                                  : 'bg-[#E3DDD0] text-[#4C5550]'
                              }`}
                            >
                              {tab.count}
                            </span>
                          )
                        )}
                      </button>
                    )
                  })}
                </div>

                {compareItems.length === 1 && (
                  <span className="animate-fade-in rounded-xl border border-[#BBD4C8] bg-[#E5EFEA] px-3 py-1.5 text-xs font-medium text-[#184839]">
                    1 vendor dipilih — pilih 1–2 lagi untuk membandingkan
                  </span>
                )}
              </div>

              {/* TAB: Vendor Existing */}
              {resultTab === 'existing' && (
                <div key="tab-existing" className="animate-fade-up space-y-4">
                  {!hasSearched && (
                    <div className="overflow-hidden rounded-3xl border border-[#D4CCBD] bg-[#FAF7F2] shadow-sm">
                      <div className="relative bg-gradient-to-br from-[#162C25] via-[#1D3E34] to-[#244E41] px-6 py-10 text-[#FAF7F0] sm:px-10">
                        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-[#D8B46A]/15 blur-2xl" />
                        <div className="pointer-events-none absolute -bottom-16 left-10 h-40 w-40 rounded-full bg-[#68A891]/15 blur-2xl" />
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D8B46A]/35 bg-white/10 px-3 py-1 text-xs font-semibold text-[#EFE0BE] backdrop-blur">
                          <Sparkles className="h-3.5 w-3.5 text-[#DEC07A]" />
                          Asisten Pengadaan Firaza
                        </span>
                        <h2 className="mt-4 max-w-xl text-2xl font-extrabold leading-tight sm:text-3xl">
                          Temukan vendor Handuk, Sarung & Kardus terbaik dalam hitungan detik.
                        </h2>
                        <p className="mt-2 max-w-lg text-sm text-[#C3D8D0]">
                          Isi panel di sebelah kiri, lalu AI akan memilih Top 3 vendor lengkap
                          dengan ulasan, kontak, dan ongkir.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-3">
                        {HOW_IT_WORKS.map((item, idx) => {
                          const Icon = item.icon
                          return (
                            <div
                              key={item.title}
                              style={{ animationDelay: `${150 + idx * 100}ms` }}
                              className="animate-fade-up rounded-2xl border border-[#E2DBCE] bg-[#F1ECE2] p-4"
                            >
                              <div className="flex items-center gap-2">
                                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1E5645] text-xs font-bold text-[#FAF7F0]">
                                  {idx + 1}
                                </span>
                                <Icon className="h-4 w-4 text-[#1E5645]" />
                              </div>
                              <p className="mt-2.5 text-sm font-bold text-[#1D2421]">
                                {item.title}
                              </p>
                              <p className="mt-0.5 text-xs leading-relaxed text-[#5C645F]">
                                {item.desc}
                              </p>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {isLoading && <PipelineLoading variant="recommendation" />}

                  {!isLoading && error && (
                    <ErrorPanel
                      title="Gagal Memproses Rekomendasi Vendor"
                      message={error}
                      endpoint="POST /api/v1/recommendations"
                      onRetry={handleSubmitSearch}
                    />
                  )}

                  {!isLoading && !error && result && (
                    <>
                      <SummaryBanner result={result} />

                      {existingVendors.length === 0 ? (
                        <EmptyPanel
                          title="Belum Ada Vendor Existing yang Cocok"
                          message={result.message}
                          actionLabel="Coba Rekomendasi AI"
                          onAction={handleRunAiDiscovery}
                          isBusy={isLoadingDiscovery}
                        />
                      ) : (
                        <>
                          {renderTiles(existingVendors, 'existing')}
                          <DiscoveryCta
                            onClick={handleRunAiDiscovery}
                            isBusy={isLoadingDiscovery}
                            hasResult={Boolean(discoveryResult)}
                            onOpenResult={() => setResultTab('ai')}
                          />
                        </>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* TAB: Rekomendasi AI */}
              {resultTab === 'ai' && (
                <div key="tab-ai" className="animate-fade-up space-y-4">
                  {!hasDiscovered && (
                    <div className="relative overflow-hidden rounded-3xl border border-[#344668] bg-gradient-to-br from-[#23314A] via-[#2C3D5C] to-[#1D293E] p-8 text-[#F4F6FA] shadow-sm sm:p-10">
                      <div className="pointer-events-none absolute -right-8 -top-8 h-44 w-44 rounded-full bg-[#D8B46A]/15 blur-2xl" />
                      <Sparkles className="h-8 w-8 text-[#DEC07A]" />
                      <h2 className="mt-3 text-xl font-extrabold sm:text-2xl">
                        Cari kandidat vendor baru di luar database
                      </h2>
                      <p className="mt-1.5 max-w-lg text-sm text-[#C7D1E2]">
                        AI akan menelusuri Google Places di sekitar lokasi Anda, menyaring dengan
                        model kurasi, lalu menampilkan Top 3 kandidat yang bisa langsung disimpan
                        ke Database Vendor.
                      </p>
                      <button
                        type="button"
                        onClick={handleRunAiDiscovery}
                        disabled={isLoadingDiscovery || !formState.keyword.trim()}
                        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#F5EFE4] px-5 py-2.5 text-sm font-bold text-[#1D293E] shadow-lg transition hover:-translate-y-0.5 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Sparkles className="h-4 w-4 text-[#B88227]" />
                        Jalankan Rekomendasi AI
                      </button>
                      {!formState.keyword.trim() && (
                        <p className="mt-2 text-xs text-[#A9B7CE]">
                          Isi kata kunci produk di panel kiri terlebih dahulu.
                        </p>
                      )}
                    </div>
                  )}

                  {isLoadingDiscovery && <PipelineLoading variant="discovery" />}

                  {!isLoadingDiscovery && discoveryError && (
                    <ErrorPanel
                      title="Gagal Memuat Rekomendasi AI"
                      message={discoveryError}
                      endpoint="POST /api/v1/ai-discovery"
                      onRetry={handleRunAiDiscovery}
                    />
                  )}

                  {!isLoadingDiscovery && !discoveryError && discoveryResult && (
                    <>
                      <SummaryBanner result={discoveryResult} />
                      {discoveryVendors.length === 0 ? (
                        <EmptyPanel
                          title="Tidak ditemukan kandidat vendor baru di sekitar titik ini"
                          message="Coba perbesar radius atau pindahkan pin lokasi di panel kiri."
                          actionLabel="Coba Lagi"
                          onAction={handleRunAiDiscovery}
                          isBusy={isLoadingDiscovery}
                        />
                      ) : (
                        renderTiles(discoveryVendors, 'ai')
                      )}
                    </>
                  )}
                </div>
              )}

              {/* TAB: Riwayat */}
              {resultTab === 'history' && (
                <div key="tab-history" className="animate-fade-up">
                  {!isLoadingHistory && historyItems.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                      <History className="mx-auto h-8 w-8 text-slate-300" />
                      <p className="mt-3 text-sm font-semibold text-slate-700">
                        Belum ada riwayat pencarian
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Setiap pencarian akan tersimpan otomatis di sini.
                      </p>
                    </div>
                  ) : (
                    <SearchHistory
                      historyItems={historyItems}
                      isLoading={isLoadingHistory}
                      deletingId={deletingHistoryId}
                      onSelectHistory={handleSelectHistory}
                      onDeleteHistory={handleDeleteHistory}
                    />
                  )}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {activeTab === 'recommend' && (
        <CompareBar
          selectedItems={compareItems}
          onOpenCompare={() => setIsCompareOpen(true)}
          onRemoveItem={handleRemoveCompareById}
          onReset={handleResetCompare}
        />
      )}

      <CompareModal
        isOpen={isCompareOpen}
        items={compareItems}
        onClose={() => setIsCompareOpen(false)}
        onRemoveItem={handleRemoveCompareById}
      />

      <VendorDetailDrawer
        isOpen={Boolean(drawer)}
        vendors={drawerVendors}
        activeIndex={drawer?.index ?? 0}
        title={drawer?.list === 'ai' ? 'Rekomendasi AI · Kandidat Baru' : 'Vendor Existing'}
        onClose={closeDrawer}
        onNavigate={navigateDrawer}
        renderCard={renderDrawerCard}
      />
    </div>
  )
}

function ErrorPanel({ title, message, endpoint, onRetry }) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
          <AlertCircle className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h3 className="text-base font-bold text-rose-950">{title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-rose-800">{message}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Coba Lagi
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-3 py-1.5 font-mono text-xs text-rose-900">
              <Terminal className="h-3.5 w-3.5 text-rose-500" />
              {endpoint}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function EmptyPanel({ title, message, actionLabel, onAction, isBusy }) {
  return (
    <div className="rounded-2xl border border-[#D8D1C4] bg-[#FAF7F2] p-8 text-center shadow-sm">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ECE6DA] text-[#5C645F]">
        <SearchX className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-bold text-[#1D2421]">{title}</h3>
      {message && <p className="mx-auto mt-1.5 max-w-lg text-sm text-[#5C645F]">{message}</p>}
      <button
        type="button"
        onClick={onAction}
        disabled={isBusy}
        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#2E3E5C] px-5 py-2.5 text-sm font-semibold text-[#F4F6FA] shadow-sm transition hover:bg-[#233048] disabled:opacity-60"
      >
        {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        {actionLabel}
      </button>
    </div>
  )
}

function DiscoveryCta({ onClick, isBusy, hasResult, onOpenResult }) {
  return (
    <div
      style={{ animationDelay: '320ms' }}
      className="flex animate-fade-up flex-col items-start justify-between gap-4 rounded-2xl border border-[#CBD3E0] bg-gradient-to-r from-[#E9EEF5] via-[#F6F3EC] to-[#EFEAE0] p-5 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2E3E5C] text-[#E9CF90] shadow-sm">
          <Trophy className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[#1D2421] sm:text-base">
            Kurang cocok? Cari kandidat vendor baru
          </h3>
          <p className="mt-0.5 text-xs text-[#555E59] sm:text-sm">
            Rekomendasi AI menelusuri Google Places dan hasilnya bisa langsung disimpan ke
            Database Vendor.
          </p>
        </div>
      </div>
      {hasResult ? (
        <button
          type="button"
          onClick={onOpenResult}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#2E3E5C]/30 bg-[#FAF7F2] px-5 py-2.5 text-sm font-semibold text-[#2E3E5C] transition hover:bg-[#EDF1F7]"
        >
          <Sparkles className="h-4 w-4" />
          Lihat Hasil Rekomendasi AI
        </button>
      ) : (
        <button
          type="button"
          onClick={onClick}
          disabled={isBusy}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#2E3E5C] px-5 py-2.5 text-sm font-semibold text-[#F4F6FA] shadow-sm shadow-[#2E3E5C]/20 transition hover:-translate-y-0.5 hover:bg-[#233048] disabled:opacity-60"
        >
          {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Rekomendasi AI
        </button>
      )}
    </div>
  )
}
