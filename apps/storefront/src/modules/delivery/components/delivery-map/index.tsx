import { t } from "@lib/i18n/translations"
import type { DeliveryInfo } from "@lib/delivery"

const DeliveryMap = ({ delivery }: { delivery: DeliveryInfo }) => {
  const points = [
    delivery.current_lat != null && delivery.current_lng != null
      ? { lat: delivery.current_lat, lng: delivery.current_lng }
      : null,
    delivery.destination_lat != null && delivery.destination_lng != null
      ? { lat: delivery.destination_lat, lng: delivery.destination_lng }
      : null,
  ].filter((point): point is { lat: number; lng: number } => point !== null)

  if (points.length === 0) {
    return (
      <div className="flex min-h-48 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-slate-50 px-6 py-8 text-center">
        <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#F36F21] shadow-sm">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z" />
            <circle cx="12" cy="10" r="2.4" />
          </svg>
        </span>
        <p className="max-w-xs text-sm text-slate-500">
          {t("account.delivery.mapUnavailable")}
        </p>
      </div>
    )
  }

  const lats = points.map((point) => point.lat)
  const lngs = points.map((point) => point.lng)
  const padding = 0.012
  const minLat = Math.min(...lats) - padding
  const maxLat = Math.max(...lats) + padding
  const minLng = Math.min(...lngs) - padding
  const maxLng = Math.max(...lngs) + padding
  const marker = points[0]
  const bbox = `${minLng},${minLat},${maxLng},${maxLat}`
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
    bbox
  )}&layer=mapnik&marker=${encodeURIComponent(`${marker.lat},${marker.lng}`)}`

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_8px_24px_rgba(15,53,46,0.04)]">
      <iframe
        title={t("account.delivery.map")}
        src={src}
        className="h-64 w-full border-0"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      />
      <div className="grid gap-3 border-t border-slate-100 px-4 py-3 text-xs sm:grid-cols-2">
        <div>
          <p className="font-semibold uppercase tracking-wide text-slate-400">
            {t("account.delivery.currentLocation")}
          </p>
          <p className="mt-0.5 font-semibold text-[#0F352E]">
            {delivery.current_location || "—"}
          </p>
        </div>
        <div>
          <p className="font-semibold uppercase tracking-wide text-slate-400">
            {t("account.delivery.destination")}
          </p>
          <p className="mt-0.5 font-semibold text-[#0F352E]">
            {delivery.destination_label || "—"}
          </p>
        </div>
      </div>
    </div>
  )
}

export default DeliveryMap
