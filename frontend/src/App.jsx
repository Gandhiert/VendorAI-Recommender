import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Info,
  Loader2,
  RefreshCw,
  Scale,
  SearchX,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react'
import AddVendorModal from './components/AddVendorModal'
import CompareBar from './components/CompareBar'
import CompareModal from './components/CompareModal'
import ExplanationDrawer from './components/ExplanationDrawer'
import Header from './components/Header'
import ProcurementForm from './components/ProcurementForm'
import SearchHistory from './components/SearchHistory'
import VendorCard from './components/VendorCard'
import VendorSkeleton from './components/VendorSkeleton'
import {
  checkBackendHealth,
  deleteSearchHistory,
  discoverNewVendors,
  fetchRecommendations,
  fetchSearchHistory,
  generateVendorExplanation,
  updateVendorStatus,
} from './services/api'
import { buildRecommendationPayload } from './utils/formatters'

const INITIAL_FORM_STATE = {
  kebutuhan_teks: '',
  kategori: 'Semua',
  budget_maksimal: '',
  max_lead_time_hari: '',
  jumlah_kebutuhan: '',
}

const MAX_COMPARE_VENDORS = 3

export default function App() {
  const [backendStatus, setBackendStatus] = useState('checking')
  const [databaseType, setDatabaseType] = useState(null)
  const [totalVendors, setTotalVendors] = useState(null)

  const [formState, setFormState] = useState(INITIAL_FORM_STATE)
  const [lastPayload, setLastPayload] = useState(null)

  // State rekomendasi vendor existing
  const [hasSearched, setHasSearched] = useState(false)
  const [isLoadingRecs, setIsLoadingRecs] = useState(false)
  const [recError, setRecError] = useState(null)
  const [recData, setRecData] = useState(null)

  // State pencarian kandidat vendor baru
  const [hasDiscovered, setHasDiscovered] = useState(false)
  const [isLoadingDiscover, setIsLoadingDiscover] = useState(false)
  const [discoverError, setDiscoverError] = useState(null)
  const [discoverData, setDiscoverData] = useState(null)

  // State riwayat pencarian
  const [historyItems, setHistoryItems] = useState([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [deletingHistoryId, setDeletingHistoryId] = useState(null)

  // State tambah vendor & promosi kandidat baru -> existing
  const [isAddVendorOpen, setIsAddVendorOpen] = useState(false)
  const [promotingVendorId, setPromotingVendorId] = useState(null)

  // Toast notifikasi aksi database
  const [toast, setToast] = useState(null)

  // State perbandingan vendor (maksimal 3)
  const [compareItems, setCompareItems] = useState([])
  const [isCompareOpen, setIsCompareOpen] = useState(false)

  // State drawer penjelasan AI
  const [explanationState, setExplanationState] = useState({
    isOpen: false,
    rankedItem: null,
    data: null,
    isLoading: false,
    error: null,
  })

  const discoverSectionRef = useRef(null)
  const toastTimerRef = useRef(null)

  const showToast = useCallback((type, message) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
    }
    setToast({ type, message })
    toastTimerRef.current = setTimeout(() => {
      setToast(null)
    }, 4500)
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
      setTotalVendors(typeof info.total_vendors === 'number' ? info.total_vendors : null)
      loadHistory()
    } catch {
      setBackendStatus('offline')
      setDatabaseType(null)
      setTotalVendors(null)
    }
  }, [loadHistory])

  useEffect(() => {
    let isMounted = true
    checkBackendHealth()
      .then((info) => {
        if (!isMounted) return
        setBackendStatus('online')
        setDatabaseType(info.database_type || null)
        setTotalVendors(typeof info.total_vendors === 'number' ? info.total_vendors : null)
        return fetchSearchHistory()
      })
      .then((historyRes) => {
        if (isMounted && historyRes?.history) {
          setHistoryItems(historyRes.history)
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

  const handleApplyExample = (values) => {
    setFormState(values)
  }

  const handleResetForm = () => {
    setFormState(INITIAL_FORM_STATE)
    setLastPayload(null)
    setHasSearched(false)
    setRecData(null)
    setRecError(null)
    setHasDiscovered(false)
    setDiscoverData(null)
    setDiscoverError(null)
    setCompareItems([])
    setIsCompareOpen(false)
  }

  const executeRecommendationSearch = async (targetFormState) => {
    const payload = buildRecommendationPayload(targetFormState)
    if (!payload.kebutuhan_teks) return

    setHasSearched(true)
    setLastPayload(payload)
    setIsLoadingRecs(true)
    setRecError(null)

    // Reset sesi discovery & perbandingan saat pencarian baru dimulai
    setHasDiscovered(false)
    setDiscoverData(null)
    setDiscoverError(null)
    setCompareItems([])
    setIsCompareOpen(false)

    try {
      const response = await fetchRecommendations(payload)
      setRecData(response)
      setBackendStatus('online')
      loadHistory()
    } catch (err) {
      setRecData(null)
      setRecError(err.message || 'Gagal memuat rekomendasi vendor.')
      if (err.isConnectionError) {
        setBackendStatus('offline')
      }
    } finally {
      setIsLoadingRecs(false)
    }
  }

  const handleSearchRecommendations = () => {
    executeRecommendationSearch(formState)
  }

  const handleSelectHistoryItem = (item) => {
    const nextFormState = {
      kebutuhan_teks: item.kebutuhan_teks || '',
      kategori: item.kategori || 'Semua',
      budget_maksimal: item.budget_maksimal ? String(item.budget_maksimal) : '',
      max_lead_time_hari: item.max_lead_time_hari ? String(item.max_lead_time_hari) : '',
      jumlah_kebutuhan: item.jumlah_kebutuhan ? String(item.jumlah_kebutuhan) : '',
    }
    setFormState(nextFormState)
    executeRecommendationSearch(nextFormState)
  }

  const handleDeleteHistoryItem = async (historyId) => {
    setDeletingHistoryId(historyId)
    try {
      await deleteSearchHistory(historyId)
      setHistoryItems((prev) => prev.filter((item) => item.id !== historyId))
      showToast('success', 'Riwayat pencarian berhasil dihapus.')
    } catch (err) {
      showToast('error', err.message || 'Gagal menghapus riwayat pencarian.')
    } finally {
      setDeletingHistoryId(null)
    }
  }

  const handleDiscoverNewVendors = async () => {
    const payload = lastPayload || buildRecommendationPayload(formState)
    if (!payload.kebutuhan_teks) return

    setHasDiscovered(true)
    setIsLoadingDiscover(true)
    setDiscoverError(null)

    try {
      const response = await discoverNewVendors(payload)
      setDiscoverData(response)
      setBackendStatus('online')
      setTimeout(() => {
        discoverSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      }, 80)
    } catch (err) {
      setDiscoverData(null)
      setDiscoverError(err.message || 'Gagal mencari kandidat vendor baru.')
      if (err.isConnectionError) {
        setBackendStatus('offline')
      }
    } finally {
      setIsLoadingDiscover(false)
    }
  }

  const handleVendorCreated = (createdVendor) => {
    setTotalVendors((prev) => (typeof prev === 'number' ? prev + 1 : prev))
    showToast(
      'success',
      `Vendor "${createdVendor.nama}" (${createdVendor.vendor_id}) berhasil ditambahkan ke database.`
    )
    // Jika user sedang melihat hasil pencarian, segarkan secara otomatis
    if (hasSearched && lastPayload) {
      executeRecommendationSearch(formState)
    }
  }

  const handlePromoteVendor = async (vendor) => {
    setPromotingVendorId(vendor.vendor_id)
    try {
      const updatedVendor = await updateVendorStatus(vendor.vendor_id, 'existing')

      // Perbarui status vendor secara langsung di seluruh state UI yang aktif
      const patchRankedList = (data) => {
        if (!data?.recommendations) return data
        return {
          ...data,
          recommendations: data.recommendations.map((item) =>
            item.vendor.vendor_id === updatedVendor.vendor_id
              ? { ...item, vendor: updatedVendor }
              : item
          ),
        }
      }

      setDiscoverData((prev) => patchRankedList(prev))
      setRecData((prev) => patchRankedList(prev))
      setCompareItems((prev) =>
        prev.map((item) =>
          item.vendor.vendor_id === updatedVendor.vendor_id
            ? { ...item, vendor: updatedVendor }
            : item
        )
      )
      setExplanationState((prev) =>
        prev.rankedItem?.vendor.vendor_id === updatedVendor.vendor_id
          ? {
              ...prev,
              rankedItem: { ...prev.rankedItem, vendor: updatedVendor },
            }
          : prev
      )

      showToast(
        'success',
        `"${updatedVendor.nama}" kini permanen disimpan sebagai Vendor Existing di database.`
      )
    } catch (err) {
      showToast('error', err.message || 'Gagal memperbarui status vendor.')
    } finally {
      setPromotingVendorId(null)
    }
  }

  const handleToggleCompare = (rankedItem) => {
    const targetId = rankedItem.vendor.vendor_id
    setCompareItems((prev) => {
      const exists = prev.some((item) => item.vendor.vendor_id === targetId)
      if (exists) {
        const updated = prev.filter((item) => item.vendor.vendor_id !== targetId)
        if (updated.length < 2) setIsCompareOpen(false)
        return updated
      }
      if (prev.length >= MAX_COMPARE_VENDORS) return prev
      return [...prev, rankedItem]
    })
  }

  const handleRemoveCompareById = (vendorId) => {
    setCompareItems((prev) => {
      const updated = prev.filter((item) => item.vendor.vendor_id !== vendorId)
      if (updated.length < 2) setIsCompareOpen(false)
      return updated
    })
  }

  const handleResetCompare = () => {
    setCompareItems([])
    setIsCompareOpen(false)
  }

  const requestExplanationForItem = async (rankedItem) => {
    const kebutuhan_user = lastPayload || buildRecommendationPayload(formState)

    setExplanationState({
      isOpen: true,
      rankedItem,
      data: null,
      isLoading: true,
      error: null,
    })

    try {
      const result = await generateVendorExplanation({
        kebutuhan_user,
        vendor: rankedItem.vendor,
        match_score: rankedItem.match_score,
        score_breakdown: rankedItem.score_breakdown,
      })
      setExplanationState({
        isOpen: true,
        rankedItem,
        data: result,
        isLoading: false,
        error: null,
      })
      setBackendStatus('online')
    } catch (err) {
      setExplanationState({
        isOpen: true,
        rankedItem,
        data: null,
        isLoading: false,
        error: err.message || 'Gagal menghasilkan penjelasan rekomendasi.',
      })
      if (err.isConnectionError) {
        setBackendStatus('offline')
      }
    }
  }

  const handleCloseExplanation = () => {
    setExplanationState((prev) => ({ ...prev, isOpen: false }))
  }

  const isVendorSelected = (vendorId) =>
    compareItems.some((item) => item.vendor.vendor_id === vendorId)

  const compareLimitReached = compareItems.length >= MAX_COMPARE_VENDORS

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        backendStatus={backendStatus}
        databaseType={databaseType}
        totalVendors={totalVendors}
        onOpenAddVendor={() => setIsAddVendorOpen(true)}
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
        {/* Banner info jika backend belum aktif saat pertama dibuka */}
        {backendStatus === 'offline' && !recError && (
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
                  agar pencarian vendor dan penjelasan AI dapat digunakan.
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

        {/* Form Input Kebutuhan */}
        <ProcurementForm
          formState={formState}
          onChangeField={handleFieldChange}
          onApplyExample={handleApplyExample}
          onReset={handleResetForm}
          onSubmit={handleSearchRecommendations}
          isLoading={isLoadingRecs}
        />

        {/* Panel Riwayat Pencarian Terakhir */}
        <SearchHistory
          historyItems={historyItems}
          isLoading={isLoadingHistory}
          deletingId={deletingHistoryId}
          onSelectHistory={handleSelectHistoryItem}
          onDeleteHistory={handleDeleteHistoryItem}
        />

        {/* Panduan Awal Sebelum Pencarian */}
        {!hasSearched && (
          <section className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/80 p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <Compass className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-bold text-slate-900">
              Siap Membantu Pengadaan Tim Firaza
            </h3>
            <p className="mx-auto mt-1.5 max-w-xl text-sm leading-relaxed text-slate-500">
              Pilih salah satu tombol <strong>Contoh Cepat</strong> di atas atau ketik
              kebutuhan pengadaan Anda (Handuk, Sajadah, maupun packaging Hampers), lalu
              klik <strong>Cari Rekomendasi Vendor</strong> untuk melihat peringkat vendor
              terbaik beserta analisis AI-nya.
            </p>
          </section>
        )}

        {/* Bagian Hasil Rekomendasi Vendor Existing */}
        {hasSearched && (
          <section aria-label="Hasil Rekomendasi Vendor" className="mt-8 space-y-5">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                    Rekomendasi Vendor Existing
                  </h2>
                  {recData && !isLoadingRecs && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                      {recData.total_found} ditemukan
                    </span>
                  )}
                </div>
                {recData?.message && !isLoadingRecs && (
                  <p className="mt-1 text-sm text-slate-600">{recData.message}</p>
                )}
              </div>

              {compareItems.length === 1 && (
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
                  <Scale className="h-3.5 w-3.5" />
                  1 vendor dipilih &mdash; pilih 1&ndash;2 vendor lagi untuk membandingkan.
                </div>
              )}
            </div>

            {/* Loading State */}
            {isLoadingRecs && <VendorSkeleton count={3} />}

            {/* Error State */}
            {!isLoadingRecs && recError && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                    <AlertCircle className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-base font-bold text-rose-950">
                      Gagal Mengambil Rekomendasi Vendor
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-rose-800">
                      {recError}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleSearchRecommendations}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Coba Lagi
                      </button>
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-3 py-1.5 font-mono text-xs text-rose-900">
                        <Terminal className="h-3.5 w-3.5 text-rose-500" />
                        uvicorn backend.main:app --reload --port 8000
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Empty State */}
            {!isLoadingRecs && !recError && recData && recData.total_found === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                  <SearchX className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">
                  Belum Ada Vendor Existing yang Cocok
                </h3>
                <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-500">
                  {recData.message}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleDiscoverNewVendors}
                    disabled={isLoadingDiscover}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {isLoadingDiscover ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Mencari Kandidat Baru...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Kurang Cocok? Cari Kandidat Vendor Baru
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* List Kartu Vendor Existing */}
            {!isLoadingRecs && !recError && recData && recData.total_found > 0 && (
              <>
                <div className="space-y-4">
                  {recData.recommendations.map((item, idx) => (
                    <VendorCard
                      key={item.vendor.vendor_id}
                      rankedItem={item}
                      rank={idx + 1}
                      isSelectedForCompare={isVendorSelected(item.vendor.vendor_id)}
                      compareLimitReached={compareLimitReached}
                      isPromoting={promotingVendorId === item.vendor.vendor_id}
                      onToggleCompare={handleToggleCompare}
                      onOpenExplanation={requestExplanationForItem}
                      onPromoteVendor={handlePromoteVendor}
                    />
                  ))}
                </div>

                {/* Callout Cari Kandidat Vendor Baru di bagian bawah hasil */}
                <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white to-teal-50/70 p-5 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                        Ingin opsi alternatif di luar daftar vendor existing?
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                        Sistem dapat memindai kandidat vendor baru yang relevan untuk
                        kebutuhan pengadaan Firaza ini.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleDiscoverNewVendors}
                    disabled={isLoadingDiscover}
                    className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {isLoadingDiscover ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Mencari Kandidat Baru...
                      </>
                    ) : (
                      <>
                        <Compass className="h-4 w-4" />
                        Kurang Cocok? Cari Kandidat Vendor Baru
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {/* Bagian Hasil Pencarian Kandidat Vendor Baru */}
        {hasDiscovered && (
          <section
            ref={discoverSectionRef}
            aria-label="Kandidat Vendor Baru"
            className="mt-10 scroll-mt-24 space-y-5 border-t border-slate-200 pt-8"
          >
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                    <Sparkles className="h-3 w-3" />
                    Eksplorasi Vendor Baru
                  </span>
                  <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                    Kandidat Vendor Baru
                  </h2>
                  {discoverData && !isLoadingDiscover && (
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-800">
                      {discoverData.total_found} kandidat
                    </span>
                  )}
                </div>
                {discoverData?.message && !isLoadingDiscover && (
                  <p className="mt-1 text-sm text-slate-600">{discoverData.message}</p>
                )}
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3 py-1.5 text-xs text-indigo-800">
                <Info className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                Kandidat baru memiliki 0 transaksi historis &mdash; klik &ldquo;Simpan ke
                Vendor Existing&rdquo; untuk menyetujuinya secara permanen.
              </div>
            </div>

            {isLoadingDiscover && <VendorSkeleton count={2} />}

            {!isLoadingDiscover && discoverError && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
                <p className="font-bold text-rose-950">
                  Gagal Mencari Kandidat Vendor Baru
                </p>
                <p className="mt-1">{discoverError}</p>
                <button
                  type="button"
                  onClick={handleDiscoverNewVendors}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Coba Lagi
                </button>
              </div>
            )}

            {!isLoadingDiscover &&
              !discoverError &&
              discoverData &&
              discoverData.total_found === 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
                  <p className="text-sm font-semibold text-slate-800">
                    Tidak ada kandidat vendor baru yang sesuai batas kriteria saat ini.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Coba naikkan batas budget maksimal atau target lead time pada form di
                    atas, lalu cari kembali.
                  </p>
                </div>
              )}

            {!isLoadingDiscover &&
              !discoverError &&
              discoverData &&
              discoverData.total_found > 0 && (
                <div className="space-y-4">
                  {discoverData.recommendations.map((item, idx) => (
                    <VendorCard
                      key={item.vendor.vendor_id}
                      rankedItem={item}
                      rank={idx + 1}
                      isSelectedForCompare={isVendorSelected(item.vendor.vendor_id)}
                      compareLimitReached={compareLimitReached}
                      isPromoting={promotingVendorId === item.vendor.vendor_id}
                      onToggleCompare={handleToggleCompare}
                      onOpenExplanation={requestExplanationForItem}
                      onPromoteVendor={handlePromoteVendor}
                    />
                  ))}
                </div>
              )}
          </section>
        )}
      </main>

      {/* Modal Tambah Vendor Baru */}
      <AddVendorModal
        isOpen={isAddVendorOpen}
        onClose={() => setIsAddVendorOpen(false)}
        onVendorCreated={handleVendorCreated}
      />

      {/* Floating Bar Bandingkan Vendor */}
      <CompareBar
        selectedItems={compareItems}
        onOpenCompare={() => setIsCompareOpen(true)}
        onRemoveItem={handleRemoveCompareById}
        onReset={handleResetCompare}
      />

      {/* Modal Perbandingan Side-by-Side */}
      <CompareModal
        isOpen={isCompareOpen}
        items={compareItems}
        onClose={() => setIsCompareOpen(false)}
        onRemoveItem={handleRemoveCompareById}
      />

      {/* Drawer Penjelasan AI Grounded */}
      <ExplanationDrawer
        isOpen={explanationState.isOpen}
        rankedItem={explanationState.rankedItem}
        explanation={explanationState.data}
        isLoading={explanationState.isLoading}
        error={explanationState.error}
        onRetry={() =>
          explanationState.rankedItem &&
          requestExplanationForItem(explanationState.rankedItem)
        }
        onClose={handleCloseExplanation}
      />
    </div>
  )
}
