# Phase 8 S3: security headers and CSP inventory, and first PR S3a (report-only) for Codex review (TRACE-170)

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
| E-1 | Production response headers today: whether Vercel sends HSTS (value), and that S3a's headers arrive unchanged on a page, a proxy redirect, an API route and a static file | `curl -sI` of four production URLs after S3a deploys | Owner authorization (hosted read) |
| E-2 | No violation in CI's browser suite on S3a (this spec), across all three shards | CI on the PR and on the merge commit | None |
| E-3 | The hosts named by stored image URLs (`vendors.logo_url`, gallery `image_url`, dispute `photo_url`, others in §3) | A SELECT of **distinct URL origins only** (no rows, no paths), or production console observation (E-5) | Owner authorization (hosted read) |
| E-4 | Analytics lane (`test:analytics`, PostHog with replay on, real SDK and recorder) and error-reporting lane (`test:error-reporting`, synthetic DSN) report no violation | Add the watcher of §6 to those lanes, or read their console output | S3b; none hosted |
| E-5 | Production pages report no violation for real data and real configuration: provider profile with gallery and video, home spotlight, each portal with a live Realtime subscription (notifications bell, messages), checkout review, sign-in, analytics opted in | The owner (or an authorized session) opens each page with DevTools and records the console; or the S3b report endpoint over a dated window | Owner authorization; Q-S3-3 |
| E-6 | Supabase Auth flows that leave and return (password reset, set password, invitation open) report nothing on return | Local synthetic plus E-5 | — |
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
| OC-1 | Owner: does anything outside the repository frame the site (a partner page, a site builder, a kiosk)? |
| OC-2 | Owner: which `mercuriusmarketplace.com` subdomains exist and do all serve HTTPS (e.g. email link tracking, marketing)? |

## 9. Open S0/S1 decisions carried (unchanged by S3)

S3 is repository-only and does not depend on any of these; none is decided here.

- **S0:** no Codex disposition of the inventory, the proposed state changes (S0/S1 handoff §3), the slice sequence, or P8-D1..P8-D8. G-1 ADR mapping not done.
- **S1:** S1-1 / R3-2 (hosted storage-table grants narrower than the replay) open; S1-2 / R3-1 (CRLF) explained, redefinition not scheduled; S1-3 deployment provenance (OV-1 answered in part: Deploy to production on); S1-4 six missing and five withheld Edge secret names; S1-5 R5 Vercel not run (no scratch link); S1-6 / P8-D2 (one 24 h + 4.021 s backup interval, PITR billing unverified, no drill); S1-7 / AG-1 / P8-D1 (two admins, R2b not run); S1-8 runbook process point; S1-9 R6 optional.
- **Questions:** Q-S0-1, Q-S1-1..Q-S1-4 (S0/S1 handoff §5) unanswered. OV-5 (past logs of the retired function) open. K-10 and K-12 open.

## 10. Not done

No hosted read or write: no production `curl`, Vercel, Supabase or PostHog read; no environment value read. No merge, deployment, activation or configuration change. Booking, payment, scheduler and email stay closed. Sentry stays dormant; O3b stays postponed.
