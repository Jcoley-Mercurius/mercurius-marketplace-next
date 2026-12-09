import { describe, expect, it } from "vitest";
import {
  notificationDestination,
  VENDOR_NOTIFICATION_ROUTES,
  vendorDestinationLabel,
} from "@/lib/notificationDestination";

// Phase 7.2B / TRACE-153: role-aware notification destinations.

// The homeowner page's implementation before extraction, kept verbatim as the parity oracle.
function legacyHomeownerDestination(notification: { link: string | null; related_request_id: string | null }) {
  const safeLink = legacySafeLocalLink(notification.link);
  if (notification.related_request_id && (!safeLink || safeLink === "/dashboard" || safeLink.startsWith("/dashboard?"))) {
    return `/dashboard?job=${encodeURIComponent(notification.related_request_id)}`;
  }
  return safeLink ?? "/dashboard";
}
function legacySafeLocalLink(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  try {
    const url = new URL(value, "https://mercurius.local");
    if (url.origin !== "https://mercurius.local") return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

const request = "00000000-0000-4000-8000-000000000010";
const links: Array<string | null> = [
  null, "", "/dashboard", "/dashboard?confirm=abc", "/dashboard#x", "/notifications", "/support", "/messages",
  "/vendor/jobs", "/vendor/requests", "/vendor/packages#price-approvals", "/admin/requests", "/admin/disputes",
  "https://evil.example/x", "http://127.0.0.1:3103/vendor", "//evil.example", "/\\evil.example", "\\\\evil",
  "javascript:alert(1)", "data:text/html,x", "/vendor/../admin", "/vendor/%2e%2e/admin", "/a b", "/x?y=1&z=2#h",
  "dashboard", "/%2F%2Fevil.example", "/vendor/jobs/", "/Vendor/Jobs",
];

// Phase 7 C2b (DEC-2026-076 row 6): a link to the homeowner list itself is the one deliberate change.
const listItself = (link: string | null) =>
  typeof link === "string" && legacySafeLocalLink(link) !== null
  && new URL(legacySafeLocalLink(link)!, "https://mercurius.local").pathname === "/notifications";

describe("homeowner destinations are unchanged, except a link to the list itself", () => {
  for (const link of [...links, "/notifications?x=1", "/notifications#top"]) {
    for (const related of [null, request]) {
      it(`${JSON.stringify(link)} ${related ? "with" : "without"} a request`, () => {
        const row = { link, related_request_id: related };
        const expected = listItself(link)
          ? (related ? `/dashboard?job=${request}` : "/dashboard")
          : legacyHomeownerDestination(row);
        expect(notificationDestination(row, "homeowner")).toBe(expected);
      });
    }
  }

  it("opens the related service, or the dashboard, for a link to the list itself", () => {
    expect(notificationDestination({ link: "/notifications", related_request_id: request }, "homeowner"))
      .toBe(`/dashboard?job=${request}`);
    expect(notificationDestination({ link: "/notifications", related_request_id: null }, "homeowner")).toBe("/dashboard");
    // Only the exact path: a longer path is unchanged.
    expect(notificationDestination({ link: "/notifications-old", related_request_id: request }, "homeowner"))
      .toBe("/notifications-old");
  });
});

describe("vendor destinations", () => {
  const vendor = (link: string | null, related: string | null = null) =>
    notificationDestination({ link, related_request_id: related }, "vendor");

  it("keeps every supported vendor route, without query strings", () => {
    for (const route of VENDOR_NOTIFICATION_ROUTES.keys()) {
      expect(vendor(route)).toBe(route);
      // A query on the stored link is never kept, including a ?job= one.
      expect(vendor(`${route}?job=${request}`)).toBe(route);
      expect(vendor(`${route}/`)).toBe(route);
    }
  });

  it("keeps only anchors that exist on the page", () => {
    expect(vendor("/vendor/packages#price-approvals")).toBe("/vendor/packages#price-approvals");
    expect(vendor("/vendor/packages#offer-approvals")).toBe("/vendor/packages#offer-approvals");
    expect(vendor("/vendor/packages#elsewhere")).toBe("/vendor/packages");
    expect(vendor("/vendor/jobs#price-approvals")).toBe("/vendor/jobs");
  });

  it("maps obsolete and homeowner-only links to the vendor surface with the same record", () => {
    expect(vendor("/vendor/requests", request)).toBe(`/vendor/jobs?job=${request}`);
    expect(vendor("/vendor/requests")).toBe("/vendor/jobs");
    expect(vendor("/notifications", request)).toBe(`/vendor/jobs?job=${request}`);
    expect(vendor("/notifications")).toBe("/vendor");
    expect(vendor("/dashboard", request)).toBe(`/vendor/jobs?job=${request}`);
    expect(vendor(`/dashboard?confirm=${request}`, request)).toBe(`/vendor/jobs?job=${request}`);
    expect(vendor("/support")).toBe("/vendor/support");
    expect(vendor("/messages")).toBe("/vendor/messages");
  });

  it("opens the exact job only from a well-formed related request id (TRACE-168)", () => {
    expect(vendor("/vendor/jobs", request)).toBe(`/vendor/jobs?job=${request}`);
    expect(vendor("/vendor/jobs", request.toUpperCase().replace("0000-4000", "ABCD-4000"))).toBe("/vendor/jobs?job=00000000-abcd-4000-8000-000000000010");
    expect(vendor("/vendor/jobs")).toBe("/vendor/jobs");
    for (const bad of ["10", "not-a-uuid", `${request}&from=x`, `${request}#x`, "../admin", `${request} `]) {
      expect(vendor("/vendor/jobs", bad), bad).toBe("/vendor/jobs");
      expect(vendor(null, bad), bad).toBe("/vendor/jobs");
    }
    // A notice that names another vendor page keeps that page; only Jobs & Requests opens a job.
    expect(vendor("/vendor/messages", request)).toBe("/vendor/messages");
    expect(vendor("/vendor/earnings", request)).toBe("/vendor/earnings");
    expect(vendorDestinationLabel(`/vendor/jobs?job=${request}`)).toBe("Jobs & Requests");
  });

  it("never keeps an admin, unknown or nested route", () => {
    for (const link of ["/admin/requests", "/admin", "/vendor/jobs/123", "/vendor/admin", "/Vendor/Jobs", "/pricing", "/vendors"]) {
      expect(vendor(link)).toBe("/vendor");
      expect(vendor(link, request)).toBe(`/vendor/jobs?job=${request}`);
    }
  });

  it("rejects external, protocol-relative, backslash, traversal and malformed links", () => {
    const unsafe = [
      "https://evil.example/vendor/jobs", "http://127.0.0.1:3103/vendor/jobs", "//evil.example/vendor/jobs",
      "/\\evil.example", "\\\\evil.example", "/vendor\\..\\admin", "javascript:alert(1)", "JAVASCRIPT:alert(1)",
      "data:text/html,<b>x</b>", "vendor/jobs", " /vendor/jobs", "/vendor/jobs ", "/vendor/\njobs", "/vendor/\tjobs",
      "/vendor/../admin", "/vendor/./jobs", "/vendor/jobs/..", "/vendor/%2e%2e/admin", "/vendor/%2E%2E/admin",
      "/%2F%2Fevil.example", "/vendor%2Fjobs", "/vendor/%5cjobs", "/vendor/jobs%00", "/" + "a".repeat(600), "",
    ];
    for (const link of unsafe) {
      expect(vendor(link), link).toBe("/vendor");
      expect(vendor(link, request), link).toBe(`/vendor/jobs?job=${request}`);
    }
    expect(vendor(null)).toBe("/vendor");
    expect(vendor(null, request)).toBe(`/vendor/jobs?job=${request}`);
  });

  it("only ever returns a supported vendor route", () => {
    for (const link of links) {
      for (const related of [null, request]) {
        const destination = vendor(link, related);
        expect(VENDOR_NOTIFICATION_ROUTES.has(destination.split(/[?#]/, 1)[0]), `${link} → ${destination}`).toBe(true);
        // The only query ever returned is the job reference built from the id column.
        if (destination.includes("?")) expect(destination).toBe(`/vendor/jobs?job=${request}`);
      }
    }
  });

  it("labels destinations by their page", () => {
    expect(vendorDestinationLabel("/vendor/jobs")).toBe("Jobs & Requests");
    expect(vendorDestinationLabel("/vendor/packages#price-approvals")).toBe("Pricing & Packages");
    expect(vendorDestinationLabel("/vendor")).toBe("Overview");
    expect(vendorDestinationLabel("/somewhere")).toBe("Overview");
  });
});

// Phase 7 C2a (TRACE-162, A-2): the acknowledgement is stored with link "/support" and no related ids.
describe("support acknowledgement destination", () => {
  const acknowledgement = { link: "/support", related_request_id: null };
  it("opens Support for a homeowner and vendor Support for a vendor", () => {
    expect(notificationDestination(acknowledgement, "homeowner")).toBe("/support");
    expect(notificationDestination(acknowledgement, "vendor")).toBe("/vendor/support");
    expect(vendorDestinationLabel(notificationDestination(acknowledgement, "vendor"))).toBe("Support");
  });
});
