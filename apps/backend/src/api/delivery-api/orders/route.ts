import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  isCourierUser,
  resolveActorUser,
} from "../../../lib/courier-auth"
import { hydrateDeliveryWithOrderGps } from "../../../lib/delivery"

type ShippingAddress = {
  first_name?: string | null
  last_name?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  phone?: string | null
}

type OrderRow = {
  id: string
  display_id?: number | null
  status?: string | null
  email?: string | null
  created_at?: string | null
  metadata?: Record<string, unknown> | null
  shipping_address?: ShippingAddress | null
  items?: Array<{ id?: string; title?: string; quantity?: number }> | null
}

function isOrderAssignedToCourier(
  delivery: ReturnType<typeof hydrateDeliveryWithOrderGps>,
  userId: string,
  userEmail: string
): boolean {
  if (delivery.courier_user_id && delivery.courier_user_id === userId) {
    return true
  }
  if (
    delivery.courier_email &&
    userEmail &&
    delivery.courier_email.toLowerCase() === userEmail.toLowerCase()
  ) {
    return true
  }
  return false
}

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const user = await resolveActorUser(req)
  const courierOnly = isCourierUser(user)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "status",
      "email",
      "created_at",
      "metadata",
      "shipping_address.*",
      "items.id",
      "items.title",
      "items.quantity",
    ],
    filters: {
      is_draft_order: false,
    },
    pagination: {
      skip: 0,
      take: 100,
    },
  })

  const rawOrders = ((data || []) as OrderRow[]).sort((a, b) => {
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0
    return tb - ta
  })

  const deliveries = rawOrders
    .filter((order) => order.status !== "canceled")
    .map((order) => {
      const metadata = (order.metadata || {}) as Record<string, unknown>
      const delivery = hydrateDeliveryWithOrderGps(metadata)
      return { order, metadata, delivery }
    })
    .filter(({ delivery }) => {
      if (!courierOnly) return true
      return isOrderAssignedToCourier(delivery, user.id, user.email || "")
    })
    .map(({ order, metadata, delivery }) => {
      const addr = order.shipping_address || {}
      const customerName =
        [addr.first_name, addr.last_name].filter(Boolean).join(" ").trim() ||
        order.email ||
        "Cliente"
      const addressLine = [
        addr.address_1,
        addr.address_2,
        addr.city,
        addr.province,
      ]
        .filter(Boolean)
        .join(", ")
      const gps =
        metadata.fancypets_gps_location &&
        typeof metadata.fancypets_gps_location === "object"
          ? (metadata.fancypets_gps_location as Record<string, unknown>)
          : null

      return {
        id: order.id,
        display_id: order.display_id ?? null,
        created_at: order.created_at ?? null,
        order_status: order.status ?? "pending",
        customer_name: customerName,
        customer_phone: addr.phone || "",
        address_line: addressLine || "Sin dirección registrada",
        gps_reference:
          gps && typeof gps.reference === "string" ? gps.reference : "",
        gps_maps_url:
          gps && typeof gps.mapsUrl === "string" ? gps.mapsUrl : "",
        items: (order.items || []).map((item) => ({
          title: item.title || "Producto",
          quantity: Number(item.quantity || 1),
        })),
        delivery,
      }
    })

  return res.status(200).json({
    scope: courierOnly ? "assigned" : "all",
    count: deliveries.length,
    orders: deliveries,
  })
}
