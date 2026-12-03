/**
 * Delivery metadata stored inside `order.metadata.delivery`.
 *
 * The delivery module deliberately lives on the order instead of in a new
 * database table: every delivery belongs to exactly one order, and Medusa
 * already exposes order metadata to both the admin API and the storefront.
 * Keeping the data on the order also means the delivery survives order
 * exports, backups and the existing order detail screens without a migration.
 */

import { MedusaError } from "@medusajs/framework/utils"

export const DELIVERY_STATUSES = [
  "pending",
  "confirmed",
  "preparing",
  "ready",
  "picked_up",
  "on_the_way",
  "arriving",
  "delivered",
  "cancelled",
] as const

export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number]

export const COURIER_ALLOWED_STATUSES = [
  "picked_up",
  "on_the_way",
  "arriving",
  "delivered",
] as const

export type CourierAllowedStatus = (typeof COURIER_ALLOWED_STATUSES)[number]

export function isCourierAllowedStatus(
  value: unknown
): value is CourierAllowedStatus {
  return (
    typeof value === "string" &&
    (COURIER_ALLOWED_STATUSES as readonly string[]).includes(value)
  )
}

export type DeliveryTimelineEvent = {
  status: DeliveryStatus
  label: string
  at: string
  note?: string
  location?: string
}

export type DeliveryInfo = {
  status: DeliveryStatus
  courier_user_id: string | null
  courier_email: string | null
  courier_name: string | null
  courier_phone: string | null
  vehicle: string | null
  plate: string | null
  tracking_code: string | null
  eta: string | null
  current_location: string | null
  current_lat: number | null
  current_lng: number | null
  destination_label: string | null
  destination_lat: number | null
  destination_lng: number | null
  notes: string | null
  timeline: DeliveryTimelineEvent[]
  updated_at: string | null
  updated_by: string | null
  delivered_at: string | null
  cancelled_at: string | null
}

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  pending: "Pedido recibido",
  confirmed: "Confirmado",
  preparing: "En preparación",
  ready: "Listo para despacho",
  picked_up: "Recogido por motorizado",
  on_the_way: "En camino",
  arriving: "Llegando",
  delivered: "Entregado",
  cancelled: "Cancelado",
}

const MAX_TEXT = 500
const MAX_TIMELINE = 80

function cleanString(value: unknown, max = MAX_TEXT): string | null {
  if (value === undefined || value === null) return null
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  if (!trimmed) return null
  return trimmed.slice(0, max)
}

function cleanNumber(value: unknown, min: number, max: number): number | null {
  if (value === undefined || value === null || value === "") return null
  const number = Number(value)
  if (!Number.isFinite(number)) return null
  if (number < min || number > max) return null
  return number
}

function cleanEta(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "La hora estimada de entrega (ETA) no es válida."
    )
  }
  return date.toISOString()
}

export function isDeliveryStatus(value: unknown): value is DeliveryStatus {
  return (
    typeof value === "string" &&
    (DELIVERY_STATUSES as readonly string[]).includes(value)
  )
}

function normalizeTimeline(value: unknown): DeliveryTimelineEvent[] {
  if (!Array.isArray(value)) return []

  return value
    .filter((entry): entry is Record<string, unknown> => {
      return Boolean(entry) && typeof entry === "object"
    })
    .map((entry) => {
      const status = isDeliveryStatus(entry.status) ? entry.status : null
      if (!status) return null

      const at =
        typeof entry.at === "string" && !Number.isNaN(new Date(entry.at).getTime())
          ? new Date(entry.at).toISOString()
          : null
      if (!at) return null

      return {
        status,
        label:
          typeof entry.label === "string" && entry.label.trim()
            ? entry.label.trim().slice(0, 80)
            : DELIVERY_STATUS_LABELS[status],
        at,
        ...(cleanString(entry.note) ? { note: cleanString(entry.note) as string } : {}),
        ...(cleanString(entry.location)
          ? { location: cleanString(entry.location) as string }
          : {}),
      } satisfies DeliveryTimelineEvent
    })
    .filter((entry): entry is DeliveryTimelineEvent => entry !== null)
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
    .slice(-MAX_TIMELINE)
}

export function normalizeDelivery(value: unknown): DeliveryInfo {
  const raw =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {}

  return {
    status: isDeliveryStatus(raw.status) ? raw.status : "pending",
    courier_user_id: cleanString(raw.courier_user_id, 120),
    courier_email: cleanString(raw.courier_email, 200),
    courier_name: cleanString(raw.courier_name),
    courier_phone: cleanString(raw.courier_phone),
    vehicle: cleanString(raw.vehicle),
    plate: cleanString(raw.plate),
    tracking_code: cleanString(raw.tracking_code),
    eta: cleanString(raw.eta),
    current_location: cleanString(raw.current_location),
    current_lat: cleanNumber(raw.current_lat, -90, 90),
    current_lng: cleanNumber(raw.current_lng, -180, 180),
    destination_label: cleanString(raw.destination_label),
    destination_lat: cleanNumber(raw.destination_lat, -90, 90),
    destination_lng: cleanNumber(raw.destination_lng, -180, 180),
    notes: cleanString(raw.notes),
    timeline: normalizeTimeline(raw.timeline),
    updated_at: cleanString(raw.updated_at),
    updated_by: cleanString(raw.updated_by),
    delivered_at: cleanString(raw.delivered_at),
    cancelled_at: cleanString(raw.cancelled_at),
  }
}

/**
 * Merge an admin update into the delivery record.
 *
 * The timeline is append-only from the admin's point of view: every status
 * change records who/when/where. This is what powers the customer-facing
 * tracking screen, so it must not be possible to silently rewrite history from
 * the panel.
 */
export function applyDeliveryUpdate(
  currentValue: unknown,
  input: Record<string, unknown>,
  actorId?: string
): DeliveryInfo {
  const current = normalizeDelivery(currentValue)
  const nextStatus = isDeliveryStatus(input.status)
    ? input.status
    : current.status

  if (input.status !== undefined && !isDeliveryStatus(input.status)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Estado de delivery inválido. Valores permitidos: ${DELIVERY_STATUSES.join(", ")}.`
    )
  }

  const now = new Date().toISOString()
  const notes = cleanString(input.notes)
  const eventNote = cleanString(input.note) || notes
  const currentLocation = cleanString(input.current_location)
  const timeline = [...current.timeline]

  const statusChanged = nextStatus !== current.status
  const noteChanged = Boolean(eventNote) && eventNote !== current.notes
  if (statusChanged || timeline.length === 0 || noteChanged) {
    timeline.push({
      status: nextStatus,
      label: DELIVERY_STATUS_LABELS[nextStatus],
      at: now,
      ...(eventNote ? { note: eventNote } : {}),
      ...(currentLocation ? { location: currentLocation } : {}),
    })
  }

  const deliveredAt =
    nextStatus === "delivered"
      ? current.delivered_at || now
      : current.delivered_at
  const cancelledAt =
    nextStatus === "cancelled"
      ? current.cancelled_at || now
      : current.cancelled_at

  return {
    ...current,
    status: nextStatus,
    courier_user_id:
      input.courier_user_id !== undefined
        ? cleanString(input.courier_user_id, 120)
        : current.courier_user_id,
    courier_email:
      input.courier_email !== undefined
        ? cleanString(input.courier_email, 200)
        : current.courier_email,
    courier_name:
      input.courier_name !== undefined
        ? cleanString(input.courier_name)
        : current.courier_name,
    courier_phone:
      input.courier_phone !== undefined
        ? cleanString(input.courier_phone)
        : current.courier_phone,
    vehicle:
      input.vehicle !== undefined ? cleanString(input.vehicle) : current.vehicle,
    plate: input.plate !== undefined ? cleanString(input.plate) : current.plate,
    tracking_code:
      input.tracking_code !== undefined
        ? cleanString(input.tracking_code)
        : current.tracking_code,
    eta: input.eta !== undefined ? cleanEta(input.eta) : current.eta,
    current_location:
      input.current_location !== undefined
        ? currentLocation
        : current.current_location,
    current_lat:
      input.current_lat !== undefined
        ? cleanNumber(input.current_lat, -90, 90)
        : current.current_lat,
    current_lng:
      input.current_lng !== undefined
        ? cleanNumber(input.current_lng, -180, 180)
        : current.current_lng,
    destination_label:
      input.destination_label !== undefined
        ? cleanString(input.destination_label)
        : current.destination_label,
    destination_lat:
      input.destination_lat !== undefined
        ? cleanNumber(input.destination_lat, -90, 90)
        : current.destination_lat,
    destination_lng:
      input.destination_lng !== undefined
        ? cleanNumber(input.destination_lng, -180, 180)
        : current.destination_lng,
    notes: input.notes !== undefined ? notes : current.notes,
    timeline: timeline.slice(-MAX_TIMELINE),
    updated_at: now,
    updated_by: actorId || current.updated_by,
    delivered_at: deliveredAt,
    cancelled_at: cancelledAt,
  }
}


export function hydrateDeliveryWithOrderGps(
  orderMetadata: Record<string, unknown> | null | undefined
): DeliveryInfo {
  const meta = orderMetadata || {}
  const base = normalizeDelivery(meta.delivery)
  const gps =
    meta.fancypets_gps_location &&
    typeof meta.fancypets_gps_location === "object"
      ? (meta.fancypets_gps_location as Record<string, unknown>)
      : null

  if (!gps) {
    return base
  }

  return {
    ...base,
    destination_label: base.destination_label || cleanString(gps.address),
    destination_lat: base.destination_lat ?? cleanNumber(gps.latitude, -90, 90),
    destination_lng:
      base.destination_lng ?? cleanNumber(gps.longitude, -180, 180),
  }
}
