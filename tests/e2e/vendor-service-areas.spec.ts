// TRACE-105 (R0.5): the vendor application offers Lee County service areas only (CFG-001, DEC-2026-021).
// TRACE-216: the same rules, exercised through the A+ application (checkboxes, inline errors).
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  area, continueButton, fillBusiness, fillContact, leeCounty, noHorizontalOverflow, openServiceAreaStep,
  routeCatalog, service, stepHeading, submitButton, wcag,
} from "./vendor-application.helpers";

test.beforeEach(async ({ page }) => { await routeCatalog(page); });

for (const width of [320, 1440]) {
  test(`service area step lists Lee County only at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openServiceAreaStep(page);
    await expect(page.getByText("Choose the Lee County communities and listed services your business can actually provide.")).toBeVisible();
    const areas = page.getByRole("group", { name: /^Service areas/ });
    expect(await areas.getByRole("checkbox").evaluateAll((boxes) => boxes.map((box) => box.closest("label")?.textContent?.trim()))).toEqual(leeCounty);
    for (const outside of ["Naples", "Punta Gorda"]) await expect(page.getByRole("checkbox", { name: outside, exact: true })).toHaveCount(0);
    expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
    await noHorizontalOverflow(page);
  });
}

test("selected Lee County areas reach review and the submission payload", async ({ page }) => {
  let submitted: Record<string, unknown> | undefined;
  await page.route("**/api/vendor-applications", async (route) => {
    submitted = route.request().postDataJSON()?.application;
    await route.fulfill({ status: 400, json: { error: "Synthetic stop before persistence." } });
  });
  await openServiceAreaStep(page);
  await area(page, "Cape Coral").check();
  await area(page, "Pine Island").check();
  await service(page, "Lawn Care").check();
  await continueButton(page).click();
  await page.locator("#licenseNumber").fill("SYN-BTR-1");
  await page.locator("#insuranceNumber").fill("SYN-POL-1");
  await continueButton(page).click();
  await expect(page.getByText("Cape Coral, Pine Island")).toBeVisible();
  // DEC-2026-067: the pilot standard commission and its worked example.
  await expect(page.getByText("Free to join, no setup fee. 10% standard commission on completed jobs. Example: $100 service subtotal → $10 commission and $90 to you before any separate deductions. Tips are yours in full.", { exact: false })).toBeVisible();
  await expect(page.getByText(/15% commission/)).toHaveCount(0);
  await submitButton(page).click();
  await expect.poll(() => submitted?.service_areas).toBe("Cape Coral, Pine Island");
  expect(submitted?.insurance_policy_number).toBe("SYN-POL-1");
});

test("services come from the catalog, primary category first, with a described Other", async ({ page }) => {
  let submitted: Record<string, unknown> | undefined;
  await page.route("**/api/vendor-applications", async (route) => {
    submitted = route.request().postDataJSON()?.application;
    await route.fulfill({ status: 400, json: { error: "Synthetic stop before persistence." } });
  });
  await openServiceAreaStep(page);
  await area(page, "Cape Coral").check();
  const order = await page.locator('[role="group"][aria-label]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label")));
  expect(order.filter((name) => name === "Lawn & Landscape" || name === "Cleaning")).toEqual(["Lawn & Landscape", "Cleaning"]);

  // Other alone does not satisfy the step.
  await service(page, "My business offers an additional service").check();
  await page.locator("#otherServices").fill("Lanai rescreening");
  await continueButton(page).click();
  await expect(page.getByRole("group", { name: "Items to review" })).toContainText("Choose at least one listed service. Other adds to your listed services; it does not replace them.");

  await service(page, "Tree Trimming").check();
  await expect(service(page, "Tree Trimming")).toBeChecked();
  expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
  await continueButton(page).click();
  await page.locator("#licenseNumber").fill("SYN-BTR-1");
  await continueButton(page).click();
  await expect(page.getByText("Tree Trimming", { exact: true })).toBeVisible();
  await expect(page.getByText("Lanai rescreening")).toBeVisible();
  await submitButton(page).click();
  await expect.poll(() => submitted?.services).toEqual(["tree-trimming", "Other: Lanai rescreening"]);
  expect(submitted?.primary_category).toBe("Lawn & Landscape");
});

// TRACE-105 (owner decision 2026-10-14): required fields block each step; documents do not.
test("required contact, area and license fields block the steps; insurance and documents stay optional", async ({ page }) => {
  let submitted: Record<string, unknown> | undefined;
  let body: Record<string, unknown> | undefined;
  await page.route("**/api/vendor-applications", async (route) => {
    body = route.request().postDataJSON();
    submitted = body?.application as Record<string, unknown>;
    await route.fulfill({ status: 400, json: { error: "Synthetic stop before persistence." } });
  });
  await page.goto("/vendors/apply");
  await fillBusiness(page);
  await continueButton(page).click();

  await fillContact(page);
  await page.locator("#lastName").fill("");
  await page.locator("#address").fill("");
  await continueButton(page).click();
  const summary = page.getByRole("group", { name: "Items to review" });
  await expect(summary.getByRole("link")).toHaveText(["Enter your last name.", "Enter your business address."]);
  await expect(stepHeading(page, "Who should we contact?")).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
  await page.locator("#lastName").fill("Vendor");
  await page.locator("#address").fill("1 Synthetic Way, Fort Myers, FL 33901");
  await continueButton(page).click();

  await service(page, "Lawn Care").check();
  await continueButton(page).click();
  await expect(summary.getByRole("link")).toHaveText(["Select at least one service area."]);
  await area(page, "Fort Myers").check();
  await continueButton(page).click();

  await expect(stepHeading(page, "Credentials & supporting documents")).toBeVisible();
  await continueButton(page).click();
  await expect(page.locator("#licenseNumber-error")).toHaveText("Enter your license or business tax receipt number.");
  await page.locator("#licenseNumber").fill("SYN-BTR-1");
  expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
  await continueButton(page).click();

  await expect(page.getByText("1 Synthetic Way, Fort Myers, FL 33901")).toBeVisible();
  await submitButton(page).click();
  await expect.poll(() => submitted?.address).toBe("1 Synthetic Way, Fort Myers, FL 33901");
  expect(submitted).toMatchObject({ last_name: "Vendor", service_areas: "Fort Myers", license_number: "SYN-BTR-1", insurance_policy_number: null });
  expect(body?.documents ?? []).toEqual([]);
});
