import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import type {
  IAuthModuleService,
  IUserModuleService,
  UserDTO,
} from "@medusajs/framework/types"
import { createUsersWorkflow } from "@medusajs/medusa/core-flows"
import { isCourierUser } from "../../../lib/courier-auth"

function formatCourier(user: UserDTO) {
  const meta = (user.metadata || {}) as Record<string, unknown>
  return {
    id: user.id,
    email: user.email,
    first_name: user.first_name || "",
    last_name: user.last_name || "",
    full_name:
      [user.first_name, user.last_name].filter(Boolean).join(" ").trim() ||
      user.email,
    phone: typeof meta.phone === "string" ? meta.phone : "",
    vehicle: typeof meta.vehicle === "string" ? meta.vehicle : "",
    plate: typeof meta.plate === "string" ? meta.plate : "",
    created_at: user.created_at,
  }
}

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const userService: IUserModuleService = req.scope.resolve(Modules.USER)
  const users = await userService.listUsers({}, { take: 200 })
  const couriers = (users || [])
    .filter((u) => isCourierUser(u))
    .map(formatCourier)

  return res.status(200).json({
    count: couriers.length,
    couriers,
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const body = (req.body || {}) as Record<string, unknown>
  const email = String(body.email || "").trim().toLowerCase()
  const password = String(body.password || "")
  const firstName = String(body.first_name || "").trim()
  const lastName = String(body.last_name || "").trim()
  const phone = String(body.phone || "").trim()
  const vehicle = String(body.vehicle || "").trim()
  const plate = String(body.plate || "").trim()

  if (!email || !email.includes("@")) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Ingresa un correo electrónico válido para el repartidor."
    )
  }

  if (password.length < 6) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "La contraseña del repartidor debe tener al menos 6 caracteres."
    )
  }

  const userService: IUserModuleService = req.scope.resolve(Modules.USER)
  const existing = await userService.listUsers({ email }, { take: 1 })
  if (existing && existing.length > 0) {
    return res.status(409).json({
      type: "duplicate_error",
      message: `Ya existe una cuenta registrada con el correo ${email}.`,
    })
  }

  const authService: IAuthModuleService = req.scope.resolve(Modules.AUTH)

  const { authIdentity, error } = await authService.register("emailpass", {
    body: {
      email,
      password,
    },
  })

  if (error || !authIdentity?.id) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      error || "No se pudo registrar la credencial del repartidor."
    )
  }

  const { result: createdUsers } = await createUsersWorkflow(req.scope).run({
    input: {
      users: [
        {
          email,
          first_name: firstName || "Repartidor",
          last_name: lastName,
          metadata: {
            role: "delivery",
            phone,
            vehicle,
            plate,
          },
        },
      ],
    },
  })

  const newUser = (createdUsers as UserDTO[])[0]

  await authService.updateAuthIdentities([
    {
      id: authIdentity.id,
      app_metadata: { user_id: newUser.id },
    },
  ])

  return res.status(201).json({
    courier: formatCourier(newUser),
  })
}
