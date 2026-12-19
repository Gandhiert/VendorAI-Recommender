/**
 * Utilitas pemformatan data, preset kategori terkurasi (handuk/sarung/kardus),
 * preset lokasi kota, bobot ranking, dan pembentuk payload UserRequestSchema.
 */

export const CURATED_CATEGORIES = [
  { id: 'sarung', label: 'Sarung', hint: 'Sarung tenun, grosir, souvenir' },
  { id: 'handuk', label: 'Handuk', hint: 'Katun combed, bordir, hotel' },
  { id: 'kardus', label: 'Kardus', hint: 'Box hampers, hardbox, corrugated' },
]

export const UNIT_OPTIONS = ['pcs', 'lusin', 'kodi', 'box', 'pack']

export const CITY_PRESETS = [
  { label: 'Surabaya', lat: -7.2575, lon: 112.7521, address: 'Surabaya, Jawa Timur' },
  { label: 'Sidoarjo', lat: -7.4478, lon: 112.7183, address: 'Sidoarjo, Jawa Timur' },
  { label: 'Bandung', lat: -6.9175, lon: 107.6191, address: 'Bandung, Jawa Barat' },
  { label: 'Jakarta Pusat', lat: -6.1865, lon: 106.8341, address: 'Jakarta Pusat, DKI Jakarta' },
  { label: 'Semarang', lat: -6.9667, lon: 110.4167, address: 'Semarang, Jawa Tengah' },
  { label: 'Yogyakarta', lat: -7.7956, lon: 110.3695, address: 'Yogyakarta, DIY' },
]

export const WEIGHT_PRESETS = [
  {
    id: 'balanced',
    label: 'Seimbang',
    description: '40% Jarak · 30% Rating · 30% Ulasan',
    weights: { distance: 0.4, rating: 0.3, review_count: 0.3 },
  },
  {
    id: 'nearest',
    label: 'Prioritas Terdekat',
    description: '60% Jarak · 20% Rating · 20% Ulasan',
    weights: { distance: 0.6, rating: 0.2, review_count: 0.2 },
  },
  {
    id: 'rating',
    label: 'Rating Tertinggi',
    description: '20% Jarak · 50% Rating · 30% Ulasan',
    weights: { distance: 0.2, rating: 0.5, review_count: 0.3 },
  },
  {
    id: 'popular',
    label: 'Ulasan Terbanyak',
    description: '20% Jarak · 30% Rating · 50% Ulasan',
    weights: { distance: 0.2, rating: 0.3, review_count: 0.5 },
  },
]

export const QUICK_EXAMPLES = [
  {
    id: 'sarung-surabaya',
    label: 'Sarung Grosir Surabaya',
    description: 'Sarung tenun · 50 pcs · Radius 15 km',
    values: {
      category: 'sarung',
      keyword: 'sarung grosir',
      quantity: '50',
      unit: 'pcs',
      specifications: [{ key: 'bahan', value: 'katun tenun' }],
      latitude: -7.2575,
      longitude: 112.7521,
      address_text: 'Surabaya, Jawa Timur',
      max_distance_km: '15',
      weightPresetId: 'balanced',
      shippingEnabled: true,
      weightPerUnitGram: '500',
      itemValueIdr: '200000',
    },
  },
  {
    id: 'handuk-bordir',
    label: 'Handuk Bordir Hampers',
    description: 'Katun combed · 100 pcs · Radius 25 km',
    values: {
      category: 'handuk',
      keyword: 'handuk katun combed bordir',
      quantity: '100',
      unit: 'pcs',
      specifications: [
        { key: 'bahan', value: 'katun combed' },
        { key: 'ketebalan', value: 'GSM 500' },
      ],
      latitude: -7.2575,
      longitude: 112.7521,
      address_text: 'Surabaya, Jawa Timur',
      max_distance_km: '25',
      weightPresetId: 'rating',
      shippingEnabled: true,
      weightPerUnitGram: '400',
      itemValueIdr: '450000',
    },
  },
  {
    id: 'kardus-hampers',
    label: 'Kardus & Box Hampers',
    description: 'Hardbox/corrugated · 200 pcs · Radius 25 km',
    values: {
      category: 'kardus',
      keyword: 'kardus packaging box hampers',
      quantity: '200',
      unit: 'pcs',
      specifications: [{ key: 'tipe', value: 'die-cut / hardbox' }],
      latitude: -7.2575,
      longitude: 112.7521,
      address_text: 'Surabaya, Jawa Timur',
      max_distance_km: '25',
      weightPresetId: 'nearest',
      shippingEnabled: true,
      weightPerUnitGram: '250',
      itemValueIdr: '300000',
    },
  },
]

/**
 * Format angka menjadi Rupiah Indonesia, mis. 5100 -> "Rp 5.100".
 */
export function formatRupiah(amount) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return null
  }
  return `Rp ${Math.round(Number(amount)).toLocaleString('id-ID')}`
}

/**
 * Ubah ranking_score (0.0 - 1.0) menjadi persentase dan tema visual.
 */
export function getRankingScoreTheme(score) {
  const numeric = Number(score ?? 0)
  const percent = numeric <= 1.0 ? numeric * 100 : numeric
  if (percent >= 80) {
    return {
      percent,
      label: 'Sangat Direkomendasikan',
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      bar: 'bg-emerald-500',
      text: 'text-emerald-700',
    }
  }
  if (percent >= 65) {
    return {
      percent,
      label: 'Direkomendasikan',
      badge: 'bg-teal-50 text-teal-700 border-teal-200',
      bar: 'bg-teal-500',
      text: 'text-teal-700',
    }
  }
  return {
    percent,
    label: 'Alternatif',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    bar: 'bg-amber-500',
    text: 'text-amber-700',
  }
}

/**
 * Format nomor telepon Indonesia menjadi link WhatsApp https://wa.me/62...
 */
export function buildWhatsAppLink(phone, vendorName, keyword) {
  if (!phone) return null
  let digits = String(phone).replace(/[^\d]/g, '')
  if (!digits) return null
  if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`
  }
  const msg = encodeURIComponent(
    `Halo ${vendorName || 'Admin'}, saya dari tim pengadaan Firaza ingin menanyakan ketersediaan dan harga untuk ${keyword || 'produk Anda'}.`
  )
  return `https://wa.me/${digits}?text=${msg}`
}

/**
 * Konversi state form menjadi payload UserRequestSchema (POST /api/v1/recommendations).
 */
export function buildOrchestratorPayload(formState) {
  const preset =
    WEIGHT_PRESETS.find((item) => item.id === formState.weightPresetId) ||
    WEIGHT_PRESETS[0]

  const specs = {}
  for (const row of formState.specifications || []) {
    const k = String(row.key || '').trim()
    const v = String(row.value || '').trim()
    if (k && v) specs[k] = v
  }

  const quantity = Math.max(1, Number.parseInt(formState.quantity, 10) || 1)
  const maxDistance = Math.min(
    500,
    Math.max(1, Number.parseFloat(formState.max_distance_km) || 25)
  )
  const weightPerUnit = Number.parseFloat(formState.weightPerUnitGram)
  const itemValue = Number.parseFloat(formState.itemValueIdr)

  return {
    product: {
      category: String(formState.category || 'sarung').trim().toLowerCase(),
      keyword: String(formState.keyword || '').trim(),
      specifications: specs,
      quantity,
      unit: String(formState.unit || 'pcs').trim() || 'pcs',
    },
    user_location: {
      latitude: Number(formState.latitude),
      longitude: Number(formState.longitude),
      address_text: String(formState.address_text || '').trim() || null,
    },
    max_distance_km: maxDistance,
    top_k: 3,
    weights: preset.weights,
    shipping: {
      enabled: Boolean(formState.shippingEnabled),
      weight_per_unit_gram:
        formState.shippingEnabled && Number.isFinite(weightPerUnit) && weightPerUnit > 0
          ? weightPerUnit
          : null,
      item_value_idr:
        formState.shippingEnabled && Number.isFinite(itemValue) && itemValue >= 0
          ? itemValue
          : null,
    },
    language: 'id',
  }
}
