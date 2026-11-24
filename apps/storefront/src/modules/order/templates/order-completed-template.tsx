import { Heading } from "@modules/common/components/ui"
import { t } from "@lib/i18n/translations"
import { cookies as nextCookies } from "next/headers"

import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Help from "@modules/order/components/help"
import Items from "@modules/order/components/items"
import OnboardingCta from "@modules/order/components/onboarding-cta"
import OrderDetails from "@modules/order/components/order-details"
import ShippingDetails from "@modules/order/components/shipping-details"
import PaymentDetails from "@modules/order/components/payment-details"
import { HttpTypes } from "@medusajs/types"

type OrderCompletedTemplateProps = {
  order: HttpTypes.StoreOrder
}

/**
 * Guest order confirmation.
 *
 * Reached through the PUBLIC `GET /store/orders/:id`, which Medusa leaves
 * unauthenticated on purpose because a shopper who just paid has no session yet.
 * That route is untouched: the account order detail uses a different, protected
 * read.
 *
 * The items, delivery and payment blocks are the same components the account
 * detail renders, so both surfaces agree on wording, labels and totals.
 */
export default async function OrderCompletedTemplate({
  order,
}: OrderCompletedTemplateProps) {
  const cookies = await nextCookies()

  const isOnboarding = cookies.get("_medusa_onboarding")?.value === "true"

  return (
    <div className="bg-[#FAF8F4] py-6 sm:py-10 min-h-[calc(100vh-64px)]">
      <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 flex flex-col gap-y-6">
        {isOnboarding && <OnboardingCta orderId={order.id} />}
        <div
          className="w-full rounded-2xl border border-[#E7E5DF] bg-white p-5 sm:p-8 shadow-xs flex flex-col gap-6 overflow-hidden"
          data-testid="order-complete-container"
        >
          <div className="flex items-start gap-3.5">
            <span
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"
              aria-hidden="true"
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 13l4 4L19 7" />
              </svg>
            </span>
            <div className="min-w-0">
              <Heading
                level="h1"
                className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F352E]"
              >
                {t("order.confirmed.title")}
              </Heading>
              <p className="mt-1 text-sm sm:text-base font-medium text-[#4B5563]">
                {t("order.confirmed.description")}
              </p>
            </div>
          </div>

          <OrderDetails order={order} />

          <Divider className="!my-0" />

          <div className="flex flex-col gap-4">
            <Heading level="h2" className="text-lg font-bold text-[#0F352E]">
              {t("account.order.items.title")}
            </Heading>
            <Items order={order} />
          </div>

          <Divider className="!my-0" />

          <div className="flex flex-col gap-4">
            <Heading level="h2" className="text-lg font-bold text-[#0F352E]">
              {t("account.order.totals.title")}
            </Heading>
            <CartTotals totals={order} />
          </div>

          <Divider className="!my-0" />

          <ShippingDetails order={order} />

          <Divider className="!my-0" />

          <PaymentDetails order={order} />

          <Divider className="!my-0" />

          <Help />

          <div className="pt-2">
            <LocalizedClientLink
              href="/store"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-[#0F352E] px-6 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#164A40]"
            >
              Seguir comprando
            </LocalizedClientLink>
          </div>
        </div>
      </div>
    </div>
  )
}