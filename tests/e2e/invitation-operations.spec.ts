import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { syntheticSession } from "../fixtures/browser-session";

// TRACE-066 synthetic browser evidence. The fixture never claims a real dispatch,
// Auth call, role grant or activation.
const contractor = "00000000-0000-4000-8000-000000000052";
const version = "00000000-0000-4000-8000-000000000051";
const attemptId = "00000000-0000-4000-8000-000000000053";
const recipientAuthUser = "00000000-0000-4000-8000-000000000054";

// A refresh still in flight when a test ends is cut off with the page. That disposed
// response must not fail the finished test (CI run 44215656433, attempt 8).
test.afterEach(async ({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

type Attempt = {
  attempt_id: string;
  status: string;
  expires_at: string;
  created_at: string;
  expired: boolean;
  live: boolean;
  dispatch_state: string | null;
  auth_user_id: string | null;
  dispatch_recipient?: string | null;
  dispatched_at?: string | null;
  open_link?: boolean;
  refusal_code: string | null;
  refused_account_id: string | null;
  accepted: boolean;
};

const attempt = (overrides: Partial<Attempt> = {}): Attempt => ({
  attempt_id: attemptId,
  status: "prepared",
  expires_at: new Date(Date.now() + 2 * 86400000).toISOString(),
  created_at: new Date().toISOString(),
  expired: false,
  live: true,
  dispatch_state: null,
  auth_user_id: null,
  refusal_code: null,
  refused_account_id: null,
  accepted: false,
  ...overrides,
});

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const origin = new URL(route.request().url()).origin;
    return ["http://127.0.0.1:3103", "http://127.0.0.1:55831"].includes(origin) ? route.continue() : route.abort();
  });
  // A provider already under review owns the invitation queue.
  await page.route("**/rpc/vendor_onboarding_intake_status", async route => {
    const response = await route.fetch();
    const data = await response.json();
    Object.assign(data, {
      contractor_id: contractor, onboarding_status: "review", onboarding_revision: 1,
      onboarding_version_id: version, review_started: true,
    });
    await route.fulfill({ response, json: data });
  });
});

async function openInvitation(page: Page, theme = "light", width = 320) {
  await syntheticSession(page.context(), "admin");
  await page.addInitScript(value => localStorage.setItem("theme", value), theme);
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/admin/applications");
  await expect(page.getByRole("heading", { level: 1, name: "Vendor Applications" })).toBeVisible();
  await page.getByRole("button", { name: "Review" }).click();
  const dialog = page.getByRole("dialog", { name: "Synthetic Applicant Services" });
  await expect(dialog.getByRole("heading", { name: "Provider invitation" })).toBeVisible();
  return dialog;
}

function overview(page: Page, body: Record<string, unknown>) {
  return page.route("**/rpc/vendor_invitation_overview", async route => {
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({ response, json: { ...data, ...body } });
  });
}

for (const [theme, width] of [["light", 320], ["dark", 1440]] as const) {
  test(`invitation queue ${theme} ${width}px`, async ({ page }) => {
    const dialog = await openInvitation(page, theme, width);
    await expect(dialog.getByText("No invitation has been prepared for this provider.")).toBeVisible();
    // The legacy always-blocked control is gone rather than failing on click.
    await expect(dialog.getByRole("button", { name: /^(Send|Resend) invite$/ })).toHaveCount(0);
    // Scoped to this slice's surface. The queue table behind it carries a pre-existing
    // fixed light palette that fails dark-theme contrast; recorded in the slice report.
    expect((await new AxeBuilder({ page }).include('[role="dialog"]').withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
    // The datetime control's intrinsic minimum used to widen the dialog's auto grid
    // track past its content box; DialogContent now caps that track (MDS §8).
    expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    const field = dialog.getByLabel("Invitation expiry (required)", { exact: true });
    expect(await field.evaluate((element: HTMLInputElement) =>
      element.getBoundingClientRect().width >= 180 && element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    await page.screenshot({ path: `test-results/invitation-operations-${theme}-${width}.png`, fullPage: true });
  });
}

test("expiry defaults to 7 days and gates preparation", async ({ page }) => {
  const dialog = await openInvitation(page);
  const field = dialog.getByLabel("Invitation expiry (required)", { exact: true });
  // DEC-2026-029: prefilled 7 days out.
  const days = (Date.parse(await field.inputValue()) - Date.now()) / 86_400_000;
  expect(days).toBeGreaterThan(6.99);
  expect(days).toBeLessThanOrEqual(7);
  await expect(dialog.getByText("The invitation email's link works until this expiry", { exact: false })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Prepare invitation" })).toBeEnabled();
  await field.fill("");
  await expect(dialog.getByRole("button", { name: "Prepare invitation" })).toBeDisabled();
  await field.fill("2020-01-01T09:00");
  await expect(dialog.getByText("Enter an expiry in the future.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Prepare invitation" })).toBeDisabled();
  await field.fill("2031-03-04T09:30");
  await expect(dialog.getByRole("button", { name: "Prepare invitation" })).toBeEnabled();
});

test("preparation sends the operator expiry and replays one key on retry", async ({ page }) => {
  const dialog = await openInvitation(page);
  await dialog.getByLabel("Invitation expiry (required)", { exact: true }).fill("2031-03-04T09:30");
  await dialog.getByRole("button", { name: "Prepare invitation" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Prepare this invitation?" });
  await expect(confirm.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
  const first = page.waitForRequest("**/functions/v1/vendor-invite");
  await confirm.getByRole("button", { name: "Prepare", exact: true }).click();
  const sent = (await first).postDataJSON();
  const expiry = new Date("2031-03-04T09:30").toISOString();
  expect(sent).toMatchObject({ action: "prepare", contractor_id: contractor, expires_at: expiry });
  expect(sent.business_key).toBe(`invitation:${sent.business_key.split(":")[1]}:${expiry}`);
  // The fixture refuses the mutation, so the confirmation must stay open.
  await expect(confirm.getByRole("alert")).toBeFocused();
  await expect(confirm).toBeVisible();
  const retry = page.waitForRequest("**/functions/v1/vendor-invite");
  await confirm.getByRole("button", { name: "Prepare", exact: true }).click();
  expect((await retry).postDataJSON().business_key).toBe(sent.business_key);
});

test("preparation succeeds only when the readback shows a prepared attempt", async ({ page }) => {
  let prepared = false;
  await page.route("**/functions/v1/vendor-invite", route => {
    prepared = true;
    return route.fulfill({ json: { attempt_id: attemptId, status: "prepared", emailed: false } });
  });
  await page.route("**/rpc/vendor_invitation_overview", async route => {
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({ response, json: { ...data, attempt: prepared ? attempt() : null } });
  });
  const dialog = await openInvitation(page);
  await dialog.getByLabel("Invitation expiry (required)", { exact: true }).fill("2031-03-04T09:30");
  await dialog.getByRole("button", { name: "Prepare invitation" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Prepare this invitation?" });
  await confirm.getByRole("button", { name: "Prepare", exact: true }).click();
  await expect(confirm).not.toBeVisible();
  await expect(dialog.getByText("Prepared, not sent")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Send invitation" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Prepare invitation" })).toHaveCount(0);
});

test("a prepared attempt that the readback does not confirm keeps the dialog open", async ({ page }) => {
  await page.route("**/functions/v1/vendor-invite", route =>
    route.fulfill({ json: { attempt_id: attemptId, status: "prepared", emailed: false } }));
  const dialog = await openInvitation(page);
  await dialog.getByLabel("Invitation expiry (required)", { exact: true }).fill("2031-03-04T09:30");
  await dialog.getByRole("button", { name: "Prepare invitation" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Prepare this invitation?" });
  await confirm.getByRole("button", { name: "Prepare", exact: true }).click();
  await expect(confirm.getByRole("alert")).toBeFocused();
  await expect(confirm).toBeVisible();
});

test("a disabled delivery environment is reported, not retried", async ({ page }) => {
  await overview(page, { attempt: attempt() });
  await page.route("**/functions/v1/vendor-invite", route =>
    route.fulfill({ status: 503, json: { error: "INVITATION_DELIVERY_DISABLED", emailed: false } }));
  const dialog = await openInvitation(page);
  await dialog.getByRole("button", { name: "Send invitation" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Send this invitation?" });
  await confirm.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("INVITATION_DELIVERY_DISABLED")).toBeVisible();
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Cancel", exact: true }).click();
  // Nothing was sent, so the attempt is still only prepared.
  await expect(dialog.getByText("Prepared, not sent")).toBeVisible();
});

test("an unknown provider result requires an exact Auth identity to reconcile", async ({ page }) => {
  await overview(page, { attempt: attempt({ status: "unknown", dispatch_state: "unknown" }) });
  const dialog = await openInvitation(page);
  await expect(dialog.getByText("Unknown — reconcile before any further dispatch")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Send invitation" })).toHaveCount(0);
  const reconcile = dialog.getByRole("button", { name: "Reconcile result" });
  await expect(reconcile).toBeDisabled();
  const field = dialog.getByLabel("Auth user ID (required)", { exact: true });
  await field.fill("not-a-user-id");
  await expect(dialog.getByText("Enter the exact Auth user ID.")).toBeVisible();
  await expect(reconcile).toBeDisabled();
  await field.fill(recipientAuthUser);
  await expect(reconcile).toBeEnabled();
  const request = page.waitForRequest("**/functions/v1/vendor-invite");
  await reconcile.click();
  await page.getByRole("alertdialog", { name: "Reconcile this invitation?" })
    .getByRole("button", { name: "Reconcile", exact: true }).click();
  expect((await request).postDataJSON()).toMatchObject({
    action: "reconcile", attempt_id: attemptId, auth_user_id: recipientAuthUser,
  });
});

test("closure requires a reason and expiry cannot be recorded early", async ({ page }) => {
  await overview(page, { attempt: attempt({ status: "submitted", dispatch_state: "provider_accepted", auth_user_id: recipientAuthUser }) });
  const dialog = await openInvitation(page);
  await expect(dialog.getByText("Auth accepted the invitation (delivery not asserted)")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Record expiry" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Revoke invitation" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Revoke this invitation?" });
  await expect(confirm.getByRole("button", { name: "Revoke", exact: true })).toBeDisabled();
  await confirm.getByLabel("Reason (required)", { exact: true }).fill("Synthetic operator stop");
  const request = page.waitForRequest("**/functions/v1/vendor-invite");
  await confirm.getByRole("button", { name: "Revoke", exact: true }).click();
  expect((await request).postDataJSON()).toMatchObject({
    action: "close", attempt_id: attemptId, status: "revoked", reason: "Synthetic operator stop",
  });
});

test("a past expiry can be recorded and an accepted receipt closes the attempt", async ({ page }) => {
  await overview(page, {
    attempt: attempt({
      status: "submitted", dispatch_state: "provider_accepted", auth_user_id: recipientAuthUser,
      expires_at: new Date(Date.now() - 3600000).toISOString(), expired: true,
    }),
  });
  const dialog = await openInvitation(page);
  await expect(dialog.getByText("Past expiry")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Record expiry" })).toBeVisible();

  await overview(page, {
    attempt: attempt({ status: "accepted", live: false, dispatch_state: "provider_accepted", auth_user_id: recipientAuthUser, accepted: true }),
    prior_attempts: [{ attempt_id: "00000000-0000-4000-8000-000000000055", status: "revoked", expires_at: new Date().toISOString(), created_at: new Date().toISOString() }],
  });
  await page.keyboard.press("Escape");
  const reopened = await openInvitation(page);
  await expect(reopened.getByText("Accepted by recipient")).toBeVisible();
  await expect(reopened.getByText("Recipient receipt")).toBeVisible();
  await expect(reopened.getByRole("button", { name: "Revoke invitation" })).toHaveCount(0);
  await expect(reopened.getByText("Earlier attempts (1)")).toBeVisible();
  // A closed attempt frees the slot; preparation is available again.
  await expect(reopened.getByRole("button", { name: "Prepare invitation" })).toBeVisible();
});

test("an invitation blocked by provider state explains itself instead of offering an action", async ({ page }) => {
  await overview(page, { account_linked: true });
  const dialog = await openInvitation(page);
  await expect(dialog.getByText("existing-account linking is a separate reviewed path", { exact: false })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Prepare invitation" })).toHaveCount(0);
});

// TRACE-063 forward fix: a definite Auth refusal closes the attempt as failed.
const existingAccount = "00000000-0000-4000-8000-000000000056";

for (const [theme, width] of [["light", 320], ["dark", 1440]] as const) {
  test(`an Auth refusal explains itself and releases the provider ${theme} ${width}px`, async ({ page }) => {
    await overview(page, {
      attempt: attempt({ status: "failed", live: false, dispatch_state: "failed", refusal_code: "email_exists", refused_account_id: existingAccount }),
    });
    const dialog = await openInvitation(page, theme, width);
    await expect(dialog.getByText("Failed", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Refused by Auth — nothing sent")).toBeVisible();
    await expect(dialog.getByText("already holds a confirmed account", { exact: false })).toBeVisible();
    await expect(dialog.getByText(existingAccount)).toBeVisible();
    for (const name of ["Send invitation", "Reconcile result", "Record Auth refusal", "Revoke invitation"])
      await expect(dialog.getByRole("button", { name })).toHaveCount(0);
    // Failed is not live, so the slot is free.
    await expect(dialog.getByRole("button", { name: "Prepare invitation" })).toBeVisible();
    expect((await new AxeBuilder({ page }).include('[role="dialog"]').withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
    expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    await page.screenshot({ path: `test-results/invitation-refusal-${theme}-${width}.png`, fullPage: true });
  });
}

test("an unknown result can be recorded as an Auth refusal with an exact account ID", async ({ page }) => {
  let refused = false;
  await page.route("**/functions/v1/vendor-invite", route => {
    refused = true;
    return route.fulfill({ json: { status: "failed", refusal: "email_exists", dispatched: false } });
  });
  await page.route("**/rpc/vendor_invitation_overview", async route => {
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({ response, json: { ...data, attempt: refused
      ? attempt({ status: "failed", live: false, dispatch_state: "failed", refusal_code: "email_exists", refused_account_id: existingAccount })
      : attempt({ status: "unknown", dispatch_state: "unknown" }) } });
  });
  const dialog = await openInvitation(page);
  const record = dialog.getByRole("button", { name: "Record Auth refusal" });
  await expect(record).toBeDisabled();
  const field = dialog.getByLabel("Auth user ID (required)", { exact: true });
  await field.fill("not-a-user-id");
  await expect(record).toBeDisabled();
  await field.fill(existingAccount);
  await record.click();
  const confirm = page.getByRole("alertdialog", { name: "Record this invitation as refused by Auth?" });
  await expect(confirm.getByText("held the recipient address, confirmed, before this dispatch", { exact: false })).toBeVisible();
  await expect(confirm.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
  const request = page.waitForRequest("**/functions/v1/vendor-invite");
  await confirm.getByRole("button", { name: "Record refusal", exact: true }).click();
  expect((await request).postDataJSON()).toEqual({ action: "refuse", attempt_id: attemptId, auth_user_id: existingAccount });
  await expect(confirm).not.toBeVisible();
  await expect(dialog.getByText("Refused by Auth — nothing sent")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Prepare invitation" })).toBeVisible();
});

test("a refusal the server does not prove keeps the attempt unknown and the dialog open", async ({ page }) => {
  await overview(page, { attempt: attempt({ status: "unknown", dispatch_state: "unknown" }) });
  await page.route("**/functions/v1/vendor-invite", route =>
    route.fulfill({ status: 409, json: { error: "INVITATION_REFUSAL_NOT_PROVEN" } }));
  const dialog = await openInvitation(page);
  await dialog.getByLabel("Auth user ID (required)", { exact: true }).fill(existingAccount);
  await dialog.getByRole("button", { name: "Record Auth refusal" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Record this invitation as refused by Auth?" });
  await confirm.getByRole("button", { name: "Record refusal", exact: true }).click();
  await expect(page.getByText("INVITATION_REFUSAL_NOT_PROVEN")).toBeVisible();
  await expect(confirm.getByRole("alert")).toBeFocused();
  await confirm.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog.getByText("Unknown — reconcile before any further dispatch")).toBeVisible();
});

test("a send refused by Auth reports the refusal and reads back the failed attempt", async ({ page }) => {
  let sent = false;
  await page.route("**/functions/v1/vendor-invite", route => {
    sent = true;
    return route.fulfill({ status: 409, json: { error: "INVITATION_RECIPIENT_HAS_ACCOUNT", status: "failed", dispatched: false } });
  });
  await page.route("**/rpc/vendor_invitation_overview", async route => {
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({ response, json: { ...data, attempt: sent
      ? attempt({ status: "failed", live: false, dispatch_state: "failed", refusal_code: "email_exists" })
      : attempt() } });
  });
  const dialog = await openInvitation(page);
  await dialog.getByRole("button", { name: "Send invitation" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Send this invitation?" });
  await confirm.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("INVITATION_RECIPIENT_HAS_ACCOUNT")).toBeVisible();
  // The readback shows a closed attempt, so the send confirmation has nothing left to confirm.
  await expect(confirm).not.toBeVisible();
  await expect(dialog.getByRole("button", { name: "Send invitation" })).toHaveCount(0);
  await expect(dialog.getByText("already holds a confirmed account", { exact: false })).toBeVisible();
  await expect(dialog.getByText("Existing account", { exact: true })).toHaveCount(0);
});

// TRACE-163 / DEC-2026-075: an operator correction of a misspelled reviewed recipient.
// Synthetic only; the database decides and these fixtures stand in for its readback.
// Distinct from the fixture applicant's own address, which the queue also shows.
const typo = "correction-applicant@exmaple.invalid";
const fixed = "correction-applicant@example.invalid";

test("a recipient correction needs a valid new address and a reason, and reads back the result", async ({ page }) => {
  let correctedBody: Record<string, unknown> | null = null;
  await page.route("**/rpc/vendor_correct_recipient", route => {
    correctedBody = route.request().postDataJSON();
    return route.fulfill({ json: { contractor_id: contractor, previous_email: typo, corrected_email: fixed,
      superseded_attempt_id: attemptId, recorded: true } });
  });
  await page.route("**/rpc/vendor_invitation_overview", async route => {
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({ response, json: { ...data, account_linked: false, version_current: true,
      onboarding_status: "review", recipient_valid: true, submitted_email: typo,
      ...(correctedBody
        ? { recipient_email: fixed, attempt: attempt({ status: "revoked", live: false }),
            recipient_corrections: [{ previous_email: typo, corrected_email: fixed, reason: "Applicant confirmed by phone",
              actor_email: "operator@example.invalid", superseded_attempt_id: attemptId, created_at: new Date().toISOString() }] }
        : { recipient_email: typo, attempt: attempt(), recipient_corrections: [] }) } });
  });
  const dialog = await openInvitation(page);
  await dialog.getByRole("button", { name: "Edit recipient" }).click();
  const field = dialog.getByLabel("Corrected email (required)", { exact: true });
  const save = dialog.getByRole("button", { name: "Save recipient" });
  await expect(save).toBeDisabled();
  await field.fill("not-an-address");
  await expect(dialog.getByText("Enter a valid email address, such as name@example.com.")).toBeVisible();
  await expect(save).toBeDisabled();
  await field.fill(" CORRECTION-Applicant@exmaple.invalid ");
  await expect(dialog.getByText("This is already the recipient. Enter the corrected address.")).toBeVisible();
  await expect(save).toBeDisabled();
  await field.fill(" Correction-Applicant@Example.invalid ");
  await expect(save).toBeEnabled();
  await save.click();
  const confirm = page.getByRole("alertdialog", { name: "Correct the invitation recipient?" });
  await expect(confirm.getByText(`${typo} → ${fixed}`)).toBeVisible();
  await expect(confirm.getByText("Revokes the live invitation", { exact: false })).toBeVisible();
  await expect(confirm.getByText("No email is sent", { exact: false })).toBeVisible();
  await expect(confirm.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
  const confirmSave = confirm.getByRole("button", { name: "Save recipient", exact: true });
  await expect(confirmSave).toBeDisabled();
  await confirm.getByLabel("Reason for change (required)", { exact: true }).fill("Applicant confirmed by phone");
  const request = page.waitForRequest("**/rpc/vendor_correct_recipient");
  await confirmSave.click();
  const sent = (await request).postDataJSON();
  expect(sent).toMatchObject({ p_contractor: contractor, p_expected_recipient: typo, p_recipient: fixed,
    p_reason: "Applicant confirmed by phone" });
  expect(sent.p_key).toMatch(new RegExp(`^recipient-correction:[0-9a-f-]{36}:${fixed}$`));
  await expect(confirm).not.toBeVisible();
  await expect(page.getByText("Recipient corrected")).toBeVisible();
  await expect(dialog.getByText("Submitted by applicant")).toBeVisible();
  await expect(dialog.getByText(fixed, { exact: true })).toBeVisible();
  await expect(dialog.getByText("Revoked")).toBeVisible();
  await dialog.getByText("Recipient corrections (1)").click();
  await expect(dialog.getByText("Reason: Applicant confirmed by phone")).toBeVisible();
  // Preparing a new invitation is the operator's next, separate step.
  await expect(dialog.getByRole("button", { name: "Prepare invitation" })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('[role="dialog"]').withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
});

test("a refused recipient correction keeps the confirmation open with the server's reason", async ({ page }) => {
  await overview(page, { recipient_email: typo, submitted_email: typo, recipient_corrections: [],
    account_linked: false, version_current: true, onboarding_status: "review", attempt: null });
  await page.route("**/rpc/vendor_correct_recipient", route =>
    route.fulfill({ status: 400, json: { code: "P0001", message: "Recipient changed; reload before correcting" } }));
  const dialog = await openInvitation(page);
  await dialog.getByRole("button", { name: "Edit recipient" }).click();
  await dialog.getByLabel("Corrected email (required)", { exact: true }).fill(fixed);
  await dialog.getByRole("button", { name: "Save recipient" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Correct the invitation recipient?" });
  await expect(confirm.getByText("Revokes the live invitation", { exact: false })).toHaveCount(0);
  await confirm.getByLabel("Reason for change (required)", { exact: true }).fill("Typo in domain");
  await confirm.getByRole("button", { name: "Save recipient", exact: true }).click();
  await expect(confirm.getByRole("alert")).toBeFocused();
  await expect(confirm.getByText("Recipient changed; reload before correcting")).toBeVisible();
});

test("a recipient correction waits for an unreconciled dispatch and is not offered once an account is linked", async ({ page }) => {
  let linked = false;
  await page.route("**/rpc/vendor_invitation_overview", async route => {
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({ response, json: { ...data, recipient_email: typo, submitted_email: typo, recipient_corrections: [],
      account_linked: linked, version_current: true, onboarding_status: "review",
      attempt: linked ? null : attempt({ status: "unknown", dispatch_state: "unknown" }) } });
  });
  const dialog = await openInvitation(page);
  await expect(dialog.getByRole("button", { name: "Edit recipient" })).toBeDisabled();
  await expect(dialog.getByText("Reconcile it before correcting the recipient.", { exact: false })).toBeVisible();
  linked = true;
  await page.reload();
  await page.getByRole("button", { name: "Review" }).click();
  const reopened = page.getByRole("dialog", { name: "Synthetic Applicant Services" });
  await expect(reopened.getByRole("heading", { name: "Provider invitation" })).toBeVisible();
  await expect(reopened.getByText("This provider already has an account.", { exact: false })).toBeVisible();
  await expect(reopened.getByRole("button", { name: "Edit recipient" })).toHaveCount(0);
});

test("a sent invitation states how long its email link works", async ({ page }) => {
  const expires = new Date(Date.now() + 5 * 86400000).toISOString();
  let openLink = true;
  await page.route("**/rpc/vendor_invitation_overview", async route => {
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({ response, json: { ...data, attempt: attempt({ status: "submitted", dispatch_state: "provider_accepted",
      auth_user_id: recipientAuthUser, expires_at: expires, dispatch_recipient: fixed,
      dispatched_at: new Date(Date.now() - 2 * 86400000).toISOString(), open_link: openLink }) } });
  });
  const dialog = await openInvitation(page);
  await expect(dialog.getByText("Valid until the invitation expires", { exact: false })).toBeVisible();
  await expect(dialog.getByText(fixed, { exact: true })).toBeVisible();
  openLink = false;
  await page.reload();
  await page.getByRole("button", { name: "Review" }).click();
  const reopened = page.getByRole("dialog", { name: "Synthetic Applicant Services" });
  await expect(reopened.getByText("Auth link, valid 24 hours: lapsed", { exact: false })).toBeVisible();
  await expect(reopened.getByText("before the invitation expires", { exact: false })).toBeVisible();
});
