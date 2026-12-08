import type { Customer } from "./catalog";

export type CustomerErrors = Partial<Record<keyof Customer, string>>;

/** Checks delivery details. Used by the checkout form and again by the API. */
export function validateCustomer(raw: Record<string, unknown>): { customer?: Customer; errors: CustomerErrors } {
  const s = (k: string) => String(raw[k] ?? "").trim();
  const c: Customer = {
    name: s("name"), phone: s("phone"), email: s("email") || undefined,
    address: s("address"), city: s("city"), state: s("state") || "Other", pincode: s("pincode"),
  };
  const errors: CustomerErrors = {};
  if (c.name.length < 2 || c.name.length > 80) errors.name = "Enter your name";
  if (!/^[6-9]\d{9}$/.test(c.phone)) errors.phone = "Enter a valid 10-digit mobile number";
  if (c.address.length < 6 || c.address.length > 200) errors.address = "Enter your full address";
  if (c.city.length < 2 || c.city.length > 60) errors.city = "Enter your city";
  if (!/^\d{6}$/.test(c.pincode)) errors.pincode = "Enter a 6-digit pincode";
  return Object.keys(errors).length ? { errors } : { customer: c, errors };
}
