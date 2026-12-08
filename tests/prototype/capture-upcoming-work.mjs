// Prototype review capture for the Upcoming work panel (TRACE-167). Not a test gate.
//   node tests/prototype/capture-upcoming-work.mjs <outDir>
// Expects the vendor prototype fixture on 55831 and `next start` on 3103.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const [outDir = "prototype-review/upcoming-work"] = process.argv.slice(2);
const APP = "http://127.0.0.1:3103";
const FIXTURE = "http://127.0.0.1:55831";
mkdirSync(outDir, { recursive: true });

function session() {
  const id = "00000000-0000-4000-8000-000000000004";
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const encoded = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encoded({ alg: "HS256", typ: "JWT" })}.${encoded({ sub: id, aud: "authenticated", role: "authenticated", exp: expires, fixture: "mds-only", testRole: "vendor" })}.synthetic-signature`;
  const value = { access_token: token, refresh_token: "mds-fixture-only", token_type: "bearer", expires_at: expires, expires_in: 3600, user: { id, aud: "authenticated", role: "authenticated", email: "vendor@example.invalid" } };
  return { name: "sb-127-auth-token", value: `base64-${encoded(value)}`, url: APP, sameSite: "Lax" };
}

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const report = [];
for (const scenario of ["booked", "quiet"]) {
  for (const [device, width] of [["desktop", 1440], ["phone", 390]]) {
    await fetch(`${FIXTURE}/__scenario`, { method: "POST", body: JSON.stringify({ name: scenario }) });
    const context = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
    await context.addCookies([session()]);
    await context.addInitScript(() => localStorage.setItem("theme", "light"));
    const page = await context.newPage();
    await page.route("**/*", route => [APP, FIXTURE].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
    await page.goto(`${APP}/vendor`);
    await page.getByRole("region", { name: "Upcoming work" }).waitFor();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(400);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.screenshot({ path: `${outDir}/upcoming-${scenario}-${device}.png`, fullPage: true });
    await page.getByRole("region", { name: "Work right now" }).screenshot({ path: `${outDir}/upcoming-${scenario}-${device}-section.png` });
    report.push({ scenario, device, overflow });
    await context.close();
  }
}
await browser.close();
console.log(JSON.stringify(report));
