import {
  applyDeliveryUpdate,
  COURIER_ALLOWED_STATUSES,
  hydrateDeliveryWithOrderGps,
  isCourierAllowedStatus,
} from "../delivery"
import {
  getUserRole,
  isCourierUser,
  requireNonCourierAdmin,
} from "../courier-auth"

describe("delivery courier helpers", () => {
  it("hydrates checkout GPS coordinates when delivery destination is empty", () => {
    const result = hydrateDeliveryWithOrderGps({
      fancypets_gps_location: {
        latitude: -12.1191,
        longitude: -77.0312,
        address: "Av. Larco 345, Miraflores",
      },
    })

    expect(result.status).toBe("pending")
    expect(result.destination_lat).toBe(-12.1191)
    expect(result.destination_lng).toBe(-77.0312)
    expect(result.destination_label).toBe("Av. Larco 345, Miraflores")
  })

  it("preserves courier_user_id and courier_email on partial GPS updates", () => {
    const assigned = applyDeliveryUpdate(
      null,
      {
        status: "preparing",
        courier_user_id: "usr_courier_1",
        courier_email: "moto1@fancypets.pe",
        courier_name: "Carlos Moto",
        vehicle: "Moto",
        plate: "ABC-123",
      },
      "usr_admin_1"
    )

    const moved = applyDeliveryUpdate(
      assigned,
      {
        status: "on_the_way",
        current_lat: -12.095,
        current_lng: -77.035,
        current_location: "Av. Arequipa 1200",
      },
      "usr_courier_1"
    )

    expect(moved.courier_user_id).toBe("usr_courier_1")
    expect(moved.courier_email).toBe("moto1@fancypets.pe")
    expect(moved.courier_name).toBe("Carlos Moto")
    expect(moved.status).toBe("on_the_way")
    expect(moved.current_lat).toBe(-12.095)
    expect(moved.current_lng).toBe(-77.035)
    expect(moved.timeline.length).toBeGreaterThanOrEqual(2)
  })

  it("restricts courier statuses to delivery progression states", () => {
    for (const status of COURIER_ALLOWED_STATUSES) {
      expect(isCourierAllowedStatus(status)).toBe(true)
    }
    expect(isCourierAllowedStatus("pending")).toBe(false)
    expect(isCourierAllowedStatus("preparing")).toBe(false)
    expect(isCourierAllowedStatus("cancelled")).toBe(false)
    expect(isCourierAllowedStatus("invalid")).toBe(false)
  })
})

describe("courier RBAC isolation", () => {
  it("detects delivery and courier roles case-insensitively", () => {
    expect(getUserRole({ metadata: { role: "Delivery" } })).toBe("delivery")
    expect(isCourierUser({ metadata: { role: "delivery" } })).toBe(true)
    expect(isCourierUser({ metadata: { role: "courier" } })).toBe(true)
    expect(isCourierUser({ metadata: { role: "admin" } })).toBe(false)
    expect(isCourierUser({ metadata: {} })).toBe(false)
  })

  it("blocks courier users from admin routes with 403", async () => {
    const json = jest.fn()
    const status = jest.fn(() => ({ json }))
    const next = jest.fn()
    const req = {
      auth_context: { actor_id: "usr_courier_1" },
      scope: {
        resolve: () => ({
          retrieveUser: jest.fn().mockResolvedValue({
            id: "usr_courier_1",
            email: "moto@fancypets.pe",
            metadata: { role: "delivery" },
          }),
        }),
      },
    } as never
    const res = { status } as never

    await requireNonCourierAdmin(req, res, next)

    expect(status).toHaveBeenCalledWith(403)
    expect(next).not.toHaveBeenCalled()
  })

  it("allows non-courier admin users through requireNonCourierAdmin", async () => {
    const status = jest.fn()
    const next = jest.fn()
    const req = {
      auth_context: { actor_id: "usr_admin_1" },
      scope: {
        resolve: () => ({
          retrieveUser: jest.fn().mockResolvedValue({
            id: "usr_admin_1",
            email: "admin@fancypets.pe",
            metadata: {},
          }),
        }),
      },
    } as never
    const res = { status } as never

    await requireNonCourierAdmin(req, res, next)

    expect(status).not.toHaveBeenCalled()
    expect(next).toHaveBeenCalledTimes(1)
  })
})
