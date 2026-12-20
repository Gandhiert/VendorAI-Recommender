import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Loader2,
  RefreshCw,
  Scale,
  SearchX,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react'
import CompareBar from './components/CompareBar'
import CompareModal from './components/CompareModal'
import Header from './components/Header'
import PipelineLoading from './components/PipelineLoading'
import ProcurementForm from './components/ProcurementForm'
import SearchHistory from './components/SearchHistory'
import SummaryBanner from './components/SummaryBanner'
import VendorCard from './components/VendorCard'
import VendorDatabasePage from './components/VendorDatabasePage'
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

export default function App() {
  const [activeTab, setActiveTab] = useState('recommend')
  const [backendStatus, setBackendStatus] = useState('checking')
  const [databaseType, setDatabaseType] = useState(null)
  const [orchestratorMode, setOrchestratorMode] = useState(null)
  const [mongoVendorCount, setMongoVendorCount] = useState(null)

  const [formState, setFormState] = useState(INITIAL_FORM_STATE)
  const [lastPayload, setLastPayload] = useState(null)

  // Alur 1: Rekomendasi Vendor Existing (MongoDB Atlas)
  const [hasSearched, setHasSearched] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  // Alur 2: Rekomendasi AI (Kandidat Baru Google Places via POST /api/v1/ai-discovery)
  const [hasDiscovered, setHasDiscovered] = useState(false)
  const [isLoadingDiscovery, setIsLoadingDiscovery] = useState(false)
  const [discoveryError, setDiscoveryError] = useState(null)
  const [discoveryResult, setDiscoveryResult] = useState(null)

  // Status tombol "+ Tambah ke Database" per vendor discovery
  const [savedVendorIds, setSavedVendorIds] = useState({})
  const [savingVendorId, setSavingVendorId] = useState(null)

  // Riwayat pencarian tersimpan di Neon PostgreSQL
  const [historyItems, setHistoryItems] = useState([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [deletingHistoryId, setDeletingHistoryId] = useState(null)

  // Perbandingan vendor Top-3 (bisa lintas existing & discovery)
  const [compareItems, setCompareItems] = useState([])
  const [isCompareOpen, setIsCompareOpen] = useState(false)

  // Toast notifikasi
  const [toast, setToast] = useState(null)
  const toastTimerRef = useRef(null)
  const resultsSectionRef = useRef(null)
  const discoverySectionRef = useRef(null)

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
      if (typeof res?.total_all === 'number') {
        setMongoVendorCount(res.total_all)
      }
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
      address_text:
        address_text !== undefined ? address_text : prev.address_text,
    }))
  }

  const handleApplyExample = (values) => {
    setFormState(values)
  }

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
  }

  // Alur 1: Rekomendasi Vendor Existing (MongoDB Atlas)
  const handleSubmitSearch = async () => {
    const payload = buildOrchestratorPayload(formState)
    if (!payload.product.keyword) return

    setLastPayload(payload)
    setHasSearched(true)
    setIsLoading(true)
    setError(null)
    setResult(null)

    // Reset sesi Rekomendasi AI & compare untuk pencarian baru
    setHasDiscovered(false)
    setDiscoveryResult(null)
    setDiscoveryError(null)
    setCompareItems([])
    setIsCompareOpen(false)

    setTimeout(() => {
      resultsSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }, 60)

    try {
      const response = await fetchOrchestratorRecommendations(payload)
      setResult(response)
      setBackendStatus('online')
      if (response.orchestrator_mode) {
        setOrchestratorMode(response.orchestrator_mode)
      }
      loadHistory()
    } catch (err) {
      setError(err.message || 'Gagal menjalankan rekomendasi vendor existing.')
      if (err.isConnectionError) {
        setBackendStatus('offline')
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Alur 2: Tombol "Rekomendasi AI" (Kandidat Baru via Google Places)
  const handleRunAiDiscovery = async () => {
    const payload = lastPayload || buildOrchestratorPayload(formState)
    if (!payload.product.keyword) return

    setHasDiscovered(true)
    setIsLoadingDiscovery(true)
    setDiscoveryError(null)
    setDiscoveryResult(null)

    setTimeout(() => {
      discoverySectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }, 60)

    try {
      const response = await fetchAiDiscovery(payload)
      setDiscoveryResult(response)
      setBackendStatus('online')
      if (response.orchestrator_mode) {
        setOrchestratorMode(response.orchestrator_mode)
      }
      loadHistory()
    } catch (err) {
      setDiscoveryError(
        err.message || 'Gagal menjalankan Rekomendasi AI (Google Places).'
      )
      if (err.isConnectionError) {
        setBackendStatus('offline')
      }
    } finally {
      setIsLoadingDiscovery(false)
    }
  }

  // Simpan kandidat dari hasil "Rekomendasi AI" langsung ke koleksi MongoDB `vendors`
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
      showToast(
        'success',
        `"${saved.nama_toko}" berhasil ditambahkan ke Database Vendor MongoDB!`
      )
    } catch (err) {
      if (err.status === 409) {
        setSavedVendorIds((prev) => ({ ...prev, [vid]: true }))
        showToast('success', `"${vendor.name}" sudah terdaftar di Database Vendor MongoDB.`)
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
    const specsObj = prod.specifications || {}
    const specRows = Object.entries(specsObj).map(([key, value]) => ({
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
        setTimeout(() => {
          discoverySectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          })
        }, 60)
      } else {
        setHasSearched(true)
        setError(null)
        setResult(cached)
        setTimeout(() => {
          resultsSectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          })
        }, 60)
      }
      showToast('success', 'Hasil rekomendasi tersimpan dimuat secara instan dari database.')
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

  const isVendorSelected = (vendorId) =>
    compareItems.some((v) => v.vendor_id === vendorId)

  const existingVendors = result?.vendors || []
  const discoveryVendors = discoveryResult?.vendors || []

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        backendStatus={backendStatus}
        databaseType={databaseType}
        orchestratorMode={orchestratorMode}
        mongoVendorCount={mongoVendorCount}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-4 top-28 z-50 max-w-md">
          <div
            role="status"
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-lg ${
              toast.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-950'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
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
        className={`mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 ${
          activeTab === 'recommend' && compareItems.length >= 2 ? 'pb-32' : 'pb-14'
        }`}
      >
        {/* Banner info jika backend offline */}
        {backendStatus === 'offline' && !error && (
          <div className="mb-5 flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-950 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">
                  Server backend FastAPI belum terdeteksi berjalan.
                </p>
                <p className="mt-0.5 text-xs text-amber-800">
                  Jalankan{' '}
                  <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                    uvicorn backend.main:app --reload --port 8000
                  </code>{' '}
                  atau periksa status deployment Railway Anda.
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

        {/* TAB 2: Database Vendor (CRUD MongoDB Atlas) */}
        {activeTab === 'database' ? (
          <VendorDatabasePage
            onCountChange={setMongoVendorCount}
            onNotify={showToast}
          />
        ) : (
          /* TAB 1: Rekomendasi Vendor Existing + Rekomendasi AI (Discovery) */
          <>
            <ProcurementForm
              formState={formState}
              onChangeField={handleFieldChange}
              onChangeLocation={handleLocationChange}
              onApplyExample={handleApplyExample}
              onReset={handleResetForm}
              onSubmit={handleSubmitSearch}
              isLoading={isLoading}
            />

            <SearchHistory
              historyItems={historyItems}
              isLoading={isLoadingHistory}
              deletingId={deletingHistoryId}
              onSelectHistory={handleSelectHistory}
              onDeleteHistory={handleDeleteHistory}
            />

            {!hasSearched && !hasDiscovered && (
              <section className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/80 p-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <Compass className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">
                  Siap Mencari Vendor Terbaik untuk Tim Pengadaan Firaza
                </h3>
                <p className="mx-auto mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-500">
                  Pilih salah satu <strong>Contoh Cepat</strong> di atas atau tentukan
                  kategori (<strong>Sarung</strong>, <strong>Handuk</strong>,{' '}
                  <strong>Kardus</strong>) dan lokasi di peta. Sistem akan menampilkan
                  rekomendasi <strong>Vendor Existing</strong> terlebih dahulu, lalu Anda
                  dapat menekan tombol <strong>Rekomendasi AI</strong> untuk mencari
                  kandidat vendor baru dari Google Places.
                </p>
              </section>
            )}

            {/* ALUR 1: Hasil Rekomendasi Vendor Existing */}
            {hasSearched && (
              <section
                ref={resultsSectionRef}
                aria-label="Hasil Rekomendasi Vendor Existing"
                className="mt-8 scroll-mt-28 space-y-5"
              >
                {isLoading && <PipelineLoading variant="recommendation" />}

                {!isLoading && error && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                        <AlertCircle className="h-5 w-5" />
                      </div>
                      <div className="flex-1">
                        <h3 className="text-base font-bold text-rose-950">
                          Gagal Memproses Rekomendasi Vendor
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-rose-800">
                          {error}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={handleSubmitSearch}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Coba Lagi
                          </button>
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-3 py-1.5 font-mono text-xs text-rose-900">
                            <Terminal className="h-3.5 w-3.5 text-rose-500" />
                            POST /api/v1/recommendations
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {!isLoading && !error && result && (
                  <>
                    <SummaryBanner result={result} />

                    {existingVendors.length === 0 ? (
                      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                          <SearchX className="h-6 w-6" />
                        </div>
                        <h3 className="mt-4 text-base font-bold text-slate-900">
                          Belum Ada Vendor Existing yang Cocok di Radius Ini
                        </h3>
                        <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-500">
                          {result.message} Gunakan tombol <strong>Rekomendasi AI</strong>{' '}
                          di bawah untuk mencari kandidat vendor baru di sekitar lokasi Anda
                          melalui Google Places.
                        </p>
                        <div className="mt-5 flex justify-center">
                          <button
                            type="button"
                            onClick={handleRunAiDiscovery}
                            disabled={isLoadingDiscovery}
                            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:opacity-60"
                          >
                            {isLoadingDiscovery ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Mencari Kandidat AI...
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-4 w-4" />
                                Rekomendasi AI
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                          <div className="flex items-center gap-2">
                            <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                              Rekomendasi Vendor Existing
                            </h2>
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                              Top {existingVendors.length}
                            </span>
                          </div>

                          {compareItems.length === 1 && (
                            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
                              <Scale className="h-3.5 w-3.5" />
                              1 vendor dipilih &mdash; pilih 1&ndash;2 vendor lagi untuk
                              membandingkan.
                            </div>
                          )}
                        </div>

                        <div className="space-y-4">
                          {existingVendors.map((vendor) => (
                            <VendorCard
                              key={vendor.vendor_id}
                              vendor={vendor}
                              keyword={formState.keyword}
                              isDiscovery={false}
                              isSelectedForCompare={isVendorSelected(vendor.vendor_id)}
                              compareLimitReached={
                                compareItems.length >= MAX_COMPARE_VENDORS
                              }
                              onToggleCompare={handleToggleCompare}
                            />
                          ))}
                        </div>

                        {/* CTA Tombol Baru: "Rekomendasi AI" (POST /api/v1/ai-discovery) */}
                        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-indigo-200/90 bg-gradient-to-r from-indigo-50/90 via-white to-teal-50/70 p-5 sm:flex-row sm:items-center">
                          <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                              <Sparkles className="h-5 w-5" />
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                                Ingin cari kandidat vendor lain di luar database existing?
                              </h3>
                              <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                                Klik <strong>Rekomendasi AI</strong> untuk mencari vendor
                                baru langsung dari Google Places, lengkap dengan opsi simpan
                                ke database MongoDB.
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={handleRunAiDiscovery}
                            disabled={isLoadingDiscovery}
                            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:opacity-60"
                          >
                            {isLoadingDiscovery ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Mencari Kandidat AI...
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-4 w-4" />
                                Rekomendasi AI
                              </>
                            )}
                          </button>
                        </div>
                      </>
                    )}
                  </>
                )}
              </section>
            )}

            {/* ALUR 2: Hasil Rekomendasi AI (Kandidat Baru dari Google Places) */}
            {hasDiscovered && (
              <section
                ref={discoverySectionRef}
                aria-label="Hasil Rekomendasi AI (Kandidat Baru)"
                className="mt-10 scroll-mt-28 space-y-5 border-t border-slate-200 pt-8"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                    <Sparkles className="h-3 w-3" />
                    AI Discovery &middot; Google Places
                  </span>
                  <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                    Hasil Rekomendasi AI (Kandidat Vendor Baru)
                  </h2>
                  {discoveryResult && !isLoadingDiscovery && (
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-800">
                      Top {discoveryVendors.length}
                    </span>
                  )}
                </div>

                {isLoadingDiscovery && <PipelineLoading variant="discovery" />}

                {!isLoadingDiscovery && discoveryError && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
                    <p className="font-bold text-rose-950">
                      Gagal Memuat Hasil Rekomendasi AI
                    </p>
                    <p className="mt-1">{discoveryError}</p>
                    <button
                      type="button"
                      onClick={handleRunAiDiscovery}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Coba Lagi
                    </button>
                  </div>
                )}

                {!isLoadingDiscovery && !discoveryError && discoveryResult && (
                  <>
                    <SummaryBanner result={discoveryResult} />

                    {discoveryVendors.length === 0 ? (
                      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
                        <p className="text-sm font-semibold text-slate-800">
                          Tidak ditemukan kandidat vendor baru di sekitar titik ini.
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {discoveryResult.message}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {discoveryVendors.map((vendor) => (
                          <VendorCard
                            key={vendor.vendor_id}
                            vendor={vendor}
                            keyword={formState.keyword}
                            isDiscovery={true}
                            isSavedToDb={Boolean(savedVendorIds[vendor.vendor_id])}
                            isSavingToDb={savingVendorId === vendor.vendor_id}
                            onSaveToDatabase={handleSaveDiscoveredVendorToDb}
                            isSelectedForCompare={isVendorSelected(vendor.vendor_id)}
                            compareLimitReached={
                              compareItems.length >= MAX_COMPARE_VENDORS
                            }
                            onToggleCompare={handleToggleCompare}
                          />
                        ))}
                      </div>
                    )}
                  </>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {/* Floating Compare Bar */}
      {activeTab === 'recommend' && (
        <CompareBar
          selectedItems={compareItems}
          onOpenCompare={() => setIsCompareOpen(true)}
          onRemoveItem={handleRemoveCompareById}
          onReset={handleResetCompare}
        />
      )}

      {/* Modal Perbandingan Side-by-Side */}
      <CompareModal
        isOpen={isCompareOpen}
        items={compareItems}
        onClose={() => setIsCompareOpen(false)}
        onRemoveItem={handleRemoveCompareById}
      />
    </div>
  )
}
