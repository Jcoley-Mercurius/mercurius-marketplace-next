# TRACE-218 (provisional): Help Center & Contact 2.0, evidence register

Slices 1 to 3 (`/faq`, `/contact`). Recorded 2026-12-27 on branch `claude/nice-lovelace-ewoz8h`. Slices 1 and 2 were verified on base `main` `0894751` and Slice 3 on `a7bb4c9`. `main` then moved to `889b5c4` (PR #367, Geist on every page, which also took the TRACE-217 number this work was built under). After merging it, renumbering to TRACE-218 and removing the page-level font override, the checks marked "final" below were run again; the others are from the previous merged state and are rerun by CI. Chromium only, on a local synthetic stack: `next start` on `127.0.0.1:3103` against `tests/fixtures/portal-server.mjs` on `127.0.0.1:55831`, synthetic key, no `.env.local`, Node 24.24.0. No hosted request and no email. In every browser test and capture of `/contact`, `POST /api/contact-submissions` is answered by the test itself, so no submission reached the route or a database.

The repository pins `@playwright/test` 1.62 while the container ships a different Chromium build, so the browser suite was run through a scratch config (outside the repository) that imports `playwright.config.ts` unchanged and only sets `launchOptions.executablePath`. The analytics and error-reporting lanes read `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` themselves.

| Item | Result | Command or evidence | Remaining |
|---|---|---|---|
| Scope, trace, source revision, policy parity | PASS | [record](../../../../governance/HELP-CENTER-CONTACT-C-PLUS.md) §1 | Trace number pending Codex |
| Isolated environment, no production side effects | PASS | As described above | |
| Required repository checks | PASS (final) | `npm run check` (secret scan; lint 0 errors, 7 warnings, all in `prototypes/`; typecheck; 131 unit files, 2,518 tests; production build), with the synthetic values from `playwright.config.ts` for the build | CI runs on the draft pull request |
| FAQ content, search and audience tests | PASS | `npx vitest run tests/unit/help-center.test.ts` (15 tests) | |
| Contact guide, subject, validation, body and outcome tests | PASS | `npx vitest run tests/unit/contact-center.test.ts` (14 tests) | |
| The two pages together | PASS (final) | `tests/e2e/support-pages.spec.ts` (9 tests): navigation between the pages, shell entries, light-only, 400% zoom, 200% text, text spacing, keyboard-only use | Emulated in Chromium; not a manual zoom or assistive-technology check |
| Whole browser suite | PASS, 1,596 of 1,596 (30 minutes), on the previous merged state. Final state: the three page specs plus `home`, `public-white-surfaces` and `light-only`, 141 of 141 | `playwright test --grep-invert @visual` (the repository's `test:a11y`) | `@visual` snapshot tests not run: their baselines are `win32` only |
| `/faq` browser behaviour | PASS (final) | `tests/e2e/help-center.spec.ts` (15 tests) | |
| `/contact` browser behaviour | PASS (final) | `tests/e2e/contact-center.spec.ts` (27 tests), endpoint mocked | |
| Neighbouring browser suites | PASS, 302 of 302 | `public-white-surfaces`, `light-only`, `early-access`, `homeowner-notifications`, `pricing`, `security-headers`, `how-it-works`, `vendors`, `help-center`, `contact-center` | `brand.spec.ts` `@visual` was left out after Slice 1: it has only `win32` baselines, so it cannot compare on Linux. The rest of the browser suite was not run. |
| Analytics lane | PASS (before the merge of `main`; CI reruns it) | `npm run test:analytics` (29 tests), after its two contact-field selectors were updated to the approved labels (record D-13) | |
| Error-reporting lane | PASS (before the merge of `main`; CI reruns it) | `npm run test:error-reporting` (4 tests). It first failed 2 of 4 because it addresses the contact fields by element id; the form keeps its original ids and the lane was not edited | |
| Intake, guard, normalisation, notification | PARTLY | Page side: exact body, intake signals, request reference valid and malformed (`contact-center.spec.ts`). Route side (caps, guard refusals, append, owner email): unchanged and covered by its existing unit tests, which pass in `npm run check` | No write-capable run of the real route on an isolated database and email sink |
| Route auth eligibility | PARTLY | Signed out: both links reach their sign-in with the return path, from `/faq` and from the Contact guide (`help-center.spec.ts`, `contact-center.spec.ts`). Eligible and wrong role: read from source only | Synthetic-account and hosted checks |
| Desktop and mobile captures | DONE | This folder | |
| Accessibility | PARTLY | axe WCAG 2.2 AA tags on `<main>` and the support navigation at 320, 390, 768 and 1440 in the default, search and no-results views of `/faq` and the idle, guided-with-errors, failed and saved views of `/contact`, and on the leave dialog; 44 px targets; keyboard disclosure; focus to the results heading, first invalid field, alert and confirmation; skip link | Screen reader, Safari, Firefox, physical phone, manual zoom: not run (Chromium is the only browser installed). Dark theme: cannot render (light-only launch); the spec confirms both pages stay light when the device asks for dark. This is not a WCAG conformance claim. |
| SEO and legacy route | PASS | Both routes: 200, default title, no `noindex`; ten answers and the contact form in the HTML; `?request=` still honoured | No canonical link exists on either route, before or after |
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
| Contact, default | `contact-default-1440.jpg`, `-768`, `-390`, `-320` | `Mercurius-Contact-Stage-4-CPlus-Desktop.png`, `-Mobile.png`, `Narrow-320-Contact.png` |
| Contact, "Existing service" chosen | `contact-homeowner-inquiry-1440.jpg`, `-390` | `Desktop-Homeowner-Inquiry.png`, `Mobile-` |
| Contact, "Vendor application" chosen | `contact-vendor-inquiry-1440.jpg`, `-390` | `Desktop-Vendor-Inquiry.png`, `Mobile-` |
| Contact, validation | `contact-validation-1440.jpg`, `-390` | `Desktop-Validation.png`, `Mobile-` |
| Contact, request reference | `contact-request-context-1440.jpg`, `-390` | `Desktop-Request-Context.png`, `Mobile-` |
| Contact, sending | `contact-pending-1440.jpg`, `-390` | `Desktop-Pending.png`, `Mobile-` |
| Contact, not saved | `contact-failed-save-1440.jpg`, `-390` | `Desktop-Failed-Save.png`, `Mobile-` |
| Contact, saved | `contact-saved-1440.jpg`, `-390` | `Desktop-Saved-Acknowledgment.png`, `Mobile-` |
| Contact, leave prompt (viewport only) | `contact-leave-prompt-1440.jpg`, `-390` | No reference: the prototype's hand-off dialog is not built |

The contact captures use the prototype's own sample values (a made-up name at `example.com`) and a made-up request id.

Differences from the references are listed as D-1 to D-14 in the record. Beyond those: at 320 px the topic tiles stack in one column so the two-word titles are not squeezed; the search field is 64 px high against the reference's 62.
