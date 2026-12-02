import { t } from "@lib/i18n/translations"
import {
  DELIVERY_STATUS_META,
  DELIVERY_TRACKING_STEPS,
  deliveryStatusLabel,
  deliveryStepIndex,
  type DeliveryStatus,
} from "@lib/delivery"

const DeliveryProgress = ({
  status,
  compact = false,
}: {
  status: DeliveryStatus
  compact?: boolean
}) => {
  const current = deliveryStepIndex(status)
  const cancelled = status === "cancelled"

  if (cancelled) {
    return (
      <div
        className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
        role="status"
      >
        {deliveryStatusLabel("cancelled")}
      </div>
    )
  }

  return (
    <div aria-label={t("account.delivery.progress")} role="group">
      <div className="flex items-center">
        {DELIVERY_TRACKING_STEPS.map((step, index) => {
          const reached = index <= current
          const active = index === current
          return (
            <div key={step} className="flex min-w-0 flex-1 items-center last:flex-none">
              <span
                className={[
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-bold transition-colors",
                  reached
                    ? "border-[#F36F21] bg-[#F36F21] text-white"
                    : "border-slate-200 bg-white text-slate-400",
                  active ? "ring-4 ring-[#FFF0E4]" : "",
                ].join(" ")}
                title={deliveryStatusLabel(step)}
              >
                {index + 1}
              </span>
              {index < DELIVERY_TRACKING_STEPS.length - 1 ? (
                <span
                  className={[
                    "mx-1 h-0.5 min-w-[8px] flex-1 rounded-full",
                    index < current ? "bg-[#F36F21]" : "bg-slate-200",
                  ].join(" ")}
                />
              ) : null}
            </div>
          )
        })}
      </div>
      {!compact ? (
        <div className="mt-3 grid grid-cols-4 gap-x-2 gap-y-2 text-[9px] leading-tight text-slate-500 sm:grid-cols-8">
          {DELIVERY_TRACKING_STEPS.map((step, index) => (
            <span
              key={step}
              className={
                index <= current
                  ? "font-semibold text-[#0F352E]"
                  : "text-slate-400"
              }
            >
              {t(DELIVERY_STATUS_META[step].labelKey)}
            </span>
          ))}
        </div>
      ) : null}
      <p className="mt-2 text-xs font-medium text-slate-500">
        {t("account.delivery.step", {
          step: current + 1,
          total: DELIVERY_TRACKING_STEPS.length,
        })}
      </p>
    </div>
  )
}

export default DeliveryProgress
