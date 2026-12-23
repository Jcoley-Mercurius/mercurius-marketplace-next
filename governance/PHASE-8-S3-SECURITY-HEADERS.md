# Phase 8 S3: security headers and CSP inventory, and first PR S3a (report-only) for Codex review (TRACE-170)

**Update 2026-12-17 ET:** S3a merged as `main` `dbed387` (#310); merge-commit CI succeeded (§11). **S3b** (CSP checks in the analytics and error-reporting lanes, provider gallery and video, Realtime and Auth returns) is §12, with findings F-1..F-3 and O-1. The E-1 authorization was drafted separately ([E-1 draft](PHASE-8-S3-E1-AUTHORIZATION-DRAFT.md), §13), **given by the owner for 2026-12-17 ET and run once** that day: all four responses carry the S3a headers unchanged, the report-only policy equals the source's, and Vercel sends HSTS `max-age=63072000` (§14). **Update 2026-12-17 ET (later):** S3b merged as `main` `bd1849b` (#312). **E-3 prepared:** a read-only query of stored URL origins, its fail-closed checker, synthetic evidence and a draft authorization, for Codex review. Field names corrected, with observations O-E3-1..3 and Q-E3-1..4 (§15). Not run.

**Status:** for Codex review. §1–§4 are an inventory from repository source. §5–§6 describe the first PR, **S3a**, on this branch: a report-only Content Security Policy and the headers whose behaviour is understood. §7 lists the evidence needed before any CSP is enforced. Nothing here approves the S3 sequence, an enforcing policy or any hosted action.
**Authority:** the owner's instruction of 2026-12-15 ET: "Prepare Marketplace Phase 8 S3 for Codex review under TRACE-170. … Propose a small first PR for report-only CSP and the security headers whose behavior is understood. Include representative route tests and the evidence we would need before enforcing CSP. … This authorizes repository preparation only."
**Base:** `main` `bf8ec44` (#309 merge). **Prepared by:** Claude, 2026-12-15 ET, on branch `claude/phase8-s3-security-headers` (worktree `../mm-phase8-s3`).
**Governs:** [Phase 8 inventory](PHASE-8-SECURITY-RECOVERY-INVENTORY.md) row C-1 and slice S3 ("Report-only CSP first, then enforcing, with tests asserting headers on representative routes. Check PostHog, Supabase and Stripe origins"); [MTS](../mts/TECHNOLOGY-BLUEPRINT.md) §11 ("CSP, HSTS, frame protection, referrer policy, permissions policy, and MIME protection"); roadmap Phase 8 ("Add security headers and CSP rollout"); DEC-2026-037 (merging to `main` releases to production).
**Method:** source at `bf8ec44`; Next.js 16.4.6's bundled guides (`content-security-policy.md`, `next.config.js/headers.md`, `poweredByHeader.md`); the installed posthog-js 1.453.0 bundle. **No hosted read was made**: production response headers, Vercel's platform headers and production environment values were not observed.

## 1. Summary

1. **The repository sets no security header today.** `next.config.ts` has no `headers()`, `vercel.json` only limits deployments to `main`, and `src/proxy.ts` (matcher `/admin/:path*`, `/vendor/:path*`) sets session cookies and redirects only. Next.js adds `X-Powered-By: Next.js` by default. What Vercel adds in production (for example HSTS) is **not known from the repository** (§7, E-1).
2. **No route loads Stripe in the browser.** There is no `@stripe/*` package. Checkout and the billing portal are top-level navigations (`window.location.assign`) to a URL an Edge function returns; `src/features/payments/checkout-review.tsx` accepts only `https://checkout.stripe.com/`. CSP does not govern top-level navigation, so no Stripe origin belongs in the policy (§4).
3. **The browser contacts four kinds of origin:** the site itself; Supabase (REST, Auth, Storage, Realtime) at the build's `NEXT_PUBLIC_SUPABASE_URL`; PostHog (only after consent, when configured); Sentry (dormant: no DSN). It also frames YouTube and Vimeo players on provider profiles. Stored image URLs in `logo_url`, `image_url` and `photo_url` are rendered as they are; the repository cannot tell which hosts the stored rows name (§3, E-3).
4. **A strict CSP is not possible without a rendering decision.** Next.js inlines its flight data, and `next-themes` inlines a pre-hydration script. Without `'unsafe-inline'` every page would report. A nonce-based policy needs every page dynamically rendered (Next.js guide); the experimental SRI option avoids that. This is Q-S3-1, not decided here.
5. **S3a (this PR):** report-only CSP built from the same build-time values the bundle inlines, plus enforced `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` and a narrow `Permissions-Policy`, and no `X-Powered-By`. A route spec asserts the headers on 20 paths and no report-only violation on 15 rendered pages (§6).

## 2. Current headers (repository source, `bf8ec44`)

| Source | Headers set | Routes |
|---|---|---|
| `next.config.ts` | None (no `headers()`); `poweredByHeader` default, so `X-Powered-By: Next.js` | All |
| `src/proxy.ts` | Session cookies; `307` redirects to `/login` or `/login/vendor` (no user) and `/` or `/dashboard` (no role) | `/admin/*`, `/vendor/*` |
| Route handlers | `Content-Type`, `Cache-Control: no-store` (`/api/health`); JSON responses elsewhere | `/api/*` |
| `vercel.json` | None (deployment filter only) | — |
| Vercel platform | **Unknown** from source (E-1) | All |

## 3. Browser origins by route (source reading)

Routes, grouped (all under `src/app/`):
- **Public Marketplace:** `/`, `/services`, `/providers`, `/providers/[id]`, `/how-it-works`, `/homeowners`, `/vendors`, `/vendors/apply`, `/pricing`, `/faq`, `/contact`, `/early-access`, `/plan-builder`, `/privacy`, `/terms`, `/reschedule-policy`, `/invitation`, `/invitation/open`, `robots.txt`, `sitemap.xml`; `/mds/*` (design catalog, gated by `MDS_CATALOG_ENABLED`).
- **Sign-in:** `/login`, `/login/vendor`, `/register`, `/forgot-password`, `/set-password`.
- **Homeowner portal** (client-guarded, not in the proxy matcher): `/dashboard`, `/account`, `/messages`, `/notifications`, `/support`; `/request`; `/checkout/[snapshotId]`.
- **Vendor portal** (proxy-guarded): `/vendor/*` (13 pages).
- **Admin portal** (proxy-guarded): `/admin/*` (31 pages).
- **API:** 19 route handlers under `/api/*`, including `/api/health` and `/api/webhooks/resend` (server-to-server).

| Origin (as built) | CSP directive | Where in source | Active when | Routes |
|---|---|---|---|---|
| Site origin | `'self'` (all) | Next.js chunks, `/_next/image`, `/public` images, `geist` fonts (self-hosted, no Google Fonts), `/api/*` fetches, `/api/error-reporting/build-scripts` | Always | All |
| Inline scripts | `script-src 'unsafe-inline'` | Next.js flight data; `next-themes` pre-hydration script (`src/components/providers/ThemeProvider.tsx`) | Always | All |
| Inline styles | `style-src 'unsafe-inline'` | React `style` props, injected `<style>` (toasts, motion) | Always | All |
| `NEXT_PUBLIC_SUPABASE_URL` origin | `connect-src` (https), `connect-src` (wss, Realtime), `img-src` (Storage) | `src/lib/supabase/*`; Realtime channels in 10 files (notifications, messages, header bell, admin requests, provider profile); signed and public Storage URLs (`src/lib/vendorMedia.ts`, `DisputePanel`, `HomeownerJobDetailDialog`, `vendor/jobs`) | Always | All pages with a client; portals; provider pages |
| `blob:` / `data:` | `img-src` | Local photo previews (`request/page.tsx` `previewUrl`); inline SVG/CSS data URIs | Always | `/request`, vendor jobs |
| `https://us.i.posthog.com` | `connect-src` | `src/lib/analytics/client.ts` `api_host` (governance: project 753506, US Cloud) | `NEXT_PUBLIC_POSTHOG_ENABLED=1`, token and host set, **and** visitor opt-in | Public pages (analytics allowlist) |
| `https://us-assets.i.posthog.com` | `connect-src` (remote config `/array/<token>/config`), `script-src` (lazy `/static/*.js`, e.g. `recorder.js`) | posthog-js 1.453.0 request router: `<region>-assets.i.posthog.com` for US/EU, else the API host | As above; recorder only with `NEXT_PUBLIC_POSTHOG_REPLAY_ENABLED=1` | Public replay-safe pages |
| `blob:` | `worker-src` | posthog-js `recorder.js` starts its compression worker from a `blob:` URL (falls back to `data:`) | Replay on | Public pages |
| `https://o<id>.ingest[.us\|.de].sentry.io` | `connect-src` | `src/lib/observability/errorReporting/*` | **Dormant** until `NEXT_PUBLIC_SENTRY_DSN` is set (ADR-006) | All |
| `https://www.youtube.com`, `https://player.vimeo.com` | `frame-src` | `src/components/provider-profile/ProfileBusinessFacts.tsx` (embed of a provider's video URL) | Provider has a YouTube or Vimeo `video_url` | `/providers/[id]` |
| Stored image URLs | `img-src` | `logo_url`, `image_url`, `photo_url` rendered by `<img>` in 11 places (vendor profile, gallery, spotlight, planning, disputes, admin vendor) | Data-dependent | Home, providers, portals |
| `https://checkout.stripe.com`, Stripe billing portal | none (top-level navigation) | `checkout-review.tsx`, `request/page.tsx`, `dashboard/page.tsx` | Payments gate open | `/checkout/*`, `/request`, `/dashboard` |
| `https://api.resend.com` | none (server only) | `src/lib/ownerNotifications.ts` | Server | — |

Not found in `src/`: `next/script`, `dangerouslySetInnerHTML`, `<script>` tags, external stylesheets or fonts, forms posting off-site, OAuth popups, `postMessage`, service workers, `eval`, WebAssembly, geolocation, camera or microphone. `navigator.clipboard.writeText` is used (two vendor pages). `next/image` has no `remotePatterns`, so only local images are optimized.

## 4. Stripe

- No Stripe.js, Elements, or Stripe iframe on any route. The browser never talks to a Stripe origin by fetch or script.
- `checkout-review.tsx` and `request/page.tsx` call Edge functions (Supabase origin) that return a Checkout URL, then navigate the top-level window to it. `dashboard/page.tsx` does the same for the billing portal.
- CSP governs neither top-level navigation nor the return. `form-action 'self'` is unaffected: no form posts to Stripe.
- If Stripe.js or embedded Checkout is ever added, the policy will need `js.stripe.com`, `*.js.stripe.com`, `api.stripe.com` and `hooks.stripe.com` per Stripe's guidance. That is not proposed.

## 5. Proposed first PR: S3a (this branch)

### 5.1 What it sets, on every route (`next.config.ts` `headers()`, source `/:path*`)

| Header | Value | Why the behaviour is understood |
|---|---|---|
| `Content-Security-Policy-Report-Only` | §5.3 | Reports only; nothing is blocked. With no reporting endpoint, a violation appears only in the browser console and as a `securitypolicyviolation` event |
| `X-Content-Type-Options` | `nosniff` | Next.js and Vercel serve typed responses; route handlers set `Content-Type`. Blocks MIME sniffing of uploads served from the site origin (none today: uploads are on Supabase Storage) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | The browser default already; set explicitly so a browser or proxy change cannot widen it. PostHog has `save_referrer: false`; the video iframe sets the same policy itself |
| `X-Frame-Options` | `DENY` | No page of the app is framed by the app (one `<iframe>`, for external videos). Stripe is a redirect. Protects admin finance and portal actions from clickjacking. **Owner check OC-1:** nothing outside the repository embeds the site |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()` | None of these is used (§3). Features the video embeds request (autoplay, fullscreen, encrypted-media, picture-in-picture, accelerometer, gyroscope, clipboard-write) are left at the default |
| `X-Powered-By` | removed (`poweredByHeader: false`) | Framework disclosure only |

The headers apply to pages, route handlers, proxy redirects, `/public` files and `/_next/static` alike (Next.js applies `headers()` before the filesystem). The route spec checks a page, a proxy `307`, an API route, `robots.txt`, a `/public` image and a `404`.

### 5.2 Deliberately not in S3a

| Not set | Reason | Where it goes |
|---|---|---|
| Enforcing `Content-Security-Policy` | Needs the §7 evidence first | S3c |
| `Strict-Transport-Security` | Vercel's current HSTS is not observed (E-1). `includeSubDomains` would bind every `mercuriusmarketplace.com` subdomain, which the repository cannot list; `preload` is hard to undo | S3b, after E-1 and OC-2 |
| Nonces, hashes or SRI | Rendering decision (Q-S3-1) | S3c |
| `report-uri` / `report-to` endpoint | A public unauthenticated POST that would receive page URLs: needs URL minimization, rate limits and retention (Q-S3-3) | Optional S3b |
| `upgrade-insecure-requests` | Ignored in report-only (and logged as such); would break local `http://127.0.0.1` tests if enforced unconditionally | S3c, production only |
| `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `Cross-Origin-Embedder-Policy` | Not in MTS §11; COEP would break the video embeds and Storage images | Not proposed |

### 5.3 The report-only policy

Built at build time by `src/lib/security/securityHeaders.ts` from the `NEXT_PUBLIC_*` values the bundle inlines, so it names exactly what the shipped bundle contacts. For a production build with Supabase, PostHog US and no Sentry DSN it is (Supabase reference replaced):

```
default-src 'self';
script-src 'self' 'unsafe-inline' https://us-assets.i.posthog.com;
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob: https://<ref>.supabase.co;
font-src 'self';
connect-src 'self' https://<ref>.supabase.co wss://<ref>.supabase.co https://us.i.posthog.com https://us-assets.i.posthog.com;
frame-src https://www.youtube.com https://player.vimeo.com;
worker-src 'self' blob:;
object-src 'none';
base-uri 'self';
form-action 'self';
frame-ancestors 'none'
```

- PostHog origins appear only when `analyticsConfigured()` would be true (`NEXT_PUBLIC_POSTHOG_ENABLED=1`, token and an `https:` host). A custom host is used for both API and assets, as posthog-js does.
- The Sentry ingest origin appears only for a DSN that `errorReportingConfig` would accept (cross-checked by a unit test).
- `'unsafe-eval'` is added only in the `next dev` phase (React's debugging aids; Next.js guide).
- A missing or malformed Supabase URL names nothing, rather than failing the build. Under an enforcing policy that would break the site, so S3c must fail the build instead (Q-S3-5).
- **Strength today:** with `'unsafe-inline'` scripts, the policy limits where scripts, connections, frames, objects, base URLs and form posts can go. It does not stop an injected inline script. That is the Q-S3-1 decision.

## 6. Tests and local evidence

| Test | What it shows |
|---|---|
| `tests/unit/security-headers.test.ts` (33) | Exact header set and values; report-only key only, no enforcing CSP, no HSTS; the exact production-shaped policy; no `upgrade-insecure-requests`, `report-uri`, `report-to` or `sandbox`; eval only in dev; no Stripe origin; Supabase https/wss and http/ws twins and refusals; PostHog US, EU, custom and every "not configured" case; Sentry agreement with `errorReportingConfig` over 7 DSNs; `next.config.ts` applies one `/:path*` rule and drops `X-Powered-By` |
| `scripts/build-worker-config.test.mjs` (changed) | The worker limit still works with `next.config.ts` as a function of the phase |
| `tests/e2e/security-headers.spec.ts` | **Headers** on 20 paths against the production build: public (`/`, `/services`, `/providers`, `/how-it-works`, `/vendors/apply`), sign-in (`/login`, `/login/vendor`, `/register`, `/forgot-password`), homeowner and Stripe-adjacent (`/dashboard`, `/request`, `/checkout/<id>`), proxy redirects (`/admin`, `/admin/finance`, `/vendor`, `/vendor/jobs` → `307`), `/api/health`, `/robots.txt`, `/mercurius-logo.png`, a `404`. **No report-only violation** (events and console) while 15 pages render: 9 as a visitor, 2 as a homeowner (invoices tab, checkout review), 1 as a vendor, 2 as an admin (overview, finance). A control proves the watcher sees a report-only `img-src` violation and that nothing is blocked |

Local results are in §6.1. CI's `browser` job runs the new spec in its shard; CI is authoritative.

### 6.1 Local results (2026-12-15 ET)

Worktree `../mm-phase8-s3` at commit `386ff7f`, `node_modules` hard-linked from the S2b worktree (lockfile identical to `main`). Synthetic data only; nothing outside `127.0.0.1` reachable.

- **Build:** `npm run build` with CI's synthetic environment (`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55831`, synthetic anon key, one worker): `EXIT=0`. The built `routes-manifest.json` holds one header rule, source `/:path*`, with the five headers; its policy names `http://127.0.0.1:55831` and `ws://127.0.0.1:55831` and no PostHog or Sentry origin. The hosted project reference appears in 0 files under `.next/server` and `.next/static`.
- **Route spec:** `tests/e2e/security-headers.spec.ts` 25/25 passed on the first run (20 header paths, 4 page groups with no violation, 1 control), 2.9 min.
- **Mutation checks** (the built manifest edited, then restored byte-identical; the spec restored from git):
  - M-1: `connect-src` without the Supabase origins: all 4 page groups fail, caught by the header assertion first;
  - M-2: the same mutant with the header assertion removed from `render()`: all 4 page groups fail on the violation assertion, 86 `connect-src` reports for `http://127.0.0.1:55831`.
- **Unit:** `security-headers.test.ts` 33/33; full suite 112 files, 2,028 tests, all pass (`--exclude '.phase5-local/**'`).
- **Static checks:** `npm run lint` 0 errors (7 warnings, all pre-existing in `prototypes/booking-redesign/`); `tsc --noEmit` exit 0; `npm run scan:secrets` pass; `git diff --check` clean.
- **Not exercised locally (gaps):**
  - Realtime: the synthetic portal server has no Realtime endpoint, and M-2 produced no `ws://` report, so the `ws`/`wss` allowance is untested in a browser (E-5);
  - `/providers/[id]` with a gallery and a video embed (`frame-src`, stored image hosts): its spec builds data with its own route fulfilment; not included (E-3, E-5);
  - PostHog and Sentry origins: tested by unit only; the analytics and error-reporting lanes were not run (E-4);
  - the full browser suite was not run locally; CI runs it.

## 7. Evidence needed before enforcing CSP (S3c)

| # | Evidence | How | Needs |
|---|---|---|---|
| E-1 | Production response headers today: whether Vercel sends HSTS (value), and that S3a's headers arrive unchanged on a page, a proxy redirect, an API route and a static file | `curl -sI` of four production URLs after S3a deploys | Owner authorization (hosted read). **Met 2026-12-17 ET** (§14) |
| E-2 | No violation in CI's browser suite on S3a (this spec), across all three shards | CI on the PR and on the merge commit | None. **Met** (§11): CI run 49875624107 on `dbed387`, three browser shards |
| E-3 | The hosts named by stored image URLs (`vendors.logo_url`, gallery `image_url`, dispute `photo_url`, others in §3), **and of `vendors.video_url` values that are not YouTube or Vimeo** (S3b F-1: played by `<video>`, governed by `media-src`) | A SELECT of **distinct URL origins only** (no rows, no paths), or production console observation (E-5) | Owner authorization (hosted read). **Prepared 2026-12-17 ET (§15):** fields are `contractors.logo_url`, `contractor_gallery.image_url`, `job_photos.photo_url` and direct `contractors.video_url`; [draft authorization](PHASE-8-S3-E3-AUTHORIZATION-DRAFT.md). **Run once 2026-12-22 ET under the owner's authorization: checker passed (§21).** One stored origin, the linked project's own Supabase host, in the gallery and logo fields; none outside the report-only policy; every label count 0 |
| E-4 | Analytics lane (`test:analytics`, PostHog with replay on, real SDK and recorder) and error-reporting lane (`test:error-reporting`, synthetic DSN) report no violation | Add the watcher of §6 to those lanes, or read their console output | S3b; none hosted. **Done locally in S3b** (§12.3), CI on the S3b PR to confirm |
| E-5 | Production pages report no violation for real data and real configuration: provider profile with gallery and video, home spotlight, each portal with a live Realtime subscription (notifications bell, messages), checkout review, sign-in, analytics opted in | The owner (or an authorized session) opens each page with DevTools and records the console; or the S3b report endpoint over a dated window | Owner authorization; Q-S3-3. [Plan](PHASE-8-S3-E5-OBSERVATION-PLAN.md) prepared; not run |
| E-6 | Supabase Auth flows that leave and return (password reset, set password, invitation open) report nothing on return | Local synthetic plus E-5 | — **Local part done in S3b** (§12.3); E-5 remains |
| E-7 | A decision on scripts: keep `'unsafe-inline'`, or nonces (all pages dynamic; cost and caching change), or experimental SRI (static pages kept) | Q-S3-1; for nonces, a measured build and render comparison | Codex and owner |
| E-8 | The enforcing build fails on a missing or malformed Supabase URL rather than shipping a policy without it | Unit test in S3c | — |
| E-9 | Rollback: the enforcing step is one header key, so reverting it (or `vercel promote` of the prior deployment) restores report-only | Stated in the S3c PR | — |

Proposed order: **S3a** (this PR) → E-1, E-2 → **S3b** (E-4; optional report endpoint; HSTS after E-1 and OC-2) → E-3, E-5, E-6 over an agreed window → E-7 decided → **S3c** enforce, with E-8 and E-9.

## 8. Questions for Codex and owner checks

| # | Question |
|---|---|
| Q-S3-1 | Scripts: accept `'unsafe-inline'` for the enforcing step, or require nonces (every page dynamic) or experimental SRI? |
| Q-S3-2 | Accept `X-Frame-Options: DENY` and `frame-ancestors 'none'` now (OC-1), and the Permissions-Policy feature list? |
| Q-S3-3 | Reporting: none (console and tests only), or a `/api/csp-report` endpoint that keeps only directive, blocked origin and route template, rate limited, through O1 structured logs? |
| Q-S3-4 | HSTS: rely on Vercel's (after E-1), or set `max-age=63072000` without `includeSubDomains`, or with it after OC-2? `preload`? |
| Q-S3-5 | Missing or malformed `NEXT_PUBLIC_SUPABASE_URL` at build: name nothing (S3a, report-only) and fail only when enforcing (S3c)? |
| Q-S3-6 | Is a headers-only change merged under DEC-2026-037 like any code PR (merge = production release), with E-1 afterwards? |
| Q-S3-7 | (S3b F-1) Direct provider video: add `media-src 'self' <supabase>`, restrict `video_url` to YouTube/Vimeo, or decide after E-3? |
| Q-S3-8 | (S3b F-3b) Keep the explicit `wss://<ref>.supabase.co` in `connect-src` (redundant in Chromium), or drop it after a Safari/Firefox check? |
| OC-1 | Owner: does anything outside the repository frame the site (a partner page, a site builder, a kiosk)? |
| OC-2 | Owner: which `mercuriusmarketplace.com` subdomains exist and do all serve HTTPS (e.g. email link tracking, marketing)? |

## 9. Open S0/S1 decisions carried (unchanged by S3)

S3 is repository-only and does not depend on any of these; none is decided here.

- **S0:** no Codex disposition of the inventory, the proposed state changes (S0/S1 handoff §3), the slice sequence, or P8-D1..P8-D8. G-1 ADR mapping not done.
- **S1:** S1-1 / R3-2 (hosted storage-table grants narrower than the replay) open; S1-2 / R3-1 (CRLF) explained, redefinition not scheduled; S1-3 deployment provenance (OV-1 answered in part: Deploy to production on); S1-4 six missing and five withheld Edge secret names; S1-5 R5 Vercel not run (no scratch link); S1-6 / P8-D2 (one 24 h + 4.021 s backup interval, PITR billing unverified, no drill); S1-7 / AG-1 / P8-D1 (two admins, R2b not run); S1-8 runbook process point; S1-9 R6 optional.
- **Questions:** Q-S0-1, Q-S1-1..Q-S1-4 (S0/S1 handoff §5) unanswered. OV-5 (past logs of the retired function) open. K-10 and K-12 open.

## 10. Not done

No hosted read or write: no production `curl`, Vercel, Supabase or PostHog read; no environment value read. No merge, deployment, activation or configuration change. Booking, payment, scheduler and email stay closed. Sentry stays dormant; O3b stays postponed.

## 11. S3a merged; merge-commit CI (recorded 2026-12-17 ET)

- **#310 merged** 2026-12-16T18:44:52Z as `main` `dbed387`. Its tree, `a07d1b6…`, is identical to the reviewed head `dd9d42b`. Under DEC-2026-037 the merge is the production release, so the S3a headers are expected live in production. They have not been observed there (E-1, §13). No migration and no Edge function changed.
- **Merge-commit CI on `dbed387`, attempt 1, all succeeded:** CI run 49875624107 (six jobs: backend, lifecycle, application, browser 1/3, 2/3, 3/3; 18:44:55–19:17:30Z), Analytics privacy run 49875624367, Error reporting privacy run 49875624355. E-2 is met.
- No hosted read after the merge. Production READY not verified.

## 12. S3b: report-only CSP checks across the remaining lanes (branch `claude/phase8-s3b-csp-lanes`)

**Authority:** the owner's instruction of 2026-12-16 ET: "Prepare an S3b PR that adds CSP violation checks to the analytics and error-reporting browser lanes. Add local coverage where feasible for provider gallery and video routes, Realtime notifications, and Auth return flows. Keep CSP report-only and report any coverage gaps. … This prompt authorizes repository and local test work only." **Base:** `main` `dbed387`.

### 12.1 What changes (tests and CI path filters only; no `src/` change, the policy is unchanged)

| Path | Change |
|---|---|
| `tests/fixtures/csp-watcher.ts` (new) | One watcher per browser context, covering every page, navigation and same-origin frame: the `securitypolicyviolation` event, sent through a context binding so it survives navigation, and Chromium's console report. `expectOnlyAllowedCsp`: every violation is `report` (nothing enforced); none falls outside the test's declared allowances; every declared allowance was seen, waiting up to 5 s |
| `tests/e2e/security-headers.spec.ts` | S3a's page watcher replaced by the shared one. New: **Realtime**: homeowner, vendor and admin notification pages open a real socket to `ws://<stub>/realtime/v1/websocket` with no violation. **Auth returns**: forgot-password → the reviewed recovery link `/set-password?token_hash=…&type=recovery` → password set → portal; invitation open → Continue → `/set-password?…token_hash…&type=magiclink` → password set → `/invitation?…`; an expired-link error return; sign-in with `?redirect=` back to `/notifications`. The control's console text is matched across Chromium wordings |
| `tests/e2e/provider-profile-route.spec.ts` | The watcher runs on all 64 tests: gallery, full-photo viewer, before/after pairs, YouTube embed, service filters. New Vimeo embed test. The direct-video test declares the one violation it expects (F-1) |
| `tests/analytics/posthog.pw.ts` | The watcher runs on all 29 tests: consent, real SDK, remote config, recorder and its `blob:` worker, sign-in, profile and request flows. New test: the policy names the lane's PostHog API and assets hosts. One declared allowance on every page (F-2) |
| `tests/error-reporting/sentry-browser.pw.ts` | The watcher runs on all tests. New test: the production-build policy names the synthetic DSN's ingest origin (`https://o1.ingest.us.sentry.io`); six pages render with reporting on, and a real report is sent under the policy. The two tests that `eval` on purpose declare that report and must see it, which serves as the lane's own live control |
| `.github/workflows/analytics.yml`, `error-reporting.yml`, `gallery-management.yml` | `tests/fixtures/csp-watcher.ts` added to the path filters of the three workflows that run it |

### 12.2 Findings

- **F-1, inventory gap: direct provider video is `media-src`.** `ProfileBusinessFacts.tsx` embeds YouTube and Vimeo URLs. Any other `video_url` plays in a `<video src>`. The admin field "Promotional video URL" is free text. The policy sets no `media-src`, so the browser falls back to `default-src 'self'`. Under an enforcing policy, such a video from another host, including Supabase Storage, would not load. S3a §3 did not list it. The test pins the current report (`media-src`, the video URL). E-3 now includes `vendors.video_url`. **Q-S3-7:** add `media-src 'self' <supabase>`, restrict `video_url` to YouTube and Vimeo, or decide after E-3?
- **F-2, inventory gap: Vercel Web Analytics.** `src/components/providers/SiteAnalytics.tsx` (`@vercel/analytics` 2.0.1) loads `/_vercel/insights/script.js` from the site's own origin in a production build, which `'self'` covers. Under `next dev` it loads `https://va.vercel-scripts.com/v1/script.debug.js`. The analytics lane runs `next dev`, so every page there reports that one script (`script-src-elem`). It is declared there as a dev-only allowance; the policy is unchanged. S3a §3 should list Vercel Web Analytics (same-origin script and beacon).
- **F-3, test design and policy note: socket coverage.** (a) Playwright's `routeWebSocket` replaces `WebSocket` inside the page, so a routed socket never reaches the browser's CSP check. A routed Realtime test passes even when `connect-src` excludes the socket (mutation M-3c, first form). The Realtime tests therefore use a real socket. (b) Under CSP Level 3 matching, Chromium lets an `http:`/`https:` source match `ws:`/`wss:` on the same host and port. With the `ws://` entry removed, nothing reports (M-3, M-3b). The explicit `wss://<ref>.supabase.co` entry is redundant in Chromium. It is harmless, and kept for browsers that match more strictly. **Q-S3-8:** keep it (recommended), or drop it after a Safari and Firefox check?
- **O-1, observation outside S3 (for Codex, no change made): PKCE return on `/set-password`.** A recovery return as `/set-password?code=…` (the shape `{{ .ConfirmationURL }}` produces under PKCE) shows "This link has expired", even though the exchange succeeds and the session cookie is written. Locally, one `grant_type=pkce` request succeeded. Then the page's own `exchangeCodeForSession` found the verifier already used, and `priorUserId` was read after the client's URL detection had signed in, so the page treated the new session as the prior account. The reviewed template, `supabase/templates/password-recovery.html`, sends `?token_hash=…&type=recovery` instead, which works (§12.3). So this affects only links not built from the reviewed template, for example a hosted template that differs from the repository. Whether the hosted recovery template matches the repository is not verified here.

### 12.3 Local results (2026-12-16/17 ET, synthetic only; nothing outside `127.0.0.1` reachable)

Worktree `../mm-phase8-s3b` from `dbed387`, `node_modules` hard-linked from `../mm-phase8-s3` (lockfile identical).

- **Default lane:** a production build with CI's synthetic environment (`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55831`, one worker): `EXIT=0`.
  - `security-headers.spec.ts`: **32/32**, comprising S3a's 25 plus Realtime 3 and Auth returns 4.
  - `provider-profile-route.spec.ts`: **64/64**, including the new Vimeo test and the F-1 allowance seen.
- **Analytics lane** (`npm run test:analytics`, `next dev`): **29/29**. Every test passed its CSP after-check with only the F-2 allowance.
  - Local method: the lane needs a full Chromium (`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` set to Playwright's `chromium-1234`). Playwright's default `chromium-headless-shell` reports a headless browser brand, and PostHog drops its events as a bot. This fails with the watcher off too. CI uses the runner's Chrome, and `main`'s run 49875624367 passed.
  - Two earlier local runs failed in test bodies on cold `next dev` compiles (`/terms`, `/login`) and on the bot filter. Neither was caused by the watcher.
- **Error-reporting lane** (`npm run test:error-reporting`, its own production build with a synthetic DSN): **4/4** (build in the lane, one worker, full Chromium). The policy equals `contentSecurityPolicy()` for the lane's environment and contains `https://o1.ingest.us.sentry.io`. Six pages rendered with reporting on, and a real report was sent with no violation. Both `eval` tests saw their declared `script-src` report, so the watcher is live on a production build
- **Mutation checks.** In each, the built `.next/routes-manifest.json` was edited and then restored; sha256 `1aafec99…` was confirmed after each.
  - M-3 (`ws://` removed from `connect-src`): the Realtime tests fail, but on the header-equality assertion.
  - M-3b (the same, with the header assertion removed): **no report** (F-3b).
  - M-3c (Supabase sources path-scoped to `/rest/ /auth/ /functions/ /storage/`, header assertion removed): all 3 Realtime tests fail on the violation assertion, with only `connect-src` reports for `ws://127.0.0.1:55831/realtime/v1/websocket` (2, 2 and 3 reports). The same mutant against the first, routed form passed, which is F-3a.
  - M-4 (`player.vimeo.com` removed from `frame-src`): the Vimeo test fails on one `frame-src` report for `https://player.vimeo.com`; the YouTube test still passes.
  - The spec edits for M-3b/M-3c were restored from a byte-identical copy.
- **Static checks:** `tsc --noEmit` exit 0; `npm run lint` 0 errors (7 warnings, all pre-existing in `prototypes/booking-redesign/`); `npm run scan:secrets` pass; `git diff --check` clean; unit suite 112 files, 2,028 tests, all pass (`--exclude '.phase5-local/**'`; no unit test changed)

### 12.4 Coverage gaps (not closed by S3b)

1. **Stored image and video hosts** (E-3): every fixture image is a local path. Which hosts production rows name is unknown.
2. **PostHog in a production build:** the analytics lane is `next dev`. Its policy adds `'unsafe-eval'`, and Vercel Analytics differs (F-2). The production policy with PostHog on is checked by unit tests and by E-1/E-5, not in a browser lane.
3. **Violations inside workers** (the recorder's compression worker): these fire no `securitypolicyviolation` event in the page. The console capture is context-wide, but whether Playwright delivers worker console messages there is not verified. The recorder worker makes no network request today.
4. **Realtime join under the policy:** the real-socket tests prove the socket passes CSP, but the stub has no Realtime endpoint, so the join fails. The joined state is covered by the routed notification specs, which do not exercise CSP (F-3a).
5. **Other Realtime and media surfaces not separately watched:** messages (homeowner and vendor), admin requests, the vendor gallery manager and photo-service assignment (uploads, `blob:` previews, Storage), and the admin vendor logo. They use the same origins and are covered by E-5.
6. **Auth answers are synthetic.** Hosted Auth `/verify` and `/recover` are fetches to the Supabase origin (`connect-src`). Whether the hosted recovery template matches the repository is not verified (O-1).
7. **Chromium only.** Safari and Firefox matching (F-3b) and reporting are untested.
8. **Production** (E-1, E-5): nothing hosted was read.

## 13. E-1 authorization (drafted; given for 2026-12-17 ET, run in §14)

[PHASE-8-S3-E1-AUTHORIZATION-DRAFT.md](PHASE-8-S3-E1-AUTHORIZATION-DRAFT.md): four unauthenticated GETs to production, without following redirects: `/` (page), `/admin` (proxy `307`), `/api/health` (route handler) and `/mercurius-logo.png` (static). Only the status, the redirect path and the security headers are recorded, with the Supabase reference redacted. HSTS is recorded as observed (Q-S3-4). It includes the **OC-1 owner check for external embeds**, now urgent because `X-Frame-Options: DENY` is enforced and live, together with the remedy and rollback if anything frames the site.

**Not done in S3b:** no hosted write, merge, deployment or configuration change; the only hosted read is E-1 (§14). The policy and every enforced header are unchanged.

## 14. E-1 run: production response headers (2026-12-17 ET)

**Authority:** the owner's instruction of 2026-12-17 ET: "I authorize E‑1 on December 17, 2026 ET only. Use one session and follow the S3 E‑1 draft for four unauthenticated GETs to https://www.mercuriusmarketplace.com at /, /admin, /api/health, and /mercurius-logo.png. Record only the approved status, redirect path, and headers, with the Supabase reference redacted. Leave redirects unfollowed. Record external embed use as unknown unless I confirm it separately. This covers only those four requests."

**Preconditions (draft §4):**
1. OC-1: recorded as **unknown**, on the owner's instruction (§3 of the draft is unanswered).
2. Hostname `www.mercuriusmarketplace.com`, given by the owner. No apex request was made.
3. `origin/main` = `dbed387` at 16:30:52Z, with no change to `next.config.ts` or `src/lib/security/` since.
4. READY: the GitHub deployment record for `dbed387` (environment Production, id 8609847055, created 2026-12-16T18:45:22Z) has latest status `success`. This is a GitHub API read, not a Vercel or production read. It is the only basis; Vercel itself was not read.
5. One session, ET date 2026-12-17.

**Method:** the draft's command, once per URL, 16:31:35–16:31:37Z, using curl's header dump piped directly into an output filter that prints only the draft §2 fields. The filter keeps only the last head's status, the `Location` path without its query, and the eight listed headers, with `*.supabase.co` labels replaced by `<ref>`. Before the run, the filter was checked offline on a synthetic head that included a cookie, a Vercel id and a query string. Raw heads were not displayed or stored. No retry, no other request.

| # | Path | curl exit | Status | `Location` path |
|---|---|---|---|---|
| E1-1 | `/` | 0 | `200` | — |
| E1-2 | `/admin` | 0 | `307` | `/login` |
| E1-3 | `/api/health` | 0 | `200` | — |
| E1-4 | `/mercurius-logo.png` | 0 | `200` | — |

**Headers, identical on all four responses:**

| Header | Value |
|---|---|
| `content-security-policy-report-only` | `default-src 'self'; script-src 'self' 'unsafe-inline' https://us-assets.i.posthog.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://<ref>.supabase.co; font-src 'self'; connect-src 'self' https://<ref>.supabase.co wss://<ref>.supabase.co https://us.i.posthog.com https://us-assets.i.posthog.com; frame-src https://www.youtube.com https://player.vimeo.com; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` |
| `content-security-policy` | absent |
| `x-content-type-options` | `nosniff` |
| `referrer-policy` | `strict-origin-when-cross-origin` |
| `x-frame-options` | `DENY` |
| `permissions-policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()` |
| `x-powered-by` | absent |
| `strict-transport-security` | `max-age=63072000` |

**Checks (draft §2):**
1. The five S3a headers are present on all four responses with the §5.1 values: **pass**.
2. The CSP is report-only, with no enforcing header, and identical on all four. It **equals** `contentSecurityPolicy()` computed from source at `dbed387` for a production build with PostHog US enabled and no Sentry DSN (Supabase reference substituted). This matches the §5.3 example: production has PostHog configured, and Sentry is dormant: **pass**.
3. `X-Powered-By` absent: **pass**.
4. HSTS is **present**: `max-age=63072000` (two years), without `includeSubDomains` or `preload`. The repository does not set it (S3a §5.2), so it comes from the Vercel platform. This is the evidence Q-S3-4 was waiting for. Setting HSTS in the app would duplicate or change Vercel's header; `includeSubDomains` still depends on OC-2.
5. No deviation from expectation.

**Notes:**
- The proxy redirect (`307` → `/login`) and the static file served from Vercel's edge both carry the `headers()` set, as the local route spec showed.
- External embeds (OC-1) remain **unknown**. `X-Frame-Options: DENY` is confirmed enforced in production, so any framing of the site that exists is blocked now.
- E-3 (stored URL hosts) and E-5 (production console) are still unrun and need their own authorization.

## 15. E-3 prepared: stored URL origins query, synthetic evidence, draft authorization (2026-12-17 ET)

**Authority:** the owner's instruction of 2026-12-17 ET: "Prepare E-3 only in a separate worktree. Build a read-only query for Codex review that returns distinct URL origins for the stored image fields in the S3 inventory and direct provider video URLs, using the app's YouTube/Vimeo classification. Return only origins and aggregate counts for rejected or malformed inputs. … Test with synthetic data and draft the separate, dated authorization for one production read. … Leave CSP report-only. … Do not run any production read, reset a database, merge, deploy, set up a paid service or activate anything."
**Base:** `main` `bd1849b`, branch `claude/phase8-s3-e3-prep`, worktree `../mm-phase8-s3-e3`. **Nothing hosted was read.** The policy, `next.config.ts` and `src/` are unchanged.

### 15.1 S3b merged; workflows on the merge commit

- **#312 merged** by the owner 2026-12-18T03:07:55Z (22:07:55 ET, 2026-12-17) as `main` `bd1849b`. Its tree, `46a9054…`, is identical to the PR head `b0eff79`, which includes the E-1 run record (§14). GitHub records no review on #312.
- `next.config.ts`, `src/lib/security/` and `supabase/migrations/` are unchanged since `dbed387`. The latest migration is still `20261218001000` (254 files).
- Workflows on `bd1849b` (push, attempt 1):

  | Workflow | Run | Result |
  |---|---|---|
  | Error reporting privacy | 50214766244 | success |
  | Analytics privacy | 50214766253 | success |
  | Gallery management | 50214766261 | success |
  | CI | 50214766276 | success: six jobs (backend, lifecycle, application, browser 1/3, 2/3, 3/3), 03:07:57–03:35:32Z |

  E-4 (the analytics and error-reporting lanes with the CSP watcher) is confirmed in CI on `main`.

### 15.2 Fields read (correction to §3 and §7)

§3 and §7 name `vendors.logo_url`, gallery `image_url` and dispute `photo_url`. In the schema (`src/lib/supabase/database.types.ts`, migrations), the stored URL columns that reach an `<img>` or `<video>` as they are stored are these:

| Field | Directive | Rendered by (source at `bd1849b`) | What the app writes |
|---|---|---|---|
| `contractors.logo_url` | `img-src` | `ProviderCover`/`ProviderLogo`, `SpotlightProviders`, `ServicePlanning`, `HomeownerJobDetailDialog`, vendor profile, admin vendor | A Storage **signed URL** with its token: vendor profile and admin upload, TTL 10 years (`src/lib/vendorMedia.ts`, admin `uploadMedia`) |
| `contractor_gallery.image_url` | `img-src` | `ProfileMediaGallery`, `ProviderCover`, `GalleryManager`, `PhotoServiceAssignment`, `VendorProfilePanels` | Signed URL, as above |
| `job_photos.photo_url` | `img-src` | admin disputes, `<img src={photo.photo_url}>` | A Storage **path**, not a URL (`src/lib/requestPhotos.ts`, `DisputePanel`): O-E3-1 |
| `contractors.video_url` | `media-src` | `ProviderVideo` in `ProfileBusinessFacts.tsx`: `<video src>` for any value that does not match the YouTube or Vimeo regex | Admin free text ("Promotional video URL") |

Not read, with the reason:
- **Paths signed at render**, whose origin is the policy's Supabase URL: `service_requests.photo_proof_urls` (`HomeownerJobDetailDialog`), dispute submission `photo_path` (`DisputePanel` `EvidencePhoto`), and `vendor_applications.document_urls` (admin applications).
- `profiles.avatar_url`: no source renders it.
- Static service imagery and `next/image`: local files, and `next/image` has no `remotePatterns`.

### 15.3 The query and its output check (for Codex review)

| File | Role |
|---|---|
| `scripts/phase8-s3-e3-url-origins.sql` | One `SELECT`. It reads the four fields above from every row. For `video_url`, it skips values the app embeds, using the app's regexes with `[\w-]` and `\d` written as ASCII classes, as JavaScript reads them. Each remaining value is trimmed as a browser trims it. A value becomes an origin (`scheme://host[:port]`, lower case, default port dropped) only if all of these hold: the scheme is `http(s)`; exactly two slashes follow it; there is no `@`; the host is a plain ASCII DNS name or dotted-quad IPv4; and the port, if any, is 1–65535 without a leading zero. Anything else is counted under one of 11 fixed labels. Output: one row per distinct origin and field, with no count, plus a fixed grid of 44 label counts |
| `scripts/phase8-s3-e3-check.mjs` | Fail-closed check of the saved CSV before anyone reads it. It checks the exact header, five columns, printable ASCII without quotes, known field and directive pairs, origin syntax (no path, query, credentials or default port), known labels and numeric counts, strict order, all 44 label rows, and at most 200 origins per field. A refusal names the check, line count and line number, never a value. On a pass, it prints the rows with Supabase labels redacted (`<ref>` for the linked project, `<other-supabase-ref-N>` for any other) and per-field summaries, including `may_hide_origin`. It also holds the JavaScript reference model of the query |
| `scripts/phase8-s3-e3-fixtures.mjs` | 67 synthetic values covering every label and both video outcomes. They use reserved example hosts, documentation IPs and a synthetic Supabase ref. Signed-URL tokens are assembled at run time |
| `scripts/phase8-s3-e3-check.test.mjs` | Offline (vitest), listed below |
| `scripts/phase8-s3-e3-synthetic-check.mjs` | Runs the query in a throwaway container, listed in §15.4 |

The offline tests check:
- the model against every fixture, and against the browser URL parser (`new URL().origin`) for each accepted origin;
- drift pins: the app's two regexes and the `<video src>` fallback still appear in `ProfileBusinessFacts.tsx`; the SQL's copies, fields and labels match the checker's in order; and the SQL is one statement with no writing keyword;
- 20 refusal cases, each asserting that the message names no value;
- the 200-origin cap, empty tables and redaction.

### 15.4 Synthetic results (2026-12-17 ET; throwaway container only)

- **Offline:** `vitest run scripts/phase8-s3-e3-check.test.mjs`: **97/97**.
- **Database check** (`node scripts/phase8-s3-e3-synthetic-check.mjs`):
  - Setup: container `public.ecr.aws/supabase/postgres:17.6.1.155`, the version in `supabase/.temp/postgres-version`, bound to 127.0.0.1 and removed afterwards. It holds only the three tables and four columns the query reads.
  - The database is set `default_transaction_read_only = on` before each query run.
  - The query runs through the repository's Supabase CLI **2.116.0** `db query --db-url … -o csv`, over a direct database connection. *Corrected 2026-12-18 (§16.3): this read "the same client and format as the hosted run". The CLI and output option are the same, but the hosted run (`--linked`) goes through the Management API, which this check does not exercise.* The harness never passes `--linked`. `supabase/.temp/project-ref` is tracked, so every checkout is linked.

  | Run | Values | Output rows | Origins | SQL output = model, byte for byte | Checker |
  |---|---|---|---|---|---|
  | Fixtures | 67 | 63 | 19 | yes | pass |
  | Empty tables | 0 | 44 | 0 | yes | pass |
  | Fuzz, seed 20261217, 600 per field | 2,400 | 83 | 39 | yes | pass |

  - The fuzz set exercised every label except `blank`, which the fixtures cover: `nonstandard_slashes` 454, `scheme_other` 360, `userinfo` 321, `scheme_relative` 318, `relative` 205, `control_char` 174, `host_invalid` 136, `scheme_blob` 118, `scheme_data` 109, `port_invalid` 67. Origins 54; embedded videos 84.
  - Read-only control: a `create table` through the same client was refused (exit 1).
  - On the fixtures, none of 26 forbidden substrings (paths, `token=`, `?`, `#`, `@`, user names, fragments, ids) appears in the output. Redaction gave `https://<ref>.supabase.co` and `https://<other-supabase-ref-1>.supabase.co`.
- **Fixture output after the checker** (synthetic), summary lines:

  ```
  contractor_gallery.image_url: origins=4 rejected=15 may_hide_origin=15
  contractors.logo_url: origins=7 rejected=19 may_hide_origin=10
  contractors.video_url: origins=7 rejected=2 may_hide_origin=0
  job_photos.photo_url: origins=1 rejected=2 may_hide_origin=0
  ```

- **Mutation checks** (mutated copies in the session scratchpad, via `E3_SQL_FILE`, 200 fuzz values per field):
  - M-E3-1 (credentials check removed): fails on the fixtures. The counts move to `host_invalid`/`port_invalid`, and no user name reaches the output, because the host and port checks also reject it.
  - M-E3-2 (the app's ASCII classes replaced by `[[:alnum:]]`/`[[:digit:]]`): fixtures pass, fuzz fails (`relative` 19 against 23). The explicit ASCII classes are needed to match JavaScript.

### 15.5 Observations (for Codex; no change made)

- **O-E3-1, admin disputes shows job photos by path.** `job_photos.photo_url` holds a Storage path, written by both writers in source. Admin disputes renders it as `<img src>` without signing it, so the browser requests `/admin/<path>` from the site and no image loads. For CSP this is `'self'`. E-3's `relative` count for that field is inventory evidence only: how many stored values are relative at that instant. It is consistent with this observation but does not confirm it, or show how many disputes render one. *Corrected 2026-12-19 (§17): this read "will show how many rows are affected".* Pre-existing and outside S3.
- **O-E3-2, the app's video classification is narrower than its intent.**
  - Its Vimeo pattern needs digits straight after `vimeo.com/`. `https://player.vimeo.com/video/<id>`, `vimeo.com/channels/…` and similar are played as `<video src>`. That fails, and under enforcement it would also be a `media-src` report.
  - YouTube `shorts/` links and `watch?…&v=` links are not embedded either.
  - Both regexes are unanchored. Any URL containing `youtu.be/x`, for example in a query string, is embedded as YouTube, so nothing loads from its own host.

  E-3 copies this behaviour exactly, so it shows what the app would load today. Q-S3-7 should consider restricting the field rather than only adding `media-src`.
- **O-E3-3, stored signed URLs carry long-lived tokens.**
  - Logo and gallery values are signed URLs with a 10-year TTL, token included.
  - By design, every page that shows the image carries that token. It grants read of that one object only.
  - So the stored values hold tokens. E-3's query drops everything after the authority inside the database, so its output holds none.
  - Whether public vendor media should be stored as a path, or as a public URL, is outside S3.

### 15.6 What E-3 will establish

See the [E-3 draft](PHASE-8-S3-E3-AUTHORIZATION-DRAFT.md) §3. In short, it will give, at one instant:
- the hosts the stored image URLs and direct videos would load from, set against the deployed `img-src 'self' data: blob: https://<ref>.supabase.co` and the absent `media-src`;
- whether any stored URL names a candidate Supabase project reference other than the linked one. *Corrected 2026-12-19 (§17): this read "points at another Supabase project"; a redacted alias is a candidate, not a confirmed project;*
- how many values cannot be resolved to a host.

It does not prove that the URLs work, which values a page shows, browser behaviour, or anything about origins written later.

### 15.7 Remaining before an enforcing CSP (S3c)

| Item | State | Needs |
|---|---|---|
| E-3 | Prepared: query, checker, synthetic evidence, [draft](PHASE-8-S3-E3-AUTHORIZATION-DRAFT.md) | Codex review of §15 and the draft; then the owner's dated authorization of one read |
| E-5 | Not prepared. Production console on: a provider profile with gallery and video; the home spotlight; each portal with live Realtime (notifications bell, messages); checkout review; sign-in; analytics opted in. Also covers the E-6 hosted part, the coverage gaps in §12.4 (5–8), and any `may_hide_origin` values from E-3 | Q-S3-3 (DevTools by the owner, or a report endpoint, which would be a code change); owner authorization; the owner's own accounts only, no customer session; a dated window |
| E-6 (hosted) | Local part done (§12.3) | E-5. O-1: whether the hosted recovery template matches the repository is unverified |
| E-7 | Open | Q-S3-1: `'unsafe-inline'`, nonces or SRI |
| E-8 | Not written | S3c unit test: the build fails on a missing or malformed Supabase URL (Q-S3-5) |
| E-9 | Not written | Rollback statement in the S3c PR |
| Policy decisions | Open | Q-S3-7 (`media-src`, informed by E-3 and O-E3-2); the `img-src` additions or data clean-up from E-3; Q-S3-8 (`wss`); F-2 (list Vercel Web Analytics) |
| Other headers | Open | Q-S3-2 and OC-1 (external framing, still unknown, with `DENY` live); Q-S3-4 and OC-2 (HSTS: Vercel sends `max-age=63072000`; `includeSubDomains` waits on OC-2) |
| Review | Open | Codex review of S3a/S3b (#310 and #312 merged with no review recorded on GitHub) and of this E-3 preparation |

CSP stays report-only. Nothing in this section changes a header.

### 15.8 Questions for Codex

| # | Question |
|---|---|
| Q-E3-1 | The output has no per-field totals, per the owner's "only origins and aggregate counts for rejected or malformed inputs". Accepted values therefore cannot be reconciled with row counts. Add one `total_non_null` count per field? |
| Q-E3-2 | Values counted under labels that may hide a host (`userinfo`, `host_invalid`, `scheme_relative`, etc.): leave them to E-5, or prepare a second reviewed query that resolves them? Resolving them would, for example, punycode IDN hosts, or print the host of `userinfo` values without the credentials. |
| Q-E3-3 | O-E3-1 (admin dispute photos by path) and O-E3-2 (video classification): schedule as separate fixes outside S3? |
| Q-E3-4 | Is `contractors.website` in scope? It is a link (`<a href>`), not an embed, so CSP does not govern it. Excluded here. |

**Not done:** no production or other hosted read; no Supabase, Vercel, PostHog or Sentry read; no database reset (the throwaway container was created and removed by the harness; no existing stack was touched); no merge, deployment, activation or paid service; CSP report-only and the policy unchanged.

## 16. E-3 review corrections (2026-12-18 ET)

**Authority:** the owner's instruction of 2026-12-18 ET: "Prepare the TRACE-170 E-3 review corrections in a separate worktree. Start from current main and verify its exact-commit CI. Check the six migrations added by #311 and any subsequent changes against the four E-3 fields and the app's video classification. Fix Supabase project-reference redaction for Storage and Functions hostnames … Update the draft to flag data: and blob: direct-video counts, describe the direct-versus-linked transport accurately, and gate the checker on query success. Limit failure evidence to exit status and a sanitized error class. Keep the existing query scope and record the Codex dispositions in the existing S3 record. … No hosted checks, reset, merge, deploy, paid setup, or activation. Keep CSP report-only."
**Base:** `main` `bea7d95`, branch `claude/phase8-s3-e3-review-fixes`, worktree `../mm-phase8-s3-e3-fixes`. **Nothing hosted was read.** The query, the policy, `next.config.ts` and `src/` are unchanged.

### 16.1 Main and its CI

- **#313 (E-3 preparation)** was merged by the owner 2026-12-18T12:00:13Z as `5267d46`. Its tree equals the PR head `c219a76`. CI 50290799975 succeeded with six jobs, 12:00:25–12:26:26Z. GitHub records no review.
- **#311 (booking redesign, TRACE-171 to 174)** was merged by the owner 2026-12-18T13:43:24Z as `main` `bea7d95`, from head `3f5a8b6`. GitHub records no review. Workflows on `bea7d95` (push, attempt 1):

  | Workflow | Run | Result |
  |---|---|---|
  | Error reporting privacy | 50307645008 | success |
  | Analytics privacy | 50307645041 | success |
  | Gallery management | 50307645060 | success |
  | CI | 50307645116 | success: six jobs (backend, lifecycle, application, browser 1/3, 2/3, 3/3), 13:43:35–14:12:18Z |

- **#314 (homeowner email delivery status)** was merged by the owner 2026-12-19T12:43:05Z as `main` `f0bca40`, from head `57578f2`. GitHub records no review. `main` was merged into this branch on 2026-12-19 ET, without conflict, before the push. Workflows on `f0bca40` (push, attempt 1):

  | Workflow | Run | Result |
  |---|---|---|
  | Error reporting privacy | 50488797965 | success |
  | Analytics privacy | 50488798002 | success |
  | CI | 50488797970 | success: six jobs, 12:43:14–13:11:29Z |

### 16.2 #311 against the four E-3 fields and the video classification

- **Migrations.** #311 adds six: `20261220001000_plan_checkout`, `20261221001000_homeowner_suggestion_declines`, `20261222001000_plan_ready_notice`, `20261223001000_homeowner_email_outbox`, `20261224001000_homeowner_email_instant` and `20261225001000_homeowner_email_completion`. None of them names `contractors`, `contractor_gallery`, `job_photos`, any of the four columns or `r0_public_providers`. The latest migration is now `20261225001000`, file 260.
- **Video classification.** `ProfileBusinessFacts.tsx` and `publicProfile.ts` are unchanged, and so are `src/lib/security/` and `next.config.ts`. The drift pins pass.
- **New render sites in #311.** Both are `img-src` and read fields E-3 already covers:
  - `ChosenProviderCard` renders `<img src={photo.image_url}>`. The values are `contractor_gallery` rows read by `useChosenProviders`.
  - `useChosenProviders` passes `logo_url` from `r0_public_providers`, as stored, to the existing `ProviderLogo`. An empty string becomes `null`; the value is not trimmed, as E-3 assumes.
- **Other images and `vercel.json`.** `ServicePhoto` and the new service images are local files. `vercel.json` adds a cron only.
- **#314**, checked 2026-12-19 ET, adds one migration, `20261226001000_homeowner_email_delivery_status`, now file 261. It names none of the three tables, four columns or `r0_public_providers`. Its `src/` changes are in the homeowner email admin page, its API and cron routes, and `homeownerEmailDelivery.ts`, and render no stored URL.
- **Conclusion:** no new stored-URL field and no change to the video classification. The query scope stays as it is.

### 16.3 Codex dispositions and changes

The dispositions below are as relayed in the owner's instruction. Items with no disposition relayed stay open.

| Item (from the handoff of `c219a76`) | Disposition | Change |
|---|---|---|
| **F-1**: redaction missed Storage and Functions hosts (`<ref>.storage.supabase.co`, `<ref>.functions.supabase.co`) | Fix it; keep the service suffix and the port; use consistent aliases across host forms; add regression tests | `redact()` now matches any `http(s)` host under `supabase.co` or `supabase.in`, with an optional port. It replaces the first label, and any later label shaped like a reference (20 lower-case letters). The aliases are numbered in code-unit order of the reference, across all fields and forms, so one project has one alias everywhere. A new guard refuses the output if the linked reference survives anywhere (`refused: linked project reference outside a Supabase host`). Five fixtures added: Storage (linked and a second other project), Functions, port and `.supabase.in` |
| **F-2**: direct-video `data:`/`blob:` counts are blocked under `default-src 'self'` but were not flagged | Flag them in the draft | Draft §2 check 6. The checker adds `data_or_blob_outside_policy=<n>` to the `contractors.video_url` summary line. Two fixtures added |
| **F-3**: §15.4 said "the same client and format as the hosted run" | Describe the direct-versus-linked transport accurately | §15.4 corrected in place and marked; draft §1 "Transport"; header comment of the synthetic harness |
| Checker run whatever the query's result | Gate the checker on query success | Draft §1 command block: the checker reads the CSV only if the query exits 0 |
| Failure evidence (the draft said "the first error line"; refusals carried a line count and a line number) | Limit it to the exit status and a sanitized error class | New `--query-failed <status>` form. It reads the saved stderr and prints `query failed: exit=<n> class=<class>` with a class from a fixed list, exit 3. Refusals now read `refused: <check>` only. Draft §2 and §5 |
| Query scope | Keep it | SQL unchanged (blob `d6f763a0…`). So there is no per-field total (Q-E3-1) and no second query for host-hiding labels (Q-E3-2) in this run |
| Q-E3-3, Q-E3-4; O-E3-1..3 | None relayed | Open |

### 16.4 Results (2026-12-18 ET; offline and a throwaway container only)

- **Offline:** `vitest run scripts/phase8-s3-e3-check.test.mjs`: **122/122**, up from 97.
  - Run against the previous checker (`931a4d7b…`), 39 of the 122 fail. Those are every redaction, refusal-wording, video-flag and classifier test.
  - The new tests cover:
    - every Supabase host form, with port and service labels kept;
    - one alias per project across forms and fields;
    - a reference-shaped later label;
    - lookalike hosts left alone (`supabase.co.example.com`, `x.notsupabase.co`, `x.supabase.com`);
    - the survival guard;
    - the 20 refusals naming no digit or `line=`;
    - each error class, including stderr that contains a URL and a token, which is never echoed;
    - exit-status validation.
- **Database check** (`node scripts/phase8-s3-e3-synthetic-check.mjs`): the container and CLI are the same as in §15.4. The harness now also asserts all seven redacted host forms, and that no synthetic reference survives.

  | Run | Values | Output rows | Origins | SQL output = model, byte for byte | Checker |
  |---|---|---|---|---|---|
  | Fixtures | 74 | 68 | 24 | yes | pass |
  | Empty tables | 0 | 44 | 0 | yes | pass |
  | Fuzz, seed 20261217, 600 per field | 2,400 | 83 | 39 | yes | pass |

  Read-only control: write refused (exit 1). Container removed. The fixture summary lines after the checker:

  ```
  contractor_gallery.image_url: origins=5 rejected=15 may_hide_origin=15
  contractors.logo_url: origins=9 rejected=19 may_hide_origin=10
  contractors.video_url: origins=8 rejected=4 may_hide_origin=0 data_or_blob_outside_policy=2
  job_photos.photo_url: origins=2 rejected=2 may_hide_origin=0
  ```

- **Gate rehearsal.** The draft §1 block was extracted from the draft and run as written in a scratch directory, with `npx` replaced by a shell function, so there was no network and no CLI. The four cases:

  | Stub | Printed | `exit=` |
  |---|---|---|
  | Query exits 1; stderr carries an `ERROR:` line with a URL and a token | `query failed: exit=1 class=sql` | 3 |
  | Query exits 1 after printing part of the CSV; stderr `502 Bad Gateway` | `query failed: exit=1 class=server`; the checker never sees the partial CSV | 3 |
  | Query exits 0 with the fixture CSV; stderr the CLI's update notice | The checked output and `# check passed` | 0 |
  | Query exits 0 with an origin carrying a path and a token | `refused: origin row` | 2 |

  Neither the URL nor the token appeared in any printed line.
- **Unit suite and lint:**
  - `eslint scripts/phase8-s3-e3-*.mjs` is clean.
  - `vitest run` (`--maxWorkers=2`) passes: **117/117 files, 2,206/2,206 tests**, using the worktree's own `npm ci` (688 packages).
  - A first run against the main checkout's older `node_modules` failed to load five error-reporting files (`@sentry/core` missing). That environment did not match the branch; nothing in the branch was wrong.
  - The synthetic check and the gate rehearsal above were rerun on the final files.
- **After merging `main` `f0bca40` (2026-12-19 ET):** no E-3 script changed, and the blobs in §16.5 are unchanged.
  - E-3 tests: 122/122.
  - Full unit suite (`--maxWorkers=2`, dependencies unchanged): 118/118 files, 2,218/2,218 tests.
  - Synthetic container check: pass, with the same counts as above (fixtures 74/68/24, empty 44, fuzz 2,400/83/39); write refused; container removed.

### 16.5 Revised files (blobs, `git hash-object`)

| File | Before (`c219a76`) | After |
|---|---|---|
| `scripts/phase8-s3-e3-url-origins.sql` | `d6f763a0f8579e89e190c84b9b706ee18b4d6a30` | unchanged |
| `scripts/phase8-s3-e3-check.mjs` | `931a4d7b5c000fecc351533afd1feea0b77fba5f` | `a18ea454cadb39d9e202c8227791a0d092692e21` |
| `scripts/phase8-s3-e3-fixtures.mjs` | `70ac343c63277ed4a6d678d20b05f38af03370a6` | `8ad038246f6b1b5d3ce458f847c7b181749852d2` |
| `scripts/phase8-s3-e3-check.test.mjs` | `9efb3301a2777b67e83f700c68cf37ca31ac97ef` | `9247cc4d13b658aaabd87f70511f302cda929e12` |
| `scripts/phase8-s3-e3-synthetic-check.mjs` | `457a19eefa529a1073bfa2ff3409dd93fc7be10f` | `a9784da8a5e245b1cf175bd143b1bce3946304df` |

The commit is given in the handoff, since a file cannot name its own commit. The draft's `<reviewed-commit>` and `<blob>` placeholders are filled only after Codex clears the revision.

### 16.6 Questions for Codex re-review

| # | Question |
|---|---|
| Q-E3-5 | Transport: one difference between the Management API output and a direct connection remains untested. Any such difference would make the checker refuse and spend the one read. Accept that for one read, or rehearse the format first? A rehearsal would be a separate hosted read and needs its own authorization. |
| Q-E3-6 | Redaction treats the first label of any `*.supabase.co`/`.in` host as a reference. A hypothetical `cdn.<ref>.supabase.co` would print as `<other-supabase-ref-N>.<ref>.supabase.co`. It over-redacts and never under-redacts. Acceptable? |
| Q-E3-7 | Error classes match patterns in the CLI's likely messages; anything else is `unrecognized`. Only the class name is printed, so a wrong class loses precision but never leaks a value. Acceptable, or should every failure be recorded as one generic class? |
| Q-E3-1..4 | Q-E3-1 and Q-E3-2 are answered for this run by "keep the existing query scope". Q-E3-3 and Q-E3-4 stay open. |

**Not done:** no production or other hosted read; no Supabase, Vercel, PostHog or Sentry read; no database reset (one throwaway container, created and removed by the harness; the running `mercurius-hoa` local stack was not touched); no merge, push, deployment, activation or paid service; CSP report-only and the policy unchanged.

## 17. E-3 runbook follow-up (2026-12-19 ET)

**Authority:** the owner's instruction of 2026-12-19 ET: "#315 merged as 33208e1 before the final runbook corrections landed. Open a small follow-up PR from current main in a separate worktree. Make the E-3 command block preserve exit status after printing it. Rehearse 0 (pass), 2 (checker refusal), and 3 (query failure) against the stub. Treat redacted Supabase aliases as candidate project references and relative photo counts as inventory evidence only. Record the existing Q-E3-5 through Q-E3-7 rulings. Keep the SQL and checker unchanged if the runbook edits suffice. … Leave the authorization undated, preserve unrelated edits, and keep CSP report-only. No production reads, merge, deployment, or activation."
**Base:** `main` `33208e1`, branch `claude/phase8-s3-e3-runbook-followup`, worktree `../mm-phase8-s3-e3-followup`. **Nothing hosted was read.** The SQL, the checker, its tests and fixtures, the synthetic harness, the policy, `next.config.ts` and `src/` are unchanged. The [E-3 draft](PHASE-8-S3-E3-AUTHORIZATION-DRAFT.md) stays undated and not given.

### 17.1 #315 merged

#315 (E-3 review corrections, §16) was merged by the owner 2026-12-19T15:09:10Z as `main` `33208e1`, from head `bae1dd1`. The merge commit's tree equals the head's (`6045d60…`). GitHub records no review. CI on `33208e1` (push, attempt 1): run 50503027062, success: six jobs (backend, lifecycle, application, browser 1/3, 2/3, 3/3), 15:09:21–15:39:59Z. No other workflow ran on it.

### 17.2 Changes (runbook text only)

| Item | Before | After |
|---|---|---|
| Command block's own exit status (draft §1) | It ended with `echo "exit=$?"`, so the block's status was always the `echo`'s, 0, even after a refusal (2) or a failed query (3). A wrapper or the recording session reading `$?` would see success | `st=$?`, `echo "exit=$st"`, `(exit "$st")`. The printed line is unchanged, and the block's status is the same number. The subshell sets `$?` without closing the operator's shell. Any status other than 0, 2 or 3 counts as a failure |
| Redacted aliases (draft §2, check 3, §3; §15.6) | "`<other-supabase-ref-N>` … stored URLs from another Supabase project" | A **candidate** project reference. The checker replaces the first label of any `*.supabase.co`/`.in` host, and later reference-shaped labels, without knowing whether such a project exists. E-3 does not establish that the candidate is a project, which project, or whose |
| `relative` counts (draft §2, check 5; §15.5 O-E3-1) | "For `job_photos.photo_url`, a non-zero count confirms observation O-E3-1"; "will show how many rows are affected" | Inventory evidence only: how many stored values have no scheme and no host at that instant. Consistent with O-E3-1, not a confirmation; it says nothing about rendering, load success or the number of disputes |
| Q-E3-5 ruling | Open (§16.6) | Draft §1 "Transport" and a new §4 check 7: E-3 does not run until a separate, separately authorized hosted read has shown the `--linked -o csv` format the checker requires |
| Q-E3-7 ruling | Open (§16.6) | Draft §1 "The gate": the fixed class list is kept |

### 17.3 Rehearsal of the corrected block (2026-12-19 ET; offline, stubbed `npx`)

The draft §1 block was extracted verbatim from the draft (the first fenced block after `## 1.`) and run with `bash -c` in a scratch directory. A shell function replaced `npx`, so there was no network and no CLI. `W` pointed at this worktree, and the scratch `supabase/.temp/project-ref` held the synthetic reference. The stub's CSV is the reference model's output for the fixtures (`expectedCsv(FIXTURES)`), with one origin given a path and a token for the refusal case. Each case records both the printed `exit=` line and the block's own status.

| Case | Stub | First printed line | Printed | Block status | Same block from `33208e1` (control) |
|---|---|---|---|---|---|
| 0, pass | exits 0 with the fixture CSV; stderr the CLI's update notice | `field,directive,kind,value,count` (then `# check passed`) | `exit=0` | 0 | 0 / 0 |
| 2, checker refusal | exits 0 with an origin carrying a path and a token | `refused: origin row` | `exit=2` | 2 | `exit=2` / **0** |
| 3, query failure | exits 1; stderr an `ERROR:` line with a URL and a token | `query failed: exit=1 class=sql` | `exit=3` | 3 | `exit=3` / **0** |
| 3, query failure after partial output | exits 1 after 200 bytes of CSV; stderr `502 Bad Gateway` | `query failed: exit=1 class=server` | `exit=3` | 3 | `exit=3` / **0** |

- In no case did the path, the token or the stderr URL appear in any printed line.
- Run in the same shell with a following command, a failure stub left that shell running with `$?` 3 (`class=unrecognized` for the stub's `boom` stderr).
- The control shows the defect: the `33208e1` block printed the right number but returned 0 in every case.

**Offline checks on this branch:** `vitest run scripts/phase8-s3-e3-check.test.mjs` 122/122, using the worktree's own `npm ci` (688 packages); `eslint scripts/phase8-s3-e3-*.mjs` clean. The synthetic container check was not rerun: no script changed (§17.4).

### 17.4 Pinned files (blobs, `git hash-object`; equal to §16.5)

| File | Blob |
|---|---|
| `scripts/phase8-s3-e3-url-origins.sql` | `d6f763a0f8579e89e190c84b9b706ee18b4d6a30` |
| `scripts/phase8-s3-e3-check.mjs` | `a18ea454cadb39d9e202c8227791a0d092692e21` |
| `scripts/phase8-s3-e3-fixtures.mjs` | `8ad038246f6b1b5d3ce458f847c7b181749852d2` |
| `scripts/phase8-s3-e3-check.test.mjs` | `9247cc4d13b658aaabd87f70511f302cda929e12` |
| `scripts/phase8-s3-e3-synthetic-check.mjs` | `a9784da8a5e245b1cf175bd143b1bce3946304df` |

The commit is given in the handoff. The draft's `<reviewed-commit>` and `<blob>` placeholders stay unfilled until Codex clears it.

### 17.5 Rulings on Q-E3-5..7 (relayed by the owner 2026-12-19 ET)

| # | Ruling | Effect |
|---|---|---|
| Q-E3-5 (transport format untested) | Rehearse the format first, by a separate hosted read under its own authorization | New draft §4 check 7. That rehearsal is neither drafted nor authorized here, and E-3 cannot run before it |
| Q-E3-6 (over-redaction of the first label) | Accepted; aliases are candidate project references | Checker unchanged; wording in draft §2 and §3, §15.6 |
| Q-E3-7 (pattern-based error classes) | Keep the fixed class list | Checker unchanged; noted in draft §1 |

Still open: Q-E3-3 and Q-E3-4; O-E3-1..3.

**Not done:** no production or other hosted read; no Supabase, Vercel, PostHog or Sentry read; no container, database or reset; no merge, deployment or activation; the E-3 authorization undated and not given; the Q-E3-5 format rehearsal not drafted or run; CSP report-only and the policy unchanged.

## 18. Q-E3-5 format rehearsal prepared (2026-12-19 ET)

**Authority:** the owner's instruction of 2026-12-19 ET: "Continue Marketplace Phase 8 under TRACE-170. Prepare only the Q-E3-5 CSV format rehearsal required by the merged E-3 runbook §4 check 7. Use a single SELECT of fixed synthetic constants with no table references. Match the E-3 column order, text types, and row shape. Exercise the existing checker offline with the expected fixture. Draft the commands, permitted output, pass criteria, stop conditions, and a separate dated authorization for one linked rehearsal. Verify current main and its CI. Preserve unrelated edits. Return the draft for review. Do not run the hosted rehearsal, E-3, or E-5. Keep CSP report-only. No merge, deployment, migration, or activation."
**Base:** `main` `7a69459` (#320 merge), branch `claude/phase8-s3-q-e3-5-rehearsal`, worktree `../mm-phase8-q-e3-5`. **Nothing hosted was read.** The E-3 SQL, the checker, its tests, fixtures and synthetic harness, the policy, `next.config.ts` and `src/` are unchanged. Draft: [Q-E3-5 rehearsal draft](PHASE-8-S3-Q-E3-5-REHEARSAL-DRAFT.md), undated and not given.

### 18.1 Main and its CI

`main` `7a69459` (#320, homeowner event emails), push runs on that commit, all attempt 1: CI 50571532452 success (02:40:02–03:08:10Z, 2026-12-20 UTC); Analytics privacy 50571532458 success; Error reporting privacy 50571532457 success. Since #318 (`c3696fb`, the E-3 runbook follow-up of §17) no E-3 file changed on `main`; the §17.4 blobs are current.

### 18.2 Files

| File | Role |
|---|---|
| `scripts/phase8-s3-q-e3-5-format-rehearsal.sql` | One `SELECT` of 53 constant rows from a `VALUES` list. It names no table, view, function or schema. Same five columns, order and `order by` as E-3; every column `text` (the first tuple casts all five); origin rows with count `-` and all 44 label rows. Every value is synthetic (RFC 2606 hosts, an RFC 5737 address, the E-3 fixtures' synthetic Supabase references); the counts are arbitrary |
| `scripts/phase8-s3-q-e3-5-expected.csv` | The CLI output expected from it: 54 lines, 3,130 bytes, LF only, one trailing LF, SHA-256 `15b49e44…`. Pinned to LF in `.gitattributes` |
| `scripts/phase8-s3-q-e3-5-rehearsal.test.mjs` | 23 offline tests (below) |
| `.gitattributes` | One line: the fixture is `text eol=lf` |
| [Q-E3-5 rehearsal draft](PHASE-8-S3-Q-E3-5-REHEARSAL-DRAFT.md) | Commands, permitted output, pass criteria, stop conditions, R0 checks and the separate authorization text |
| [E-3 draft](PHASE-8-S3-E3-AUTHORIZATION-DRAFT.md) | §1 "Transport" and §4 check 7 point to the rehearsal draft; nothing else changed |

The tests check: the query is one constants-only `SELECT` (one `from`, followed by `(values`; no join, `with`, union, schema-qualified name or function call outside string literals; no writing keyword); the five text casts; E-3's column list and `order by`, read from `scripts/phase8-s3-e3-url-origins.sql`; the row shape per field (directive, the 11 labels in order, `-` on origin rows); the constants, sorted as `collate "C"` sorts, equal the fixture byte for byte; the fixture's format and SHA-256; only synthetic hosts; the unchanged E-3 checker passes the fixture with the synthetic reference and prints the expected redacted rows and summary lines; and the checker's answer to each format difference the rehearsal looks for (columns in name order, CRLF, quoting, no or altered header, reordered or lost rows, a blank line, a decimal count, `-` as empty, a notice line, empty output). A missing trailing LF passes the checker; the byte comparison catches it.

### 18.3 Results (2026-12-19 ET; offline and a throwaway container only)

- **Offline:** `vitest run scripts/phase8-s3-q-e3-5-rehearsal.test.mjs scripts/phase8-s3-e3-check.test.mjs`: **145/145** (23 new, 122 E-3), using the worktree's own `npm ci` (688 packages). `eslint` on both test files and `scripts/phase8-s3-e3-*.mjs`: clean.
- **Mutations** (applied in place one at a time, then restored; `cmp` confirmed both files byte-identical afterwards): all 8 caught — a table reference (`cross join public.contractors`), a count changed in the SQL only, the select list in name order, one text cast removed, one label row dropped, the fixture in CRLF, the `order by` without `collate "C"`, and a function call (`upper(…)`) around one literal.
- **Direct connection:** container `public.ecr.aws/supabase/postgres:17.6.1.155` (`supabase/.temp/postgres-version`), bound to 127.0.0.1 on a free port. Supabase CLI **2.116.0** `db query --db-url … -o csv -f scripts/phase8-s3-q-e3-5-format-rehearsal.sql`:
  - two runs, exit 0, each 3,130 bytes, 54 LF, 0 CR, SHA-256 `15b49e44…`: **byte-identical to the fixture**;
  - with `default_transaction_read_only = on` set on the database: exit 0, identical;
  - the E-3 checker passed the output with the synthetic reference;
  - write control (`create table`): refused, exit 1;
  - container removed. The running `mercurius-hoa` local stack was not touched. `--linked` was never passed.
  So the hosted rehearsal differs from this check only in the transport: the Management API.
- **Command block rehearsal:** the draft §2 block was extracted from the draft (the first fenced block after `## 2.`, 25 lines) and run with `bash -c` in a scratch directory, with `npx` replaced by an exported shell function: no network and no CLI. `W` pointed at this worktree. The stub always wrote the CLI's update notice to stderr.

  | Stub | Printed (besides rows) | `exit=` / block status |
  |---|---|---|
  | exits 0 with the fixture | `bytes: identical`, checker output (9 origin rows, 44 label rows, `# check passed`, summaries) | 0 / 0 |
  | exits 0, fixture in CRLF | `bytes: differ`; `shape: bytes=3184 lf=54 cr=54 quotes=0 header=different last_byte=0a`; `refused: carriage return` | 2 / 2 |
  | exits 0, no trailing LF | `bytes: differ`; `shape: bytes=3129 lf=53 cr=0 quotes=0 header=same last_byte=30` | 4 / 4 |
  | exits 0, columns in name order | `bytes: differ`; `shape: … header=different …`; `refused: header` | 2 / 2 |
  | exits 0, every field quoted | `bytes: differ`; `shape: … quotes=540 header=different …`; `refused: header` | 2 / 2 |
  | exits 0, a stdout line before the CSV naming an e-mail address and a 20-letter reference | `bytes: differ`; `shape: … lf=55 … header=different …`; `refused: header` | 2 / 2 |
  | exits 1; stderr an `ERROR:` line with a URL and a token | `query failed: exit=1 class=sql` | 3 / 3 |
  | exits 1 after 200 bytes of CSV; stderr `502 Bad Gateway` | `query failed: exit=1 class=server` | 3 / 3 |

  In no case did the stub's e-mail address, reference, URL or token appear in any printed line. Followed by another command in the same shell, a failure left `$?` at 3.

### 18.4 What the rehearsal would settle, and what stays open

A pass satisfies E-3 draft §4 check 7 for CLI 2.116.0 on its date. It reads no table, so it says nothing about production data, E-3's access to its four tables, E-3's runtime, or output larger than 53 rows (rehearsal draft §6). E-3 still needs its own dated authorization and its own §4 checks.

### 18.5 Pinned files (blobs, `git hash-object`)

| File | Blob |
|---|---|
| `scripts/phase8-s3-q-e3-5-format-rehearsal.sql` | `8c870ada2555837a1e9c75d94a8c611dc7917d17` |
| `scripts/phase8-s3-q-e3-5-expected.csv` | `e2742db5cec3bcf13f87b89db1e7de185caed6a9` (SHA-256 of the file `15b49e442ec7355d820f84376a743042af2c28f3a09d7d85198bd4dd5a58c5e4`) |
| `scripts/phase8-s3-q-e3-5-rehearsal.test.mjs` | `b1d376ac991b10d2e8aa72525ceb054b5b4c92d9` |
| `scripts/phase8-s3-e3-check.mjs` | `a18ea454cadb39d9e202c8227791a0d092692e21` (unchanged, §17.4) |
| `scripts/phase8-s3-e3-url-origins.sql` | `d6f763a0f8579e89e190c84b9b706ee18b4d6a30` (unchanged, §17.4) |

The commit is given in the PR, since a file cannot name its own commit. The rehearsal draft's `<reviewed-commit>` and `<blob>` placeholders stay unfilled until Codex clears it; the authorization date is the owner's to fill.

### 18.6 Questions for Codex

Q-R-1..4 in the rehearsal draft §9: whether 53 rows is enough; whether the owner may read `.err` after a failed rehearsal; whether E-3 should require a recent rehearsal with the same CLI; and whether `exit=4` (bytes differ, checker passes) may ever be accepted. Still open from earlier: Q-E3-3, Q-E3-4; O-E3-1..3.

**Not done:** no hosted rehearsal, E-3 or E-5; no production or other hosted read; no Supabase, Vercel, PostHog or Sentry read; no database reset (one throwaway container, created and removed); no merge, deployment, migration or activation (the branch is pushed for review only); both authorizations undated and not given; CSP report-only and the policy unchanged.

## 19. Q-E3-5 final review handoff (2026-12-20 ET)

**Authority:** the owner's instruction of 2026-12-20 ET: "Prepare the final Q-E3-5 review handoff for Marketplace Phase 8, TRACE-170. PR #322 is already merged. Verify current main and exact-commit CI, pin the reviewed SQL, fixture and checker, and record the Q-R-1 through Q-R-4 recommendations from this review. Return the one-run authorization wording with the date blank for Josh. Repository and offline checks only. Do not run the rehearsal, E-3 or E-5. Preserve unrelated edits and keep CSP report-only."
**Base:** `main` `92c0e30` (#322 merge), branch `claude/phase8-s3-q-e3-5-handoff`, worktree `../mm-phase8-q-e3-5-handoff`. **Nothing hosted was read.** Only governance text and the handoff changed; no script, fixture, test, policy, `next.config.ts` or `src/` file did.

### 19.1 #322 merged; main and its CI

- #322 merged at 2026-12-20T15:27:07Z as `92c0e3032022b6cd279a726b570ca08d8b6d1503`. Its head was `4a1f438`: the reviewed commit `e9f1d8e` plus two merges of `main` (`196a2b5`, `4a1f438`) that touched no rehearsal or E-3 file. No GitHub review is recorded on the PR; the Supabase and CodeRabbit bots only posted that they skipped it.
- PR-head CI on `4a1f438`: pull_request run 50625467865 success; push run 50625464147 success.
- `main` `92c0e30` (origin/main at handoff): push CI 50643801706 **success**, attempt 1 (15:27:09–15:56:38Z, 2026-12-20 UTC; backend, lifecycle, application and browser 1–3 all success). Analytics privacy and Error reporting privacy did not trigger on this commit; their last `main` runs (on `403c88e`, #323) succeeded: 50582378975 and 50582378894.

### 19.2 Pinned files (blobs at `92c0e30`; identical at `e9f1d8e` and `4a1f438`)

| File | Blob | SHA-256 of the working file |
|---|---|---|
| `scripts/phase8-s3-q-e3-5-format-rehearsal.sql` | `8c870ada2555837a1e9c75d94a8c611dc7917d17` | `29a1d4f7dc3a6328c57a0990896c93a51493485c71a5238d235ba753d36bfa08` |
| `scripts/phase8-s3-q-e3-5-expected.csv` | `e2742db5cec3bcf13f87b89db1e7de185caed6a9` | `15b49e442ec7355d820f84376a743042af2c28f3a09d7d85198bd4dd5a58c5e4` |
| `scripts/phase8-s3-e3-check.mjs` | `a18ea454cadb39d9e202c8227791a0d092692e21` | `c3cbb1a20a62e01e19c0d8b508b113a9b161ca655cac5f21101634d4c3eeb662` |
| `scripts/phase8-s3-q-e3-5-rehearsal.test.mjs` | `b1d376ac991b10d2e8aa72525ceb054b5b4c92d9` | — |
| `scripts/phase8-s3-e3-url-origins.sql` (E-3, unchanged) | `d6f763a0f8579e89e190c84b9b706ee18b4d6a30` | — |

`.gitattributes` gives the fixture `eol: lf` and `text: set` (`git check-attr`). The rehearsal draft §5 and §7 now name these blobs and the reviewed commit `92c0e30`, in place of the placeholders.

### 19.3 Offline checks on `92c0e30` (2026-12-20 ET)

- `npm ci` (688 packages); `npx vitest run scripts/phase8-s3-q-e3-5-rehearsal.test.mjs scripts/phase8-s3-e3-check.test.mjs`: **145/145** (2 files).
- The checker on the fixture (`--project-ref abcdefghijklmnopqrst`): exit 0, 59 lines. Its nine origin rows, `# check passed` and four summary lines are identical (`diff`) to the text in the rehearsal draft §3.
- `npx supabase --version`: `2.116.0` on stdout. The CLI's update notice (v3.7.0 available) goes to **stderr** only, so in the §2 block it lands in `.err` and cannot change the saved CSV (§16 rehearsed the same case for E-3).

### 19.4 Q-R-1..4 recommendations (for Codex to rule)

In full in the rehearsal draft §9. In short: **Q-R-1** keep 53 rows, with size listed under "does not establish"; **Q-R-2** keep the class only and nobody opens `.err` in this run, and any later reading by the owner is a separate decision; **Q-R-3** yes: E-3 §4 check 7 to require the same CLI 2.116.0 and the same linked project, and E-3 within 7 ET days of the pass; not applied, since it changes the E-3 draft; **Q-R-4** agree that `exit=4` fails and the `shape:` line alone cannot clear it. None changes the rehearsal's §2 block, §3, §4 or §7.

### 19.5 Authorization status

The rehearsal draft §7 text is complete except the date (`____-__-__`), which is the owner's to fill. It is not given. E-3's own authorization stays undated and not given, and E-3 §4 check 7 stays unmet until a rehearsal passes. Still open: Q-R-1..4 (Codex), Q-E3-3, Q-E3-4; O-E3-1..3.

**Not done:** no rehearsal, E-3 or E-5; no production or other hosted read; no Supabase, Vercel, PostHog or Sentry read; no merge, deployment, migration or activation; both authorizations undated and not given; CSP report-only and the policy unchanged.

## 20. Q-E3-5 format rehearsal run once: PASS (2026-12-21 ET)

**Authority:** the owner, 2026-12-21 ET: "I authorize one Q-E3-5 CSV format rehearsal for Marketplace Phase 8, TRACE-170, on [date] ET. Use the pinned files and follow §§2, 5 and 7 of the merged rehearsal draft. First confirm current main CI passed and all preflight checks are green. Run the constants-only query once against the verified linked Supabase project. Record only the permitted result and stop on any failure or mismatch. This authorization covers the rehearsal only. E-3, E-5, migrations, deployments and activation remain outside this approval." The date was left as a placeholder, so nothing ran until the owner supplied it: "Authorized for today, 2026-12-21 ET".

### 20.1 Preflight (rehearsal draft §5), all passed before the query

| Check | Result |
|---|---|
| 1. `main` and CI | `main` `c7ac4eb04d44e7f9bc5eb751c6b4886e97a69863` (#329 merge) contains `92c0e30`; its CI 50896332059 succeeded on attempt 1 |
| 2. Pinned files | Clean detached worktree at `92c0e3032022b6cd279a726b570ca08d8b6d1503`. Working-file blobs: SQL `8c870ada2555837a1e9c75d94a8c611dc7917d17`, checker `a18ea454cadb39d9e202c8227791a0d092692e21`, fixture `e2742db5cec3bcf13f87b89db1e7de185caed6a9`; fixture SHA-256 `15b49e442ec7355d820f84376a743042af2c28f3a09d7d85198bd4dd5a58c5e4` |
| 3. Offline tests | 145/145, run in the handoff worktree (it has the dependencies installed); its rehearsal and E-3 files are identical to the pinned ones |
| 4. CLI and project | Supabase CLI 2.116.0. Linked project checked from local files only: `supabase/.temp/project-ref` equals the reference recorded earlier as production, `linked-project.json`'s `ref` and the Supabase host in `.env.local`. Not printed or recorded |
| 5. One session, one date | 2026-12-21 ET; start time below |

The §2 block was taken from the merged draft and run as written (25 lines, SHA-256 prefix `d0aa0df5a299`, the text rehearsed offline in §18.3; the same at `92c0e30` and `c7ac4eb`).

### 20.2 Result

**Start** 2026-12-21T21:20:57Z, **end** 2026-12-21T21:21:02Z. One run. Block status 0. It printed `bytes: identical`, the checker's output and `exit=0`. The checker's origin rows and summary (synthetic constants; `<ref>` is the synthetic reference, not production's):

```
contractor_gallery.image_url,img-src,origin,https://<ref>.storage.supabase.co,-
contractor_gallery.image_url,img-src,origin,https://photos.example.com,-
contractors.logo_url,img-src,origin,http://img.example.org:8080,-
contractors.logo_url,img-src,origin,https://198.51.100.7,-
contractors.logo_url,img-src,origin,https://<ref>.supabase.co,-
contractors.logo_url,img-src,origin,https://<other-supabase-ref-1>.supabase.co,-
contractors.video_url,media-src,origin,https://media.example.com,-
contractors.video_url,media-src,origin,https://player.vimeo.com,-
job_photos.photo_url,img-src,origin,http://<ref>.supabase.co:54321,-
# check passed
# contractor_gallery.image_url: origins=2 rejected=4 may_hide_origin=3
# contractors.logo_url: origins=4 rejected=15 may_hide_origin=0
# contractors.video_url: origins=2 rejected=6 may_hide_origin=0 data_or_blob_outside_policy=2
# job_photos.photo_url: origins=1 rejected=1024 may_hide_origin=0
```

The other printed lines were the header and the 44 label rows, which are the fixture's own.

**Verdict: PASS** on all four criteria of the rehearsal draft §4.

### 20.3 What follows

- E-3 draft §4 check 7 is satisfied. **E-3 is still not authorized**; it needs its own dated authorization and its own §4 checks, and Codex reviews this result first.
- The pass covers CLI 2.116.0 on this date and what the rehearsal draft §6 lists. It says nothing about production data, access to the four tables, E-3's runtime, or larger output.
- The rehearsal authorization is spent. Another run needs a new one.
- Still open: Q-R-1..4 (Codex). Q-R-3, if accepted as recommended, would require E-3 within 7 ET days of this pass. Also Q-E3-3, Q-E3-4; O-E3-1..3.

**Not done:** no second run; this session did not open the saved output or error file (only the block's own comparison and checker read the output), and both stay in the git-ignored folder; no E-3 or E-5; no table read; no migration, deployment, configuration change or activation; CSP report-only and the policy unchanged.

## 21. E-3 run once: checker passed (2026-12-22 ET)

**Authority:** the owner, 2026-12-22 ET. The pins were given in an authorization whose date was still a placeholder:

> I authorize one read-only E-3 media-origin inventory for Marketplace Phase 8, TRACE-170, on [YYYY-MM-DD] ET, by one session. Use the merged E-3 runbook and these reviewed pins: Commit: e50bd9fafdec794a2f6b164d05dca904dddb023d; SQL blob: d6f763a0f8579e89e190c84b9b706ee18b4d6a30; Checker blob: a18ea454cadb39d9e202c8227791a0d092692e21. Before running, verify that current main contains the pinned commit, CI passed on current main, and all §4 preflight checks pass. Use Supabase CLI 2.116.0 and the same verified linked production project as the December 21 rehearsal. Record only the output permitted by the runbook. Stop on any failure without retrying. This authorizes E-3 only. No E-5, writes, migrations, deployments, or activation. Keep CSP report-only.

The date followed: "I authorize one read-only E‑3 run on December 22, 2026 ET, using the reviewed e50bd9f pins, once current main CI passes and all §4 preflight checks are green." Nothing ran before that.

**Codex acceptance of the rehearsal:** the owner states (2026-12-22 ET, relayed to this session) that Codex accepted the Q-E3-5 rehearsal result (§20) in chat **before** the December 22 authorization. That meets the condition in E-3 draft §4 check 7. #335 has **no GitHub review entry**, so the chat is the only source. This session has not seen the chat and records no quotation or time for it. *Corrected 2026-12-22: the first version of this section (`dfbd085`) said no Codex review was recorded and that the owner authorized E-3 despite that. It reflected GitHub only.*

### 21.1 Preflight (E-3 draft §4), all passed before the query (10:43 ET)

| Check | Result |
|---|---|
| 1. Commit and CI | `main` `e50bd9fafdec794a2f6b164d05dca904dddb023d` (#335 merge) is the pinned commit; its CI 51091830920 succeeded on attempt 1 (all six jobs) |
| 2. Pinned files | `W` was a clean detached worktree at `e50bd9f`. Working-file blobs: SQL `d6f763a0f8579e89e190c84b9b706ee18b4d6a30` (unchanged since `c219a76`), checker `a18ea454cadb39d9e202c8227791a0d092692e21` (unchanged since `0b37af5`) |
| 3. Offline tests | `scripts/phase8-s3-e3-check.test.mjs` 122/122 at `e50bd9f` |
| 4. Columns unchanged | The 12 migrations from `20261226001000` (already checked at revision time) through `20270106001000` (the latest on `main`), 11 of them new, were searched for the four columns and the three tables, and every line naming a table was read. None names `logo_url`, `video_url`, `image_url` or `photo_url`, or alters, writes or adds a trigger or policy on `contractors`, `contractor_gallery` or `job_photos`. Three read `public.contractors` (`user_id` lookups and joins) only. `ProfileBusinessFacts.tsx` unchanged since `f0bca40` |
| 5. CLI and project | Supabase CLI 2.116.0. The linked project is the one the December 21 rehearsal used, checked from local files only: `supabase/.temp/project-ref` equals the reference recorded as production, `linked-project.json`'s `ref` and the Supabase host in `.env.local`. Not printed or recorded |
| 6. One session, one date | 2026-12-22 ET; times below |
| 7. Format rehearsal | Passed 2026-12-21 ET (§20) |

The §1 block was taken from the draft at `e50bd9f` and run as written. It is 13 lines, SHA-256 prefix `1ab0bb23f77e`, identical to the block at `c3696fb` (#318 merge) that §17.3 rehearsed. No earlier `e3-origins.*` file existed.

### 21.2 Result

**Start** 2026-12-22T15:43:38Z, **end** 2026-12-22T15:43:41Z. One run. Block status 0. The checker's output in full, as §2 of the draft allows (`<ref>` is the linked project's reference):

```
field,directive,kind,value,count
contractor_gallery.image_url,img-src,origin,https://<ref>.supabase.co,-
contractor_gallery.image_url,img-src,rejected,blank,0
contractor_gallery.image_url,img-src,rejected,control_char,0
contractor_gallery.image_url,img-src,rejected,host_invalid,0
contractor_gallery.image_url,img-src,rejected,nonstandard_slashes,0
contractor_gallery.image_url,img-src,rejected,port_invalid,0
contractor_gallery.image_url,img-src,rejected,relative,0
contractor_gallery.image_url,img-src,rejected,scheme_blob,0
contractor_gallery.image_url,img-src,rejected,scheme_data,0
contractor_gallery.image_url,img-src,rejected,scheme_other,0
contractor_gallery.image_url,img-src,rejected,scheme_relative,0
contractor_gallery.image_url,img-src,rejected,userinfo,0
contractors.logo_url,img-src,origin,https://<ref>.supabase.co,-
contractors.logo_url,img-src,rejected,blank,0
contractors.logo_url,img-src,rejected,control_char,0
contractors.logo_url,img-src,rejected,host_invalid,0
contractors.logo_url,img-src,rejected,nonstandard_slashes,0
contractors.logo_url,img-src,rejected,port_invalid,0
contractors.logo_url,img-src,rejected,relative,0
contractors.logo_url,img-src,rejected,scheme_blob,0
contractors.logo_url,img-src,rejected,scheme_data,0
contractors.logo_url,img-src,rejected,scheme_other,0
contractors.logo_url,img-src,rejected,scheme_relative,0
contractors.logo_url,img-src,rejected,userinfo,0
contractors.video_url,media-src,rejected,blank,0
contractors.video_url,media-src,rejected,control_char,0
contractors.video_url,media-src,rejected,host_invalid,0
contractors.video_url,media-src,rejected,nonstandard_slashes,0
contractors.video_url,media-src,rejected,port_invalid,0
contractors.video_url,media-src,rejected,relative,0
contractors.video_url,media-src,rejected,scheme_blob,0
contractors.video_url,media-src,rejected,scheme_data,0
contractors.video_url,media-src,rejected,scheme_other,0
contractors.video_url,media-src,rejected,scheme_relative,0
contractors.video_url,media-src,rejected,userinfo,0
job_photos.photo_url,img-src,rejected,blank,0
job_photos.photo_url,img-src,rejected,control_char,0
job_photos.photo_url,img-src,rejected,host_invalid,0
job_photos.photo_url,img-src,rejected,nonstandard_slashes,0
job_photos.photo_url,img-src,rejected,port_invalid,0
job_photos.photo_url,img-src,rejected,relative,0
job_photos.photo_url,img-src,rejected,scheme_blob,0
job_photos.photo_url,img-src,rejected,scheme_data,0
job_photos.photo_url,img-src,rejected,scheme_other,0
job_photos.photo_url,img-src,rejected,scheme_relative,0
job_photos.photo_url,img-src,rejected,userinfo,0
# check passed
# contractor_gallery.image_url: origins=1 rejected=0 may_hide_origin=0
# contractors.logo_url: origins=1 rejected=0 may_hide_origin=0
# contractors.video_url: origins=0 rejected=0 may_hide_origin=0 data_or_blob_outside_policy=0
# job_photos.photo_url: origins=0 rejected=0 may_hide_origin=0
exit=0
```

### 21.3 Checks applied to the record (E-3 draft §2)

1. **Policy.** The one origin, `https://<ref>.supabase.co`, in `contractor_gallery.image_url` and `contractors.logo_url`, is already in the deployed report-only `img-src 'self' data: blob: https://<ref>.supabase.co`.
2. **Outside the policy:** none, for the origins of these four fields at the time of the run. Values matched by the app's YouTube/Vimeo patterns are not in E-3's output.
3. **Other candidate references:** none (`<other-supabase-ref-N>` does not appear).
4. **`may_hide_origin`:** 0 in all four fields, so E-3 is complete for each of them.
5. **`relative`:** 0 in all four fields.
6. **`data_or_blob_outside_policy`:** 0.

`contractors.video_url` and `job_photos.photo_url` returned no origin and no label count. The query reads only non-null values, and for video only those the app's YouTube/Vimeo patterns do not match. So in this snapshot there was no such direct-video value and no dispute photo value.

### 21.4 What the CSP conclusions cover

**Scope:** `contractor_gallery.image_url`, `contractors.logo_url`, `contractors.video_url` (values the app does not embed as YouTube or Vimeo) and `job_photos.photo_url`, as stored at 2026-12-22T15:43:38Z–15:43:41Z. Nothing below reaches beyond that.

- **`img-src`:** in that snapshot, the three image fields held no origin missing from the report-only `img-src`.
- **`media-src` (Q-S3-7):** in that snapshot, `contractors.video_url` held no value the app would play through `<video>`. This does not decide Q-S3-7. The field is free text, so such a value can be saved at any time.
- **Not concluded:** that the policy is complete, that any other field, page, script, connection or frame complies, that a browser reports no violation, or that CSP is ready to enforce. E-5 to E-9 (§7) are still open.

### 21.5 Codex dispositions

The owner's instruction of 2026-12-22 ET asks for these to be recorded. **Their text is not in the repository, on GitHub (#322, #329, #335, #339) or in this session,** so no outcome is entered here. Claude's Q-R recommendations (rehearsal draft §9) are not dispositions. Each row is filled only from Codex's own text.

| Item | Subject | Codex disposition |
|---|---|---|
| Q-R-1 | Rehearsal size (53 rows) | Text awaited |
| Q-R-2 | Error class only on a failed query | Text awaited |
| Q-R-3 | Rehearsal-to-E-3 interval and same CLI | Text awaited. E-3 ran the ET day after the rehearsal, with the same CLI and project |
| Q-R-4 | `exit=4` is a failure | Text awaited |
| Q-E3-3 | Schedule O-E3-1 and O-E3-2 as fixes outside S3 | Text awaited |
| Q-E3-4 | `contractors.website` in scope | Text awaited |
| O-E3-1 | Admin disputes renders photos by path | Text awaited. No dispute photo value existed in the snapshot |
| O-E3-2 | Video classification narrower than intended | Text awaited |
| O-E3-3 | Stored signed URLs carry long-lived tokens | Text awaited |

**Not done:** no second read; this session did not open the saved CSV or error file (only the block's checker read the CSV), and both stay in the git-ignored folder; no URL was requested; no E-5; no Storage, Auth, Vercel, PostHog or Sentry read; no write, migration, deployment, configuration change or activation; CSP report-only and the policy unchanged.
