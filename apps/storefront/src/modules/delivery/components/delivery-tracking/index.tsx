"use client"

import { useCallback, useEffect, useState } from "react"

import { t } from "@lib/i18n/translations"
import {
  DELIVERY_STATUS_META,
  deliveryStatusDescription,
  etaCountdownLabel,
  formatDeliveryEta,
  formatDeliveryTimestamp,
  normalizeDelivery,
  type DeliveryInfo,
} from "@lib/delivery"
import DeliveryMap from "@modules/delivery/components/delivery-map"
import DeliveryProgress from "@modules/delivery/components/delivery-progress"
import DeliveryStatusBadge from "@modules/delivery/components/delivery-status-badge"

type DeliveryTrackingProps = {
  orderId: string
  initialDelivery: DeliveryInfo
  orderNumber?: number | string | null
}

const DeliveryTracking = ({
  orderId,
  initialDelivery,
  orderNumber,
}: DeliveryTrackingProps) => {
  const [delivery, setDelivery] = useState<DeliveryInfo>(initialDelivery)
  const [refreshing, setRefreshing] = useState(false)

  // Re-render every 30s so the relative ETA stays honest even when the admin
  // has not changed anything.
  useEffect(() => {
    const interval = setInterval(() => {
      setDelivery((current) => ({ ...current }))
    }, 30_000)
    return () => clearInterval(interval)
  }, [])

  const refresh = useCallback(async () => {
    setRefreshing(true)
    try {
      const response = await fetch(`/api/delivery/${orderId}`, {
        cache: "no-store",
      })
      if (!response.ok) return
      const data = (await response.json()) as { delivery?: unknown }
      if (data.delivery) {
        setDelivery(normalizeDelivery(data.delivery))
      }
    } catch {
      // Keep the last known state. The next poll will retry.
    } finally {
      setRefreshing(false)
    }
  }, [orderId])

  useEffect(() => {
    const interval = setInterval(refresh, 30_000)
    return () => clearInterval(interval)
  }, [refresh])

  const etaLabel = formatDeliveryEta(delivery.eta)
  const countdown = etaCountdownLabel(delivery.eta)
  const lastUpdate = formatDeliveryTimestamp(delivery.updated_at)
  const deliveredAt = formatDeliveryTimestamp(delivery.delivered_at)
  const cancelledAt = formatDeliveryTimestamp(delivery.cancelled_at)
  const phone = delivery.courier_phone?.replace(/[^\d+]/g, "") || null
  const timeline = delivery.timeline.slice().reverse()

  const etaHeadline =
    delivery.status === "delivered"
      ? t("delivery.status.delivered")
      : delivery.status === "cancelled"
        ? t("delivery.status.cancelled")
        : etaLabel || t("account.delivery.etaUnknown")

  const etaDetail =
    delivery.status === "delivered"
      ? deliveredAt
        ? `${t("account.delivery.deliveredAt")} ${deliveredAt}`
        : t("account.delivery.delivered")
      : delivery.status === "cancelled"
        ? cancelledAt
          ? `${t("account.delivery.cancelledAt")} ${cancelledAt}`
          : t("account.delivery.cancelled")
        : countdown || t("account.delivery.pendingCourier")

  return (
    <section
      className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_40px_rgba(15,53,46,0.06)] sm:p-6"
      aria-labelledby="delivery-tracking-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#F36F21]">
            {t("account.delivery.trackingTitle")}
          </p>
          <h2
            id="delivery-tracking-heading"
            className="mt-1 text-xl font-extrabold tracking-tight text-[#0F352E]"
          >
            {orderNumber != null
              ? `${t("account.delivery.orderNumber")} ${orderNumber}`
              : t("account.delivery.trackingTitle")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {t("account.delivery.trackingBody")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <DeliveryStatusBadge status={delivery.status} />
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <svg
              viewBox="0 0 24 24"
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
            </svg>
            Actualizar
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#F36F21] via-[#F5852F] to-[#F5A623] p-5 text-white shadow-lg shadow-orange-200/50">
          <div className="absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/15" />
          <div className="absolute -bottom-12 -left-8 h-28 w-28 rounded-full bg-black/5" />
          <div className="relative">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/80">
              {t("account.delivery.eta")}
            </p>
            <p className="mt-1 text-3xl font-extrabold leading-tight tracking-tight">
              {etaHeadline}
            </p>
            <p className="mt-1 text-sm font-semibold text-white/90">{etaDetail}</p>
            <div className="mt-4 flex items-center gap-2 text-[11px] font-semibold text-white/85">
              <span className="flex h-2 w-2 rounded-full bg-white shadow-[0_0_0_4px_rgba(255,255,255,0.18)]" />
              {t("account.delivery.lastUpdate")}: {lastUpdate || t("account.delivery.noUpdates")}
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-slate-50/70 p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
            {t("account.delivery.courier")}
          </p>
          {delivery.courier_name ? (
            <div className="mt-2 space-y-1.5 text-sm">
              <p className="text-base font-extrabold text-[#0F352E]">
                {delivery.courier_name}
              </p>
              {delivery.vehicle || delivery.plate ? (
                <p className="text-slate-500">
                  {[delivery.vehicle, delivery.plate].filter(Boolean).join(" · ")}
                </p>
              ) : null}
              {delivery.tracking_code ? (
                <p className="text-xs text-slate-500">
                  {t("account.delivery.code")}:{" "}
                  <span className="font-mono font-bold text-slate-700">
                    {delivery.tracking_code}
                  </span>
                </p>
              ) : null}
              {phone ? (
                <a
                  href={`tel:${phone}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0F352E] px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#174A40]"
                >
                  {t("account.delivery.contact")}
                </a>
              ) : null}
            </div>
          ) : (
            <p className="mt-2 text-sm font-medium text-slate-500">
              {t("account.delivery.pendingCourier")}
            </p>
          )}
          <div className="mt-4 border-t border-slate-200/80 pt-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
              {t("account.delivery.currentLocation")}
            </p>
            <p className="mt-1 text-sm font-semibold text-[#0F352E]">
              {delivery.current_location || "—"}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-5 rounded-3xl border border-slate-200/80 p-4 sm:p-5">
        <DeliveryProgress status={delivery.status} />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div>
          <h3 className="mb-2 text-sm font-extrabold text-[#0F352E]">
            {t("account.delivery.map")}
          </h3>
          <DeliveryMap delivery={delivery} />
        </div>

        <div>
          <h3 className="mb-2 text-sm font-extrabold text-[#0F352E]">
            {t("account.delivery.timeline")}
          </h3>
          <div className="rounded-3xl border border-slate-200/80 bg-white p-4">
            {timeline.length > 0 ? (
              <ol className="relative m-0 list-none space-y-4 p-0">
                {timeline.map((event, index) => {
                  const eventMeta = DELIVERY_STATUS_META[event.status]
                  return (
                    <li key={`${event.at}-${event.status}-${index}`} className="relative flex gap-3">
                      <span className="relative flex w-5 shrink-0 justify-center">
                        <span
                          className={[
                            "mt-1 h-2.5 w-2.5 rounded-full",
                            index === 0 ? "bg-[#F36F21] ring-4 ring-[#FFF0E4]" : "bg-slate-300",
                          ].join(" ")}
                        />
                        {index < timeline.length - 1 ? (
                          <span className="absolute top-4 h-[calc(100%+4px)] w-px bg-slate-200" />
                        ) : null}
                      </span>
                      <div className="min-w-0 pb-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <p className="text-sm font-bold text-[#0F352E]">
                            {t(eventMeta.labelKey)}
                          </p>
                          <span className="text-[10px] font-medium text-slate-400">
                            {formatDeliveryTimestamp(event.at)}
                          </span>
                        </div>
                        {event.location ? (
                          <p className="mt-0.5 text-xs text-slate-500">{event.location}</p>
                        ) : null}
                        {event.note ? (
                          <p className="mt-1 text-xs text-slate-500">{event.note}</p>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ol>
            ) : (
              <div className="py-2">
                <p className="text-sm font-semibold text-[#0F352E]">
                  {deliveryStatusDescription(delivery.status)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {t("account.delivery.noTimeline")}
                </p>
              </div>
            )}
          </div>

          {delivery.notes ? (
            <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
              <span className="font-bold">{t("account.delivery.notes")}: </span>
              {delivery.notes}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}

export default DeliveryTracking
