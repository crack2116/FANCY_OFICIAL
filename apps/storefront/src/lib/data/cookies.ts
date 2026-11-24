import "server-only"
import { cookies as nextCookies, headers } from "next/headers"

async function shouldUseSecureCookies(): Promise<boolean> {
  if (process.env.COOKIE_SECURE === "true") {
    return true
  }
  if (process.env.COOKIE_SECURE === "false") {
    return false
  }
  try {
    const reqHeaders = await headers()
    const publicOrigin = reqHeaders.get("x-public-origin")
    if (publicOrigin) {
      return publicOrigin.startsWith("https://")
    }
    const forwardedProto = reqHeaders.get("x-forwarded-proto")
    if (forwardedProto) {
      return forwardedProto.split(",")[0].trim() === "https"
    }
    const origin = reqHeaders.get("origin") || reqHeaders.get("referer")
    if (origin) {
      return origin.startsWith("https://")
    }
  } catch {
    // Fallback outside active request context
  }
  return process.env.NEXT_PUBLIC_BASE_URL?.startsWith("https://") ?? false
}

export const getAuthHeaders = async (): Promise<
  { authorization: string } | Record<string, never>
> => {
  try {
    const cookies = await nextCookies()
    const token = cookies.get("_medusa_jwt")?.value

    if (!token) {
      return {}
    }

    return { authorization: `Bearer ${token}` }
  } catch {
    return {}
  }
}

export const getCacheTag = async (tag: string): Promise<string> => {
  try {
    const cookies = await nextCookies()
    const cacheId = cookies.get("_medusa_cache_id")?.value

    if (!cacheId) {
      return ""
    }

    return `${tag}-${cacheId}`
  } catch {
    return ""
  }
}

/**
 * Is there an auth cookie in this request at all?
 *
 * This is the difference between "never signed in" and "signed in, but the
 * session is gone":
 *
 *   - no `_medusa_jwt`  -> the shopper has no session and never had one.
 *   - a `_medusa_jwt` that the backend rejects -> the session EXPIRED.
 *
 * `retrieveCustomer()` answers `null` in BOTH cases, so on its own it cannot tell
 * a first-time visitor from an expired session. Telling them apart is what lets
 * the account pages say "tu sesión expiró" honestly, instead of claiming an expiry
 * to someone who never signed in.
 *
 * The cookie's presence is not treated as proof of anything else: it is only ever
 * used together with a failed `retrieveCustomer()`. No token is read or parsed.
 */
export const hasSessionCookie = async (): Promise<boolean> => {
  try {
    const cookies = await nextCookies()

    return Boolean(cookies.get("_medusa_jwt")?.value)
  } catch {
    return false
  }
}

export const getCacheOptions = async (
  tag: string
): Promise<{ tags: string[] } | Record<string, never>> => {
  if (typeof window !== "undefined") {
    return {}
  }

  const cacheTag = await getCacheTag(tag)

  if (!cacheTag) {
    return {}
  }

  return { tags: [`${cacheTag}`] }
}

// `sameSite: "lax"` rather than `"strict"`: the customer returns from a
// redirect-based payment method (iDEAL, Bancontact, ...) via a cross-site
// top-level navigation. A "strict" cookie is withheld on that navigation, so
// the storefront would see a logged-out, cartless visitor and render a 404 for
// the checkout page instead of resuming the order. "lax" is sent on top-level
// GET navigations while still blocking cross-site subrequests.
export const setAuthToken = async (token: string) => {
  const [cookies, secure] = await Promise.all([
    nextCookies(),
    shouldUseSecureCookies(),
  ])
  cookies.set("_medusa_jwt", token, {
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: "lax",
    secure,
  })
}

export const removeAuthToken = async () => {
  const cookies = await nextCookies()
  cookies.set("_medusa_jwt", "", {
    path: "/",
    maxAge: -1,
  })
}

export type PendingCustomer = {
  email: string
  first_name?: string
  last_name?: string
  phone?: string
}

// During the email verification flow the customer record isn't created until
// the customer verifies their email and logs in. We temporarily persist the
// extra signup fields in a cookie so they survive the customer leaving to open
// their inbox, and read them back when creating the customer at login.
export const setPendingCustomer = async (customer: PendingCustomer) => {
  const [cookies, secure] = await Promise.all([
    nextCookies(),
    shouldUseSecureCookies(),
  ])
  cookies.set("_medusa_pending_customer", JSON.stringify(customer), {
    maxAge: 60 * 60 * 24,
    httpOnly: true,
    sameSite: "strict",
    secure,
  })
}

export const getPendingCustomer = async (): Promise<PendingCustomer | null> => {
  const cookies = await nextCookies()
  const value = cookies.get("_medusa_pending_customer")?.value

  if (!value) {
    return null
  }

  try {
    return JSON.parse(value) as PendingCustomer
  } catch {
    return null
  }
}

export const removePendingCustomer = async () => {
  const cookies = await nextCookies()
  cookies.set("_medusa_pending_customer", "", {
    maxAge: -1,
  })
}

export const getCartId = async () => {
  const cookies = await nextCookies()
  return cookies.get("_medusa_cart_id")?.value
}

// See the note on `setAuthToken`: `sameSite: "lax"` so the cart cookie survives
// the cross-site return navigation from a redirect-based payment method.
export const setCartId = async (cartId: string) => {
  const [cookies, secure] = await Promise.all([
    nextCookies(),
    shouldUseSecureCookies(),
  ])
  cookies.set("_medusa_cart_id", cartId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: "lax",
    secure,
  })
}

export const removeCartId = async () => {
  const cookies = await nextCookies()
  cookies.set("_medusa_cart_id", "", {
    path: "/",
    maxAge: -1,
  })
}
