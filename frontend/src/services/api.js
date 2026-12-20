/**
 * Layanan API untuk menghubungkan Frontend React ke Backend FastAPI terpadu
 * (Rekomendasi Existing, AI Discovery Google Places, CRUD MongoDB, & Riwayat Neon).
 */

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/+$/, '')

/**
 * Helper request JSON dengan timeout terkontrol (default 20s, 120s untuk AI pipeline).
 */
async function requestJson(path, options = {}, timeoutMs = 20000) {
  const url = `${API_BASE_URL}${path}`
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  let response
  try {
    response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      signal: controller.signal,
      ...options,
    })
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutError = new Error(
        'Proses rekomendasi AI melebihi batas waktu (120 detik). Silakan coba lagi atau persempit radius pencarian.'
      )
      timeoutError.isTimeout = true
      throw timeoutError
    }
    const connectionError = new Error(
      `Tidak dapat terhubung ke server backend di ${API_BASE_URL}. Pastikan server FastAPI sudah aktif.`
    )
    connectionError.isConnectionError = true
    throw connectionError
  } finally {
    clearTimeout(timeoutId)
  }

  if (!response.ok) {
    let detail = `Permintaan gagal dengan status HTTP ${response.status}.`
    try {
      const errorData = await response.json()
      if (typeof errorData?.message === 'string' && errorData.message) {
        detail = errorData.message
      } else if (typeof errorData?.detail === 'string' && errorData.detail) {
        detail = errorData.detail
      } else if (Array.isArray(errorData?.detail) && errorData.detail.length > 0) {
        detail = errorData.detail
          .map((item) => item.msg || JSON.stringify(item))
          .join('; ')
      }
    } catch {
      // Abaikan error parsing body
    }
    const apiError = new Error(detail)
    apiError.status = response.status
    throw apiError
  }

  return response.json()
}

export function checkBackendHealth() {
  return requestJson('/api/health', { method: 'GET' }, 15000)
}

/**
 * Alur 1: Rekomendasi Vendor Existing dari database internal MongoDB Atlas.
 */
export function fetchOrchestratorRecommendations(payload) {
  return requestJson(
    '/api/v1/recommendations',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    120000
  )
}

/**
 * Alur 2: Rekomendasi AI — cari kandidat vendor baru eksternal via Google Places.
 */
export function fetchAiDiscovery(payload) {
  return requestJson(
    '/api/v1/ai-discovery',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    120000
  )
}

export function fetchRecommendationById(requestId) {
  return requestJson(
    `/api/v1/recommendations/${encodeURIComponent(requestId)}`,
    { method: 'GET' },
    15000
  )
}

export function fetchSearchHistory() {
  return requestJson('/api/history', { method: 'GET' }, 15000)
}

export function deleteSearchHistory(historyId) {
  return requestJson(
    `/api/history/${encodeURIComponent(historyId)}`,
    { method: 'DELETE' },
    15000
  )
}

// ============================================================================
// CRUD Koleksi `vendors` Langsung di MongoDB Atlas
// ============================================================================

export function fetchDbVendors({ category, search, origin, limit = 150, skip = 0 } = {}) {
  const params = new URLSearchParams()
  if (category && category !== 'semua') params.set('category', category)
  if (search && search.trim()) params.set('search', search.trim())
  if (origin && origin !== 'semua') params.set('origin', origin)
  params.set('limit', String(limit))
  params.set('skip', String(skip))
  return requestJson(`/api/v1/db/vendors?${params.toString()}`, { method: 'GET' }, 20000)
}

export function createDbVendor(vendorPayload) {
  return requestJson(
    '/api/v1/db/vendors',
    {
      method: 'POST',
      body: JSON.stringify(vendorPayload),
    },
    60000
  )
}

export function updateDbVendor(vendorId, vendorPayload) {
  return requestJson(
    `/api/v1/db/vendors/${encodeURIComponent(vendorId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(vendorPayload),
    },
    60000
  )
}

export function deleteDbVendor(vendorId) {
  return requestJson(
    `/api/v1/db/vendors/${encodeURIComponent(vendorId)}`,
    { method: 'DELETE' },
    20000
  )
}
