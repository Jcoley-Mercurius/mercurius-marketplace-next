// TRACE-170 (Phase 8 S3b): a watcher for report-only Content Security Policy violations, shared by
// the default browser lane, the analytics lane and the error-reporting lane.
//
// It is installed on a browser context, so every page, every navigation and every same-origin
// frame in that context reports into the same lists. Two sources are kept: the
// `securitypolicyviolation` event (structured) and Chromium's console report (which also covers
// violations the event does not reach, such as those raised inside a worker).
//
// A test may declare an expected violation (`allow`). Every declared one must then be seen, so an
// expectation that stops being true is reported rather than silently kept.
import { expect, type BrowserContext } from "@playwright/test";

export type CspViolation = { directive: string; blocked: string; disposition: string; source: string; page: string };

export type CspAllowance = Readonly<{
  /** `effectiveDirective` of the event, e.g. "media-src". */
  directive: string;
  /** `blockedURI` of the event: exact, or a pattern. */
  blocked: string | RegExp;
  /** The matching Chromium console report. */
  console: RegExp;
  /** Why the violation is expected; shown when it is not seen. */
  why: string;
}>;

export type CspWatcher = { violations: CspViolation[]; console: string[]; allowed: CspAllowance[] };

const BINDING = "__mercuriusCspViolation";

export async function watchCsp(context: BrowserContext): Promise<CspWatcher> {
  const watcher: CspWatcher = { violations: [], console: [], allowed: [] };
  await context.exposeBinding(BINDING, ({ frame }, violation: Omit<CspViolation, "page">) => {
    let page = "";
    try { page = new URL(frame.url()).pathname; } catch { /* a frame without a URL */ }
    watcher.violations.push({ ...violation, page });
  });
  await context.addInitScript((binding) => {
    document.addEventListener("securitypolicyviolation", (event) => {
      const report = (window as unknown as Record<string, (value: unknown) => Promise<void>>)[binding];
      void report?.({ directive: event.effectiveDirective, blocked: event.blockedURI, disposition: event.disposition, source: event.sourceFile });
    });
  }, BINDING);
  context.on("console", (message) => {
    if (/Content Security Policy/i.test(message.text())) watcher.console.push(message.text());
  });
  return watcher;
}

const matches = (allowance: CspAllowance, violation: CspViolation) =>
  allowance.directive === violation.directive
  && (typeof allowance.blocked === "string" ? allowance.blocked === violation.blocked : allowance.blocked.test(violation.blocked));

/**
 * Every violation was reported, not enforced; none is outside the allowances; every allowance was
 * seen. Call after the page has settled: a violation reaches the test asynchronously, so a declared
 * one is waited for (up to `timeout`) before anything is asserted.
 */
export async function expectOnlyAllowedCsp(watcher: CspWatcher, timeout = 5_000) {
  const allSeen = () => watcher.allowed.every((allowance) => watcher.violations.some((violation) => matches(allowance, violation)));
  for (const end = Date.now() + timeout; !allSeen() && Date.now() < end;) await new Promise((resolve) => setTimeout(resolve, 100));
  for (const violation of watcher.violations) expect(violation.disposition, JSON.stringify(violation)).toBe("report");
  expect(watcher.violations.filter((violation) => !watcher.allowed.some((allowance) => matches(allowance, violation))), "unexpected report-only CSP violations").toEqual([]);
  expect(watcher.console.filter((text) => !watcher.allowed.some((allowance) => allowance.console.test(text))), "unexpected CSP console reports").toEqual([]);
  for (const allowance of watcher.allowed) {
    expect(watcher.violations.some((violation) => matches(allowance, violation)), `expected CSP violation not seen: ${allowance.why}`).toBe(true);
  }
}
