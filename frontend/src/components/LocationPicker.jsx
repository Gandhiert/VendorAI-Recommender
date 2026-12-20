import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Crosshair, Loader2, MapPin, Navigation } from 'lucide-react'
import { CITY_PRESETS } from '../utils/formatters'

function createPinIcon() {
  return L.divIcon({
    className: 'vendorai-map-pin',
    html: `<div style="
      width: 28px;
      height: 28px;
      border-radius: 9999px 9999px 9999px 0;
      background: #1e5645;
      border: 3px solid #faf7f2;
      box-shadow: 0 4px 10px rgba(15, 23, 42, 0.35);
      transform: rotate(-45deg);
      display: flex;
      align-items: center;
      justify-content: center;
    "><div style="width: 8px; height: 8px; border-radius: 9999px; background: #ffffff;"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  })
}

export default function LocationPicker({
  latitude,
  longitude,
  addressText,
  maxDistanceKm,
  onChangeLocation,
  compact = false,
}) {
  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const circleRef = useRef(null)
  const onChangeRef = useRef(onChangeLocation)

  const [isLocating, setIsLocating] = useState(false)
  const [geoError, setGeoError] = useState(null)

  useEffect(() => {
    onChangeRef.current = onChangeLocation
  }, [onChangeLocation])

  // Inisialisasi peta Leaflet sekali saja
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return undefined

    const initialPos = [Number(latitude) || -7.2575, Number(longitude) || 112.7521]
    const map = L.map(mapContainerRef.current, {
      center: initialPos,
      zoom: 12,
      scrollWheelZoom: false,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map)

    const marker = L.marker(initialPos, {
      draggable: true,
      icon: createPinIcon(),
    }).addTo(map)

    const radiusMeters = Math.max(1000, (Number(maxDistanceKm) || 25) * 1000)
    const circle = L.circle(initialPos, {
      radius: radiusMeters,
      color: '#1e5645',
      fillColor: '#286855',
      fillOpacity: 0.08,
      weight: 1.5,
      dashArray: '4 4',
    }).addTo(map)

    const commitPoint = (lat, lon) => {
      const cleanLat = Number(lat.toFixed(6))
      const cleanLon = Number(lon.toFixed(6))
      onChangeRef.current({
        latitude: cleanLat,
        longitude: cleanLon,
        address_text: `Titik Peta (${cleanLat.toFixed(4)}, ${cleanLon.toFixed(4)})`,
      })
    }

    map.on('click', (event) => {
      commitPoint(event.latlng.lat, event.latlng.lng)
    })

    marker.on('dragend', () => {
      const pos = marker.getLatLng()
      commitPoint(pos.lat, pos.lng)
    })

    mapRef.current = map
    markerRef.current = marker
    circleRef.current = circle

    const resizeTimer = setTimeout(() => {
      map.invalidateSize()
    }, 380)

    return () => {
      clearTimeout(resizeTimer)
      map.remove()
      mapRef.current = null
      markerRef.current = null
      circleRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sinkronkan posisi marker & radius lingkaran saat koordinat/jarak berubah
  useEffect(() => {
    const map = mapRef.current
    const marker = markerRef.current
    const circle = circleRef.current
    if (!map || !marker || !circle) return

    const lat = Number(latitude)
    const lon = Number(longitude)
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return

    const nextLatLng = L.latLng(lat, lon)
    marker.setLatLng(nextLatLng)
    circle.setLatLng(nextLatLng)
    circle.setRadius(Math.max(1000, (Number(maxDistanceKm) || 25) * 1000))
    map.panTo(nextLatLng, { animate: true, duration: 0.4 })
  }, [latitude, longitude, maxDistanceKm])

  const handleUseCurrentLocation = () => {
    setGeoError(null)
    if (!navigator.geolocation) {
      setGeoError('Browser Anda tidak mendukung fitur Geolocation. Silakan pilih titik di peta.')
      return
    }

    setIsLocating(true)
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(6))
        const lon = Number(position.coords.longitude.toFixed(6))
        let label = `Lokasi Saya (${lat.toFixed(4)}, ${lon.toFixed(4)})`

        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=id`
          )
          if (resp.ok) {
            const data = await resp.json()
            const addr = data?.address || {}
            const parts = [
              addr.suburb || addr.city_district || addr.village,
              addr.city || addr.regency || addr.county,
              addr.state,
            ].filter(Boolean)
            if (parts.length > 0) {
              label = parts.join(', ')
            }
          }
        } catch {
          // Gunakan label koordinat jika reverse geocoding gagal
        }

        onChangeLocation({
          latitude: lat,
          longitude: lon,
          address_text: label,
        })
        setIsLocating(false)
      },
      (err) => {
        setIsLocating(false)
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Izin akses lokasi ditolak. Klik langsung pada peta atau pilih preset kota.')
        } else {
          setGeoError('Gagal mendeteksi lokasi GPS. Pilih kota cepat atau klik titik pada peta.')
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  return (
    <div className="space-y-3 rounded-2xl border border-[#D8D1C4] bg-[#EFEAE0] p-4">
      <div
        className={`flex flex-col justify-between gap-2 ${
          compact ? '' : 'sm:flex-row sm:items-center'
        }`}
      >
        <div>
          <span className="flex items-center gap-1.5 text-sm font-semibold text-[#1D2421]">
            <MapPin className="h-4 w-4 text-[#1E5645]" />
            Lokasi Pengiriman / Pencarian Vendor <span className="text-[#A63D40]">*</span>
          </span>
          <p className="mt-0.5 text-xs text-[#606863]">
            Klik pada peta, geser pin hijau, pilih kota cepat, atau gunakan GPS perangkat Anda.
          </p>
        </div>

        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={isLocating}
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-[#1E5645] bg-[#1E5645] px-3.5 py-2 text-xs font-semibold text-[#FAF7F0] shadow-sm transition hover:bg-[#174437] disabled:opacity-60"
        >
          {isLocating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Mendeteksi GPS...
            </>
          ) : (
            <>
              <Crosshair className="h-3.5 w-3.5" />
              Gunakan Lokasi Saya
            </>
          )}
        </button>
      </div>

      {geoError && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {geoError}
        </p>
      )}

      {/* Preset Kota Cepat */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <Navigation className="h-3 w-3" />
          Kota Cepat:
        </span>
        {CITY_PRESETS.map((city) => {
          const isCurrent =
            Math.abs(Number(latitude) - city.lat) < 0.01 &&
            Math.abs(Number(longitude) - city.lon) < 0.01
          return (
            <button
              key={city.label}
              type="button"
              onClick={() =>
                onChangeLocation({
                  latitude: city.lat,
                  longitude: city.lon,
                  address_text: city.address,
                })
              }
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                isCurrent
                  ? 'bg-[#1E5645] text-[#FAF7F0]'
                  : 'border border-[#CFC8B9] bg-[#FAF7F2] text-[#4C5550] hover:border-[#1E5645] hover:text-[#1E5645]'
              }`}
            >
              {city.label}
            </button>
          )
        })}
      </div>

      {/* Peta Interaktif Leaflet */}
      <div
        ref={mapContainerRef}
        className="h-56 w-full overflow-hidden rounded-xl border border-[#CFC8B9] bg-[#E3DDD0] sm:h-64"
        aria-label="Peta pilih lokasi pengguna"
      />

      {/* Info Koordinat & Input Label Alamat */}
      <div className={`grid grid-cols-1 gap-3 ${compact ? '' : 'sm:grid-cols-3'}`}>
        <div className={compact ? '' : 'sm:col-span-2'}>
          <label
            htmlFor="address_text"
            className="mb-1 block text-xs font-semibold text-[#555E59]"
          >
            Nama Wilayah / Alamat Acuan
          </label>
          <input
            id="address_text"
            type="text"
            value={addressText}
            onChange={(e) =>
              onChangeLocation({
                latitude,
                longitude,
                address_text: e.target.value,
              })
            }
            placeholder="Contoh: Surabaya, Jawa Timur"
            className="w-full rounded-xl border border-[#CFC8B9] bg-[#FDFBF7] px-3 py-2 text-xs text-[#1D2421] focus:border-[#1E5645] focus:outline-none focus:ring-2 focus:ring-[#1E5645]/15 sm:text-sm"
          />
        </div>

        <div>
          <span className="mb-1 block text-xs font-semibold text-[#555E59]">
            Koordinat Aktif
          </span>
          <div className="flex h-[38px] items-center rounded-xl border border-[#D4CCBD] bg-[#FAF7F2] px-3 font-mono text-xs text-[#4C5550]">
            {Number(latitude).toFixed(4)}, {Number(longitude).toFixed(4)}
          </div>
        </div>
      </div>
    </div>
  )
}
