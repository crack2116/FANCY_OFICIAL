import { NextResponse } from "next/server"

import { normalizeDelivery } from "@lib/delivery"
import { retrieveOwnedOrder } from "@lib/data/orders"

export const dynamic = "force-dynamic"

/**
 * Authenticated polling endpoint for the customer's live delivery card.
 *
 * The browser never talks to the Medusa order endpoint directly: this handler
 * reuses `retrieveOwnedOrder`, which asks the protected
 * `/store/customers/me/orders/:id` route and therefore enforces ownership on the
 * backend. The response only contains delivery metadata, not the full order.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const result = await retrieveOwnedOrder(id)

  if (result.state === "found") {
    const metadata =
      (result.order.metadata as Record<string, unknown> | null | undefined) || {}

    return NextResponse.json(
      {
        order_id: result.order.id,
        delivery: normalizeDelivery(metadata.delivery),
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    )
  }

  if (result.state === "unauthorized") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  if (result.state === "not_found") {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }

  return NextResponse.json({ error: "error" }, { status: 500 })
}
