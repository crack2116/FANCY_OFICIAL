"use client"

import { saveCartGpsLocation } from "@lib/data/cart"
import { Button, clx } from "@modules/common/components/ui"
import React, { useState } from "react"

export type SavedGpsLocation = {
  latitude?: number
  longitude?: number
  accuracy?: number
  address?: string
  reference?: string
  mapsUrl?: string
  captured_at?: string
}

export type CapturedGpsPayload = {
  latitude: number
  longitude: number
  accuracy?: number
  address: string
  city?: string
  province?: string
  postalCode?: string
  mapsUrl: string
}

type GpsLocationButtonProps = {
  initialLocation?: SavedGpsLocation | null
  mode?: "delivery" | "address"
  onLocationCaptured?: (data: CapturedGpsPayload) => void
  persistToCart?: boolean
}

type NominatimAddress = {
  road?: string
  pedestrian?: string
  residential?: string
  house_number?: string
  suburb?: string
  neighbourhood?: string
  city_district?: string
  quarter?: string
  town?: string
  city?: string
  municipality?: string
  village?: string
  state?: string
  region?: string
  county?: string
  postcode?: string
}

async function reverseGeocode(
  latitude: number,
  longitude: number
): Promise<{
  address: string
  city?: string
  province?: string
  postalCode?: string
}> {
  const fallbackAddress = `Lat: ${latitude.toFixed(5)}, Lng: ${longitude.toFixed(5)}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 6000)

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        latitude
      )}&lon=${encodeURIComponent(longitude)}&accept-language=es`,
      {
        signal: controller.signal,
        headers: {
          Accept: "application/json",
        },
      }
    )
    if (!res.ok) {
      return { address: fallbackAddress }
    }
    const data = (await res.json()) as {
      display_name?: string
      address?: NominatimAddress
    }
    const addr = data?.address || {}
    const streetName = addr.road || addr.pedestrian || addr.residential || ""
    const streetLine = [streetName, addr.house_number].filter(Boolean).join(" ")
    const city =
      addr.suburb ||
      addr.city_district ||
      addr.quarter ||
      addr.town ||
      addr.city ||
      addr.municipality ||
      addr.village ||
      undefined
    const province = addr.state || addr.region || addr.county || undefined
    const postalCode = addr.postcode || undefined

    const composed = [streetLine, city, province]
      .filter(Boolean)
      .join(", ")
      .trim()

    return {
      address:
        composed ||
        (typeof data?.display_name === "string" && data.display_name.trim()
          ? data.display_name.trim()
          : fallbackAddress),
      city,
      province,
      postalCode,
    }
  } catch {
    return { address: fallbackAddress }
  } finally {
    clearTimeout(timer)
  }
}

const GpsLocationButton: React.FC<GpsLocationButtonProps> = ({
  initialLocation,
  mode = "delivery",
  onLocationCaptured,
  persistToCart = false,
}) => {
  const [location, setLocation] = useState<SavedGpsLocation | null>(
    initialLocation &&
      (initialLocation.mapsUrl ||
        initialLocation.address ||
        (typeof initialLocation.latitude === "number" &&
          typeof initialLocation.longitude === "number"))
      ? initialLocation
      : null
  )
  const [reference, setReference] = useState<string>(
    initialLocation?.reference || ""
  )
  const [isLocating, setIsLocating] = useState(false)
  const [isSavingRef, setIsSavingRef] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleRequestGps = () => {
    setErrorMessage(null)
    setStatusMessage(null)

    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setErrorMessage(
        "Tu navegador no admite geolocalización o requiere conexión segura (HTTPS)."
      )
      return
    }

    if (!window.isSecureContext) {
      setErrorMessage(
        "La geolocalización requiere abrir la tienda por HTTPS para solicitar permiso."
      )
      return
    }

    setIsLocating(true)

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = position.coords.latitude
        const longitude = position.coords.longitude
        const accuracy =
          typeof position.coords.accuracy === "number"
            ? Math.round(position.coords.accuracy)
            : undefined
        const mapsUrl = `https://www.google.com/maps?q=${latitude.toFixed(
          6
        )},${longitude.toFixed(6)}`

        const geo = await reverseGeocode(latitude, longitude)

        const captured: SavedGpsLocation = {
          latitude,
          longitude,
          accuracy,
          address: geo.address,
          reference: reference.trim(),
          mapsUrl,
          captured_at: new Date().toISOString(),
        }

        setLocation(captured)

        onLocationCaptured?.({
          latitude,
          longitude,
          accuracy,
          address: geo.address,
          city: geo.city,
          province: geo.province,
          postalCode: geo.postalCode,
          mapsUrl,
        })

        if (persistToCart) {
          try {
            await saveCartGpsLocation({
              latitude,
              longitude,
              accuracy,
              address: geo.address,
              reference: reference.trim(),
              mapsUrl,
            })
            setStatusMessage("Ubicación GPS guardada en tu pedido.")
          } catch {
            setErrorMessage(
              "Detectamos tu ubicación, pero no pudimos guardarla en el carrito. Reintenta."
            )
          }
        } else {
          setStatusMessage("Ubicación detectada correctamente.")
        }

        setIsLocating(false)
      },
      (err) => {
        setIsLocating(false)
        if (err.code === 1) {
          setErrorMessage(
            "Permiso denegado. Toca 'Permitir' cuando tu navegador pida acceso a la ubicación o actívalo en los ajustes del sitio."
          )
          return
        }
        if (err.code === 2) {
          setErrorMessage(
            "No pudimos obtener tu ubicación actual. Verifica que el GPS esté activado e intenta nuevamente."
          )
          return
        }
        if (err.code === 3) {
          setErrorMessage(
            "La búsqueda de GPS tardó demasiado. Intenta nuevamente."
          )
          return
        }
        setErrorMessage("No pudimos detectar tu ubicación GPS.")
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    )
  }

  const handleSaveReference = async () => {
    if (
      !persistToCart ||
      typeof location?.latitude !== "number" ||
      typeof location?.longitude !== "number" ||
      !location?.mapsUrl
    ) {
      return
    }

    setIsSavingRef(true)
    setErrorMessage(null)
    setStatusMessage(null)

    try {
      const trimmedRef = reference.trim()
      await saveCartGpsLocation({
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        address: location.address || "",
        reference: trimmedRef,
        mapsUrl: location.mapsUrl,
      })
      setLocation((prev) => (prev ? { ...prev, reference: trimmedRef } : prev))
      setStatusMessage("Referencia y ubicación guardadas.")
    } catch {
      setErrorMessage("No pudimos guardar la referencia adicional.")
    } finally {
      setIsSavingRef(false)
    }
  }

  const buttonLabel =
    mode === "address"
      ? location
        ? "Actualizar ubicación (GPS)"
        : "Usar mi ubicación (GPS)"
      : location
        ? "Actualizar ubicación (GPS)"
        : "Agregar ubicación (GPS)"

  return (
    <div
      className={clx(
        "rounded-xl border border-[#E7E5DF] bg-[#FAF8F4] p-4 transition-colors",
        location && "border-[#0F352E]/30"
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F352E]/10 text-[#0F352E]">
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21Z"
              />
              <circle cx="12" cy="9.5" r="2.5" />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0F352E]">
              {mode === "address"
                ? "Completar con tu ubicación GPS"
                : "Agregar ubicación exacta (GPS)"}
            </p>
            <p className="text-xs text-[#6B7280] mt-0.5">
              {mode === "address"
                ? "Al presionar el botón, tu navegador pedirá permiso para compartir tu ubicación y rellenar los datos."
                : "Comparte tu ubicación actual para coordinar mejor tu envío o recojo."}
            </p>
          </div>
        </div>

        <Button
          type="button"
          size="small"
          onClick={handleRequestGps}
          isLoading={isLocating}
          className="h-10 shrink-0 rounded-xl !bg-[#F36F21] hover:!bg-[#D95D14] px-4 text-xs sm:text-sm font-semibold text-white shadow-2xs whitespace-nowrap"
          data-testid="gps-location-button"
        >
          {isLocating ? "Detectando..." : buttonLabel}
        </Button>
      </div>

      {location && (
        <div className="mt-3 pt-3 border-t border-[#E7E5DF] space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#0F352E]">
              {location.address || "Ubicación capturada"}
            </span>
            {location.mapsUrl && (
              <a
                href={location.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#F36F21] hover:text-[#D95D14] underline underline-offset-2"
              >
                Ver en Google Maps
              </a>
            )}
          </div>

          {typeof location.latitude === "number" &&
            typeof location.longitude === "number" && (
              <p className="text-[11px] text-[#6B7280] font-mono">
                {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                {typeof location.accuracy === "number"
                  ? ` (+-${location.accuracy} m)`
                  : ""}
              </p>
            )}

          {persistToCart && (
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Referencia adicional (opcional, ej. portón verde, piso 2)"
                className="flex-1 rounded-lg border border-[#E7E5DF] bg-white px-3 py-2 text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F352E] focus:outline-none"
              />
              <Button
                type="button"
                size="small"
                onClick={handleSaveReference}
                isLoading={isSavingRef}
                className="h-9 rounded-lg !bg-[#0F352E] hover:!bg-[#164A40] px-3 text-xs font-semibold text-white"
              >
                Guardar referencia
              </Button>
            </div>
          )}
        </div>
      )}

      {statusMessage && (
        <p className="mt-2.5 text-xs font-medium text-emerald-700">
          {statusMessage}
        </p>
      )}

      {errorMessage && (
        <p className="mt-2.5 text-xs font-medium text-red-600" role="alert">
          {errorMessage}
        </p>
      )}
    </div>
  )
}

export default GpsLocationButton
