import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { hasSessionCookie } from "@lib/data/cookies"
import { listOrders } from "@lib/data/orders"
import { t } from "@lib/i18n/translations"
import DeliveryOverview from "@modules/account/components/delivery-overview"

export const metadata: Metadata = {
  title: t("account.delivery"),
  description: t("account.delivery.description"),
  robots: { index: false, follow: false },
}

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ reason?: string }>
}

export default async function DeliveryPage(props: Props) {
  const { countryCode } = await props.params
  const { reason } = await props.searchParams

  const [result, hasCookie] = await Promise.all([
    listOrders(50, 0),
    hasSessionCookie(),
  ])

  if (result.state === "unauthorized") {
    if (hasCookie && reason !== "session-expired") {
      redirect(`/${countryCode}/account?reason=session-expired`)
    }
    return null
  }

  if (result.state === "error") {
    return (
      <div className="w-full" data-testid="delivery-page-wrapper">
        <div className="mb-6 flex flex-col gap-y-1.5">
          <h1 className="text-2xl font-bold text-[#0F352E]">
            {t("account.delivery")}
          </h1>
        </div>
        <p role="alert" className="text-sm text-rose-500">
          {result.error}
        </p>
      </div>
    )
  }

  return (
    <div className="w-full" data-testid="delivery-page-wrapper">
      <div className="mb-6 flex flex-col gap-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#F36F21]">
          {t("account.delivery")}
        </p>
        <h1 className="text-2xl font-bold text-[#0F352E]">
          {t("account.delivery")}
        </h1>
        <p className="text-sm text-slate-600">{t("account.delivery.body")}</p>
      </div>

      <DeliveryOverview orders={result.orders} />
    </div>
  )
}
