# TRACE-219 (provisional) — Authentication Experience 2.0, C+ — evidence

Slice P1 (`/login`, `/login/vendor`, `/register`). Recorded 2026-12-28 on branch `claude/optimistic-franklin-lt4jrn`, base `main` `aa3ef8c`. Container Node 22.24.0, npm 10.9.9 (the repository asks for Node 24.11 or later).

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

## Not checked

Screen reader; Safari and Firefox; a physical phone; browser zoom and text resize by hand; password-manager autofill; a real sign-in, sign-up or verification email against a hosted project; dark theme (the site ships light only, DEC-2026-026). Board 09 (photography) was followed from the asset matrix and the prompt's rules; boards 03 to 08 and 10 belong to later slices.
