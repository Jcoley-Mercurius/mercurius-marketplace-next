# Phase 7 O3 — error reporting, uptime and log retention: decision card (TRACE-162)

**Status: decision card only, revision 2, 2026-11-30 ET.** Nothing here is approved, configured or built. It answers scope-freeze decisions **FD-D** (error reporting and uptime) and **FD-E** (CFG-011 logs). Package O3 closes MR-5, MR-6 and MR-7 once Josh decides. Base: `main` `ef97ed7`.

Revision 2 applies Codex's six publication directions (conversation review, 2026-11-30 ET, relayed by the owner). They are directions, not owner approvals:
- prices, quotas and commercial-use limits come from official vendor pages only (§9);
- export costs are separated from destination costs, and revision 1's "well under a dollar a month" is withdrawn (§3.3);
- a named destination with its 90-day mechanism (§3.4);
- the treatment of provider platform logs under CFG-011 is an owner decision (§4);
- separate approvals (§5);
- unrelated edits and existing evidence are preserved.

## 1. What is already required (no new requirement here)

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

## 2. Where things stand

- **Errors.** API-route failures are logged through O1's redacted logger. No service collects or alerts on errors. Browser errors are not collected anywhere. 37 source files outside the logger still call `console.error` or `console.warn`.
- **Uptime.** No external check exists, and there is no health endpoint (`src/app/api` has none).
- **Webhook health.** Payments are inactive (W-2), so the Stripe webhook has no live traffic to measure.
- **Log retention.** Host retention is far below 90 days (official pages, §9):

| Host | Retention by plan |
|---|---|
| Vercel runtime logs | Hobby 1 hour; Pro 1 day; Enterprise 3 days; Pro or Enterprise with Observability Plus 30 days |
| Supabase API and database logs | Free 1 day; Pro 7 days; Team 28 days; Enterprise 90 days |

Vercel says Observability Plus "is enabled by default" for teams "created or upgraded to Pro on or after April 3, 2026". Mercurius's Vercel and Supabase plans, and whether Observability Plus is on, were not verified here: the Vercel team API does not report them. Josh confirms them (O3-11).

## 3. Options and costs

Every price, quota and commercial-use statement below was read on 2026-11-30 from the vendor's own page (§9). AWS prices are for US East (N. Virginia). Vendors change prices, so recheck at selection.

### 3.1 Error reporting (FD-D, part 1)

| | Approach | Price and quota (official) | Retention (official) | Commercial use (official) | Notes |
|---|---|---|---|---|---|
| E1 | No service: O1 logs plus a runbook query on a set cadence | $0 | Host log retention (§2) | n/a | No alert. Misses browser errors |
| E2 | PostHog error tracking (PostHog already in use) | First 100k exceptions a month $0; then $0.00037 each (100k–325k), $0.00014 (325k–10M), $0.000115 (10M+) | The pricing FAQ gives events 1 year (free plan) and 2 years (pay-as-you-go). No separate exception retention is stated | Existing account (TRACE-157) | **Needs a change to the PostHog contract**, which bans raw errors today, plus scrubbing rules and a privacy review. Its retention is longer than 90 days, which matters if O3-5 makes 90 days a maximum and exceptions count as logs |
| E3 | Sentry | Developer: $0, 1 user, 5k errors, "Alerts and notifications via email". Team: $26 a month billed annually, unlimited users, 50k errors | Errors: Developer 30 days; Team and above 90 days. Logs: 30 days on every plan | Use is "only for its internal business purposes" on every plan. A free plan is a "No-Charge Product": Sentry or the customer may end it "at any time for any reason", with no warranty, service levels or support, and liability capped at US$50 | Purpose-built: stack traces, releases, source maps. Must be configured not to send personal data |
| E4 | Vercel Observability Plus | $1.20 per 1 million events | 30 days | Existing Vercel account | Request metrics and runtime logs with alerts. It is not a browser-error or stack-trace tool |

Sentry Logs (5 GB included, then $0.50 per GB) keeps logs 30 days on every plan, so it **cannot** be the 90-day log store. Revision 1 suggested it could; that is corrected here.

### 3.2 Uptime (FD-D, part 2)

| | Approach | Price and quota (official) | Commercial use (official) | Notes |
|---|---|---|---|---|
| U1a | UptimeRobot Free | $0; 50 monitors; 5-minute interval | "Good for personal and commercial projects" | The page's comparison table did not show which alert channels the free plan includes. Confirm at selection |
| U1b | Better Stack Free | $0; 10 monitors and heartbeats; 1 status page; Slack and e-mail alerts | Labelled "**Free for personal projects**" | Not cleared for Mercurius unless Better Stack confirms commercial use in writing. Paid: $34 per responder licence a month ("Starts at just $29" on annual billing) |
| U2 | UptimeRobot Solo or Team | Solo: $13 a month, or $12 a month billed annually; 10 monitors; 60-second checks. Team: $46, or $39 billed annually; 100 monitors; 3 seats | Paid | Only if the MTS §14 objective needs faster detection |
| U3 | Scheduled GitHub Actions check | CI minutes | n/a | Scheduled automation, which needs its own approval (like DEC-2026-010). It cannot alert unless something else delivers the alert |
| U4 | Manual daily check recorded in the runbook | $0 | n/a | Not a synthetic check in the MTS §11 sense. Josh would have to accept it explicitly |

Only an external monitor (U1, U2) alerts while the app is down.

**Targets** (MTS §11):
- marketing `/`;
- the login page;
- API health, which needs a small new **read-only `/api/health`** that returns no data (code, in O3);
- webhook health, which cannot be tested while payments are inactive. Recommend deferring it to payment activation, alongside W-2.

**Uptime alerts come from outside the app**, by the vendor's email or app push, unlike O2's in-app alerts. That is not Mercurius email activation (FD-H). The recipient and channel are their own approval (§5).

### 3.3 Log retention (FD-E): export and destination are separate costs

Keeping logs 90 days needs two things, priced separately:
1. an **export** that gets logs out of the host;
2. a **destination** that charges for ingestion, storage, query and deletion.

Revision 1's "beta volume is likely well under a dollar a month" covered only the Vercel export, at a volume nobody measured. It is withdrawn.

#### 3.3.1 Export

| | Export | Price (official) | Covers | Notes |
|---|---|---|---|---|
| X0 | None: host retention as is | $0 | — | Does not meet 90 days (§2) |
| X1 | Vercel drain (Pro and Enterprise only) | $0.50 per GB. Billed on "the uncompressed JSON serialization of each drained record", whatever the delivery encoding | Runtime, build and static logs | Destinations: a custom HTTP endpoint, Amazon S3, or native integrations |
| X2 | Supabase log drain (Pro, Team, Enterprise) | $60 per drain a month ($0.0822 an hour), plus $0.20 per million events, plus $0.09 per GB egress | Postgres, Auth, Storage, Edge Functions and more | Destinations include an S3 bucket, HTTP, Syslog |
| X3 | Vercel Observability Plus (no export) | $1.20 per 1 million events | Vercel runtime logs | Extends host retention to 30 days only |

#### 3.3.2 Proposed destination: an Amazon S3 bucket in a Mercurius-owned AWS account

Vercel writes to S3 natively (X1). It assumes an IAM role in Mercurius's AWS account, and that role needs only `s3:PutObject` on the drain path. Vercel's docs say it "does not need … `s3:GetObject`, `s3:ListBucket`, `s3:DeleteObject`". Supabase's drain (X2) can write to the same bucket if O3-6 brings Supabase logs into scope.

| Destination cost | S3 Standard price (official) | Notes |
|---|---|---|
| Ingestion | "All data transfer in $0.00 per GB". Each object written is a PUT: $0.005 per 1,000 | No per-GB ingestion charge |
| Storage | $0.023 per GB-month (first 50 TB) | Objects are gzip-compressed by default |
| Query | No query engine included. Downloading objects costs $0.0004 per 1,000 GET requests. The first 100 GB a month of transfer out is free across AWS, then $0.09 per GB | A query service such as Athena is not priced here. It would need its own quote and approval |
| Deletion | Lifecycle expiration: "You are not charged for expiration or the storage time associated with an object that has expired" | §3.4 |

Other destinations, named but not proposed:
- **Better Stack Telemetry.** Its pricing page lists per-GB ingestion and per-GB-month retention prices. As read, it does not show clearly which price applies to logs or how retention length is priced. Quote it before choosing it. Its free tier is labelled "for personal projects".
- **Sentry Logs.** It keeps logs 30 days on every plan, so it cannot meet 90 days.

**Adds a vendor:** AWS, with an account, an IAM role, its data-processing terms and an ADR.

#### 3.3.3 Volume assumptions and illustrative totals (X1 to S3)

**Mercurius's log volume is not measured.** Reading Vercel usage is a hosted read that this card does not run (O3-12). The figures below are arithmetic on stated assumptions, not a verified total.

Assumptions:
- **V** = GB a month of drained Vercel log records, as uncompressed JSON (the billed measure).
- After 90 days, the bucket holds at most about 3V. Gzip makes it smaller by an unknown ratio, so the upper bound uses uncompressed size.
- Object count is not fixed by Vercel: it batches "up to about 5 MB per object before compression", but "a low-volume drain writes many small objects". Assumed here: one object a minute, 43,200 PUTs a month.
- Occasional downloads for diagnosis stay within the free transfer allowance. That holds if Mercurius has no other AWS transfer out.
- Supabase logs are excluded (O3-6). Including them adds at least $60 a month (X2).

| V (GB a month) | Vercel drain | S3 storage, steady state (≤3V) | S3 PUTs | Query and deletion | Illustrative total a month |
|---|---|---|---|---|---|
| 1 | $0.50 | ≤ $0.07 | ≈ $0.22 | ≈ $0 | ≈ $0.79 |
| 5 | $2.50 | ≤ $0.35 | ≈ $0.22 | ≈ $0 | ≈ $3.06 |
| 20 | $10.00 | ≤ $1.38 | ≈ $0.22 | ≈ $0 | ≈ $11.60 |

At one object every 10 seconds, PUTs are about $1.30 a month. The drain charge dominates as V grows. A firm figure needs O3-12's volume read and O3-11's plan confirmation.

### 3.4 How the proposed S3 destination enforces 90 days

- **Deletion (90 days as a maximum).** One S3 Lifecycle rule covers the whole bucket, so Vercel's `_test/` objects are included: **Expiration, 90 days**.
  - Bucket versioning stays **off**. In a nonversioned bucket, S3 "queues the object for removal and removes it asynchronously, permanently removing the object".
  - If versioning is ever turned on, expiration only adds a delete marker and the data remains. The rule would then also need `NoncurrentVersionExpiration`.
  - Timing: S3 says "there may be a delay between the expiration date and the date at which Amazon S3 removes an object". The 90 days count from when an object is created. Each object holds one UTC day's events, written as Vercel batches them. So an event lives 90 days, plus the batching delay, plus S3's removal delay.
  - Vercel says it "does not manage lifecycle policies for your S3 bucket" and "can't delete objects in your bucket". The lifecycle rule is the only deletion mechanism.
- **Keeping (90 days as a minimum).**
  - The Vercel role can write but not delete.
  - Human access to the bucket is limited to the owner.
  - A stronger guard, such as a delete-deny bucket policy or S3 Object Lock, is not verified or priced here. If O3-5 needs one, it is a design point for the implementation review.
- **Observable (CFG-011 acceptance evidence).** After activation, a recorded readback shows:
  - the lifecycle rule (`aws s3api get-bucket-lifecycle-configuration`);
  - versioning off (`aws s3api get-bucket-versioning`);
  - that the oldest object is no older than 90 days plus a stated tolerance.
- **Not reversible.** An expired object is permanently removed. CFG-011 asks for reversibility only "where appropriate". Deleting logs at the end of their retention is the intended, irreversible effect.

### 3.5 What would leave Mercurius (input to the data-export permissions, §5)

| Flow | What leaves | Notes |
|---|---|---|
| Uptime vendor | Nothing from Mercurius systems. The monitor requests public URLs and records status and timing. The vendor also holds the monitor settings and the alert recipient's contact | — |
| Error tool (E2 or E3) | Error events: message, stack trace, release, request URL, and whatever else the SDK attaches | Personal data must be excluded by configuration. The configuration and its test are reviewed in implementation |
| Vercel drain (X1), as is | Every log record. Vercel's schema includes `message`, `path`, `proxy.path` ("Request path with query parameters"), `proxy.clientIp`, `proxy.userAgent`, `proxy.referer`, and `ja3Digest`/`ja4Digest` fingerprints | The S3 drain writes records as Vercel produces them and removes no fields. `message` holds whatever the code logged: O1's redacted output for API routes, and raw text from the 37 files above |
| Supabase drain (X2) | Postgres, Auth, Storage and Edge logs | Their contents are not characterized here. They would need their own review if O3-6 brings them into scope |

Revision 1 recommended "URLs without query strings". A direct S3 drain cannot deliver that. The options:
- **(a)** Josh permits these fields to go to Mercurius's own AWS account, as necessary under CFG-011's "unnecessary personal data prohibited".
- **(b)** A custom HTTP receiver strips the fields before storage. That is new code and hosting, in its own slice.
- **(c)** No drain (X0), with CFG-011 amended.

## 4. CFG-011 scope: provider platform logs are an owner decision

CFG-011 does not say whether provider platform logs count as "operational application logs". Examples are Supabase's API, Auth and Postgres logs, and Vercel's own request logs. **Including or excluding them is an owner decision (O3-6).** It is not an approved clarification, and this card does not treat it as one. Whichever way Josh decides, it is recorded as an owner decision. If he excludes them, CFG-011 also gets an amendment note.

The consequences of each choice:
- **Excluded:** platform logs stay at host retention (Supabase Pro 7 days).
- **Included as a 90-day minimum:** Supabase needs X2 (at least $60 a month) or the Enterprise plan (90 days).

## 5. Approvals are separate

Each approval below covers only itself. None implies another. For example, selecting Sentry does not permit sending it data, and a budget does not permit activation.

| Approval | What it settles | What it does not authorize |
|---|---|---|
| **S. Service selection** | The vendor and plan for each package (errors, uptime, logs), recorded as an ADR (MTS §15 item 6) | Any account, data flow, recipient, spend or activation |
| **D. Data-export permission** | Exactly which data categories may go to each vendor (§3.5), and that vendor's data-processing terms | Creating the export |
| **R. Alert recipients and channel** | Who receives each kind of alert, and by what channel (vendor email or push). This is separate from O2's in-app recipient and from Mercurius email (FD-H) | Any other notification |
| **B. Budget** | A monthly ceiling in dollars for each vendor and in total, and what happens when it is reached | Spending beyond it, or activation |
| **P. Production activation** | Creating the accounts, IAM role, bucket, drains, monitors, DSNs and alert rules, and deploying the code (`/api/health`, an SDK). Activation comes only after S, D, R and B are approved and the implementation is reviewed | Anything else |

Activation is not a decision on this card. Like O2's rollout steps, it is authorized separately when the implementation is ready.

## 6. Decisions for Josh

| ID | Type | Decision | Claude's recommendation (unapproved) |
|---|---|---|---|
| O3-1 | S | Error reporting: E1, E2, E3 or E4 | **E3 Sentry Developer**, accepting the No-Charge terms (Sentry may end it at any time; no support; 30-day retention), with Team ($26 a month billed annually) as the upgrade. Or E2 if Josh prefers no new vendor and accepts amending the PostHog contract |
| O3-2 | S | Uptime: provider and check interval | **U1a UptimeRobot Free**, the only free option whose vendor states commercial use. Upgrade (U2) only if O3-4 requires it |
| O3-3 | S | Uptime targets, and approval of a data-free `/api/health` | `/`, login and `/api/health`. Webhook health deferred to payment activation |
| O3-4 | — | Approve the MTS §14 objectives as the beta baseline | Approve 99.5% for critical routes. Leave the webhook objective with payment activation |
| O3-5 | — | What "90 days" means in CFG-011: a minimum, a maximum, or both | **Both**, for application logs: keep about 90 days for diagnosis, then delete (§3.4) |
| O3-6 | — | **Owner decision:** are provider platform logs (Supabase, Vercel platform) inside CFG-011? (§4) | Exclude them during beta, recorded as an owner decision with a CFG-011 amendment note. Revisit at payment activation |
| O3-7 | S | Log export and destination | **X1 Vercel drain to an S3 bucket** with the §3.4 lifecycle rule. No X2 during beta unless O3-6 includes Supabase |
| O3-8 | D | Data-export permission for each chosen vendor (§3.5) | Uptime: URLs only. Error tool: no personal data. S3: choose (a), (b) or (c) for client IP, user agent and query strings. Claude leans to (a): Mercurius's own bucket, 90-day deletion, owner-only access |
| O3-9 | R | Alert recipients and channel for uptime and error alerts | Josh, by the vendor's email or app push |
| O3-10 | B | Monthly budget ceiling for each vendor and in total | Set after O3-11 and O3-12. §3.3.3 gives the arithmetic |
| O3-11 | — | Confirm the current Vercel and Supabase plans, and whether Observability Plus is on | Needed before any price is final. Vercel drains need Pro |
| O3-12 | — | Authorize a read-only read of Vercel usage to measure log volume (a hosted read) | Needed to replace §3.3.3's assumptions with a quote |

Production activation (P) follows implementation and review, under its own authorization.

E3, U1a and X1-to-S3 can be one package if Josh picks them together. Otherwise O3 splits, as the scope-freeze proposal anticipates.

## 7. Not part of this card

Not done:
- no account, project, bucket, IAM role, drain, monitor, key, DSN or alert rule is created;
- no usage read, hosted query or hosted write;
- no code, migration, merge or deployment;
- no email activation, scheduler, booking or payment change.

O2's pending items (page check, HQ-6 test alert, first SLA scan, first webhook check) are unaffected and stay pending.

## 8. Revision history

- **Revision 1** (the branch's first commit; not published before this PR). Used third-party price summaries. It also:
  - gave "under a dollar a month" for the drain alone;
  - called the Supabase exclusion a clarification;
  - named Sentry as a possible 90-day log store.
- **Revision 2** (this file). Official sources; export and destination costs separated; S3 destination with its lifecycle mechanism; the Supabase scope made an owner decision; separate approvals.

## 9. Sources (official vendor pages, read 2026-11-30)

- Vercel: [Drains](https://vercel.com/docs/drains); [Drain data to Amazon S3](https://vercel.com/docs/drains/s3); [Log drain schema](https://vercel.com/docs/drains/reference/logs); [Runtime logs](https://vercel.com/docs/logs/runtime); [Observability Plus](https://vercel.com/docs/observability/observability-plus)
- Supabase: [Pricing](https://supabase.com/pricing); [Log drain usage](https://supabase.com/docs/guides/platform/manage-your-usage/log-drains); [Log drains](https://supabase.com/docs/guides/observability/log-drains)
- AWS: [S3 pricing](https://aws.amazon.com/s3/pricing/); [Expiring objects (S3 Lifecycle)](https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-expire-general-considerations.html)
- Sentry: [Pricing](https://sentry.io/pricing/); [Data retention periods](https://docs.sentry.io/security-legal-pii/security/data-retention-periods/); [Terms of Service](https://sentry.io/terms/)
- PostHog: [Pricing](https://posthog.com/pricing); [Error tracking pricing](https://posthog.com/docs/error-tracking/pricing)
- UptimeRobot: [Pricing](https://uptimerobot.com/pricing/)
- Better Stack: [Pricing](https://betterstack.com/pricing)
