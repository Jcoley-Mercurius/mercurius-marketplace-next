import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { syntheticSession } from "../fixtures/browser-session";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const origin = new URL(route.request().url()).origin;
    return ["http://127.0.0.1:3103", "http://127.0.0.1:55831"].includes(origin) ? route.continue() : route.abort();
  });
});

async function portal(page: Page, role: "admin" | "vendor", theme = "light", width = 320) {
  await syntheticSession(page.context(), role);
  await page.addInitScript(theme => localStorage.setItem("theme", theme), theme);
  await page.setViewportSize({ width, height: 900 });
  await page.goto(role === "admin" ? "/admin/requests" : "/vendor/jobs");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(role === "admin" ? "Service Requests" : "Jobs & Requests");
  await expect((role === "admin" && width === 1440 ? page.getByRole("table", { name: "Service requests", exact: true }) : page).getByText("Synthetic Lawn Service", { exact: true }).first()).toBeVisible();
}

for (const role of ["admin", "vendor"] as const) {
  for (const theme of ["light", "dark"]) {
    for (const width of [320, 1440]) {
      test(`${role} ${theme} ${width}px: accessible live-shaped records`, async ({ page }) => {
        await portal(page, role, theme, width);
        expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
        expect(await page.locator("main").evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        if (role === "admin") {
          await expect(page.getByRole(width === 320 ? "list" : "table", { name: "Service requests", exact: true })).toBeVisible();
        }
        await page.screenshot({ path: `test-results/${role}-${theme}-${width}.png`, fullPage: true });
      });
    }
  }
}

test("admin quote fields, nested confirmation and persistent action errors", async ({ page }) => {
  await portal(page, "admin");
  const review = page.getByRole("button", { name: /Review Synthetic Lawn/ });
  await review.click();
  const dialog = page.getByRole("dialog", { name: "Synthetic Lawn Service" });
  await expect(dialog).toBeVisible();
  // DEC-2026-045: quotes are itemized; an incomplete line is named and focused before sending.
  await dialog.getByRole("listitem", { name: "Line 1" }).getByLabel("Unit price ($)", { exact: true }).fill("0");
  await dialog.getByRole("button", { name: "Send itemized quote", exact: true }).click();
  await expect(dialog.getByRole("listitem", { name: "Line 1" })).toBeFocused();
  await expect(dialog.getByRole("alert").filter({ hasText: "Line 1: add a description" })).toBeVisible();
  // #384: the control that could never run is gone; the panel names the ones that work.
  await expect(dialog.getByRole("button", { name: "Release match" })).toHaveCount(0);
  await expect(dialog.getByText("use Force offer on another provider", { exact: false })).toBeVisible();
  const status = dialog.getByRole("button", { name: "Scheduled", exact: true });
  await status.click();
  const confirm = page.getByRole("alertdialog", { name: "Change request status?" });
  await expect(confirm.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(status).toBeFocused();
  // TRACE-136: internal notes are operator-only and append-only; a refused save is reported in place.
  await expect(dialog.getByText("Visible to Mercurius operators only.", { exact: false })).toBeVisible();
  await dialog.getByLabel("New internal note").fill("Synthetic operator note");
  await dialog.getByRole("button", { name: "Add note", exact: true }).click();
  await expect(dialog.getByRole("alert").filter({ hasText: "Synthetic service unavailable" })).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(review).toBeFocused();
});

test("vendor confirmation, mobile navigation and completion upload failure", async ({ page }) => {
  await portal(page, "vendor", "dark");
  const menu = page.getByRole("button", { name: "Open vendor menu" });
  await menu.click();
  await expect(page.getByRole("dialog", { name: "Vendor navigation" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  const decline = page.getByRole("button", { name: "Decline", exact: true });
  await decline.click();
  const confirm = page.getByRole("alertdialog", { name: "Decline this offer?" });
  await expect(confirm.getByRole("button", { name: "Cancel" })).toBeFocused();
  await confirm.getByRole("button", { name: "Decline offer", exact: true }).click();
  await expect(confirm.getByRole("alert")).toBeFocused();
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(decline).toBeFocused();
  await page.getByRole("tab", { name: /Active Jobs/ }).click();
  await page.getByRole("button", { name: "Mark done", exact: true }).click();
  const complete = page.getByRole("dialog", { name: "Complete Synthetic Pool Service" });
  await expect(complete).toHaveAccessibleDescription(/This service requires at least 2 photos of the finished work\./);
  await expect(complete.getByText("0 of 2 required photos attached.")).toBeVisible();
  await expect(complete.getByRole("button", { name: "Mark complete" })).toBeDisabled();
  await complete.locator('input[type="file"]').setInputFiles({ name: "synthetic.png", mimeType: "image/png", buffer: Buffer.from("synthetic image fixture") });
  await expect(complete.getByRole("alert")).toContainText("Photo upload failed");
  await expect(complete.getByRole("alert")).toBeFocused();
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
});

test("vendor completion cannot proceed without the service's photo requirement", async ({ page }) => {
  await portal(page, "vendor");
  const rules = (url: URL) => url.pathname.endsWith("/rest/v1/completion_evidence_rules");
  await page.route(rules, route => route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ code: "PGRST100", message: "Synthetic request failure." }) }));
  await page.getByRole("tab", { name: /Active Jobs/ }).click();
  await page.getByRole("button", { name: "Mark done", exact: true }).click();
  const complete = page.getByRole("dialog", { name: "Complete Synthetic Pool Service" });
  await expect(complete.getByRole("alert")).toContainText("could not load this service's photo requirement");
  await expect(complete.getByRole("button", { name: "Mark complete" })).toBeDisabled();
  await page.unroute(rules);
  await complete.getByRole("button", { name: "Try again" }).click();
  await expect(complete.getByText("0 of 2 required photos attached.")).toBeVisible();
  await expect(complete.getByRole("alert")).toHaveCount(0);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
});

test("an operator recovers a request whose provider never answered", async ({ page }) => {
  const id = "00000000-0000-4000-8000-000000000010";
  const next = "Synthetic Next Provider";
  let offered = false;
  await syntheticSession(page.context(), "admin");
  // The provider's time ran out; after "Offer next" the server returns a fresh offer to another provider.
  await page.route(url => url.pathname.endsWith("/rest/v1/service_requests"), async route => {
    const response = await route.fetch();
    const rows = await response.json();
    if (!Array.isArray(rows)) return route.fulfill({ response });
    return route.fulfill({ response, json: rows.map(row => row.id !== id ? row : {
      ...row, status: "matched", match_attempt_count: offered ? 2 : 1,
      match_expires_at: new Date(Date.now() + (offered ? 4 : -2) * 3600000).toISOString(),
    }) });
  });
  await page.route("**/rest/v1/rpc/offer_next_for_request", route => {
    offered = true;
    return route.fulfill({ json: [{ contractor_name: next }] });
  });
  await page.goto("/admin/requests");
  await expect(page.getByText("1 matched request is overdue")).toBeVisible();
  await page.getByRole("button", { name: /Review Synthetic Lawn/ }).click();
  const detail = page.getByRole("dialog", { name: "Synthetic Lawn Service" });
  const sent = page.waitForRequest(request => request.url().includes("/rpc/offer_next_for_request"));
  await detail.getByRole("button", { name: "Offer next" }).click();
  expect((await sent).postDataJSON()).toEqual({ _request_id: id });
  await expect(page.getByText(/Matching checked for another eligible provider/)).toBeVisible();
  // The page shows what the server now holds, not what the operator hoped for.
  await page.keyboard.press("Escape");
  await expect(page.getByText("2 vendor attempts").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("1 matched request is overdue")).toHaveCount(0);
});

test("a refused recovery is reported and claims no success", async ({ page }) => {
  await syntheticSession(page.context(), "admin");
  await page.route("**/rest/v1/rpc/offer_next_for_request", route => route.fulfill({ status: 400, json: { code: "P0001", message: "Synthetic refusal" } }));
  await page.goto("/admin/requests");
  await page.getByRole("button", { name: /Review Synthetic Lawn/ }).click();
  const detail = page.getByRole("dialog", { name: "Synthetic Lawn Service" });
  await detail.getByRole("button", { name: "Offer next" }).click();
  await expect(detail.getByRole("alert")).toBeVisible();
  await expect(page.getByText(/Matching checked for another eligible provider/)).toHaveCount(0);
});

test("portal guards still reject absent and wrong-role sessions", async ({ page }) => {
  await page.goto("/admin/requests");
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await syntheticSession(page.context(), "homeowner");
  await page.goto("/vendor/jobs");
  await expect(page).toHaveURL(/\/dashboard$/);
});

for (const theme of ["light", "dark"]) {
  test(`admin ${theme}: status correction requires an audited reason`, async ({ page }) => {
    await portal(page, "admin", theme);
    await page.getByRole("button", { name: /Review Synthetic Lawn/ }).click();
    const detail = page.getByRole("dialog", { name: "Synthetic Lawn Service" });
    await expect(detail.getByRole("button", { name: /Homeowner Confirmed/i })).toHaveCount(0);
    await detail.getByRole("button", { name: "Scheduled", exact: true }).click();
    const confirm = page.getByRole("alertdialog", { name: "Change request status?" });
    await expect(confirm.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
    await expect(confirm.getByRole("button", { name: "Change to Scheduled" })).toBeDisabled();
    await confirm.getByLabel("Reason (required)").fill("Synthetic operator correction");
    // TRACE-136: the change is bound to the version the operator read and carries a request key.
    const request = page.waitForRequest(request => request.method() === "POST" && request.url().includes("/rpc/admin_transition_job_status_expected"));
    await confirm.getByRole("button", { name: "Change to Scheduled" }).click();
    const sent = (await request).postDataJSON();
    expect(sent).toMatchObject({ p_to_status: "scheduled", p_reason: "Synthetic operator correction", p_job: "00000000-0000-4000-8000-000000000010" });
    expect(sent.p_expected_updated_at).toEqual(expect.any(String));
    expect(sent.p_key).toMatch(/^[0-9a-f-]{36}$/);
    await expect(confirm.getByRole("alert")).toBeFocused();
    expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
    await page.screenshot({ path: `test-results/phase4-admin-${theme}.png`, fullPage: true });
  });
}


for (const [theme, width] of [["light", 320], ["dark", 1440]] as const) {
  test(`provider compliance operations ${theme} ${width}px`, async ({ page }) => {
    await syntheticSession(page.context(), "admin");
    await page.addInitScript(theme => localStorage.setItem("theme", theme), theme);
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/admin/compliance");
    await expect(page.getByRole("heading", { name: "Provider compliance" })).toBeVisible();
    await expect(page.getByText("Synthetic Vendor", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Evidence bound", { exact: true })).toBeVisible();
    await expect(page.getByText("Needs evidence", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Finalize cutover" })).toBeDisabled();
    expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
    expect(await page.locator("main").evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    await page.screenshot({ path: `test-results/provider-compliance-${theme}-${width}.png`, fullPage: true });
  });
}

test("compliance evidence reuse sends the reviewed IDs and preserves errors", async ({ page }) => {
  await syntheticSession(page.context(), "admin");
  await page.route("**/rpc/vendor_compliance_operations", async route => {
    const response = await route.fetch();
    const data = await response.json();
    data.evidence = [{ id: "00000000-0000-4000-8000-000000000043", contractor_id: data.providers[0].id,
      current: true, kind: "license", requirement_version: "LEE-2026", evidence_ref: "synthetic-vendor/license.pdf",
      accepted_at: new Date(Date.now()-3600000).toISOString(), expires_at: new Date(Date.now()+86400000).toISOString() }];
    await route.fulfill({ response, json: data });
  });
  await page.goto("/admin/compliance");
  await page.getByLabel("Requirement", { exact: true }).selectOption("00000000-0000-4000-8000-000000000041");
  const request = page.waitForRequest("**/rpc/vendor_bind_requirement_evidence");
  await page.getByRole("button", { name: "Reuse current license evidence" }).click();
  expect((await request).postDataJSON()).toEqual({
    p_contractor: "00000000-0000-4000-8000-000000000002",
    p_requirement: "00000000-0000-4000-8000-000000000041",
    p_evidence: "00000000-0000-4000-8000-000000000043",
  });
  await expect(page.getByText("Action could not be completed", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Requirement", { exact: true })).toHaveValue("00000000-0000-4000-8000-000000000041");
  await expect(page.getByRole("button", { name: "Finalize cutover" })).toBeDisabled();
});

test("compliance exclusion requires a reason and keeps a failed confirmation open", async ({ page }) => {
  await syntheticSession(page.context(), "admin");
  await page.goto("/admin/compliance");
  await page.getByRole("button", { name: "Exclude from beta" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByRole("button", { name: "Exclude provider" })).toBeDisabled();
  await dialog.getByLabel("Reason (required)", { exact: true }).fill("Synthetic incomplete requirements");
  const request = page.waitForRequest("**/rpc/vendor_record_cutover_decision");
  await dialog.getByRole("button", { name: "Exclude provider" }).click();
  expect((await request).postDataJSON()).toMatchObject({ p_disposition: "excluded", p_reason: "Synthetic incomplete requirements" });
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("button", { name: "Exclude from beta" })).toBeFocused();
});

test("compliance inclusion and finalization follow successful server readback", async ({ page }) => {
  await syntheticSession(page.context(), "admin");
  let included = false;
  let enforced = false;
  await page.route("**/rpc/vendor_compliance_operations", async route => {
    const response = await route.fetch();
    const data = await response.json();
    data.providers[0].scoped_current = true;
    data.providers[0].decision = included ? "included" : null;
    data.control.enforced = enforced;
    await route.fulfill({ response, json: data });
  });
  await page.route("**/rpc/vendor_record_cutover_decision", async route => {
    expect(route.request().postDataJSON()).toMatchObject({ p_disposition: "included", p_reason: "Synthetic reviewed provider" });
    included = true;
    await route.fulfill({ json: null });
  });
  await page.route("**/rpc/vendor_finalize_cutover", async route => {
    expect(route.request().postDataJSON()).toEqual({ p_reason: "Synthetic inventory reviewed" });
    enforced = true;
    await route.fulfill({ json: null });
  });
  await page.goto("/admin/compliance");
  await expect(page.getByRole("button", { name: "Finalize cutover" })).toBeDisabled();
  await page.getByRole("button", { name: "Include in beta" }).click();
  let dialog = page.getByRole("alertdialog");
  await dialog.getByLabel("Reason (required)", { exact: true }).fill("Synthetic reviewed provider");
  await dialog.getByRole("button", { name: "Include provider", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Include in beta" })).toBeDisabled();
  await page.getByRole("button", { name: "Finalize cutover" }).click();
  dialog = page.getByRole("alertdialog");
  await dialog.getByLabel("Reason (required)", { exact: true }).fill("Synthetic inventory reviewed");
  await dialog.getByRole("button", { name: "Finalize strict matching", exact: true }).click();
  await expect(page.getByText("Finalized", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Finalize cutover" })).toHaveCount(0);
});

test("compliance document review submits the observed evidence head", async ({ page }) => {
  await syntheticSession(page.context(), "admin");
  await page.route("**/rpc/vendor_compliance_operations", async route => {
    const response = await route.fetch();
    const data = await response.json();
    data.evidence = [{ id: "00000000-0000-4000-8000-000000000044", contractor_id: data.providers[0].id,
      current: false, kind: "insurance", requirement_version: "LEE-2026", evidence_ref: "synthetic-vendor/insurance.pdf",
      accepted_at: "2025-01-01T00:00:00Z", expires_at: "2025-02-01T00:00:00Z" }];
    await route.fulfill({ response, json: data });
  });
  await page.goto("/admin/compliance");
  await page.getByLabel("Requirement", { exact: true }).selectOption("00000000-0000-4000-8000-000000000042");
  await expect(page.getByRole("button", { name: "Reuse current insurance evidence" })).toHaveCount(0);
  await page.getByLabel("Private application document", { exact: true }).selectOption("synthetic-vendor/insurance.pdf");
  await page.getByLabel("Reviewed at", { exact: true }).fill("2026-01-01T10:00");
  await page.getByLabel("Evidence expires", { exact: true }).fill("2027-01-01T10:00");
  const request = page.waitForRequest("**/rpc/vendor_record_requirement_document");
  await page.getByRole("button", { name: "Record reviewed evidence" }).click();
  expect((await request).postDataJSON()).toMatchObject({
    p_supersedes: "00000000-0000-4000-8000-000000000044", p_document_path: "synthetic-vendor/insurance.pdf",
    p_requirement: "00000000-0000-4000-8000-000000000042", p_contractor: "00000000-0000-4000-8000-000000000002",
  });
  await expect(page.getByText("Action could not be completed", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Private application document", { exact: true })).toHaveValue("synthetic-vendor/insurance.pdf");
});
