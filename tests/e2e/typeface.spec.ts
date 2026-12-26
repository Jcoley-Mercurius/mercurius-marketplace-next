import { test, expect, type Page } from "@playwright/test";
import { syntheticSession } from "../fixtures/browser-session";

// TRACE-216: Geist is the approved product and marketing family (MDS 3.2). The font file was
// downloaded on every page but never applied, because the theme read its variable from :root
// while the variable was set on <body>. Synthetic fixtures only.
const publicRoutes = ["/", "/homeowners", "/vendors", "/providers", "/services", "/pricing", "/how-it-works", "/early-access", "/plan-builder", "/contact", "/faq", "/terms", "/privacy", "/login"];

const families = (page: Page) => page.evaluate(() => {
  const family = (node: Element | null) => (node ? getComputedStyle(node).fontFamily : "");
  return {
    variable: getComputedStyle(document.documentElement).getPropertyValue("--font-geist-sans").trim(),
    html: family(document.documentElement), body: family(document.body), heading: family(document.querySelector("h1")),
    link: family(document.querySelector("a")), button: family(document.querySelector("button")),
  };
});

for (const path of publicRoutes) {
  test(`${path} renders its text in Geist`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    const found = await families(page);
    expect(found.variable).toContain("GeistSans");
    for (const [part, family] of Object.entries(found).filter(([part, family]) => part !== "variable" && family)) expect(family, part).toMatch(/^"?GeistSans/);
    // The face is in use, not only named: the browser loaded it for the text on screen.
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => [...document.fonts].some((face) => /GeistSans/.test(face.family) && face.status === "loaded"))).toBe(true);
  });
}

for (const [role, path] of [["homeowner", "/dashboard"], ["vendor", "/vendor"], ["admin", "/admin"]] as const) {
  test(`the ${role} portal uses the same family`, async ({ page }) => {
    await syntheticSession(page.context(), role);
    await page.goto(path);
    await expect(page.locator("body")).toBeVisible();
    expect((await families(page)).body).toMatch(/^"?GeistSans/);
  });
}

test("fixed-width text keeps a fixed-width family", async ({ page }) => {
  await page.goto("/");
  const mono = await page.evaluate(() => {
    const probe = document.createElement("code");
    document.body.append(probe);
    const family = getComputedStyle(probe).fontFamily;
    probe.remove();
    return family;
  });
  expect(mono).toMatch(/mono/i);
});
