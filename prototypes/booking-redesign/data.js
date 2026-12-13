/* Synthetic fixtures and a local mock server for the booking redesign prototype.
   Every service price, provider and request here is invented for design review. Nothing claims live
   vendor supply. Reused from the product (not invented): Lee County ZIP list, frequency ids and labels,
   status vocabulary, CFG-006 cancellation/rescheduling rules, the 24-hour quote window (DEC-2026-008),
   idempotent submission by submission key, and the all-or-nothing plan rule. */
(function () {
  "use strict";

  const CITY = {
    "33901": "Fort Myers", "33903": "North Fort Myers", "33904": "Cape Coral", "33905": "Fort Myers", "33907": "Fort Myers",
    "33908": "Fort Myers", "33909": "Cape Coral", "33912": "Fort Myers", "33913": "Fort Myers", "33914": "Cape Coral",
    "33916": "Fort Myers", "33917": "North Fort Myers", "33919": "Fort Myers", "33920": "Alva", "33921": "Boca Grande",
    "33922": "Bokeelia", "33924": "Captiva", "33928": "Estero", "33931": "Fort Myers Beach", "33936": "Lehigh Acres",
    "33956": "St. James City", "33957": "Sanibel", "33965": "Fort Myers", "33966": "Fort Myers", "33967": "Fort Myers",
    "33971": "Lehigh Acres", "33972": "Lehigh Acres", "33973": "Lehigh Acres", "33974": "Lehigh Acres", "33976": "Lehigh Acres",
    "33990": "Cape Coral", "33991": "Cape Coral", "33993": "Cape Coral", "34134": "Bonita Springs", "34135": "Bonita Springs",
  };
  // Prototype only: Captiva behaves as a waitlisted area so the closed state can be reviewed.
  const WAITLIST = new Set(["33924"]);

  const FREQ = {
    "one-time": "One-time", "weekly": "Weekly", "bi-monthly": "Every two weeks", "monthly": "Monthly",
    "every-two-months": "Every two months", "quarterly": "Quarterly",
  };

  const CAPE = ["33904", "33909", "33914", "33990", "33991", "33993"];
  const FTM = ["33901", "33905", "33907", "33908", "33912", "33913", "33916", "33919", "33966", "33967", "33965"];
  const ISLANDS = ["33957", "33931", "33956", "33922", "33921", "33924"];
  const SOUTH = ["34134", "34135", "33928"];
  const EAST = ["33936", "33971", "33972", "33973", "33974", "33976", "33920"];
  const NORTH = ["33903", "33917"];

  const PROVIDERS = {
    gulfside: { id: "gulfside", name: "Gulfside Home Care", tag: "Synthetic provider", since: 2019, services: ["house-cleaning", "pressure-washing"], zips: [...CAPE, ...FTM.filter((z) => z !== "33913")], about: "Residential cleaning and exterior washing for Cape Coral and Fort Myers homes.", reviews: "Sample profile · no real reviews" },
    islandfresh: { id: "islandfresh", name: "Island Fresh Cleaning", tag: "Synthetic provider", since: 2021, services: ["house-cleaning"], zips: [...ISLANDS.filter((z) => z !== "33924" && z !== "33921"), ...SOUTH, "33912", "33913"], about: "Cleaning for island and south Lee homes.", reviews: "Sample profile · no real reviews" },
    palmfrond: { id: "palmfrond", name: "Palm Frond Pools", tag: "Synthetic provider", since: 2017, services: ["pool-service"], zips: [...CAPE, "33908", "33919", "33907"], about: "Weekly pool chemistry and cleaning.", reviews: "Sample profile · no real reviews" },
    caloosa: { id: "caloosa", name: "Caloosa Lawn Co.", tag: "Synthetic provider", since: 2016, services: ["lawn-mowing"], zips: [...CAPE, ...FTM, ...NORTH, ...EAST], about: "Mowing, edging and yard upkeep.", reviews: "Sample profile · no real reviews" },
    swfpest: { id: "swfpest", name: "SWFL Pest Partners", tag: "Synthetic provider", since: 2018, services: ["pest-control"], zips: [...CAPE, ...FTM, ...SOUTH, ...EAST, ...NORTH, "33957", "33931"], about: "Quarterly perimeter pest treatment.", reviews: "Sample profile · no real reviews" },
    sawgrass: { id: "sawgrass", name: "Sawgrass Handyman", tag: "Synthetic provider", since: 2020, services: ["handyman"], zips: [...CAPE, ...FTM, ...NORTH, ...SOUTH, ...EAST], about: "Small repairs, mounting and fixture swaps.", reviews: "Sample profile · no real reviews" },
    coolbreeze: { id: "coolbreeze", name: "Cool Breeze Air", tag: "Synthetic provider", since: 2015, services: ["ac-maintenance"], zips: [...CAPE, ...FTM], about: "A/C tune-ups and filter service.", reviews: "Sample profile · no real reviews" },
    tidewater: { id: "tidewater", name: "Tidewater Exterior Wash", tag: "Synthetic provider", since: 2022, services: ["pressure-washing"], zips: [...EAST, ...NORTH], about: "Driveways, roofs and lanais.", reviews: "Sample profile · no real reviews" },
  };

  const SERVICES = [
    {
      id: "house-cleaning", name: "House Cleaning", icon: "✦", model: "fixed", blurb: "Interior cleaning visits",
      cadences: ["one-time", "weekly", "bi-monthly", "monthly"], defaultCadence: "bi-monthly",
      priceQuestion: { key: "bedrooms", label: "Home size", options: [["2", "1–2 bedrooms"], ["3", "3 bedrooms"], ["4", "4+ bedrooms"]] },
      base: { "2": 140, "3": 180, "4": 230 }, cadenceAdjust: { "one-time": 0, "monthly": -10, "bi-monthly": -20, "weekly": -30 },
      zipAdjust: { "33912": 10, "33913": 10 },
      includes: ["Kitchen counters, sink and appliance fronts", "Bathrooms cleaned and sanitized", "Dusting, vacuuming and mopping"],
      addons: [{ id: "fridge", name: "Inside fridge", amount: 35 }, { id: "oven", name: "Inside oven", amount: 30 }, { id: "windows", name: "Interior windows", amount: 45 }],
      questions: [{ key: "bathrooms", label: "Bathrooms", type: "select", required: true, options: [["1", "1"], ["2", "2"], ["3", "3+"]] }],
    },
    {
      id: "pressure-washing", name: "Pressure Washing", icon: "◍", model: "quote", blurb: "Driveways, lanais, walkways and siding",
      cadences: ["one-time", "quarterly"], defaultCadence: "one-time",
      includes: ["Provider reviews your answers and photos", "Itemized quote with labor and materials", "You approve before anything is scheduled"],
      addons: [],
      questions: [
        { key: "surfaces", label: "What should be washed?", type: "checks", required: true, options: [["driveway", "Driveway"], ["lanai", "Pool deck or lanai"], ["walkways", "Walkways"], ["siding", "House exterior"], ["roof", "Roof"]] },
        { key: "area", label: "Approximate area", type: "select", required: true, options: [["small", "Under 500 sq ft"], ["medium", "500–1,500 sq ft"], ["large", "Over 1,500 sq ft"], ["unsure", "Not sure"]] },
      ],
    },
    {
      id: "pool-service", name: "Pool Service", icon: "≈", model: "fixed", blurb: "Chemical balance and cleaning",
      cadences: ["weekly", "bi-monthly", "one-time"], defaultCadence: "weekly",
      flat: { "weekly": 45, "bi-monthly": 60, "one-time": 120 },
      includes: ["Water test and chemical balance", "Skim, brush and vacuum", "Empty skimmer and pump baskets"],
      addons: [{ id: "filter", name: "Filter rinse", amount: 25 }],
      questions: [{ key: "screen", label: "Is the pool screened?", type: "select", required: true, options: [["yes", "Yes, screened"], ["no", "No"]] }],
    },
    {
      id: "lawn-mowing", name: "Lawn Care", icon: "❦", model: "fixed", blurb: "Mowing, edging and yard upkeep",
      cadences: ["weekly", "bi-monthly", "one-time"], defaultCadence: "weekly",
      flat: { "weekly": 40, "bi-monthly": 55, "one-time": 65 },
      includes: ["Mow, edge and trim", "Blow clippings off hard surfaces"], addons: [],
      questions: [{ key: "lot", label: "Lot size", type: "select", required: true, options: [["standard", "Standard lot (up to ¼ acre)"], ["large", "Larger than ¼ acre"]] }],
    },
    {
      id: "pest-control", name: "Pest Control", icon: "⬡", model: "fixed", blurb: "Perimeter treatment",
      cadences: ["quarterly", "one-time"], defaultCadence: "quarterly", flat: { "quarterly": 95, "one-time": 150 },
      includes: ["Interior and exterior perimeter treatment", "Free re-service between visits"], addons: [], questions: [],
    },
    {
      id: "ac-maintenance", name: "A/C Maintenance", icon: "❄", model: "fixed", blurb: "Tune-up and filter service",
      cadences: ["one-time", "every-two-months"], defaultCadence: "one-time", flat: { "one-time": 129, "every-two-months": 89 },
      includes: ["Coil and drain line check", "Filter replacement (standard size)"], addons: [], questions: [],
    },
    {
      id: "handyman", name: "Handyman Service", icon: "⚒", model: "quote", blurb: "Small repairs and installs",
      cadences: ["one-time"], defaultCadence: "one-time", includes: ["Provider reviews the job", "Itemized quote before work"], addons: [],
      questions: [{ key: "job", label: "What needs doing?", type: "text", required: true }],
    },
    {
      id: "window-cleaning", name: "Window Cleaning", icon: "▦", model: "fixed", blurb: "Interior and exterior glass",
      cadences: ["one-time", "quarterly"], defaultCadence: "one-time", flat: { "one-time": 160, "quarterly": 140 },
      includes: ["Interior and exterior glass", "Screens and tracks"], addons: [], questions: [],
    },
  ];
  const byId = Object.fromEntries(SERVICES.map((s) => [s.id, s]));

  function providersFor(serviceId, zip) {
    return Object.values(PROVIDERS).filter((p) => p.services.includes(serviceId) && p.zips.includes(zip));
  }

  /** Price for one line at a ZIP. Returns the server-style outcome the UI renders. */
  function evaluate(sel, zip) {
    const svc = byId[sel.serviceId];
    if (!svc) return { kind: "unavailable", reason: "unknown_service" };
    const eligible = providersFor(svc.id, zip);
    if (!eligible.length) return { kind: "unavailable", reason: "no_eligible_provider" };
    if (sel.preferredProviderId && !sel.anyProvider && !eligible.some((p) => p.id === sel.preferredProviderId)) {
      return { kind: "preferred_unavailable", alternatives: eligible.length };
    }
    const providerCount = sel.preferredProviderId && !sel.anyProvider ? 1 : eligible.length;
    if (svc.model === "quote") return { kind: "quote", providerCount };
    let amount;
    if (svc.base) {
      const answer = sel.answers?.[svc.priceQuestion.key];
      if (!answer) return { kind: "needs_answer", from: Math.min(...Object.values(svc.base)) + (svc.cadenceAdjust[sel.cadence] ?? 0) + (svc.zipAdjust?.[zip] ?? 0), providerCount };
      amount = svc.base[answer] + (svc.cadenceAdjust[sel.cadence] ?? 0) + (svc.zipAdjust?.[zip] ?? 0);
    } else {
      amount = svc.flat[sel.cadence];
    }
    const addons = (sel.addons ?? []).map((id) => svc.addons.find((a) => a.id === id)).filter(Boolean);
    const total = amount + addons.reduce((t, a) => t + a.amount, 0);
    return { kind: "fixed", amount, total, addons, providerCount };
  }

  // ---------------------------------------------------------------------------------------------
  // Mock server: local storage only.
  const STORE = "mm-proto-server-v1";
  const SCEN = "mm-proto-scenario-v1";
  const defaultsScenario = { signedIn: true, admitted: true, slow: false, checkFails: false, submitLost: false, priceChangeOnSubmit: false, paymentFails: false };
  const scenario = () => ({ ...defaultsScenario, ...JSON.parse(localStorage.getItem(SCEN) || "{}") });
  const setScenario = (patch) => localStorage.setItem(SCEN, JSON.stringify({ ...scenario(), ...patch }));

  const H = 3600e3;
  const BUMP = "mm-proto-price-bump";
  function withBump(o) { const b = Number(localStorage.getItem(BUMP) || 0); if (b && o.kind === "fixed") { o.amount += b; o.total += b; } return o; }
  const iso = (ms) => new Date(ms).toISOString();
  function seed() {
    const now = Date.now();
    const day = (n, hour) => { const d = new Date(now + n * 24 * H); d.setUTCHours(hour + 5, 0, 0, 0); return d.getTime(); };
    const addr = "123 Synthetic Test Lane, Cape Coral, FL 33904";
    const base = { zip: "33904", address: addr, answers: {}, addons: [], messages: [], key: null };
    const rows = [
      { ...base, id: "R-1047", serviceId: "house-cleaning", cadence: "one-time", model: "fixed", status: "offer_pending", payment: "not_due", price: { total: 180 },
        preferredWindow: { start: day(3, 0), end: day(6, 0), timeOfDay: "Morning" }, submittedAt: now - 2 * H,
        timeline: [{ at: now - 2 * H, text: "Request received" }, { at: now - 2 * H + 6e4, text: "Offered to an eligible provider" }] },
      { ...base, id: "R-1048", serviceId: "house-cleaning", cadence: "one-time", model: "fixed", status: "provider_confirmed", payment: "due", price: { total: 210 }, assignedProviderId: "gulfside",
        preferredWindow: { start: day(4, 0), end: day(7, 0), timeOfDay: "Anytime" }, submittedAt: now - 20 * H, addons: ["fridge"],
        timeline: [{ at: now - 20 * H, text: "Request received" }, { at: now - 18 * H, text: "Gulfside Home Care accepted" }] },
      { ...base, id: "R-1044", serviceId: "pool-service", cadence: "one-time", model: "fixed", status: "provider_confirmed", payment: "failed", price: { total: 120 }, assignedProviderId: "palmfrond",
        preferredWindow: { start: day(2, 0), end: day(5, 0), timeOfDay: "Afternoon" }, submittedAt: now - 30 * H,
        timeline: [{ at: now - 30 * H, text: "Request received" }, { at: now - 27 * H, text: "Palm Frond Pools accepted" }, { at: now - 3 * H, text: "Payment didn’t go through. Nothing was charged." }] },
      { ...base, id: "R-1046", serviceId: "house-cleaning", cadence: "one-time", model: "fixed", status: "provider_unable", payment: "not_due", price: { total: 180 }, preferredProviderId: "gulfside",
        preferredWindow: { start: day(2, 0), end: day(3, 0), timeOfDay: "Morning" }, submittedAt: now - 9 * H,
        timeline: [{ at: now - 9 * H, text: "Request received" }, { at: now - 5 * H, text: "Gulfside Home Care couldn’t take this request" }] },
      { ...base, id: "R-1038", serviceId: "pressure-washing", cadence: "one-time", model: "quote", status: "quote_ready", payment: "not_due", assignedProviderId: "gulfside",
        answers: { surfaces: ["driveway", "lanai"], area: "medium" }, preferredWindow: { start: day(5, 0), end: day(9, 0), timeOfDay: "Anytime" }, submittedAt: now - 40 * H,
        quote: { version: 1, expiresAt: now + 18 * H, sentAt: now - 6 * H, tax: "confirmed", items: [["Driveway, about 800 sq ft", "labor", 165], ["Pool deck and lanai, about 450 sq ft", "labor", 120], ["Surface cleaner and sealer-safe detergent", "materials", 25]], taxAmount: 0, deposit: 0 },
        timeline: [{ at: now - 40 * H, text: "Request received" }, { at: now - 30 * H, text: "Gulfside Home Care accepted and is preparing a quote" }, { at: now - 6 * H, text: "Quote sent" }] },
      { ...base, id: "R-1035", serviceId: "handyman", cadence: "one-time", model: "quote", status: "quote_ready", payment: "not_due", assignedProviderId: "sawgrass",
        answers: { job: "Replace two ceiling fans and patch a drywall hole" }, preferredWindow: { start: day(3, 0), end: day(8, 0), timeOfDay: "Morning" }, submittedAt: now - 60 * H,
        quote: { version: 2, expiresAt: now + 22 * H, sentAt: now - 2 * H, tax: "confirmed", revisedReason: "Second fan needs a new mounting bracket.", items: [["Remove and install ceiling fan (2)", "labor", 180], ["Fan mounting bracket", "materials", 28], ["Drywall patch, up to 12 in", "labor", 85]], taxAmount: 1.96, deposit: 0,
          previous: { version: 1, items: [["Remove and install ceiling fan (2)", "labor", 180], ["Drywall patch, up to 12 in", "labor", 85]], taxAmount: 0 } },
        timeline: [{ at: now - 60 * H, text: "Request received" }, { at: now - 50 * H, text: "Sawgrass Handyman accepted" }, { at: now - 26 * H, text: "Quote sent (version 1)" }, { at: now - 2 * H, text: "Quote revised (version 2) — version 1 no longer applies" }] },
      { ...base, id: "R-1032", serviceId: "pressure-washing", cadence: "one-time", model: "quote", status: "quote_expired", payment: "not_due", assignedProviderId: "gulfside",
        answers: { surfaces: ["roof"], area: "large" }, preferredWindow: { start: day(1, 0), end: day(4, 0), timeOfDay: "Anytime" }, submittedAt: now - 5 * 24 * H,
        quote: { version: 1, expiresAt: now - 30 * H, sentAt: now - 54 * H, tax: "confirmed", items: [["Roof soft wash, about 2,100 sq ft", "labor", 420]], taxAmount: 0, deposit: 0 },
        timeline: [{ at: now - 5 * 24 * H, text: "Request received" }, { at: now - 54 * H, text: "Quote sent" }, { at: now - 30 * H, text: "Quote expired after 24 hours" }] },
      { ...base, id: "R-1041", serviceId: "house-cleaning", cadence: "one-time", model: "fixed", status: "scheduled", payment: "paid", price: { total: 180 }, assignedProviderId: "gulfside",
        preferredWindow: { start: day(2, 0), end: day(4, 0), timeOfDay: "Morning" }, appointment: { start: day(3, 9), end: day(3, 11) }, submittedAt: now - 3 * 24 * H,
        messages: [{ from: "Gulfside Home Care", at: now - 20 * H, text: "See you Tuesday morning. We’ll bring our own supplies." }],
        timeline: [{ at: now - 3 * 24 * H, text: "Request received" }, { at: now - 70 * H, text: "Gulfside Home Care accepted" }, { at: now - 69 * H, text: "Paid $180.00" }, { at: now - 40 * H, text: "Visit time confirmed" }] },
      { ...base, id: "R-1027", serviceId: "house-cleaning", cadence: "one-time", model: "fixed", status: "completed", answers: { bedrooms: "3", bathrooms: "2" }, payment: "paid", price: { total: 215 }, assignedProviderId: "gulfside", addons: ["fridge"],
        appointment: { start: day(-6, 9), end: day(-6, 11) }, submittedAt: now - 12 * 24 * H,
        timeline: [{ at: now - 12 * 24 * H, text: "Request received" }, { at: now - 11 * 24 * H, text: "Paid $215.00" }, { at: now - 6 * 24 * H, text: "Visit completed" }, { at: now - 5 * 24 * H, text: "You confirmed completion" }] },
      { ...base, id: "R-1030", serviceId: "lawn-mowing", cadence: "weekly", model: "fixed", status: "plan_active", payment: "per_visit", price: { total: 40 }, assignedProviderId: "caloosa",
        answers: { lot: "standard" }, submittedAt: now - 30 * 24 * H, plan: { anchor: day(-21, 0) },
        visits: [
          { id: "V-3", at: day(-5, 8), state: "completed", payment: "paid", amount: 40 },
          { id: "V-4", at: day(2, 8), end: day(2, 10), state: "scheduled", payment: "paid", amount: 40 },
          { id: "V-5", at: day(9, 8), state: "proposed", payment: "not_due", amount: 40 },
        ],
        timeline: [{ at: now - 30 * 24 * H, text: "Plan requested: weekly lawn care" }, { at: now - 28 * 24 * H, text: "Caloosa Lawn Co. accepted the plan" }, { at: now - 7 * 24 * H, text: "Visit completed" }] },
    ];
    return { requests: rows, seq: 1050, keys: {} };
  }
  const load = () => { const raw = localStorage.getItem(STORE); if (raw) return JSON.parse(raw); const s = seed(); localStorage.setItem(STORE, JSON.stringify(s)); return s; };
  const save = (db) => localStorage.setItem(STORE, JSON.stringify(db));
  const wait = (ms) => new Promise((r) => setTimeout(r, scenario().slow ? ms + 1200 : ms));
  class NetworkLost extends Error { constructor() { super("The response was lost."); this.name = "NetworkLost"; } }
  const once = (flag) => { const s = scenario(); if (s[flag]) { setScenario({ [flag]: false }); return true; } return false; };

  const server = {
    async coverage(zip) {
      await wait(300);
      if (once("checkFails")) throw new Error("check_failed");
      if (!/^\d{5}$/.test(zip)) return { status: "invalid" };
      if (WAITLIST.has(zip)) return { status: "waitlist", city: CITY[zip] };
      if (CITY[zip]) return { status: "covered", city: CITY[zip] };
      return { status: "uncovered" };
    },
    async preview(zip, selections) {
      await wait(450);
      return selections.map((sel) => withBump({ serviceId: sel.serviceId, ...evaluate(sel, zip) }));
    },
    /** Final recheck before submit; may refresh terms (scenario). */
    async recheck(zip, selections) {
      await wait(400);
      // The synthetic price change persists, as a real one would, until the data is reset.
      const bump = once("priceChangeOnSubmit");
      if (bump) localStorage.setItem(BUMP, "15");
      return selections.map((sel) => {
        const o = withBump({ serviceId: sel.serviceId, ...evaluate(sel, zip) });
        if (bump && o.kind === "fixed") o.refreshed = true;
        return o;
      });
    },
    async submit(key, payload) {
      await wait(700);
      const db = load();
      if (db.keys[key]) {
        const prior = db.keys[key];
        if (prior.fingerprint !== payload.fingerprint) { const e = new Error("key_conflict"); e.code = "key_conflict"; throw e; }
        if (once("submitLost")) throw new NetworkLost(); // a retry's answer can be lost too; still no second request
        return { reused: true, requestIds: prior.ids };
      }
      const now = Date.now();
      const ids = payload.lines.map((line) => {
        const id = `R-${++db.seq}`;
        const svc = byId[line.serviceId];
        db.requests.unshift({
          id, key, serviceId: line.serviceId, cadence: line.cadence, model: svc.model, zip: payload.zip, address: payload.address,
          status: "submitted", payment: "not_due", price: line.total != null ? { total: line.total } : null, answers: line.answers, addons: line.addons,
          preferredProviderId: line.anyProvider ? null : line.preferredProviderId || null, preferredWindow: payload.window, submittedAt: now, messages: [],
          plan: line.cadence !== "one-time" ? { anchor: null } : null, visits: line.cadence !== "one-time" ? [] : null,
          timeline: [{ at: now, text: line.cadence !== "one-time" ? `Plan requested: ${FREQ[line.cadence].toLowerCase()} ${svc.name.toLowerCase()}` : "Request received" }],
          single: payload.lines.length === 1,
        });
        // Existing intake rule (intakeCheckoutAllowed): checkout is offered at intake only for a single
        // fixed-price, one-time request.
        const row = db.requests[0];
        if (row.single && row.model === "fixed" && row.cadence === "one-time") row.payment = "due";
        return id;
      });
      db.keys[key] = { ids, fingerprint: payload.fingerprint };
      save(db);
      if (once("submitLost")) throw new NetworkLost();
      return { reused: false, requestIds: ids };
    },
    countForKey(key) { const db = load(); return db.requests.filter((r) => r.key === key).length; },
    list() { return load().requests; },
    get(id) { return load().requests.find((r) => r.id === id) ?? null; },
    async update(id, mutate) {
      await wait(350);
      const db = load();
      const row = db.requests.find((r) => r.id === id);
      if (row) mutate(row);
      save(db);
      return row;
    },
    async checkout(id) {
      await wait(900);
      const failed = once("paymentFails");
      return server.update(id, (r) => {
        if (failed) { r.payment = "failed"; r.timeline.push({ at: Date.now(), text: "Payment didn’t go through. Nothing was charged." }); }
        else { r.payment = "paid"; r.timeline.push({ at: Date.now(), text: `Paid ${money(r.price?.total ?? 0)}` }); }
      });
    },
    reset() { localStorage.removeItem(STORE); localStorage.removeItem(BUMP); sessionStorage.clear(); },
  };

  const money = (n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(n);

  window.MM = { CITY, FREQ, PROVIDERS, SERVICES, byId, providersFor, evaluate, server, scenario, setScenario, money, NetworkLost, H };
})();
