# TRACE-216 checks run — 2026-12-27

Container: Linux, **Node 22.24.0 / npm 10.9.9** (the repository asks for Node 24 and npm 11; `npm ci` warned and exited 0), Chromium at `/opt/pw-browsers/chromium`. The repository's pinned Playwright browser build is not installed here, so browser runs used a local config outside the repository that adds only `launchOptions.executablePath`, `trace: off` and a line reporter to `playwright.config.ts`. The fixture server (`tests/fixtures/portal-server.mjs`, 127.0.0.1:55831) and `next start` (127.0.0.1:3103) ran with the synthetic values from `playwright.config.ts`. In the application tests the catalog, application, storage-upload and finalize requests are answered by browser routes. No production or preview system was contacted and no application, file or email was written anywhere.

| Command | Result |
|---|---|
| `sha256sum -c MANIFEST.sha256` (handoff package) | all OK |
| `npm ci` | exit 0 |
| `npm run check` with `MDS_CATALOG_ENABLED=1 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55831 NEXT_PUBLIC_SUPABASE_ANON_KEY=mds-synthetic-anon-key` | exit 0: secret scan passed; lint 0 errors, 7 warnings (all in files this change does not touch); typecheck clean; unit 129 files, 2,489 tests passed; build succeeded |
| `npx vitest run tests/unit/vendor-application-form.test.ts tests/unit/vendor-application-submission.test.ts` | 57 passed |
| `npx playwright test vendor-application.spec.ts vendor-service-areas.spec.ts` | 39 passed |
| `npx playwright test vendor-application.spec.ts vendors.spec.ts public-white-surfaces.spec.ts security-headers.spec.ts home.spec.ts light-only.spec.ts` | 172 passed |
| `npx playwright test` (whole `tests/e2e`, 1,555 tests) | 1,546 passed, 2 skipped, 7 failed (below); 24.7 min |
| After the last source change (header link no longer wraps at 320 px): `npm run check` | exit 0, same counts |
| After it: `npx playwright test vendor-application.spec.ts vendor-service-areas.spec.ts vendors.spec.ts public-white-surfaces.spec.ts vendor-nav-counts.spec.ts` | 76 passed, 1 failed (`vendor-nav-counts.spec.ts:154`, below) |

## The seven failures in the whole-suite run

None is on `/vendors/apply` or in a file this change touches.

| Test | Base commit `0894751`, same container | Cause |
|---|---|---|
| `brand.spec.ts` @visual 320, 1440; `mds.spec.ts` @visual catalog light/dark 320, 1440 (six) | fail the same way (recorded under TRACE-215) | "A snapshot doesn't exist … -linux.png": the repository holds only `win32` baselines. The generated files were deleted, not committed. |
| `vendor-nav-counts.spec.ts:154` (axe colour contrast in the vendor portal phone menu) | fails: built and run twice on `0894751`, 1 failed / 5 passed both times | Pre-existing in this container; recorded as intermittent under TRACE-215. |

The whole-suite run was made one small CSS change before the final commit; the specs for this route and its neighbours were re-run after it (row above), the rest were not.

## Not run

A real private upload and finalize against a staging database; Safari; Firefox; a screen reader; a physical phone; 200%/400% zoom by hand; `beforeunload` by hand; `npm run test:db`; `npm run test:analytics`; `npm run test:error-reporting`; Node 24; CI (runs on the pull request).
