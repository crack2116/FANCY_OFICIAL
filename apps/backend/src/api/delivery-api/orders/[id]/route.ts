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
  isCourierUser,
  resolveActorUser,
} from "../../../../lib/courier-auth"
import {
  applyDeliveryUpdate,
  COURIER_ALLOWED_STATUSES,
  hydrateDeliveryWithOrderGps,
  isCourierAllowedStatus,
} from "../../../../lib/delivery"

type OrderRecord = {
  id: string
  display_id?: number | null
  metadata?: Record<string, unknown> | null
}

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const user = await resolveActorUser(req)
  const courierOnly = isCourierUser(user)
  const { id } = req.params
  const body = (req.body || {}) as Record<string, unknown>

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "metadata"],
    filters: { id },
  })

  const order = orders?.[0] as OrderRecord | undefined
  if (!order) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Order with id "${id}" not found.`
    )
  }

  const currentMetadata = (order.metadata || {}) as Record<string, unknown>
  const currentDelivery = hydrateDeliveryWithOrderGps(currentMetadata)

  if (courierOnly) {
    const matchesId =
      Boolean(currentDelivery.courier_user_id) &&
      currentDelivery.courier_user_id === user.id
    const matchesEmail =
      Boolean(currentDelivery.courier_email) &&
      Boolean(user.email) &&
      currentDelivery.courier_email!.toLowerCase() === user.email.toLowerCase()

    if (!matchesId && !matchesEmail) {
      return res.status(403).json({
        type: "not_allowed",
        message: "Este pedido no está asignado a tu cuenta de repartidor.",
      })
    }

    if (
      body.status !== undefined &&
      body.status !== currentDelivery.status &&
      !isCourierAllowedStatus(body.status)
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Estado no permitido para repartidor. Permitidos: ${COURIER_ALLOWED_STATUSES.join(", ")}.`
      )
    }
  }

  if (
    body.current_lat !== undefined &&
    body.current_lat !== null &&
    body.current_lat !== ""
  ) {
    const lat = Number(body.current_lat)
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "La latitud actual debe estar entre -90 y 90."
      )
    }
  }

  if (
    body.current_lng !== undefined &&
    body.current_lng !== null &&
    body.current_lng !== ""
  ) {
    const lng = Number(body.current_lng)
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "La longitud actual debe estar entre -180 y 180."
      )
    }
  }

  const safeUpdate: Record<string, unknown> = {}
  for (const key of [
    "status",
    "current_lat",
    "current_lng",
    "current_location",
    "eta",
    "notes",
    "note",
  ]) {
    if (body[key] !== undefined) {
      safeUpdate[key] = body[key]
    }
  }

  const nextDelivery = applyDeliveryUpdate(
    currentDelivery,
    safeUpdate,
    user.id
  )

  const orderService: IOrderModuleService = req.scope.resolve(Modules.ORDER)
  await orderService.updateOrders([
    {
      id: order.id,
      metadata: {
        ...currentMetadata,
        delivery: nextDelivery,
      },
    },
  ])

  return res.status(200).json({
    success: true,
    order_id: order.id,
    display_id: order.display_id ?? null,
    delivery: nextDelivery,
  })
}
