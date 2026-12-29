# TRACE-220 (provisional) — Authentication Experience 2.0, C+ — evidence

Slices P1 (`/login`, `/login/vendor`, `/register`) and P2 (`/forgot-password`, `/set-password`) P3 (`/invitation/open`, `/invitation`) and P4 (dashboard status region, portal access states), further down. P1 recorded 2026-12-28 on branch `claude/optimistic-franklin-lt4jrn`, base `main` `aa3ef8c`. Container Node 22.24.0, npm 10.9.9 (the repository asks for Node 24.11 or later).

All browser evidence is Chromium against the repository's synthetic fixture server (`tests/fixtures/portal-server.mjs`) with the synthetic build values. No hosted project, real account, real address or email was used. The repository pins a Playwright build whose browser is not in the container, so the suite ran through a scratch config outside the repository that imports `playwright.config.ts` unchanged and sets only the browser path, the output folder and `trace: off`.

## Commands and results

| Check | Result | Detail |
|---|---|---|
| `npm run check` before any change | PASS | exit 0; 131 files, 2,518 unit tests; build succeeded |
| `npm run check` with P1 | PASS | exit 0; secret scan, lint, typecheck, 132 files, 2,524 unit tests, build |
| `tests/unit/auth-entry-photos.test.ts` | PASS | 6 tests: pool sizes, no shared photograph, every file exists, pools match the manifest, the draw stays in its pool |
| `tests/e2e/auth-entry.spec.ts` | PASS | 41 tests (list below) |
| Neighbouring specs: `early-access`, `security-headers`, `public-white-surfaces`, `invitations`, `light-only`, `portals`, `homeowner` | PASS | 243 passed in one run together with `auth-entry` |
| `admin-notifications`, `help-center`, `request` | PASS after one assertion update | 148 passed, 2 skipped, 1 failed on the first run: `request.spec.ts:700` looked for the link by its old name "Create one"; the link is now "Create an account" with the same target. Updated and re-run: pass |
| Whole `tests/e2e` | NOT RUN | Only the eight specs that reference the entry pages, plus `light-only`, `portals` and `homeowner`, were run. The whole suite is planned for P5. `main` has known failures there (six `@visual` tests without Linux baselines, `vendor-nav-counts:154`, two intermittent axe contrast scans) |
| Whole-suite baseline before the change | NOT RUN | Same reason |

Existing assertions changed on purpose (three lines): `security-headers.spec.ts` (label "Email address", button "Sign in"), `early-access.spec.ts` (a weak-password refusal now shows Mercurius wording in the form and not the provider's text), `request.spec.ts` (link name).

## What `auth-entry.spec.ts` checks

- Each page at 1440, 1200, 768, 390 and 320 px: white surface, no sideways scroll, axe WCAG 2.2 AA with no violations, the form before the panel in the document, one lockup, no hydration error.
- Photography: on desktop exactly one photograph is requested, from the page's own pool, with empty alt text, the caption and a 507:330 frame; typing and a refused submission do not change it or request another; on a phone none is requested; all five of each pool load when the draw is pinned; a failed load leaves a white frame and a usable form; the registration result has no photograph.
- Sign-in: a wrong password and an unverified address give the same single message and nothing from the provider; the button shows the pending state and sends once; homeowner to `/dashboard`; a destination the role may not open and an external destination are dropped; a vendor on the homeowner page reaches `/vendor`; an account without the vendor role on the vendor page is told so and sent to its own portal; a failed role lookup ends the session on the vendor page and shows a message in the form.
- Links: each page's alternatives and their targets; only `/request` is carried between sign-in and registration.
- Form: a short registration password is named beside the field and nothing is sent; paste is not blocked; autofill purposes are declared; show and hide password; keyboard order; every control at least 44 px tall; a short screen scrolls to the action with nothing fixed over it; one column at a 640 px layout width (200% zoom of 1280).

## Screenshots

Synthetic data only. The photograph draw is pinned so captures are comparable.

| File | Shows |
|---|---|
| `login-before-1440.jpg`, `login-before-390.jpg`, `login-vendor-before-*.jpg`, `register-before-*.jpg` | The three pages before the change |
| `login-{1440,1200,768,390,320}.jpg` | Homeowner sign-in (board 01, S01) |
| `login-vendor-{1440,1200,768,390,320}.jpg` | Vendor sign-in (board 01, S02) |
| `register-{1440,1200,768,390,320}.jpg` | Registration (board 02, S03) |
| `login-rejected-{1200,390}.jpg` | Refused sign-in (S01b) |
| `register-invalid-password-{1200,390}.jpg` | Short password (S03b) |
| `register-result-{1200,390}.jpg` | Registration result (S04) |

Compared by eye with boards 01 and 02 at 1440 and 390. Differences are listed as D-1 to D-8 in the [record](../../../../governance/AUTHENTICATION-EXPERIENCE-C-PLUS.md) §4.

## Slice P2 (`/forgot-password`, `/set-password`) — recorded 2026-12-28 on P1 commit `28ed1cf`

Same conditions as P1: Chromium, synthetic fixture server, synthetic build values, scratch browser config.

| Check | Result | Detail |
|---|---|---|
| `npm run check` with P2 | PASS | exit 0; secret scan, lint, typecheck, 132 files, 2,524 unit tests, build |
| `tests/e2e/auth-recovery.spec.ts` | PASS | 41 tests (list below). First run: 40 passed, 1 failed on a test assertion that compared the whole save request body; the client adds two null fields. Assertion narrowed to the password and the flag; pass |
| With `auth-entry`, `early-access`, `security-headers`, `public-white-surfaces`, `invitations`, `light-only`, `admin-notifications`, `help-center`, `request` | PASS | 406 passed, 2 skipped (skipped in the repository, not by this work) in one run |
| `invitation-open` | PASS | 7 passed |
| Whole `tests/e2e` | NOT RUN | Planned for P5 |

Existing assertions changed on purpose: `security-headers.spec.ts` (label "Email address", button "Send reset link", expired-link heading and link name, and that the provider's description is no longer on the page) and `invitations.spec.ts` (expired-link heading and link name, eyebrow text, "Back to vendor sign in" and "Back to homeowner sign in"). No unit test was added: P2 has no new logic outside the pages.

### What `auth-recovery.spec.ts` checks

- Reset request, homeowner and vendor, at 1440, 1200, 768, 390 and 320 px: white surface, one column no wider than 448 px, no photograph requested, axe WCAG 2.2 AA with no violations, no sideways scroll, audience copy and the way back to the matching sign-in.
- Reset result: the same screen for two different addresses, the address not repeated, no resend control, focus on the heading, the address trimmed and the request unchanged; a refused request shows one generic line and nothing from the provider; the button's pending state and a single request; an unknown `for` value is the homeowner page.
- Link check: the checking state, then the form with focus on its heading, the token gone from the address bar and the same verify request as before; three invalid cases (no link, provider error in the fragment, expired provider-invitation link) each show one explanation, the right reset page and sign-in, nothing the provider said, and a clean address bar; a refused link does not fall back to an account already signed in and sends no update.
- Form at five widths: axe, 44 px controls; new-password autofill purpose; paste; each field shown on its own with a distinct control name.
- Validation: short password and mismatch are each named beside their field, focus moves there, entries are kept, nothing is sent; three refused saves show Mercurius wording and not the provider's.
- After the save: the saved state takes focus, shows no toast and no link; the update request carries the same password and flag as before; homeowner, vendor and admin continue to their portals; a disallowed or external destination is dropped; a provider invitation continues to its acceptance page with nothing accepted on the way; a malformed invitation value is ignored.
- A signed-in account with no link can still change its own password; a short screen scrolls to the action.

### P2 screenshots

Synthetic data only. `*-before.jpg` is the page before P2.

| File | Shows |
|---|---|
| `forgot-password-{1200,390}.jpg`, `forgot-password-vendor-{1200,390}.jpg` | Reset request (board 03, S06) |
| `forgot-password-result-{1200,390}.jpg` | Neutral result (S07). The before capture shows the address being repeated |
| `set-password-checking-{1200,390}.jpg` | Checking (S08a); no before capture |
| `set-password-ready-{1200,390}.jpg` | Form (board 04, S08b) |
| `set-password-mismatch-{1200,390}.jpg` | Mismatch (S08c) |
| `set-password-invalid-{1200,390}.jpg` | Link no longer valid (S09a) |
| `set-password-saved-{1200,390}.jpg` | Saved (S09b) |

Compared by eye with boards 03 and 04 at 1200 and 390. Differences are D-9 to D-14 in the record.

## Slice P3 (`/invitation/open`, `/invitation`) — recorded 2026-12-28 on P2 commit `128cef4`

Same conditions as P1 and P2. The open endpoint (`/api/invitations/open`) and the acceptance function (`vendor-invite`) are answered by the tests; no invitation, key or sign-in was created anywhere.

| Check | Result | Detail |
|---|---|---|
| `npm run check` with P3 | PASS | exit 0; secret scan, lint, typecheck, 132 files, 2,524 unit tests (including the unchanged invitation link, lifetime and open-route tests), build |
| `tests/e2e/auth-invitation.spec.ts` | PASS | 32 tests, first run (list below) |
| With `auth-recovery`, `auth-entry`, `invitation-open`, `invitations`, `security-headers`, `existing-provider-access`, `invitation-binding`, `invitation-operations`, `account-linking`, `light-only`, `public-white-surfaces`, `early-access`, `request` | PASS | 449 passed, 2 skipped (skipped in the repository) in one run |
| Whole `tests/e2e` | NOT RUN | Planned for P5 |

Existing assertions changed on purpose: `invitation-open.spec.ts` (two landing headings; the refused and incomplete links now assert the single unavailable state and its contact paths), `invitations.spec.ts` (sign-in link name, existing-provider accept heading, unavailable heading, and the retry test now presses "Try again" before checking the Accept button), `security-headers.spec.ts` (existing-provider accept heading). No unit test was added: P3 has no new logic outside the pages.

### What `auth-invitation.spec.ts` checks

- Landing, application and existing provider, at 1440, 1200, 768, 390 and 320 px: heading, the kept sentences, white single column, axe WCAG 2.2 AA, 44 px controls, no photograph requested; loading the page sends no open request, no acceptance and no sign-in; the no-referrer and no-index metadata are present.
- Continue: sends the link's attempt and key once, shows the pending state, accepts nothing; an outage shows the server's own message and keeps the button.
- Four unavailable cases (refused by the server, no key, malformed attempt, unknown kind): the same heading and sentence, `/contact`, the email address and phone number, no Continue button, and the server's "no longer valid" wording not shown.
- Signed out on `/invitation`: asked to sign in on the vendor page with the invitation carried, for both kinds; no Accept button.
- Accept, both kinds, at five widths: nothing sent until the button is pressed; the request body is the same as before; the receipt takes focus, keeps its governed sentence, promises no activation, listing or portal, and offers only "Return to Mercurius".
- Pending state and a single acceptance request.
- Refusals (a different account for each kind, and an answer that is not an acceptance): one refusal state with focus, the existing sentence, nothing from the server, no address shown, `/contact`; "Try again" returns to the Accept step and a second attempt is sent.
- A malformed attempt is unavailable whether signed in or not; the Accept button is reachable and pressable from the keyboard.

### P3 screenshots

Synthetic data only. `*-before.jpg` is the page before P3.

| File | Shows |
|---|---|
| `invitation-open-{1200,390}.jpg`, `invitation-open-existing-{1200,390}.jpg` | Landing (board 05, S10a and S10b) |
| `invitation-open-unavailable-{1200,390}.jpg` | Unavailable (S10c) |
| `invitation-sign-in-{1200,390}.jpg` | Sign in to continue (S11a) |
| `invitation-accept-{1200,390}.jpg`, `invitation-accept-existing-{1200,390}.jpg` | Accept (board 06, S11b and S11c) |
| `invitation-accepted-{1200,390}.jpg`, `invitation-accepted-existing-{1200,390}.jpg` | Receipt (S12) |
| `invitation-refused-{1200,390}.jpg` | Refusal (board 08, S11d) |

Compared by eye with boards 05, 06 and 08 at 1200 and 390. Differences are D-15 to D-19 in the record.

## Slice P4 (dashboard status region, portal access states) — recorded 2026-12-28 on P3 commit `05f8338`

Same conditions as before. Role lookups, the admission read and the dashboard data are answered by the tests or the synthetic fixture server.

| Check | Result | Detail |
|---|---|---|
| `npm run check` with P4 | PASS | exit 0; 132 files, 2,524 unit tests, build |
| `tests/e2e/auth-access.spec.ts` | PASS | 25 tests (list below). First run: 9 failed on the test's own assumptions (a duplicated text match, the route guard redirecting a wrong-role account before the layout's screen, and the card surface colour); the tests were corrected, no page was changed |
| With `auth-invitation`, `auth-recovery`, `auth-entry`, `early-access-account`, `early-access`, `portals`, `homeowner`, `homeowners`, `vendor-portal`, `vendor-readiness`, `admin-sla-observations`, `admin-notifications`, `security-headers`, `invitations`, `light-only`, `public-white-surfaces`, `request`, `support`, `homeowner-notifications` | 583 passed, 2 skipped, 1 failed | The failure is `homeowner.spec.ts:23` "homeowner dark 1440px", an axe contrast scan (3.08:1 on a button inside a dashboard card) |
| That test repeated 8 times without the P4 source, then 8 times with it | 4 of 8 failed without; 1 of 8 failed with | Same element and ratio both times. Intermittent before P4; not caused by it and not fixed here |
| Whole `tests/e2e` | NOT RUN | Planned for P5 |

No existing assertion was changed in P4. No unit test was added: P4 has no new logic.

### What `auth-access.spec.ts` checks

- Each portal (homeowner, vendor, admin) at 1200, 390 and 320 px with the role check unanswered: "Checking your account access." as a status, nothing of the portal shown, white task surface, axe WCAG 2.2 AA.
- Homeowner failed lookup: one state, the lookup's own text not shown, `/contact`, and "Try again" repeats the lookup and opens the portal.
- Each portal when the check answers no: the existing heading, sentence and links, no portal chrome, no write sent.
- Signed out: `/dashboard`, `/admin/...` and `/vendor/...` still go to the same sign-in page with the same carried destination.
- Waiting region at 1440, 1200, 768, 390 and 320 px: inside the portal, existing words, no link or button of its own, same surface as the cards beside it, no request action, axe.
- Ended invitation region; invited region (scope and only the existing "Request a service"); closed-with-history region (notice, history kept, no request action); failed booking-access check (announced, existing retry).

### P4 screenshots

Synthetic data only; viewport captures. `*-before.jpg` is the page before P4.

| File | Shows |
|---|---|
| `status-waiting-{1200,390}.jpg`, `status-ended-{1200,390}.jpg` | Waiting home region (board 07, S13a and S13c) |
| `status-invited-{1200,390}.jpg` | Invited region (S13b) |
| `status-closed-{1200,390}.jpg`, `status-check-failed-{1200,390}.jpg` | Closed-with-history notice and failed booking-access check |
| `access-checking-{1200,390}.jpg` | Role check in progress (board 08, S15a) |
| `access-unverified-{1200,390}.jpg` | Homeowner lookup failed (S15b) |
| `access-{homeowner,vendor,admin}-required-{1200,390}.jpg` | Existing refusals. The vendor and admin "before" and "after" files show where the route guard sends a homeowner account instead, not the layout's screen; the tests reach those screens with the portal's own account |

Compared by eye with boards 07 and 08 at 1200 and 390. Differences are D-20 to D-24 in the record.

## Slice P5 (combined validation) — recorded 2026-12-29 on merge commit `c7bcc08`

`main` (`3495ccb`, PR #369) was merged in first; two documentation conflicts were resolved by keeping both entries, and this work was renumbered from TRACE-219 to TRACE-220 (record §2e).

| Check | Result | Detail |
|---|---|---|
| `npm run check` | PASS | exit 0; secret scan, lint, typecheck, 133 files and 2,546 unit tests (22 arrived with `main`), build |
| Whole `tests/e2e` (1,746 tests, one worker, 33.4 min) | 1,737 passed, 2 skipped, 7 failed | Failures below. None is in a file or page this work changed |
| `brand.spec.ts:17` (2) and `mds.spec.ts:190` (4), `@visual` | FAIL, expected here | The repository has no Linux baseline images for these; the run writes them and fails. Same on `main`. The generated images were deleted, not committed |
| `pricing-approval.spec.ts:118` | FAIL once, then 4 of 4 passed when repeated | An axe colour-contrast scan on an admin pricing page. Intermittent |
| `homeowner.spec.ts:23` dark 1440px (failed once in P4) | PASS in this run | Intermittent before and after P4 (see P4) |
| `vendor-nav-counts.spec.ts:154` (failed on `main` at preflight) | PASS in this run | |

139 browser tests were added across the four slices (`auth-entry` 41, `auth-recovery` 41, `auth-invitation` 32, `auth-access` 25) and 6 unit tests.

## After the draft pull request (#411) — recorded 2026-12-29

CI on the first head (`dc9fbb8`): `application`, `backend`, `browser` (3 shards), `lifecycle`, `gallery` and `error-reporting-privacy` passed. `analytics-privacy` failed.

| Check | Result | Detail |
|---|---|---|
| `analytics-privacy` in CI (`npm run test:analytics`, `tests/analytics/posthog.pw.ts`) | FAIL: 5 of 29 | The lane is separate from `npm run check` and `tests/e2e` and had not been run in P1 to P5; that was a gap in this work's validation. The five tests found the sign-in and account-creation fields by their old exact labels ("Email", "Sign In", "First Name", "Last Name", "Create Homeowner Account"), and one waited for the auth provider's refusal text, which the pages no longer print |
| Same lane locally after wording-only updates to those selectors | PASS: 29 of 29 | No page changed. `login_succeeded`, `login_failed`, `signup_submitted` and identification are sent as before, and the lane's checks that no credential, address or provider text reaches analytics pass |

## Not checked

Screen reader; Safari and Firefox; a physical phone; browser zoom and text resize by hand; password-manager autofill; a real sign-in, sign-up or verification email against a hosted project; dark theme (the site ships light only, DEC-2026-026). Board 09 (photography) was followed from the asset matrix and the prompt's rules; board 10 is conditional and not built. For P2 also not checked: a real reset email and its link against a hosted project, link expiry timing, and the hosted email templates (not changed).
