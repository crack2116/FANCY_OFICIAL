/**
 * Customer-facing delivery vocabulary.
 *
 * The delivery record is stored by the admin panel inside
 * `order.metadata.delivery`. This module normalises that untrusted metadata
 * before it reaches React, and keeps the status labels, progress steps and
 * badge tones in one place.
 */

import type { HttpTypes } from "@medusajs/types"
import { t, type TranslationKey } from "@lib/i18n/translations"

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

export type DeliveryTimelineEvent = {
  status: DeliveryStatus
  label: string
  at: string
  note?: string
  location?: string
}

export type DeliveryInfo = {
  status: DeliveryStatus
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

export const DELIVERY_TRACKING_STEPS: DeliveryStatus[] = [
  "pending",
  "confirmed",
  "preparing",
  "ready",
  "picked_up",
  "on_the_way",
  "arriving",
  "delivered",
]

type DeliveryStatusMeta = {
  labelKey: TranslationKey
  descriptionKey: TranslationKey
  tone: "green" | "red" | "blue" | "orange" | "grey"
}

export const DELIVERY_STATUS_META: Record<DeliveryStatus, DeliveryStatusMeta> = {
  pending: {
    labelKey: "delivery.status.pending",
    descriptionKey: "delivery.status.pending.description",
    tone: "grey",
  },
  confirmed: {
    labelKey: "delivery.status.confirmed",
    descriptionKey: "delivery.status.confirmed.description",
    tone: "blue",
  },
  preparing: {
    labelKey: "delivery.status.preparing",
    descriptionKey: "delivery.status.preparing.description",
    tone: "orange",
  },
  ready: {
    labelKey: "delivery.status.ready",
    descriptionKey: "delivery.status.ready.description",
    tone: "orange",
  },
  picked_up: {
    labelKey: "delivery.status.picked_up",
    descriptionKey: "delivery.status.picked_up.description",
    tone: "blue",
  },
  on_the_way: {
    labelKey: "delivery.status.on_the_way",
    descriptionKey: "delivery.status.on_the_way.description",
    tone: "blue",
  },
  arriving: {
    labelKey: "delivery.status.arriving",
    descriptionKey: "delivery.status.arriving.description",
    tone: "green",
  },
  delivered: {
    labelKey: "delivery.status.delivered",
    descriptionKey: "delivery.status.delivered.description",
    tone: "green",
  },
  cancelled: {
    labelKey: "delivery.status.cancelled",
    descriptionKey: "delivery.status.cancelled.description",
    tone: "red",
  },
}

export function isDeliveryStatus(value: unknown): value is DeliveryStatus {
  return (
    typeof value === "string" &&
    (DELIVERY_STATUSES as readonly string[]).includes(value)
  )
}

function cleanString(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function cleanNumber(value: unknown, min: number, max: number): number | null {
  if (value === undefined || value === null || value === "") return null
  const number = Number(value)
  if (!Number.isFinite(number) || number < min || number > max) return null
  return number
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
            ? entry.label.trim()
            : t(DELIVERY_STATUS_META[status].labelKey),
        at,
        ...(cleanString(entry.note) ? { note: cleanString(entry.note) as string } : {}),
        ...(cleanString(entry.location)
          ? { location: cleanString(entry.location) as string }
          : {}),
      } satisfies DeliveryTimelineEvent
    })
    .filter((entry): entry is DeliveryTimelineEvent => entry !== null)
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
}

export function normalizeDelivery(value: unknown): DeliveryInfo {
  const raw =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {}

  return {
    status: isDeliveryStatus(raw.status) ? raw.status : "pending",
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

export function deliveryFromOrder(order: HttpTypes.StoreOrder): DeliveryInfo {
  const metadata = (order.metadata as Record<string, unknown> | null | undefined) || {}
  const base = normalizeDelivery(metadata.delivery)
  const gps =
    metadata.fancypets_gps_location &&
    typeof metadata.fancypets_gps_location === "object"
      ? (metadata.fancypets_gps_location as Record<string, unknown>)
      : null

  if (!gps) return base

  return {
    ...base,
    destination_label: base.destination_label || cleanString(gps.address),
    destination_lat: base.destination_lat ?? cleanNumber(gps.latitude, -90, 90),
    destination_lng: base.destination_lng ?? cleanNumber(gps.longitude, -180, 180),
  }
}

export function deliveryStatusLabel(status: DeliveryStatus): string {
  return t(DELIVERY_STATUS_META[status].labelKey)
}

export function deliveryStatusDescription(status: DeliveryStatus): string {
  return t(DELIVERY_STATUS_META[status].descriptionKey)
}

export function deliveryStepIndex(status: DeliveryStatus): number {
  if (status === "cancelled") return -1
  const index = DELIVERY_TRACKING_STEPS.indexOf(status)
  return index === -1 ? 0 : index
}

export function isDeliveryActive(status: DeliveryStatus): boolean {
  return status !== "delivered" && status !== "cancelled"
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function formatDeliveryEta(eta: string | null): string | null {
  if (!eta) return null
  const date = new Date(eta)
  if (Number.isNaN(date.getTime())) return null

  const now = new Date()
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)

  const time = new Intl.DateTimeFormat("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)

  if (isSameDay(date, now)) return `Hoy, ${time}`
  if (isSameDay(date, tomorrow)) return `Mañana, ${time}`

  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

export function formatDeliveryTimestamp(value: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

export function etaCountdownLabel(eta: string | null): string | null {
  if (!eta) return null
  const date = new Date(eta)
  if (Number.isNaN(date.getTime())) return null

  const diffMinutes = Math.round((date.getTime() - Date.now()) / 60000)
  if (diffMinutes <= 0) return "Llegada estimada"
  if (diffMinutes < 60) return `Llega en ${diffMinutes} min`
  const hours = Math.floor(diffMinutes / 60)
  const minutes = diffMinutes % 60
  return minutes > 0
    ? `Llega en ${hours} h ${minutes} min`
    : `Llega en ${hours} h`
}
