/**
 * `GET /store/customers/me/deliveries` — delivery summaries for the signed-in
 * customer's own orders.
 *
 * WHY THIS ROUTE EXISTS
 * The customer order list (`GET /store/orders`) deliberately does not return
 * `order.metadata`, because that bag also contains server-reserved values such
 * as manual-payment signatures and COD authorization. The account Delivery
 * page still needs the delivery status for every order in the list, so this
 * route reads the metadata server-side and returns ONLY the normalized
 * `delivery` object for each row.
 *
 * OWNERSHIP
 * The customer id comes from `req.auth_context.actor_id`, never from a query
 * parameter. It is part of the query filter, so another customer's order can
 * never appear in the response.
 *
 * The core middleware authenticates `/store/customers/me*` with the customer
 * session or bearer JWT; `src/api/middlewares.ts` declares the same matcher
 * explicitly for this route.
 */
import { MedusaStoreRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"

import { normalizeDelivery } from "../../../../../lib/delivery"

type OrderDeliveryRow = {
  id: string
  display_id?: number | null
  metadata?: Record<string, unknown> | null
  created_at?: string | null
}

function toPositiveInt(value: unknown, fallback: number, max: number): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(Math.max(Math.trunc(parsed), 1), max)
}

export async function GET(
  req: MedusaStoreRequest,
  res: MedusaResponse
): Promise<void> {
  const customerId = req.auth_context?.actor_id

  if (!customerId) {
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "Customer authentication is required"
    )
  }

  const limit = toPositiveInt(req.query?.limit, 50, 100)
  const offset = Math.max(
    Math.trunc(Number(req.query?.offset) || 0),
    0
  )

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data, metadata } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "metadata", "created_at"],
    filters: {
      customer_id: customerId,
      is_draft_order: false,
    },
    pagination: { skip: offset, take: limit },
  })

  const orders = (data || []) as OrderDeliveryRow[]
  const deliveries = orders.map((order) => {
    const orderMetadata =
      (order.metadata as Record<string, unknown> | null) || {}

    return {
      order_id: order.id,
      display_id: order.display_id ?? null,
      delivery: normalizeDelivery(orderMetadata.delivery),
    }
  })

  res.status(200).json({
    deliveries,
    count:
      typeof metadata?.count === "number" ? metadata.count : deliveries.length,
    limit,
    offset,
  })
}
