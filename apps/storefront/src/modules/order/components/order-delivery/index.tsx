/**
 * Where the order is going: the shipping address snapshot, the contact details
 * and the shipping method chosen at checkout.
 *
 * THE ADDRESS COMES FROM THE ORDER, NOT FROM THE CUSTOMER
 * `order.shipping_address` is the copy stored when the order was placed. Reading
 * the customer's current saved address instead would show a delivery address the
 * shopper never used for this order.
 *
 * NO `undefined`, NO `null`, NO EMPTY BULLET
 * Every line is filtered before rendering and the block falls back to one honest
 * sentence when the order recorded nothing. A missing value is a data fact, not
 * a rendering bug, so it is stated rather than printed as "undefined".
 *
 * There is no district or region column in Medusa's `order_address`; `city` is
 * labelled "Distrito o ciudad" and `province` "Departamento o región", matching
 * the saved-address form so a shopper reads the same labels in both places.
 */

import { HttpTypes } from "@medusajs/types"
import { t } from "@lib/i18n/translations"
import { convertToLocale } from "@lib/util/money"
import { Heading } from "@modules/common/components/ui"

/** Drop empty fragments so a line is never rendered as ", ,". */
function joinParts(parts: (string | null | undefined)[]): string[] {
  return parts
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter((part) => part.length > 0)
}

function AddressBlock({
  title,
  address,
  testId,
}: {
  title: string
  address?: HttpTypes.StoreOrderAddress | null
  testId: string
}) {
  const lines = joinParts([
    [address?.first_name, address?.last_name].filter(Boolean).join(" "),
    address?.company,
    address?.address_1,
    address?.address_2,
    [address?.postal_code, address?.city].filter(Boolean).join(" "),
    address?.province,
    address?.country_code?.toUpperCase(),
    address?.phone,
  ])

  return (
    <div className="min-w-0" data-testid={testId}>
      <p className="txt-medium-plus text-ui-fg-base mb-1">{title}</p>
      {lines.length > 0 ? (
        <address className="not-italic flex flex-col">
          {lines.map((line, index) => (
            <span
              key={`${testId}-${index}`}
              className="txt-medium text-ui-fg-subtle break-words"
            >
              {line}
            </span>
          ))}
        </address>
      ) : (
        <p className="txt-medium text-ui-fg-subtle">{t("account.order.address.unknown")}</p>
      )}
    </div>
  )
}

type OrderGpsMetadata = {
  address?: string
  reference?: string
  mapsUrl?: string
}

const OrderDelivery = ({ order }: { order: HttpTypes.StoreOrder }) => {
  const shippingMethod = order.shipping_methods?.[0]
  const gps = (order.metadata as Record<string, unknown> | undefined)
    ?.fancypets_gps_location as OrderGpsMetadata | undefined
  const safeMapsUrl =
    gps?.mapsUrl && /^https?:\/\//i.test(gps.mapsUrl) ? gps.mapsUrl : null

  return (
    <section aria-labelledby="order-delivery-heading" data-testid="order-delivery">
      <Heading id="order-delivery-heading" level="h2" className="text-large-semi mb-3">
        {t("account.order.shipping.title")}
      </Heading>
      <div className="grid grid-cols-1 medium:grid-cols-3 gap-6">
        <AddressBlock
          title={t("account.order.shipping.title")}
          address={order.shipping_address}
          testId="shipping-address-summary"
        />
        <div data-testid="shipping-billing-summary">
          <AddressBlock
            title={t("account.order.billing.title")}
            address={order.billing_address ?? order.shipping_address}
            testId="billing-address-summary"
          />
        </div>
        <div className="min-w-0" data-testid="shipping-method-summary">
          <p className="txt-medium-plus text-ui-fg-base mb-1">
            {t("account.order.shippingMethod.title")}
          </p>
          {shippingMethod ? (
            <>
              <span className="txt-medium text-ui-fg-subtle break-words" data-testid="shipping-method-name">
                {shippingMethod.name}
              </span>
              <span className="block txt-medium text-ui-fg-subtle" data-testid="shipping-method-amount">
                {convertToLocale({
                  amount: shippingMethod.total ?? shippingMethod.amount ?? 0,
                  currency_code: order.currency_code,
                })}
              </span>
            </>
          ) : (
            <span className="txt-medium text-ui-fg-subtle">
              {t("account.order.shippingMethod.none")}
            </span>
          )}
        </div>
      </div>
      {safeMapsUrl && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-emerald-900">Ubicación GPS</span>
            <a
              href={safeMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-emerald-700 hover:text-emerald-900 underline underline-offset-2"
            >
              Ver en Google Maps
            </a>
          </div>
          {gps?.address && (
            <p className="text-[#4B5563] break-words">{gps.address}</p>
          )}
          {gps?.reference && (
            <p className="text-[#4B5563] break-words">
              Referencia: {gps.reference}
            </p>
          )}
        </div>
      )}
    </section>
  )
}

export default OrderDelivery