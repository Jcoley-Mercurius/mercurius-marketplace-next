// TRACE-216: the A+ vendor application on /vendors/apply. Same fields, payload and private
// document flow as before; this covers the focused shell, the five steps, the submission
// truth table and the receipt. All writes are answered by browser routes (see the helpers).
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  APPLICATION_ID, area, chooseFiles, continueButton, created, fillBusiness, fillContact, noHorizontalOverflow,
  openCredentialsStep, openReviewStep, openServiceAreaStep, routeCatalog, routeSubmission,
  service, services, stepHeading, submitButton, wcag, type Service,
} from "./vendor-application.helpers";

const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(wcag).analyze()).violations;
const receipt = (page: Page) => page.getByRole("heading", { level: 1, name: "Application received." });
const unconfirmed = (page: Page) => page.getByRole("alert").filter({ hasText: "We could not confirm whether your application was saved." });
const notSubmitted = (page: Page) => page.getByRole("alert").filter({ hasText: "Your application was not submitted." });

test.beforeEach(async ({ page }) => { await routeCatalog(page); });

test("the route has its own focused header and footer; other routes keep the shared header", async ({ page }) => {
  await page.goto("/vendors/apply");
  const banner = page.locator("header[data-public-header]");
  await expect(banner).toHaveCount(1);
  await expect(banner.getByRole("link", { name: /Mercurius Marketplace/ })).toHaveAttribute("href", "/");
  await expect(banner.getByRole("link", { name: "Need help?" })).toHaveAttribute("href", "/contact");
  await expect(banner.getByRole("link", { name: "For Vendors" })).toHaveAttribute("href", "/vendors");
  await expect(banner.getByRole("link")).toHaveCount(3);
  for (const name of ["Join early access", "Apply as a provider", "Log in"]) await expect(banner.getByRole("link", { name })).toHaveCount(0);
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "/privacy");
  await expect(footer.getByRole("link", { name: "Terms of service" })).toHaveAttribute("href", "/terms");
  await expect(footer.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");
  await expect(footer).toContainText("Lee County, Florida");
  for (const path of ["/providers", "/contact"]) {
    await page.goto(path);
    await expect(page.getByRole("banner").getByRole("link", { name: "Join early access" }), path).toHaveAttribute("href", "/early-access");
  }
});

test("the welcome appears on the first step only and states the standard terms", async ({ page }) => {
  await page.goto("/vendors/apply");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Grow your business. Build with Mercurius.");
  const terms = page.getByRole("list", { name: "Marketplace terms" });
  await expect(terms).toContainText("Free to join");
  await expect(terms).toContainText("No setup fee");
  await expect(terms).toContainText("10% commission");
  await expect(page.getByText("Representative image")).toBeVisible();
  const image = page.locator("main figure img");
  await expect(image).toHaveAttribute("alt", /\S/);
  expect(await image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
  await expect(stepHeading(page, "Tell us about your business.")).toBeVisible();
  await fillBusiness(page);
  await continueButton(page).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Who should we contact?");
  await expect(page.getByText("Grow your business.")).toHaveCount(0);
  await expect(page.locator("main figure")).toHaveCount(0);
});

test("progress names the current step, moves focus to the new heading and lets completed steps be reopened", async ({ page }) => {
  await page.goto("/vendors/apply");
  const progress = page.getByRole("navigation", { name: "Application progress" });
  await expect(progress.getByRole("listitem")).toHaveCount(5);
  await expect(progress.locator('[aria-current="step"]')).toContainText("Business, current step");
  await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);
  await fillBusiness(page);
  await page.locator("#years").press("Enter");
  await expect(stepHeading(page, "Who should we contact?")).toBeFocused();
  await expect(progress.locator('[aria-current="step"]')).toContainText("Contact, current step");
  await expect(progress.getByRole("listitem").nth(2)).toContainText("Service area, not started");
  await progress.getByRole("button", { name: /^Business\s*, completed$/ }).click();
  await expect(page.locator("#businessName")).toHaveValue("Synthetic Lawn Test LLC");
  await continueButton(page).click();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.locator("#years")).toHaveValue("3");
});

test("a blocked step lists every problem, focuses the summary and links to each field", async ({ page }) => {
  await page.goto("/vendors/apply");
  await expect(page.locator("#primaryCategory option")).toHaveCount(3);
  await continueButton(page).click();
  const summary = page.getByRole("group", { name: "Items to review" });
  await expect(summary).toBeFocused();
  await expect(summary.getByRole("heading")).toHaveText("Please review 4 items before continuing.");
  await expect(summary.getByRole("link")).toHaveText([
    "Enter your business name.", "Choose your primary service category.", "Choose your team size.",
    "Enter your years in business. Enter 0 if you are just starting.",
  ]);
  for (const id of ["businessName", "primaryCategory", "teamSize", "years"]) {
    await expect(page.locator(`#${id}`)).toHaveAttribute("aria-invalid", "true");
    const describedBy = await page.locator(`#${id}`).getAttribute("aria-describedby");
    expect(describedBy, id).toContain(`${id}-error`);
    await expect(page.locator(`#${id}-error`)).toBeVisible();
  }
  await summary.getByRole("link", { name: "Choose your team size." }).click();
  await expect(page.locator("#teamSize")).toBeFocused();
  expect(await axe(page)).toEqual([]);

  // Years: blank is not zero, and a decimal is refused, not truncated.
  await fillBusiness(page);
  for (const bad of ["2.5", "-1", "101", "three"]) {
    await page.locator("#years").fill(bad);
    await continueButton(page).click();
    await expect(page.locator("#years-error"), bad).toHaveText("Enter whole years from 0 to 100, without decimals.");
  }
  await page.locator("#years").fill("0");
  await continueButton(page).click();
  await expect(stepHeading(page, "Who should we contact?")).toBeVisible();

  await page.locator("#email").fill("not-an-email");
  await continueButton(page).click();
  await expect(page.getByRole("group", { name: "Items to review" }).getByRole("link")).toHaveCount(5);
  await expect(page.locator("#email-error")).toHaveText("Enter a valid email address.");
  await expect(page.locator("#website")).not.toHaveAttribute("aria-invalid", "true");
});

test("a catalog that cannot be read is reported with a retry, and entries are kept", async ({ page }) => {
  await page.unrouteAll();
  const catalog = await routeCatalog(page, { fail: true });
  await page.goto("/vendors/apply");
  await page.locator("#businessName").fill("Synthetic Lawn Test LLC");
  const failed = page.getByRole("alert").filter({ hasText: "The service list could not be loaded." });
  await expect(failed).toBeVisible();
  catalog.fail = false;
  await failed.getByRole("button", { name: "Try again" }).click();
  await expect(failed).toHaveCount(0);
  await expect(page.locator("#businessName")).toHaveValue("Synthetic Lawn Test LLC");
  await fillBusiness(page);
  await continueButton(page).click();
  await expect(stepHeading(page, "Who should we contact?")).toBeVisible();
});

test("an empty catalog says so and does not let the step pass on Other alone", async ({ page }) => {
  await page.unrouteAll();
  await routeCatalog(page, { services: [] });
  await openServiceAreaStep(page);
  await expect(page.getByRole("status").filter({ hasText: "No services are listed right now." })).toBeVisible();
  await area(page, "Alva").check();
  await service(page, "My business offers an additional service").check();
  await page.locator("#otherServices").fill("Dock repair");
  await continueButton(page).click();
  await expect(page.getByRole("group", { name: "Items to review" })).toContainText("Choose at least one listed service.");
  await expect(stepHeading(page, "Where and how do you serve?")).toBeVisible();
});

test("services: primary category first, search, selected-only, collapse, remove and the Other rule", async ({ page }) => {
  await openServiceAreaStep(page);
  const groups = page.locator("#main-content").getByRole("group").filter({ has: page.getByRole("checkbox") });
  await expect(page.getByRole("group", { name: "Lawn & Landscape" })).toBeVisible();
  const order = await page.locator('[role="group"][aria-label]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label")));
  expect(order.indexOf("Lawn & Landscape")).toBeLessThan(order.indexOf("Cleaning"));
  expect(await groups.count()).toBeGreaterThan(0);

  // Collapsed groups open on demand.
  const cleaningToggle = page.getByRole("group", { name: "Cleaning" }).getByRole("button");
  await expect(cleaningToggle).toHaveAttribute("aria-expanded", "false");
  await cleaningToggle.click();
  await expect(cleaningToggle).toHaveAttribute("aria-expanded", "true");
  await service(page, "Pressure Washing").check();
  await service(page, "Tree Trimming").check();
  const tray = page.getByRole("group", { name: "Selected services" });
  await expect(tray).toContainText("2 of 50 service entries selected");

  // Search narrows the list without touching the selection.
  await page.locator("#service-search").fill("tree");
  await expect(service(page, "Tree Trimming")).toBeChecked();
  await expect(service(page, "Lawn Care")).toHaveCount(0);
  await expect(tray).toContainText("Pressure Washing");
  await page.locator("#service-search").fill("zzzz");
  await expect(page.getByText(/No listed service matches “zzzz”/)).toBeVisible();
  await expect(tray).toContainText("2 of 50 service entries selected");
  await page.locator("#service-search").fill("");

  const selectedOnly = page.getByRole("button", { name: /selected only/i });
  await selectedOnly.click();
  await expect(selectedOnly).toHaveAttribute("aria-pressed", "true");
  await expect(service(page, "Lawn Care")).toHaveCount(0);
  await expect(service(page, "Pressure Washing")).toBeChecked();
  await selectedOnly.click();

  await tray.getByRole("button", { name: "Remove Pressure Washing" }).click();
  await expect(service(page, "Pressure Washing")).not.toBeChecked();
  await tray.getByRole("button", { name: "Remove Tree Trimming" }).click();

  // Other needs a description and never replaces a listed service.
  await area(page, "Cape Coral").check();
  await service(page, "My business offers an additional service").check();
  await continueButton(page).click();
  const summary = page.getByRole("group", { name: "Items to review" });
  await expect(summary.getByRole("link")).toHaveText([
    "Choose at least one listed service. Other adds to your listed services; it does not replace them.",
    "Describe the additional service, or untick the box.",
  ]);
  await page.locator("#otherServices").fill("Lanai rescreening");
  await service(page, "Tree Trimming").check();
  await expect(tray).toContainText("2 of 50 service entries selected");
  expect(await axe(page)).toEqual([]);
  await continueButton(page).click();
  await expect(stepHeading(page, "Credentials & supporting documents")).toBeVisible();
});

test("the 50-entry cap counts Other and stops further ticks", async ({ page }) => {
  await page.unrouteAll();
  const many: Service[] = Array.from({ length: 52 }, (_, index) => ({ id: `svc-${index}`, name: `Synthetic Service ${String(index).padStart(2, "0")}`, category_id: "lawn-landscape" }));
  await routeCatalog(page, { services: many });
  await openServiceAreaStep(page);
  await page.evaluate(() => {
    for (const box of Array.from(document.querySelectorAll<HTMLInputElement>('[role="group"][aria-label="Lawn & Landscape"] input[type="checkbox"]')).slice(0, 49)) box.click();
  });
  const tray = page.getByRole("group", { name: "Selected services" });
  await expect(tray).toContainText("49 of 50 service entries selected");
  await service(page, "My business offers an additional service").check();
  await expect(tray).toContainText("50 of 50 service entries selected");
  await expect(service(page, "Synthetic Service 50")).toBeDisabled();
  await expect(service(page, "Synthetic Service 00")).toBeEnabled();
  await noHorizontalOverflow(page);
});

test("documents: bad files are refused with a reason, good ones stay, nothing is sent before submit", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (request) => { if (/vendor-applications|storage\/v1/.test(request.url())) sent.push(request.url()); });
  await openCredentialsStep(page);
  await expect(page.getByText("0 of 12 selected")).toBeVisible();
  await chooseFiles(page, [{ name: "license.pdf" }]);
  await page.locator("#documentKind").selectOption("insurance");
  await chooseFiles(page, [{ name: "notes.txt", mimeType: "text/plain" }, { name: "policy.png", mimeType: "image/png" }, { name: "empty.pdf", size: 0 }]);
  const refused = page.getByRole("alert").filter({ hasText: "2 documents not added" });
  await expect(refused).toContainText("notes.txt");
  await expect(refused).toContainText("empty.pdf");
  const list = page.getByRole("list", { name: "Selected documents" });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list).toContainText("license.pdf");
  await expect(list.getByRole("listitem").nth(1)).toContainText("Insurance");
  expect(await axe(page)).toEqual([]);

  await chooseFiles(page, Array.from({ length: 11 }, (_, index) => ({ name: `extra-${index}.pdf` })));
  await expect(list.getByRole("listitem")).toHaveCount(12);
  await expect(page.getByText("12 of 12 selected")).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "Document not added" })).toContainText("up to 12 documents");
  await list.getByRole("button", { name: "Remove license.pdf" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(11);
  await page.locator("#licenseNumber").fill("SYN-BTR-1");
  await continueButton(page).click();
  await expect(page.getByText("Selected, not attached yet").first()).toBeVisible();
  expect(sent).toEqual([]);
});

test("review shows what was entered and each Edit returns to review", async ({ page }) => {
  await openReviewStep(page);
  await expect(page.getByText("Synthetic Lawn Test LLC")).toBeVisible();
  await expect(page.getByText("synthetic.vendor@example.test", { exact: false })).toBeVisible();
  await expect(page.getByText("Not provided").first()).toBeVisible();
  await expect(page.getByText("10% standard commission on completed jobs", { exact: false })).toBeVisible();
  await expect(page.getByText(/15% commission/)).toHaveCount(0);
  await page.getByRole("button", { name: "Edit contact" }).click();
  await expect(stepHeading(page, "Who should we contact?")).toBeFocused();
  await page.locator("#phone").fill("239-555-0199");
  await page.getByRole("button", { name: "Return to review" }).click();
  await expect(stepHeading(page, "Review your application")).toBeVisible();
  await expect(page.getByText("239-555-0199")).toBeVisible();
  expect(await axe(page)).toEqual([]);
});

test("one submit interaction sends one request and the unchanged payload", async ({ page }) => {
  const recorded = await routeSubmission(page, {
    create: async (route, body) => { await new Promise((resolve) => setTimeout(resolve, 600)); await route.fulfill({ status: 201, json: created(body) }); },
  });
  await openReviewStep(page);
  await submitButton(page).dblclick();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Submitting…" })).toBeDisabled();
  await expect(receipt(page)).toBeFocused();
  expect(recorded.creates).toHaveLength(1);
  expect(Object.keys(recorded.creates[0]).sort()).toEqual(["application", "documents", "intake"]);
  expect(recorded.creates[0].documents).toEqual([]);
  expect(recorded.creates[0].application).toEqual({
    business_name: "Synthetic Lawn Test LLC", first_name: "Synthetic", last_name: "Vendor", email: "synthetic.vendor@example.test",
    phone: "239-555-0100", address: "1 Synthetic Way, Fort Myers, FL 33901", years_experience: 3, services: ["lawn-mowing"],
    service_areas: "Cape Coral", availability: null, primary_category: "Lawn & Landscape", team_size: "Just me",
    business_description: null, website: null, preferred_contact: "either", credentials: [], other_certification: null,
    additional_notes: null, license_number: "SYN-BTR-1", insurance_policy_number: null,
  });
  expect(recorded.creates[0].intake).toEqual({ trap: "", elapsedMs: expect.any(Number) });
  expect(recorded.uploads).toEqual([]);
  expect(recorded.finalizes).toEqual([]);
  await expect(page.getByText("No documents included")).toBeVisible();
  await expect(page.getByText("Thank you, Synthetic. Your application for Synthetic Lawn Test LLC has been received for review.", { exact: false })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Application progress" })).toHaveCount(0);
  expect(await axe(page)).toEqual([]);
});

for (const [status, error] of [[400, "Enter a valid email address."], [429, "Please wait a moment before trying again."]] as const) {
  test(`a ${status} is a known refusal: nothing saved, entries kept, submit allowed again`, async ({ page }) => {
    const recorded = await routeSubmission(page, {
      create: (route, body, count) => count === 1 ? route.fulfill({ status, json: { error } }) : route.fulfill({ status: 201, json: created(body) }),
    });
    await openReviewStep(page);
    await submitButton(page).click();
    await expect(notSubmitted(page)).toBeFocused();
    await expect(notSubmitted(page)).toContainText(error);
    await expect(notSubmitted(page)).toContainText("Nothing was saved.");
    await expect(page.getByText("Synthetic Lawn Test LLC")).toBeVisible();
    expect(recorded.creates).toHaveLength(1);
    expect(await axe(page)).toEqual([]);
    await expect(submitButton(page)).toBeEnabled();
    await submitButton(page).click();
    await expect(receipt(page)).toBeVisible();
    expect(recorded.creates).toHaveLength(2);
  });
}

const unknownSaves: Array<[string, Parameters<typeof routeSubmission>[1]]> = [
  ["a 500", { create: (route) => route.fulfill({ status: 500, json: { error: "Application could not be saved." } }) }],
  ["a dropped connection", { create: (route) => route.abort("connectionreset") }],
  ["an unreadable 201", { create: (route) => route.fulfill({ status: 201, body: "<html>", contentType: "text/html" }) }],
  ["a 201 without an application id", { create: (route) => route.fulfill({ status: 201, json: { uploads: [] } }) }],
];
for (const [name, options] of unknownSaves) {
  test(`${name} is an unconfirmed save: no failure claim, no second request`, async ({ page }) => {
    const recorded = await routeSubmission(page, options);
    await openReviewStep(page, [{ name: "license.pdf" }]);
    await submitButton(page).click();
    await expect(unconfirmed(page)).toBeFocused();
    await expect(unconfirmed(page)).toContainText("It may have been saved. Keep this page open and do not send a second application.");
    await expect(unconfirmed(page).getByRole("link", { name: /Contact Mercurius for help/ })).toHaveAttribute("href", "/contact");
    await expect(page.getByText(/not submitted|failed|try again/i)).toHaveCount(0);
    await expect(submitButton(page)).toBeDisabled();
    await expect(page.getByRole("button", { name: "Edit contact" })).toBeDisabled();
    await expect(page.getByText("Synthetic Lawn Test LLC")).toBeVisible();
    await submitButton(page).click({ force: true });
    await page.keyboard.press("Enter");
    expect(recorded.creates).toHaveLength(1);
    expect(recorded.uploads).toEqual([]);
    expect(recorded.finalizes).toEqual([]);
    expect(await axe(page)).toEqual([]);
  });
}

test("documents transfer privately after the save and the receipt counts what was confirmed", async ({ page }) => {
  const recorded = await routeSubmission(page);
  await openReviewStep(page, [{ name: "license.pdf" }, { name: "policy.png", mimeType: "image/png" }]);
  await submitButton(page).click();
  await expect(receipt(page)).toBeVisible();
  await expect(page.getByText("2 supporting documents confirmed attached.")).toBeVisible();
  expect(recorded.creates).toHaveLength(1);
  expect(recorded.creates[0].documents).toEqual([
    { clientId: expect.any(String), kind: "license", name: "license.pdf", size: 64, type: "application/pdf" },
    { clientId: expect.any(String), kind: "license", name: "policy.png", size: 64, type: "image/png" },
  ]);
  expect(recorded.uploads).toHaveLength(2);
  expect(recorded.finalizes).toEqual([{ applicationId: APPLICATION_ID, finalizeToken: "synthetic-finalize-token", paths: ["applications/synthetic/0.pdf", "applications/synthetic/1.pdf"] }]);
  // Neither the private path nor a token is shown.
  await expect(page.locator("body")).not.toContainText(/applications\/synthetic|synthetic-token|synthetic-finalize-token/);
});

const afterSave: Array<[string, Parameters<typeof routeSubmission>[1], string, number]> = [
  ["one transfer fails", { upload: (route, index) => index === 0 ? route.fulfill({ status: 500, json: { message: "x" } }) : route.fulfill({ status: 200, json: { Key: "k" } }) }, "1 of 2 selected documents confirmed attached.", 1],
  ["every transfer fails", { upload: (route) => route.abort("failed") }, "0 of 2 selected documents confirmed attached.", 0],
  ["finalization fails", { finalize: (route) => route.fulfill({ status: 500, json: { error: "x" } }) }, "0 of 2 selected documents confirmed attached.", 1],
  ["finalization is refused", { finalize: (route) => route.fulfill({ status: 403, json: { error: "x" } }) }, "0 of 2 selected documents confirmed attached.", 1],
  ["finalization drops", { finalize: (route) => route.abort("connectionreset") }, "0 of 2 selected documents confirmed attached.", 1],
  ["finalization confirms fewer", { finalize: (route) => route.fulfill({ status: 200, json: { applicationId: APPLICATION_ID, documentPaths: [], attachedCount: 1 } }) }, "1 of 2 selected documents confirmed attached.", 1],
  ["upload instructions are missing", { create: (route) => route.fulfill({ status: 201, json: { applicationId: APPLICATION_ID, uploads: [], finalizeToken: null, uploadWarning: "x" } }) }, "0 of 2 selected documents confirmed attached.", 0],
];
for (const [name, options, sentence, finalizes] of afterSave) {
  test(`after a confirmed save, "${name}" still ends in a receipt with the confirmed count`, async ({ page }) => {
    const recorded = await routeSubmission(page, options);
    await openReviewStep(page, [{ name: "license.pdf" }, { name: "insurance.pdf" }]);
    await submitButton(page).click();
    await expect(receipt(page)).toBeVisible();
    await expect(page.getByText("Application received; document issue")).toBeVisible();
    await expect(page.getByText(sentence, { exact: false })).toBeVisible();
    await expect(page.getByText("Do not send a duplicate application.", { exact: false })).toBeVisible();
    await expect(page.getByText(/not submitted/i)).toHaveCount(0);
    expect(recorded.creates).toHaveLength(1);
    expect(recorded.finalizes).toHaveLength(finalizes);
    expect(await axe(page)).toEqual([]);
  });
}

test("a service retired before submit is refused, marked and must be removed", async ({ page }) => {
  await page.unrouteAll();
  const catalog = await routeCatalog(page);
  const recorded = await routeSubmission(page, {
    create: (route, body, count) => count === 1
      ? route.fulfill({ status: 400, json: { error: "A selected service is no longer available. Refresh the page and choose again." } })
      : route.fulfill({ status: 201, json: created(body) }),
  });
  await openServiceAreaStep(page);
  await area(page, "Estero").check();
  await service(page, "Lawn Care").check();
  await service(page, "Tree Trimming").check();
  await continueButton(page).click();
  await page.locator("#licenseNumber").fill("SYN-BTR-1");
  await continueButton(page).click();
  catalog.services = services.filter(({ id }) => id !== "tree-trimming");
  await submitButton(page).click();
  await expect(notSubmitted(page)).toContainText("A selected service is no longer available.");
  await page.getByRole("button", { name: "Edit service area and services" }).click();
  const tray = page.getByRole("group", { name: "Selected services" });
  await expect(tray).toContainText("Tree Trimming · No longer listed");
  await page.getByRole("button", { name: "Return to review" }).click();
  await expect(page.getByRole("group", { name: "Items to review" })).toContainText("One selected service is no longer listed. Remove it to continue.");
  await tray.getByRole("button", { name: /Remove Tree Trimming/ }).click();
  await page.getByRole("button", { name: "Return to review" }).click();
  await submitButton(page).click();
  await expect(receipt(page)).toBeVisible();
  expect(recorded.creates[1].application.services).toEqual(["lawn-mowing"]);
});

test("leaving with entries asks first; nothing is kept in browser storage; a receipt leaves freely", async ({ page }) => {
  await routeSubmission(page);
  await page.goto("/vendors/apply");
  // Untouched: no question.
  await page.getByRole("banner").getByRole("link", { name: "For Vendors" }).click();
  await expect(page).toHaveURL(/\/vendors$/);
  await page.goto("/vendors/apply");
  await fillBusiness(page);
  await page.getByRole("banner").getByRole("link", { name: "For Vendors" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Leave this application?" });
  await expect(dialog).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await dialog.getByRole("button", { name: "Stay on this page" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("#businessName")).toHaveValue("Synthetic Lawn Test LLC");
  const stored = await page.evaluate(async () => JSON.stringify([
    Object.entries(localStorage), Object.entries(sessionStorage), (await indexedDB.databases()).map(({ name }) => name), document.cookie,
  ]));
  expect(stored).not.toMatch(/Synthetic Lawn|Lawn & Landscape|vendor-application/i);
  await page.reload();
  await expect(page.locator("#businessName")).toHaveValue("");

  await openReviewStep(page);
  await submitButton(page).click();
  await expect(receipt(page)).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "For Vendors" }).click();
  await expect(page).toHaveURL(/\/vendors$/);
});

test("leaving through the dialog goes where the link pointed", async ({ page }) => {
  await page.goto("/vendors/apply");
  await fillBusiness(page);
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy policy" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Leave page" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
});

// Controls a person presses or types into; inline text links inside sentences are exempt.
async function smallTargets(page: Page) {
  return page.evaluate(() => {
    const controls = Array.from(document.querySelectorAll<HTMLElement>(
      "header a, footer a, footer button, main button, main select, main textarea, main input:not([type=checkbox]):not([type=file]):not([tabindex='-1']), main label:has(input[type=checkbox]), main a",
    ));
    return controls.filter((element) => {
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return false;
      return box.height < 43.5 || box.width < 43.5;
    }).map((element) => `${element.tagName} "${(element.textContent ?? "").trim().slice(0, 40)}" ${Math.round(element.getBoundingClientRect().width)}x${Math.round(element.getBoundingClientRect().height)}`);
  });
}

for (const width of [320, 390, 768, 1440]) {
  test(`${width}px: every step and the receipt reflow, pass axe and keep 44px targets`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 900 });
    await routeSubmission(page);
    const check = async (label: string) => {
      await noHorizontalOverflow(page);
      expect(await axe(page), label).toEqual([]);
      expect(await smallTargets(page), label).toEqual([]);
    };
    await page.goto("/vendors/apply");
    const progress = page.getByRole("navigation", { name: "Application progress" });
    if (width >= 1024) await expect(progress.getByText("Service area", { exact: false }).first()).toBeVisible();
    else await expect(progress.getByText("Step 1 of 5")).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Application help" }).getByRole("heading", { name: "Need assistance?" })).toBeVisible();
    await check("business");
    await fillBusiness(page);
    await page.locator("#businessName").fill("Synthetic Lawn, Landscape, Irrigation & Exterior Property Maintenance Services of Southwest Florida LLC");
    await continueButton(page).click();
    await fillContact(page);
    await page.locator("#email").fill("a-very-long-synthetic-mailbox-name-for-wrapping-checks@a-long-synthetic-domain-name.example.test");
    await check("contact");
    await continueButton(page).click();
    for (const name of ["Cape Coral", "Sanibel / Captiva", "North Fort Myers"]) await area(page, name).check();
    await service(page, "Lawn Care").check();
    await service(page, "Tree Trimming").check();
    await service(page, "My business offers an additional service").check();
    await page.locator("#otherServices").fill("Screen enclosure rescreening and lanai door hardware replacement for waterfront homes");
    await check("services");
    await continueButton(page).click();
    await page.locator("#licenseNumber").fill("SYN-BTR-1");
    await service(page, "Other certification").check();
    await page.locator("#otherCertification").fill("Synthetic certification");
    await chooseFiles(page, [{ name: "a-very-long-synthetic-document-file-name-used-to-check-wrapping-at-narrow-widths-2026-renewal-copy.pdf" }, { name: "notes.txt", mimeType: "text/plain" }]);
    await check("credentials");
    await continueButton(page).click();
    await expect(stepHeading(page, "Review your application")).toBeVisible();
    await check("review");
    await submitButton(page).click();
    await expect(receipt(page)).toBeVisible();
    await check("receipt");
  });
}

test("reduced motion: nothing on the route animates", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/vendors/apply");
  await fillBusiness(page);
  await continueButton(page).click();
  const running = await page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === "running" && (animation.effect?.getTiming().duration as number) > 50).length);
  expect(running).toBe(0);
});

test("keyboard: the first step can be completed without a pointer", async ({ page }) => {
  await page.goto("/vendors/apply");
  await expect(page.locator("#primaryCategory option")).toHaveCount(3);
  await page.locator("#businessName").focus();
  await page.keyboard.type("Synthetic Lawn Test LLC");
  await page.keyboard.press("Tab");
  await expect(page.locator("#primaryCategory")).toBeFocused();
  await page.locator("#primaryCategory").selectOption("Cleaning");
  await page.keyboard.press("Tab");
  await expect(page.locator("#teamSize")).toBeFocused();
  await page.locator("#teamSize").selectOption("2–5");
  await page.keyboard.press("Tab");
  await page.keyboard.type("7");
  await page.keyboard.press("Tab");
  await expect(page.locator("#businessDescription")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(continueButton(page)).toBeFocused();
  const outline = await continueButton(page).evaluate((element) => getComputedStyle(element).outlineStyle + getComputedStyle(element).boxShadow);
  expect(outline).not.toBe("nonenone");
  await page.keyboard.press("Enter");
  await expect(stepHeading(page, "Who should we contact?")).toBeFocused();
});
