# Phase 7 O3 — error reporting, uptime and log retention: decision card (TRACE-162)

**Status: decision card only, 2026-11-30 ET.** Nothing here is approved, configured or built. It answers scope-freeze decisions **FD-D** (error reporting and uptime) and **FD-E** (CFG-011 logs). Package O3 closes MR-5, MR-6 and MR-7 once Josh decides. Base: `main` `3e71bbd`.

## 1. What is already required (no new requirement here)

| Source | Requirement |
|---|---|
| MTS §2 | Error monitoring and uptime checks are "required before real-customer activation"; the provider is the owner's choice |
| MTS §5 (error/uptime provider row) | PII scrubbing, alert routing, release correlation |
| MTS §11 detective controls | Uptime checks for **marketing, login, API health and webhook health** |
| MTS §14 | Proposed objectives, **not yet owner-approved**: critical routes 99.5% monthly; payment webhooks 99% within 5 minutes; failures page an accountable owner |
| MTS §15 item 6 | An ADR for the error-monitoring and uptime provider |
| CFG-011 | Operational application logs **90 days**, with secrets and unnecessary personal data prohibited; retention must be observable |
| CFG-013 | Credentials go only into provider dashboards or local secret stores |
| [POSTHOG-ANALYTICS](POSTHOG-ANALYTICS.md) | PostHog must not capture raw errors |
| O1 (#223, merged) | API-route logs go through the allowlisted `mercurius.oplog.v2` logger, with no personal data |
| DEC-2026-071/072 (O2) | Business alerts are in-app, to Josh. They cannot fire when the app or database is down |

## 2. Where things stand

- **Errors.** API-route failures are logged through O1's redacted logger. No service collects or alerts on errors. Browser errors are not collected anywhere: 37 source files still use `console.error`/`warn` outside the logger.
- **Uptime.** No external check exists, and there is no health endpoint (`src/app/api` has none).
- **Webhook health.** Payments are inactive (W-2), so the Stripe webhook has no live traffic to measure.
- **Log retention.** Hosts keep logs much less than 90 days by default:
  - Vercel runtime logs: 1 day on Pro, 30 days with Observability Plus.
  - Supabase logs: 7 days on Pro, 28 days on Team.
  - The Vercel and Supabase plan levels were not verified here: the Vercel team API does not report them. Josh confirms them (O3-8).

## 3. Options and costs

Prices are from vendor pages and third-party summaries read on 2026-11-30. Several summaries disagree, so check the vendor's pricing page before choosing. At private-beta volume, every free tier below is likely to be enough.

### 3.1 Error reporting (FD-D, part 1)

| | Approach | Cost | New vendor | Notes |
|---|---|---|---|---|
| E1 | No service: O1 logs plus a runbook query on a set cadence | $0 | No | No alert; misses browser errors; limited by log retention (§3.3) |
| E2 | PostHog error tracking (PostHog is already in use) | 100k exceptions a month free, then usage-based | No | **Needs a change to the PostHog contract**, which bans raw errors today. Needs scrubbing rules and a privacy review. Alerts available |
| E3 | Sentry | Developer: free, 1 user, ~5k errors a month, 30-day retention, email alerts. Team: ~$26–29 a month, 50k errors | Yes (ADR, DPA) | Purpose-built: stack traces, releases, source maps. Must be configured not to send personal data |
| E4 | Vercel Observability Plus anomaly alerts | Usage-based; no base fee | No | Error-rate signals from logs, without stack traces or browser errors. Also gives 30-day log retention (§3.3) |

### 3.2 Uptime (FD-D, part 2)

| | Approach | Cost | Notes |
|---|---|---|---|
| U1 | External free monitor: Better Stack (10 monitors, ~3-minute checks) or UptimeRobot (50 monitors, 5-minute checks; free tier now allows commercial use) | $0 | The only kind that alerts while the app is down. Shares only URLs and status codes |
| U2 | Paid tier of U1 for 30–60-second checks | ~$7–34 a month | Only if the MTS §14 objective needs faster detection |
| U3 | Scheduled GitHub Actions check | CI minutes | Scheduled automation, which needs its own approval (like DEC-2026-010). It can't alert unless something else delivers the alert |
| U4 | Manual daily check recorded in the runbook | $0 | Not a synthetic check in the MTS §11 sense; Josh would have to accept it explicitly |

**Targets** (MTS §11):
- marketing `/`;
- the login page;
- API health, which needs a small new **read-only `/api/health`** that returns no data (code, in O3);
- webhook health, which is untestable while payments are inactive. Recommend deferring it to payment activation, alongside W-2.

**Uptime alerts come from outside the app** (by the vendor's email or app push), unlike O2's in-app alerts. That is not Mercurius email activation (FD-H), but Josh should accept the channel and recipient explicitly.

### 3.3 Log retention (FD-E)

| | Mechanism | Cost | Meets 90 days? |
|---|---|---|---|
| L1 | Host retention as is, with CFG-011 amended | $0 | No (1–7 days) |
| L2 | Vercel Observability Plus | Usage-based | 30 days for app logs only |
| L3 | Vercel drain ($0.50 per GB on Pro; beta volume is likely well under a dollar a month) to a store that keeps logs 90 days, then deletes them (for example a log service, or the error tool in E3) | Drain plus the destination's 90-day tier (to be quoted) | Yes for app logs. Adds a data processor; drained request metadata (IP, path) needs the privacy review |
| L4 | Supabase log drain | ~$60 per drain per month (verify), plus usage | Yes for database, Auth and edge logs; disproportionate at beta volume |

**Scope question.** Supabase's Auth and API logs are kept by the provider and can include emails and IP addresses. CFG-011 does not say whether these provider logs count as "operational application logs".

## 4. Decisions for Josh

| ID | Decision | Claude's recommendation (unapproved) |
|---|---|---|
| O3-1 | Error reporting: E1, E2, E3 or E4 | **E3 Sentry Developer (free)**, with no personal data sent. Or E2 if Josh prefers no new vendor and accepts amending the PostHog contract |
| O3-2 | Uptime: provider, check interval and alert recipient | **U1 free tier**, alerting Josh by the vendor's email or push. Upgrade (U2) only if O3-4 requires it |
| O3-3 | Uptime targets, and approval of a data-free `/api/health` | `/`, login and `/api/health`. Webhook health deferred to payment activation |
| O3-4 | Approve the MTS §14 objectives as the beta baseline | Approve 99.5% for critical routes. Leave the webhook objective with payment activation |
| O3-5 | What "90 days" means in CFG-011 | **Both a minimum and a maximum** for application logs (keep ~90 days for diagnosis, then delete). Provider platform logs (Supabase Auth and API) are out of scope and kept at host retention, recorded as a CFG-011 clarification |
| O3-6 | Retention mechanism and monthly budget ceiling | **L3** for application logs, with a stated monthly ceiling; no L4 during beta |
| O3-7 | ADR and privacy: what may leave Mercurius | No personal data, no request bodies, URLs without query strings; a DPA with each new vendor |
| O3-8 | Confirm the current Vercel and Supabase plans | Needed before any price is final |

E3, U1 and L3 can be one package if Josh picks them together. Otherwise O3 splits, as the scope-freeze proposal anticipates.

## 5. Not part of this card

No account, project, drain, monitor, key, DSN or alert rule is created. No code, migration, hosted query or write, merge or deployment. No email activation, scheduler, booking or payment change. O2's pending items (page check, HQ-6 test alert, first SLA scan, first webhook check) are unaffected and stay pending.

**Price sources (2026-11-30):**
- [Vercel drains](https://vercel.com/docs/drains)
- [Vercel Observability limits and pricing](https://vercel.com/docs/observability/limits-and-pricing)
- [Supabase pricing](https://supabase.com/pricing)
- [Supabase log usage](https://supabase.com/docs/guides/platform/manage-your-usage/logs)
- [PostHog error tracking pricing](https://posthog.com/docs/error-tracking/pricing)
- Sentry pricing summaries: [last9](https://last9.io/blog/sentry-pricing/), [costbench](https://costbench.com/software/developer-tools/sentry/)
- [UptimeRobot pricing](https://uptimerobot.com/pricing/)
- Better Stack pricing summaries: [canaryhub](https://canaryhub.ai/blog/betterstack-pricing), [stackscored](https://www.stackscored.com/pricing/uptime-monitoring/better-stack/)
