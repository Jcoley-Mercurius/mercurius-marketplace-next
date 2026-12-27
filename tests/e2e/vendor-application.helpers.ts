// TRACE-216: shared steps for the /vendors/apply browser tests. Every catalog, application,
// storage and finalize request is answered here in the browser; nothing is written anywhere.
import { expect, type Page, type Route } from "@playwright/test";

export const wcag = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
export const APPLICATION_ID = "11111111-2222-4333-8444-555555555555";
export const leeCounty = [
  "Cape Coral", "Fort Myers", "Fort Myers Beach", "North Fort Myers", "Estero", "Lehigh Acres",
  "Bonita Springs", "Sanibel / Captiva", "Pine Island", "Alva", "Boca Grande",
];
export type Service = { id: string; name: string; category_id: string };
export const categories = [{ id: "cleaning", name: "Cleaning" }, { id: "lawn-landscape", name: "Lawn & Landscape" }];
export const services: Service[] = [
  { id: "pressure-washing", name: "Pressure Washing", category_id: "cleaning" },
  { id: "house-cleaning", name: "House Cleaning", category_id: "cleaning" },
  { id: "lawn-mowing", name: "Lawn Care", category_id: "lawn-landscape" },
  { id: "tree-trimming", name: "Tree Trimming", category_id: "lawn-landscape" },
];

/** A synthetic catalog; `state` can be changed between requests. */
export async function routeCatalog(page: Page, state: { services?: Service[]; fail?: boolean; categories?: typeof categories } = {}) {
  await page.route(/\/rest\/v1\/service_categories/, (route) => state.fail
    ? route.fulfill({ status: 500, json: { message: "Synthetic outage" } }) : route.fulfill({ json: state.categories ?? categories }));
  await page.route(/\/rest\/v1\/services_catalog/, (route) => state.fail
    ? route.fulfill({ status: 500, json: { message: "Synthetic outage" } }) : route.fulfill({ json: state.services ?? services }));
  return state;
}

export type CreateBody = { application: Record<string, unknown>; documents: Array<{ clientId: string }>; intake: unknown };
export type FinalizeBody = { applicationId: string; finalizeToken: string; paths: string[] };
export type Recorded = { creates: CreateBody[]; uploads: string[]; finalizes: FinalizeBody[] };

/**
 * Answers the application, storage and finalize routes and records what was sent.
 * `create` decides the first route's answer; by default a 201 with one upload per document.
 */
export async function routeSubmission(page: Page, options: {
  create?: (route: Route, body: CreateBody, count: number) => Promise<void> | void;
  upload?: (route: Route, index: number) => Promise<void> | void;
  finalize?: (route: Route, body: FinalizeBody) => Promise<void> | void;
} = {}) {
  const recorded: Recorded = { creates: [], uploads: [], finalizes: [] };
  await page.route("**/api/vendor-applications", async (route) => {
    const body = route.request().postDataJSON();
    recorded.creates.push(body);
    if (options.create) return options.create(route, body, recorded.creates.length);
    await route.fulfill({ status: 201, json: created(body) });
  });
  await page.route(/\/storage\/v1\/object\/upload\/sign\//, async (route) => {
    recorded.uploads.push(new URL(route.request().url()).pathname);
    if (options.upload) return options.upload(route, recorded.uploads.length - 1);
    await route.fulfill({ status: 200, json: { Key: "synthetic" } });
  });
  await page.route("**/api/vendor-applications/documents", async (route) => {
    const body = route.request().postDataJSON();
    recorded.finalizes.push(body);
    if (options.finalize) return options.finalize(route, body);
    await route.fulfill({ status: 200, json: { applicationId: APPLICATION_ID, documentPaths: body.paths, attachedCount: body.paths.length } });
  });
  return recorded;
}

export function created(body: CreateBody) {
  const documents = body.documents ?? [];
  return {
    applicationId: APPLICATION_ID,
    uploads: documents.map(({ clientId }, index) => ({ clientId, path: `applications/synthetic/${index}.pdf`, token: `synthetic-token-${index}` })),
    finalizeToken: documents.length > 0 ? "synthetic-finalize-token" : null,
    uploadWarning: null,
  };
}

export const continueButton = (page: Page) => page.getByRole("button", { name: "Continue", exact: true });
export const submitButton = (page: Page) => page.getByRole("button", { name: "Submit application" });
export const stepHeading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
export const area = (page: Page, name: string) => page.getByRole("group", { name: /^Service areas/ }).getByRole("checkbox", { name, exact: true });
export const service = (page: Page, name: string) => page.getByRole("checkbox", { name, exact: true });

export async function fillBusiness(page: Page) {
  await expect(page.locator("#primaryCategory option", { hasText: "Lawn & Landscape" })).toBeAttached();
  await page.locator("#businessName").fill("Synthetic Lawn Test LLC");
  await page.locator("#primaryCategory").selectOption("Lawn & Landscape");
  await page.locator("#teamSize").selectOption("Just me");
  await page.locator("#years").fill("3");
}
export async function fillContact(page: Page) {
  await page.locator("#firstName").fill("Synthetic");
  await page.locator("#lastName").fill("Vendor");
  await page.locator("#email").fill("Synthetic.Vendor@example.test");
  await page.locator("#phone").fill("239-555-0100");
  await page.locator("#address").fill("1 Synthetic Way, Fort Myers, FL 33901");
}

export async function openContactStep(page: Page) {
  await page.goto("/vendors/apply");
  await fillBusiness(page);
  await continueButton(page).click();
  await expect(stepHeading(page, "Who should we contact?")).toBeVisible();
}
export async function openServiceAreaStep(page: Page) {
  await openContactStep(page);
  await fillContact(page);
  await continueButton(page).click();
  await expect(stepHeading(page, "Where and how do you serve?")).toBeVisible();
}
export async function openCredentialsStep(page: Page) {
  await openServiceAreaStep(page);
  await area(page, "Cape Coral").check();
  await service(page, "Lawn Care").check();
  await continueButton(page).click();
  await expect(stepHeading(page, "Credentials & supporting documents")).toBeVisible();
}
export async function openReviewStep(page: Page, documents: Array<{ name: string; mimeType?: string }> = []) {
  await openCredentialsStep(page);
  await page.locator("#licenseNumber").fill("SYN-BTR-1");
  if (documents.length > 0) await chooseFiles(page, documents);
  await continueButton(page).click();
  await expect(stepHeading(page, "Review your application")).toBeVisible();
}

export async function chooseFiles(page: Page, files: Array<{ name: string; mimeType?: string; size?: number }>) {
  await page.locator("input[data-document-input]").setInputFiles(files.map(({ name, mimeType = "application/pdf", size = 64 }) => ({
    name, mimeType, buffer: Buffer.alloc(size, "s"),
  })));
}

export async function noHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}
