import { HttpTypes } from "@medusajs/types"

import {
  deliveryFromOrder,
  formatDeliveryEta,
  type DeliveryInfo,
} from "@lib/delivery"
import { formatEsPeDate } from "@lib/format/date"
import { t } from "@lib/i18n/translations"
import { convertToLocale } from "@lib/util/money"
import DeliveryProgress from "@modules/delivery/components/delivery-progress"
import DeliveryStatusBadge from "@modules/delivery/components/delivery-status-badge"
import { Button } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "@modules/products/components/thumbnail"

function itemCount(order: HttpTypes.StoreOrder): number {
  return (order.items ?? []).reduce((total, item) => total + (item.quantity ?? 0), 0)
}

function DeliveryCard({
  order,
  delivery,
}: {
  order: HttpTypes.StoreOrder
  delivery: DeliveryInfo
}) {
  const date = formatEsPeDate(order.created_at)
  const eta = formatDeliveryEta(delivery.eta)
  const items = order.items ?? []
  const units = itemCount(order)

  return (
    <article className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,53,46,0.05)]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
            {t("account.delivery.orderNumber")}
          </p>
          <p className="text-base font-extrabold text-[#0F352E]">
            #{order.display_id ?? order.id.slice(0, 8)}
          </p>
          {date ? <p className="mt-0.5 text-xs text-slate-400">{date}</p> : null}
        </div>
        <DeliveryStatusBadge status={delivery.status} />
      </div>

      <div className="grid gap-4 px-4 py-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] sm:px-5">
        <div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {items.slice(0, 4).map((item) => (
              <div key={item.id} className="w-16 shrink-0">
                <Thumbnail
                  thumbnail={item.thumbnail}
                  size="full"
                  className="w-16"
                  alt={t("account.order.item.imageAlt", { title: item.title })}
                />
                <p className="mt-1 line-clamp-1 text-[10px] font-medium text-slate-500">
                  {item.title}
                </p>
              </div>
            ))}
            {items.length === 0 ? (
              <p className="text-xs text-slate-400">{t("empty.state.title")}</p>
            ) : null}
          </div>
          <p className="mt-2 text-xs font-medium text-slate-500">
            {units === 1
              ? t("account.delivery.itemsOne")
              : t("account.delivery.items", { count: units })}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-1">
          <div className="rounded-2xl bg-slate-50 px-3 py-2">
            <p className="font-semibold uppercase tracking-wide text-slate-400">
              {t("account.delivery.eta")}
            </p>
            <p className="mt-0.5 font-extrabold text-[#0F352E]">
              {eta || t("account.delivery.etaUnknown")}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 px-3 py-2">
            <p className="font-semibold uppercase tracking-wide text-slate-400">
              {t("account.delivery.courier")}
            </p>
            <p className="mt-0.5 truncate font-extrabold text-[#0F352E]">
              {delivery.courier_name || t("account.delivery.courierUnassigned")}
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-100 px-4 py-3.5 sm:px-5">
        <DeliveryProgress status={delivery.status} compact />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-extrabold text-[#0F352E]">
            {convertToLocale({
              amount: order.total,
              currency_code: order.currency_code,
            })}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <LocalizedClientLink
              href={`/account/orders/details/${order.id}`}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F36F21] rounded-full"
            >
              <Button variant="secondary" size="small">
                {t("account.delivery.viewOrder")}
              </Button>
            </LocalizedClientLink>
            <LocalizedClientLink
              href={`/account/delivery/${order.id}`}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F36F21] rounded-full"
            >
              <Button variant="brand" size="small">
                {t("account.delivery.view")}
              </Button>
            </LocalizedClientLink>
          </div>
        </div>
      </div>
    </article>
  )
}

const DeliveryOverview = ({ orders }: { orders: HttpTypes.StoreOrder[] }) => {
  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center gap-y-4 rounded-3xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center">
        <h2 className="text-lg font-bold text-[#0F352E]">
          {t("account.delivery.empty.title")}
        </h2>
        <p className="max-w-prose text-sm text-slate-500">
          {t("account.delivery.empty.body")}
        </p>
        <LocalizedClientLink href="/store">
          <Button variant="brand">{t("account.delivery.empty.cta")}</Button>
        </LocalizedClientLink>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {orders.map((order) => (
        <DeliveryCard
          key={order.id}
          order={order}
          delivery={deliveryFromOrder(order)}
        />
      ))}
    </div>
  )
}

export default DeliveryOverview
