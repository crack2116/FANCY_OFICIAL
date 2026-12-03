import { t } from "@lib/i18n/translations"
import { HttpTypes } from "@medusajs/types"
import { Container } from "@modules/common/components/ui"
import Checkbox from "@modules/common/components/checkbox"
import Input from "@modules/common/components/input"
import { mapKeys } from "lodash"
import React, { useEffect, useMemo, useState } from "react"
import AddressSelect from "../address-select"
import CountrySelect from "../country-select"
import GpsLocationButton, {
  CapturedGpsPayload,
  SavedGpsLocation,
} from "../gps-location-button"

const ShippingAddress = ({
  customer,
  cart,
  checked,
  onChange,
}: {
  customer: HttpTypes.StoreCustomer | null
  cart: HttpTypes.StoreCart | null
  checked: boolean
  onChange: () => void
}) => {
  const countriesInRegion = useMemo(
    () => cart?.region?.countries?.map((c) => c.iso_2),
    [cart?.region]
  )

  const defaultCountryCode = useMemo(
    () =>
      cart?.shipping_address?.country_code ||
      (countriesInRegion?.includes("pe")
        ? "pe"
        : countriesInRegion?.[0] || ""),
    [cart?.shipping_address?.country_code, countriesInRegion]
  )

  const [formData, setFormData] = useState<Record<string, string>>({
    "shipping_address.first_name": cart?.shipping_address?.first_name || "",
    "shipping_address.last_name": cart?.shipping_address?.last_name || "",
    "shipping_address.address_1": cart?.shipping_address?.address_1 || "",
    "shipping_address.company": cart?.shipping_address?.company || "",
    "shipping_address.postal_code": cart?.shipping_address?.postal_code || "",
    "shipping_address.city": cart?.shipping_address?.city || "",
    "shipping_address.country_code": defaultCountryCode,
    "shipping_address.province": cart?.shipping_address?.province || "",
    "shipping_address.phone": cart?.shipping_address?.phone || "",
    email: cart?.email || "",
  })

  const savedGps = (cart?.metadata as Record<string, unknown> | undefined)
    ?.fancypets_gps_location as SavedGpsLocation | undefined

  // check if customer has saved addresses that are in the current region
  const addressesInRegion = useMemo(
    () =>
      customer?.addresses.filter(
        (a) => a.country_code && countriesInRegion?.includes(a.country_code)
      ),
    [customer?.addresses, countriesInRegion]
  )

  const setFormAddress = (
    address?: HttpTypes.StoreCartAddress,
    email?: string
  ) => {
    if (address) {
      setFormData((prevState: Record<string, string>) => ({
        ...prevState,
        "shipping_address.first_name": address?.first_name || "",
        "shipping_address.last_name": address?.last_name || "",
        "shipping_address.address_1": address?.address_1 || "",
        "shipping_address.company": address?.company || "",
        "shipping_address.postal_code": address?.postal_code || "",
        "shipping_address.city": address?.city || "",
        "shipping_address.country_code":
          address?.country_code || defaultCountryCode,
        "shipping_address.province": address?.province || "",
        "shipping_address.phone": address?.phone || "",
      }))
    }

    if (email) {
      setFormData((prevState: Record<string, string>) => ({
        ...prevState,
        email: email,
      }))
    }
  }

  useEffect(() => {
    // Merge non-empty values from cart/customer without wiping user-typed fields
    // when cart refreshes (for example right after saving GPS metadata).
    setFormData((prevState: Record<string, string>) => {
      const addr = cart?.shipping_address
      return {
        ...prevState,
        "shipping_address.first_name":
          prevState["shipping_address.first_name"] ||
          addr?.first_name ||
          customer?.first_name ||
          "",
        "shipping_address.last_name":
          prevState["shipping_address.last_name"] ||
          addr?.last_name ||
          customer?.last_name ||
          "",
        "shipping_address.address_1":
          prevState["shipping_address.address_1"] || addr?.address_1 || "",
        "shipping_address.company":
          prevState["shipping_address.company"] || addr?.company || "",
        "shipping_address.postal_code":
          prevState["shipping_address.postal_code"] || addr?.postal_code || "",
        "shipping_address.city":
          prevState["shipping_address.city"] || addr?.city || "",
        "shipping_address.country_code":
          prevState["shipping_address.country_code"] ||
          addr?.country_code ||
          defaultCountryCode,
        "shipping_address.province":
          prevState["shipping_address.province"] || addr?.province || "",
        "shipping_address.phone":
          prevState["shipping_address.phone"] ||
          addr?.phone ||
          customer?.phone ||
          "",
        email: prevState.email || cart?.email || customer?.email || "",
      }
    })
  }, [
    cart?.id,
    cart?.shipping_address,
    cart?.email,
    customer?.email,
    customer?.first_name,
    customer?.last_name,
    customer?.phone,
    defaultCountryCode,
  ])

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLInputElement | HTMLSelectElement
    >
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  const handleGpsCaptured = (gps: CapturedGpsPayload) => {
    setFormData((prevState) => ({
      ...prevState,
      "shipping_address.address_1":
        gps.address || prevState["shipping_address.address_1"],
      "shipping_address.country_code":
        prevState["shipping_address.country_code"] || defaultCountryCode,
      "shipping_address.province":
        gps.province || prevState["shipping_address.province"],
      "shipping_address.city":
        gps.city || prevState["shipping_address.city"],
      "shipping_address.postal_code":
        gps.postalCode || prevState["shipping_address.postal_code"],
    }))
  }

  return (
    <>
      {customer && (addressesInRegion?.length || 0) > 0 && (
        <Container className="mb-6 flex flex-col gap-y-3 rounded-xl border border-[#E7E5DF] bg-[#FAF8F4] p-4 sm:p-5">
          <p className="text-sm font-medium text-[#0F352E]">
            {customer.first_name
              ? t("checkout.address.useSaved", { name: customer.first_name })
              : t("checkout.address.useSavedGeneric")}
          </p>
          <AddressSelect
            addresses={customer.addresses}
            addressInput={
              mapKeys(formData, (_, key) =>
                key.replace("shipping_address.", "")
              ) as unknown as HttpTypes.StoreCartAddress
            }
            onSelect={setFormAddress}
          />
        </Container>
      )}
      <div className="mb-5">
        <GpsLocationButton
          mode="address"
          persistToCart
          initialLocation={savedGps}
          onLocationCaptured={handleGpsCaptured}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label={t("address.field.firstName")}
          name="shipping_address.first_name"
          autoComplete="given-name"
          value={formData["shipping_address.first_name"]}
          onChange={handleChange}
          required
          data-testid="shipping-first-name-input"
        />
        <Input
          label={t("address.field.lastName")}
          name="shipping_address.last_name"
          autoComplete="family-name"
          value={formData["shipping_address.last_name"]}
          onChange={handleChange}
          required
          data-testid="shipping-last-name-input"
        />
        <CountrySelect
          name="shipping_address.country_code"
          autoComplete="country"
          region={cart?.region}
          value={formData["shipping_address.country_code"]}
          onChange={handleChange}
          required
          data-testid="shipping-country-select"
        />
        <Input
          label={t("address.field.province")}
          name="shipping_address.province"
          autoComplete="address-level1"
          value={formData["shipping_address.province"]}
          onChange={handleChange}
          data-testid="shipping-province-input"
        />
        <Input
          label={t("address.field.city")}
          name="shipping_address.city"
          autoComplete="address-level2"
          value={formData["shipping_address.city"]}
          onChange={handleChange}
          required
          data-testid="shipping-city-input"
        />
        <Input
          label={t("address.field.postalCode")}
          name="shipping_address.postal_code"
          autoComplete="postal-code"
          value={formData["shipping_address.postal_code"]}
          onChange={handleChange}
          required
          data-testid="shipping-postal-code-input"
        />
        <Input
          label={t("address.field.address1")}
          name="shipping_address.address_1"
          autoComplete="address-line1"
          value={formData["shipping_address.address_1"]}
          onChange={handleChange}
          required
          data-testid="shipping-address-input"
        />
        <Input
          label={t("address.field.company")}
          name="shipping_address.company"
          value={formData["shipping_address.company"]}
          onChange={handleChange}
          autoComplete="organization"
          data-testid="shipping-company-input"
        />
      </div>
      <div className="my-6">
        <Checkbox
          label={t("checkout.address.sameAsShipping")}
          name="same_as_billing"
          checked={checked}
          onChange={onChange}
          data-testid="billing-address-checkbox"
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-2">
        <Input
          label={t("checkout.address.email")}
          name="email"
          type="email"
          title={t("checkout.address.emailInvalid")}
          autoComplete="email"
          value={formData.email}
          onChange={handleChange}
          required
          data-testid="shipping-email-input"
        />
        <Input
          label={t("address.field.phone")}
          name="shipping_address.phone"
          autoComplete="tel"
          value={formData["shipping_address.phone"]}
          onChange={handleChange}
          data-testid="shipping-phone-input"
        />
      </div>
    </>
  )
}

export default ShippingAddress
