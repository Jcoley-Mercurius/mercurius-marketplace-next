import { expect, test } from "@playwright/test";

// TRACE-213: light-theme pages that render the public header sit on pure white (MDS 3.4).
// Pages without it keep the site's own surface tokens.
const WHITE = "rgb(255, 255, 255)";
const publicRoutes = ["/", "/homeowners", "/vendors", "/providers", "/services", "/pricing", "/how-it-works", "/early-access", "/plan-builder", "/contact", "/faq", "/terms", "/privacy", "/vendors/apply", "/reschedule-policy"];

for (const path of publicRoutes) {
  test(`${path} sits on pure white`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("header[data-public-header]")).toHaveCount(1);
    const surfaces = await page.evaluate(() => {
      // Resolve each token through a probe element, so the comparison does not depend on how the
      // stylesheet happens to spell white.
      const token = (name: string) => {
        const probe = document.createElement("div");
        probe.style.background = `var(${name})`;
        document.body.append(probe);
        const colour = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return colour;
      };
      return {
        body: getComputedStyle(document.body).backgroundColor,
        footer: getComputedStyle(document.querySelector("footer")!).backgroundColor,
        tokens: ["--color-background", "--color-card", "--color-cream", "--surface-band-cream", "--surface-band-gray", "--surface-band-mint", "--surface-band-slate"].map(token),
      };
    });
    expect(surfaces.body).toBe(WHITE);
    expect(surfaces.footer).toBe(WHITE);
    expect(new Set(surfaces.tokens)).toEqual(new Set([WHITE]));
  });
}

test("a page without the public header keeps the site surface tokens", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator("header[data-public-header]")).toHaveCount(0);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe(WHITE);
});
