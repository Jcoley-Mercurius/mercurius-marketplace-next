import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page, Route } from "@playwright/test";
import { syntheticSession } from "./browser-session";

// TRACE-205: synthetic browser reads for the service pages. The catalog, packages and levels are
// the pricing explorer's fixture, so a service page and /pricing are checked against the same
// response. Two made-up providers are listed. No production data.
const extra = JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/service-detail-extra-services.json"), "utf8")) as { services: { id: string }[] };
export const app = "http://127.0.0.1:3103";
export const supabase = "http://127.0.0.1:55831";

type Package = { id: string; contractor_id: string; service_id: string; name: string; pricing_mode: string; default_frequency: string; [key: string]: unknown };
export const fixture = JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/pricing-explorer-catalog.json"), "utf8")) as {
  categories: { id: string; name: string }[];
  services: { id: string; name: string; category_id: string; descriptor: string }[];
  listedProviders: { id: string }[];
  packages: Package[];
  tiers: { id: string; package_id: string; price: number; frequency: string }[];
};

export const providerA = fixture.listedProviders[0].id;
/** Listed for house cleaning only, with one published package of its own. */
export const providerB = "00000000-0000-4000-8000-0000000000b7";
const packageB = { id: "00000000-0000-4000-8000-000000000b71", contractor_id: providerB, service_id: "house-cleaning", name: "Synthetic tidy visit", description: null, default_frequency: "one-time", pricing_mode: "fixed", deposit_amount: null, is_active: true, needs_review: false, contractors: { id: providerB, name: "Synthetic Gulf Cleaning", logo_url: null, marketing_enabled: false, is_active: true } };
const tierB = { id: "00000000-0000-4000-8000-000000000b72", package_id: packageB.id, name: "Synthetic level", price: 165, frequency: "one-time", includes: [] };

const servicesOf = (provider: string, packages: Package[]) => [...new Set(packages.filter((item) => item.contractor_id === provider).map((item) => item.service_id))];

export type Setup = {
  width?: number;
  height?: number;
  /** Fails a browser catalog read, by path and attempt. */
  fail?: (path: string, attempt: number) => boolean;
  /** Holds the browser catalog's package read until this settles. */
  hold?: Promise<void>;
  /** Synthetic catalog rows added to the browser read (service-detail-extra-services.json), by id. */
  addServices?: string[];
  /** Services given one synthetic quote-only package from the first provider. */
  quoteFor?: string[];
  /** Services with no package at all, so they read "Not available yet". */
  noPackagesFor?: string[];
  /** The public provider listing lists nobody. */
  listing?: "ready" | "empty";
  /**
   * Fails a read of the public provider listing, by attempt. The catalog read asks for the same
   * listing whenever a package exists, so a spec that wants only the provider section to fail
   * also removes every package (`noPackages`).
   */
  listingFails?: (attempt: number) => boolean;
  /** The directory's offer read fails; the listing still succeeds. */
  offersFail?: boolean;
  /** No package exists at all. */
  noPackages?: boolean;
  /** A signed-in homeowner whose invitation covers these services; "fail" is an outage of that read. */
  invitedFor?: string[] | "fail";
};

/** A PostgREST page: `range()` travels as offset and limit, the exact total comes back in content-range. */
function windowed(route: Route, rows: unknown[]) {
  const query = new URL(route.request().url()).searchParams;
  const start = Number(query.get("offset") ?? 0);
  const body = rows.slice(start, start + Number(query.get("limit") ?? rows.length));
  return route.fulfill({
    status: 200,
    headers: { "content-type": "application/json", "content-range": `${start}-${start + Math.max(body.length - 1, 0)}/${rows.length}`, "access-control-expose-headers": "content-range", "access-control-allow-origin": app, "access-control-allow-credentials": "true" },
    body: JSON.stringify(body),
  });
}

/** Routes every request of the page. Returns the backend calls made and anything that was not a read. */
export async function mockServiceReads(page: Page, setup: Setup = {}) {
  const attempts = new Map<string, number>();
  const backend: string[] = [];
  const writes: string[] = [];
  let listingReads = 0;
  const quoted = (setup.quoteFor ?? []).map((service_id, index): Package => ({ ...(packageB as Package), id: `00000000-0000-4000-8000-000000000c${String(index).padStart(2, "0")}`, contractor_id: providerA, service_id, name: "Synthetic quote", pricing_mode: "custom_quote", contractors: { id: providerA, name: "Synthetic Home Services", logo_url: null, marketing_enabled: false, is_active: true } }));
  const services = [...fixture.services, ...extra.services.filter(({ id }) => setup.addServices?.includes(id))];
  const packages = [...fixture.packages, packageB as Package, ...quoted].filter((item) => !setup.noPackages && !setup.noPackagesFor?.includes(item.service_id));
  const tiers = [...fixture.tiers, tierB];
  // With no package nobody is listed for a service, as in the listing function itself.
  const listing = setup.listing === "empty" ? [] : [
    { id: providerA, name: "Synthetic Home Services", logo_url: null, bio: null, location: "Cape Coral, FL", badges: [], services: servicesOf(providerA, packages), years_experience: null },
    { id: providerB, name: "Synthetic Gulf Cleaning", logo_url: null, bio: null, location: "Fort Myers, FL", badges: [], services: servicesOf(providerB, packages), years_experience: null },
  ];

  await page.setViewportSize({ width: setup.width ?? 1440, height: setup.height ?? 900 });
  if (setup.invitedFor) await syntheticSession(page.context(), "homeowner");
  await page.route("**/*", async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === app) return url.pathname.startsWith("/api/") ? route.abort() : route.continue();
    if (url.origin !== supabase) return route.abort();
    const path = url.pathname;
    backend.push(`${request.method()} ${path}`);
    const read = request.method() === "GET" || request.method() === "HEAD" || path.startsWith("/rest/v1/rpc/") || path.startsWith("/auth/");
    if (!read) writes.push(`${request.method()} ${path}`);
    const select = url.searchParams.get("select") ?? "";

    if (path === "/rest/v1/rpc/r0_my_trial_access" && setup.invitedFor) {
      return setup.invitedFor === "fail"
        ? route.fulfill({ status: 500, json: { message: "Synthetic outage" } })
        : route.fulfill({ json: { homeowner: true, cells: setup.invitedFor.map((service_id) => ({ zip_code: "33904", service_id, service_name: service_id, state: "active", changed_at: null })) } });
    }
    if (path === "/rest/v1/rpc/r0_public_providers") {
      listingReads += 1;
      if (setup.listingFails?.(listingReads)) return route.fulfill({ status: 500, json: { message: "Synthetic outage" } });
      return route.fulfill({ json: listing });
    }
    // The directory's offer reads name their own columns; the catalog read joins the provider.
    if (path === "/rest/v1/vendor_packages" && select.includes("included_scope")) {
      if (setup.offersFail) return route.fulfill({ status: 500, json: { message: "Synthetic outage" } });
      const ids = (url.searchParams.get("contractor_id") ?? "").replace(/^in\.\(|\)$/g, "").split(",").map((id) => id.replace(/"/g, ""));
      return windowed(route, packages.filter((item) => ids.includes(item.contractor_id)).map((item) => ({ ...item, contractors: undefined, sort_order: 0, included_scope: [] })));
    }
    if (path === "/rest/v1/package_tiers" && select.includes("rule_question_key")) {
      const ids = (url.searchParams.get("package_id") ?? "").replace(/^in\.\(|\)$/g, "").split(",").map((id) => id.replace(/"/g, ""));
      return windowed(route, tiers.filter((tier) => ids.includes(tier.package_id)).map((tier) => ({ ...tier, price_kind: null, price_max: null, rule_question_key: null, rule_conditions: null, sort_order: 0 })));
    }
    if (path === "/rest/v1/package_addons") return windowed(route, []);

    const attempt = (attempts.get(path) ?? 0) + 1;
    attempts.set(path, attempt);
    if (path === "/rest/v1/vendor_packages") await setup.hold;
    if (setup.fail?.(path, attempt)) return route.fulfill({ status: 500, json: { message: "Synthetic outage" } });
    if (path === "/rest/v1/service_categories") return route.fulfill({ json: fixture.categories });
    if (path === "/rest/v1/services_catalog") return route.fulfill({ json: services });
    if (path === "/rest/v1/vendor_packages") return route.fulfill({ json: packages });
    if (path === "/rest/v1/package_tiers") return route.fulfill({ json: tiers });
    if (path === "/rest/v1/package_qualifying_questions") return route.fulfill({ json: [] });
    if (path === "/rest/v1/rpc/pricing_server_now") return route.fulfill({ json: "2026-12-25T12:00:00Z" });
    return route.continue();
  });
  return { backend, writes };
}
