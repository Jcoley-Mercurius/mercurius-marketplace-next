// Phase 7.2B / TRACE-153: where opening an in-app notification goes, by the reader's portal.
// Phase 7.5E / TRACE-159 adds the admin reader.
//
// A destination is navigation only. It confers no permission: every destination page still checks
// the signed-in account itself, and an unauthorized detail page stays inaccessible.
//
// Homeowner results are unchanged from the original homeowner notifications page, except one case
// (Phase 7 C2b / TRACE-162, DEC-2026-076 row 6): a link to "/notifications", the list itself, opens the
// related service on the dashboard, or the dashboard with no related service. Three producers write
// that link (admin_record_appointment, record_job_operation, admin_record_waiver_adjustment); their
// controlled wording points to the dashboard for the time and reason. Vendor results
// accept only supported vendor routes. Anything external, protocol-relative, containing a backslash,
// control character or whitespace, or using dot segments or encoded separators is dropped. Obsolete
// and homeowner-only links map to an existing vendor surface. Admin results accept only existing admin
// routes, under the same strict parse; anything else maps to the request record or the overview. The
// stored body is never read.

import { vendorJobHref } from "./vendorJobNextStep";

export type NotificationReader = "homeowner" | "vendor" | "admin";

export type NotificationLinkFields = {
  link: string | null;
  related_request_id: string | null;
};

const BASE = "https://mercurius.local";

export function notificationDestination(
  notification: NotificationLinkFields,
  reader: NotificationReader,
): string {
  if (reader === "vendor") return vendorNotificationDestination(notification);
  if (reader === "admin") return adminNotificationDestination(notification);
  return homeownerNotificationDestination(notification);
}

// ----- Homeowner (original behavior, plus the "/notifications" case) --------------------------------

const HOMEOWNER_NOTIFICATIONS = "/notifications";

function homeownerNotificationDestination(notification: NotificationLinkFields) {
  const safeLink = safeLocalLink(notification.link);
  const listItself = safeLink !== null && new URL(safeLink, BASE).pathname === HOMEOWNER_NOTIFICATIONS;
  if (
    notification.related_request_id &&
    (!safeLink || listItself || safeLink === "/dashboard" || safeLink.startsWith("/dashboard?"))
  ) {
    return `/dashboard?job=${encodeURIComponent(notification.related_request_id)}`;
  }
  if (listItself) return "/dashboard";
  return safeLink ?? "/dashboard";
}

function safeLocalLink(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return null;
  }

  try {
    const url = new URL(value, BASE);
    if (url.origin !== BASE) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

// ----- Vendor ----------------------------------------------------------------------------------------

export const VENDOR_NOTIFICATION_FALLBACK = "/vendor";
const VENDOR_JOBS = "/vendor/jobs";

// Existing vendor portal routes (src/app/vendor/**/page.tsx). A link outside this set is not kept.
export const VENDOR_NOTIFICATION_ROUTES: ReadonlyMap<string, string> = new Map([
  ["/vendor", "Overview"],
  ["/vendor/jobs", "Jobs & Requests"],
  ["/vendor/notifications", "Notifications"],
  ["/vendor/messages", "Messages"],
  ["/vendor/earnings", "Earnings & Payouts"],
  ["/vendor/packages", "Pricing & Packages"],
  ["/vendor/pricing", "Pricing & Packages"],
  ["/vendor/marketing", "Marketing Tools"],
  ["/vendor/compliance", "Compliance Documents"],
  ["/vendor/profile", "Profile"],
  ["/vendor/support", "Support"],
]);

// Section anchors that exist on a vendor page (VendorPriceApprovals). A stored link's query string is
// never kept. TRACE-168: a notice that resolves to Jobs & Requests and carries a well-formed related
// request id opens that job (?job=<uuid>, built here from the id column, never from the stored link).
// The page shows the job only if the vendor's own read returns it.
const VENDOR_ANCHORS: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ["/vendor/packages", new Set(["#price-approvals", "#offer-approvals"])],
]);

// Links that producers write but a vendor cannot open, mapped to the vendor surface that holds the
// same record. "/vendor/requests" never existed (N-REQ-05); "/notifications", "/dashboard" and
// "/support" are homeowner routes (N-APT-01..03, N-FUL-07, N-CXL-01/02/05, N-SUP-03).
const VENDOR_EQUIVALENTS: ReadonlyMap<string, string> = new Map([
  ["/vendor/requests", VENDOR_JOBS],
  ["/support", "/vendor/support"],
  ["/messages", "/vendor/messages"],
]);

function vendorNotificationDestination(notification: NotificationLinkFields) {
  const related = Boolean(notification.related_request_id);
  const parsed = strictLocalPath(notification.link);
  const job = vendorJobHref(notification.related_request_id);
  const contextual = related ? job : VENDOR_NOTIFICATION_FALLBACK;
  if (!parsed) return contextual;

  if (VENDOR_NOTIFICATION_ROUTES.has(parsed.pathname)) {
    if (parsed.pathname === VENDOR_JOBS) return job;
    const anchors = VENDOR_ANCHORS.get(parsed.pathname);
    return anchors?.has(parsed.hash) ? `${parsed.pathname}${parsed.hash}` : parsed.pathname;
  }
  const equivalent = VENDOR_EQUIVALENTS.get(parsed.pathname);
  return equivalent === VENDOR_JOBS ? job : equivalent ?? contextual;
}

export function vendorDestinationLabel(destination: string): string {
  const pathname = destination.split(/[?#]/, 1)[0];
  return VENDOR_NOTIFICATION_ROUTES.get(pathname) ?? "Overview";
}

function strictLocalPath(value: string | null): { pathname: string; hash: string } | null {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  // Backslashes, whitespace and control characters (browsers strip or rewrite some of them).
  if (/[\\\s\u0000-\u001f\u007f]/.test(value)) return null;
  // Encoded dot, slash, backslash or NUL can hide traversal from a path check.
  if (/%(?:2e|2f|5c|00)/i.test(value)) return null;
  const path = value.split(/[?#]/, 1)[0];
  if (path.split("/").some((segment) => segment === "." || segment === "..")) return null;

  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE) return null;
  const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  return { pathname, hash: url.hash };
}

// ----- Admin (Phase 7.5E / TRACE-159) ----------------------------------------------------------------

export const ADMIN_NOTIFICATION_FALLBACK = "/admin";
const ADMIN_REQUESTS = "/admin/requests";

// Existing admin routes (src/app/admin/**/page.tsx, static segments only; a unit test walks the
// directory). A link outside this set is not kept. /admin/notifications is left out on purpose: a
// notice never opens the list it is in. /admin/smart-picks is a retired, unlisted page.
export const ADMIN_NOTIFICATION_ROUTES: ReadonlyMap<string, string> = new Map([
  ["/admin", "Overview"],
  // Phase 7.5F-2: no producer links here (the detector writes no notice); listed as an existing page.
  ["/admin/sla-observations", "SLA Observations"],
  // Phase 7 O2: no producer links here (alerts are not notices); listed as an existing page.
  ["/admin/alerts", "Alerts"],
  ["/admin/requests", "Service Requests"],
  ["/admin/applications", "Applications"],
  ["/admin/recruiting", "Recruiting Readiness"],
  ["/admin/vendors", "Vendors"],
  ["/admin/compliance", "Provider Compliance"],
  ["/admin/compliance/renewals", "Compliance Expiry"],
  ["/admin/compliance/retention", "Document Retention"],
  ["/admin/homeowners", "Homeowners"],
  ["/admin/catalog", "Service Catalog"],
  ["/admin/coverage", "Coverage Areas"],
  ["/admin/pricing-templates", "Pricing Templates"],
  ["/admin/vendor-prices", "Vendor Prices"],
  ["/admin/pricing-reviews", "Package Reviews"],
  ["/admin/finance", "Finance Reconciliation"],
  ["/admin/disputes", "Disputes"],
  ["/admin/promotions", "Promotions"],
  ["/admin/invoices", "Legacy Invoices"],
  ["/admin/tickets", "Support Tickets"],
  ["/admin/owner-emails", "Owner Emails"],
  ["/admin/homeowner-emails", "Emails to Homeowners"],
  ["/admin/email-evidence", "Email Evidence"],
  ["/admin/reviews", "Reviews"],
  ["/admin/quality", "Quality"],
  ["/admin/messages", "Message Audit"],
  ["/admin/featured", "Featured Providers"],
  ["/admin/pricing-analytics", "Pricing Analytics"],
]);

// The request id /admin/requests accepts in ?request= (parseRequestsQuery).
const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Admin rows are written by 14 producers (Phase 7.5E record §2). Their links are /admin/requests,
// /admin/disputes, /admin/applications and /admin/tickets, plus "/notifications" from three loops that
// share one link with homeowners or providers (record_job_operation, respond_to_reschedule_request,
// homeowner_respond_replacement). "/notifications" is a homeowner route that sends an admin away, so
// it, and anything else not kept, opens the related request record or, with no request, the overview.
// Only /admin/requests can open one record (?request=<uuid>); no other query string or anchor is kept.
function adminNotificationDestination(notification: NotificationLinkFields) {
  const request = notification.related_request_id && REQUEST_ID.test(notification.related_request_id)
    ? notification.related_request_id
    : null;
  const requestRecord = request ? `${ADMIN_REQUESTS}?request=${request.toLowerCase()}` : null;
  const parsed = strictLocalPath(notification.link);
  if (parsed && ADMIN_NOTIFICATION_ROUTES.has(parsed.pathname)) {
    return parsed.pathname === ADMIN_REQUESTS && requestRecord ? requestRecord : parsed.pathname;
  }
  return requestRecord ?? ADMIN_NOTIFICATION_FALLBACK;
}

export function adminDestinationLabel(destination: string): string {
  const pathname = destination.split(/[?#]/, 1)[0];
  if (pathname === ADMIN_REQUESTS && destination.includes("?request=")) return "the service request record";
  return ADMIN_NOTIFICATION_ROUTES.get(pathname) ?? "Overview";
}
