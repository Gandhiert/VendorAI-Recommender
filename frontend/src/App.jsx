import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  RefreshCw,
  Scale,
  SearchX,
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
import {
  checkBackendHealth,
  deleteSearchHistory,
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
  const [backendStatus, setBackendStatus] = useState('checking')
  const [databaseType, setDatabaseType] = useState(null)
  const [orchestratorMode, setOrchestratorMode] = useState(null)

  const [formState, setFormState] = useState(INITIAL_FORM_STATE)
  const [hasSearched, setHasSearched] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  // Riwayat pencarian tersimpan di Neon PostgreSQL
  const [historyItems, setHistoryItems] = useState([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [deletingHistoryId, setDeletingHistoryId] = useState(null)

  // Perbandingan vendor Top-3
  const [compareItems, setCompareItems] = useState([])
  const [isCompareOpen, setIsCompareOpen] = useState(false)

  // Toast notifikasi
  const [toast, setToast] = useState(null)
  const toastTimerRef = useRef(null)
  const resultsSectionRef = useRef(null)

  const showToast = useCallback((type, message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ type, message })
    toastTimerRef.current = setTimeout(() => setToast(null), 4000)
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

  const verifyHealth = useCallback(async () => {
    setBackendStatus('checking')
    try {
      const info = await checkBackendHealth()
      setBackendStatus('online')
      setDatabaseType(info.database_type || null)
      setOrchestratorMode(info.orchestrator_mode || info.mode || 'simulation')
      loadHistory()
    } catch {
      setBackendStatus('offline')
      setDatabaseType(null)
      setOrchestratorMode(null)
    }
  }, [loadHistory])

  useEffect(() => {
    let isMounted = true
    checkBackendHealth()
      .then((info) => {
        if (!isMounted) return
        setBackendStatus('online')
        setDatabaseType(info.database_type || null)
        setOrchestratorMode(info.orchestrator_mode || info.mode || 'simulation')
        return fetchSearchHistory()
      })
      .then((histRes) => {
        if (isMounted && histRes?.history) {
          setHistoryItems(histRes.history)
        }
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
    setHasSearched(false)
    setResult(null)
    setError(null)
    setCompareItems([])
    setIsCompareOpen(false)
  }

  const handleSubmitSearch = async () => {
    const payload = buildOrchestratorPayload(formState)
    if (!payload.product.keyword) return

    setHasSearched(true)
    setIsLoading(true)
    setError(null)
    setResult(null)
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
      setError(err.message || 'Gagal menjalankan pipeline rekomendasi AI.')
      if (err.isConnectionError) {
        setBackendStatus('offline')
      }
    } finally {
      setIsLoading(false)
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

    setFormState((prev) => ({
      ...prev,
      category: item.category || prod.category || 'sarung',
      keyword: item.keyword || prod.keyword || '',
      quantity: String(item.quantity || prod.quantity || 1),
      unit: item.unit || prod.unit || 'pcs',
      specifications: specRows,
      latitude: Number(loc.latitude ?? item.latitude ?? prev.latitude),
      longitude: Number(loc.longitude ?? item.longitude ?? prev.longitude),
      address_text: loc.address_text || item.address_text || prev.address_text,
      max_distance_km: String(item.max_distance_km || req.max_distance_km || 25),
      shippingEnabled: ship.enabled !== undefined ? Boolean(ship.enabled) : true,
      weightPerUnitGram: ship.weight_per_unit_gram
        ? String(ship.weight_per_unit_gram)
        : prev.weightPerUnitGram,
      itemValueIdr:
        ship.item_value_idr !== null && ship.item_value_idr !== undefined
          ? String(ship.item_value_idr)
          : prev.itemValueIdr,
    }))

    setHasSearched(true)
    setError(null)
    setCompareItems([])
    setIsCompareOpen(false)

    try {
      const cached = await fetchRecommendationById(item.request_id)
      setResult(cached)
      showToast('success', 'Hasil rekomendasi tersimpan dimuat secara instan dari database.')
      setTimeout(() => {
        resultsSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      }, 60)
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

  const vendors = result?.vendors || []

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        backendStatus={backendStatus}
        databaseType={databaseType}
        orchestratorMode={orchestratorMode}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-4 top-20 z-50 max-w-md">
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
          compareItems.length >= 2 ? 'pb-32' : 'pb-14'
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

        {/* Form Pengadaan + Peta Lokasi */}
        <ProcurementForm
          formState={formState}
          onChangeField={handleFieldChange}
          onChangeLocation={handleLocationChange}
          onApplyExample={handleApplyExample}
          onReset={handleResetForm}
          onSubmit={handleSubmitSearch}
          isLoading={isLoading}
        />

        {/* Riwayat Rekomendasi Tersimpan di Neon */}
        <SearchHistory
          historyItems={historyItems}
          isLoading={isLoadingHistory}
          deletingId={deletingHistoryId}
          onSelectHistory={handleSelectHistory}
          onDeleteHistory={handleDeleteHistory}
        />

        {/* Panduan Awal Sebelum Pencarian */}
        {!hasSearched && (
          <section className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/80 p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <Compass className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-bold text-slate-900">
              Siap Mencari Vendor Terbaik dengan Agentic AI
            </h3>
            <p className="mx-auto mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-500">
              Pilih salah satu tombol <strong>Contoh Cepat</strong> di atas atau tentukan
              kategori (<strong>Sarung</strong>, <strong>Handuk</strong>, atau{' '}
              <strong>Kardus</strong>), kata kunci, dan titik lokasi di peta, lalu klik{' '}
              <strong>Cari Rekomendasi Vendor AI</strong>.
            </p>
          </section>
        )}

        {/* Area Hasil Rekomendasi */}
        {hasSearched && (
          <section
            ref={resultsSectionRef}
            aria-label="Hasil Rekomendasi Vendor AI"
            className="mt-8 scroll-mt-24 space-y-5"
          >
            {/* Multi-Step Loading */}
            {isLoading && <PipelineLoading />}

            {/* Error State */}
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

            {/* Hasil Valid */}
            {!isLoading && !error && result && (
              <>
                <SummaryBanner result={result} />

                {vendors.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                      <SearchX className="h-6 w-6" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-slate-900">
                      Tidak Ada Vendor yang Memenuhi Kriteria
                    </h3>
                    <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-500">
                      {result.message} Coba perbesar <strong>Radius Maksimal</strong> atau
                      pindahkan titik lokasi pada peta.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                          Top-{vendors.length} Rekomendasi Vendor Terbaik
                        </h2>
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                          {vendors.length} vendor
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
                      {vendors.map((vendor) => (
                        <VendorCard
                          key={vendor.vendor_id}
                          vendor={vendor}
                          keyword={formState.keyword}
                          isSelectedForCompare={isVendorSelected(vendor.vendor_id)}
                          compareLimitReached={compareItems.length >= MAX_COMPARE_VENDORS}
                          onToggleCompare={handleToggleCompare}
                        />
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </section>
        )}
      </main>

      {/* Floating Compare Bar */}
      <CompareBar
        selectedItems={compareItems}
        onOpenCompare={() => setIsCompareOpen(true)}
        onRemoveItem={handleRemoveCompareById}
        onReset={handleResetCompare}
      />

      {/* Modal Perbandingan Top-3 Side-by-Side */}
      <CompareModal
        isOpen={isCompareOpen}
        items={compareItems}
        onClose={() => setIsCompareOpen(false)}
        onRemoveItem={handleRemoveCompareById}
      />
    </div>
  )
}
