// Prototype walkthrough captures: one quote-only service, one document action, one
// listing-state change, and a tile opening its queue.
export async function walkthroughs({ open, shot }) {
  // 1. Quote-only service (in-review, quote-only business).
  {
    const { context, page } = await open("review", 1440, "/vendor/profile");
    await page.getByRole("button", { name: /^Roof replacement/ }).click();
    await shot(page, "walk-1a-quote-only-service-desktop", false);
    await context.close();
  }
  {
    const { context, page } = await open("review", 390, "/vendor/profile");
    await shot(page, "walk-1b-quote-only-status-phone", false);
    await page.getByRole("button", { name: "Preview homeowner view" }).click();
    await page.getByRole("dialog", { name: "Homeowner preview" }).waitFor();
    await page.waitForTimeout(400);
    await shot(page, "walk-1c-quote-only-preview-phone", false);
    await context.close();
  }
  // 2. Document action (listed business, insurance renewal due).
  {
    const { context, page } = await open("listed", 1440, "/vendor");
    await page.getByRole("button", { name: "Open tax form" }).click();
    const tax = page.getByRole("dialog", { name: "Tax form (W-9)" });
    await tax.getByLabel("Use sample-completed-w9.pdf").check();
    await shot(page, "walk-2a-tax-form-sample-desktop", false);
    await tax.getByRole("button", { name: "Submit sample" }).click();
    await page.getByRole("button", { name: "View signed copy" }).click();
    const agreement = page.getByRole("dialog", { name: "Vendor agreement" });
    await agreement.getByRole("button", { name: "Preview signing flow" }).click();
    const signing = page.getByRole("dialog", { name: "Review and sign the vendor agreement" });
    await signing.getByRole("button", { name: "Fill sample details" }).click();
    await signing.getByLabel("I reviewed the sample agreement").check();
    await shot(page, "walk-2b-agreement-signing-sample-desktop", false);
    await signing.getByRole("button", { name: "Sign sample agreement" }).click();
    await page.locator("#overview-documents").scrollIntoViewIfNeeded();
    await shot(page, "walk-2c-documents-after-sample-desktop", false);
    await page.locator("#needs-attention").scrollIntoViewIfNeeded();
    await page.getByRole("region", { name: "Needs attention" }).getByRole("link", { name: "Upload renewed documents" }).click();
    await page.waitForURL(/\/vendor\/compliance/);
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    await page.waitForLoadState("networkidle");
    await shot(page, "walk-2d-upload-renewal-existing-flow-desktop", false);
    await context.close();
  }
  {
    const { context, page } = await open("listed", 390, "/vendor");
    await shot(page, "walk-2e-document-action-first-screen-phone", false);
    await context.close();
  }
  // 3. Listing-state change: not listed (in review) against publicly listed.
  for (const [scenario, name] of [["review", "walk-3a-listing-in-review"], ["listed", "walk-3b-listing-public"]]) {
    const { context, page } = await open(scenario, 1440, "/vendor/profile");
    await shot(page, `${name}-status-desktop`, false);
    if (scenario === "listed") await page.getByRole("button", { name: "Last saved", exact: true }).click();
    await page.locator("#profile-share").scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await shot(page, `${name}-sharing-desktop`, false);
    await context.close();
  }
  // 4. A tile opens its queue with the same count.
  {
    const { context, page } = await open("listed", 1440, "/vendor");
    await page.getByRole("link", { name: /^Closed work: 3/ }).click();
    await page.waitForURL(/queue=closed/);
    await page.getByRole("tab", { name: /Closed work/ }).waitFor();
    await page.waitForLoadState("networkidle");
    await shot(page, "walk-4-closed-work-queue-desktop", false);
    await context.close();
  }
  // 5. Offers queue membership against offers the vendor can answer (TRACE-166 correction 1).
  for (const [scenario, name] of [["preparing", "walk-5a-offers-one-open-one-preparing"], ["stale", "walk-5b-offers-none-answerable"]]) {
    for (const [device, width] of [["desktop", 1440], ["phone", 390]]) {
      const { context, page } = await open(scenario, width, "/vendor");
      await shot(page, `${name}-${device}`, false);
      await context.close();
    }
    const { context, page } = await open(scenario, 1440, "/vendor/jobs?queue=offers");
    await page.getByRole("tab", { name: /Offers/ }).waitFor();
    await shot(page, `${name}-queue-desktop`, true);
    await context.close();
  }
  // 6. Compliance warnings (correction 2): lapsed evidence with a payout hold, and a failed read.
  for (const [device, width] of [["desktop", 1440], ["phone", 390]]) {
    const { context, page } = await open("lapsed", width, "/vendor");
    await shot(page, `walk-6a-lapsed-payout-hold-overview-${device}`, false);
    await context.close();
  }
  {
    const { context, page } = await open("lapsed", 1440, "/vendor/earnings");
    await shot(page, "walk-6b-lapsed-notice-other-pages-desktop", false);
    await context.close();
  }
  {
    const { context, page } = await open("docsfail", 1440, "/vendor");
    await shot(page, "walk-6c-compliance-read-failed-desktop", true);
    await context.close();
  }
  // 7. Marketing Tools follows the confirmed listing (correction 3).
  for (const [scenario, name] of [["review", "walk-7a-marketing-not-listed"], ["listed", "walk-7b-marketing-listed"]]) {
    const { context, page } = await open(scenario, 1440, "/vendor/marketing");
    await shot(page, `${name}-desktop`, false);
    await context.close();
  }
}
