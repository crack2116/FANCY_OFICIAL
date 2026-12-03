/**
 * Admin delivery management for a single order.
 *
 * `GET  /admin/orders/:id/delivery` — read the current delivery record.
 * `POST /admin/orders/:id/delivery` — create or update the delivery record.
 *
 * The delivery lives in `order.metadata.delivery` (see src/lib/delivery.ts), so
 * this route only needs the order module and does not introduce a new table or
 * migration. Every update keeps the rest of the order metadata untouched.
 */
import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import type { IOrderModuleService } from "@medusajs/framework/types"
import {
  applyDeliveryUpdate,
  hydrateDeliveryWithOrderGps,
} from "../../../../../lib/delivery"

type OrderWithMetadata = {
  id: string
  display_id?: number | null
  metadata?: Record<string, unknown> | null
}

async function loadOrder(
  req: AuthenticatedMedusaRequest,
  id: string
): Promise<OrderWithMetadata> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "metadata"],
    filters: { id },
  })

  const order = orders?.[0] as OrderWithMetadata | undefined
  if (!order) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Order with id "${id}" not found.`
    )
  }

  return order
}

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { id } = req.params
  const order = await loadOrder(req, id)
  const metadata = (order.metadata as Record<string, unknown>) || {}

  return res.status(200).json({
    order_id: order.id,
    display_id: order.display_id ?? null,
    delivery: hydrateDeliveryWithOrderGps(metadata),
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { id } = req.params
  const body = (req.body || {}) as Record<string, unknown>
  const order = await loadOrder(req, id)
  const orderService: IOrderModuleService = req.scope.resolve(Modules.ORDER)
  const actorId = req.auth_context?.actor_id || "admin"

  // Numeric coordinates are optional, but if supplied they must be valid.
  for (const field of [
    "current_lat",
    "destination_lat",
  ] as const) {
    if (body[field] !== undefined && body[field] !== null && body[field] !== "") {
      const value = Number(body[field])
      if (!Number.isFinite(value) || value < -90 || value > 90) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `La latitud ${field} debe estar entre -90 y 90.`
        )
      }
    }
  }

  for (const field of [
    "current_lng",
    "destination_lng",
  ] as const) {
    if (body[field] !== undefined && body[field] !== null && body[field] !== "") {
      const value = Number(body[field])
      if (!Number.isFinite(value) || value < -180 || value > 180) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `La longitud ${field} debe estar entre -180 y 180.`
        )
      }
    }
  }

  const currentMetadata = (order.metadata as Record<string, unknown>) || {}
  const delivery = applyDeliveryUpdate(
    hydrateDeliveryWithOrderGps(currentMetadata),
    body,
    actorId
  )

  await orderService.updateOrders([
    {
      id: order.id,
      metadata: {
        ...currentMetadata,
        delivery,
      },
    },
  ])

  return res.status(200).json({
    success: true,
    order_id: order.id,
    display_id: order.display_id ?? null,
    delivery,
  })
}
