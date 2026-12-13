// Captures the CURRENT /request flow ("before") against a local production build with synthetic
// env, using the same scripted Supabase responses as tests/e2e/request.spec.ts. Nothing leaves
// 127.0.0.1: every other request is aborted. Run the app first:
//   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55831 NEXT_PUBLIC_SUPABASE_ANON_KEY=mds-synthetic-anon-key \
//     MDS_CATALOG_ENABLED=1 npm run build
//   node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3103
//   node prototypes/booking-redesign/capture/before.mjs
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "screenshots", "before");
mkdirSync(out, { recursive: true });
const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";

const enc = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
async function session(context) {
  const id = "00000000-0000-4000-8000-000000000001";
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = `${enc({ alg: "HS256", typ: "JWT" })}.${enc({ sub: id, aud: "authenticated", role: "authenticated", exp, fixture: "mds-only", testRole: "homeowner" })}.synthetic-signature`;
  const s = { access_token: token, refresh_token: "mds-fixture-only", token_type: "bearer", expires_at: exp, expires_in: 3600, user: { id, aud: "authenticated", role: "authenticated", email: "homeowner@example.invalid", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } };
  await context.addCookies([{ name: "sb-127-auth-token", value: `base64-${enc(s)}`, url: app, sameSite: "Lax" }]);
}
const future = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + d * 864e5));
const fixed = (service_id, total) => ({ service_id, outcome: "eligible_fixed", pricing_mode: "fixed", offering_mode: "fixed", total, from_total: null, depends_on_answers: false, promotion: false, package_id: "00000000-0000-4000-8000-0000000000f1", tier_id: "00000000-0000-4000-8000-0000000000f2", question_details: [], scope: { package_name: "Synthetic standard clean", package_description: "Synthetic scope for review only", tier_name: "Up to 3 bedrooms", tier_includes: ["Kitchen and bathrooms", "Dusting and floors"] } });
const quote = (service_id) => ({ service_id, outcome: "eligible_quote", pricing_mode: "quote", offering_mode: "custom_quote", total: null, promotion: false, package_id: null, tier_id: null, question_details: [] });
const unavailable = (service_id) => ({ service_id, outcome: "unavailable", reason: "no_eligible_provider" });

async function intake(page, { draft = null, outcomes = (s) => fixed(s.service_id, 180), width }) {
  const saved = new Map();
  await page.route("**/*", async (route) => {
    const req = route.request(); const url = new URL(req.url());
    if (url.origin === app) {
      if (url.pathname === "/api/request-coverage") return route.fulfill({ json: { status: "covered", area: { id: "a", zip_code: "33904", city: "Cape Coral", state: "FL", is_active: true, has_waitlist: false }, checkedZip: "33904" } });
      return url.pathname.startsWith("/api/") ? route.fulfill({ json: { ok: true } }) : route.continue();
    }
    if (url.origin !== supabase) return route.abort();
    const p = url.pathname;
    if (p.startsWith("/auth/v1/")) return route.continue();
    if (/\/rest\/v1\/(service_categories|services_catalog|vendor_packages|package_tiers|package_promotions|package_qualifying_questions)$/.test(p)) return route.fulfill({ json: [] });
    if (p === "/rest/v1/rpc/pricing_server_now") return route.fulfill({ json: new Date().toISOString() });
    if (p === "/rest/v1/rpc/r0_my_trial_access") return route.fulfill({ json: { homeowner: true, cells: [{ zip_code: "33904", service_id: "house-cleaning", service_name: "House Cleaning", state: "active", changed_at: "2026-09-29T12:00:00Z" }] } });
    if (p === "/rest/v1/rpc/preview_service_request_selections") {
      const { stage, selections } = req.postDataJSON().p_payload;
      return route.fulfill({ json: { stage, coverage: "covered", outcomes: selections.map((s, i) => ({ selection_index: i, ...outcomes(s) })) } });
    }
    if (p === "/rest/v1/rpc/homeowner_promotion_options") return route.fulfill({ json: { available: false, credits: null, selections: [] } });
    if (p === "/rest/v1/rpc/submit_service_requests") {
      const { p_payload } = req.postDataJSON();
      const requests = p_payload.selections.map((s, i) => ({ selection_index: i, request_id: `00000000-0000-4000-8000-0000000005${i}0`, service_id: s.service_id, pricing_mode: s.expected?.pricing_mode === "fixed" ? "fixed" : "custom_quote", quote_only: s.expected?.pricing_mode !== "fixed", total_amount: s.expected?.total ?? null }));
      requests.forEach((r) => saved.set(r.request_id, { id: r.request_id, status: "pending", matching_status: "awaiting_match", pricing_mode: r.pricing_mode, total_amount: null, contractor_id: null, payment_status: "pending" }));
      return route.fulfill({ json: { status: "submitted", coverage: "covered", reused: false, outcomes: [], requests } });
    }
    if (p === "/rest/v1/rpc/start_request_matching") return route.fulfill({ json: "00000000-0000-4000-8000-0000000000aa" });
    if (p === "/rest/v1/service_requests") { const ids = (url.searchParams.get("id") ?? "").replace(/^in\.\(|\)$/g, "").split(",").map((x) => x.replace(/"/g, "")); return route.fulfill({ json: ids.flatMap((id) => saved.has(id) ? [saved.get(id)] : []) }); }
    if (p.startsWith("/storage/") || p === "/rest/v1/job_photos") return route.fulfill({ json: [] });
    if (p === "/functions/v1/checkout-request") return route.fulfill({ status: 409, json: { error: "synthetic_unavailable", message: "Synthetic checkout is unavailable." } });
    return route.abort();
  });
  await page.addInitScript((d) => {
    localStorage.setItem("theme", "light");
    if (d && !sessionStorage.getItem("seeded")) { sessionStorage.setItem("nextRequestFlowState", JSON.stringify(d)); sessionStorage.setItem("seeded", "1"); }
  }, draft);
  await page.goto(`${app}/request`);
  await page.waitForLoadState("networkidle");
}

const shots = [];
async function shot(page, name, fullPage = true) {
  await page.waitForTimeout(600);
  const file = `${name}.png`;
  await page.screenshot({ path: join(out, file), fullPage });
  shots.push(file);
}

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
for (const [label, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1440, height: 900 }]]) {
  // A: fixed-price single service, fresh draft.
  {
    const context = await browser.newContext({ viewport, deviceScaleFactor: label === "phone" ? 2 : 1 });
    await session(context);
    const page = await context.newPage();
    await intake(page, { draft: { step: "services", selectedIds: [], frequencies: {} } });
    await shot(page, `${label}-01-services`);
    await page.getByRole("button", { name: /House Cleaning/ }).first().click().catch(() => {});
    await shot(page, `${label}-02-services-selected`);
    await page.getByRole("button", { name: /^Continue/ }).first().click();
    await page.waitForTimeout(500);
    await shot(page, `${label}-03-details-empty`);
    await page.getByLabel("Street address (required)").fill("123 Synthetic Test Lane");
    await page.getByLabel("City (required)").fill("Cape Coral");
    await page.getByLabel("State (required)").fill("FL");
    await page.getByLabel("ZIP code (required)").fill("33904");
    await page.waitForTimeout(1200);
    await shot(page, `${label}-04-details-availability`);
    await context.close();
  }
  // B: mixed plan blocked at review.
  {
    const context = await browser.newContext({ viewport, deviceScaleFactor: label === "phone" ? 2 : 1 });
    await session(context);
    const page = await context.newPage();
    await intake(page, {
      draft: { step: "contact", selectedIds: ["house-cleaning", "pool-service", "pressure-washing"], frequencies: { "house-cleaning": "monthly", "pool-service": "weekly", "pressure-washing": "one-time" },
        streetAddress: "123 Synthetic Test Lane", city: "Cape Coral", stateCode: "FL", zipCode: "33904", preferredDate: future(2), preferredEndDate: future(5),
        firstName: "Test", lastName: "Homeowner", email: "homeowner@example.invalid", phone: "2395550100" },
      outcomes: (s) => s.service_id === "pool-service" ? unavailable(s.service_id) : s.service_id === "pressure-washing" ? quote(s.service_id) : fixed(s.service_id, 180),
    });
    await shot(page, `${label}-05-review-blocked-plan`);
    await page.getByRole("button", { name: "Remove Pool Service" }).click();
    await shot(page, `${label}-06-review-resolved`);
    await page.getByRole("button", { name: /^Request service$/ }).click();
    await page.waitForTimeout(1500);
    await shot(page, `${label}-07-confirmation`);
    await context.close();
  }
}
await browser.close();
writeFileSync(join(out, "index.json"), JSON.stringify(shots, null, 2));
console.log(`captured ${shots.length} screenshots to ${out}`);
