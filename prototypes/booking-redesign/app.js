/* Mercurius booking redesign — clickable prototype (direction B, "plan ledger").
   Plain JS, no build, no network. State: the draft lives in sessionStorage (same tab, like the
   product's nextRequestFlowState); requests live in the local mock server (localStorage). */
(function () {
  "use strict";
  const { CITY, FREQ, PROVIDERS, SERVICES, byId, server, scenario, setScenario, money, NetworkLost, H } = window.MM;
  const main = document.getElementById("main");
  const announcer = document.getElementById("announcer");

  // ------------------------------------------------------------------ utilities
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const tz = "America/New_York";
  const dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric" });
  const timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" });
  const stamp = new Intl.DateTimeFormat("en-US", { timeZone: tz, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const easternToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const addDays = (ymd, n) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const ymdLabel = (ymd) => dateFmt.format(new Date(`${ymd}T17:00:00Z`));
  const fmtDate = (v) => typeof v === "string" ? ymdLabel(v) : dateFmt.format(new Date(v));
  const fmtWindow = (w) => w ? `${fmtDate(w.start)} – ${fmtDate(w.end)}${w.timeOfDay ? ` · ${w.timeOfDay.toLowerCase()}` : ""} (ET)` : "Not set";
  const fmtAppt = (a) => `${dateFmt.format(new Date(a.start))}, ${timeFmt.format(new Date(a.start))}–${timeFmt.format(new Date(a.end))} ET`;
  const hoursUntil = (ms) => Math.round((ms - Date.now()) / H);
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const announce = (text) => { announcer.textContent = ""; setTimeout(() => { announcer.textContent = text; }, 30); };
  const unit = (cadence) => cadence === "one-time" ? "one-time" : "per visit";
  const freq = (c) => FREQ[c] ?? c;
  const pill = (tone, label) => `<span class="status tone-${tone}">${esc(label)}</span>`;

  // ------------------------------------------------------------------ draft (sessionStorage, same tab)
  const DRAFT = "mm-proto-draft-v1";
  const emptyDraft = () => ({
    step: "check", zip: "", lines: [], origin: null, address: { street: "", unit: "" },
    window: { start: addDays(easternToday(), 1), end: addDays(easternToday(), 4), timeOfDay: "Anytime" },
    access: "Someone will be home", notes: "", entry: "", phone: "", submissionKey: uuid(), inFlight: null, unknown: false, conflict: false,
  });
  let draft = JSON.parse(sessionStorage.getItem(DRAFT) || "null") || emptyDraft();
  const saveDraft = () => sessionStorage.setItem(DRAFT, JSON.stringify(draft));
  const ui = { coverage: null, outcomes: {}, errors: {}, barOpen: false, flash: null, busy: false, photos: [], refreshed: {}, seq: 0 };

  function newLine(serviceId, extra = {}) {
    const svc = byId[serviceId];
    return { serviceId, cadence: svc.defaultCadence, answers: {}, addons: [], preferredProviderId: null, anyProvider: false, interest: false, ...extra };
  }

  // ------------------------------------------------------------------ routing
  function route() {
    const raw = location.hash.replace(/^#/, "") || "/";
    const [path, query = ""] = raw.split("?");
    return { path, parts: path.split("/").filter(Boolean), q: new URLSearchParams(query) };
  }
  const go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };
  let lastPath = null;

  function render(opts = {}) {
    const r = route();
    const active = document.activeElement;
    const activeId = active && active.id && main.contains(active) ? active.id : null;
    const sel = active && "selectionStart" in active ? [active.selectionStart, active.selectionEnd] : null;
    const pathChanged = r.path !== lastPath;
    lastPath = r.path;
    document.querySelectorAll(".header-nav a").forEach((a) => { if (a.getAttribute("href") === `#/${r.parts[0] ?? ""}`) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    let view;
    switch (r.parts[0]) {
      case undefined: view = viewHub(); break;
      case "services": view = viewServices(); break;
      case "providers": view = viewProvider(r.parts[1]); break;
      case "plan": view = viewPlan(); break;
      case "book": view = r.parts[1] === "done" ? viewDone(r.parts[2]) : viewBook(r); break;
      case "requests": view = r.parts[1] ? viewDetail(r.parts[1]) : viewRequests(); break;
      case "checkout": view = viewCheckout(r.parts[1]); break;
      case "signin": view = viewSignin(r); break;
      case "early-access": view = viewEarlyAccess(r); break;
      case "compare": view = viewCompare(); break;
      default: view = `<div class="wrap"><h1>Not found</h1><p><a href="#/">Back to the prototype hub</a></p></div>`;
    }
    main.innerHTML = view;
    if (pathChanged || opts.top) {
      window.scrollTo({ top: 0 });
      const h = main.querySelector("[data-focus-on-load]");
      (h || main).focus({ preventScroll: true });
    } else if (opts.focus) {
      const el = main.querySelector(opts.focus);
      if (el) { el.focus({ preventScroll: false }); el.scrollIntoView({ block: "center" }); }
    } else if (activeId) {
      const el = document.getElementById(activeId);
      if (el) { el.focus({ preventScroll: true }); if (sel && "setSelectionRange" in el) { try { el.setSelectionRange(sel[0], sel[1]); } catch { /* not text */ } } }
    }
    syncScenarioPanel();
  }
  // A message belongs to the page it was shown on, unless it was set for the page being opened.
  window.addEventListener("hashchange", () => { if (ui.flash && !ui.flash.carry) ui.flash = null; if (ui.flash) delete ui.flash.carry; onEnter(); render(); });

  /** Entry points carry service, ZIP, cadence and provider into a fresh draft. */
  function onEnter() {
    const r = route();
    if (r.parts[0] !== "book" || r.parts[1]) return;
    const service = r.q.get("service");
    if (!service || !byId[service]) return;
    const provider = r.q.get("provider");
    const zip = r.q.get("zip") || localStorage.getItem("mm-proto-zip") || "";
    const cadence = r.q.get("cadence");
    const replaced = draft.lines.length && !draft.lines.some((l) => l.serviceId === service) && !draft.inFlight;
    draft = { ...emptyDraft(), zip, origin: provider ? { kind: "provider", label: PROVIDERS[provider]?.name } : { kind: "service", label: byId[service].name },
      lines: [newLine(service, { preferredProviderId: provider || null, ...(cadence && byId[service].cadences.includes(cadence) ? { cadence } : {}) })] };
    ui.flash = replaced ? { tone: "info", text: "Your earlier unfinished request was replaced by this one." } : null;
    ui.coverage = null; ui.outcomes = {}; ui.errors = {};
    saveDraft();
    history.replaceState(null, "", "#/book");
    if (/^\d{5}$/.test(zip)) checkZip();
  }

  // ------------------------------------------------------------------ availability (preview) engine
  const selection = (line) => ({ serviceId: line.serviceId, cadence: line.cadence, answers: line.answers, addons: line.addons, preferredProviderId: line.preferredProviderId, anyProvider: line.anyProvider });

  async function checkZip() {
    const zip = draft.zip;
    if (!/^\d{5}$/.test(zip)) { ui.coverage = zip ? { status: "invalid", zip } : null; render(); return; }
    localStorage.setItem("mm-proto-zip", zip);
    ui.coverage = { status: "checking", zip };
    // Keep each line's last result so a changed price can be explained after the ZIP changes.
    Object.keys(ui.outcomes).forEach((k) => { const oc = ui.outcomes[k]; ui.outcomes[k] = { status: "pending", previous: oc.o ?? oc.previous }; });
    render();
    try {
      const result = await server.coverage(zip);
      if (draft.zip !== zip) return;
      ui.coverage = { ...result, zip };
      render();
      announce(result.status === "covered" ? `${zip}, ${result.city}: checking each service.` : coverageText(ui.coverage).title);
      if (result.status === "covered") await runPreview(draft.lines.map((l) => l.serviceId));
    } catch {
      if (draft.zip !== zip) return;
      ui.coverage = { status: "error", zip };
      render();
      announce("We couldn’t check this ZIP code. Nothing was saved or sent.");
    }
  }

  async function runPreview(ids) {
    if (ui.coverage?.status !== "covered" || !ids.length) return;
    const seq = ++ui.seq;
    ids.forEach((id) => { ui.outcomes[id] = { status: "checking", previous: ui.outcomes[id]?.o ?? ui.outcomes[id]?.previous }; });
    render();
    const lines = draft.lines.filter((l) => ids.includes(l.serviceId));
    try {
      if (scenario().checkFails) { setScenario({ checkFails: false }); throw new Error("preview failed"); }
      const outcomes = await server.preview(draft.zip, lines.map(selection));
      if (seq !== ui.seq) return; // a newer check replaced this one
      outcomes.forEach((o) => {
        const prev = ui.outcomes[o.serviceId]?.previous;
        const changed = prev && prev.kind === "fixed" && o.kind === "fixed" && prev.total !== o.total && prev.zip !== undefined && prev.zip !== draft.zip;
        ui.outcomes[o.serviceId] = { status: "ready", o: { ...o, zip: draft.zip }, changedFrom: changed ? prev.total : null };
      });
    } catch {
      if (seq !== ui.seq) return;
      ids.forEach((id) => { ui.outcomes[id] = { status: "error" }; });
    }
    render();
    const blocked = draft.lines.filter((l) => isBlocked(l)).length;
    announce(blocked ? `${blocked} ${blocked === 1 ? "service needs" : "services need"} attention.` : "Availability updated.");
  }

  const outcomeOf = (line) => ui.outcomes[line.serviceId];
  function isBlocked(line) {
    const oc = outcomeOf(line);
    if (!oc || (oc.status !== "ready" && oc.status !== "error")) return false;
    if (oc.status === "error") return true;
    return ["unavailable", "preferred_unavailable", "needs_answer"].includes(oc.o.kind);
  }
  const allReady = () => ui.coverage?.status === "covered" && draft.lines.length > 0 && draft.lines.every((l) => outcomeOf(l)?.status === "ready");
  const bookable = (l) => outcomeOf(l)?.status === "ready" && ["fixed", "quote"].includes(outcomeOf(l).o.kind);

  function coverageText(c) {
    if (!c) return { tone: "neutral", title: "Enter your ZIP code to see what’s available", body: "Mercurius serves Lee County, Florida. Prices and providers depend on your ZIP code." };
    switch (c.status) {
      case "checking": return { tone: "neutral", title: `Checking ${c.zip}…`, body: "" };
      case "invalid": return { tone: "warning", title: "Enter a five-digit ZIP code", body: "" };
      case "covered": return { tone: "success", title: `${c.city}, FL ${c.zip} is in the Mercurius service area`, body: "" };
      case "waitlist": return { tone: "warning", title: `${c.city} (${c.zip}) is on the service-area list`, body: "Requests here aren’t open yet. Join the list and we’ll tell you when they are. Joining doesn’t create a request." };
      case "uncovered": return { tone: "warning", title: `Mercurius doesn’t serve ${c.zip} yet`, body: "We serve Lee County, Florida ZIP codes. Check the ZIP, or ask us to tell you when coverage expands." };
      case "error": return { tone: "danger", title: "We couldn’t check this ZIP code", body: "Nothing was saved or sent. Check again." };
      default: return { tone: "neutral", title: "", body: "" };
    }
  }

  /** What a line shows: status, price, price model and what the primary action commits to. */
  function lineState(line) {
    const svc = byId[line.serviceId];
    const oc = outcomeOf(line);
    const c = ui.coverage?.status;
    if (c !== "covered") return { tone: "neutral", label: c === "checking" ? "Checking" : "Enter ZIP", price: "", priceNote: "", detail: c === "checking" ? "" : "Enter your ZIP code to see price and availability." };
    if (!oc || (oc.status !== "ready" && oc.status !== "error")) return { tone: "neutral", label: "Checking", price: `<span class="skeleton" aria-hidden="true"></span><span class="sr-only">Checking price</span>`, priceNote: "", detail: "Confirming providers and price for this ZIP." };
    if (oc.status === "error") return { tone: "warning", label: "Couldn’t check", price: "", detail: "Nothing was saved. Check again, or remove this service.", actions: ["retry", "remove"] };
    const o = oc.o;
    const z = draft.zip;
    switch (o.kind) {
      case "fixed": {
        const recurring = line.cadence !== "one-time";
        return {
          tone: "success", label: "Available", price: money(o.total), priceNote: unit(line.cadence), changedFrom: oc.changedFrom,
          model: "Fixed price",
          detail: recurring ? `Fixed price per visit, ${freq(line.cadence).toLowerCase()}. Each visit is confirmed and paid on its own.` : "Fixed price from an eligible provider in this ZIP.",
          commit: recurring ? "Submitting requests this plan. Nothing is charged when you submit." : "Submitting sends a request; nothing is charged. You review the amount again before you pay.",
        };
      }
      case "needs_answer":
        return { tone: "warning", label: "Answer to see price", price: `From ${money(o.from)}`, priceNote: unit(line.cadence), detail: `Choose your ${svc.priceQuestion.label.toLowerCase()} to see the exact price.`, needsAnswer: true };
      case "quote":
        return { tone: "info", label: "Quote required", price: "Quote", priceNote: "no price yet", model: "Quote",
          detail: line.preferredProviderId && !line.anyProvider ? `${PROVIDERS[line.preferredProviderId].name} quotes this service after reviewing your details.` : "A provider here quotes this after reviewing your details.",
          commit: "Submitting asks for a quote. Nothing is priced, booked or charged until you approve an itemized quote." };
      case "preferred_unavailable":
        return { tone: "warning", label: `${PROVIDERS[line.preferredProviderId].name} doesn’t serve ${z}`, price: "", detail: `${o.alternatives} other eligible ${o.alternatives === 1 ? "provider does" : "providers do"}. We only offer your request to someone else if you choose to.`, actions: ["anyProvider", "zip"] };
      case "unavailable":
        return { tone: "neutral", label: "Not available yet in your area", price: "", detail: line.interest ? "Interest saved. We’ll email you if this opens here. It isn’t part of your request." : `No eligible provider offers ${svc.name.toLowerCase()} in ${z} yet. It can’t be booked.`, actions: line.interest ? ["remove", "zip"] : ["remove", "interest", "zip"] };
      default: return { tone: "neutral", label: "", price: "", detail: "" };
    }
  }

  // ------------------------------------------------------------------ shared pieces
  function stepHead(n, label) {
    return `<div class="step-head"><span class="step-dots" aria-hidden="true">${[1, 2, 3].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span><span>Step ${n} of 3 · ${esc(label)}</span></div>`;
  }
  function errorSummary() {
    const entries = Object.entries(ui.errors);
    if (!entries.length) return "";
    return `<section class="error-summary" id="error-summary" tabindex="-1" aria-labelledby="error-summary-h"><h2 id="error-summary-h">Please check ${entries.length === 1 ? "this" : `these ${entries.length}`}</h2><ul>${entries.map(([id, msg]) => `<li><a href="#${esc(id)}" data-action="jump" data-target="${esc(id)}">${esc(msg)}</a></li>`).join("")}</ul></section>`;
  }
  function field({ id, label, required, help, control }) {
    const err = ui.errors[id];
    const describedBy = [help ? `${id}-help` : "", err ? `${id}-err` : ""].filter(Boolean).join(" ");
    return `<div class="field"><label for="${id}">${esc(label)}${required === true ? ` <span class="req">(required)</span>` : required === false ? ` <span class="req">(optional)</span>` : ""}</label>${help ? `<p class="help" id="${id}-help">${esc(help)}</p>` : ""}${control(describedBy ? `aria-describedby="${describedBy}"` : "", err ? `aria-invalid="true"` : "")}${err ? `<p class="err" id="${id}-err">${esc(err)}</p>` : ""}</div>`;
  }
  function flash() { return ui.flash ? `<div class="notice tone-${ui.flash.tone}" role="status">${esc(ui.flash.text)}</div>` : ""; }

  // PROPOSAL: suggestions. One tap to accept, one tap to decline; never pre-selected, always priced.
  const PAIRS = { "house-cleaning": ["pressure-washing", "pest-control", "window-cleaning"], "pool-service": ["lawn-mowing", "pressure-washing"], "lawn-mowing": ["pest-control", "pool-service"], "pest-control": ["lawn-mowing", "ac-maintenance"], "ac-maintenance": ["pest-control", "house-cleaning"], "pressure-washing": ["house-cleaning", "window-cleaning"], "handyman": ["ac-maintenance", "pressure-washing"], "window-cleaning": ["house-cleaning", "pressure-washing"] };
  function priceHint(serviceId, zip, extra = {}) {
    const svc = byId[serviceId];
    const o = window.MM.evaluate({ serviceId, cadence: svc.defaultCadence, answers: {}, addons: [], ...extra }, zip);
    const cad = extra.cadence || svc.defaultCadence;
    if (o.kind === "fixed") return `${money(o.total)} ${unit(cad)}`;
    if (o.kind === "needs_answer") return `from ${money(o.from)} ${unit(cad)}`;
    if (o.kind === "quote") return "free quote";
    return null;
  }
  function pairedServices(serviceIds, zip, max = 2) {
    const seen = new Set(serviceIds); const out = [];
    serviceIds.forEach((id) => (PAIRS[id] || []).forEach((p) => { if (!seen.has(p) && priceHint(p, zip)) { seen.add(p); out.push(p); } }));
    return out.slice(0, max);
  }
  function suggestions(mode) {
    const off = draft.dismissed || [];
    const out = [];
    draft.lines.filter(bookable).forEach((l) => {
      const svc = byId[l.serviceId]; const o = outcomeOf(l).o;
      if (o.kind !== "fixed") return;
      // A regular plan, only when the homeowner hasn't chosen the cadence themselves.
      if (l.cadence === "one-time" && !l.cadenceChosen) {
        const c = svc.cadences.filter((x) => x !== "one-time").map((x) => [x, window.MM.evaluate({ ...selection(l), cadence: x }, draft.zip)]).filter(([, e]) => e.kind === "fixed" && e.total < o.total).sort((a, b) => (b[0] === svc.defaultCadence) - (a[0] === svc.defaultCadence))[0];
        if (c) out.push({ id: `cad-${svc.id}`, title: `Make ${svc.name} a regular visit`, body: `${freq(c[0])}: ${money(c[1].total)} per visit instead of ${money(o.total)} one-time. Each visit is confirmed and paid on its own, and you can ask to stop future visits.`, button: `Switch to ${freq(c[0]).toLowerCase()}`, attrs: `data-action="sg-cadence" data-line="${svc.id}" data-cadence="${c[0]}"` });
      }
      const extra = svc.addons.find((a) => !l.addons.includes(a.id));
      if (mode === "review" && extra && !l.addons.length) out.push({ id: `addon-${svc.id}`, title: `Add ${extra.name.toLowerCase()} to ${svc.name}?`, body: `${money(extra.amount)} more ${unit(l.cadence)}, done in the same visit.`, button: `Add ${extra.name.toLowerCase()} · ${money(extra.amount)}`, attrs: `data-action="sg-addon" data-line="${svc.id}" data-addon="${extra.id}"` });
    });
    if (mode === "check") pairedServices(draft.lines.map((l) => l.serviceId), draft.zip).forEach((id) => out.push({ id: `pair-${id}`, title: `${byId[id].name} is available at ${draft.zip}`, body: `${byId[id].blurb}. ${priceHint(id, draft.zip).replace(/^./, (c) => c.toUpperCase())}. One request and one set of home details covers both.`, button: `Add ${byId[id].name}`, attrs: `data-action="sg-add" data-svc="${id}"` }));
    return out.filter((x) => !off.includes(x.id)).slice(0, mode === "review" ? 1 : 3);
  }
  function suggestionsHtml(mode) {
    const list = suggestions(mode);
    if (!list.length) return "";
    return `<section class="suggest" aria-labelledby="sg-h"><h2 id="sg-h">${mode === "review" ? "Before you send" : "Worth considering"}</h2><ul>${list.map((x) => `<li id="sg-${x.id}" tabindex="-1"><p class="sg-title">${esc(x.title)}</p><p class="small">${esc(x.body)}</p><div class="row"><button type="button" class="btn btn-outline btn-sm" ${x.attrs}>${esc(x.button)}</button><button type="button" class="btn btn-ghost btn-sm" data-action="sg-dismiss" data-sg="${x.id}" aria-label="No thanks: ${esc(x.title)}">No thanks</button></div></li>`).join("")}</ul></section>`;
  }

  function lineCard(line, { mode }) {
    const svc = byId[line.serviceId];
    const st = lineState(line);
    const blocked = isBlocked(line);
    const id = `line-${line.serviceId}`;
    const provider = line.preferredProviderId ? PROVIDERS[line.preferredProviderId] : null;
    const cadenceControl = mode === "check" && svc.cadences.length > 1
      ? `<label class="sr-only" for="cad-${svc.id}">How often: ${esc(svc.name)}</label><select class="control" id="cad-${svc.id}" data-line="${svc.id}" data-set="cadence" style="width:auto;min-height:44px;padding:6px 10px">${svc.cadences.map((c) => `<option value="${c}" ${c === line.cadence ? "selected" : ""}>${esc(freq(c))}</option>`).join("")}</select>`
      : `<span>${esc(freq(line.cadence))}</span>`;
    const priceQ = svc.priceQuestion && (mode === "check")
      ? `<div class="field" style="margin-top:8px"><label for="pq-${svc.id}">${esc(svc.priceQuestion.label)} <span class="req">(sets the price)</span></label><select class="control" id="pq-${svc.id}" data-line="${svc.id}" data-answer="${svc.priceQuestion.key}" ${st.needsAnswer && ui.errors[`pq-${svc.id}`] ? 'aria-invalid="true"' : ""}><option value="">Choose…</option>${svc.priceQuestion.options.map(([v, l]) => `<option value="${v}" ${line.answers[svc.priceQuestion.key] === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div>` : "";
    const actions = (st.actions || []).map((a) => {
      switch (a) {
        case "retry": return `<button type="button" class="btn btn-outline btn-sm" data-action="retry-line" data-line="${svc.id}">Check again</button>`;
        case "remove": return `<button type="button" class="btn btn-outline btn-sm" data-action="remove-line" data-line="${svc.id}">Remove ${esc(svc.name)}</button>`;
        case "interest": return `<button type="button" class="btn btn-ghost btn-sm" data-action="interest" data-line="${svc.id}">Notify me if it opens here</button>`;
        case "anyProvider": return `<button type="button" class="btn btn-outline btn-sm" data-action="any-provider" data-line="${svc.id}">Use any eligible provider</button>`;
        case "zip": return `<button type="button" class="btn btn-ghost btn-sm" data-action="change-zip">Change ZIP</button>`;
        default: return "";
      }
    }).join("");
    const answersSummary = mode !== "check" ? summarizeAnswers(line) : "";
    const addonNames = (line.addons || []).map((a) => svc.addons.find((x) => x.id === a)?.name).filter(Boolean);
    const refreshed = ui.refreshed[svc.id];
    return `<li class="line" id="${id}" tabindex="-1" data-blocked="${blocked}" data-attention="${!!refreshed}" aria-labelledby="${id}-name">
      <div class="line-top">
        <div><p class="line-name" id="${id}-name">${esc(svc.name)}</p><p class="line-meta">${cadenceControl}${provider ? ` · Preferred: ${esc(provider.name)}${line.anyProvider ? " (any eligible provider allowed)" : ""}` : ""}</p></div>
        <p class="line-price tabular">${st.changedFrom != null ? `<span class="pricechange"><s aria-label="was ${esc(money(st.changedFrom))}">${esc(money(st.changedFrom))}</s> ${st.price}</span>` : st.price}${st.priceNote ? `<small>${esc(st.priceNote)}</small>` : ""}</p>
      </div>
      <div class="line-body">
        <p>${pill(st.tone, st.label)}</p>
        ${st.changedFrom != null ? `<p class="small"><b>Price changed for ${esc(draft.zip)}.</b> It was ${esc(money(st.changedFrom))} at your previous ZIP.</p>` : ""}
        ${refreshed ? `<div class="notice tone-warning" role="status"><strong>Price updated when we rechecked</strong>${esc(money(refreshed.from))} → ${esc(money(refreshed.to))}. Review it, then accept to continue.<div class="row" style="margin-top:8px"><button type="button" class="btn btn-outline btn-sm" data-action="accept-refresh" data-line="${svc.id}">Accept ${esc(money(refreshed.to))}</button><button type="button" class="btn btn-ghost btn-sm" data-action="edit-line" data-line="${svc.id}">Edit or remove</button></div></div>` : ""}
        <p class="small">${esc(st.detail)}</p>
        ${priceQ}
        ${answersSummary ? `<p class="small muted">${esc(answersSummary)}</p>` : ""}
        ${addonNames.length ? `<p class="small">Add-ons: ${esc(addonNames.join(", "))}</p>` : ""}
        ${mode === "review" && svc.includes ? `<details><summary class="small" >What’s included</summary><ul class="small" style="margin:6px 0 0;padding-left:18px">${svc.includes.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></details>` : ""}
        ${st.commit && mode !== "check" ? `<p class="commit"><b>${st.model === "Quote" ? "Quote request:" : "Fixed price:"}</b> ${esc(st.commit)}</p>` : ""}
      </div>
      ${actions || mode === "review" ? `<div class="line-actions">${actions}${mode === "review" && !(st.actions || []).length ? `<button type="button" class="btn btn-outline btn-sm" data-action="edit-line" data-line="${svc.id}">Edit ${esc(svc.name)}</button>` : ""}</div>` : ""}
    </li>`;
  }

  function summarizeAnswers(line) {
    const svc = byId[line.serviceId];
    const qs = [...(svc.priceQuestion ? [{ ...svc.priceQuestion, type: "select" }] : []), ...svc.questions];
    return qs.map((q) => {
      const v = line.answers[q.key];
      if (v == null || v === "" || (Array.isArray(v) && !v.length)) return null;
      if (q.type === "checks") return `${q.label.replace(/\?$/, "")}: ${v.map((x) => q.options.find((o) => o[0] === x)?.[1]).join(", ")}`;
      if (q.type === "select") return `${q.label}: ${q.options.find((o) => o[0] === v)?.[1] ?? v}`;
      return `${q.label} ${v}`;
    }).filter(Boolean).join(" · ");
  }

  function planSummary() {
    const lines = draft.lines;
    const fixedOne = lines.filter((l) => bookable(l) && outcomeOf(l).o.kind === "fixed" && l.cadence === "one-time");
    const fixedRec = lines.filter((l) => bookable(l) && outcomeOf(l).o.kind === "fixed" && l.cadence !== "one-time");
    const quotes = lines.filter((l) => bookable(l) && outcomeOf(l).o.kind === "quote");
    const attention = lines.filter((l) => isBlocked(l) || ui.refreshed[l.serviceId]);
    return { fixedOne, fixedRec, quotes, attention, oneTotal: fixedOne.reduce((t, l) => t + outcomeOf(l).o.total, 0) };
  }

  function summaryHtml() {
    const s = planSummary();
    const rows = draft.lines.map((l) => {
      const st = lineState(l);
      return `<li><span>${esc(byId[l.serviceId].name)}<br><span class="xs muted">${esc(freq(l.cadence))}</span></span><span class="tabular" style="text-align:right">${isBlocked(l) ? `<span class="xs" style="color:var(--status-warning);font-weight:600">${esc(st.label)}</span>` : `${st.price || ""}${st.priceNote ? `<br><span class="xs muted">${esc(st.priceNote)}</span>` : ""}`}</span></li>`;
    }).join("");
    return `<ul class="summary-list">${rows}</ul>
      ${s.fixedOne.length ? `<div class="summary-total"><span>One-time fixed prices</span><span class="tabular">${money(s.oneTotal)}</span></div>` : ""}
      ${s.fixedRec.length ? `<p class="small" style="margin-top:8px">${s.fixedRec.length} recurring ${s.fixedRec.length === 1 ? "service is" : "services are"} priced per visit; each visit is paid on its own.</p>` : ""}
      ${s.quotes.length ? `<p class="small" style="margin-top:8px">${s.quotes.length} ${s.quotes.length === 1 ? "service needs" : "services need"} a quote; no price is set until you approve one.</p>` : ""}
      <p class="small muted" style="margin-top:8px">Nothing is charged when you submit.</p>`;
  }

  function barLabel() {
    const s = planSummary();
    if (draft.lines.length === 1) {
      const l = draft.lines[0]; const st = lineState(l);
      return `${byId[l.serviceId].name}${bookable(l) ? ` · ${st.price === "Quote" ? "quote required" : `${stripTags(st.price)} ${st.priceNote}`}` : ""}`;
    }
    const parts = [];
    if (s.fixedOne.length) parts.push(`${money(s.oneTotal)} one-time`);
    if (s.fixedRec.length) parts.push(`${s.fixedRec.length} per-visit price${s.fixedRec.length > 1 ? "s" : ""}`);
    if (s.quotes.length) parts.push(`${s.quotes.length} quote${s.quotes.length > 1 ? "s" : ""}`);
    return `${draft.lines.length} services${parts.length ? ` · ${parts.join(" · ")}` : ""}`;
  }
  const stripTags = (h) => String(h).replace(/<[^>]*>/g, "");

  function actionBar({ primary, note }) {
    const s = planSummary();
    const first = s.attention[0];
    return `<div class="actionbar" data-open="${ui.barOpen}">
      <button type="button" class="bar-summary" data-action="toggle-bar" aria-expanded="${ui.barOpen}" aria-controls="bar-detail">
        <span class="small" style="font-weight:600">${esc(barLabel())}</span>
        <span class="small muted">${ui.barOpen ? "Hide" : "Details"} <span class="chev" aria-hidden="true">▾</span></span>
      </button>
      ${ui.barOpen ? `<div class="bar-detail" id="bar-detail">${summaryHtml()}</div>` : ""}
      ${first ? `<button type="button" class="bar-attention" data-action="jump-attention">${esc(s.attention.length > 1 ? `${s.attention.length} services need your decision` : `${byId[first.serviceId].name} needs your decision`)}</button>` : ""}
      ${primary}
      ${note && !first ? `<p class="bar-note">${note}</p>` : ""}
    </div>`;
  }

  // ------------------------------------------------------------------ hub
  function viewHub() {
    const walk = (title, steps, href, cta) => `<section class="card walk"><h2 style="font-size:1.0625rem">${esc(title)}</h2><ol>${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol><p style="margin-top:12px"><a class="btn btn-default btn-sm" href="${href}">${esc(cta)}</a></p></section>`;
    return `<div class="wrap stack-lg">
      <div class="page-head"><p class="eyebrow">Design review · direction B (plan ledger)</p><h1 data-focus-on-load tabindex="-1">Booking redesign prototype</h1>
      <p>A clickable, mobile-first walk-through of the homeowner booking journey, from discovery to completed service. All services, prices, providers and payments are synthetic and local to this browser.</p></div>
      <div class="hub-grid">
        ${walk("1 · Single fixed-price service", ["Start from House Cleaning on Services", "Enter ZIP 33904, choose home size: price appears on the first screen", "Add address and dates, edit the review, submit", "Open the new request; continue to checkout or wait"], "#/services", "Start from Services")}
        ${walk("2 · Quote service from a provider", ["Open Gulfside Home Care’s profile", "Request Pressure Washing; the preference is kept", "Answer the surface questions, submit", "Track it; open a ready quote and a revised quote"], "#/providers/gulfside", "Start from a provider")}
        ${walk("3 · Mixed Plan Builder plan", ["Plan: cleaning every two weeks, weekly pool and weekly lawn", "Continue with ZIP 33904, then change ZIP to 33912", "Pool becomes unavailable and cleaning’s price changes", "Remove Pool from the bar shortcut, continue with the rest"], "#/plan", "Start from Plan Builder")}
        ${walk("4 · Closed or unavailable", ["ZIP 34102 (outside Lee County) or 33924 (service-area list)", "Turn off “Admitted” in Scenarios for early-access gating", "Window Cleaning: not available yet anywhere"], "#/book?service=window-cleaning&zip=33904", "Open an unavailable service")}
        ${walk("5 · Interrupted submission", ["In Scenarios, turn on “Lose the next submit response”", "Submit any request", "Use “Check and finish submitting” (twice if you like)", "The confirmation shows one request for that submission"], "#/book?service=house-cleaning&zip=33904", "Start a request")}
        ${walk("6 · Manage visits and recurring care", ["Scheduled visit: reschedule or cancel with the real consequence", "Completed visit: receipt, review, report a problem, book again", "Weekly lawn plan: change one visit vs. future visits"], "#/requests", "Open My requests")}
      </div>
      <section class="card"><h2 style="font-size:1.0625rem">Layout exploration</h2><p class="small muted" style="margin-top:6px">Two mobile layouts compared for ZIP entry, review and booking detail, and why B was carried through.</p><p style="margin-top:12px"><a class="btn btn-outline btn-sm" href="#/compare">Compare layouts A and B</a></p></section>
      <section class="proto-control"><p>Prototype controls</p><p>Use <b>Scenarios</b> (top banner) to simulate a failed check, a lost submit response, a price refresh, a failed payment, slow responses, signed-out or not-admitted homeowners.</p><p style="margin-top:8px"><button type="button" class="btn btn-outline btn-sm" data-action="reset">Reset synthetic data</button></p></section>
    </div>`;
  }

  // ------------------------------------------------------------------ discovery
  function zipBar(label = "Your ZIP code") {
    const zip = localStorage.getItem("mm-proto-zip") || "";
    return `<form class="zipbar" data-form="zipbar"><div><p class="small" style="font-weight:600">${zip ? `Showing preview for ${esc(zip)}${CITY[zip] ? `, ${esc(CITY[zip])}` : ""}` : "See what’s available near you"}</p><p class="xs muted">Prices and providers depend on ZIP. Rechecked before you submit.</p></div>
      <div class="row"><label class="sr-only" for="zipbar-input">${esc(label)}</label><input class="control" id="zipbar-input" inputmode="numeric" autocomplete="postal-code" maxlength="5" placeholder="ZIP" value="${esc(zip)}" style="width:110px"><button class="btn btn-default btn-sm" type="submit">${zip ? "Update" : "Check"}</button></div></form>`;
  }
  function catalogStatus(serviceId, zip, providerId) {
    if (!/^\d{5}$/.test(zip)) return null;
    if (!CITY[zip]) return { tone: "neutral", label: "Outside the service area" };
    const svc = byId[serviceId];
    const o = window.MM.evaluate({ serviceId, cadence: svc.defaultCadence, answers: svc.priceQuestion ? {} : {}, addons: [], preferredProviderId: providerId || null }, zip);
    if (o.kind === "unavailable") return { tone: "neutral", label: "Not available yet in your area" };
    if (o.kind === "preferred_unavailable") return { tone: "warning", label: `Doesn’t serve ${zip}` };
    if (o.kind === "quote") return { tone: "info", label: "Quote required" };
    if (o.kind === "needs_answer") return { tone: "success", label: `From ${money(o.from)} ${unit(svc.defaultCadence)}` };
    return { tone: "success", label: `${money(o.total)} ${unit(svc.defaultCadence)}` };
  }
  function viewServices() {
    const zip = localStorage.getItem("mm-proto-zip") || "";
    return `<div class="wrap"><div class="page-head"><p class="eyebrow">Services</p><h1 data-focus-on-load tabindex="-1">Home services in Lee County</h1><p>All services stay visible. Where no provider serves your ZIP yet, we say so.</p></div>
      ${zipBar()}
      <ul class="svc-grid" style="list-style:none;padding:0;margin:0">${SERVICES.map((s) => {
        const st = catalogStatus(s.id, zip);
        return `<li class="card svc"><div class="row" style="justify-content:space-between"><span class="svc-icon" aria-hidden="true">${s.icon}</span>${st ? pill(st.tone, st.label) : `<span class="xs muted">${s.model === "quote" ? "Quoted by providers" : "Fixed prices where available"}</span>`}</div>
          <h2 style="font-size:1.0625rem">${esc(s.name)}</h2><p class="small muted">${esc(s.blurb)}</p>
          <p class="xs muted">${s.cadences.map(freq).join(" · ")}</p>
          <a class="btn btn-outline btn-sm" href="#/book?service=${s.id}${zip ? `&zip=${zip}` : ""}" aria-label="${esc(`Check price and availability for ${s.name}`)}">Check price and availability</a></li>`;
      }).join("")}</ul></div>`;
  }
  function viewProvider(id) {
    const p = PROVIDERS[id];
    if (!p) return `<div class="wrap"><h1>Provider not found</h1></div>`;
    const zip = localStorage.getItem("mm-proto-zip") || "";
    return `<div class="wrap stack-lg"><div class="page-head"><p class="eyebrow">Provider profile · ${esc(p.tag)}</p><h1 data-focus-on-load tabindex="-1">${esc(p.name)}</h1><p>${esc(p.about)} In business since ${p.since}. ${esc(p.reviews)}.</p></div>
      ${zipBar()}
      <section aria-labelledby="offers-h"><h2 id="offers-h">Services offered</h2><ul class="lines" style="margin-top:12px">${p.services.map((sid) => {
        const s = byId[sid]; const st = catalogStatus(sid, zip, id);
        return `<li class="line"><div class="line-top"><div><p class="line-name">${esc(s.name)}</p><p class="line-meta">${esc(s.blurb)} · ${s.model === "quote" ? "Quoted after review" : "Fixed price"}</p></div><div>${st ? pill(st.tone, st.label) : ""}</div></div>
          <div class="line-actions"><a class="btn btn-default btn-sm" href="#/book?service=${sid}&provider=${id}${zip ? `&zip=${zip}` : ""}">Request ${esc(s.name.toLowerCase())} from ${esc(p.name)}</a></div></li>`;
      }).join("")}</ul></section>
      <p class="small muted">Requesting from a provider records them as your preferred provider. They still have to accept; if they can’t serve your ZIP, you choose whether anyone else may.</p></div>`;
  }

  // Plan Builder (synthetic; carries services, cadence and ZIP into the request)
  const PLAN = "mm-proto-plan";
  function planState() { return JSON.parse(sessionStorage.getItem(PLAN) || "null") || { zip: "33904", items: { "house-cleaning": { on: true, cadence: "bi-monthly", bedrooms: "3" }, "pool-service": { on: true, cadence: "weekly" }, "lawn-mowing": { on: true, cadence: "weekly" } } }; }
  function viewPlan() {
    const plan = planState();
    const rows = SERVICES.filter((s) => s.id !== "window-cleaning").map((s) => {
      const it = plan.items[s.id] || { on: false, cadence: s.defaultCadence };
      return `<li class="line"><div class="spread"><label class="row" style="font-weight:600;min-height:44px"><input type="checkbox" data-plan="on" data-svc="${s.id}" ${it.on ? "checked" : ""} style="width:22px;height:22px;accent-color:var(--commitment)"> ${esc(s.name)}</label>
        <span><label class="sr-only" for="plan-cad-${s.id}">How often: ${esc(s.name)}</label><select class="control" id="plan-cad-${s.id}" data-plan="cadence" data-svc="${s.id}" style="width:auto">${s.cadences.map((c) => `<option value="${c}" ${c === it.cadence ? "selected" : ""}>${esc(freq(c))}</option>`).join("")}</select></span></div></li>`;
    }).join("");
    return `<div class="wrap"><div class="page-head"><p class="eyebrow">Plan Builder</p><h1 data-focus-on-load tabindex="-1">Build a home care plan</h1><p>Pick services and how often. Your plan, cadence and ZIP carry into the request, where each line is checked for your address.</p></div>
      <div class="field" style="max-width:220px;margin-bottom:16px"><label for="plan-zip">ZIP code <span class="req">(required)</span></label><input class="control" id="plan-zip" inputmode="numeric" maxlength="5" value="${esc(plan.zip)}" data-plan="zip"></div>
      <ul class="lines">${rows}</ul>
      <div class="actionbar"><button type="button" class="btn btn-commitment btn-lg btn-block" data-action="plan-continue">Check this plan for my address</button><p class="bar-note">Next: price and availability per service. Nothing is submitted yet.</p></div></div>`;
  }

  // ------------------------------------------------------------------ booking flow
  function viewBook() {
    if (!draft.lines.length) {
      return `<div class="wrap"><div class="page-head"><h1 data-focus-on-load tabindex="-1">Start a request</h1><p>Choose a service to check price and availability.</p></div><p><a class="btn btn-default" href="#/services">Browse services</a> <a class="btn btn-outline" href="#/plan">Build a plan</a></p></div>`;
    }
    if (draft.step === "details") return viewDetails();
    if (draft.step === "review") return viewReview();
    return viewCheck();
  }

  function viewCheck() {
    const c = ui.coverage;
    const ct = coverageText(c);
    const s = scenario();
    const covered = c?.status === "covered";
    const origin = draft.origin ? `<p class="small muted">From ${esc(draft.origin.kind === "provider" ? `${draft.origin.label}’s profile` : draft.origin.kind === "plan" ? "your Plan Builder plan" : `${draft.origin.label} on Services`)}</p>` : "";
    const notAdmitted = covered && !s.admitted;
    const anyBookable = draft.lines.some(bookable);
    // Only when every line is unavailable is there nothing to continue with.
    const allBlocked = allReady() && draft.lines.every((l) => outcomeOf(l).o?.kind === "unavailable");
    let primary;
    if (!covered) {
      if (c?.status === "waitlist") primary = `<button type="button" class="btn btn-commitment btn-lg btn-block" data-action="early-access" data-kind="waitlist">Join the service-area list</button>`;
      else if (c?.status === "uncovered") primary = `<button type="button" class="btn btn-default btn-lg btn-block" data-action="early-access" data-kind="expansion">Tell me when coverage expands</button>`;
      else if (c?.status === "error") primary = `<button type="button" class="btn btn-default btn-lg btn-block" data-action="check-zip">Check ZIP again</button>`;
      else primary = `<button type="button" class="btn btn-default btn-lg btn-block" data-action="check-zip">Check availability</button>`;
    } else if (notAdmitted) {
      primary = `<button type="button" class="btn btn-commitment btn-lg btn-block" data-action="early-access" data-kind="early_access">Join early access</button>`;
    } else if (allBlocked) {
      primary = draft.lines.every((l) => l.interest)
        ? `<button type="button" class="btn btn-default btn-lg btn-block" data-action="finish-interest">Finish</button>`
        : `<a class="btn btn-default btn-lg btn-block" href="#/services">Browse other services</a>`;
    } else {
      primary = `<button type="button" class="btn btn-commitment btn-lg btn-block" data-action="to-details" ${!allReady() ? 'aria-disabled="true"' : ""}>Continue to home details</button>`;
    }
    return `<div class="wrap"><div class="flow"><div class="stack">
      ${stepHead(1, "Price and availability")}
      <h1 data-focus-on-load tabindex="-1" id="step-h">${draft.lines.length > 1 ? "Check your plan" : `${esc(byId[draft.lines[0].serviceId].name)}: price and availability`}</h1>
      ${origin}
      ${flash()}
      ${errorSummary()}
      <form class="card" data-form="zip" novalidate>
        <div class="zip-entry">${field({ id: "zip", label: "Service ZIP code", required: true, control: (d, inv) => `<input class="control" id="zip" name="zip" inputmode="numeric" autocomplete="postal-code" maxlength="5" pattern="[0-9]{5}" value="${esc(draft.zip)}" ${d} ${inv}>` })}
        <button type="submit" class="btn btn-outline" style="margin-bottom:0">${covered ? "Change" : "Check"}</button></div>
        <div class="notice tone-${ct.tone}" style="margin-top:12px" role="status" aria-live="polite"><strong>${esc(ct.title)}</strong>${ct.body ? esc(ct.body) : ""}${c?.status === "error" ? `<div style="margin-top:8px"><button type="button" class="btn btn-outline btn-sm" data-action="check-zip">Check again</button></div>` : ""}${c?.status === "uncovered" ? `<div class="row" style="margin-top:8px"><button type="button" class="btn btn-ghost btn-sm" data-action="focus-zip">Change ZIP</button><a class="btn btn-ghost btn-sm" href="#/services">Browse services</a></div>` : ""}</div>
      </form>
      ${covered ? `<div class="row" style="justify-content:space-between"><h2 style="font-size:1.0625rem">${draft.lines.length > 1 ? `${draft.lines.length} services` : "At this ZIP"}</h2><span class="preview-tag">Preview · rechecked before you submit</span></div>` : ""}
      ${notAdmitted ? `<div class="notice tone-info" role="status"><strong>Booking opens by invitation</strong>You can see prices for ${esc(c.zip)}, but requests here are open only to invited homeowners for now. Join early access and we’ll invite you when a spot opens. Joining doesn’t create a request.</div>` : ""}
      ${covered || draft.lines.length > 1 ? `<ul class="lines">${draft.lines.map((l) => lineCard(l, { mode: "check" })).join("")}</ul>` : ""}
      ${covered && !notAdmitted && allReady() ? suggestionsHtml("check") : ""}
      ${covered ? addServiceControl() : ""}
      ${actionBar({ primary, note: covered && !notAdmitted && !allBlocked ? "Next: address and preferred dates. Nothing is sent yet." : "" })}
    </div>
    <aside class="side card" aria-label="Request summary"><h2 style="font-size:1rem;margin-bottom:12px">Your request</h2>${summaryHtml()}</aside></div></div>`;
  }

  function addServiceControl() {
    const others = SERVICES.filter((s) => !draft.lines.some((l) => l.serviceId === s.id));
    if (!others.length) return "";
    return `<div class="row"><label class="small" for="add-svc" style="font-weight:600">Add a service</label><select class="control" id="add-svc" style="width:auto"><option value="">Choose…</option>${others.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select><button type="button" class="btn btn-ghost btn-sm" data-action="add-service">Add</button></div>`;
  }

  function viewDetails() {
    const w = draft.window;
    const minDate = easternToday();
    const zipLine = `${draft.address.street ? "" : ""}${CITY[draft.zip] || ""}, FL ${draft.zip}`;
    const qGroups = draft.lines.filter((l) => bookable(l)).map((l) => {
      const svc = byId[l.serviceId];
      const qs = svc.questions.map((q) => questionField(l, q)).join("");
      const add = outcomeOf(l)?.o.kind === "fixed" && svc.addons.length ? `<fieldset class="stack" style="margin-top:12px"><legend class="label">Add-ons <span class="req">(optional)</span></legend><div class="chips">${svc.addons.map((a) => `<label class="chip"><input type="checkbox" data-line="${svc.id}" data-addon="${a.id}" ${l.addons.includes(a.id) ? "checked" : ""}><span>${esc(a.name)} +${esc(money(a.amount))}</span></label>`).join("")}</div></fieldset>` : "";
      if (!qs && !add) return "";
      return `<section class="card stack" aria-labelledby="qs-${svc.id}"><h2 id="qs-${svc.id}" style="font-size:1.0625rem">${esc(svc.name)}</h2>${qs}${add}</section>`;
    }).join("");
    return `<div class="wrap"><div class="flow"><form class="stack" data-form="details" novalidate>
      <div class="row"><button type="button" class="btn btn-ghost btn-sm step-back" data-action="to-check">← Back</button></div>
      ${stepHead(2, "Your home and timing")}
      <h1 data-focus-on-load tabindex="-1" id="step-h">Where and when</h1>
      <p class="muted small">Only what providers need to respond. Optional details can wait.</p>
      ${errorSummary()}
      <section class="card stack" aria-labelledby="addr-h"><h2 id="addr-h" style="font-size:1.0625rem">Service address</h2>
        ${field({ id: "street", label: "Street address", required: true, control: (d, inv) => `<input class="control" id="street" autocomplete="address-line1" maxlength="200" value="${esc(draft.address.street)}" data-bind="address.street" ${d} ${inv}>` })}
        ${field({ id: "unit", label: "Unit or apartment", required: false, control: (d) => `<input class="control" id="unit" autocomplete="address-line2" maxlength="40" value="${esc(draft.address.unit)}" data-bind="address.unit" ${d}>` })}
        <p class="small">${esc(zipLine)} <button type="button" class="btn btn-link" data-action="to-check" style="min-height:44px">Change ZIP</button></p>
      </section>
      <section class="card stack" aria-labelledby="when-h"><h2 id="when-h" style="font-size:1.0625rem">Preferred dates</h2>
        <p class="help" id="when-help">Eastern Time. This is a preference: the provider confirms the actual visit time, and you’ll see it on the request. A range of three or more days gives a provider more room to fit you in.</p>
        <div class="grid2">${field({ id: "win-start", label: "From", required: true, control: (d, inv) => `<input class="control" type="date" id="win-start" min="${minDate}" value="${esc(w.start)}" data-bind="window.start" ${d} ${inv}>` })}
        ${field({ id: "win-end", label: "To", required: true, control: (d, inv) => `<input class="control" type="date" id="win-end" min="${esc(w.start || minDate)}" value="${esc(w.end)}" data-bind="window.end" ${d} ${inv}>` })}</div>
        <fieldset><legend class="label">Time of day</legend><div class="chips" style="margin-top:6px">${["Morning", "Afternoon", "Anytime"].map((t) => `<label class="chip"><input type="radio" name="tod" value="${t}" data-bind="window.timeOfDay" ${w.timeOfDay === t ? "checked" : ""}><span>${t}</span></label>`).join("")}</div></fieldset>
      </section>
      ${qGroups}
      <section class="card stack" aria-labelledby="access-h"><h2 id="access-h" style="font-size:1.0625rem">Access</h2>
        <fieldset><legend class="label">How will the provider get in?</legend><div class="chips" style="margin-top:6px">${["Someone will be home", "Lockbox or code", "Gate access", "Coordinate with me"].map((t) => `<label class="chip"><input type="radio" name="access" value="${t}" data-bind="access" ${draft.access === t ? "checked" : ""}><span>${t}</span></label>`).join("")}</div></fieldset>
        <details ${draft.notes || draft.entry || ui.photos.length ? "open" : ""}><summary style="min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:600" class="small">Add notes, gate or parking info, or photos (optional)</summary>
          <div class="stack" style="margin-top:8px">
          ${field({ id: "notes", label: "Notes for the provider", required: false, control: (d) => `<textarea class="control" id="notes" maxlength="4000" data-bind="notes" ${d}>${esc(draft.notes)}</textarea>` })}
          ${field({ id: "entry", label: "Gate, parking or entry instructions", required: false, help: "Don’t enter alarm codes or passwords. Share time-sensitive access only after a provider is confirmed.", control: (d) => `<textarea class="control" id="entry" maxlength="1000" data-bind="entry" ${d}>${esc(draft.entry)}</textarea>` })}
          ${field({ id: "photos", label: "Photos", required: false, help: "Up to 6 images. Photos stay on this page until you submit; they aren’t kept if you reload.", control: (d) => `<input class="control" type="file" id="photos" accept="image/jpeg,image/png,image/webp" multiple ${d}>` })}
          ${ui.photos.length ? `<p class="small">${ui.photos.length} photo${ui.photos.length === 1 ? "" : "s"} attached: ${esc(ui.photos.join(", "))}</p>` : ""}
          </div></details>
      </section>
      <section class="card stack" aria-labelledby="contact-d-h"><h2 id="contact-d-h" style="font-size:1.0625rem">Contact</h2>
        ${field({ id: "phone", label: "Phone for visit updates", required: true, help: "For updates about this request.", control: (d, inv) => `<input class="control" id="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" value="${esc(draft.phone)}" data-bind="phone" ${d} ${inv}>` })}
      </section>
      ${actionBar({ primary: `<button type="submit" class="btn btn-commitment btn-lg btn-block">Continue to review</button>`, note: "Next: review each service. Nothing is sent yet." })}
    </form>
    <aside class="side card" aria-label="Request summary"><h2 style="font-size:1rem;margin-bottom:12px">Your request · ${esc(draft.zip)}</h2>${summaryHtml()}<p style="margin-top:12px"><button type="button" class="btn btn-outline btn-sm" data-action="to-check">Edit services</button></p></aside></div></div>`;
  }

  function questionField(line, q) {
    const id = `q-${line.serviceId}-${q.key}`;
    const v = line.answers[q.key];
    const err = ui.errors[id];
    if (q.type === "checks") {
      return `<fieldset ${err ? `aria-describedby="${id}-err"` : ""}><legend class="label" id="${id}" tabindex="-1">${esc(q.label)} ${q.required ? '<span class="req">(required)</span>' : ""}</legend><div class="chips" style="margin-top:6px">${q.options.map(([val, label]) => `<label class="chip"><input type="checkbox" data-line="${line.serviceId}" data-answer-multi="${q.key}" value="${val}" ${(v || []).includes(val) ? "checked" : ""}><span>${esc(label)}</span></label>`).join("")}</div>${err ? `<p class="err" id="${id}-err">${esc(err)}</p>` : ""}</fieldset>`;
    }
    if (q.type === "select") {
      return field({ id, label: q.label, required: q.required, control: (d, inv) => `<select class="control" id="${id}" data-line="${line.serviceId}" data-answer="${q.key}" ${d} ${inv}><option value="">Choose…</option>${q.options.map(([val, label]) => `<option value="${val}" ${v === val ? "selected" : ""}>${esc(label)}</option>`).join("")}</select>` });
    }
    return field({ id, label: q.label, required: q.required, control: (d, inv) => `<textarea class="control" id="${id}" data-line="${line.serviceId}" data-answer-text="${q.key}" maxlength="1000" ${d} ${inv}>${esc(v || "")}</textarea>` });
  }

  function viewReview() {
    const s = scenario();
    const sum = planSummary();
    const blocked = sum.attention.length > 0;
    const remaining = draft.lines.filter(bookable);
    let label = "Request service";
    if (draft.unknown) label = "Check and finish submitting";
    else if (!s.signedIn) label = "Sign in to request service";
    const primary = `<button type="button" class="btn btn-commitment btn-lg btn-block" data-action="submit" ${ui.busy ? 'aria-disabled="true"' : ""}>${ui.busy ? '<span class="spin" aria-hidden="true"></span>' : ""}${esc(ui.busy ? (draft.unknown ? "Checking…" : "Submitting…") : label)}</button>`;
    const commitItems = remaining.map((l) => {
      const st = lineState(l);
      return `<li><b>${esc(byId[l.serviceId].name)}</b> — ${esc(st.model === "Quote" ? "asks for a quote; you approve or decline it later." : l.cadence !== "one-time" ? `requests a plan (${freq(l.cadence).toLowerCase()}) at ${money(outcomeOf(l).o.total)} per visit; each visit is confirmed and paid separately.` : `requests a visit at the fixed price of ${money(outcomeOf(l).o.total)}.`)}</li>`;
    }).join("");
    return `<div class="wrap"><div class="flow"><div class="stack">
      <div class="row"><button type="button" class="btn btn-ghost btn-sm step-back" data-action="to-details">← Back</button></div>
      ${stepHead(3, "Review")}
      <h1 data-focus-on-load tabindex="-1" id="step-h">Review your request</h1>
      ${flash()}
      ${errorSummary()}
      ${draft.unknown ? `<div class="notice tone-warning" id="unknown-notice" tabindex="-1" role="alert"><strong>We couldn’t confirm whether your request was saved</strong>Select “Check and finish submitting”. It resends exactly what you submitted with the same reference. If it was already saved, you’ll see it; nothing is created twice.</div>` : ""}
      ${draft.conflict ? `<div class="notice tone-warning" role="alert"><strong>A request from this form was already saved with different details</strong>Check your requests first. If you still need this one too, submit it as a new request.<div class="row" style="margin-top:8px"><a class="btn btn-outline btn-sm" href="#/requests">View your requests</a><button type="button" class="btn btn-default btn-sm" data-action="submit-new">Submit as a new request</button></div></div>` : ""}
      <ul class="lines">${draft.lines.map((l) => lineCard(l, { mode: "review" })).join("")}</ul>
      ${blocked || draft.unknown ? "" : suggestionsHtml("review")}
      <section class="card" aria-labelledby="visit-h"><div class="spread"><h2 id="visit-h" style="font-size:1.0625rem">Visit preferences</h2><button type="button" class="btn btn-ghost btn-sm" data-action="to-details" aria-label="Edit address and dates">Edit</button></div>
        <dl class="facts" style="margin-top:6px"><div><dt>Address</dt><dd>${esc(draft.address.street)}${draft.address.unit ? `, ${esc(draft.address.unit)}` : ""}<br>${esc(CITY[draft.zip] || "")}, FL ${esc(draft.zip)}</dd></div>
        <div><dt>Preferred dates</dt><dd>${esc(fmtWindow(draft.window))}<br><span class="xs muted">A preference until a provider confirms a time.</span></dd></div>
        <div><dt>Access</dt><dd>${esc(draft.access)}</dd></div>
        ${ui.photos.length ? `<div><dt>Photos</dt><dd>${ui.photos.length} attached</dd></div>` : ""}</dl></section>
      <section class="card" aria-labelledby="contact-h"><h2 id="contact-h" style="font-size:1.0625rem">Contact</h2>
        <dl class="facts"><div><dt>Phone</dt><dd>${esc(draft.phone)} <button type="button" class="btn btn-link" data-action="to-details" data-focus="#phone" style="min-height:44px" aria-label="Edit phone number">Edit</button></dd></div></dl>
        ${s.signedIn ? `<p class="small">Signed in as <b>Test Homeowner</b> (homeowner@example.invalid).</p>`
          : `<p class="small">Sign in or create an account to submit. Everything you’ve entered stays on this page when you come back.</p>`}
      </section>
      ${remaining.length ? `<section class="card card-mint" aria-labelledby="commit-h"><h2 id="commit-h" style="font-size:1.0625rem">What “Request service” does</h2><ul class="small" style="margin:8px 0 0;padding-left:18px;display:grid;gap:6px">${commitItems}</ul><p class="small" style="margin-top:8px"><b>Nothing is charged when you submit.</b> Your whole plan is submitted together; every service must be available first.</p></section>` : ""}
      ${actionBar({ primary, note: blocked ? "Resolve the highlighted service to submit." : draft.unknown ? "Same request, same reference — safe to retry." : "" })}
    </div>
    <aside class="side card" aria-label="Request summary"><h2 style="font-size:1rem;margin-bottom:12px">Summary · ${esc(draft.zip)}</h2>${summaryHtml()}</aside></div></div>`;
  }
  const addServiceControlReview = () => "";

  // Edit one line without losing the rest of the draft
  function openLineEditor(serviceId) {
    const line = draft.lines.find((l) => l.serviceId === serviceId);
    const svc = byId[serviceId];
    const tmp = JSON.parse(JSON.stringify(line));
    const body = () => `
      <div class="stack">
        ${svc.cadences.length > 1 ? `<div class="field"><label for="ed-cad">How often</label><select class="control" id="ed-cad">${svc.cadences.map((c) => `<option value="${c}" ${c === tmp.cadence ? "selected" : ""}>${esc(freq(c))}</option>`).join("")}</select></div>` : ""}
        ${svc.priceQuestion ? `<div class="field"><label for="ed-pq">${esc(svc.priceQuestion.label)}</label><select class="control" id="ed-pq">${svc.priceQuestion.options.map(([v, l]) => `<option value="${v}" ${tmp.answers[svc.priceQuestion.key] === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div>` : ""}
        ${svc.questions.filter((q) => q.type === "select").map((q) => `<div class="field"><label for="ed-${q.key}">${esc(q.label)}</label><select class="control" id="ed-${q.key}" data-ed-q="${q.key}"><option value="">Choose…</option>${q.options.map(([v, l]) => `<option value="${v}" ${tmp.answers[q.key] === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div>`).join("")}
        ${svc.addons.length ? `<fieldset><legend class="label">Add-ons</legend><div class="chips" style="margin-top:6px">${svc.addons.map((a) => `<label class="chip"><input type="checkbox" data-ed-addon="${a.id}" ${tmp.addons.includes(a.id) ? "checked" : ""}><span>${esc(a.name)} +${esc(money(a.amount))}</span></label>`).join("")}</div></fieldset>` : ""}
        <p class="small muted">Saving rechecks only ${esc(svc.name)}. The rest of your request stays as it is.</p>
      </div>`;
    openSheet({
      title: `Edit ${svc.name}`, body: body(),
      actions: [
        { label: `Remove ${svc.name}`, kind: "destructive", run: () => { removeLine(serviceId); } },
        { label: "Cancel", kind: "outline", run: () => {} },
        { label: "Save and recheck", kind: "commitment", run: (root) => {
          const cad = root.querySelector("#ed-cad"); if (cad) { if (cad.value !== line.cadence) line.cadenceChosen = true; line.cadence = cad.value; }
          const pq = root.querySelector("#ed-pq"); if (pq) line.answers[svc.priceQuestion.key] = pq.value;
          root.querySelectorAll("[data-ed-q]").forEach((el) => { line.answers[el.dataset.edQ] = el.value; });
          line.addons = [...root.querySelectorAll("[data-ed-addon]:checked")].map((el) => el.dataset.edAddon);
          delete ui.refreshed[serviceId];
          saveDraft();
          ui.flash = { tone: "success", text: `${svc.name} updated and rechecked. The rest of your request is unchanged.` };
          runPreview([serviceId]).then(() => render({ focus: `#line-${serviceId}` }));
        } },
      ],
    });
  }

  function removeLine(serviceId) {
    const svc = byId[serviceId];
    const idx = draft.lines.findIndex((l) => l.serviceId === serviceId);
    draft.lines = draft.lines.filter((l) => l.serviceId !== serviceId);
    delete ui.outcomes[serviceId]; delete ui.refreshed[serviceId];
    saveDraft();
    ui.flash = { tone: "success", text: `${svc.name} removed. The rest of your request is unchanged.` };
    announce(`${svc.name} removed.`);
    const next = draft.lines[idx] || draft.lines[idx - 1];
    render({ focus: next ? `#line-${next.serviceId}` : "#step-h" });
  }

  // ------------------------------------------------------------------ validation and submit
  function validateDetails() {
    const e = {};
    if (!draft.address.street.trim()) e.street = "Enter the service street address.";
    const today = easternToday();
    if (!draft.window.start) e["win-start"] = "Choose the first day that works.";
    else if (draft.window.start < today) e["win-start"] = "The first day can’t be in the past (Eastern Time).";
    if (!draft.window.end) e["win-end"] = "Choose the last day that works.";
    else if (draft.window.end < draft.window.start) e["win-end"] = "The last day can’t be before the first day.";
    draft.lines.filter(bookable).forEach((l) => byId[l.serviceId].questions.forEach((q) => {
      const v = l.answers[q.key];
      if (q.required && (v == null || v === "" || (Array.isArray(v) && !v.length))) e[`q-${l.serviceId}-${q.key}`] = `${byId[l.serviceId].name}: answer “${q.label.replace(/\?$/, "")}”.`;
    }));
    if (!/^[\d\s().+-]{10,20}$/.test(draft.phone.trim())) e.phone = "Enter a phone number for visit updates, such as 239-555-0100.";
    return e;
  }

  function showErrors(errors) {
    ui.errors = errors;
    render({ focus: "#error-summary" });
    announce(`${Object.keys(errors).length} ${Object.keys(errors).length === 1 ? "thing needs" : "things need"} attention.`);
  }

  async function submit({ asNew = false } = {}) {
    if (ui.busy) return;
    const s = scenario();
    if (!s.signedIn && !draft.unknown) { saveDraft(); go("#/signin?return=book"); return; }
    if (asNew) { draft.submissionKey = uuid(); draft.inFlight = null; draft.conflict = false; draft.unknown = false; }
    // Retry of an unknown outcome resends the persisted payload with the same key, whatever the form shows.
    if (!draft.unknown) {
      const attention = draft.lines.filter((l) => isBlocked(l) || ui.refreshed[l.serviceId]);
      const e = {};
      attention.forEach((l) => {
        const st = lineState(l);
        e[`line-${l.serviceId}`] = ui.refreshed[l.serviceId] ? `${byId[l.serviceId].name}: accept the updated price, or edit it.`
          : outcomeOf(l)?.o?.kind === "unavailable" ? `${byId[l.serviceId].name} is not available yet in your area. Remove it to submit the rest.`
          : `${byId[l.serviceId].name}: ${st.label}. ${st.detail}`;
      });
      if (Object.keys(e).length) { showErrors(e); return; }
      const de = validateDetails(); // details are validated on step 2; this catches a draft restored without them
      if (Object.keys(de).length) { draft.step = "details"; saveDraft(); showErrors(de); return; }
      ui.errors = {};
      // Final recheck: price and availability may have changed since the preview.
      ui.busy = true; render();
      const fresh = await server.recheck(draft.zip, draft.lines.map(selection));
      ui.busy = false;
      let changed = false;
      fresh.forEach((o) => {
        const prev = ui.outcomes[o.serviceId]?.o;
        if (o.refreshed || (prev && prev.kind === "fixed" && o.kind === "fixed" && prev.total !== o.total)) { ui.refreshed[o.serviceId] = { from: prev.total, to: o.total }; changed = true; }
        ui.outcomes[o.serviceId] = { status: "ready", o: { ...o, zip: draft.zip } };
      });
      if (changed || draft.lines.some(isBlocked)) {
        ui.flash = { tone: "warning", text: "Something changed when we rechecked. Nothing was submitted. Review the highlighted service." };
        const first = draft.lines.find((l) => ui.refreshed[l.serviceId] || isBlocked(l));
        render({ focus: `#line-${first.serviceId}` });
        announce("Something changed when we rechecked. Nothing was submitted.");
        return;
      }
      draft.inFlight = {
        zip: draft.zip, address: `${draft.address.street}${draft.address.unit ? `, ${draft.address.unit}` : ""}, ${CITY[draft.zip]}, FL ${draft.zip}`, window: draft.window,
        lines: draft.lines.map((l) => ({ ...selection(l), total: outcomeOf(l).o.kind === "fixed" ? outcomeOf(l).o.total : null })),
      };
      draft.inFlight.fingerprint = JSON.stringify(draft.inFlight.lines.map((l) => [l.serviceId, l.cadence, l.total]));
      saveDraft();
    }
    ui.busy = true; render();
    try {
      const result = await server.submit(draft.submissionKey, draft.inFlight);
      ui.busy = false;
      const key = draft.submissionKey;
      sessionStorage.setItem(`mm-proto-done-${key}`, JSON.stringify({ ids: result.requestIds, reused: result.reused, retried: draft.unknown }));
      draft = emptyDraft(); saveDraft();
      ui.outcomes = {}; ui.coverage = null; ui.refreshed = {}; ui.flash = null; ui.photos = [];
      go(`#/book/done/${key}`);
    } catch (err) {
      ui.busy = false;
      if (err instanceof NetworkLost || err.name === "NetworkLost") {
        draft.unknown = true; saveDraft();
        render({ focus: "#unknown-notice" });
        announce("We couldn’t confirm whether your request was saved.");
      } else if (err.code === "key_conflict") {
        draft.conflict = true; draft.unknown = false; saveDraft(); render();
      } else {
        draft.inFlight = null; saveDraft();
        ui.flash = { tone: "danger", text: "Your request wasn’t submitted. Nothing was saved. Try again." }; render();
      }
    }
  }

  // ------------------------------------------------------------------ confirmation
  // Adds where the request belongs on the dashboard and the one line of context its card shows.
  function requestPresentation(r) {
    const p = presentBase(r);
    if (r.reported && r.status !== "cancelled") p.pill = ["warning", "Issue reported"];
    p.group = ["completed", "cancelled"].includes(r.status) ? "done" : ["scheduled", "plan_active"].includes(r.status) ? "upcoming" : p.tone === "act" || p.tone === "problem" ? "act" : "wait";
    const nextVisit = r.visits?.find((v) => v.state === "scheduled");
    p.context = r.status === "scheduled" ? fmtAppt(r.appointment) : nextVisit ? `Next visit ${fmtAppt({ start: nextVisit.at, end: nextVisit.end })}` : r.price ? (r.cadence === "one-time" ? money(r.price.total) : `${money(r.price.total)} ${unit(r.cadence)}`) : r.quote ? `Quote ${money(quoteTotal(r.quote))}` : "Quote required";
    p.deadline = r.status === "quote_ready" ? r.quote.expiresAt : r.status === "completion_pending" ? (r.completedAt || Date.now()) + 48 * H : null;
    p.deadlineLabel = r.status === "completion_pending" ? "Report window closes in" : "Expires in";
    return p;
  }
  function presentBase(r) {
    const svc = byId[r.serviceId];
    const prov = r.assignedProviderId ? PROVIDERS[r.assignedProviderId] : null;
    const pref = r.preferredProviderId ? PROVIDERS[r.preferredProviderId] : null;
    const isPlan = r.cadence !== "one-time";
    const checkoutEligible = r.model === "fixed" && !isPlan && ((r.status === "submitted" && r.single) || r.status === "provider_confirmed" || r.status === "quote_accepted") && r.payment === "due";
    switch (r.status) {
      case "submitted":
      case "offer_pending":
        if (checkoutEligible) return { pill: ["neutral", "Submitted"], headline: "Request received — checkout available", who: "You can pay now", tone: "act",
          body: `This single fixed-price request can be paid now (${money(r.price.total)}). You can also wait until a provider accepts. Paying doesn’t set a visit time, and cancelling before a time is set is refunded in full.`, primary: { label: `Continue to checkout · ${money(r.price.total)}`, href: `#/checkout/${r.id}` } };
        if (r.payment === "paid") return { pill: ["neutral", "Submitted"], headline: "Paid — waiting for a provider", who: pref ? `${pref.name} (your preferred provider) responds next` : "An eligible provider responds next", tone: "wait",
          body: "We’ve offered your request to an eligible provider. Once they accept, they confirm a visit time within your preferred dates.", primary: null };
        return { pill: ["neutral", r.status === "submitted" ? "Submitted" : "Matching"], headline: "Request received", who: pref ? `${pref.name} (your preferred provider) responds next` : "An eligible provider responds next", tone: "wait",
          body: r.model === "quote" ? "Once a provider accepts, they review your details and send an itemized quote. Nothing is priced or charged until you approve it." : isPlan ? "Once a provider accepts the plan, Mercurius sets the visit schedule with them. Each visit is confirmed and paid on its own." : "We’ve offered your request to an eligible provider. Each provider has up to four hours to answer an offer, and you’ll be notified as soon as they do.", primary: null };
      case "provider_unable":
        return { pill: ["warning", "Provider choice needed"], headline: `${pref?.name ?? "The provider"} can’t take this request`, who: "You decide next", tone: "problem",
          body: `${pref?.name ?? "The provider"} isn’t able to do this one. We only offer it to another eligible provider if you say so.`, primary: { label: "Offer it to another eligible provider", action: "consent-any" } };
      case "provider_confirmed":
        if (r.payment === "failed") return { pill: ["warning", "Provider confirmed"], headline: "Payment didn’t go through", who: "You act next", tone: "problem", body: `Nothing was charged. ${prov.name} is holding your request; try again or use another card.`, primary: { label: `Try payment again · ${money(r.price.total)}`, href: `#/checkout/${r.id}` } };
        if (r.payment === "due") return { pill: ["success", "Provider confirmed"], headline: "Ready for checkout", who: "You act next", tone: "act", body: `${prov.name} accepted. Pay ${money(r.price.total)} to hold the visit; the provider then confirms a time.`, primary: { label: `Continue to checkout · ${money(r.price.total)}`, href: `#/checkout/${r.id}` } };
        return { pill: ["success", "Provider confirmed"], headline: "Provider is confirming a visit time", who: `${prov.name} acts next`, tone: "wait", body: `Paid. ${prov.name} picks a time within your preferred dates; you’ll see it here once it’s confirmed.`, primary: null };
      case "quote_ready":
        return { pill: ["info", "Quote ready"], headline: r.quote.version > 1 ? "Review revised quote" : "Review quote", who: "You decide next", tone: "act",
          body: `${prov.name} sent ${r.quote.version > 1 ? `a revised quote (version ${r.quote.version}). Version ${r.quote.version - 1} no longer applies.` : "an itemized quote."} It expires ${stamp.format(new Date(r.quote.expiresAt))} ET (in about ${Math.max(1, hoursUntil(r.quote.expiresAt))} hours).`, primary: { label: r.quote.version > 1 ? "Review revised quote" : "Review quote", action: "scroll-quote" } };
      case "quote_expired":
        return { pill: ["neutral", "Expired"], headline: "Quote expired", who: "You decide next", tone: "problem", body: "This quote expired after 24 hours. Your request has not been cancelled.", primary: { label: "Ask for an updated quote", action: "requote" } };
      case "quote_declined":
        return { pill: ["neutral", "Quote required"], headline: "You declined the quote", who: "You decide next", tone: "problem", body: "Declining doesn’t cancel the request. Ask for a new quote, or cancel the request.", primary: { label: "Ask for a new quote", action: "requote" } };
      case "quote_accepted":
        if (r.payment === "due") return { pill: ["success", "Provider confirmed"], headline: "Quote approved — ready for checkout", who: "You act next", tone: "act", body: `You approved ${money(r.price.total)}. Pay to hold the visit; the provider then confirms a time.`, primary: { label: `Continue to checkout · ${money(r.price.total)}`, href: `#/checkout/${r.id}` } };
        return { pill: ["success", "Provider confirmed"], headline: "Provider is confirming a visit time", who: `${prov.name} acts next`, tone: "wait", body: "Paid. You’ll see the confirmed time here.", primary: null };
      case "scheduled":
        return { pill: ["success", "Scheduled"], headline: "Visit scheduled", who: `${prov.name} visits ${fmtAppt(r.appointment)}`, tone: "act", body: r.rescheduleAsked ? "You asked for a different time. Your current appointment stays until the provider agrees and Mercurius records the new time." : (() => { const s0 = r.appointment.start; const f = (t) => stamp.format(new Date(t)); const now = Date.now();
          return `The time below is confirmed. ${now < s0 - 48 * H ? `Changing the time is free until ${f(s0 - 48 * H)} ET, then $25.` : now < s0 - 24 * H ? `Changing the time now costs $25, until ${f(s0 - 24 * H)} ET.` : "It’s less than 24 hours away, so a new time isn’t guaranteed."} ${now < s0 - 72 * H ? `Cancelling is fully refunded until ${f(s0 - 72 * H)} ET.` : now < s0 - 24 * H ? `Cancelling now refunds 50%, until ${f(s0 - 24 * H)} ET.` : ""}`; })(), primary: { label: `Message ${prov.name}`, action: "scroll-messages" } };
      case "completion_pending":
        return { pill: ["info", "Completion pending"], headline: "Did the visit go as expected?", who: "You confirm next", tone: "act", body: `${prov.name} marked the visit complete. Confirming tells Mercurius the work is done so ${prov.name} can be paid. If something isn’t right, report it by ${stamp.format(new Date((r.completedAt || Date.now()) + 48 * H))} ET (48 hours after completion) and the payment is held while Mercurius reviews it. If we don’t hear from you within 72 hours, Mercurius reviews the visit.`, primary: { label: "Confirm visit completed", action: "confirm-complete" } };
      case "completed":
        return { pill: ["success", "Completed"], headline: "Visit completed", who: r.reviewed ? "Nothing needed from you" : "You can leave a review", tone: "act", body: `Completed ${fmtDate(r.appointment.start)}. Your receipt is below.`, primary: r.reviewed ? { label: "Book this again", href: `#/book?service=${r.serviceId}&zip=${r.zip}&provider=${r.assignedProviderId}` } : { label: "Leave a review", action: "review" } };
      case "cancelled":
        return { pill: ["neutral", "Cancelled"], headline: "Cancelled", who: "Nothing needed from you", tone: "wait", body: r.cancelNote || "This request was cancelled.", primary: { label: "Start a new request", href: `#/book?service=${r.serviceId}&zip=${r.zip}` } };
      case "plan_active": {
        const next = r.visits.find((v) => v.state === "scheduled");
        return { pill: ["success", "Scheduled"], headline: `${freq(r.cadence)} plan active`, who: next ? `Next visit ${fmtAppt({ start: next.at, end: next.end })}` : "Mercurius is setting the next visit", tone: "act", body: `${money(r.price.total)} per visit. Each visit is confirmed and paid on its own.`, primary: { label: "Manage next visit", action: "scroll-visits" } };
      }
      default: return { pill: ["neutral", r.status], headline: r.status, who: "", tone: "wait", body: "", primary: null };
    }
  }

  function viewDone(key) {
    const done = JSON.parse(sessionStorage.getItem(`mm-proto-done-${key}`) || "null");
    if (!done) return `<div class="wrap"><h1 data-focus-on-load tabindex="-1">This confirmation isn’t available</h1><p class="muted">It was opened in another tab or the session ended. <a href="#/requests">Find your requests</a>.</p></div>`;
    const rows = done.ids.map((id) => server.get(id)).filter(Boolean);
    const count = server.countForKey(key);
    return `<div class="wrap stack-lg" style="max-width:760px">
      <div class="page-head"><p class="eyebrow">${rows.length === 1 ? "Request received" : `${rows.length} requests received`}</p><h1 data-focus-on-load tabindex="-1">${rows.length === 1 ? "We have your request" : `We have your ${rows.length} requests`}</h1>
      <p>Each service is its own request with its own reference, so you can find it again from a message or My requests.</p></div>
      ${done.reused || done.retried ? `<div class="notice tone-success" role="status"><strong>${done.reused ? "Found it — your request was already saved" : "Submitted on retry"}</strong>${done.reused ? "Your first attempt went through; the retry found it instead of creating another. " : ""}Requests with this submission reference: ${count}.</div>` : ""}
      <ul class="lines">${rows.map((r) => {
        const p = requestPresentation(r);
        const svc = byId[r.serviceId];
        const showCheckout = r.payment === "due" && r.status === "submitted";
        return `<li class="line"><div class="line-top"><div><p class="line-name">${esc(svc.name)}</p><p class="line-meta">${esc(r.id)} · ${esc(freq(r.cadence))}</p></div><p class="line-price tabular">${r.price ? esc(money(r.price.total)) : "Quote"}<small>${r.price ? esc(unit(r.cadence)) : "no price yet"}</small></p></div>
          <div class="line-body"><p>${pill(...p.pill)}</p><p><b>Next:</b> ${esc(p.who)}.</p><p class="small">${esc(p.body)}</p>
          <p class="xs muted" style="margin-top:10px;font-weight:600">What happens next</p><ol class="steps">${laterSteps(r).map((t, i) => `<li${i === 0 ? ' class="now"' : ""}>${esc(t)}</li>`).join("")}</ol>
          <p class="small muted">Preferred dates: ${esc(fmtWindow(r.preferredWindow))} — not an appointment yet.${r.preferredProviderId ? ` Preferred provider: ${esc(PROVIDERS[r.preferredProviderId].name)} — not assigned until they accept.` : ""}</p></div>
          <div class="line-actions">${showCheckout ? `<a class="btn btn-commitment btn-sm" href="#/checkout/${r.id}">Continue to checkout · ${esc(money(r.price.total))}</a>` : ""}<a class="btn ${showCheckout ? "btn-outline" : "btn-default"} btn-sm" href="#/requests/${r.id}">Open request ${esc(r.id)}</a></div>
          ${!showCheckout && !r.single && r.model === "fixed" && r.cadence === "one-time" ? `<p class="xs muted" style="margin-top:8px">Online payment opens once a provider confirms, because this plan has more than one service.</p>` : ""}</li>`;
      }).join("")}</ul>
      ${(() => { const zip = rows[0]?.zip; const ids = pairedServices(rows.map((r) => r.serviceId), zip, 2); return ids.length ? `<section class="suggest" aria-labelledby="ww-h"><h2 id="ww-h">While you wait</h2><ul>${ids.map((id) => `<li><p class="sg-title">${esc(byId[id].name)} is available at ${esc(zip)}</p><p class="small">${esc(byId[id].blurb)}. ${esc(priceHint(id, zip).replace(/^./, (c) => c.toUpperCase()))}.</p><div class="row"><a class="btn btn-outline btn-sm" href="#/book?service=${id}&zip=${zip}">Check ${esc(byId[id].name)}</a></div></li>`).join("")}</ul></section>` : ""; })()}
      <section class="card"><h2 style="font-size:1rem">If something comes up</h2><p class="small" style="margin-top:6px">Every request page has its status, who acts next, messages once a provider accepts, and help. Support replies within one business day, Monday–Friday, 9 a.m.–5 p.m. Eastern Time.</p></section>
      <div class="row"><a class="btn btn-outline" href="#/requests">All my requests</a><a class="btn btn-ghost" href="#/services">Start another request</a></div></div>`;
  }

  // ------------------------------------------------------------------ dashboard
  function viewRequests() {
    const rows = server.list();
    const groups = { act: [], upcoming: [], wait: [], done: [] };
    rows.forEach((r) => { const p = requestPresentation(r); groups[p.group].push([r, p]); });
    // Problems first, then whatever expires soonest.
    groups.act.sort(([, a], [, b]) => (a.tone === "problem" ? 0 : 1) - (b.tone === "problem" ? 0 : 1) || (a.deadline ?? Infinity) - (b.deadline ?? Infinity));
    groups.upcoming.sort(([a], [b]) => (a.appointment?.start ?? a.visits?.find((v) => v.state === "scheduled")?.at ?? Infinity) - (b.appointment?.start ?? b.visits?.find((v) => v.state === "scheduled")?.at ?? Infinity));
    const item = ([r, p]) => {
      const action = p.group === "act" ? p.primary.label : p.group === "upcoming" ? "View or change" : p.group === "done" && p.primary ? p.primary.label : "Open request";
      const lead = p.group === "upcoming" ? p.context : p.group === "wait" ? `${p.headline} · ${p.who}` : p.headline;
      return `<li class="req-item"><a href="#/requests/${r.id}"><span class="req-head"><b class="req-name">${esc(byId[r.serviceId].name)}</b>${pill(...p.pill)}</span>
        <span class="req-lead">${esc(lead)}${p.deadline ? ` <span class="req-deadline">${esc(p.deadlineLabel)} ${Math.max(1, hoursUntil(p.deadline))} h</span>` : ""}</span>
        <span class="xs muted">${esc(r.id)} · ${esc(freq(r.cadence))}${p.group === "upcoming" ? "" : ` · ${esc(p.context)}`}</span>
        <span class="next-line">${esc(action)} →</span></a></li>`;
    };
    const section = (title, list, empty) => `<section aria-labelledby="g-${title.replace(/\W+/g, "-")}" class="stack"><h2 id="g-${title.replace(/\W+/g, "-")}" style="font-size:1.0625rem">${esc(title)} <span class="muted small">(${list.length})</span></h2>${list.length ? `<ul class="req-list">${list.map(item).join("")}</ul>` : `<p class="small muted">${esc(empty)}</p>`}</section>`;
    return `<div class="wrap stack-lg" style="max-width:760px"><div class="page-head"><p class="eyebrow">My requests</p><h1 data-focus-on-load tabindex="-1">Your requests and visits</h1><p>${groups.act.length ? `${groups.act.length} ${groups.act.length === 1 ? "request needs" : "requests need"} your answer.` : "Nothing needs your answer right now."} ${groups.upcoming.length ? `Next visit: ${esc(requestPresentation(groups.upcoming[0][0]).context.replace(/^Next visit /, ""))}.` : ""}</p></div>
      ${section("Needs your answer", groups.act, "Nothing needs your answer right now.")}
      ${section("Upcoming visits", groups.upcoming, "No visits scheduled yet.")}
      ${section("Waiting on someone else", groups.wait, "Nothing in progress.")}
      ${section("Done", groups.done, "No completed requests yet.")}
      ${rows.length ? "" : `<div class="card"><h2>No requests yet</h2><p class="muted">Check what’s available at your ZIP to get started.</p><p style="margin-top:12px"><a class="btn btn-default" href="#/services">Browse services</a></p></div>`}</div>`;
  }

  // ------------------------------------------------------------------ booking detail
  let apptHoursOverride = null;
  function viewDetail(id) {
    const r = server.get(id);
    if (!r) return `<div class="wrap"><h1 data-focus-on-load tabindex="-1">We can’t find request ${esc(id)}</h1><p class="muted">It may belong to another account. <a href="#/requests">See your requests</a> or get help.</p></div>`;
    const svc = byId[r.serviceId];
    const p = requestPresentation(r);
    const prov = r.assignedProviderId ? PROVIDERS[r.assignedProviderId] : null;
    const pref = r.preferredProviderId ? PROVIDERS[r.preferredProviderId] : null;
    const isPlan = r.cadence !== "one-time";
    const paymentText = { not_due: "Nothing due yet", due: `Due: ${r.price ? money(r.price.total) : ""}`, failed: "Last payment didn’t go through — nothing charged", paid: `Paid ${r.price ? money(r.price.total) : ""}`, per_visit: "Paid per visit", refund_review: "Refund under review by Mercurius" }[r.payment] ?? r.payment;
    const primaryBtn = p.primary ? (p.primary.href ? `<a class="btn btn-commitment btn-block" href="${p.primary.href}">${esc(p.primary.label)}</a>` : `<button type="button" class="btn btn-commitment btn-block" data-action="${p.primary.action}" data-id="${r.id}">${esc(p.primary.label)}</button>`) : "";
    const canMessage = !!prov;
    return `<div class="wrap"><div class="row" style="margin-bottom:8px"><a class="btn btn-ghost btn-sm step-back" href="#/requests">← My requests</a></div>
      <div class="page-head"><p class="eyebrow">${esc(r.id)} · ${esc(isPlan ? `${freq(r.cadence)} plan` : "One-time")}</p><h1 data-focus-on-load tabindex="-1">${esc(svc.name)}</h1><p style="margin-top:8px">${pill(...p.pill)}</p></div>
      ${ui.flash ? `<div style="margin-bottom:12px">${flash()}</div>` : ""}
      ${route().q.get("help") ? `<div class="notice tone-info" style="margin-bottom:12px" role="status"><strong>Help with ${esc(r.id)}</strong>Support has this request’s details and history, so you won’t need to repeat them. Replies within one business day, Monday–Friday, 9 a.m.–5 p.m. Eastern Time. (Prototype: no message is sent.)</div>` : ""}
      <div class="detail"><div class="stack-lg">
        <section class="next tone-${p.tone === "act" ? "act" : p.tone}" aria-labelledby="next-h"><p class="eyebrow">${esc(p.who)}</p><h2 id="next-h" style="margin-top:4px">${esc(p.headline)}</h2><p class="small" style="margin-top:6px">${esc(p.body)}</p>${primaryBtn ? `<div style="margin-top:12px">${primaryBtn}</div>` : ""}
          ${r.status === "provider_unable" ? `<div class="row" style="margin-top:8px"><button type="button" class="btn btn-ghost btn-sm" data-action="cancel-request" data-id="${r.id}">Cancel this request</button></div>` : ""}
          ${r.status === "completion_pending" ? `<div class="row" style="margin-top:8px"><button type="button" class="btn btn-ghost btn-sm" data-action="report" data-id="${r.id}">Report a problem</button></div>` : ""}
          ${r.payment === "failed" ? `<div class="row" style="margin-top:8px"><a class="btn btn-ghost btn-sm" href="#/requests/${r.id}?help=payment">Get help with payment</a></div>` : ""}
          ${["quote_expired", "quote_declined"].includes(r.status) ? `<div class="row" style="margin-top:8px"><button type="button" class="btn btn-ghost btn-sm" data-action="cancel-request" data-id="${r.id}">Cancel this request</button></div>` : ""}
        </section>
        ${r.quote && ["quote_ready", "quote_expired"].includes(r.status) ? quoteSection(r) : ""}
        ${isPlan && r.visits ? planSection(r) : ""}
        <section class="card" aria-labelledby="facts-h"><h2 id="facts-h" style="font-size:1.0625rem">Details</h2><dl class="facts" style="margin-top:6px">
          <div><dt>${isPlan && r.visits ? "Next visit" : "Visit"}</dt><dd>${isPlan && r.visits ? (() => { const n = r.visits.find((v) => v.state === "scheduled"); return n ? `<b>${esc(fmtAppt({ start: n.at, end: n.end }))}</b> <span class="qualifier confirmed">Confirmed</span>` : "Mercurius is setting the next visit"; })() : r.appointment && r.status !== "cancelled" ? `<b>${esc(fmtAppt(r.appointment))}</b> <span class="qualifier confirmed">Confirmed</span>` : `${esc(fmtWindow(r.preferredWindow))} <span class="qualifier">Preferred</span><br><span class="xs muted">Not an appointment until the provider confirms a time.</span>`}</dd></div>
          <div><dt>Provider</dt><dd>${prov ? `<b>${esc(prov.name)}</b> <span class="qualifier confirmed">Assigned</span>` : pref ? `${esc(pref.name)} <span class="qualifier">Preferred</span><br><span class="xs muted">Not assigned until they accept.</span>` : "Not assigned yet"}</dd></div>
          <div><dt>Price</dt><dd>${r.price ? `${esc(money(r.price.total))} ${esc(unit(r.cadence))} · fixed price` : r.quote ? `Quote: ${esc(money(quoteTotal(r.quote)))} (${r.status === "quote_expired" ? "expired" : "awaiting your answer"})` : "Quote required — no price yet"}</dd></div>
          <div><dt>Payment</dt><dd>${esc(paymentText)}</dd></div>
          <div><dt>Address</dt><dd>${esc(r.address)}</dd></div>
          ${summarizeAnswers(r) ? `<div><dt>Your answers</dt><dd>${esc(summarizeAnswers(r))}</dd></div>` : ""}
        </dl></section>
        ${r.status === "completed" ? receiptSection(r) : ""}
        ${extrasSection(r)}
        ${manageSection(r)}
        <section class="card" id="messages" tabindex="-1" aria-labelledby="msg-h"><h2 id="msg-h" style="font-size:1.0625rem">Messages</h2>
          ${canMessage ? `${(r.messages || []).length ? `<ul class="stack" style="list-style:none;padding:0;margin:10px 0 0">${r.messages.map((m) => `<li class="small"><b>${esc(m.from)}</b> <span class="xs muted">${esc(stamp.format(new Date(m.at)))} ET</span><br>${esc(m.text)}</li>`).join("")}</ul>` : `<p class="small muted" style="margin-top:6px">No messages yet.</p>`}
            <form data-form="message" data-id="${r.id}" class="stack" style="margin-top:12px">${field({ id: "msg", label: `Message ${prov.name}`, control: (d) => `<textarea class="control" id="msg" maxlength="2000" ${d}></textarea>` })}<button class="btn btn-outline btn-sm" type="submit">Send message</button></form>`
          : `<p class="small" style="margin-top:6px">Messages open once a provider accepts this request.</p>`}
          <p class="small" style="margin-top:12px"><a href="#/requests/${r.id}?help=1">Get help with this request</a> · Support replies within one business day.</p>
        </section>
      </div>
      <aside class="stack-lg"><section class="card" aria-labelledby="tl-h"><h2 id="tl-h" style="font-size:1.0625rem">Timeline</h2><ol class="timeline" style="margin-top:12px">${timeline(r)}</ol></section>
        ${protoAdvance(r)}</aside></div></div>`;
  }

  const quoteTotal = (q) => q.items.reduce((t, i) => t + i[2], 0) + (q.taxAmount || 0);
  function quoteSection(r) {
    const q = r.quote;
    const prev = q.previous;
    const expired = r.status === "quote_expired";
    const prevNames = new Set((prev?.items || []).map((i) => i[0]));
    return `<section class="card" id="quote" tabindex="-1" aria-labelledby="quote-h"><div class="spread"><h2 id="quote-h" style="font-size:1.0625rem">Quote${q.version > 1 ? ` · version ${q.version}` : ""}</h2>${pill(expired ? "neutral" : "info", expired ? "Expired" : `Expires in ${Math.max(1, hoursUntil(q.expiresAt))} h`)}</div>
      ${q.revisedReason ? `<div class="notice tone-warning" style="margin-top:10px"><strong>What changed from version ${prev.version}</strong>${esc(q.revisedReason)} Total ${esc(money(quoteTotal(prev)))} → ${esc(money(quoteTotal(q)))}.</div>` : ""}
      <table class="items" style="margin-top:10px"><caption class="sr-only">Quote line items</caption><thead><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead><tbody>
        ${q.items.map((i) => `<tr class="${prev && !prevNames.has(i[0]) ? "diff-new" : ""}"><td>${esc(i[0])}<br><span class="xs muted">${esc(i[1])}${prev && !prevNames.has(i[0]) ? " · new in this version" : ""}</span></td><td class="tabular">${esc(money(i[2]))}</td></tr>`).join("")}
        <tr><td>Tax ${q.tax === "confirmed" ? "" : "(pending)"}</td><td class="tabular">${esc(money(q.taxAmount || 0))}</td></tr></tbody>
        <tfoot><tr><td>Total</td><td class="tabular">${esc(money(quoteTotal(q)))}</td></tr></tfoot></table>
      <p class="small muted" style="margin-top:8px">Deposit: ${esc(money(q.deposit || 0))}. Payment is due after you approve, before the visit is scheduled. Sent ${esc(stamp.format(new Date(q.sentAt)))} ET.</p>
      ${expired ? "" : `<div class="row" style="margin-top:12px"><button type="button" class="btn btn-commitment" data-action="approve-quote" data-id="${r.id}">Approve quote · ${esc(money(quoteTotal(q)))}</button><button type="button" class="btn btn-outline" data-action="decline-quote" data-id="${r.id}">Decline</button><a class="btn btn-ghost" href="#messages">Ask a question</a></div><p class="xs muted" style="margin-top:6px">Declining doesn’t cancel the request.</p>`}
    </section>`;
  }

  // PROPOSAL: suggestions after booking. Adding to a confirmed visit needs the provider's agreement.
  function extrasSection(r) {
    const svc = byId[r.serviceId];
    if (r.status === "scheduled" && r.model === "fixed") {
      const open = svc.addons.filter((a) => !(r.addons || []).includes(a.id) && !(r.addonAsks || []).includes(a.id));
      const asked = (r.addonAsks || []).map((id) => svc.addons.find((a) => a.id === id)?.name).filter(Boolean);
      if (!open.length && !asked.length) return "";
      return `<section class="suggest" aria-labelledby="ex-h"><h2 id="ex-h">Add to this visit</h2><ul><li>${asked.length ? `<p class="small"><b>Asked:</b> ${esc(asked.join(", "))}. ${esc(PROVIDERS[r.assignedProviderId].name)} confirms whether it fits; nothing is charged until they do.</p>` : ""}
        ${open.length ? `<p class="small">While ${esc(PROVIDERS[r.assignedProviderId].name)} is already there. They confirm it fits before anything is added or charged.</p><div class="row">${open.map((a) => `<button type="button" class="btn btn-outline btn-sm" data-action="ask-addon" data-id="${r.id}" data-addon="${a.id}">Ask to add ${esc(a.name.toLowerCase())} · ${esc(money(a.amount))}</button>`).join("")}</div>` : ""}</li></ul></section>`;
    }
    if (r.status === "completed") {
      const items = [];
      const rec = svc.cadences.find((c) => c === svc.defaultCadence && c !== "one-time") || svc.cadences.find((c) => c !== "one-time");
      const hint = rec && r.cadence === "one-time" && svc.model === "fixed" ? priceHint(r.serviceId, r.zip, { cadence: rec, answers: r.answers || {} }) : null;
      if (hint) items.push(`<li><p class="sg-title">Keep it up with ${esc(PROVIDERS[r.assignedProviderId].name)}</p><p class="small">${esc(freq(rec))}: ${esc(hint)}. Each visit is confirmed and paid on its own, and you can ask to stop future visits.</p><div class="row"><a class="btn btn-outline btn-sm" href="#/book?service=${r.serviceId}&zip=${r.zip}&cadence=${rec}&provider=${r.assignedProviderId}">Set up ${esc(freq(rec).toLowerCase())} visits</a></div></li>`);
      pairedServices([r.serviceId], r.zip, 1).forEach((id) => items.push(`<li><p class="sg-title">${esc(byId[id].name)} is available at ${esc(r.zip)}</p><p class="small">${esc(byId[id].blurb)}. ${esc(priceHint(id, r.zip).replace(/^./, (c) => c.toUpperCase()))}.</p><div class="row"><a class="btn btn-outline btn-sm" href="#/book?service=${id}&zip=${r.zip}">Check ${esc(byId[id].name)}</a></div></li>`));
      return items.length ? `<section class="suggest" aria-labelledby="ex-h"><h2 id="ex-h">What’s next for your home</h2><ul>${items.join("")}</ul></section>` : "";
    }
    return "";
  }

  function receiptSection(r) {
    const svc = byId[r.serviceId];
    const addons = (r.addons || []).map((a) => svc.addons.find((x) => x.id === a)).filter(Boolean);
    const base = r.price.total - addons.reduce((t, a) => t + a.amount, 0);
    return `<section class="card" aria-labelledby="rc-h"><h2 id="rc-h" style="font-size:1.0625rem">Receipt</h2>
      <table class="items" style="margin-top:10px"><caption class="sr-only">Receipt for ${esc(r.id)}</caption><tbody><tr><td>${esc(svc.name)} · ${esc(freq(r.cadence))}</td><td class="tabular">${esc(money(base))}</td></tr>${addons.map((a) => `<tr><td>${esc(a.name)}</td><td class="tabular">${esc(money(a.amount))}</td></tr>`).join("")}<tr><td>Tax</td><td class="tabular">${esc(money(0))}</td></tr></tbody>
      <tfoot><tr><td>Paid to Mercurius</td><td class="tabular">${esc(money(r.price.total))}</td></tr></tfoot></table>
      <p class="xs muted" style="margin-top:6px">Card ending 4242 (synthetic). Mercurius collects payment and pays the provider.</p>
      <div class="row" style="margin-top:12px">${r.reviewed ? `<span class="small">Thanks — your review was sent.</span>` : `<button type="button" class="btn btn-outline btn-sm" data-action="review" data-id="${r.id}">Leave a review</button>`}<button type="button" class="btn btn-ghost btn-sm" data-action="report" data-id="${r.id}">Report a problem</button><a class="btn btn-ghost btn-sm" href="#/book?service=${r.serviceId}&zip=${r.zip}&provider=${r.assignedProviderId}">Book this again</a></div></section>`;
  }

  function planSection(r) {
    const rows = r.visits.map((v) => {
      const label = { completed: ["success", "Completed"], scheduled: ["success", "Scheduled"], proposed: ["neutral", "Not confirmed yet"], skipped: ["neutral", "Skip requested"] }[v.state];
      return `<li class="spread" style="padding:10px 0;border-bottom:1px solid var(--border)"><span><b>${esc(dateFmt.format(new Date(v.at)))}</b>${v.end ? ` <span class="small">${esc(timeFmt.format(new Date(v.at)))}–${esc(timeFmt.format(new Date(v.end)))} ET</span>` : ""}<br><span class="xs muted">${esc(money(v.amount))} · ${esc(v.payment === "paid" ? "paid" : "not due yet")}</span></span><span>${pill(...label)}${v.state === "scheduled" ? `<br><button type="button" class="btn btn-outline btn-sm" style="margin-top:6px" data-action="visit-change" data-id="${r.id}" data-visit="${v.id}">Change this visit</button>` : ""}</span></li>`;
    }).join("");
    return `<section class="card" id="visits" tabindex="-1" aria-labelledby="plan-h"><h2 id="plan-h" style="font-size:1.0625rem">Plan and visits</h2>
      <dl class="facts" style="margin-top:6px"><div><dt>Cadence</dt><dd><b>${esc(freq(r.cadence))}</b></dd></div><div><dt>Per visit</dt><dd><b>${esc(money(r.price.total))}</b> · each visit is confirmed and paid on its own</dd></div></dl>
      <ul style="list-style:none;padding:0;margin:8px 0 0">${rows}</ul>
      <div class="notice tone-neutral" style="margin-top:12px"><strong>Changing one visit vs. the plan</strong>One visit follows the normal rescheduling and cancellation rules on its own. Changing the cadence, price or provider for future visits needs Mercurius operations and the provider’s new approval; current visits stay as they are until then.</div>
      <div class="row" style="margin-top:12px"><button type="button" class="btn btn-outline btn-sm" data-action="plan-change" data-id="${r.id}">Change future visits</button><button type="button" class="btn btn-ghost btn-sm" data-action="plan-stop" data-id="${r.id}">Ask to stop future visits</button></div></section>`;
  }

  function manageSection(r) {
    if (r.status === "scheduled") {
      return `<section class="card" aria-labelledby="mg-h"><h2 id="mg-h" style="font-size:1.0625rem">Change or cancel</h2><p class="small muted" style="margin-top:4px">You’ll see the exact fee or refund before you confirm.</p>
        <div class="row" style="margin-top:12px"><button type="button" class="btn btn-outline" data-action="reschedule" data-id="${r.id}">Ask for a different time</button><button type="button" class="btn btn-ghost" data-action="cancel-visit" data-id="${r.id}">Cancel visit</button></div></section>`;
    }
    if (["submitted", "offer_pending", "provider_confirmed", "quote_ready"].includes(r.status) && r.cadence === "one-time") {
      return `<section class="card" aria-labelledby="mg-h"><h2 id="mg-h" style="font-size:1.0625rem">Change or cancel</h2><p class="small" style="margin-top:4px">No visit time is set yet, so cancelling is free${r.payment === "paid" ? " and what you paid is refunded in full after Mercurius reviews it" : ""}.</p><div class="row" style="margin-top:12px"><button type="button" class="btn btn-ghost" data-action="cancel-request" data-id="${r.id}">Cancel this request</button></div></section>`;
    }
    return "";
  }

  function laterSteps(r) {
    return {
      submitted: ["Provider responds", r.model === "quote" ? "Quote sent to you" : "Payment", "Visit time confirmed", "Visit"],
      offer_pending: ["Provider responds", "Payment", "Visit time confirmed", "Visit"],
      provider_unable: ["You choose", "Provider responds", "Payment", "Visit"],
      provider_confirmed: r.payment === "paid" ? ["Visit time confirmed", "Visit"] : ["Payment", "Visit time confirmed", "Visit"],
      quote_ready: ["You approve or decline", "Payment", "Visit time confirmed", "Visit"],
      quote_expired: ["Updated quote", "Payment", "Visit"],
      quote_declined: ["New quote or cancel"],
      quote_accepted: r.payment === "paid" ? ["Visit time confirmed", "Visit"] : ["Payment", "Visit time confirmed", "Visit"],
      scheduled: ["Visit", "You confirm completion"],
      completion_pending: ["You confirm completion"],
      completed: [], cancelled: [], plan_active: ["Next visit"],
    }[r.status] || [];
  }
  function timeline(r) {
    const done = r.timeline.map((t) => `<li class="done"><time>${esc(stamp.format(new Date(t.at)))} ET</time>${esc(t.text)}</li>`);
    const later = laterSteps(r);
    return [...done, ...later.map((t, i) => `<li class="${i === 0 ? "now" : "later"}">${i === 0 ? "<span class=\"sr-only\">Current step: </span>" : ""}${esc(t)}</li>`)].join("");
  }

  function protoAdvance(r) {
    const moves = {
      submitted: [["Provider accepts", "accept"], ["Provider can’t take it", "unable"]],
      offer_pending: [["Provider accepts", "accept"], ["Provider can’t take it", "unable"]],
      provider_confirmed: r.payment === "paid" ? [["Provider confirms a time", "schedule"]] : [],
      quote_accepted: r.payment === "paid" ? [["Provider confirms a time", "schedule"]] : [],
      quote_ready: [["Let the quote expire", "expire"]],
      quote_expired: [["Provider sends an updated quote", "resend"]],
      scheduled: [["Provider marks it complete", "complete"]],
    }[r.status] || [];
    const hours = r.status === "scheduled" ? `<div class="field" style="margin-top:8px"><label for="hrs">Appointment is … away (to preview policy)</label><select class="control" id="hrs" data-action-change="hours">${[["", `As set (${hoursUntil(r.appointment.start)} h)`], ["80", "80 hours"], ["36", "36 hours"], ["12", "12 hours"]].map(([v, l]) => `<option value="${v}" ${String(apptHoursOverride ?? "") === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>` : "";
    if (!moves.length && !hours) return "";
    return `<section class="proto-control" aria-label="Prototype controls"><p>Prototype: simulate what happens next</p><div class="row">${moves.map(([l, m]) => `<button type="button" class="btn btn-outline btn-sm" data-action="advance" data-move="${m}" data-id="${r.id}">${esc(l)}</button>`).join("")}</div>${hours}</section>`;
  }

  async function advance(id, move) {
    const now = Date.now();
    await server.update(id, (r) => {
      const tl = (text) => r.timeline.push({ at: Date.now(), text });
      if (move === "accept") {
        r.assignedProviderId = r.preferredProviderId || window.MM.providersFor(r.serviceId, r.zip)[0]?.id;
        const name = PROVIDERS[r.assignedProviderId].name;
        if (r.cadence !== "one-time") { r.status = "plan_active"; r.payment = "per_visit"; r.visits = [{ id: "V-1", at: now + 70 * H, end: now + 72 * H, state: "scheduled", payment: "not_due", amount: r.price.total }, { id: "V-2", at: now + 70 * H + 14 * 24 * H, state: "proposed", payment: "not_due", amount: r.price.total }]; tl(`${name} accepted the plan`); tl("Mercurius confirmed the first visit"); }
        else if (r.model === "quote") { r.status = "quote_ready"; r.quote = { version: 1, expiresAt: now + 24 * H, sentAt: now, tax: "confirmed", items: [["Labor for the work you described", "labor", 240], ["Materials", "materials", 30]], taxAmount: 0, deposit: 0 }; tl(`${name} accepted`); tl("Quote sent"); }
        else { r.status = "provider_confirmed"; if (r.payment !== "paid") r.payment = "due"; tl(`${name} accepted`); }
      }
      if (move === "unable") { r.status = "provider_unable"; r.preferredProviderId = r.preferredProviderId || window.MM.providersFor(r.serviceId, r.zip)[0]?.id; tl(`${PROVIDERS[r.preferredProviderId].name} couldn’t take this request`); }
      if (move === "schedule") { const d = new Date(now + 3 * 24 * H); d.setUTCHours(14, 0, 0, 0); r.status = "scheduled"; r.appointment = { start: d.getTime(), end: d.getTime() + 2 * H }; tl("Visit time confirmed"); }
      if (move === "expire") { r.status = "quote_expired"; r.quote.expiresAt = now - 1; tl("Quote expired after 24 hours"); }
      if (move === "resend") { r.status = "quote_ready"; r.quote = { ...r.quote, previous: { version: r.quote.version, items: r.quote.items, taxAmount: r.quote.taxAmount }, version: r.quote.version + 1, expiresAt: now + 24 * H, sentAt: now, revisedReason: "Updated after your request; prices rechecked.", items: [...r.quote.items.slice(0, 1), ...r.quote.items.slice(1)] }; tl(`Quote revised (version ${r.quote.version}) — the earlier version no longer applies`); }
      if (move === "complete") { r.status = "completion_pending"; r.completedAt = now; r.appointment = { start: now - 3 * H, end: now - H }; tl(`${PROVIDERS[r.assignedProviderId].name} marked the visit complete`); }
    });
    ui.flash = null;
    render({ focus: "#next-h" });
    announce("Request updated.");
  }

  // ------------------------------------------------------------------ policy sheets (CFG-006)
  function apptHours(r) { return apptHoursOverride != null ? Number(apptHoursOverride) : hoursUntil(r.appointment.start); }
  function reschedulePolicy(h) {
    if (h >= 48) return { fee: 0, text: "No rescheduling fee: you’re asking 48 or more hours before the visit." };
    if (h >= 24) return { fee: 25, text: "A $25 rescheduling fee applies: you’re asking 24 to 48 hours before the visit. It isn’t charged by sending this request." };
    return { fee: null, text: "Less than 24 hours before the visit: Mercurius decides case by case and can’t guarantee a new time." };
  }
  function cancelPolicy(h, paid) {
    if (h >= 72) return { pct: 100, amount: paid, text: "72 or more hours before the visit: full refund." };
    if (h >= 24) return { pct: 50, amount: paid / 2, text: "24 to 72 hours before the visit: 50% refund." };
    return { pct: 0, amount: 0, text: "Less than 24 hours before the visit: no refund." };
  }

  function openReschedule(r, visitId) {
    const h = apptHours(r);
    const pol = reschedulePolicy(h);
    const start = addDays(easternToday(), 4);
    openSheet({
      title: visitId ? "Change this visit" : "Ask for a different time",
      body: `<div class="stack"><div class="notice tone-${pol.fee === 0 ? "success" : "warning"}"><strong>${pol.fee === 0 ? "Free to reschedule" : pol.fee ? "$25 fee" : "Not guaranteed"}</strong>${esc(pol.text)}</div>
        <p class="small">Current: <b>${esc(fmtAppt(visitId ? { start: r.visits.find((v) => v.id === visitId).at, end: r.visits.find((v) => v.id === visitId).end } : r.appointment))}</b>. It stays booked until the provider agrees and Mercurius records the new time.</p>
        ${visitId ? `<p class="small">This changes only this visit. The plan’s cadence and other visits stay the same.</p>` : ""}
        <div class="grid2"><div class="field"><label for="rs-start">New dates from</label><input class="control" type="date" id="rs-start" value="${start}" min="${easternToday()}"></div><div class="field"><label for="rs-end">To</label><input class="control" type="date" id="rs-end" value="${addDays(start, 3)}" min="${easternToday()}"></div></div>
        <p class="help">Eastern Time. A preference for the provider to confirm.</p></div>`,
      actions: [{ label: "Keep current time", kind: "outline", run: () => {} }, { label: pol.fee ? `Send request (${money(pol.fee)} fee)` : "Send request", kind: "commitment", run: async () => {
        await server.update(r.id, (x) => { x.rescheduleAsked = true; x.timeline.push({ at: Date.now(), text: `You asked for a different time${visitId ? " for one visit" : ""}${pol.fee ? ` (${money(pol.fee)} fee under the policy)` : ""}` }); });
        ui.flash = { tone: "success", text: "Request for a new time sent. Your current appointment stays until a new time is agreed." };
        render({ focus: "#next-h" });
      } }],
    });
  }
  function openCancel(r) {
    const h = apptHours(r);
    const paid = r.payment === "paid" ? r.price.total : 0;
    const pol = cancelPolicy(h, paid);
    openSheet({
      title: "Cancel this visit?",
      body: `<div class="stack"><div class="notice tone-${pol.pct === 100 ? "success" : "warning"}"><strong>Refund: ${esc(money(pol.amount))} of ${esc(money(paid))} paid</strong>${esc(pol.text)} Mercurius reviews refunds before they’re sent; this action doesn’t send money.</div>
        <p class="small">Visit: <b>${esc(fmtAppt(r.appointment))}</b> (about ${h} hours away).</p>
        ${pol.pct < 100 ? `<p class="small">Asking for a different time instead ${esc(reschedulePolicy(h).fee === 0 ? "is free" : reschedulePolicy(h).fee ? "costs $25" : "isn’t guaranteed")}.</p>` : ""}
        <div class="field"><label for="cx-reason">Reason <span class="req">(optional)</span></label><select class="control" id="cx-reason"><option>Plans changed</option><option>Found another provider</option><option>Weather or emergency</option><option>Other</option></select><p class="help">Weather or emergency: fees can be waived when Mercurius accepts the reason.</p></div></div>`,
      actions: [{ label: "Keep visit", kind: "outline", run: () => {} }, { label: `Cancel visit · refund ${money(pol.amount)}`, kind: "destructive", run: async (root) => {
        const reason = root.querySelector("#cx-reason").value;
        await server.update(r.id, (x) => { x.status = "cancelled"; x.payment = paid ? "refund_review" : x.payment; x.cancelNote = `Cancelled about ${h} hours before the visit (${reason.toLowerCase()}). Refund under the policy: ${money(pol.amount)}, reviewed by Mercurius before it’s sent.`; x.timeline.push({ at: Date.now(), text: "You cancelled the visit" }); });
        render({ focus: "#next-h" });
      } }],
    });
  }

  // ------------------------------------------------------------------ checkout, sign-in, early access
  function viewCheckout(id) {
    const r = server.get(id);
    if (!r) return `<div class="wrap"><h1 data-focus-on-load tabindex="-1">Checkout not found</h1></div>`;
    if (r.payment === "paid") return `<div class="wrap" style="max-width:560px"><h1 data-focus-on-load tabindex="-1">Paid</h1><p class="muted">This request is already paid.</p><p><a class="btn btn-default" href="#/requests/${r.id}">Open request ${esc(r.id)}</a></p></div>`;
    return `<div class="wrap stack-lg" style="max-width:560px"><div class="page-head"><p class="eyebrow">Synthetic checkout · no card details, no payment</p><h1 data-focus-on-load tabindex="-1">Pay for ${esc(byId[r.serviceId].name)}</h1><p>In the product this is the existing secure checkout. Here, the button only simulates the result.</p></div>
      <section class="card"><table class="items"><tbody><tr><td>${esc(byId[r.serviceId].name)} · ${esc(r.id)}</td><td class="tabular">${esc(money(r.price.total))}</td></tr><tr><td>Tax</td><td class="tabular">${esc(money(0))}</td></tr></tbody><tfoot><tr><td>Total</td><td class="tabular">${esc(money(r.price.total))}</td></tr></tfoot></table>
      <p class="small muted" style="margin-top:8px">Cancellation: full refund 72+ hours before the visit, 50% from 24 to 72 hours, none under 24 hours. Full refund if no visit time has been set.</p></section>
      ${r.payment === "failed" ? `<div class="notice tone-warning" role="status"><strong>The last attempt didn’t go through</strong>Nothing was charged. Try again or use another card.</div>` : ""}
      <button type="button" class="btn btn-commitment btn-lg btn-block" data-action="pay" data-id="${r.id}">Pay ${esc(money(r.price.total))} (simulated)</button>
      <a class="btn btn-ghost btn-block" href="#/requests/${r.id}">Back to request ${esc(r.id)}</a></div>`;
  }
  function viewSignin() {
    return `<div class="wrap stack-lg" style="max-width:480px"><div class="page-head"><p class="eyebrow">Synthetic sign-in</p><h1 data-focus-on-load tabindex="-1">Sign in to submit</h1><p>Your request is saved on this page. After you sign in, you’ll return to review with everything filled in.</p></div>
      <button type="button" class="btn btn-default btn-lg btn-block" data-action="signin">Continue as Test Homeowner (synthetic)</button><a class="btn btn-ghost btn-block" href="#/book">Back to my request</a></div>`;
  }
  function viewEarlyAccess(r) {
    const kind = r.q.get("kind") || "early_access";
    const zip = r.q.get("zip") || "";
    const services = (r.q.get("services") || "").split(",").filter((s) => byId[s]);
    const sent = r.q.get("sent");
    const title = { early_access: "Join early access", waitlist: "Join the service-area list", expansion: "Tell me when coverage expands", interest: "Interest recorded" }[kind];
    if (sent) return `<div class="wrap stack-lg" style="max-width:560px"><div class="page-head"><h1 data-focus-on-load tabindex="-1">${kind === "early_access" ? "You’re on the early-access list" : kind === "waitlist" ? "You’re on the service-area list" : kind === "interest" ? "Interest recorded" : "We’ll let you know"}</h1><p>We’ll email you${kind === "early_access" ? " when you’re invited to book" : " if this opens for your ZIP"}. This didn’t create a service request, assign a provider or charge anything.</p></div><div class="row"><a class="btn btn-default" href="#/services">Browse services</a><a class="btn btn-ghost" href="#/">Prototype hub</a></div></div>`;
    return `<div class="wrap stack-lg" style="max-width:560px"><div class="page-head"><h1 data-focus-on-load tabindex="-1">${esc(title)}</h1><p>${kind === "early_access" ? "Booking opens by invitation while Mercurius grows supply in each area." : "We’ll use this only to tell you when it opens."}</p></div>
      <section class="card stack"><p class="small"><b>ZIP:</b> ${esc(zip || "—")}${services.length ? ` · <b>Services:</b> ${esc(services.map((s) => byId[s].name).join(", "))}` : ""}</p>
      <div class="field"><label for="ea-email">Email <span class="req">(required)</span></label><input class="control" id="ea-email" type="email" autocomplete="email" value="homeowner@example.invalid"></div></section>
      <a class="btn btn-commitment btn-lg btn-block" href="#/early-access?kind=${kind}&zip=${zip}&services=${services.join(",")}&sent=1">${esc(title)}</a><a class="btn btn-ghost btn-block" href="#/book">Back</a></div>`;
  }

  // ------------------------------------------------------------------ layout comparison
  function viewCompare() {
    const aEntry = `<div class="layout-a"><p class="a-label">Step 1 of 3 · Services</p><h3 style="margin:4px 0 10px">Choose services</h3>
      ${["House Cleaning", "Pool Service", "Lawn Care"].map((n, i) => `<div class="a-card"><b>${n}</b><p class="a-label">From the lowest published rate</p><p class="a-label">${["Every two weeks", "Weekly", "Weekly"][i]}</p></div>`).join("")}
      <p class="a-label">ZIP, address and dates come on the next step.</p><button class="btn btn-default btn-block" type="button" tabindex="-1">Continue</button>
      <hr><p class="a-label">Step 2 of 3 · Your home</p><div class="a-card"><p class="a-label">Street · City · State · ZIP</p><p class="a-label">Availability appears under the address once ZIP is typed.</p></div></div>`;
    const aReview = `<div class="layout-a"><p class="a-label">Step 3 of 3 · Review</p>
      ${[["House Cleaning", "Available. $170.00"], ["Pool Service", "Not available yet in your area. [Notify] [Remove]"], ["Lawn Care", "Available. $40.00"]].map(([n, s]) => `<div class="a-card"><b>${n}</b><p class="small">${s}</p></div>`).join("")}
      <div class="a-card"><b>Visit preferences</b><p class="a-label">Dates · access · photos</p></div><div class="a-card"><b>Contact</b><p class="a-label">Name · email · phone</p></div><div class="a-card"><b>Your service plan</b><p class="a-label">Totals</p></div>
      <button class="btn btn-commitment btn-block" disabled type="button" tabindex="-1">Request service</button><p class="a-label" style="text-align:center">Resolve each service above to submit.</p></div>`;
    const aDetail = `<div class="layout-a"><p class="a-label">Dashboard dialog</p><h3>House Cleaning</h3><p class="small">Status: Scheduled</p><div class="a-card"><p class="a-label">Provider status · Appointment panel · Request details · Amount · Operations · Assigned provider · Messages link</p></div><p class="a-label">Next action is one of several panels; reschedule consequences appear after choosing the operation.</p></div>`;
    const frame = (inner) => `<div class="phone" aria-hidden="true"><div class="phone-body">${inner}</div></div>`;
    return `<div class="wrap stack-lg"><div class="page-head"><p class="eyebrow">Layout exploration</p><h1 data-focus-on-load tabindex="-1">Two mobile layouts</h1><p>A keeps today’s page-per-step structure with cards. B is the “plan ledger”: one line per service with status and price on its first row, inline edits, and a sticky bar that names what needs a decision. Static sketches below; B is the live prototype.</p></div>
      <table class="metric-table"><caption class="sr-only">Comparison of layouts A and B</caption><thead><tr><th scope="col">Question</th><th scope="col">A · step pages</th><th scope="col">B · plan ledger (chosen)</th></tr></thead><tbody>
        <tr><th scope="row">Where is price or quote status?</th><td>Card body text, after the address on step 2</td><td>First row of each line, right-aligned, on step 1 after ZIP</td></tr>
        <tr><th scope="row">Fixing a blocked service</th><td>Find the card above a disabled submit; cadence edits need two Backs</td><td>Bar link jumps to the line; actions sit on the line; Edit opens a sheet for just that line</td></tr>
        <tr><th scope="row">Next action on a booking</th><td>One of several panels in a dashboard dialog</td><td>A “next action” block at the top with who acts and one primary button</td></tr>
        <tr><th scope="row">Measured in this prototype</th><td colspan="2">See the handoff: required fields before availability, taps to resolve a blocked line, and whether price is visible without scrolling at 390×844.</td></tr></tbody></table>
      <div class="compare"><section><h2 style="font-size:1rem;margin-bottom:8px">A · Service and ZIP entry</h2>${frame(aEntry)}</section><section><h2 style="font-size:1rem;margin-bottom:8px">B · Service and ZIP entry</h2><p class="small"><a href="#/book?service=house-cleaning&zip=33904">Open live screen</a></p></section>
        <section><h2 style="font-size:1rem;margin-bottom:8px">A · Review</h2>${frame(aReview)}</section><section><h2 style="font-size:1rem;margin-bottom:8px">B · Review</h2><p class="small"><a href="#/plan">Open via Plan Builder</a></p></section>
        <section><h2 style="font-size:1rem;margin-bottom:8px">A · Booking detail</h2>${frame(aDetail)}</section><section><h2 style="font-size:1rem;margin-bottom:8px">B · Booking detail</h2><p class="small"><a href="#/requests/R-1041">Open live screen</a></p></section></div></div>`;
  }

  // ------------------------------------------------------------------ sheet
  function openSheet({ title, body, actions }) {
    const root = document.getElementById("sheet-root");
    const opener = document.activeElement;
    root.innerHTML = `<div class="sheet-backdrop" data-sheet-backdrop><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="sheet-head"><h2 id="sheet-title" tabindex="-1">${esc(title)}</h2><button type="button" class="btn btn-ghost btn-sm" data-sheet-close aria-label="Close">✕</button></div>${body}<div class="sheet-actions">${actions.map((a, i) => `<button type="button" class="btn btn-${a.kind}" data-sheet-action="${i}">${esc(a.label)}</button>`).join("")}</div></div></div>`;
    const sheet = root.querySelector(".sheet");
    const close = () => { root.innerHTML = ""; document.removeEventListener("keydown", onKey, true); if (opener && document.contains(opener)) opener.focus(); };
    const onKey = (ev) => {
      if (ev.key === "Escape") { ev.preventDefault(); close(); }
      if (ev.key === "Tab") {
        const f = [...sheet.querySelectorAll("button, select, input, textarea, a[href]")].filter((el) => !el.disabled);
        if (!f.length) return;
        if (ev.shiftKey && document.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); }
        else if (!ev.shiftKey && document.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener("keydown", onKey, true);
    root.querySelector("[data-sheet-close]").onclick = close;
    root.querySelector("[data-sheet-backdrop]").onclick = (ev) => { if (ev.target === ev.currentTarget) close(); };
    root.querySelectorAll("[data-sheet-action]").forEach((b) => { b.onclick = () => {
      const a = actions[Number(b.dataset.sheetAction)];
      const pending = a.run(sheet); // each action reads the sheet's values synchronously first
      root.innerHTML = ""; document.removeEventListener("keydown", onKey, true);
      Promise.resolve(pending).then(() => { if (!document.activeElement || document.activeElement === document.body) opener?.focus?.(); });
    }; });
    root.querySelector("#sheet-title").focus();
  }

  // ------------------------------------------------------------------ events
  function setPath(obj, path, value) { const k = path.split("."); let o = obj; k.slice(0, -1).forEach((p) => { o = o[p]; }); o[k[k.length - 1]] = value; }

  main.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t.dataset.bind && t.type !== "radio") { setPath(draft, t.dataset.bind, t.value); saveDraft(); if (ui.errors[t.id]) { delete ui.errors[t.id]; } return; }
    if (t.dataset.answerText) { draft.lines.find((l) => l.serviceId === t.dataset.line).answers[t.dataset.answerText] = t.value; saveDraft(); return; }
    if (t.id === "zip") {
      draft.zip = t.value.replace(/\D/g, "").slice(0, 5); t.value = draft.zip; saveDraft();
      if (draft.zip.length === 5 && draft.zip !== ui.coverage?.zip) checkZip();
      return;
    }
    if (t.dataset.plan === "zip") { const p = planState(); p.zip = t.value.replace(/\D/g, "").slice(0, 5); sessionStorage.setItem(PLAN, JSON.stringify(p)); }
  });

  main.addEventListener("change", (ev) => {
    const t = ev.target;
    const line = t.dataset.line ? draft.lines.find((l) => l.serviceId === t.dataset.line) : null;
    if (t.dataset.bind && t.type === "radio") { setPath(draft, t.dataset.bind, t.value); saveDraft(); return; }
    if (t.dataset.bind === "window.start") { if (draft.window.end < draft.window.start) draft.window.end = draft.window.start; saveDraft(); render(); return; }
    if (line && t.dataset.set === "cadence") { line.cadence = t.value; line.cadenceChosen = true; saveDraft(); runPreview([line.serviceId]); return; }
    if (line && t.dataset.answer) {
      line.answers[t.dataset.answer] = t.value; saveDraft(); delete ui.errors[t.id];
      if (byId[line.serviceId].priceQuestion?.key === t.dataset.answer) runPreview([line.serviceId]);
      return;
    }
    if (line && t.dataset.answerMulti) { const k = t.dataset.answerMulti; const cur = new Set(line.answers[k] || []); t.checked ? cur.add(t.value) : cur.delete(t.value); line.answers[k] = [...cur]; saveDraft(); delete ui.errors[`q-${line.serviceId}-${k}`]; return; }
    if (line && t.dataset.addon) { const cur = new Set(line.addons); t.checked ? cur.add(t.dataset.addon) : cur.delete(t.dataset.addon); line.addons = [...cur]; saveDraft(); runPreview([line.serviceId]); return; }
    if (t.id === "photos") { ui.photos = [...ui.photos, ...[...t.files].map((f) => f.name)].slice(0, 6); render(); return; }
    if (t.dataset.plan) {
      const p = planState(); const id = t.dataset.svc;
      p.items[id] = p.items[id] || { on: false, cadence: byId[id].defaultCadence };
      if (t.dataset.plan === "on") p.items[id].on = t.checked;
      if (t.dataset.plan === "cadence") { p.items[id].cadence = t.value; p.items[id].on = true; }
      sessionStorage.setItem(PLAN, JSON.stringify(p)); render(); return;
    }
    if (t.dataset.actionChange === "hours") { apptHoursOverride = t.value || null; return; }
  });

  main.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const f = ev.target.dataset.form;
    if (f === "zip") { const z = main.querySelector("#zip"); draft.zip = z.value.replace(/\D/g, "").slice(0, 5); saveDraft(); if (!/^\d{5}$/.test(draft.zip)) { showErrors({ zip: "Enter a five-digit ZIP code, such as 33904." }); return; } ui.errors = {}; checkZip(); }
    if (f === "zipbar") { const z = main.querySelector("#zipbar-input").value.replace(/\D/g, "").slice(0, 5); if (/^\d{5}$/.test(z)) localStorage.setItem("mm-proto-zip", z); render(); announce(z ? `Showing preview for ${z}.` : ""); }
    if (f === "details") {
      const e = validateDetails();
      if (Object.keys(e).length) { showErrors(e); return; }
      ui.errors = {}; draft.step = "review"; saveDraft(); ui.flash = null; render({ top: true }); announce("Step 3 of 3: Review");
    }
    if (f === "message") {
      const text = main.querySelector("#msg").value.trim(); if (!text) return;
      server.update(ev.target.dataset.id, (r) => { r.messages = [...(r.messages || []), { from: "You", at: Date.now(), text }]; }).then(() => render({ focus: "#messages" }));
    }
  });

  main.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-action]");
    if (!b) return;
    const a = b.dataset.action;
    const id = b.dataset.id;
    const r = id ? server.get(id) : null;
    switch (a) {
      case "jump": { ev.preventDefault(); const el = document.getElementById(b.dataset.target); if (el) { el.focus(); el.scrollIntoView({ block: "center" }); } break; }
      case "toggle-bar": ui.barOpen = !ui.barOpen; render(); break;
      case "jump-attention": { const l = planSummary().attention[0]; if (l) render({ focus: `#line-${l.serviceId}` }); break; }
      case "check-zip": checkZip(); break;
      case "focus-zip": case "change-zip": {
        if (draft.step !== "check") { draft.step = "check"; saveDraft(); render({ top: true }); }
        const z = document.getElementById("zip"); if (z) { z.focus(); z.select(); z.scrollIntoView({ block: "center" }); } break;
      }
      case "retry-line": runPreview([b.dataset.line]); break;
      case "remove-line": removeLine(b.dataset.line); break;
      case "interest": { const l = draft.lines.find((x) => x.serviceId === b.dataset.line); l.interest = true; saveDraft(); ui.flash = { tone: "success", text: `We’ll email you if ${byId[l.serviceId].name.toLowerCase()} opens in ${draft.zip}. That didn’t create a request.` }; render({ focus: `#line-${l.serviceId}` }); break; }
      case "any-provider": { const l = draft.lines.find((x) => x.serviceId === b.dataset.line); l.anyProvider = true; saveDraft(); runPreview([l.serviceId]); break; }
      case "sg-dismiss": { draft.dismissed = [...(draft.dismissed || []), b.dataset.sg]; saveDraft(); render({ focus: "#step-h" }); announce("Suggestion removed."); break; }
      case "sg-cadence": { const l = draft.lines.find((x) => x.serviceId === b.dataset.line); const was = l.cadence; l.cadence = b.dataset.cadence; l.cadenceChosen = true; saveDraft(); ui.flash = { tone: "success", text: `${byId[l.serviceId].name} is now ${freq(l.cadence).toLowerCase()}. Change it back any time before you send (it was ${freq(was).toLowerCase()}).` }; runPreview([l.serviceId]).then(() => render({ focus: `#line-${l.serviceId}` })); break; }
      case "sg-addon": { const l = draft.lines.find((x) => x.serviceId === b.dataset.line); l.addons = [...l.addons, b.dataset.addon]; saveDraft(); ui.flash = { tone: "success", text: `Added to ${byId[l.serviceId].name}. The price below includes it.` }; runPreview([l.serviceId]).then(() => render({ focus: `#line-${l.serviceId}` })); break; }
      case "sg-add": { const v = b.dataset.svc; draft.lines.push(newLine(v)); saveDraft(); ui.flash = null; runPreview([v]).then(() => render({ focus: `#line-${v}` })); announce(`${byId[v].name} added.`); break; }
      case "add-service": { const v = main.querySelector("#add-svc").value; if (v) { draft.lines.push(newLine(v)); saveDraft(); runPreview([v]); } break; }
      case "to-details": {
        if (b.getAttribute("aria-disabled") === "true") { announce("Still checking availability."); break; }
        const pq = draft.lines.filter((l) => outcomeOf(l)?.o?.kind === "needs_answer");
        if (pq.length) { showErrors(Object.fromEntries(pq.map((l) => [`pq-${l.serviceId}`, `${byId[l.serviceId].name}: choose ${byId[l.serviceId].priceQuestion.label.toLowerCase()} to see the price.`]))); break; }
        ui.errors = {}; ui.flash = null; draft.step = "details"; saveDraft(); render(b.dataset.focus ? { focus: b.dataset.focus } : { top: true }); announce("Step 2 of 3: Your home and timing"); break;
      }
      case "to-check": ui.errors = {}; ui.flash = null; draft.step = "check"; saveDraft(); render({ top: true }); announce("Step 1 of 3: Price and availability"); break;
      case "to-details-back": case "back-details": break;
      case "edit-line": openLineEditor(b.dataset.line); break;
      case "accept-refresh": { delete ui.refreshed[b.dataset.line]; ui.flash = { tone: "success", text: `Updated price accepted for ${byId[b.dataset.line].name}.` }; render({ focus: `#line-${b.dataset.line}` }); break; }
      case "submit": if (b.getAttribute("aria-disabled") !== "true") submit(); break;
      case "submit-new": submit({ asNew: true }); break;
      case "finish-interest": go(`#/early-access?kind=interest&zip=${draft.zip}&services=${draft.lines.map((l) => l.serviceId).join(",")}&sent=1`); break;
      case "early-access": go(`#/early-access?kind=${b.dataset.kind}&zip=${draft.zip}&services=${draft.lines.map((l) => l.serviceId).join(",")}`); break;
      case "plan-continue": {
        const p = planState();
        const items = Object.entries(p.items).filter(([, v]) => v.on);
        if (!items.length) { announce("Choose at least one service."); break; }
        draft = { ...emptyDraft(), zip: p.zip, origin: { kind: "plan" }, lines: items.map(([sid, v]) => newLine(sid, { cadence: v.cadence, answers: v.bedrooms ? { bedrooms: v.bedrooms } : {} })) };
        saveDraft(); ui.coverage = null; ui.outcomes = {}; ui.flash = null;
        go("#/book"); if (/^\d{5}$/.test(p.zip)) checkZip(); break;
      }
      case "reset": server.reset(); localStorage.removeItem("mm-proto-zip"); localStorage.removeItem("mm-proto-scenario-v1"); draft = emptyDraft(); ui.flash = null; render(); announce("Synthetic data reset."); break;
      case "signin": setScenario({ signedIn: true }); go("#/book"); announce("Signed in. Your request is as you left it."); break;
      case "pay": {
        b.setAttribute("aria-disabled", "true"); b.innerHTML = '<span class="spin" aria-hidden="true"></span> Processing…';
        const row = await server.checkout(id);
        ui.flash = row.payment === "paid" ? { tone: "success", text: `Paid ${money(row.price.total)}. The provider confirms a visit time next.` } : { tone: "warning", text: "Payment didn’t go through. Nothing was charged." };
        ui.flash.carry = true;
        go(`#/requests/${id}`); break;
      }
      case "advance": advance(id, b.dataset.move); break;
      case "consent-any": await server.update(id, (x) => { x.status = "offer_pending"; x.preferredProviderId = null; x.timeline.push({ at: Date.now(), text: "You allowed any eligible provider; offered to another provider" }); }); ui.flash = { tone: "success", text: "We’re offering your request to another eligible provider." }; render({ focus: "#next-h" }); break;
      case "cancel-request": openSheet({ title: "Cancel this request?", body: `<p class="small">${r.payment === "paid" ? "No visit time is set, so what you paid is refunded in full after Mercurius reviews it." : "Nothing has been charged, so there’s nothing to refund."}</p>`, actions: [{ label: "Keep request", kind: "outline", run: () => {} }, { label: "Cancel request", kind: "destructive", run: async () => { await server.update(id, (x) => { x.status = "cancelled"; x.cancelNote = x.payment === "paid" ? "Cancelled before a visit time was set. Full refund, reviewed by Mercurius before it’s sent." : "Cancelled before anything was charged."; if (x.payment === "paid") x.payment = "refund_review"; x.timeline.push({ at: Date.now(), text: "You cancelled the request" }); }); render({ focus: "#next-h" }); } }] }); break;
      case "ask-addon": { const a = byId[server.get(id).serviceId].addons.find((x) => x.id === b.dataset.addon); await server.update(id, (x) => { x.addonAsks = [...(x.addonAsks || []), a.id]; x.timeline.push({ at: Date.now(), text: `You asked to add ${a.name.toLowerCase()} (${money(a.amount)})` }); }); ui.flash = { tone: "success", text: `We asked ${PROVIDERS[server.get(id).assignedProviderId].name} to add ${a.name.toLowerCase()}. Nothing is charged until they confirm.` }; render({ focus: "#ex-h" }); break; }
      case "confirm-complete": await server.update(id, (x) => { x.status = "completed"; x.timeline.push({ at: Date.now(), text: "You confirmed completion" }); }); ui.flash = { tone: "success", text: "Thanks for confirming. The request is complete and your receipt is below." }; render({ focus: "#next-h" }); break;
      case "scroll-quote": { const el = document.getElementById("quote"); el.focus(); el.scrollIntoView({ block: "start" }); break; }
      case "scroll-messages": { const el = document.getElementById("messages"); el.focus(); el.scrollIntoView({ block: "start" }); break; }
      case "scroll-visits": { const el = document.getElementById("visits"); el.focus(); el.scrollIntoView({ block: "start" }); break; }
      case "approve-quote": openSheet({ title: "Approve this quote?", body: `<p class="small">You agree to ${esc(money(quoteTotal(r.quote)))} for the items listed (version ${r.quote.version}). Next you pay, then ${esc(PROVIDERS[r.assignedProviderId].name)} confirms a time. Cancellation rules apply once a time is set.</p>`, actions: [{ label: "Not yet", kind: "outline", run: () => {} }, { label: `Approve · ${money(quoteTotal(r.quote))}`, kind: "commitment", run: async () => { await server.update(id, (x) => { x.status = "quote_accepted"; x.price = { total: quoteTotal(x.quote) }; x.payment = "due"; x.timeline.push({ at: Date.now(), text: `You approved quote version ${x.quote.version}` }); }); render({ focus: "#next-h" }); } }] }); break;
      case "decline-quote": await server.update(id, (x) => { x.status = "quote_declined"; x.timeline.push({ at: Date.now(), text: "You declined the quote" }); }); render({ focus: "#next-h" }); break;
      case "requote": await server.update(id, (x) => { x.status = "offer_pending"; x.timeline.push({ at: Date.now(), text: "You asked for an updated quote" }); }); ui.flash = { tone: "success", text: "We asked the provider for an updated quote. You’ll be notified when it’s ready." }; render({ focus: "#next-h" }); break;
      case "reschedule": openReschedule(r); break;
      case "cancel-visit": openCancel(r); break;
      case "visit-change": openReschedule(r, b.dataset.visit); break;
      case "plan-change": openSheet({ title: "Change future visits", body: `<div class="stack"><div class="notice tone-info"><strong>Needs Mercurius and provider approval</strong>Changing how often, the price or the provider for future visits is reviewed by Mercurius operations and the provider. Visits already confirmed stay as they are until the change is approved.</div><div class="field"><label for="pc-cad">New cadence</label><select class="control" id="pc-cad">${byId[r.serviceId].cadences.map((c) => `<option ${c === r.cadence ? "selected" : ""}>${esc(freq(c))}</option>`).join("")}</select></div><p class="help">New capability: today homeowners can only ask to stop future visits; this request type would need to be built.</p></div>`, actions: [{ label: "Cancel", kind: "outline", run: () => {} }, { label: "Send change request", kind: "commitment", run: async () => { await server.update(id, (x) => x.timeline.push({ at: Date.now(), text: "You asked Mercurius to change future visits" })); ui.flash = { tone: "success", text: "Change request sent to Mercurius. Your confirmed visits are unchanged." }; render({ focus: "#next-h" }); } }] }); break;
      case "plan-stop": openSheet({ title: "Ask to stop future visits?", body: `<p class="small">Mercurius stops the plan after reviewing your request. Visits already confirmed follow the normal cancellation rules on their own.</p>`, actions: [{ label: "Keep plan", kind: "outline", run: () => {} }, { label: "Ask to stop", kind: "destructive", run: async () => { await server.update(id, (x) => x.timeline.push({ at: Date.now(), text: "You asked to stop future visits" })); ui.flash = { tone: "success", text: "Stop request sent. Mercurius confirms once it’s processed." }; render({ focus: "#next-h" }); } }] }); break;
      case "review": openSheet({ title: "Leave a review", body: `<fieldset><legend class="label">Rating</legend><div class="chips" style="margin-top:6px">${[1, 2, 3, 4, 5].map((n) => `<label class="chip"><input type="radio" name="stars" value="${n}" ${n === 5 ? "checked" : ""}><span>${n} star${n > 1 ? "s" : ""}</span></label>`).join("")}</div></fieldset><div class="field" style="margin-top:12px"><label for="rv">Comments <span class="req">(optional)</span></label><textarea class="control" id="rv"></textarea></div>`, actions: [{ label: "Cancel", kind: "outline", run: () => {} }, { label: "Send review", kind: "commitment", run: async () => { await server.update(id, (x) => { x.reviewed = true; x.timeline.push({ at: Date.now(), text: "You left a review" }); }); render({ focus: "#next-h" }); } }] }); break;
      case "report": openSheet({ title: "Report a problem", body: `<div class="field"><label for="rp">What went wrong?</label><textarea class="control" id="rp"></textarea><p class="help">Reporting holds the provider’s payout while Mercurius reviews it.</p></div>`, actions: [{ label: "Cancel", kind: "outline", run: () => {} }, { label: "Send report", kind: "commitment", run: async () => { await server.update(id, (x) => { x.reported = true; x.timeline.push({ at: Date.now(), text: "You reported a problem; Mercurius is reviewing" }); }); ui.flash = { tone: "success", text: "Report sent. Support replies within one business day." }; render({ focus: "#next-h" }); } }] }); break;
      default: break;
    }
  });

  // ------------------------------------------------------------------ mobile keyboard handling
  // When the on-screen keyboard is open, the sticky bar returns to normal flow so it can't cover the
  // focused field or its error; scroll-padding keeps focused fields clear of the bar otherwise.
  let maxH = window.innerHeight;
  function kb() {
    const vv = window.visualViewport;
    maxH = Math.max(maxH, window.innerHeight);
    const h = vv ? vv.height : window.innerHeight;
    const editing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !/checkbox|radio|file/.test(document.activeElement.type);
    document.documentElement.classList.toggle("kb-open", Boolean(editing && h < maxH * 0.75));
  }
  (window.visualViewport || window).addEventListener("resize", kb);
  document.addEventListener("focusin", kb);
  document.addEventListener("focusout", () => setTimeout(kb, 50));

  // ------------------------------------------------------------------ scenario panel (prototype-only)
  const panel = document.getElementById("scenario-panel");
  const toggle = document.querySelector(".scenario-toggle");
  const flags = [
    ["signedIn", "Signed in"], ["admitted", "Admitted (invited to book)"], ["slow", "Slow responses"],
    ["checkFails", "Fail the next availability check"], ["priceChangeOnSubmit", "Refresh the price on the next submit"],
    ["submitLost", "Lose the next submit response"], ["paymentFails", "Fail the next payment"],
  ];
  function syncScenarioPanel() {
    const s = scenario();
    panel.innerHTML = `<h2>Scenarios</h2><p class="xs muted">Prototype-only switches. One-shot failures turn themselves off after use.</p>${flags.map(([k, l]) => `<label><input type="checkbox" data-flag="${k}" ${s[k] ? "checked" : ""}> ${esc(l)}</label>`).join("")}
      <p class="xs muted" style="margin-top:6px">ZIPs: 33904 Cape Coral (all), 33912 (pool unavailable, cleaning +$10), 33957 Sanibel, 34102 (outside), 33924 (service-area list).</p>
      <div class="row" style="margin-top:8px"><a class="btn btn-ghost btn-sm" href="#/">Hub</a><button type="button" class="btn btn-ghost btn-sm" data-flag-reset>Reset data</button></div>`;
  }
  panel.addEventListener("change", (ev) => { const k = ev.target.dataset.flag; if (k) { setScenario({ [k]: ev.target.checked }); render(); } });
  panel.addEventListener("click", (ev) => { if (ev.target.matches("[data-flag-reset]")) { server.reset(); localStorage.removeItem("mm-proto-scenario-v1"); localStorage.removeItem("mm-proto-zip"); draft = emptyDraft(); render(); announce("Synthetic data reset."); } });
  toggle.addEventListener("click", () => { const open = panel.hidden; panel.hidden = !open; toggle.setAttribute("aria-expanded", String(open)); if (open) panel.querySelector("input")?.focus(); });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !panel.hidden) { panel.hidden = true; toggle.setAttribute("aria-expanded", "false"); toggle.focus(); } });

  // ------------------------------------------------------------------ boot
  onEnter();
  render();
  // Returning to a draft (reload, sign-in round trip): recheck availability for its ZIP.
  if (route().parts[0] === "book" && draft.lines.length && /^\d{5}$/.test(draft.zip) && !ui.coverage) checkZip();
  window.__proto = { get draft() { return draft; }, ui, server };
})();
