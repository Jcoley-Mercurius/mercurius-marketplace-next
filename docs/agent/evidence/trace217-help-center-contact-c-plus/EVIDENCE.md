# TRACE-217 (provisional): Help Center & Contact 2.0, evidence register

Slice 1 only (`/faq`). Recorded 2026-12-27 on branch `claude/nice-lovelace-ewoz8h`, base `main` `0894751`. Chromium only, on a local synthetic stack: `next start` on `127.0.0.1:3103` against `tests/fixtures/portal-server.mjs` on `127.0.0.1:55831`, synthetic key, no `.env.local`, Node 24.24.0. No hosted request, no contact submission, no email.

The repository pins `@playwright/test` 1.62 while the container ships a different Chromium build, so the browser suite was run through a scratch config (outside the repository) that imports `playwright.config.ts` unchanged and only sets `launchOptions.executablePath`. The analytics and error-reporting lanes read `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` themselves.

| Item | Result | Command or evidence | Remaining |
|---|---|---|---|
| Scope, trace, source revision, policy parity | PASS | [record](../../../../governance/HELP-CENTER-CONTACT-C-PLUS.md) §1 | Trace number pending Codex |
| Isolated environment, no production side effects | PASS | As described above | |
| Required repository checks | PASS | `npm run check` (secret scan; lint 0 errors, 7 warnings, all in `prototypes/`; typecheck; 128 unit files, 2,447 tests; production build), with the synthetic values from `playwright.config.ts` for the build | CI has not run: nothing is pushed as a pull request |
| FAQ content, search and audience tests | PASS | `npx vitest run tests/unit/help-center.test.ts` (15 tests) | |
| `/faq` browser behaviour | PASS | `tests/e2e/help-center.spec.ts` (15 tests) | |
| Neighbouring browser suites | PASS, 239 of 241 | `public-white-surfaces`, `light-only`, `early-access`, `homeowner-notifications`, `pricing`, `security-headers`, `how-it-works`, `vendors`, `brand`, `help-center` | The two failures are `brand.spec.ts` `@visual`, which has only `win32` baselines and so has nothing to compare against on Linux. Unrelated to this change. The rest of the browser suite was not run. |
| Analytics lane | PASS | `npm run test:analytics` (29 tests) | |
| Error-reporting lane | PASS | `npm run test:error-reporting` (4 tests) | |
| Intake, guard, normalisation, notification | NOT RUN | Slice 2 | |
| Route auth eligibility | PARTLY | Signed out: both links reach their sign-in with the return path (`help-center.spec.ts`). Eligible and wrong role: read from source only | Synthetic-account and hosted checks |
| Desktop and mobile captures | DONE for `/faq` | This folder | `/contact` in Slice 2 |
| Accessibility | PARTLY | axe WCAG 2.2 AA tags on `<main>` and the support navigation at 320, 390, 768 and 1440 in the default, search and no-results views; 44 px targets; keyboard disclosure; focus to the results heading; skip link | Screen reader, Safari, Firefox, physical phone, 200 to 400% zoom, dark theme: not run. This is not a WCAG conformance claim. |
| SEO and legacy route | PASS for `/faq` | 200, default title, no `noindex`, ten answers in the HTML | No canonical link exists on this route, before or after |
| Operations confirmation | NOT RUN | | Owner and operations |
| Independent review, founder acceptance of the built page | NOT RUN | | Codex; founder |
| Release approval | NOT GRANTED | | Separate owner decision |

## Captures

Built page, synthetic stack. Widths under 700 px are captured at 2x.

| State | Files | Approved reference |
|---|---|---|
| Default | `faq-default-1440.jpg`, `-768`, `-390`, `-320` | `Mercurius-Help-Center-Stage-4-CPlus-Desktop.png`, `-Mobile.png`, `Tablet-768-Help-Center.png` |
| Search "pricing", best match open | `faq-search-pricing-1440.jpg`, `-390` | `Desktop-Search-Expanded.png`, `Mobile-Search-Expanded.png` |
| No results | `faq-no-results-1440.jpg`, `-390` | `Desktop-No-Results.png`, `Mobile-No-Results.png` |
| Vendor audience, application answer open | `faq-vendor-discovery-1440.jpg`, `-390` | `Desktop-Vendor-Discovery.png`, `Mobile-Vendor-Discovery.png` |
| Topic "Requests & appointments" | `faq-topic-requests-1440.jpg`, `-390` | No reference capture |

Differences from the references are listed as D-1 to D-9 in the record. Beyond those: at 320 px the topic tiles stack in one column so the two-word titles are not squeezed; the search field is 64 px high against the reference's 62.
