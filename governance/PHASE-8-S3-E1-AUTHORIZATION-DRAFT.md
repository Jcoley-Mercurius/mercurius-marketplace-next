# Phase 8 S3 E-1: read-only production header check — DRAFT authorization (TRACE-170)

**Status: given by the owner for 2026-12-17 ET and run once that day** (result: [S3 record](PHASE-8-S3-SECURITY-HEADERS.md) §14). OC-1 recorded as unknown on the owner's instruction. The text below is the draft as reviewed before the run. This is the text the owner would give, in their own words or by reference, to authorize one hosted read: evidence **E-1** of the [S3 record](PHASE-8-S3-SECURITY-HEADERS.md) §7.
**Prepared by:** Claude, 2026-12-17 ET, on branch `claude/phase8-s3b-csp-lanes`. The owner's instruction for this branch authorizes repository and local test work only.
**Why now:** S3a merged as `main` `dbed387` (#310, 2026-12-16T18:44:52Z). Under DEC-2026-037 that merge is the production release. The headers are therefore expected live, and nobody has observed them in production yet. That includes `X-Frame-Options: DENY`, which is enforced, not report-only (§3).

## 1. What would be authorized

One run of four unauthenticated HTTPS requests to production, by one session, on one date. Each request is a plain GET with no cookie, no `Authorization` header and no request body, and redirects are not followed:

| # | Kind | URL | Expected status | Why this one |
|---|---|---|---|---|
| E1-1 | Public page | `https://www.mercuriusmarketplace.com/` | `200` | A rendered page (static or dynamic, per the build) |
| E1-2 | Redirect | `https://www.mercuriusmarketplace.com/admin` | `307` to `/login…` | The proxy's own redirect (`src/proxy.ts`): headers on a response the app makes without rendering |
| E1-3 | API route | `https://www.mercuriusmarketplace.com/api/health` | `200` | A route handler. It is the uptime monitor's liveness route: it reads no data and calls no service (`src/app/api/health/route.ts`), so the request has no side effect beyond one function invocation |
| E1-4 | Static asset | `https://www.mercuriusmarketplace.com/mercurius-logo.png` | `200` | A `/public` file served from Vercel's edge, not from a function |

Command shape, one per URL. It prints only the response head; the body is discarded:

```
curl --silent --show-error --max-time 20 --proto '=https' --max-redirs 0 \
  --user-agent 'mercurius-e1-header-check' \
  --dump-header - --output /dev/null '<URL>'
```

**Not authorized by this draft:** following redirects; any other URL or method; any request with credentials; repeating the run (a failed request is recorded, not retried); any Vercel, Supabase, PostHog or Sentry API or dashboard read; any configuration change.

## 2. What is recorded, and how

For each request, only:

- the status line and, for E1-2, the `Location` header **path** (no query string);
- these headers, name and full value: `content-security-policy-report-only`, `content-security-policy` (expected absent), `x-content-type-options`, `referrer-policy`, `x-frame-options`, `permissions-policy`, `x-powered-by` (expected absent), `strict-transport-security`;
- in the CSP value, the Supabase project reference replaced by `<ref>`, as in the S3 record §5.3. The CSP's other origins (PostHog, Sentry ingest) are recorded as observed: they show which integrations the production build has configured, which the bundle already makes public.

Not recorded: cookies, `set-cookie`, `x-vercel-id`, `x-vercel-cache`, `server`, `date`, `age`, `etag`, request IDs, response bodies, or anything else in the head.

**Checks applied to the record:**

1. The five S3a headers are present on all four responses, with the values in S3 record §5.1.
2. The CSP is report-only (no enforcing `content-security-policy`). It is identical on all four, and has the §5.3 shape for the production configuration it reveals.
3. `X-Powered-By` is absent.
4. `strict-transport-security`: present or absent, and its exact value. This is the evidence Q-S3-4 (HSTS) is waiting for.
5. Any difference from expectation is recorded as an observation for Codex. It is not fixed or retried in the same session.

## 3. Owner check before the run: external embeds (OC-1, now live)

`X-Frame-Options: DENY` and CSP `frame-ancestors 'none'` were merged in S3a. `X-Frame-Options` is **enforced**. If anything outside the repository shows a Mercurius page inside a frame, that frame has been blank since the `dbed387` deployment. The repository cannot see such uses, so the owner confirms each line below before E-1 runs:

| # | Question | Answer (owner) |
|---|---|---|
| OC-1a | Does any partner, directory, association or franchise site show a Mercurius page **inside its own page** (an iframe or "embedded" widget), not just a link? | |
| OC-1b | Does any site builder, landing-page tool, link-in-bio page or ad landing page show the site framed (for example a "website preview" block)? | |
| OC-1c | Is the site shown framed on any kiosk, in-store screen, TV, or inside a mobile app's web view that embeds it in another page? (A web view that opens the site full-screen is not framing.) | |
| OC-1d | Do any internal tools frame the site (a CRM, a support desk sidebar, Notion or Google Sites embeds)? | |
| OC-1e | Has anyone reported a blank or "refused to connect" box where a Mercurius page used to appear, since the 2026-12-16 deployment? | |

Unaffected by framing protection, for reference: ordinary links, link previews and cards (social, Slack, iMessage), email links, search results, Stripe Checkout (a top-level redirect), and the YouTube and Vimeo embeds the site itself shows. Those are frames the site *contains*, governed by `frame-src`, not frames *of* the site.

If any answer is yes: record the embedding origin. The remedy is a reviewed repository change, not part of E-1. That change would replace `DENY` with a CSP `frame-ancestors` list naming that origin, and would remove or align `X-Frame-Options`, which cannot name another origin. Until it merges, the immediate rollback is DEC-2026-037's `vercel promote` of the deployment before `dbed387`. That also removes the other S3a headers, so it needs its own owner instruction.

OC-2 (which `mercuriusmarketplace.com` subdomains exist, and do all serve HTTPS) stays open. It matters for HSTS `includeSubDomains`, not for E-1.

## 4. Preconditions (R0) the session checks before the first request

1. The owner has filled in §3, or has explicitly said that E-1 may run before §3.
2. The owner confirms the production hostname: `www.mercuriusmarketplace.com`, the origin the sitemap and robots file name. If the apex is the primary, the owner says so and the four URLs use it instead. A check of the apex-to-`www` redirect is a separate fifth request, and only if the owner adds it: it is answered by Vercel's domain settings, not by `next.config.ts`, so S3a's headers are not expected on it.
3. `main` still contains `dbed387`, and no later merge changed `next.config.ts` or `src/lib/security/`. Otherwise the expected values are re-derived from the then-current source first.
4. The production deployment for `main` is READY. It is checked by the owner, or by a read the owner separately authorizes; E-1 itself reads no Vercel API.
5. One session runs it, at one recorded UTC time.

## 5. Text for the owner to give (fill in the date)

> I authorize E-1 for TRACE-170 Phase 8 S3, on ____-__-__ ET, once, by one session: four unauthenticated GET requests to `https://www.mercuriusmarketplace.com` paths `/`, `/admin`, `/api/health` and `/mercurius-logo.png`, without following redirects or sending credentials, recording only the status, the `/admin` redirect path and the security headers listed in the draft §2, with the Supabase reference redacted. OC-1 answers are in §3. No retry, no other URL, and no Vercel, Supabase, PostHog or Sentry read or change.

## 6. Where the result goes

S3 record §7 (E-1) and a new dated subsection; the TRACE-170 row; the handoff. E-2 (CI on S3a and on the merge commit) is already met: `main` CI run 49875624107 on `dbed387` succeeded, all six jobs including the three browser shards (S3 record §11).
