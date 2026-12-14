// Drives every walkthrough of the redesign prototype, records measurements, runs axe on key screens,
// checks focus/keyboard behaviour, and saves "after" screenshots. Local only.
//   node prototypes/booking-redesign/serve.mjs &
//   PW_CHROMIUM=/opt/pw-browsers/chromium node prototypes/booking-redesign/capture/after.mjs
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "screenshots", "after");
mkdirSync(out, { recursive: true });
const base = `http://127.0.0.1:${process.env.PROTOTYPE_PORT ?? 4173}/`;
const results = { checks: [], measures: {}, axe: {}, consoleErrors: [] };
const ok = (name, pass, detail = "") => { results.checks.push({ name, pass: !!pass, detail }); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`); };

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
async function fresh(viewport = { width: 390, height: 844 }, scale = 2) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, reducedMotion: "reduce" });
  const page = await context.newPage();
  page.on("console", (m) => { if (m.type() === "error") results.consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => results.consoleErrors.push(String(e)));
  await page.route("**/*", (route) => route.request().url().startsWith(base) ? route.continue() : route.abort());
  await page.goto(base);
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(base);
  return { context, page };
}
const shot = async (page, name, fullPage = false) => {
  await page.waitForTimeout(250);
  if (fullPage) await page.evaluate(() => document.documentElement.classList.add("capture")); // sticky header/bar drawn once
  await page.screenshot({ path: join(out, `${name}.png`), fullPage });
  if (fullPage) await page.evaluate(() => document.documentElement.classList.remove("capture"));
};
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(200); };
const settle = (page) => page.waitForFunction(() => !document.querySelector(".skeleton") && !/Checking/.test(document.querySelector('[role="status"]')?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
async function axe(page, name) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  results.axe[name] = r.violations.map((v) => `${v.id} (${v.nodes.length})`);
  ok(`axe: ${name}`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`).join("; "));
}
async function noOverflow(page, name) {
  const fine = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ok(`no horizontal overflow: ${name}`, fine);
}
const tap = async (loc) => { await loc.first().evaluate((el) => el.scrollIntoView({ block: "center" })); await loc.first().click(); };
const inViewport = (page, sel) => page.locator(sel).first().evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; });

// ---------------------------------------------------------------- 1. single fixed-price service
for (const [label, vp, sc] of [["phone", { width: 390, height: 844 }, 2], ["desktop", { width: 1440, height: 900 }, 1]]) {
  const { context, page } = await fresh(vp, sc);
  await go(page, "#/services");
  await shot(page, `${label}-01-services`);
  await page.getByRole("button", { name: /Check|Update/ }).first().waitFor();
  await page.locator("#zipbar-input").fill("33904");
  await page.locator("#zipbar-input").press("Enter");
  await shot(page, `${label}-02-services-zip`);
  await page.getByRole("link", { name: "Check price and availability for House Cleaning" }).click();
  await settle(page);
  let filled = 0; // required inputs the homeowner completes before seeing a price for this service
  const zipValue = await page.locator("#zip").inputValue();
  if (!zipValue) { await page.locator("#zip").fill("33904"); filled++; }
  await page.locator("#pq-house-cleaning").selectOption("3"); filled++;
  await settle(page);
  await page.waitForTimeout(700);
  const priceText = await page.locator("#line-house-cleaning .line-price").innerText();
  ok("walkthrough 1: fixed price shown on step 1", /\$160\.00/.test(priceText), priceText.replace(/\s+/g, " "));
  if (label === "phone") {
    results.measures.fixedFieldsBeforePrice = { carriedZip: !!zipValue, filledByHomeowner: filled, note: "ZIP carried from Services; home size sets the price" };
    results.measures.priceVisibleWithoutScroll = await inViewport(page, "#line-house-cleaning .line-price");
    results.measures.primaryVisibleWithoutScroll = await inViewport(page, "[data-action=to-details]");
    await axe(page, "check (fixed)");
    await noOverflow(page, "check");
  }
  if (label === "phone") {
    ok("suggestions: a paired service is offered with a price, and can be declined", await page.locator(".suggest li").count() >= 1 && /\$|quote/i.test(await page.locator(".suggest").innerText()) && await page.locator("[data-action=sg-dismiss]").count() >= 1);
    const before = await page.locator(".suggest li").count();
    await tap(page.locator("[data-action=sg-dismiss]")); await page.waitForTimeout(200);
    ok("suggestions: No thanks removes it and it stays removed after reload", await page.locator(".suggest li").count() === before - 1 && (await page.reload(), await page.waitForTimeout(900), await page.locator(".suggest li").count()) === before - 1);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  await shot(page, `${label}-03-check-fixed`);
  await page.locator("[data-action=to-details]").click();
  await page.waitForTimeout(200);
  ok(`walkthrough 1 (${label}): step heading focused`, await page.evaluate(() => document.activeElement?.id === "step-h"));
  // error path: empty street
  await page.getByRole("button", { name: "Continue to review" }).click();
  await page.waitForTimeout(200);
  ok(`errors (${label}): summary focused`, await page.evaluate(() => document.activeElement?.id === "error-summary"));
  if (label === "phone") { await shot(page, `${label}-04-details-error`); await axe(page, "details with errors"); }
  await page.getByRole("link", { name: "Enter the service street address." }).click();
  ok(`errors (${label}): link moves focus to field`, await page.evaluate(() => document.activeElement?.id === "street"));
  ok(`errors (${label}): field described by its error`, (await page.locator("#street").getAttribute("aria-describedby"))?.includes("street-err"));
  await page.locator("#street").fill("123 Synthetic Test Lane"); await page.locator("#phone").fill("239-555-0100");
  await page.locator("#q-house-cleaning-bathrooms").selectOption("2");
  await tap(page.getByRole("checkbox", { name: /Inside fridge/ }));
  await page.waitForTimeout(600);
  if (label === "phone") { await shot(page, `${label}-05-details`, true); await noOverflow(page, "details"); await page.setViewportSize({ width: 320, height: 844 }); await noOverflow(page, "details at 320px"); await page.setViewportSize(vp); }
  // reload in the same tab keeps the draft
  await page.reload(); await page.waitForTimeout(800);
  ok(`draft survives reload (${label})`, (await page.locator("#street").inputValue()) === "123 Synthetic Test Lane");
  await page.getByRole("button", { name: "Continue to review" }).click();
  await page.waitForTimeout(300);
  await shot(page, `${label}-06-review-fixed`, label === "desktop");
  if (label === "phone") { await axe(page, "review"); await noOverflow(page, "review"); }
  // edit one line in place
  await page.getByRole("button", { name: "Edit House Cleaning" }).click();
  await page.locator("#ed-cad").selectOption("one-time");
  if (label === "phone") await shot(page, `${label}-07-edit-sheet`);
  await page.getByRole("button", { name: "Save and recheck" }).click();
  await page.waitForTimeout(1200);
  const edited = await page.locator("#line-house-cleaning .line-price").innerText();
  ok(`edit line rechecks price (${label})`, /\$215\.00/.test(edited), edited.replace(/\s+/g, " "));
  ok(`edit keeps other fields (${label})`, /239-555-0100/.test(await page.locator("main").innerText()));
  await page.getByRole("button", { name: "Request service" }).click();
  await page.waitForURL(/#\/book\/done\//, { timeout: 8000 });
  await page.waitForTimeout(300);
  await shot(page, `${label}-08-confirmation-fixed`, true);
  if (label === "phone") await axe(page, "confirmation");
  ok(`confirmation offers checkout for single fixed (${label})`, await page.getByRole("link", { name: /Continue to checkout/ }).count() === 1);
  await page.getByRole("link", { name: /Open request R-/ }).click();
  await page.waitForTimeout(300);
  await shot(page, `${label}-09-detail-checkout-eligible`, label === "desktop");
  await page.getByRole("link", { name: /Continue to checkout/ }).first().click();
  await page.getByRole("button", { name: /Pay .* \(simulated\)/ }).click();
  await page.waitForURL(/#\/requests\/R-/, { timeout: 8000 }); await page.waitForTimeout(300);
  ok(`after payment, waiting state (${label})`, /waiting for a provider/i.test(await page.locator("#next-h").innerText()));
  await shot(page, `${label}-10-detail-waiting`);
  await context.close();
}

// ---------------------------------------------------------------- 2. quote service from a provider
{
  const { context, page } = await fresh();
  await page.evaluate(() => localStorage.setItem("mm-proto-zip", "33904"));
  await go(page, "#/providers/gulfside");
  await shot(page, "phone-11-provider");
  await page.getByRole("link", { name: /Request pressure washing from Gulfside/ }).click();
  await settle(page); await page.waitForTimeout(700);
  ok("walkthrough 2: preference kept", /Preferred: Gulfside Home Care/.test(await page.locator("#line-pressure-washing").innerText()));
  ok("walkthrough 2: quote required at first result", /Quote required/.test(await page.locator("#line-pressure-washing").innerText()));
  await shot(page, "phone-12-check-quote");
  await page.locator("[data-action=to-details]").click();
  await page.locator("#street").fill("123 Synthetic Test Lane"); await page.locator("#phone").fill("239-555-0100");
  await tap(page.getByRole("checkbox", { name: "Driveway" }));
  await page.locator("#q-pressure-washing-area").selectOption("medium");
  await page.getByRole("button", { name: "Continue to review" }).click();
  await shot(page, "phone-13-review-quote", true);
  await page.getByRole("button", { name: "Request service" }).click();
  await page.waitForURL(/#\/book\/done\//); await page.waitForTimeout(300);
  ok("walkthrough 2: no checkout for a quote", await page.getByRole("link", { name: /Continue to checkout/ }).count() === 0);
  await shot(page, "phone-14-confirmation-quote");
  await page.getByRole("link", { name: /Open request R-/ }).click(); await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Provider accepts" }).click(); await page.waitForTimeout(700);
  ok("walkthrough 2: quote ready next action", /Review quote/.test(await page.locator("#next-h").innerText()));
  await shot(page, "phone-15-quote-ready", true);
  await go(page, "#/requests/R-1035"); await page.waitForTimeout(300);
  ok("revised quote shows what changed", /What changed from version 1/.test(await page.locator("#quote").innerText()));
  await shot(page, "phone-16-quote-revised", true);
  await axe(page, "revised quote");
  await page.getByRole("button", { name: /Approve quote/ }).click();
  await page.getByRole("button", { name: /^Approve · / }).click(); await page.waitForTimeout(600);
  ok("approved quote leads to checkout", /ready for checkout/i.test(await page.locator("#next-h").innerText()));
  await go(page, "#/requests/R-1032"); await page.waitForTimeout(300);
  ok("expired quote: request not cancelled + recovery", /not been cancelled/.test(await page.locator(".next").innerText()) && await page.getByRole("button", { name: "Ask for an updated quote" }).count() === 1);
  await shot(page, "phone-17-quote-expired");
  await context.close();
}

// ---------------------------------------------------------------- 3. mixed Plan Builder plan
for (const [label, vp, sc] of [["phone", { width: 390, height: 844 }, 2], ["desktop", { width: 1440, height: 900 }, 1]]) {
  const { context, page } = await fresh(vp, sc);
  await go(page, "#/plan");
  await shot(page, `${label}-18-plan-builder`);
  await page.getByRole("button", { name: "Check this plan for my address" }).click();
  await settle(page); await page.waitForTimeout(900);
  const lines = await page.locator(".lines > .line").count();
  ok(`walkthrough 3 (${label}): plan carried (3 lines)`, lines === 3);
  await shot(page, `${label}-19-plan-33904`, label === "desktop");
  await page.locator("#zip").fill("33912");
  await settle(page); await page.waitForTimeout(1200);
  const pool = await page.locator("#line-pool-service").innerText();
  const clean = await page.locator("#line-house-cleaning").innerText();
  ok(`ZIP change: pool unavailable (${label})`, /Not available yet in your area/.test(pool));
  ok(`ZIP change: cleaning price change explained (${label})`, /Price changed for 33912/.test(clean), clean.split("\n").slice(0, 4).join(" | "));
  await shot(page, `${label}-20-plan-33912-blocked`, label === "desktop");
  if (label === "phone") {
    await axe(page, "plan blocked");
    results.measures.blockedShortcutVisible = await inViewport(page, "[data-action=jump-attention]");
    // Taps to resolve: bar shortcut -> line focused -> Remove
    let taps = 0;
    await page.locator("[data-action=jump-attention]").click(); taps++;
    ok("bar shortcut focuses the blocked line", await page.evaluate(() => document.activeElement?.id === "line-pool-service"));
    await page.getByRole("button", { name: "Remove Pool Service" }).click(); taps++;
    await page.waitForTimeout(300);
    results.measures.tapsToResolveBlocked = taps;
    ok("blocked line removed, others kept", (await page.locator(".lines > .line").count()) === 2);
    await shot(page, `${label}-21-plan-resolved`);
  } else {
    await page.getByRole("button", { name: "Remove Pool Service" }).click(); await page.waitForTimeout(300);
  }
  await page.locator("#pq-house-cleaning").count();
  await page.locator("[data-action=to-details]").click();
  await page.locator("#street").fill("123 Synthetic Test Lane"); await page.locator("#phone").fill("239-555-0100");
  await page.locator("#q-house-cleaning-bathrooms").selectOption("2");
  await page.locator("#q-lawn-mowing-lot").selectOption("standard");
  await page.getByRole("button", { name: "Continue to review" }).click();
  await shot(page, `${label}-22-review-plan`, true);
  // refreshed terms on submit
  await page.evaluate(() => localStorage.setItem("mm-proto-scenario-v1", JSON.stringify({ priceChangeOnSubmit: true })));
  await page.getByRole("button", { name: "Request service" }).click();
  await page.waitForTimeout(1500);
  ok(`refreshed price stops submit and asks to review (${label})`, await page.getByRole("button", { name: /^Accept \$/ }).count() >= 1);
  await shot(page, `${label}-23-refreshed-terms`);
  while (await page.getByRole("button", { name: /^Accept \$/ }).count()) { await tap(page.getByRole("button", { name: /^Accept \$/ })); await page.waitForTimeout(150); }
  await tap(page.getByRole("button", { name: "Request service" }));
  await page.waitForURL(/#\/book\/done\//, { timeout: 8000 }); await page.waitForTimeout(300);
  ok(`plan confirmation: 2 requests, no checkout (${label})`, (await page.locator(".lines > .line").count()) === 2 && await page.getByRole("link", { name: /Continue to checkout/ }).count() === 0);
  await shot(page, `${label}-24-confirmation-plan`, true);
  await context.close();
}

// ---------------------------------------------------------------- 4. closed or unavailable
{
  const { context, page } = await fresh();
  await go(page, "#/book?service=house-cleaning&zip=34102"); await page.waitForTimeout(900);
  ok("outside Lee County explained", /doesn’t serve 34102/.test(await page.locator("main").innerText()));
  await shot(page, "phone-25-outside-area");
  await go(page, "#/book?service=house-cleaning&zip=33924"); await page.waitForTimeout(900);
  ok("waitlist ZIP offers the list", await page.getByRole("button", { name: "Join the service-area list" }).count() === 1);
  await shot(page, "phone-26-waitlist");
  await go(page, "#/book?service=window-cleaning&zip=33904"); await settle(page); await page.waitForTimeout(900);
  ok("unavailable service: label + next steps", /Not available yet in your area/.test(await page.locator("#line-window-cleaning").innerText()) && await page.getByRole("button", { name: /Notify me/ }).count() === 1);
  await shot(page, "phone-27-unavailable-service");
  await page.evaluate(() => localStorage.setItem("mm-proto-scenario-v1", JSON.stringify({ admitted: false })));
  await go(page, "#/book?service=house-cleaning&zip=33904"); await settle(page); await page.waitForTimeout(900);
  ok("not admitted: preview + early access", await page.getByRole("button", { name: "Join early access" }).count() === 1);
  await shot(page, "phone-28-early-access");
  await page.evaluate(() => localStorage.setItem("mm-proto-scenario-v1", JSON.stringify({ checkFails: true })));
  await go(page, "#/book?service=pool-service&zip=33904"); await page.waitForTimeout(900);
  ok("failed check shows retry", await page.getByRole("button", { name: "Check again" }).count() >= 1);
  await shot(page, "phone-29-check-failed");
  await page.getByRole("button", { name: "Check again" }).first().click(); await settle(page); await page.waitForTimeout(900);
  ok("retry recovers", /Available/.test(await page.locator("#line-pool-service").innerText()));
  // preferred provider can't serve -> broaden
  await page.evaluate(() => localStorage.setItem("mm-proto-scenario-v1", "{}"));
  await go(page, "#/book?service=house-cleaning&provider=gulfside&zip=33957"); await settle(page); await page.waitForTimeout(900);
  ok("preferred provider can’t serve: choice offered", await page.getByRole("button", { name: "Use any eligible provider" }).count() === 1);
  await shot(page, "phone-30-preferred-unavailable");
  await context.close();
}

// ---------------------------------------------------------------- 5. interrupted submission
{
  const { context, page } = await fresh();
  await go(page, "#/book?service=pest-control&zip=33904"); await settle(page); await page.waitForTimeout(900);
  await page.locator("[data-action=to-details]").click();
  await page.locator("#street").fill("123 Synthetic Test Lane"); await page.locator("#phone").fill("239-555-0100");
  await page.getByRole("button", { name: "Continue to review" }).click();
  await page.evaluate(() => localStorage.setItem("mm-proto-scenario-v1", JSON.stringify({ submitLost: true })));
  await page.getByRole("button", { name: "Request service" }).click(); await page.waitForTimeout(1600);
  ok("lost response: unknown state + recovery label", await page.getByRole("button", { name: "Check and finish submitting" }).count() === 1);
  ok("lost response: notice focused", await page.evaluate(() => document.activeElement?.id === "unknown-notice"));
  await shot(page, "phone-31-submit-unknown");
  // Reload: the unknown state and its payload survive
  await page.reload(); await page.waitForTimeout(800);
  ok("unknown state survives reload", await page.getByRole("button", { name: "Check and finish submitting" }).count() === 1);
  // First retry also loses its answer; second retry succeeds.
  await page.evaluate(() => localStorage.setItem("mm-proto-scenario-v1", JSON.stringify({ submitLost: true })));
  await page.getByRole("button", { name: "Check and finish submitting" }).click(); await page.waitForTimeout(1600);
  await page.getByRole("button", { name: "Check and finish submitting" }).click();
  await page.waitForURL(/#\/book\/done\//, { timeout: 8000 }); await page.waitForTimeout(300);
  const txt = await page.locator("main").innerText();
  const count = Number((txt.match(/Requests with this submission reference: (\d+)/) || [])[1]);
  ok("two retries still yield one request", count === 1, `count=${count}`);
  const pests = await page.evaluate(() => window.__proto.server.list().filter((r) => r.serviceId === "pest-control").length);
  ok("server holds exactly one pest-control request", pests === 1, `rows=${pests}`);
  await shot(page, "phone-32-recovered");
  await context.close();
}

// ---------------------------------------------------------------- 6. manage visits, recurring care, dashboard
for (const [label, vp, sc] of [["phone", { width: 390, height: 844 }, 2], ["desktop", { width: 1440, height: 900 }, 1]]) {
  const { context, page } = await fresh(vp, sc);
  await go(page, "#/requests"); await page.waitForTimeout(300);
  await shot(page, `${label}-33-dashboard`, true);
  if (label === "phone") {
    await axe(page, "dashboard");
    const groupOf = (id) => page.locator(`section:has(a[href="#/requests/${id}"]) h2`).first().innerText();
    ok("dashboard: scheduled visit sits under Upcoming, not Needs your answer", /Upcoming/.test(await groupOf("R-1041")) && /Upcoming/.test(await groupOf("R-1030")));
    ok("dashboard: problems lead the Needs your answer list", /R-1044|R-1046|R-1032/.test(await page.locator(".req-item a").first().getAttribute("href")));
    await page.setViewportSize({ width: 320, height: 844 }); await noOverflow(page, "dashboard at 320px"); await page.setViewportSize(vp);
  }
  await go(page, "#/requests/R-1041"); await page.waitForTimeout(300);
  await shot(page, `${label}-34-detail-scheduled`, label === "desktop");
  if (label === "phone") {
    await axe(page, "booking detail");
    ok("scheduled detail: free-change and refund deadlines shown up front", /free until|costs \$25/.test(await page.locator(".next").innerText()));
    await tap(page.getByRole("button", { name: /Ask to add inside oven/ })); await page.waitForTimeout(400);
    ok("scheduled detail: add-on is a request, not a charge", /Nothing is charged until they confirm/.test(await page.locator("main").innerText()) && /Asked: Inside oven/.test(await page.locator(".suggest").innerText()));
    await shot(page, "phone-34b-add-to-visit", true);
    ok("scheduled detail: confirmed vs preferred labelled", /Confirmed/.test(await page.locator(".facts").first().innerText()));
    await page.locator("#hrs").selectOption("36");
    await page.getByRole("button", { name: "Ask for a different time" }).click();
    ok("reschedule at 36h shows $25 fee before confirming", /\$25/.test(await page.locator(".sheet").innerText()));
    await shot(page, "phone-35-reschedule-36h");
    await page.keyboard.press("Escape");
    ok("Escape closes sheet and returns focus", await page.evaluate(() => document.activeElement?.textContent?.includes("Ask for a different time")));
    await page.locator("#hrs").selectOption("36");
    await page.getByRole("button", { name: "Cancel visit" }).click();
    ok("cancel at 36h shows 50% refund", /\$90\.00 of \$180\.00/.test(await page.locator(".sheet").innerText()));
    await shot(page, "phone-36-cancel-36h");
    await page.getByRole("button", { name: "Keep visit" }).click();
    await page.getByRole("button", { name: "Provider marks it complete" }).click(); await page.waitForTimeout(400);
    ok("after the visit: homeowner is asked to confirm, with report as the alternative", /Completion pending/.test(await page.locator(".page-head").innerText()) && await page.locator(".next").getByRole("button", { name: "Report a problem" }).count() === 1);
    ok("completion: 48-hour report window and 72-hour review are stated", /48 hours after completion/.test(await page.locator(".next").innerText()) && /72 hours/.test(await page.locator(".next").innerText()));
    await shot(page, "phone-36b-completion-pending");
    await page.getByRole("button", { name: "Confirm visit completed" }).click(); await page.waitForTimeout(400);
    ok("confirming completion closes the request with a receipt", /Completed/.test(await page.locator(".page-head").innerText()) && /Receipt/.test(await page.locator("main").innerText()));
    await go(page, "#/requests/R-1027"); await page.waitForTimeout(300);
    ok("completed: receipt + review + report + book again", /Receipt/.test(await page.locator("main").innerText()) && await page.getByRole("button", { name: "Report a problem" }).count() === 1 && await page.getByRole("link", { name: "Book this again" }).count() >= 1);
    ok("completed: a regular plan with the same provider is offered with its price", /Set up every two weeks visits/.test(await page.locator(".suggest").innerText()) && /\$\d+\.00 per visit/.test(await page.locator(".suggest").innerText()));
    await shot(page, "phone-37-completed", true);
    await go(page, "#/requests/R-1030"); await page.waitForTimeout(300);
    ok("plan shows cadence, next visit and per-visit price", /Weekly/.test(await page.locator("#visits").innerText()) && /\$40\.00/.test(await page.locator("#visits").innerText()));
    await shot(page, "phone-38-plan", true);
    await page.getByRole("button", { name: "Change future visits" }).click();
    ok("future-visit change marked as needing approval", /Needs Mercurius and provider approval/.test(await page.locator(".sheet").innerText()));
    await shot(page, "phone-39-plan-change");
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await go(page, "#/requests/R-1044"); await page.waitForTimeout(300);
    ok("payment failed: nothing charged + retry", /Nothing was charged/.test(await page.locator(".next").innerText()));
    await shot(page, "phone-40-payment-failed");
    await page.evaluate(() => localStorage.setItem("mm-proto-scenario-v1", JSON.stringify({ paymentFails: true })));
    await page.getByRole("link", { name: /Try payment again/ }).click();
    await page.getByRole("button", { name: /Pay/ }).click(); await page.waitForURL(/#\/requests\/R-1044/); await page.waitForTimeout(300);
    ok("failed again stays recoverable", /didn’t go through/.test(await page.locator("#next-h").innerText()));
    await page.getByRole("link", { name: /Try payment again/ }).click();
    await page.getByRole("button", { name: /Pay/ }).click(); await page.waitForURL(/#\/requests\/R-1044/); await page.waitForTimeout(300);
    ok("retry payment succeeds", /confirming a visit time/i.test(await page.locator("#next-h").innerText()));
    await go(page, "#/requests/R-1046"); await page.waitForTimeout(300);
    ok("provider unable: one choice offered", await page.getByRole("button", { name: "Offer it to another eligible provider" }).count() === 1);
    await shot(page, "phone-41-provider-unable");
    await go(page, "#/requests/R-1047"); await page.waitForTimeout(300);
    await shot(page, "phone-42-awaiting");
  }
  await context.close();
}

// ---------------------------------------------------------------- 7. keyboard, focus and on-screen keyboard
{
  const { context, page } = await fresh();
  await go(page, "#/book?service=house-cleaning&zip=33904"); await settle(page); await page.waitForTimeout(900);
  ok("before home size: primary still continues", await page.locator("[data-action=to-details]").count() === 1);
  // Tab through the check step; every focused control shows a visible indicator.
  const seen = [];
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    seen.push(await page.evaluate(() => {
      const el = document.activeElement; const cs = getComputedStyle(el);
      return { tag: el.tagName, id: el.id || el.textContent.trim().slice(0, 24), visible: cs.outlineStyle !== "none" && cs.outlineWidth !== "0px" || cs.boxShadow !== "none" };
    }));
  }
  const inPage = seen.filter((s) => s.tag !== "BODY"); // BODY = focus left for the browser UI between cycles
  ok("keyboard: every tabbed control has a visible focus style", inPage.every((s) => s.visible), inPage.filter((s) => !s.visible).map((s) => s.id).join(", ") || `${inPage.length} controls`);
  // Simulated on-screen keyboard on the details step
  await page.locator("#pq-house-cleaning").selectOption("3"); await page.waitForTimeout(700);
  await page.locator("[data-action=to-details]").click();
  await page.locator("#street").fill("123 Synthetic Test Lane");
  await page.locator("#q-house-cleaning-bathrooms").selectOption("1");
  await page.getByRole("button", { name: "Continue to review" }).click(); await page.waitForTimeout(400); // phone missing -> error
  await page.getByRole("link", { name: /phone number/ }).click();
  await page.setViewportSize({ width: 390, height: 500 }); // ~344px keyboard
  await page.waitForTimeout(300);
  const kb = await page.evaluate(() => {
    const input = document.getElementById("phone"); const err = document.getElementById("phone-err");
    input.scrollIntoView({ block: "center" });
    const hit = (el) => { const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.left + 10, r.top + r.height / 2); return el.contains(t); };
    return { kbOpen: document.documentElement.classList.contains("kb-open"), inputClear: hit(input), errorClear: hit(err), focused: document.activeElement === input };
  });
  ok("keyboard open: sticky bar steps aside", kb.kbOpen);
  ok("keyboard open: focused field not covered", kb.inputClear && kb.focused);
  ok("keyboard open: its error not covered", kb.errorClear);
  await shot(page, "phone-43-keyboard-open-error");
  await page.locator("#phone").fill("239-555-0100");
  await page.locator("#phone").press("Tab");
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
  ok("keyboard closed: primary action back in reach", await inViewport(page, "[data-form=details] button[type=submit]"));
  await context.close();
}

// ---------------------------------------------------------------- 8. layout comparison and hub
{
  const { context, page } = await fresh({ width: 1440, height: 900 }, 1);
  await shot(page, "desktop-00-hub", true);
  await go(page, "#/compare"); await page.waitForTimeout(300);
  await shot(page, "desktop-44-compare", true);
  await context.close();
}

await browser.close();
results.passed = results.checks.filter((c) => c.pass).length;
results.failed = results.checks.filter((c) => !c.pass).length;
writeFileSync(join(out, "results.json"), JSON.stringify(results, null, 2));
console.log(`\n${results.passed} passed, ${results.failed} failed; console errors: ${results.consoleErrors.length}`);
console.log(JSON.stringify(results.measures));
if (results.consoleErrors.length) console.log(results.consoleErrors.slice(0, 10).join("\n"));
