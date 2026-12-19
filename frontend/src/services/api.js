/**
 * Layanan API untuk menghubungkan Frontend React ke Backend FastAPI terpadu
 * (Agentic Procurement Orchestrator + Riwayat Neon PostgreSQL).
 */

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/+$/, '')

/**
 * Helper request JSON dengan timeout terkontrol (default 15s, 120s untuk AI pipeline).
 */
async function requestJson(path, options = {}, timeoutMs = 15000) {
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
    throw new Error(detail)
  }

  return response.json()
}

/**
 * Cek status backend, database aktif (PostgreSQL/SQLite), dan mode Orchestrator AI.
 */
export function checkBackendHealth() {
  return requestJson('/api/health', { method: 'GET' }, 15000)
}

/**
 * Jalankan rekomendasi Agentic AI (POST /api/v1/recommendations).
 * Timeout 120 detik karena pipeline live (Vector Search + ML + Places + Web AI + Ongkir)
 * dapat memakan waktu 15–50 detik.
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
 * Ambil kembali hasil rekomendasi tersimpan berdasarkan request_id (instan dari Neon).
 */
export function fetchRecommendationById(requestId) {
  return requestJson(
    `/api/v1/recommendations/${encodeURIComponent(requestId)}`,
    { method: 'GET' },
    15000
  )
}

/**
 * Ambil 10 riwayat pencarian rekomendasi terbaru dari Neon PostgreSQL.
 */
export function fetchSearchHistory() {
  return requestJson('/api/history', { method: 'GET' }, 15000)
}

/**
 * Hapus satu item riwayat pencarian berdasarkan ID.
 */
export function deleteSearchHistory(historyId) {
  return requestJson(
    `/api/history/${encodeURIComponent(historyId)}`,
    { method: 'DELETE' },
    15000
  )
}
