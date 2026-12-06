/**
 * Layanan API untuk menghubungkan Frontend React ke Backend FastAPI VendorAI-Recommender.
 * Semua nama field request/response disinkronkan 100% dengan backend/schemas.py.
 */

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/+$/, '')

/**
 * Helper request JSON dengan penanganan error koneksi backend yang jelas.
 */
async function requestJson(path, options = {}) {
  const url = `${API_BASE_URL}${path}`

  let response
  try {
    response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    })
  } catch {
    const connectionError = new Error(
      `Tidak dapat terhubung ke server backend di ${API_BASE_URL}. Pastikan FastAPI sudah dijalankan dengan perintah: uvicorn backend.main:app --reload --port 8000`
    )
    connectionError.isConnectionError = true
    throw connectionError
  }

  if (!response.ok) {
    let detail = `Permintaan gagal dengan status HTTP ${response.status}.`
    try {
      const errorData = await response.json()
      if (typeof errorData?.detail === 'string') {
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
 * Cek koneksi layanan backend (GET /api/health).
 */
export function checkBackendHealth() {
  return requestJson('/api/health', { method: 'GET' })
}

/**
 * Ambil daftar katalog vendor (GET /api/vendors).
 */
export function fetchVendors({ status, kategori } = {}) {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (kategori && kategori !== 'Semua') params.set('kategori', kategori)
  const queryString = params.toString()
  return requestJson(`/api/vendors${queryString ? `?${queryString}` : ''}`, {
    method: 'GET',
  })
}

/**
 * Cari & ranking vendor berstatus 'existing' (POST /api/recommendations).
 */
export function fetchRecommendations(payload) {
  return requestJson('/api/recommendations', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

/**
 * Cari & ranking kandidat vendor berstatus 'baru' (POST /api/discover-vendors).
 */
export function discoverNewVendors(payload) {
  return requestJson('/api/discover-vendors', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

/**
 * Hasilkan penjelasan AI yang grounded ke data vendor (POST /api/generate-explanation).
 */
export function generateVendorExplanation({
  kebutuhan_user,
  vendor,
  match_score,
  score_breakdown,
}) {
  return requestJson('/api/generate-explanation', {
    method: 'POST',
    body: JSON.stringify({
      kebutuhan_user,
      vendor,
      match_score,
      score_breakdown,
    }),
  })
}

/**
 * Tambah vendor baru ke katalog database (POST /api/vendors).
 */
export function createVendor(payload) {
  return requestJson('/api/vendors', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

/**
 * Ubah status vendor ('baru' <-> 'existing') secara permanen di database (PATCH /api/vendors/{id}/status).
 */
export function updateVendorStatus(vendorId, status) {
  return requestJson(`/api/vendors/${encodeURIComponent(vendorId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

/**
 * Ambil 10 riwayat pencarian rekomendasi terbaru (GET /api/history).
 */
export function fetchSearchHistory() {
  return requestJson('/api/history', { method: 'GET' })
}

/**
 * Hapus satu item riwayat pencarian berdasarkan ID (DELETE /api/history/{id}).
 */
export function deleteSearchHistory(historyId) {
  return requestJson(`/api/history/${encodeURIComponent(historyId)}`, {
    method: 'DELETE',
  })
}
