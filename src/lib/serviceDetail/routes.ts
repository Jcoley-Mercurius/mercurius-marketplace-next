// TRACE-205: the addresses of the reviewed service pages. Kept apart from the page model so the
// Services and Pricing pages can link to a service page without importing the rest of it.
import { SERVICE_DETAIL_IDS, type ServiceDetailId } from "@/lib/serviceDetail/registry";

/** The approved id, or null. Own entries only: a value from the address never reaches a lookup. */
export function serviceDetailId(value: unknown): ServiceDetailId | null {
  return typeof value === "string" && (SERVICE_DETAIL_IDS as readonly string[]).includes(value) ? (value as ServiceDetailId) : null;
}

/** The one address of a service page. There is no /pricing/<id> or city variant. */
export const serviceDetailHref = (id: ServiceDetailId) => `/services/${id}` as const;

/** The service page for a catalog id, or null when that service has no reviewed page. */
export function serviceDetailHrefFor(serviceId: string): string | null {
  const id = serviceDetailId(serviceId);
  return id ? serviceDetailHref(id) : null;
}
