/**
 * Utilitas pemformatan data dan preset contoh cepat untuk dashboard pengadaan Firaza.
 */

export const CATEGORIES = ['Semua', 'Handuk', 'Sajadah', 'Hampers']

export const QUICK_EXAMPLES = [
  {
    id: 'handuk-bordir',
    label: 'Handuk Bordir',
    description: 'Katun combed GSM 500, bordir logo',
    values: {
      kebutuhan_teks:
        'Butuh 150 pcs handuk katun combed premium dengan bordir logo custom untuk hampers Lebaran',
      kategori: 'Handuk',
      budget_maksimal: '50000',
      max_lead_time_hari: '10',
      jumlah_kebutuhan: '150',
    },
  },
  {
    id: 'sajadah-travel',
    label: 'Sajadah Travel',
    description: 'Lipat waterproof, pouch custom',
    values: {
      kebutuhan_teks:
        'Cari sajadah travel lipat bahan waterproof lengkap dengan pouch resleting custom untuk gift korporat',
      kategori: 'Sajadah',
      budget_maksimal: '60000',
      max_lead_time_hari: '10',
      jumlah_kebutuhan: '120',
    },
  },
  {
    id: 'box-hampers',
    label: 'Box Hampers',
    description: 'Hardbox magnet, pita satin',
    values: {
      kebutuhan_teks:
        'Butuh hardbox magnet atau box packaging hampers estetik lengkap dengan pita satin dan kartu ucapan',
      kategori: 'Hampers',
      budget_maksimal: '35000',
      max_lead_time_hari: '8',
      jumlah_kebutuhan: '150',
    },
  },
]

/**
 * Format angka menjadi Rupiah Indonesia, misal 48000 -> "Rp 48.000".
 */
export function formatRupiah(amount) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return '-'
  }
  return `Rp ${Number(amount).toLocaleString('id-ID')}`
}

/**
 * Menentukan warna visual untuk Match Score (0-100).
 */
export function getScoreTheme(score) {
  if (score >= 80) {
    return {
      label: 'Sangat Cocok',
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      bar: 'bg-emerald-500',
      text: 'text-emerald-700',
    }
  }
  if (score >= 65) {
    return {
      label: 'Cocok',
      badge: 'bg-teal-50 text-teal-700 border-teal-200',
      bar: 'bg-teal-500',
      text: 'text-teal-700',
    }
  }
  return {
    label: 'Alternatif',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    bar: 'bg-amber-500',
    text: 'text-amber-700',
  }
}

/**
 * Deteksi kategori dominan dari deskripsi kebutuhan untuk memberi peringatan
 * ramah jika filter kategori yang aktif tampak bertolak belakang dengan teks.
 */
const CATEGORY_TEXT_TRIGGERS = {
  Handuk: {
    handuk: 3,
    anduk: 3,
    hnduk: 3,
    handukk: 3,
    towel: 3,
    towels: 3,
    terry: 2,
    gsm: 2,
    microfiber: 2,
    combed: 2,
  },
  Sajadah: {
    sajadah: 3,
    sejadah: 3,
    sajaddah: 3,
    sajdah: 3,
    sejdah: 3,
    sholat: 3,
    salat: 3,
    solat: 3,
    shalat: 3,
    chenille: 2,
    velvet: 2,
    rumbai: 2,
    jacquard: 2,
  },
  Hampers: {
    hardbox: 3,
    hardbok: 3,
    rigid: 3,
    packaging: 3,
    kemasan: 3,
    paperbag: 3,
    besek: 3,
    rotan: 3,
    mika: 3,
    hangtag: 3,
    corrugated: 3,
    box: 2,
    kotak: 2,
    pita: 2,
    parcel: 2,
    parsel: 2,
    kado: 2,
    hampers: 1,
    hamper: 1,
    hampres: 1,
  },
}

export function detectCategoryFromText(text) {
  if (!text || !text.trim()) return null
  const tokens = text.toLowerCase().match(/[a-z0-9]+/g) || []
  const scores = { Handuk: 0, Sajadah: 0, Hampers: 0 }

  for (const token of tokens) {
    if (token.length < 3) continue
    for (const [category, triggers] of Object.entries(CATEGORY_TEXT_TRIGGERS)) {
      if (triggers[token]) {
        scores[category] += triggers[token]
      }
    }
  }

  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1])
  const [topCategory, topScore] = sorted[0]
  const [, secondScore] = sorted[1]

  if (topScore > 0 && topScore > secondScore) {
    return topCategory
  }
  return null
}

/**
 * Konversi state form string menjadi payload API sesuai RecommendationRequest di backend/schemas.py.
 */
export function buildRecommendationPayload(formState) {
  const parsePositiveInt = (val) => {
    if (val === '' || val === null || val === undefined) return null
    const parsed = Number.parseInt(String(val).replace(/[^\d]/g, ''), 10)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null
  }

  return {
    kebutuhan_teks: formState.kebutuhan_teks.trim(),
    kategori:
      formState.kategori && formState.kategori !== 'Semua'
        ? formState.kategori
        : null,
    budget_maksimal: parsePositiveInt(formState.budget_maksimal),
    max_lead_time_hari: parsePositiveInt(formState.max_lead_time_hari),
    jumlah_kebutuhan: parsePositiveInt(formState.jumlah_kebutuhan),
  }
}
