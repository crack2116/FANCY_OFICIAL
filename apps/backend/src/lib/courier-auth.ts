import {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import type { IUserModuleService, UserDTO } from "@medusajs/framework/types"

export function getUserRole(user: Pick<UserDTO, "metadata"> | null | undefined): string {
  const raw = user?.metadata?.role
  return typeof raw === "string" ? raw.trim().toLowerCase() : ""
}

export function isCourierUser(
  user: Pick<UserDTO, "metadata"> | null | undefined
): boolean {
  const role = getUserRole(user)
  return role === "delivery" || role === "courier"
}

export async function resolveActorUser(
  req: MedusaRequest | AuthenticatedMedusaRequest
): Promise<UserDTO> {
  const actorId = (req as AuthenticatedMedusaRequest).auth_context?.actor_id
  if (!actorId) {
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "Authentication required."
    )
  }

  const userService: IUserModuleService = req.scope.resolve(Modules.USER)
  const user = await userService.retrieveUser(actorId).catch(() => null)
  if (!user) {
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "Authenticated user not found."
    )
  }

  return user
}

export async function requireNonCourierAdmin(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const actorId = (req as AuthenticatedMedusaRequest).auth_context?.actor_id
  if (!actorId) {
    next()
    return
  }

  try {
    const user = await resolveActorUser(req)
    if (isCourierUser(user)) {
      res.status(403).json({
        type: "not_allowed",
        message:
          "Acceso denegado: tu cuenta es de repartidor. Usa el portal /delivery.",
      })
      return
    }
    next()
  } catch (err) {
    next(err)
  }
}
