import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  getUserRole,
  isCourierUser,
  resolveActorUser,
} from "../../../lib/courier-auth"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const user = await resolveActorUser(req)
  const meta = (user.metadata || {}) as Record<string, unknown>
  const role = getUserRole(user) || "admin"
  const courier = isCourierUser(user)

  return res.status(200).json({
    user: {
      id: user.id,
      email: user.email,
      first_name: user.first_name || "",
      last_name: user.last_name || "",
      role,
      is_courier: courier,
      is_admin: !courier,
      phone: typeof meta.phone === "string" ? meta.phone : "",
      vehicle: typeof meta.vehicle === "string" ? meta.vehicle : "",
      plate: typeof meta.plate === "string" ? meta.plate : "",
    },
  })
}
