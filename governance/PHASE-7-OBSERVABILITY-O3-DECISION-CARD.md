# Phase 7 O3 — error reporting, uptime and log retention: decision card (TRACE-162)

**Status: revision 4, 2026-12-01 ET. The O3a approval card (§1) is approved by the owner as written at `6e36453`, subject to Codex's implementation conditions ([DEC-2026-074](DECISION-LOG.md); approval record below).** O3b (§5, §7.2) and production activation are **not** approved. Nothing is configured here. It answers scope-freeze decisions **FD-D** (error reporting and uptime) and **FD-E** (CFG-011 logs). Base: `main` `fe63602` (#232 merged).

**O3b prerequisite evidence (2026-12-03 UTC; §5.8, §7.3).** The read-only O3-11 and O3-12 checks Josh authorized have run. **The Vercel team is on Hobby**, Observability Plus is off (and cannot be bought on Hobby), no drain exists, and the Supabase organization is on Pro. Historical log volume **cannot be measured**, so O3b costs remain labelled scenarios. Drains need Vercel Pro, so §7.2's recommended path (O3-7) cannot be built on the current plan. Josh stated on 2026-12-03 that funds for Vercel Pro are not available now and that O3b may be revisited later. O3b remains unapproved and open; nothing was configured. Base for this addition: `main` `1e72e6c`.

Revision 4 applies the owner's instructions of 2026-12-01 ET:
- O3 is split into two packages: **O3a** (errors, uptime and a minimal health endpoint) and **O3b** (allowlisted log export and retention) (§0);
- revision 3's O3-5a/O3-5b recommendation is withdrawn. It promised a strict 90-day maximum and accepted an unbounded deletion delay, and both cannot be promised. A **90-day retention target with asynchronous deletion** and a **bounded deletion policy** are now presented separately (§5.5, O3-5);
- O3a gets a short approval card: services, permitted data, alert recipient, monitoring scope and budget. Production activation stays separate (§1);
- O3b's receiver, storage and deletion costs are explicit, and every estimate stays an assumption until usage is measured (§5.2–§5.4).

Revisions 2 and 3 applied Codex's publication directions and Codex's review of #233. Those were directions, not owner approvals (§9).

**Approval record (2026-12-01 ET).** Josh approved the O3a approval card in #233 revision 4 at `6e36453`, subject to Codex's implementation conditions, recorded as [DEC-2026-074](DECISION-LOG.md) with the text verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md).
- **Approved:** service selection (O3-1 Sentry Developer, O3-2 UptimeRobot Free); the restricted data categories (O3-8a); Josh-only alerts by each vendor's email (O3-9); the $0 monthly budget (O3-10a); the monitoring scope (O3-3); the proposed beta objective (O3-4); the O3-13 classification.
- **Not approved:** O3b (O3-5..O3-7, O3-8b, O3-10b, O3-11, O3-12); production activation (P): no account, DSN, monitor, alert rule, production telemetry, hosted change, merge or deployment. The card's "optional vendor app push" is not named in the approval, so it is not treated as approved.
- **Codex's implementation conditions** (from the same instruction): a minimal, uncached `GET /api/health`, described as application liveness only (no database, authentication or webhook health claimed); production-only Sentry error reporting, dormant without configuration; strict data allowlisting, normalized route templates, and approved exception types with code-defined messages; tracing, replay, profiling, attachments and other unapproved telemetry off; tests that inspect the actual outbound SDK payloads for browser and server errors, including nested and SDK-added fields, through a synthetic transport; no real telemetry during local or CI tests; an ADR, configuration-variable documentation and an activation checklist; scrubbed event fields kept distinct from network connection metadata.
- **Edits after approval:** only this record, the status line, the §7 approval notes, §9 and the UptimeRobot email statement (§1, §4.2, §10), which the same instruction asked to update from UptimeRobot's official availability-monitoring page. No other approved text changed. Later, on 2026-12-03 UTC, the O3-11/O3-12 readback was added (§5.8, §7.3, the status paragraph above, and pointers in §3, §5.4, §7.2, §8, §9 and §10); no approved O3a text changed.

## 0. Two packages

The scope-freeze proposal anticipated this: O3 is "one package if FD-D and FD-E pick one mechanism; split otherwise". They do not share a mechanism.

| | O3a: errors, uptime, health | O3b: log export and retention |
|---|---|---|
| Closes | MR-5 (error reporting), MR-6 (uptime) | MR-7 (CFG-011 retention) |
| Vendors (recommended) | Sentry, UptimeRobot | Vercel drain, AWS (receiver and S3) |
| Code | `/api/health`; the Sentry SDK with a field allowlist and its tests | An allowlisting receiver; bucket and lifecycle configuration; under the bounded policy, a deletion sweep |
| Recurring cost | $0 a month on free plans (§1) | Not measured. Illustrative arithmetic only (§5.4) |
| Decisions | O3-1..O3-4, O3-8a, O3-9, O3-10a, O3-13 (§7.1) | O3-5..O3-7, O3-8b, O3-10b, O3-11, O3-12 (§7.2) |
| Depends on | O1 (merged) | O1; O3-11 and O3-12 before any budget is final |

Neither package's approval implies the other's. O3a can be approved, built and activated without waiting for O3b.

## 1. O3a approval card

**Approved by Josh on 2026-12-01 ET as written at `6e36453`, subject to Codex's implementation conditions (DEC-2026-074; record above). Approving this card does not activate anything.** Each line below was Claude's recommendation. The UptimeRobot email statement in "Alert recipient and channel" was updated after approval on the owner's instruction.

| Item | Recommendation |
|---|---|
| **Scope** | Error reporting, an external uptime monitor and a minimal `/api/health`. Not logs (O3b). Not webhook health, which is deferred to payment activation with W-2 |
| **Services** (S; O3-1, O3-2) | **Sentry Developer** for errors. **UptimeRobot Free** for uptime. Both free, both new vendors. Alternatives: PostHog error tracking (no new vendor, but the PostHog contract bans raw errors today); no service (no alert, no browser errors) |
| **Monitoring scope** (O3-3) | Three HTTPS GET monitors at UptimeRobot Free's 5-minute interval: `/`, `/login` and `/api/health`, each expecting status 200. Sentry: server and browser errors in production only |
| **`/api/health`** (O3-3) | GET only. Returns 200 with a fixed body `{"status":"ok"}` and `Cache-Control: no-store`. No authentication, and no database call, environment value, version or dependency status. It shows that the app answers, nothing more. The proxy matches only `/admin` and `/vendor`, so the route needs no proxy change |
| **Permitted data, UptimeRobot** (D; O3-8a) | Nothing from Mercurius systems. UptimeRobot holds the three public URLs, the status and timing it records, and the alert contact |
| **Permitted data, Sentry** (D; O3-8a) | Only: exception type; stack frames (file, function, line); release (commit SHA); environment; server or browser; route path **without** the query string; HTTP method and status; the O1 request id; timestamp; browser and OS name with major version. The exception message only when its text is fixed in Mercurius code; otherwise it is dropped and the type and stack remain |
| **Not sent to Sentry** (D; O3-8a) | User identity, names, email addresses, IP addresses, cookies, headers, request and response bodies, query strings, referrers, form values, local variables, console and URL breadcrumbs, session replay, performance tracing, profiling and attachments |
| **How the data limit is proved** | An allowlist in the SDK's send hook, not vendor defaults. A unit test feeds an event carrying a seeded value in every excluded field and shows none survives. After activation, the first real event's stored fields are read back and recorded |
| **Alert recipient and channel** (R; O3-9) | **Josh only**, by each vendor's own email (Sentry Developer lists "Alerts and notifications via email"). Optional vendor app push. This is separate from O2's in-app alerts and is not Mercurius email (FD-H). UptimeRobot's availability-monitoring page states: "The Free plan includes 50 monitors with 5-minute checks for websites, keywords, ping and ports, with email alerts" (read 2026-12-01; the page's metadata gives a modification date of 2026-11-25). The same page lists other channels (SMS, voice call, mobile push and integrations) without saying which plans include them; only email is relied on (updated after approval; see the approval record at the top) |
| **Objective** (O3-4) | MTS §14's 99.5% monthly for critical routes, as the beta baseline. The webhook objective waits for payment activation |
| **Budget** (B; O3-10a) | **$0 a month.** Any on-demand or pay-as-you-go allowance stays at $0. A paid plan needs a new budget approval: Sentry Team is $26 a month billed annually; UptimeRobot Solo is $12 a month billed annually or $13 monthly |
| **Accepted free-plan limits** | Sentry Developer: 1 user; 5,000 errors a month; errors kept 30 days; a "No-Charge Product" that Sentry may end "at any time for any reason", with no support or service levels; use "only for its internal business purposes". UptimeRobot Free: 50 monitors; 5-minute checks |
| **Sentry events and CFG-011** (O3-13) | Sentry keeps events 30 days. Treat them as alert copies, not as CFG-011's 90-day log record, which is O3b's job. Until O3b ships, nothing meets CFG-011's 90 days. That gap exists today and O3a does not change it |
| **Implementation after approval** | One slice: `/api/health` and its test; the Sentry SDK with the allowlist and its test; the MTS §15 item 6 ADR; variable names in `.env.example`. Reviewed like any slice |
| **Production activation** (P) | **Not on this card.** Creating the Sentry and UptimeRobot accounts, the DSN, the monitors and the alert rules, and deploying the code, follow implementation and review under their own authorization |

## 2. What is already required (no new requirement here)

| Source | Requirement |
|---|---|
| MTS §2 | Error monitoring and uptime checks are "required before real-customer activation"; the provider is the owner's choice |
| MTS §5 (error/uptime provider row) | PII scrubbing, alert routing, release correlation |
| MTS §11 detective controls | Uptime checks for **marketing, login, API health and webhook health** |
| MTS §14 | Proposed objectives, **not yet owner-approved**: critical routes 99.5% monthly; payment webhooks 99% within 5 minutes; failures page an accountable owner |
| MTS §15 item 6 | An ADR for the error-monitoring and uptime provider |
| CFG-011 | Operational application logs **90 days**, with secrets and unnecessary personal data prohibited; "retention jobs must be observable and reversible where appropriate" |
| CFG-013 | Credentials go only into provider dashboards or local secret stores |
| [POSTHOG-ANALYTICS](POSTHOG-ANALYTICS.md) | PostHog must not capture raw errors |
| O1 (#223, merged) | API-route logs go through the allowlisted `mercurius.oplog.v2` logger, with no personal data |
| DEC-2026-071/072 (O2) | Business alerts are in-app, to Josh. They cannot fire when the app or database is down |

## 3. Where things stand

- **Errors.** API-route failures are logged through O1's redacted logger. No service collects or alerts on errors. Browser errors are not collected anywhere. 37 source files outside the logger still call `console.error` or `console.warn`.
- **Uptime.** No external check exists, and there is no health endpoint (`src/app/api` has none).
- **Webhook health.** Payments are inactive (W-2), so the Stripe webhook has no live traffic to measure.
- **Log retention.** Host retention is far below 90 days (official pages, §10):

| Host | Retention by plan |
|---|---|
| Vercel runtime logs | Hobby 1 hour; Pro 1 day; Enterprise 3 days; Pro or Enterprise with Observability Plus 30 days |
| Supabase API and database logs | Free 1 day; Pro 7 days; Team 28 days; Enterprise 90 days |

Vercel says Observability Plus "is enabled by default" for teams "created or upgraded to Pro on or after April 3, 2026". Mercurius's Vercel and Supabase plans, and whether Observability Plus is on, were not verified here: the Vercel team API does not report them. Josh confirms them (O3-11).

**Read back 2026-12-03 UTC (§5.8):** Vercel **Hobby** (so runtime logs are kept **1 hour**), Observability Plus not enabled; Supabase **Pro** (API and database logs 7 days).

## 4. O3a options

Every price, quota and commercial-use statement below was read from the vendor's own page (§10), on 2026-11-30 unless marked 2026-12-01. Vendors change prices, so recheck at selection.

### 4.1 Error reporting (FD-D, part 1)

| | Approach | Price and quota (official) | Retention (official) | Commercial use (official) | Notes |
|---|---|---|---|---|---|
| E1 | No service: O1 logs plus a runbook query on a set cadence | $0 | Host log retention (§3) | n/a | No alert. Misses browser errors |
| E2 | PostHog error tracking (PostHog already in use) | First 100k exceptions a month $0; then $0.00037 each (100k–325k), $0.00014 (325k–10M), $0.000115 (10M+) | The pricing FAQ gives events 1 year (free plan) and 2 years (pay-as-you-go). No separate exception retention is stated | Existing account (TRACE-157) | **Needs a change to the PostHog contract**, which bans raw errors today, plus scrubbing rules and a privacy review. Its retention is longer than 90 days, which matters if exceptions count as logs |
| E3 | Sentry | Developer: $0, 1 user, 5k errors, "Alerts and notifications via email". Team: $26 a month billed annually, unlimited users, 50k errors | Errors: Developer 30 days; Team and above 90 days. Logs: 30 days on every plan | Use is "only for its internal business purposes" on every plan. A free plan is a "No-Charge Product": Sentry or the customer may end it "at any time for any reason", with no warranty, service levels or support, and liability capped at US$50 | Purpose-built: stack traces, releases, source maps. Sends only the §1 allowlist |
| E4 | Vercel Observability Plus | $1.20 per 1 million events | 30 days | Existing Vercel account | Request metrics and runtime logs with alerts. It is not a browser-error or stack-trace tool |

### 4.2 Uptime (FD-D, part 2)

| | Approach | Price and quota (official) | Commercial use (official) | Notes |
|---|---|---|---|---|
| U1a | UptimeRobot Free | $0; 50 monitors; 5-minute interval; "Only 5 integrations" (pricing page, read 2026-12-01) | "Good for personal and commercial projects" | **Email alerts are included on Free**: the availability-monitoring page states "The Free plan includes 50 monitors with 5-minute checks for websites, keywords, ping and ports, with email alerts" (read 2026-12-01). It does not say which plans include SMS, voice call, mobile push or other integrations |
| U1b | Better Stack Free | $0; 10 monitors and heartbeats; 1 status page; Slack and e-mail alerts | Labelled "**Free for personal projects**" | Not cleared for Mercurius unless Better Stack confirms commercial use in writing. Paid: $34 per responder licence a month ("Starts at just $29" on annual billing) |
| U2 | UptimeRobot Solo or Team | Solo: $13 a month, or $12 a month billed annually; 10 monitors; 60-second checks. Team: $46, or $39 billed annually; 100 monitors; 3 seats | Paid | Only if the MTS §14 objective needs faster detection |
| U3 | Scheduled GitHub Actions check | CI minutes | n/a | Scheduled automation, which needs its own approval (like DEC-2026-010). It cannot alert unless something else delivers the alert |
| U4 | Manual daily check recorded in the runbook | $0 | n/a | Not a synthetic check in the MTS §11 sense. Josh would have to accept it explicitly |

Only an external monitor (U1, U2) alerts while the app is down. Uptime alerts come from outside the app, by the vendor's email or app push. That is not Mercurius email activation (FD-H).

**Targets** (MTS §11): marketing `/`; the login page; API health through `/api/health` (§1); webhook health, deferred to payment activation alongside W-2 because it cannot be tested while payments are inactive.

**Why `/api/health` does not touch the database.** A database check on every probe adds load, and a public endpoint would disclose dependency status. A database outage still shows up as Sentry errors. If Josh wants the monitor to cover the database too, that is a different endpoint design and a separate decision.

### 4.3 What leaves Mercurius under O3a

| Flow | What leaves |
|---|---|
| Uptime vendor | Nothing from Mercurius systems. The monitor requests three public URLs and records status and timing. The vendor also holds the monitor settings and the alert recipient's contact |
| Sentry | Only the §1 allowlist. Everything else is dropped in the SDK before sending, and a test shows it |

## 5. O3b options

### 5.1 Export

Keeping logs 90 days needs an **export** out of the host and a **destination**, priced separately. A receiver sits between them under the recommended design (§5.6).

| | Export | Price (official) | Covers | Notes |
|---|---|---|---|---|
| X0 | None: host retention as is | $0 | — | Does not meet 90 days (§3) |
| X1 | Vercel drain (Pro and Enterprise only) | $0.50 per GB. Billed on "the uncompressed JSON serialization of each drained record", whatever the delivery encoding | Runtime, build and static logs | Destinations: a custom HTTP endpoint, Amazon S3, or native integrations |
| X2 | Supabase log drain (Pro, Team, Enterprise) | $60 per drain a month ($0.0822 an hour), plus $0.20 per million events, plus $0.09 per GB egress | Postgres, Auth, Storage, Edge Functions and more | Destinations include an S3 bucket, HTTP, Syslog |
| X3 | Vercel Observability Plus (no export) | $1.20 per 1 million events | Vercel runtime logs | Extends host retention to 30 days only |

### 5.2 Receiver hosting (new in revision 4)

The receiver takes Vercel's HTTP drain deliveries, verifies them, keeps only the §5.6 allowlist and writes objects to S3. It is new code with its own review. Two places to run it (prices read 2026-12-01):

| | Host | Price (official) | Notes |
|---|---|---|---|
| H1 | **AWS Lambda** with a function URL, in the same AWS account as the bucket | $0.20 per 1M requests; $0.0000166667 per GB-second (x86) or $0.0000133334 (Arm). The page states a free tier of "one million requests and 400,000 GB-seconds per month" | Writes to S3 under an IAM role, with no long-lived key outside AWS. Its own logs go to CloudWatch Logs, which costs extra and is **not priced here** (the page read did not give a figure), and which is itself a log store needing a retention setting. Whether the free tier applies to the Mercurius account is confirmed at setup; the figures below leave it out |
| H2 | **Vercel Function** in a separate Vercel project that is not drained | Pro: invocations $0.60 per million; Active CPU $0.128 per hour and Provisioned Memory $0.0106 per GB-hour (iad1). "Pro doesn't include allowances for Active CPU, Provisioned Memory, or Invocations", subject to the monthly Pro usage credit | A separate, undrained project stops the receiver draining its own logs back to itself. Needs an AWS write credential in Vercel (a stored key, or federation; not designed here) |

**Recommended (unapproved): H1**, because the bucket, the writing role and the receiver stay in one account with no AWS key stored in Vercel. Either way the receiver must verify Vercel's delivery signature, log only counts (never the records), and decide what happens on failure (drop or retry). Those are design points for O3b's own review.

### 5.3 Destination: an Amazon S3 bucket in a Mercurius-owned AWS account

Under §5.6 (b) the receiver writes the objects. Without a receiver, Vercel writes to S3 natively under an IAM role with only `s3:PutObject`; Vercel's docs say it "does not need … `s3:GetObject`, `s3:ListBucket`, `s3:DeleteObject`". Supabase's drain (X2) could write to the same bucket if O3-6 brings Supabase logs into scope.

| Destination cost | S3 Standard price (official, US East) | Notes |
|---|---|---|
| Ingestion | "All data transfer in $0.00 per GB". Each object written is a PUT: $0.005 per 1,000 | No per-GB ingestion charge |
| Storage | $0.023 per GB-month (first 50 TB) | The receiver can gzip; the allowlist shrinks records further |
| Query | No query engine included. GET $0.0004 per 1,000. The first 100 GB a month of transfer out is free across AWS, then $0.09 per GB | A query service such as Athena is not priced here and would need its own quote and approval |
| Deletion, lifecycle | "You are not charged for expiration or the storage time associated with an object that has expired" | Used by both retention policies (§5.5) |
| Deletion, explicit (bounded policy only) | "DELETE and CANCEL requests are free." LIST $0.005 per 1,000 requests. S3 Inventory $0.0025 per million objects listed (read 2026-12-01) | Plus the sweep's compute, at H1's rates |

Other destinations, named but not proposed: **Better Stack Telemetry** (its pricing page does not show clearly which per-GB price applies to logs or how retention length is priced; its free tier is "for personal projects"); **Sentry Logs** (30 days on every plan, so it cannot meet 90 days).

**Adds a vendor:** AWS, with an account, IAM roles, its data-processing terms and an ADR.

### 5.4 Volume assumptions and illustrative totals

**Mercurius's log volume is not measured.** Reading Vercel usage is a hosted read that this card does not run (O3-12). *(2026-12-03: O3-12 ran and found that log volume cannot be measured on the current plan; §5.8 rechecks every price below against official sources and gives the scenarios again by cost component.)* Everything below is arithmetic on stated assumptions. None of it is a quote, and none of it becomes a budget figure until O3-11 and O3-12 replace the assumptions with measurements.

Assumptions:
- **V** = GB a month of drained Vercel log records, as uncompressed JSON (the billed measure). Vercel bills on V even though the receiver keeps less.
- The bucket holds at most about 3V after 90 days. The allowlist and gzip make it smaller by an unknown ratio, so the bound uses V.
- One drain delivery a minute (43,200 a month), each written as one object (43,200 PUTs). Vercel does not document delivery frequency for a low-volume drain.
- Receiver: 200 ms per delivery; 128 MB on H1; on H2, 50 ms of active CPU and 2 GB provisioned. Without H1's free tier.
- Occasional downloads stay within the free transfer allowance, if Mercurius has no other AWS transfer out.
- Supabase logs excluded (O3-6). Including them adds at least $60 a month (X2).

Per-item arithmetic:
- Receiver H1: requests 43,200 × $0.20/1M ≈ $0.01; duration 43,200 × 0.2 s × 0.125 GB = 1,080 GB-s × $0.0000166667 ≈ $0.02. **≈ $0.03**, plus CloudWatch Logs (not priced).
- Receiver H2: invocations ≈ $0.03; active CPU 0.6 h × $0.128 ≈ $0.08; memory 4.8 GB-h × $0.0106 ≈ $0.05. **≈ $0.16**.
- Bounded-policy sweep (§5.5, only if chosen): a daily listing of about 130,000 objects is about 3,900 LIST requests a month, ≈ $0.02 (or Inventory, ≈ $0.01); deletes free; sweep compute ≈ $0.01. **≈ $0.03**, plus its own CloudWatch Logs.

| V (GB a month) | Vercel drain | S3 storage (≤3V) | S3 PUTs | Receiver H1 | Retention target policy | Bounded policy adds | Illustrative total (H1, target) |
|---|---|---|---|---|---|---|---|
| 1 | $0.50 | ≤ $0.07 | ≈ $0.22 | ≈ $0.03 | $0 | ≈ $0.03 | ≈ $0.82 + CloudWatch |
| 5 | $2.50 | ≤ $0.35 | ≈ $0.22 | ≈ $0.03 | $0 | ≈ $0.03 | ≈ $3.10 + CloudWatch |
| 20 | $10.00 | ≤ $1.38 | ≈ $0.22 | ≈ $0.03 | $0 | ≈ $0.03 | ≈ $11.63 + CloudWatch |

The drain charge dominates as V grows. Not priced and still open: CloudWatch Logs for the receiver and any sweep; a query service; Supabase (X2) if O3-6 includes it.

### 5.5 Retention policy: a 90-day target, or a bounded deletion policy

**Four different times** for one log event:

| Time | What sets it | Bound (official) |
|---|---|---|
| **Event time** (t_e) | When the application or platform produced the event | — |
| **Object creation** (t_o) | When the object holding the event is written. With Vercel writing to S3 directly, each object holds one UTC day's events, its key timestamp is "the oldest event in the object", and the delay t_o − t_e is **not documented**. With the receiver (§5.6 (b)), Mercurius code sets the batching and the key timestamp | — |
| **Expiration eligibility** | S3 counts from object creation in UTC and "rounds the transition or expiration date of an object to midnight UTC the next day" | Up to about one day after t_o + 90 days. Billing stops here |
| **Physical deletion** | S3's asynchronous lifecycle queue | **None.** AWS says S3 "might not actually delete these objects until days or even weeks later" and "doesn't guarantee a completion time" |

**Correction to revision 3.** Revision 3 recommended that 90 days be both a minimum and a maximum (O3-5a) while accepting S3's unbounded removal delay (O3-5b, T1). Those cannot both be promised: with lifecycle expiration alone, nothing bounds how long an event survives after eligibility. That recommendation is withdrawn, and O3-5a/O3-5b are replaced by one decision, O3-5, between the two policies below.

**Policy A: 90-day retention target, asynchronous deletion.**
- **Promised:** every event is kept at least 90 days from event time (an object is created no earlier than its events, and expiration counts from creation), and becomes eligible for deletion about 90 days after its object is created.
- **Not promised:** any maximum. Physical removal is asynchronous and S3 gives no completion time.
- **Mechanism:** one S3 Lifecycle rule (Expiration, 90 days) over the whole bucket. Nothing deletes earlier, because the writing role cannot delete.
- **CFG-011 wording:** an amendment note that "90 days" is the retention target, with expiry by S3 Lifecycle and no bound on removal.
- **Evidence:** readback of the rule and of versioning; the oldest object's age, recorded monthly. That is a record of what happened, not proof of a bound.
- **Cost and approvals:** none beyond O3b. Expiration is free.

**Policy B: bounded deletion.**
- **Promised:** every event is kept at least 90 days and none is kept beyond **90 + N days** from event time, with N set by Josh.
- **Mechanism:** the same lifecycle rule as a first pass, plus a scheduled sweep that lists objects (LIST or S3 Inventory) and deletes every object past its bound. AWS recommends this pairing: "We don't recommend relying on S3 Lifecycle alone for deletions that must complete by a fixed deadline", pointing to Inventory plus explicit deletion.
- **Keying on event time:** because the receiver writes the objects, it can name each object by its oldest event and limit how much time one object spans (for example one hour). The sweep then works from event time, not from Vercel's undocumented batching delay. N must cover the object's span, the sweep interval and the time to notice a failed sweep.
- **Needs:** a delete-capable credential separate from the writer; a scheduled job, which is its own automation approval (like DEC-2026-010); an alert when a sweep fails or finds overdue objects; its own slice and review.
- **Evidence:** each sweep records its counts and the oldest remaining event age, which must be at most 90 + N days.
- **Cost:** ≈ $0.03 a month on the §5.4 assumptions, plus CloudWatch Logs.

A lifecycle rule shorter than 90 days (revision 3's T3) is not offered: it still does not bound removal, and it breaks the 90-day minimum.

**Recommendation (unapproved): Policy A during beta**, with the CFG-011 note stating plainly that deletion is asynchronous and unbounded. Choose Policy B if Mercurius needs to promise a maximum to anyone, for example under a contract, a privacy notice or a legal requirement.

**Mechanism details, both policies:**
- Bucket versioning stays **off**. In a nonversioned bucket S3 "queues the object for removal and removes it asynchronously, permanently removing the object". If versioning is ever turned on, expiration only adds a delete marker and the rule would also need `NoncurrentVersionExpiration`.
- Vercel "does not manage lifecycle policies for your S3 bucket" and "can't delete objects in your bucket". Lifecycle (and, under Policy B, the sweep) are the only deletion mechanisms.
- Human access to the bucket is limited to the owner. A stronger guard (a delete-deny bucket policy or S3 Object Lock) is not verified or priced here; if wanted, it is a design point for O3b's review.
- Readback after activation: `aws s3api get-bucket-lifecycle-configuration`, `aws s3api get-bucket-versioning`, and the oldest object's age.
- Not reversible. An expired object is gone. CFG-011 asks for reversibility only "where appropriate", and deleting logs at the end of retention is the intended effect.

### 5.6 What would leave Mercurius under O3b, and data minimization

| Flow | What leaves | Notes |
|---|---|---|
| Vercel drain (X1) | Every log record. Vercel's schema includes `message`, `path`, `proxy.path` ("Request path with query parameters"), `proxy.clientIp`, `proxy.userAgent`, `proxy.referer`, and `ja3Digest`/`ja4Digest` fingerprints | Under (b) this goes only to Mercurius's own receiver, which keeps the allowlist |
| Supabase drain (X2) | Postgres, Auth, Storage and Edge logs | Not characterized here. Needs its own review if O3-6 includes it |

**IP addresses: Vercel's team-wide IP hiding.**
- **The setting.** Settings → Security & Privacy → **IP Address Visibility**. Toggled off, the text reads "IP addresses are hidden in your Drains". It "is applied team-wide across all projects and drains".
- **What Vercel still does.** "For business purposes, such as DDoS mitigation, Vercel will still collect IP addresses."
- **Not documented:** whether a hidden IP is removed, blanked or masked; whether the setting changes Mercurius's own dashboard; whether it reaches IPs inside other fields (`message`, paths, `proxy.referer`). Assume it does not reach other fields.
- **Before relying on it:** a recorded check that the setting reads "IP addresses are hidden in your Drains", and that a `_test/` delivery and the first production object have no usable `proxy.clientIp`. Turning it on is a team-wide Vercel change, so it falls under activation (P).

**The other fields are not covered by IP hiding**, and no Vercel field filter for them is documented:
- **Query strings** (`proxy.path`). Mercurius carries one-time credentials in query strings: `/set-password` reads `code` and `token_hash`, and `/api/early-access/unsubscribe` reads `token`. CFG-011 prohibits secrets in logs.
- **Referrer** (`proxy.referer`), which can carry another page's full URL.
- **Fingerprints** (`ja3Digest`, `ja4Digest`) and the **user agent** (`proxy.userAgent`): device-identifying, with no diagnostic need named in any authority.
- **Raw messages** (`message`). API routes log through O1's allowlist; the 37 files in §3 log raw text.

**Recommendation (unapproved): data minimization.** Owning the bucket is not a reason to keep data. Keep only: time, request id, method, path without the query string, status, duration, region, deployment, and O1-shaped messages. Options:
- **(a)** Raw drain to S3, with IP hiding verified. Still exports query strings (including one-time credentials), referrers, fingerprints and raw messages. **Not recommended.**
- **(b)** Allowlisting receiver (§5.2) between Vercel and S3. Keeps only the fields above and drops everything else, including any message that is not an O1 record. IP hiding stays on as a second layer. **Recommended** if 90-day retention is wanted.
- **(c)** No drain (X0). Host retention as is, with CFG-011 amended to match.

### 5.7 CFG-011 scope: provider platform logs are an owner decision

CFG-011 does not say whether provider platform logs (Supabase's API, Auth and Postgres logs; Vercel's own request logs) count as "operational application logs". **Including or excluding them is an owner decision (O3-6)**, not an approved clarification. If Josh excludes them, CFG-011 also gets an amendment note.
- **Excluded:** platform logs stay at host retention (Supabase Pro 7 days).
- **Included as a 90-day minimum:** Supabase needs X2 (at least $60 a month) or the Enterprise plan (90 days).

### 5.8 O3-11 and O3-12 readback (2026-12-03 UTC)

**Authorization.** Josh authorized read-only O3-11 and O3-12 checks: the actual Vercel and Supabase plans, whether Observability Plus is on, and the available Vercel log and drain usage measurements, with the period, units and coverage limits recorded, and bandwidth or request counts not equated with log volume. Not authorized and not done: any account, bucket, IAM role, drain, credential, production configuration, code, migration, merge, telemetry, scheduler, email, booking or payment change. Every call below was a read (HTTP GET, or a CLI read that wraps one).

**O3-11: plans.**

| Item | Result | How read |
|---|---|---|
| Vercel team (`mercurius-projects`, 19 projects) | **`hobby`**, `planIteration` `legacy`, status active, no trial, no add-ons, no invoice items | Vercel team API (`billing.plan`), via the CLI. The billing CLI separately refused a per-project breakdown: "Can't use --group-by with a Hobby team" |
| Observability Plus | **Not enabled.** API: "Observability Plus is not enabled". Metrics CLI: "The add-on cannot be purchased on Hobby" | Vercel observability configuration API; `vercel metrics` |
| Vercel drains | **None** configured | Vercel drains API |
| Supabase organization "Mercurius" (5 active projects) | **`pro`** | Supabase Management API, organization read |

Consequences:
- **Current Vercel log retention is 1 hour** (Hobby), not §3's Pro figure of 1 day. CFG-011's 90-day gap is wider than §3 implied.
- **Drains are Pro and Enterprise only** ("Drains are available to all users on the Pro and Enterprise plans"). §7.2's O3-7 (X1 drain → receiver → S3) and option (a) cannot be built on Hobby. Only (c), no drain, is available on the current plan.
- **Upgrading to Pro would turn Observability Plus on by default**: "For teams created or upgraded to Pro on or after April 3, 2026, Observability Plus is enabled by default" ($1.20 per million events; Pro teams can turn it off). O3b does not need it; it extends host retention to 30 days only.
- **Supabase Pro** keeps API and database logs 7 days. §5.7's figures stand.

**Hobby-plan terms (outside O3b; owner item O3-14, §7.3).** Vercel's Terms of Service (last updated 2026-10-19) state: "You shall only use the Services under a Hobby plan for your personal or non-commercial use", and Vercel reserves "the right to disable or remove any Project or website deployment on the Hobby plan with or without notice at our sole discretion." Every Hobby allowance read below is set to `overage: blocked` at its limit. Mercurius is a production marketplace. No governance file records the Vercel plan or this term. This card records the finding; it does not decide it.

**Owner statement (2026-12-03).** Josh stated that funds for Vercel Pro are not available now and that O3b may need to be revisited at a later date. This is recorded as a statement, not as an approval or a DEC entry. O3b (O3-5..O3-7, O3-8b, O3-10b) stays unapproved, MR-7 stays open, and the CFG-011 gap (1 hour against 90 days) continues.

**O3-12: usage measurements.**

| Measure | Used | Included (Hobby) | Unit |
|---|---|---|---|
| Active CPU | 1.756 | 4 | hours |
| CDN Requests | 101,227 | 1,000,000 | requests |
| Fast Origin Transfer | 0.553 | 10 | GB |
| Function Invocations | 42,159 | 1,000,000 | invocations |
| Provisioned Memory | 6.197 | 360 | GB-hours |
| Fast Data Transfer | 1.503 | 100 | GB |

- **Period:** rolling 30 days, 2026-11-03T11:25:34Z to 2026-12-03T11:25:34Z (`vercel billing usage`).
- **Coverage:** the whole team, all 19 projects, every environment. Hobby gives no per-project or per-environment breakdown, so `mercurius-marketplace-next`'s production share is unknown.
- **These are request, compute and bandwidth counts. None is a log-volume measure, and none is used here to estimate V.**

**Historical log volume: not available.** Reasons, each read:
- no drain has ever existed (drains API empty), so there is no billed drain volume;
- Hobby keeps runtime logs 1 hour;
- none of the 113 observability metrics measures log or drain bytes (`vercel metrics schema`);
- on Hobby, metric queries starting more than 30 minutes ago need Observability Plus ("payment_required");
- the billing-charges API returns `costs_not_found` for the last 30 days.

V can be measured from the drain's own billed GB in its first month, which needs Pro. A one-hour runtime-log sample was not taken: it would copy production log content and would not represent a month.

**Prices rechecked from official sources (read 2026-12-03).** AWS figures are us-east-1 from the AWS Price List API (publication dates: S3 2026-11-29, Lambda 2026-11-25, CloudWatch 2026-11-25, Athena 2026-12-01), because the pricing pages load their rate tables dynamically.

| Component | Price | Notes |
|---|---|---|
| **Prerequisite (not O3b):** Vercel Pro | $20 a month platform fee with 1 deploying seat; Owner or Member seats $20 a month each; Viewer seats free; "$20/month in usage credit" | Pro plan page (updated 2026-09-15). Whether the credit offsets drain charges is not stated |
| **Exporter:** Vercel drain | $0.50 per GB, billed on "the uncompressed JSON serialization of each drained record" | Drains page (updated 2026-09-01). No included Pro allowance stated |
| **Receiver:** AWS Lambda (H1) | $0.20 per 1M requests; $0.0000166667 per GB-s (x86), $0.0000133334 (Arm), first tier | Free tier "one million requests and 400,000 GB-seconds per month" (Lambda page). New AWS accounts now start on a credits-based Free plan ($100 in credits, closes after 6 months or when credits run out); whether Lambda's free tier applies to a Mercurius account is not established, and the figures leave it out |
| Receiver's own logs: CloudWatch Logs | $0.50 per GB ingested (Standard class); $0.03 per GB-month stored | Free tier: 5 GB of ingestion, archive storage and Logs Insights scanning. Closes §5.2's unpriced item |
| **Storage:** S3 Standard | $0.023 per GB-month (first 50 TB); PUT/COPY/POST/LIST $0.005 per 1,000; GET $0.0004 per 1,000; Inventory $0.0025 per million objects | Transfer in free; DELETE free; lifecycle expiration not charged (§5.3) |
| **Optional query:** Athena | $5 per TB scanned, rounded up to the megabyte, 10 MB minimum per query | Not budgeted; needs its own approval |
| Supabase log drain (X2, only if O3-6 includes it) | $60 per drain per project a month ($0.0822 an hour), + $0.20 per million events, + $0.09 per GB egress; Pro, Team, Enterprise | Not covered by the Supabase spend cap |

**Scenarios, not costs.** §5.4's assumptions unchanged (one delivery a minute, 43,200 objects; receiver 200 ms at 128 MB; no free tiers; storage at its 90-day steady state of 3V, reached in month three). The receiver's CloudWatch Logs, if it logs only counts, come to under $0.01 and are left out.

| Scenario V (GB a month) | Exporter (drain) | Receiver (Lambda) | Storage (≤3V) + PUTs | O3b total |
|---|---|---|---|---|
| 0.1 | $0.05 | ≈ $0.03 | $0.01 + $0.22 | ≈ $0.31 |
| 1 | $0.50 | ≈ $0.03 | $0.07 + $0.22 | ≈ $0.82 |
| 5 | $2.50 | ≈ $0.03 | $0.35 + $0.22 | ≈ $3.10 |
| 20 | $10.00 | ≈ $0.03 | $1.38 + $0.22 | ≈ $11.63 |

Each total excludes the Vercel Pro platform fee ($20 a month), any Observability Plus charge if left on, Athena queries, Policy B's sweep (≈ $0.03) and Supabase X2.

**Not evaluated (named only).** An application-side export, in which O1's logger sends its allowlisted records to the receiver directly, would need no drain and so no Pro plan. It would cover only O1 records (not Vercel's request records), would add a network call and failure handling to the request path, and would need its own design, review and approval. It does not resolve O3-14.

## 6. Approvals are separate

Each approval covers only itself, for each package. Selecting a service does not permit sending it data; a budget does not permit activation.

| Approval | What it settles | What it does not authorize |
|---|---|---|
| **S. Service selection** | The vendor and plan, recorded as an ADR (MTS §15 item 6) | Any account, data flow, recipient, spend or activation |
| **D. Data-export permission** | Exactly which data may go to each vendor (§1, §5.6), and that vendor's data-processing terms | Creating the export |
| **R. Alert recipients and channel** | Who receives each kind of alert, by which channel. Separate from O2's in-app recipient and from Mercurius email (FD-H) | Any other notification |
| **B. Budget** | A monthly ceiling per vendor and in total, and what happens when it is reached | Spending beyond it, or activation |
| **P. Production activation** | Creating accounts, roles, buckets, drains, monitors, DSNs and alert rules, and deploying the code. Only after S, D, R and B are approved and the implementation is reviewed | Anything else |

Activation is not a decision on this card. Like O2's rollout steps, it is authorized separately for each package when its implementation is ready.

## 7. Decisions for Josh

**The O3a decisions in §7.1 are approved (DEC-2026-074, 2026-12-01 ET). Every O3b service, export, retention policy and budget choice, and every production activation, remains unapproved.** The recommendations are Claude's.

### 7.1 O3a

**Approved by Josh on 2026-12-01 ET as recommended below** (DEC-2026-074), subject to Codex's implementation conditions. The alert channel is each vendor's email; optional app push is not treated as approved.

| ID | Type | Decision | Claude's recommendation (approved 2026-12-01) |
|---|---|---|---|
| O3-1 | S | Error reporting: E1, E2, E3 or E4 | **E3 Sentry Developer**, accepting its No-Charge terms. Or E2 if Josh prefers no new vendor and accepts amending the PostHog contract |
| O3-2 | S | Uptime provider and interval | **U1a UptimeRobot Free**, 5 minutes |
| O3-3 | S | Uptime targets, and a data-free `/api/health` | `/`, `/login`, `/api/health` as in §1. Webhook health deferred to payment activation |
| O3-4 | — | MTS §14 objectives as the beta baseline | 99.5% monthly for critical routes. Webhook objective with payment activation |
| O3-8a | D | Data-export permission for Sentry and UptimeRobot | The §1 lists, enforced in the SDK and proved by a test |
| O3-9 | R | Alert recipient and channel | Josh only, by vendor email; app push optional |
| O3-10a | B | O3a budget | $0 a month; paid upgrades need a new approval |
| O3-13 | — | Whether Sentry events count as CFG-011 logs | No: they are 30-day alert copies; the 90-day record is O3b's |

### 7.2 O3b

| ID | Type | Decision | Claude's recommendation (unapproved) |
|---|---|---|---|
| O3-5 | — | **Retention policy** (replaces revision 3's O3-5a and O3-5b): **A**, a 90-day target with asynchronous, unbounded deletion; or **B**, at least 90 days and at most 90 + N days, with N chosen (§5.5) | **A** during beta, with a CFG-011 note that removal is asynchronous and unbounded. **B** if a maximum must be promised |
| O3-6 | — | **Owner decision:** are provider platform logs inside CFG-011? (§5.7) | Exclude them during beta, with a CFG-011 amendment note. Revisit at payment activation |
| O3-7 | S | Export, receiver and destination | **X1 Vercel drain → receiver on H1 (AWS Lambda) → S3**, with the §5.5 lifecycle rule. No raw drain. No X2 unless O3-6 includes Supabase. If no receiver is wanted, (c) rather than (a) |
| O3-8b | D | Data-export permission for the log path | Only the §5.6 allowlist fields reach storage; Vercel IP hiding on and verified as a second layer |
| O3-10b | B | O3b budget | Set only after O3-11 and O3-12. §5.4 is arithmetic, not a quote |
| O3-11 | — | Confirm the Vercel and Supabase plans, and whether Observability Plus is on | Needed before any price is final. Vercel drains need Pro. **Read 2026-12-03 (§5.8): Vercel Hobby; Observability Plus off; Supabase Pro** |
| O3-12 | — | Authorize a read-only read of Vercel usage to measure log volume (a hosted read) | Needed to replace §5.4's assumptions. **Authorized and read 2026-12-03 (§5.8): log volume cannot be measured on Hobby; scenarios remain** |

### 7.3 O3b decisions after O3-11 and O3-12 (2026-12-03; unapproved)

Claude's recommendations, updated with §5.8. Nothing here is approved. While Vercel Pro is unfunded (Josh, 2026-12-03), O3-7 cannot be built, and the other O3b decisions can wait for it.

| ID | Recommendation | Consequence | Exact owner approval needed |
|---|---|---|---|
| **O3-5** Retention | **Policy A** (§5.5): one S3 Lifecycle Expiration rule at 90 days, versioning off, and a writing role that cannot delete. Policy B (90 + N days) only if a maximum must be promised | Each event is kept at least 90 days; removal is asynchronous with no upper bound; CFG-011 amendment note. No added cost | "I approve O3-5 Policy A and the CFG-011 note that 90 days is a retention target with asynchronous, unbounded deletion." For B: N, and the sweep's scheduler as its own automation approval |
| **O3-6** Provider platform logs | **Exclude** Supabase API, Auth and Postgres logs during beta; revisit at payment activation | They stay at Supabase Pro's 7 days. Including them needs X2 ($60 per drain per project a month plus events and egress) or Enterprise. CFG-011 amendment note | "I decide provider platform logs are outside CFG-011 during beta; record the amendment note." |
| **O3-7** Export, receiver, storage | **Vercel drain → Lambda receiver → S3** in a Mercurius-owned AWS account, **once Vercel is on Pro**. Until then, only (c), no drain, is possible | Adds AWS as a vendor (ADR, data-processing terms) and new receiver code with its own review. On Hobby the CFG-011 gap is 1 hour against 90 days | (1) the Vercel plan decision (O3-14), first and outside O3b; (2) "I select Vercel drain → Lambda receiver → S3 for O3b"; (3) setup later as activation (P) |
| **O3-8b** Exported fields | Only time, request id, method, path without the query string, status, duration, region, deployment and O1-shaped messages reach storage; Vercel IP hiding on and verified as a second layer | Query strings (one-time tokens), referrer, user agent, JA3/JA4 fingerprints, client IP and raw messages are dropped in the receiver. IP hiding is a team-wide change and belongs to activation | "I approve O3-8b: only the §5.6 allowlist reaches storage; IP hiding on and verified." |
| **O3-10b** Budget | When Pro is funded: an **O3b ceiling of $15 a month** for exporter, receiver and storage (covers V up to about 20 GB); the first full month after activation is the measurement period, then the budget is approved again. Pro's platform fee is not an O3b cost | A ceiling, not a forecast: V is unmeasured. Observability Plus is on by default after a Pro upgrade and should be switched off unless wanted | "I approve an O3b ceiling of $15/month, re-approved after the first measured month", plus the separate Pro and Observability Plus decisions |
| **O3-14** Vercel plan (outside O3b) | Josh decides the Vercel plan with the Hobby terms in view (§5.8) | Hobby's terms limit it to "personal or non-commercial use"; Vercel may disable a Hobby deployment without notice. Pro is $20 a month and unfunded now (Josh, 2026-12-03) | Josh's decision on the plan and its timing; any upgrade is a billing change under his own authorization |

## 8. Not part of this card

- No account, project, bucket, IAM role, drain, monitor, key, DSN or alert rule is created.
- No usage read, hosted query or hosted write. *(2026-12-03: the O3-11/O3-12 reads in §5.8 ran under Josh's separate authorization; still no hosted write.)*
- No code, migration, merge or deployment.
- No email activation, scheduler, booking or payment change.

O2's pending items (page check, HQ-6 test alert, first SLA scan, first webhook check) are unaffected and stay pending. Phase 7 is not accepted.

## 9. Revision history

- **Revision 1** (the branch's first commit; not published). Used third-party price summaries; gave "under a dollar a month" for the drain alone; called the Supabase exclusion a clarification; named Sentry as a possible 90-day log store.
- **Revision 2** (published in #233; Codex's publication directions, not owner approvals). Official sources; export and destination costs separated; S3 destination with its lifecycle mechanism; Supabase scope made an owner decision; separate approvals. It wrongly implied a direct drain must export client IPs, and treated lifecycle expiration as if it enforced 90 days.
- **Revision 3** (Codex's review of #233; directions, not approvals). Vercel IP hiding with a verification requirement; the other exported fields handled separately; the four retention times; O3-5a/O3-5b; data minimization through an allowlisting receiver. Its O3-5a "both" with O3-5b T1 promised a maximum that lifecycle alone cannot bound.
- **Revision 4** (`6e36453`; the owner's instructions of 2026-12-01 ET). O3a/O3b split; the O3a approval card; O3-5 as Policy A (target) or Policy B (bounded), replacing O3-5a/O3-5b; receiver hosting priced (§5.2) and the deletion costs of each policy stated; O3-8 and O3-10 split by package; O3-13 added. Section numbers changed: earlier HANDOFF and TRACEABILITY entries cite revision 3's numbering.
- **Approval record** (after `6e36453`; the owner's approval instruction of 2026-12-01 ET). Records the O3a approval (DEC-2026-074) and Codex's implementation conditions. Replaces the unverified UptimeRobot email statement with the availability-monitoring page's Free-plan statement. No other approved content changed.
- **O3b prerequisite evidence** (2026-12-03 UTC, base `main` `1e72e6c`; Josh's read-only O3-11/O3-12 authorization). Adds §5.8 (plans, usage, log-volume finding, rechecked prices, scenarios by cost component, Hobby terms, Josh's Pro-funding statement) and §7.3 (O3b decisions updated, O3-14 added), with pointers in the status paragraph, §3, §5.4, §7.2 and §8. O3a text and the O3a approval are unchanged; O3b remains unapproved.

## 10. Sources (official vendor pages, read 2026-11-30 unless marked)

- Vercel: [Drains](https://vercel.com/docs/drains); [Drain data to Amazon S3](https://vercel.com/docs/drains/s3); [Log drain schema](https://vercel.com/docs/drains/reference/logs); [Drains security (IP address visibility)](https://vercel.com/docs/drains/security); [Monitoring (IP address visibility)](https://vercel.com/docs/query/monitoring); [Runtime logs](https://vercel.com/docs/logs/runtime); [Observability Plus](https://vercel.com/docs/observability/observability-plus); [Fluid compute pricing](https://vercel.com/docs/functions/usage-and-pricing) (2026-12-01); [iad1 regional pricing](https://vercel.com/docs/pricing/regional-pricing/iad1) (2026-12-01)
- Supabase: [Pricing](https://supabase.com/pricing); [Log drain usage](https://supabase.com/docs/guides/platform/manage-your-usage/log-drains); [Log drains](https://supabase.com/docs/guides/observability/log-drains)
- AWS: [S3 pricing](https://aws.amazon.com/s3/pricing/) (DELETE, LIST and Inventory reread 2026-12-01); [Lambda pricing](https://aws.amazon.com/lambda/pricing/) (2026-12-01); [Expiring objects (S3 Lifecycle)](https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-expire-general-considerations.html); [Setting a Lifecycle configuration (expiration delay)](https://docs.aws.amazon.com/AmazonS3/latest/userguide/how-to-set-lifecycle-configuration-intro.html); [Troubleshooting Lifecycle (midnight UTC rounding)](https://docs.aws.amazon.com/AmazonS3/latest/userguide/troubleshoot-lifecycle.html)
- Sentry: [Pricing](https://sentry.io/pricing/); [Data retention periods](https://docs.sentry.io/security-legal-pii/security/data-retention-periods/); [Terms of Service](https://sentry.io/terms/)
- PostHog: [Pricing](https://posthog.com/pricing); [Error tracking pricing](https://posthog.com/docs/error-tracking/pricing)
- UptimeRobot: [Pricing](https://uptimerobot.com/pricing/) (reread 2026-12-01); [Availability monitoring](https://uptimerobot.com/availability-monitoring/) (read 2026-12-01; FAQ "Is availability monitoring free?")
- Better Stack: [Pricing](https://betterstack.com/pricing)
- Read 2026-12-03 for §5.8: Vercel [Terms of Service](https://vercel.com/legal/terms) (last updated 2026-10-19), [Pro plan](https://vercel.com/docs/plans/pro-plan) (updated 2026-09-15), [Hobby plan](https://vercel.com/docs/plans/hobby), [Pricing](https://vercel.com/pricing), [Drains](https://vercel.com/docs/drains), [Runtime logs](https://vercel.com/docs/logs/runtime), [Observability Plus](https://vercel.com/docs/observability/observability-plus); AWS Price List API, us-east-1 (`pricing.us-east-1.amazonaws.com/offers/v1.0/aws/{AmazonS3,AWSLambda,AmazonCloudWatch,AmazonAthena}/current/us-east-1/index.json`), [Lambda pricing](https://aws.amazon.com/lambda/pricing/), [CloudWatch pricing](https://aws.amazon.com/cloudwatch/pricing/), [Athena pricing](https://aws.amazon.com/athena/pricing/), [AWS Free Tier](https://aws.amazon.com/free/); Supabase [Pricing](https://supabase.com/pricing), [Log drain usage](https://supabase.com/docs/guides/platform/manage-your-usage/log-drains), [Log drains](https://supabase.com/docs/guides/observability/log-drains), [Logs](https://supabase.com/docs/guides/platform/logs)
