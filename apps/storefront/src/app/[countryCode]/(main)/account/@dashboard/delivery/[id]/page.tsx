import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { hasSessionCookie } from "@lib/data/cookies"
import { retrieveOwnedOrder } from "@lib/data/orders"
import { deliveryFromOrder } from "@lib/delivery"
import { formatEsPeDate } from "@lib/format/date"
import { t } from "@lib/i18n/translations"
import { convertToLocale } from "@lib/util/money"
import DeliveryTracking from "@modules/delivery/components/delivery-tracking"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import BackArrow from "@modules/common/icons/back"
import Divider from "@modules/common/components/divider"
import { Heading } from "@modules/common/components/ui"
import OrderItems from "@modules/order/components/order-items"
import OrderTotals from "@modules/order/components/order-totals"

type Props = {
  params: Promise<{ countryCode: string; id: string }>
  searchParams: Promise<{ reason?: string }>
}

async function loadOrder(params: Props["params"]) {
  const { countryCode, id } = await params
  const result = await retrieveOwnedOrder(id)
  return { countryCode, id, result }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { result } = await loadOrder(props.params)
  const number =
    result.state === "found" ? result.order.display_id ?? result.order.id : undefined

  return {
    title:
      number != null
        ? `${t("account.delivery")} · ${t("account.order.title", { id: number })}`
        : t("account.delivery"),
    description: t("account.delivery.description"),
    robots: { index: false, follow: false },
  }
}

export default async function DeliveryDetailPage(props: Props) {
  const { reason } = await props.searchParams
  const { countryCode, result } = await loadOrder(props.params)

  if (result.state === "unauthorized") {
    const hasCookie = await hasSessionCookie()
    if (hasCookie && reason !== "session-expired") {
      redirect(`/${countryCode}/account?reason=session-expired`)
    }
    return null
  }

  if (result.state === "error") {
    return (
      <div className="w-full" data-testid="delivery-detail-error">
        <h1 className="mb-4 text-2xl font-semibold text-[#0F352E]">
          {t("account.order.error.title")}
        </h1>
        <p role="alert" className="text-sm text-rose-500">
          {result.error}
        </p>
      </div>
    )
  }

  if (result.state === "not_found") {
    return (
      <div className="w-full" data-testid="delivery-detail-not-found">
        <h1 className="mb-4 text-2xl font-semibold text-[#0F352E]">
          {t("account.order.notFound.title")}
        </h1>
        <p className="text-sm text-slate-600">{t("account.order.notFound.body")}</p>
      </div>
    )
  }

  const order = result.order
  const delivery = deliveryFromOrder(order)
  const date = formatEsPeDate(order.created_at)
  const address = order.shipping_address
  const addressLines = [
    [address?.first_name, address?.last_name].filter(Boolean).join(" "),
    address?.address_1,
    address?.address_2,
    [address?.city, address?.province].filter(Boolean).join(", "),
    address?.phone,
  ].filter((line): line is string => Boolean(line && line.trim()))

  return (
    <div className="flex w-full flex-col gap-5" data-testid="delivery-detail-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <LocalizedClientLink
            href="/account/delivery"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 transition-colors hover:text-[#0F352E]"
          >
            <BackArrow width={14} height={14} />
            {t("account.delivery.back")}
          </LocalizedClientLink>
          <h1 className="mt-1 text-2xl font-extrabold text-[#0F352E]">
            {t("account.delivery")}
          </h1>
          <p className="text-sm text-slate-500">
            {t("account.delivery.orderNumber")}{" "}
            {order.display_id ?? order.id.slice(0, 8)}
            {date ? ` · ${date}` : ""}
          </p>
        </div>
        <LocalizedClientLink
          href={`/account/orders/details/${order.id}`}
          className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
        >
          {t("account.delivery.viewOrder")}
        </LocalizedClientLink>
      </div>

      <DeliveryTracking
        orderId={order.id}
        initialDelivery={delivery}
        orderNumber={order.display_id}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_rgba(15,53,46,0.04)]">
          <Heading level="h2" className="mb-3 text-base font-extrabold text-[#0F352E]">
            {t("account.delivery.orderSummary")}
          </Heading>
          <OrderItems items={order.items ?? []} currencyCode={order.currency_code} />
          <Divider className="my-4" />
          <OrderTotals order={order} />
        </section>

        <aside className="space-y-4">
          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_rgba(15,53,46,0.04)]">
            <h2 className="text-sm font-extrabold text-[#0F352E]">
              {t("account.order.shipping.title")}
            </h2>
            {addressLines.length > 0 ? (
              <address className="mt-2 flex flex-col gap-0.5 text-sm not-italic text-slate-600">
                {addressLines.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </address>
            ) : (
              <p className="mt-2 text-sm text-slate-500">
                {t("account.order.address.unknown")}
              </p>
            )}
          </section>

          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_rgba(15,53,46,0.04)]">
            <h2 className="text-sm font-extrabold text-[#0F352E]">
              {t("account.delivery.orderTotal")}
            </h2>
            <p className="mt-1 text-2xl font-extrabold text-[#F36F21]">
              {convertToLocale({
                amount: order.total,
                currency_code: order.currency_code,
              })}
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}
