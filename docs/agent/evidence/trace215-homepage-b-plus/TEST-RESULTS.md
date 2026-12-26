# TRACE-215 checks run — 2026-12-26

Container: Linux, Node 24, Chromium 159.0.8154.112 (`/opt/pw-browsers/chromium`; the repository's pinned Playwright browser build is not installed here, so runs used a local config that adds only `launchOptions.executablePath` and `trace: off`). Synthetic fixture server and mocked reads throughout. No production account, data, email, payment or deployment.

| Command | Result |
|---|---|
| `sha256sum -c CHECKSUMS.sha256` (handoff package) | all OK |
| `npm ci` | exit 0 |
| `npm run check` with `MDS_CATALOG_ENABLED=1 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55831 NEXT_PUBLIC_SUPABASE_ANON_KEY=mds-synthetic-anon-key` | exit 0: secret scan passed; lint 0 errors, 7 warnings (all in files this change does not touch); typecheck clean; unit 127 files, 2,416 tests passed; build succeeded |
| `npm run check` without those variables | exit 1 at the build step: `NEXT_PUBLIC_SUPABASE_URL is required` (same on the base commit; the earlier steps passed) |
| `npx vitest run tests/unit/home-page.test.ts` | 23 passed |
| `npx playwright test home.spec.ts` | 40 passed |
| `npx playwright test` (whole `tests/e2e`, 1,512 tests) | 1,501 passed, 2 skipped, 9 failed (below); 29.1 min |
| `npm run test:analytics` | 29 passed |

## The nine failures in the whole-suite run

None is on `/` or in a file this change touches.

| Test | Base commit `f4ac6e7`, same container | Cause |
|---|---|---|
| `brand.spec.ts` @visual 320, 1440; `mds.spec.ts` @visual catalog light/dark 320, 1440 (six) | fail | "A snapshot doesn't exist … -linux.png": the repository holds only `win32` baselines. The generated files were deleted, not committed. |
| `vendor-service-areas.spec.ts:92` (axe on the vendor application) | fails | Pre-existing in this container. |
| `exception-resolutions.spec.ts:124` (axe, admin) | passes | Intermittent: on the candidate it failed in the whole-suite run, passed in one of two re-runs. |
| `vendor-nav-counts.spec.ts:154` (axe, vendor menu) | passes | Intermittent: failed in the whole-suite run, passed in two re-runs. |

`npm run test:visual` was not run as its own command; its six tests are the six snapshot rows above and cannot pass on Linux without baselines.

## Not run

Safari, Firefox, a screen reader, a physical phone, manual 200%/400% zoom, `npm run test:db`, `npm run test:error-reporting`, CI (runs on the pull request).

## After merging `main` `e1a5934` (PR #363, Plan Builder 2.0)

| Command | Result |
|---|---|
| `npm run check` (same synthetic variables) | exit 0: secret scan passed; lint 0 errors, 7 warnings; typecheck clean; unit 127 files, 2,432 tests passed; build succeeded |
| `npx playwright test home.spec.ts plan-builder.spec.ts early-access.spec.ts public-white-surfaces.spec.ts light-only.spec.ts` | 167 passed |

The whole browser suite and the analytics lane were not re-run after the merge; CI runs them on the pull request.

## After rebuilding the Cape Coral photo from the full-size copy

| Command | Result |
|---|---|
| `npm run check` (same synthetic variables) | exit 0: secret scan passed; lint 0 errors, 7 warnings; typecheck clean; unit 127 files, 2,432 tests passed; build succeeded |
| `npx playwright test home.spec.ts` | 40 passed |

The after captures and `sharpness.txt` were retaken. `PERFORMANCE.md` was measured with the preview files; the aerial is lazy-loaded and below the first screen, so first-screen figures are unaffected, and its largest file is now 374 kB (2080 px, served to 2x screens).
