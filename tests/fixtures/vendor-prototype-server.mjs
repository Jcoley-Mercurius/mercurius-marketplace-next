// Isolated HTTP fixture for the vendor portal prototype review (never imported by application
// code). Three synthetic vendor accounts, chosen with POST /__scenario {"name": "..."}:
//   review  — quote-only business, documents submitted, Mercurius reviewing, not listed
//   listed  — publicly listed, offers and active work, payouts, insurance renewal due
//   quiet   — publicly listed, nothing new
// Every name, address, amount and photo is synthetic. Writes always fail (503).
import { createServer } from "node:http";

const PORT = Number(process.env.FIXTURE_PORT ?? 55831);
const APP_ORIGIN = process.env.FIXTURE_APP_ORIGIN ?? "http://127.0.0.1:3103";
const homeowner = "00000000-0000-4000-8000-000000000001";
const contractor = "00000000-0000-4000-8000-000000000002";
const vendorUser = "00000000-0000-4000-8000-000000000004";
const now = new Date();
const iso = (offsetHours = 0) => new Date(now.getTime() + offsetHours * 3600000).toISOString();
const day = (offsetDays = 0) => iso(offsetDays * 24).slice(0, 10);

function identity(request) {
  try {
    const payload = JSON.parse(Buffer.from((request.headers.authorization ?? "").split(".")[1], "base64url").toString());
    return payload.fixture === "mds-only" && payload.testRole === "vendor" && payload.sub === vendorUser ? payload : null;
  } catch { return null; }
}

const job = (suffix, service, status, extra = {}) => ({
  id: `00000000-0000-4000-8000-0000000000${suffix}`, customer_id: homeowner, contractor_id: contractor,
  service_type: service, description: "Synthetic scope for prototype review.", status,
  address: "123 Synthetic Test Lane", city: "Cape Coral", state: "FL", zip_code: "33904",
  preferred_date: day(3), preferred_time: "Morning",
  created_at: iso(-30), updated_at: iso(-2), assigned_at: iso(-30),
  match_expires_at: iso(4), pricing_mode: "fixed", quote_only: false, payment_status: "paid", total_amount: 180,
  quote_revision: 0, quote_status: null, quote_expires_at: null, quote_amount: null, pricing_inputs: null,
  matching_status: "accepted", package_question_answers: {}, scheduled_start_at: null, service_catalog_id: null,
  frequency: null, recurrence_parent_id: null, ...extra,
});

const tier = (packageId, price, name = "Standard") => ({ id: `${packageId}-t1`, package_id: packageId, price, name, frequency: "one-time", includes: [], sort_order: 0, price_kind: null, price_max: null });
const pkg = (id, serviceId, mode, name, description, extra = {}) => ({
  id, contractor_id: contractor, service_id: serviceId, is_active: true, pricing_mode: mode, needs_review: false,
  deposit_amount: null, name, description, default_frequency: "one-time", included_scope: [], sort_order: 0, ...extra,
});
const photo = (id, tone, caption, serviceIds, order) => ({
  id, image_url: `http://127.0.0.1:${PORT}/media/${tone}.svg`, caption, sort_order: order,
  contractor_gallery_services: serviceIds.map(service_id => ({ service_id })),
});
const item = (kind, state = "current", extra = {}) => ({
  kind, state, exception: false, follow_up_due: null, expires_at: null, recorded_at: iso(-24 * 20),
  awaiting_review: 0, last_submitted_at: null, declined: null, ...extra,
});
const checklist = overrides => ["identity", "agreement", "coverage", "license", "insurance", "bank_authorization", "profile_pricing", "availability", "test_notification"]
  .map(kind => overrides[kind] ?? item(kind));
const compliance = (onboarding, items, extra = {}) => ({
  evaluated_at: iso(), today: day(), notice_days: 30, provider_found: true, onboarding_status: onboarding,
  checklist_current: items.every(entry => entry.state === "current"), matching_allowed: onboarding === "active",
  payout_onboarding_current: true, accepting_uploads: true, open_limit: 5, items, ...extra,
});

const scenarios = {
  review: {
    contractor: {
      id: contractor, user_id: vendorUser, name: "Synthetic Gulf Roofing", logo_url: null, is_active: true, marketing_enabled: true,
      bio: "Synthetic roofing business used for prototype review. Leak repair, inspections and full replacements across Lee County.",
      location: "Fort Myers, FL", services: ["Roof repair", "Roof inspection", "Roof replacement"],
      our_promise: null, years_experience: 12, verified_specialty: null,
    },
    listing: { linked: true, contractor_id: contractor, listed: false, active: true, accepting_work: true, approved: false, held: false,
      has_name: true, has_description: true, has_catalog_service: true, service_zips: ["33901", "33904", "33990"] },
    catalog: [{ id: "roof-repair", name: "Roof repair" }, { id: "roof-inspection", name: "Roof inspection" }, { id: "roof-replacement", name: "Roof replacement" }],
    packages: [
      pkg("pk-roof-repair", "roof-repair", "custom_quote", "Roof repair", "Assess leaks and missing shingles, then confirm the scope before providing a quote."),
      pkg("pk-roof-inspection", "roof-inspection", "deposit_quote", "Roof inspection", "A visual roof condition check with findings discussed after the visit.", { deposit_amount: 75 }),
      pkg("pk-roof-replacement", "roof-replacement", "custom_quote", "Roof replacement", "Review the existing roof, materials and site conditions before quoting."),
    ],
    tiers: [],
    gallery: [
      photo("ph-1", "slate", "Storm-damaged shingle replacement", ["roof-repair"], 0),
      photo("ph-2", "sand", "Flashing repair around a vent", ["roof-repair"], 1),
      photo("ph-3", "sage", "Roof condition inspection before a home sale", ["roof-inspection"], 2),
    ],
    jobs: [],
    compliance: compliance("review", checklist({
      insurance: item("insurance", "missing", { recorded_at: null, awaiting_review: 1, last_submitted_at: iso(-26) }),
    })),
    earnings: { jobs: [], totals: {}, statements: [] },
    metrics: { accepted_opportunities: 0, decided_opportunities: 0, win_rate: null, median_response_minutes: null, response_sample_size: 0 },
  },
  listed: {
    contractor: {
      id: contractor, user_id: vendorUser, name: "Synthetic Shoreline Exterior Care", logo_url: null, is_active: true, marketing_enabled: true,
      bio: "Synthetic exterior cleaning business used for prototype review. Pressure washing, windows and gutters for Cape Coral and Fort Myers homes.",
      location: "Cape Coral, FL", services: ["Pressure washing", "Window cleaning", "Gutter cleaning"],
      our_promise: "Done right or we come back", years_experience: 8, verified_specialty: null,
    },
    listing: { linked: true, contractor_id: contractor, listed: true, active: true, accepting_work: true, approved: true, held: false,
      has_name: true, has_description: true, has_catalog_service: true, service_zips: ["33904", "33914", "33990", "33901"] },
    catalog: [{ id: "pressure-washing", name: "Pressure washing" }, { id: "window-cleaning", name: "Window cleaning" }, { id: "gutter-cleaning", name: "Gutter cleaning" }],
    packages: [
      pkg("pk-wash", "pressure-washing", "fixed", "Driveway and walkway wash", "Driveway, front walk and entry washed and rinsed."),
      pkg("pk-window", "window-cleaning", "fixed", "Exterior window cleaning", "Exterior glass, frames and sills for a single-story home."),
      pkg("pk-gutter", "gutter-cleaning", "custom_quote", "Gutter cleaning", "Clear gutters and downspouts; priced after seeing the roofline."),
    ],
    tiers: [tier("pk-wash", 180), tier("pk-window", 120)],
    gallery: [
      photo("ph-1", "sage", "Driveway wash, before the final rinse", ["pressure-washing"], 0),
      photo("ph-2", "sand", "Paver lanai after washing", ["pressure-washing"], 1),
      photo("ph-3", "slate", "Exterior windows on a canal home", ["window-cleaning"], 2),
      photo("ph-4", "sage", "Crew and equipment", [], 3),
    ],
    jobs: [
      job("10", "Window cleaning", "matched", { matching_status: "offered", payment_status: null, total_amount: 120, created_at: iso(-3) }),
      job("11", "Pressure washing", "quoted", { matching_status: "offered", payment_status: null, pricing_mode: "custom_quote", quote_only: true, total_amount: null, created_at: iso(-5) }),
      job("12", "Exterior wash", "vendor_completed", { total_amount: 220, scheduled_start_at: iso(-28) }),
      job("13", "Driveway wash", "completed", { updated_at: iso(-24 * 9) }),
      job("14", "Lanai cleaning", "cancelled", { payment_status: null, updated_at: iso(-24 * 12) }),
      job("15", "Home exterior cleaning", "reviewed", { updated_at: iso(-24 * 20) }),
    ],
    compliance: compliance("active", checklist({
      insurance: item("insurance", "expiring", { expires_at: day(18) }),
    })),
    earnings: {
      jobs: [{ job_id: "00000000-0000-4000-8000-000000000013", invoice_number: "SYN-0013", service: "Driveway wash", completed_at: iso(-24 * 9), confirmed_at: iso(-24 * 9), state: "paid", holds: [], eligible_at: iso(-24 * 7), amounts: null, received: 16200, transfer: null }],
      totals: { paid: { count: 5, amount: 84000 }, eligible: { count: 1, amount: 22000 }, in_transfer: { count: 1, amount: 15000 }, held: { count: 0, amount: 0 } },
      statements: [],
    },
    metrics: { accepted_opportunities: 5, decided_opportunities: 6, win_rate: 83, median_response_minutes: 42, response_sample_size: 5 },
  },
  quiet: {
    contractor: {
      id: contractor, user_id: vendorUser, name: "Synthetic Palm Lawn Care", logo_url: null, is_active: true, marketing_enabled: true,
      bio: "Synthetic lawn care business used for prototype review. Weekly mowing, edging and seasonal cleanups in Cape Coral.",
      location: "Cape Coral, FL", services: ["Lawn mowing", "Yard cleanup"],
      our_promise: null, years_experience: 5, verified_specialty: null,
    },
    listing: { linked: true, contractor_id: contractor, listed: true, active: true, accepting_work: true, approved: true, held: false,
      has_name: true, has_description: true, has_catalog_service: true, service_zips: ["33904", "33914"] },
    catalog: [{ id: "lawn-mowing", name: "Lawn mowing" }, { id: "yard-cleanup", name: "Yard cleanup" }],
    packages: [
      pkg("pk-mow", "lawn-mowing", "fixed", "Weekly mowing", "Mow, edge and blow for a standard lot."),
      pkg("pk-cleanup", "yard-cleanup", "fixed", "Seasonal yard cleanup", "Debris removal, trimming and haul-away."),
    ],
    tiers: [tier("pk-mow", 55), tier("pk-cleanup", 240)],
    gallery: [photo("ph-1", "sage", "Freshly edged front lawn", ["lawn-mowing"], 0)],
    jobs: [],
    compliance: compliance("active", checklist({})),
    earnings: { jobs: [], totals: {}, statements: [] },
    metrics: { accepted_opportunities: 0, decided_opportunities: 0, win_rate: null, median_response_minutes: null, response_sample_size: 0 },
  },
};

// Edge-case accounts for the corrections review (TRACE-166). Each is the listed account with one
// thing changed, so a screenshot differs from "listed" only by the state under test.
const variant = changes => ({ ...scenarios.listed, ...changes });
Object.assign(scenarios, {
  // Offers queue holding a record Mercurius is still preparing beside one open offer.
  preparing: variant({ jobs: [
    job("20", "Window cleaning", "matched", { matching_status: "offered", payment_status: null, total_amount: 120, created_at: iso(-3) }),
    job("21", "Gutter cleaning", "pending", { matching_status: null, payment_status: null, match_expires_at: null, created_at: iso(-1) }),
    job("12", "Exterior wash", "vendor_completed", { total_amount: 220, scheduled_start_at: iso(-28) }),
  ] }),
  // Only non-answerable records: a preparation record, and an offer past its deadline that the
  // server has not moved on because expire_stale_matches is failing.
  stale: variant({ expireFails: true, jobs: [
    job("21", "Gutter cleaning", "pending", { matching_status: null, payment_status: null, match_expires_at: null, created_at: iso(-1) }),
    job("22", "Pressure washing", "matched", { matching_status: "offered", payment_status: null, match_expires_at: iso(-2), created_at: iso(-30) }),
  ] }),
  // The same stale offer with expiry working: the server moves it on and the vendor's row is gone.
  expired: variant({ jobs: [
    job("22", "Pressure washing", "matched", { matching_status: "offered", payment_status: null, match_expires_at: iso(-2), created_at: iso(-30) }),
  ] }),
  // Lapsed insurance and lapsed payout onboarding: no new job requests, payouts held.
  lapsed: variant({
    compliance: compliance("active", checklist({
      insurance: item("insurance", "expired", { expires_at: day(-3) }),
      bank_authorization: item("bank_authorization", "expired", { expires_at: day(-7) }),
    }), { matching_allowed: false, payout_onboarding_current: false }),
    renewal: [
      { kind: "insurance", expires_at: iso(-24 * 3), state: "lapsed" },
      { kind: "bank_authorization", expires_at: iso(-24 * 7), state: "lapsed" },
    ],
    earnings: { ...scenarios.listed.earnings, totals: { paid: { count: 5, amount: 84000 }, held: { count: 2, amount: 37000 } } },
  }),
  // TRACE-167: a booked account. Accepted work in each schedule state, plus one open offer.
  booked: variant({
    jobs: [
      job("30", "Window cleaning", "matched", { matching_status: "offered", payment_status: null, total_amount: 120, created_at: iso(-3) }),
      job("31", "Exterior wash", "scheduled", { total_amount: 220, scheduled_start_at: iso(26) }),
      job("32", "Lawn care", "scheduled", { total_amount: 85, scheduled_start_at: iso(24 * 3 + 2), frequency: "weekly", recurrence_parent_id: "00000000-0000-4000-8000-000000000039" }),
      job("33", "Pressure washing", "scheduled", { total_amount: 180, scheduled_start_at: null }),
      job("34", "Gutter cleaning", "scheduled", { total_amount: 140, scheduled_start_at: null }),
      job("39", "Lawn care", "scheduled", { total_amount: 85, scheduled_start_at: null, frequency: "weekly" }),
      job("12", "Driveway wash", "completed", { total_amount: 162, scheduled_start_at: iso(-24 * 9) }),
    ],
    schedules: { "00000000-0000-4000-8000-000000000033": { requested_start: iso(24 * 5), initiator: "provider", actor: "provider", requires_homeowner_acceptance: true } },
  }),
  // Both compliance reads fail.
  docsfail: variant({ complianceFails: true }),
});

const cities = { "33901": "Fort Myers", "33904": "Cape Coral", "33914": "Cape Coral", "33990": "Cape Coral" };
const tones = { sage: ["#dfe9e0", "#7c9a84"], sand: ["#efe7d8", "#b79f76"], slate: ["#dde2e8", "#73839a"] };
const placeholder = tone => {
  const [ground, mark] = tones[tone] ?? tones.sage;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="${ground}"/><path d="M0 230 L120 150 L200 205 L290 120 L400 210 L400 300 L0 300Z" fill="${mark}" opacity=".55"/><circle cx="310" cy="70" r="26" fill="${mark}" opacity=".4"/><text x="16" y="28" font-family="sans-serif" font-size="14" fill="#4a5560">Synthetic photo</text></svg>`;
};

let scenario = process.env.FIXTURE_SCENARIO ?? "review";
const missing = new Set();

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://127.0.0.1:${PORT}`);
  response.setHeader("Access-Control-Allow-Origin", APP_ORIGIN);
  response.setHeader("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-client-info, prefer, range, x-supabase-api-version, accept-profile, content-profile");
  response.setHeader("Access-Control-Allow-Methods", "GET, HEAD, POST, PATCH, DELETE, OPTIONS");
  response.setHeader("Access-Control-Expose-Headers", "Content-Range");
  response.setHeader("Content-Type", "application/json");
  const send = (body, status = 200) => { response.statusCode = status; response.end(JSON.stringify(body)); };
  if (request.method === "OPTIONS") return send({});
  if (url.pathname === "/health") return send({ fixture: "vendor-prototype", scenario });
  if (url.pathname.startsWith("/media/")) {
    response.setHeader("Content-Type", "image/svg+xml");
    return response.end(placeholder(url.pathname.slice(7).replace(".svg", "")));
  }
  let body = {};
  if (!["GET", "HEAD"].includes(request.method)) {
    let raw = "";
    for await (const part of request) raw += part;
    try { body = JSON.parse(raw || "{}"); } catch { /* treated as empty */ }
  }
  if (url.pathname === "/__scenario") {
    if (!scenarios[body.name]) return send({ message: "Unknown scenario" }, 400);
    scenario = body.name;
    return send({ scenario });
  }
  if (url.pathname === "/__missing") return send([...missing]);
  // Anonymous server-side reads (public profile metadata) get an empty answer.
  if (!request.headers.origin && url.pathname.startsWith("/rest/v1/")) return send([]);
  const user = identity(request);
  if (!user) return send({ message: "Synthetic authentication required" }, 401);
  const data = scenarios[scenario];
  const eq = name => url.searchParams.get(name)?.replace(/^eq\./, "") ?? null;
  const single = (request.headers.accept ?? "").includes("vnd.pgrst.object");

  if (url.pathname === "/auth/v1/user") return send({ id: user.sub, aud: "authenticated", role: "authenticated", email: "vendor@example.invalid", app_metadata: {}, user_metadata: {}, created_at: now.toISOString() });
  if (url.pathname.startsWith("/rest/v1/rpc/")) {
    const name = url.pathname.split("/").pop();
    switch (name) {
      case "has_role": return send(body._user_id === user.sub && body._role === "vendor");
      case "expire_stale_matches":
        if (data.expireFails) return send({ message: "Synthetic expiry outage" }, 503);
        // Like the database: an offer past its deadline leaves this vendor (the row is no longer theirs).
        data.jobs = data.jobs.filter(row => !(row.matching_status === "offered" && row.match_expires_at && Date.parse(row.match_expires_at) <= Date.now()));
        return send(null);
      case "job_schedule": {
        const row = data.jobs.find(entry => entry.id === body._job_id);
        if (!row) return send({ message: "Not a participant in this service", code: "42501" }, 403);
        const open = data.schedules?.[row.id] ?? null;
        return send({ timezone: "America/New_York", status: row.status, matching_status: row.matching_status ?? null, has_provider: true,
          recurring: Boolean(row.frequency && row.frequency !== "one-time"), appointment: row.scheduled_start_at ?? null,
          open_request: open && { id: "synthetic-request", at: iso(-2), reason: "Synthetic request", ...open }, history: [], replacement: null });
      }
      case "get_contractor_contact": return send([{ email: "vendor@example.invalid", phone: "(239) 555-0100" }]);
      case "r0_my_provider_listing": return send(data.listing);
      case "get_vendor_operational_metrics": return send(single ? data.metrics : [data.metrics]);
      case "vendor_own_compliance_status": return data.complianceFails ? send({ message: "Synthetic outage" }, 503) : send(data.compliance);
      case "vendor_own_earnings": return send({ evaluated_at: iso(), provider_found: true, payout_onboarding_current: true, ...data.earnings });
      case "vendor_own_evidence_renewal": return data.complianceFails ? send({ message: "Synthetic outage" }, 503) : send({ evaluated_at: iso(), notice_days: 30,
        items: data.renewal ?? data.compliance.items.filter(entry => entry.state === "expiring").map(entry => ({ kind: entry.kind, expires_at: entry.expires_at, state: "expiring" })) });
      case "vendor_own_renewal_documents": return send({ accepting: data.compliance.onboarding_status === "active", open_limit: 5, documents: [] });
      case "contractor_photo_service_options": return send(data.catalog.map(service => ({ service_id: service.id, service_name: service.name, is_applicable: true })));
      case "public_provider_reviews": return send({ summary: { count: 0, average: null }, reviews: [] });
      case "get_completed_job_counts": return send([]);
      case "vendor_package_revisions": return send((body?.p_packages ?? []).map(id => ({ package_id: id, package_revision: "0".repeat(64), in_use: false, is_head: true })));
      default:
        if (/^(vendor_my_package_price_corrections|vendor_package_archives|vendor_my_notifications)$/.test(name)) return send([]);
    }
  }
  if (["GET", "HEAD"].includes(request.method) && url.pathname.startsWith("/rest/v1/")) {
    const table = url.pathname.split("/").pop();
    const rows = (() => {
      switch (table) {
        case "contractors": return [data.contractor];
        case "user_roles": return [{ role: "vendor" }];
        case "service_requests": {
          const id = eq("id");
          return id ? data.jobs.filter(row => row.id === id) : data.jobs;
        }
        case "profiles": return [{ user_id: homeowner, full_name: "Synthetic Homeowner" }];
        case "vendor_packages": return data.packages;
        case "package_tiers": return data.tiers;
        case "services_catalog": return data.catalog.map(service => ({ ...service, is_active: true }));
        case "contractor_gallery": return data.gallery;
        case "contractor_service_zips": return data.listing.service_zips.map(zip_code => ({ zip_code }));
        case "coverage_areas": return Object.entries(cities).map(([zip_code, city]) => ({ zip_code, city }));
        case "job_offer_terms": case "job_match_attempts": case "notifications": case "messages": case "job_messages":
        case "contractor_gallery_pairs": case "package_addons": case "package_qualifying_questions": case "package_promotions":
        case "disputes": case "reviews": return [];
        default: return null;
      }
    })();
    if (rows) {
      if (request.method === "HEAD") { response.setHeader("Content-Range", `*/${rows.length}`); response.statusCode = 200; return response.end(); }
      response.setHeader("Content-Range", rows.length ? `0-${rows.length - 1}/${rows.length}` : "*/0");
      return send(single ? rows[0] ?? null : rows);
    }
  }
  missing.add(`${request.method} ${url.pathname}`);
  return send({ message: "Synthetic service unavailable. Please try again.", code: "FIXTURE_ONLY" }, 503);
});
server.listen(PORT, "127.0.0.1", () => process.stdout.write(`Vendor prototype fixture listening on ${PORT}\n`));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.close(() => process.exit(0)));
