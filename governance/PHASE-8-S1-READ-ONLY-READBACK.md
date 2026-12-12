# Phase 8 slice S1: read-only security and recovery readback, prepared (TRACE-170)

**Status:** FOLLOW-UP AFTER CODEX REVIEW OF `688aefb` (PR #290, merged as `main` `2fdf8a8`), FOR REVIEW. **No hosted read has been run.** This authorizes nothing. S0 (Codex review of the [Phase 8 inventory](PHASE-8-SECURITY-RECOVERY-INVENTORY.md)), the inventory's slice sequence and every owner choice in it are **not** treated as approved.
**Authority:**
- The owner's instruction of 2026-12-12 ET, in part: "Prepare S1 for Codex review … Prepare narrowly scoped SELECT-only scripts and read-only inspection steps, with expected results, permitted output and stop conditions. Account identities needed for the owner's access decision must stay out of repository files and public PR output. Do not execute hosted reads yet."
- The owner's relay of Codex's review of `b22f128`, 2026-12-12 ET: five change requests, applied in PR #290 at `688aefb`.
- The owner's relay of Codex's review of `688aefb`, 2026-12-12 ET: "Prepare one focused follow-up patch with regression evidence": fail-closed output filtering with the complete Vercel listing shape and a pinned CLI version; schema USAGE/CREATE grant options and type ownership in the fingerprint; separate script, migration-baseline and serving-deployment references; zero-admin agreement between R2 and R2b; explicit backup time formats and units. Also: "S1 may proceed before the full Phase 8 sequence is approved, after technical clearance and Josh's explicit authorization for the selected reads", "Keep R8 out", and "This prompt authorizes repository preparation and synthetic tests only. No hosted reads or writes, local DB reset, merge, deployment, paid setup, or activation."

Phase 7 stays closed with named exceptions ([DEC-2026-086](DECISION-LOG.md)). Its carried pre-booking obligations stay in the [register](PHASE-7-FOLLOW-UP-REGISTER.md), unchanged. Booking, payment, scheduler and email stay closed. Sentry stays dormant and O3b's spending stays postponed. As relayed: M1-B source review is complete with no blocker; Josh's and the bookkeeper's separate finance sign-offs remain outstanding.
**Base:** `main` `2fdf8a8` (#290). **Prepared by:** Claude, 2026-12-12 ET; follow-up the same day.

## 1. State verified before work (no hosted read)

| Item | Observation |
|---|---|
| `main` | `2fdf8a8` = #290 merge (PR head `688aefb`), merged 2026-12-12 17:02:35 UTC. No migration since `b7da289`: 253 files, latest `20261217001000` |
| CI | PR run 48994053432 on `688aefb`: success, attempt 1, six jobs. `main` run 49001258832 on `2fdf8a8`: in progress when first read; success at 17:29:27 UTC, attempt 1, six jobs. Neither rerun |
| Open PRs | None when read |
| Working tree | Separate worktree from `origin/main`; the main checkout's two uncommitted edits (PostHog AN-R1 note, one TRACEABILITY line) are untouched |

## 2. Data-handling rules for every S1 read

- **Repository and PR may contain:** counts; object and role names (tables, functions, policies, buckets, Edge function slugs, owners); flags; md5s; environment-variable **names**; backup times in UTC.
- **Owner-only (never in the repository, PR, chat or logs):** any per-account admin detail: ordinal-to-account mapping, address, providers, creation and sign-in times, MFA, alert-recipient flag, roles. These come only from R2b, on the owner's screen.
- **Never anywhere:** an email, account id, name, IP, object path, row content, secret value or secret **digest**, an environment value or value fragment, trigger arguments or conditions, function bodies, cron command text, or a whole role/database/function setting array.
- **Admin snapshot label:** a 12-hex md5 prefix over the admin account ids, printed with the admin count by R2 and R2b. It is compared, not recorded: the repository records only "labels matched" or "differed". The agent may tell the owner the label in chat for the comparison (N1, open).
- **Raw outputs:** SQL outputs go to `.phase5-local/phase8-s1/` (git-ignored) and pass `node scripts/phase8-s1-filter.mjs scan` before any of it is shown or summarized. Management API and Vercel listings are run **by** the filter, which builds each command with a pinned CLI version and holds the raw output in memory only. Never run those listing commands outside the filter, and never through `tee` or a pipe.
- **Three references, never conflated:**
  - **`<script-commit>`**: the reviewed commit whose S1 scripts and filter are run, with blobs equal to §9. Proposed: this follow-up's reviewed head. After it merges, `main` contains the same blobs, but the check is still against this commit and §9.
  - **`<baseline-commit>`**: the pinned `main` commit whose **migrations** the local baseline replays (R1), and against which hosted schema is compared. Proposed: `2fdf8a8`. A later `main` commit without migration changes does not move it.
  - **Serving deployment:** which deployment and commit Vercel production is serving. S1 does not observe it. If the owner later authorizes that observation, it is recorded as its own item and does not replace either commit.

## 3. The reads

Each read names its tool, what it may print, what is expected, and when to stop. Unless a stop condition says otherwise, an unexpected value is **recorded and not acted on**; the remaining reads continue (all are read-only). No read is retried with edited SQL or flags without Codex review.

**Common stop conditions (every read):**
- the scan finds an email, uuid, JWT or key pattern (filter exit 3): discard that output unseen and stop the read;
- the filter refuses the output (exit 2), or reports that the version check or command failed (exit 4): record the filter's one-line reason and its metadata line (exit status, byte and line counts, error class) and stop that read. The filter never prints the command's stderr or stdout text;
- any prompt asks to confirm a change, or a command would write, deploy, invoke, pull or restore anything: stop the read;
- the linked project is not the production project the authorization names: stop everything;
- an authentication or permission error: stop the read and report it. Do not re-authenticate to a different account.

### R0 Preconditions (local)

1. **Script commit.** In the S1 worktree: `git rev-parse HEAD` equals `<script-commit>`; `git status --porcelain scripts/` is empty; `git hash-object` of each file in §9 equals its blob.
2. **Migration baseline.** `git fetch origin`, then `git diff --name-only <baseline-commit> origin/main -- supabase/migrations` is empty. If a migration was added after `<baseline-commit>`, stop: a new baseline commit needs new wording. Other `main` movement is recorded, not a stop. Also record `git diff --stat <baseline-commit> <script-commit> -- supabase/migrations` (expected empty: no S1 change touches a migration).
3. **Linked project.** Hosted SQL and the Supabase listings run from the main checkout, which holds the link, with the S1 worktree's script paths. Its `supabase/.temp/project-ref` names the production project the authorization names; that ref is passed to the filter as `--project-ref` and is not recorded.
4. **CLI versions.** The filter checks them itself before each listing: Supabase CLI `2.116.0` (the repository's pinned dev dependency) and Vercel CLI `69.1.0`, each run as `npx -y <package>@<version>`. Another reported version refuses the read.
5. **Host load.** `uptime` allows a local reset (host notes: reset 5–15 min).

### R1 Local baseline at `<baseline-commit>` (local only; needs the owner's wording because it resets a local stack)

- **Replay:** `git worktree add --detach ../mm-s1-baseline <baseline-commit>`; in it, `node scripts/prepare-phase5-local.mjs && sh scripts/phase5-db.sh reset` (resets the `phase5-isolated` stack, ports 55520–55527, synthetic data only).
- **Scripts from `<script-commit>`:** from the S1 worktree, `npx supabase db query --db-url "postgresql://postgres:postgres@127.0.0.1:55522/postgres?sslmode=disable" -o csv -f scripts/<script> > .phase5-local/phase8-s1/baseline-<name>.csv`, for both SQL scripts. Same client as the hosted run.
- **Why:** R2's "local baseline" rows and all of R3 compare hosted against a clean replay of `main`'s migrations. CI's `backend` job replays cleanly but does not publish these values.
- **Expected:** `Z migrations` equals `<baseline-commit>`'s migrations (at `2fdf8a8`: `253|20261217001000`). Record the baseline values in §8, then `git worktree remove ../mm-s1-baseline`.
- **Stop:** the reset does not reach `<baseline-commit>`'s latest migration (check `supabase_migrations.schema_migrations` first; storage health timeouts under load are a known false failure).
- **Precheck already done (§10):** both scripts run on the current isolated stack, which is three migrations behind (`250|20261214001000`). Those values are indicative only, not the baseline.

### R2 Security readback: `scripts/phase8-s1-security-readback.sql` (hosted SQL, one statement)

From the main checkout: `npx supabase db query --linked -o csv -f <S1 worktree>/scripts/phase8-s1-security-readback.sql > .phase5-local/phase8-s1/hosted-readback.csv`, then `scan`.

| Step | Covers | Expected | Stop / handling |
|---|---|---|---|
| A1 role counts | A-1, AG-1 | `admin=2` (2026-11-28, 2026-12-10). DEC-2026-025's model is one administrator | Any count other than 2: record. **No account action** |
| A1 posture counts | A-1, AG-1 | Counts across admins only: `owner_address=1`; `banned`, `deleted`, `anonymous` = 0; the rest recorded | A non-zero `banned`, `deleted` or `anonymous`: record; the owner reviews it in R2b |
| A1 snapshot label and admin count | AG-1 | `<label>|admins=<n>`, equal to R2b's `snapshot_label` and `admin_count`. With no admin account: `none|admins=0` in both | Compared, not recorded (§2). Different: see R2b |
| A1 orphan admins; recipient rows | A-1 | `0`; `1|1` | Record |
| A2 public tables without RLS | A-2 | `none` | Any name is a finding (no fix in S1) |
| A2 anon table access; definer functions without `search_path`; anon-executable public functions; views without `security_invoker`; realtime tables | A-2, G2-06 | Equal to the R1 baseline. Indicative (older local stack): 11 public catalog/coverage tables anon can read; `none`; `9|e8af37f3…`; `none`; 4 tables | A difference is a drift finding |
| A2 private schema usage; private relations open to clients | A-2 | `false|false`; `none` | A `true` or a name is a finding |
| A4 database webhooks; functions calling `/functions/v1/` or `net.http_`; cron jobs (booleans, no command) | A-4, PD-1 | `none`; baseline (`none`); `cron not installed` or `none` | An active cron job, or a webhook to `vendor-application-notify`: record as a finding. **Do not disable it** |
| A5 `record_match_offer` exists, definer, md5 | A-5, P8-3, G2-06 | Equal to the R1 baseline (indicative `true|true|cb5f13ee…`) | Different md5: record |
| A5 triggers executing it; `trg_record_match_offer` anywhere | A-5 | `none`; `0` | **Any attached trigger is a P8-3 finding.** Record and report the same day. No detach in S1 |
| A5 execute grants | A-5 | Equal to baseline (indicative `false|false|false`) | Record |
| B2 each bucket | B-2 | The six buckets in migrations with the settings shown in the script; object counts recorded | A bucket `NOT IN MIGRATIONS`, or settings ≠ expected: record |
| B2 objects outside the six buckets; storage policies | B-2 | `0`; equal to baseline (indicative `22|a05f76eb…`) | Record |
| Z server version; migrations | context | `17`; equal to `<baseline-commit>` (`253|20261217001000` at `2fdf8a8`) | A different migration count or latest is recorded as provenance evidence, not "fixed" |

### R2b Owner-only admin review: `scripts/phase8-s1-admin-identify.owner-only.sql`

- **Who:** the owner, alone, in the Supabase dashboard SQL Editor. Not an agent.
- **What it shows:** the snapshot label and admin count on every row, then for each admin account an ordinal, email, sign-in providers, creation and last sign-in time, confirmation, verified MFA count and types, alert-recipient flag, ban/deletion/SSO/anonymous state, other roles and contractor link. With no admin account it shows one row: `none`, `0`, and empty account columns.
- **Ordinals are labels within one snapshot.** `#1`, `#2` name accounts only within the snapshot identified by its label (ordered by creation time, then id). They are not durable names for accounts.
- **Same snapshot first.** Before deciding, the owner checks that R2b's label and count equal R2's. Different values mean the set of admin accounts changed between the reads: no decision; R2 and R2b are run again together.
- **Later account action.** Any later account action (removing a role, moving the alert recipient, or anything else) needs, first, a fresh private R2b with a fresh owner identification, and second, its own separate authorization. An earlier snapshot's ordinal is never reused, and an unchanged count is not evidence of unchanged accounts. A decision is stated with the label it was made on (§4).
- **Output:** stays on the owner's screen. Nothing from it enters the repository, PR, chat or logs.

### R3 Schema fingerprint: `scripts/phase8-s1-schema-fingerprint.sql` (hosted SQL, one statement)

- **What it covers:**
  - in `public` and `private`, each relation: kind, **owner**, RLS, columns (with column grants and grant options), constraints, indexes, policies, client grants **with grant options**, triggers, view definition;
  - each function: kind, **owner**, definer flag, definition md5, client execute **with grant options**;
  - each enum, domain and composite type: kind, **owner**, definition md5;
  - each schema: owner; each client role's effective USAGE and CREATE (`eff=`); the schema's own USAGE and CREATE grants to `PUBLIC`, `anon`, `authenticated` and `service_role` **with grant options** (`acl=`);
  - the realtime publication and migration history;
  - owner, policies and grants on `storage.objects` and `storage.buckets`; auth-table triggers that call app functions.
  - **Triggers:** one md5 per relation over each trigger's full definition (`pg_get_triggerdef`: timing, events, `UPDATE OF` columns, row or statement level, `WHEN`, transition tables, deferrability, function and arguments) and its enabled state. Arguments and conditions are never printed.
  - **Extension objects** are excluded by matching `pg_depend` on catalog class **and** object id, so an object in one catalog is not excluded because an extension member in another catalog shares its OID.
  - About 1,200 rows of names, role names, flags and md5s. No definition, argument or setting value is printed except inside an md5.
- **Proven by synthetic mutation (§10):** each trigger property above, enabled state, relation, function and type owner (enum, domain, composite), relation, column, function and schema (USAGE, CREATE) grant options, a plain schema CREATE grant, an enum definition change, an auth-trigger change, and both extension-dependency cases are detected in the intended component only.
- **Command:** from the main checkout, `npx supabase db query --linked -o csv -f <S1 worktree>/scripts/phase8-s1-schema-fingerprint.sql > .phase5-local/phase8-s1/hosted-fingerprint.csv`, then `scan`.
- **Compare:** `diff <(sort baseline-fingerprint.csv) <(sort hosted-fingerprint.csv)`. The `ALL` row gives a one-line equality check. The `session` rows (search_path, server major) must match, or the comparison is invalid.
- **Expected:** `ALL` equal to the R1 baseline; the `migrations` row equal to the baseline's.
- **Recorded on a difference:** each differing object name and which component differs (e.g. `owner=`, `grants=`, `trg=`, `acl=`). No hosted definition is printed or fetched to "see why". Explaining it is a follow-up read for Codex to scope. Locally `public` is owned by `pg_database_owner`; a hosted project created earlier may show another owner, which is recorded as a schema `owner=` difference.
- **Stop:** the `session` rows differ, which makes the comparison invalid. Record that and stop R3.
- **Not covered (stated limits):** Supabase-managed schema internals (`auth`, `storage` tables, `realtime`), extension versions, Edge function code, default privileges for future objects, PostgREST's exposed-schema setting, type USAGE grants, range types, and schema grants to roles other than the four client roles.

### R4 Edge function deployed state (Management API)

- **Command**, from the main checkout: `node <S1 worktree>/scripts/phase8-s1-filter.mjs functions --project-ref <ref>`. The filter runs `npx -y supabase@2.116.0 functions list --project-ref <ref> -o json --agent no` after checking the version.
- **May print:** slug, status, version, `verify_jwt` and the UTC update time.
- **Shape and units:** a JSON array and nothing else on stdout. Each entry needs `slug`, `status` (`ACTIVE`, `REMOVED` or `THROTTLED`), an integer `version`, a boolean `verify_jwt`, and `updated_at` as integer Unix milliseconds between 2020-01-01 and the read time. Any other shape refuses the whole listing. The Management API's published schema marks `verify_jwt` optional and gives no unit for `updated_at`. A function without `verify_jwt` therefore refuses the read instead of being shown as `false`, and a value in seconds refuses it as "before 2020".
- **Expected:** compare with the [2026-09-03 inventory](EDGE-FUNCTION-INVENTORY.json): 11 functions ACTIVE, all `verify_jwt=true` except `stripe-webhook`; `vendor-application-notify` v11. Also compare with `supabase/functions/`, which holds the same 11 slugs. A version above the inventory means a deployment after 2026-09-03; record it.
- **Stop:**
  - Never `functions download`, `deploy` or `delete`.
  - **Never invoke any function or request its URL.** `vendor-application-notify` mails the team inbox (P8-2).
  - Undeploying `vendor-application-notify` is S2's separate instruction (G3-09), not S1.

### R5 Secret and environment names only

| Source | Command (names only) | Expected names |
|---|---|---|
| Supabase Edge secrets | from the main checkout: `node <S1 worktree>/scripts/phase8-s1-filter.mjs secret-names --project-ref <ref>` (runs `supabase@2.116.0 secrets list … -o json`; the digest column is never printed) | Read by function code: `SITE_URL`, `MERCURIUS_MONEY_MODE`, `STRIPE_SECRET_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `JOB_LIFECYCLE_ENABLED`, `JOB_WORKER_SECRET`, `RESEND_API_KEY`, `BETA_ACCESS_CODE`, `BETA_TOKEN_SECRET`, `LOVABLE_API_KEY`, `TEAM_NOTIFICATION_EMAIL`, `TEAM_NOTIFICATION_FROM` (+ any platform-provided `SUPABASE_*`) |
| Vercel, per environment (production, preview, development) | from a linked scratch directory: `node <S1 worktree>/scripts/phase8-s1-filter.mjs env-names --environment <environment>` (runs `vercel@69.1.0 env ls --environment <environment>`) | The 29 names in `.env.example`, minus any not used in that environment. `RESEND_WEBHOOK_SECRET*` and `EMAIL_EVIDENCE_PROBES_ENABLED`: presence or absence recorded |
| GitHub Actions | `gh secret list --json name --jq '.[].name'`; `gh variable list --json name --jq '.[].name'` | None: no workflow references `secrets.` or `vars.` |

- **Vercel listing shape (from Vercel CLI 69.1.0's bundled source):**
  - stderr holds exactly one status line, `> Environment Variables found for <team>/<project> [<elapsed>]` or `> No Environment Variables found for …`, optionally after the `Vercel CLI 69.1.0` banner. Any other stderr line refuses the listing, so does an empty-listing line followed by an error.
  - With "No … found", stdout must be empty.
  - With "found", stdout is one table: a header ` name  value  type  environments  created` (columns at least four spaces apart), then one or more rows. Every row is checked against the header's column positions: a name; a value column (never read); type `Secret`, `Config` or `System`; environments including the requested one; and `<n><unit> ago` or empty. A warning or any other line after the header refuses the listing.
  - The filter adds `NO_COLOR`, `NO_UPDATE_NOTIFIER`, `VERCEL_GUIDANCE_DISABLED` and `VERCEL_TELEMETRY_DISABLED` to the command's environment, so colour codes, update notices and "next steps" text do not appear.
  - The table's value column holds up to 19 characters of every non-Secret value. This is why the command is run only by the filter, which prints the name column alone.
- **Supabase secret shape:** a JSON array of objects with a `name` (upper-case, digits, underscores) and a string `value` field, which is checked for presence and never printed.
- **Record:** per source, the names; names expected but missing; names present but unused by code (candidates for S7's rotation inventory, not deletion). A valid empty listing is recorded as `0`.
- **What names cannot show:** a name's presence does not show its value, whether the value is correct, or whether a feature it gates is armed. Every filtered listing ends with that note. S1 records presence and absence only; armed state comes from the gate's own evidence, outside S1.
- **Stop:**
  - Never `vercel env pull`, `vercel env add`/`rm`/`update`/`run`, `supabase secrets set`/`unset`, or any decrypt option.
  - Never `vercel env ls --json`: its help says it outputs "readable Environment Variable values", and its source includes `value` for every non-Secret variable. The filter's command builder cannot add it.
  - Never use the Vercel MCP environment tools, which can return values.
  - Never print `gh variable list` without `--json name`, because variables carry values.

### R6 Storage settings beyond buckets (owner observation, optional)

The bucket settings are R2's B2. The project-wide upload size limit lives in Dashboard → Storage → Settings. The owner reads the number, if willing. No CLI command used here lists objects. **Never `supabase storage ls`/`cp`**: object paths contain user ids.

### R7 Backups and recovery evidence against RPO 24 h (CFG-011)

- **Command**, from the main checkout: `node <S1 worktree>/scripts/phase8-s1-filter.mjs backups --project-ref <ref>` (runs `supabase@2.116.0 backups list … -o json`).
- **Shape, formats and units:**
  - one JSON object with `region`, booleans `pitr_enabled` and `walg_enabled`, a `backups` array and a `physical_backup_data` object (all required by the Management API's published schema);
  - each backup needs an integer `id` (never printed), `is_physical_backup` (boolean), `status` (one of `COMPLETED`, `FAILED`, `PENDING`, `REMOVED`, `ARCHIVED`, `CANCELLED`) and `inserted_at`;
  - `inserted_at` must be RFC 3339 text with an explicit offset (`Z`, `±HH:MM`, `±HHMM` or `±HH`; `T` or a space before the time; up to nine fraction digits). It is converted to UTC with its own fraction digits kept;
  - the physical window's `earliest_physical_backup_date_unix` and `latest_physical_backup_date_unix` must be integer Unix seconds.
- **Refused:** a time without an offset (ambiguous); a date alone; a number where text is expected or text where a number is expected; an impossible calendar value (month 13, February 30, February 29 in a common year, hour 24, second 60, an offset beyond 14 hours); any time before 2020-01-01 or after the read time plus five minutes (which catches seconds and milliseconds swapped); a window with only one bound; `pitr_enabled=true` without a window; a window that starts after it ends.
- **May print** (UTC; `read_at` to the millisecond, source times at their own precision), each line tagged with its evidence kind:
  - `read_at`;
  - `capability:` region, `pitr_enabled`, `walg_enabled`;
  - `listing:` counts by status and kind, then each backup's time, status and kind (no backup id);
  - `freshness:` the latest **completed** backup, its age at `read_at`, and how many listed backups did not complete;
  - `coverage:` the completed span and the largest gap between completed backups (including latest to `read_at`); the physical window's start, end, span and end lag; the database-only limit;
  - `drill:` a fixed line saying a listing cannot show a restore, so RPO 24 h is not demonstrated by the read.
- **Owner observation:** in Organization → Billing and Project → Add-ons, the plan name and whether the PITR add-on is on.

Supabase documentation (read 2026-12-12; pages show no last-updated date):
- the Free plan has no automatic backups and is told to export with `db dump`;
- Pro keeps 7 days of daily backups (Team 14, Enterprise up to 30);
- PITR is an add-on for Pro and above, with worst-case RPO 2 minutes, about $100/month for 7 days and not covered by the spend cap. When PITR is on, daily backups stop;
- "Database backups do not include objects you store via the Storage API".

**Evidence model.** CFG-011 says "Backup and restore drills must demonstrate the targets". A plan name or `pitr_enabled=true` is therefore never recorded as "RPO met". S1 records four kinds of evidence separately:

| Evidence | What it means | Source | What S1 can establish |
|---|---|---|---|
| Capability | Automatic backups exist at an interval of 24 h or less (daily backups, or PITR) with stated retention | R7 `capability:` and `listing:` lines; the owner's plan and add-on observation; documentation | Yes, as of `read_at` |
| Freshness | The latest **completed** backup, or the end of the physical window, is within 24 h of `read_at`; backups that did not complete are counted | R7 `freshness:` and `coverage:` end lag | A point-in-time sample on one day; not sustained freshness |
| Usable recovery coverage | What a restore could return: the completed span and its largest gap, or the physical window, with retention. Database only: Storage objects are excluded (F-2), and Edge secrets and Vercel environment are outside database backups | R7 `coverage:` lines; documentation | The listed span and gaps, as stated limits; not that a restore succeeds |
| Restore-drill evidence | A restore into a non-production target with measured RPO and RTO (F-3) | S8 drill record | **No.** None exists, so RPO 24 h is **not demonstrated** |

- **Recording rule:** each row is recorded as observed or not evidenced, from its own lines only. The strongest S1 conclusion is "capability, freshness and listed coverage consistent with RPO 24 h on `<read_at>`; not demonstrated until F-3".
- **If capability or freshness falls short** (for example the Free plan, no completed backup in 24 h, or a gap over 24 h): record it. P8-D2 then goes to the owner as a separate decision.
- **No upgrade, add-on, plan or PITR change is authorized** by S1 or by this record.

**Stop:** never `backups restore`, a PITR change, an add-on change or a plan change.

### R8 Platform access: excluded

Codex's relayed ruling: "Keep R8 out." Platform access (GitHub, Vercel and Supabase organization members) is not read in S1. DEC-2026-025's compensating controls name MFA on Supabase, Vercel, GoDaddy, Resend and Google Workspace; the inventory's A-1 covers only application admins (corrected in the inventory). Any later platform-access read needs its own scope and authorization.

## 4. AG-1 decision card (P8-D1), for the owner after R2 and R2b

**Known now:**
- DEC-2026-025 makes Josh the sole administrator for R0, and its exception does not carry to R1.
- Its 2026-09-30 update recorded two remaining admin accounts, both Josh's. Two admin users were seen on 2026-11-28 and 2026-12-10.
- The alert recipient moved on 2026-12-10 (O2 §9.8). That move did not decide admin access.
- MTS lists the Supabase Auth MFA decision as open, so no admin-MFA rule exists to test against.

**R2 adds** counts only. **R2b** gives the owner, privately, each account's details under one snapshot label.

**Options (the owner chooses; nothing is changed by S1):**

| Option | Meaning | What follows |
|---|---|---|
| A. Keep both | Both ordinals are the owner's own accounts; record a named exception to DEC-2026-025 for the second admin account, with its purpose. DEC-2026-025 already says no duplicate account implies backup coverage | Records only. The admin-MFA question goes to S7 / the MTS MFA decision |
| B. Remove admin from #n | The owner names the ordinal and label. Precondition: #n is **not** the alert recipient. If it is, the recipient moves first, by separate instruction | A separate, dated write instruction through an audited path, Codex-reviewed, with readback. Before it runs: a fresh private R2b, a fresh owner identification of the account, and that instruction's own authorization. Not S1 |
| C. Not recognized | An admin the owner does not recognize | Treat as a security incident: stop, record, and the owner decides containment by separate instruction. No agent action by inference |

**Wording the owner can use**, by ordinal and label, with no address (fill in after R2b). The label is not copied into the repository:
> AG-1: I reviewed the S1 admin accounts privately; R2 and R2b showed the same snapshot label and count. In that snapshot, admin #\_ and #\_ are both my accounts. [A] Keep both as an approved exception to DEC-2026-025; #\_ is for \_\_\_. / [B] Remove the admin role from #\_ under a separate instruction, after a fresh private identification; #\_ stays admin and alert recipient. / [C] I do not recognize #\_.

## 5. Inventory corrections

The factual corrections below are **applied** to the [inventory](PHASE-8-SECURITY-RECOVERY-INVENTORY.md), dated 2026-12-12, per the relayed review: "Apply the reviewed factual inventory corrections without treating S0's whole sequence or owner choices as approved". Proposals that are choices stay **not applied**. This follow-up changes no inventory row.

| # | Inventory row | Correction | Applied? |
|---|---|---|---|
| C-1 | B-2 | Six buckets, not four: adds **`vendor-documents`** (private, 10 MB, PDF and images) and **`vendor-media`** (private, 10 MB, images). The public `vendor-gallery` and `vendor-logos` have **no size or MIME limit** in any migration | Applied. Whether that is an S4 finding is S4's |
| C-2 | A-4 | Last hosted read 2026-09-03 ([inventory JSON](EDGE-FUNCTION-INVENTORY.json): v11, ACTIVE, `verify_jwt=true`); current state unknown | Applied |
| C-3 | A-6 | Five names read by Edge function code but absent from `.env.example`. Sources are Vercel, Supabase Edge secrets and GitHub | Applied |
| C-4 | A-5 | Cites G2-06 and TV-5; G2-06 also asks for hosted grants, policies and the realtime publication | Applied |
| C-5 | A-1 | A-1 covers application admins only; platform access is not covered | Scope statement applied. **A new row A-1b: not applied.** R8 stays out of S1 (Q6) |
| C-6 | F-1, F-2 | Supabase documentation facts; Storage objects are outside database backups; a plan or add-on alone does not show RPO is met | Applied |
| C-7 | D-5 | The drift check's limits stated; state stays Absent until a comparison has run | Limits applied. **State change to Partial: not applied** |
| C-8 | A-2 | S1 checks `search_path` on SECURITY DEFINER functions only | Fact applied. **Scope of the requirement: open** (Q7) |

## 6. Codex rulings, as relayed

Two relayed reviews (both 2026-12-12) bear on the questions. Below, each question shows the relayed text that bears on it, verbatim, or "no ruling relayed". Nothing here is inferred into a ruling. Questions without a relayed ruling stay open for Codex.

| # | Question | Relayed text bearing on it | Effect |
|---|---|---|---|
| Q1 | May S1 be authorized before S0's disposition of the inventory? | Review of `688aefb`: "S1 may proceed before the full Phase 8 sequence is approved, after technical clearance and Josh's explicit authorization for the selected reads." | **Ruled.** S1 needs technical clearance and the owner's explicit authorization of the selected reads; S0 and the sequence stay unapproved |
| Q2 | Admin attributes in the repository? | Review of `b22f128`: "Keep admin identity details owner-only. Explain that ordinals are snapshot labels; a later account change requires fresh owner identification, not merely an unchanged count." Review of `688aefb`: "Keep per-account admin details owner-only … Treat ordinals as labels within one snapshot. Any later account action requires fresh private owner identification and separate authorization." | Per-account details only in R2b; R2 prints counts and a compare-only label and count; any later action needs a fresh private identification and its own authorization |
| Q3 | Owner-only identification channel | Same texts as Q2; no channel named | R2b stays the owner's dashboard run |
| Q4 | The local baseline resets the `phase5-isolated` stack | No ruling relayed. Related: "No hosted reads or writes, local DB reset … " (scope of the preparation prompt) | Open. The reset stays a separate numbered item in §7 that the owner can strike |
| Q5 | Do daily backups (Pro, no PITR) satisfy "RPO 24 hours"? | Review of `b22f128`: "Replace automatic 'PITR on = RPO met' with capability, freshness, recovery coverage and drill evidence. No upgrade is authorized." Review of `688aefb`: "Keep capability, freshness, usable recovery coverage, and restore-drill evidence distinct." | R7 evidence model; tagged output lines; no conclusion from a plan or flag; no upgrade |
| Q6 | Include R8 platform access in S1? | Review of `688aefb`: "Keep R8 out." | **Ruled.** R8 excluded |
| Q7 | `search_path` scope; acceptable drift classes | No ruling relayed | Open |
| Q8 | Per-bucket object counts in the repository? | No ruling relayed | Open; counts stay in the B2 output |
| Q9 | CLI JSON shapes as the filter expects? | Review of `688aefb`: "Validate the complete Vercel listing shape … Pin the CLI version used in the command and validate parser fixtures offline." | Versions pinned and checked; Vercel shape taken from its bundled source; Supabase shapes from the published Management API schema; fixtures tested offline. Live output still unseen: any mismatch refuses the read |
| N1 | Snapshot label told to the owner in chat, never recorded? | No ruling relayed | Open |
| N2 | Baseline: `main` at authorization, or the serving commit? | Review of `688aefb`: "Keep the reviewed script SHA and pinned main migration-baseline SHA separate … Keep any later authorized serving-deployment observation separate from both SHAs." | **Ruled.** Baseline is a pinned `main` commit for migrations; a serving-deployment observation, if ever authorized, is a separate record (§2) |
| N3 | Vercel `env ls` rules written from help text? | Same text as Q9 | Replaced by rules from Vercel CLI 69.1.0's bundled source (R5) |

## 7. Exact authorization wording for the owner (after Codex review)

Replace `<PR>`, `<script-commit>`, `<baseline-commit>` and `<date>`. Proposed: `<PR>` is this follow-up's PR; `<script-commit>` is its reviewed head; `<baseline-commit>` is `2fdf8a8`. Each numbered read is separate and can be struck out.

> I authorize Phase 8 slice S1, the read-only security and recovery readback prepared in PR #290 and PR #<PR>, on <date> ET only, against the production Supabase project and the production Vercel project. Scripts and the output filter run from a checkout of reviewed commit <script-commit> with the blobs its record lists. The schema baseline is the migrations of `main` commit <baseline-commit>; if a migration has been added to `main` after it, the run stops. This does not include observing which deployment production is serving.
> 1. Reset the local phase5-isolated Supabase stack to the migrations of <baseline-commit> and run both S1 SQL scripts from <script-commit> on it as the baseline.
> 2. Run scripts/phase8-s1-security-readback.sql from <script-commit> once on production with `supabase db query --linked`.
> 3. Run scripts/phase8-s1-schema-fingerprint.sql from <script-commit> once on production the same way and compare it with the baseline.
> 4. Read the deployed Edge function list through the filter, with Supabase CLI 2.116.0 (slug, status, version, JWT setting, update time).
> 5. List secret and environment-variable names only, through the filter, never values, value fragments or digests: Supabase Edge secrets (Supabase CLI 2.116.0), Vercel production/preview/development (Vercel CLI 69.1.0), GitHub Actions secrets and variables.
> 6. Read the Supabase backup list and PITR status through the filter, with Supabase CLI 2.116.0 and UTC times.
>
> I will run the owner-only admin review myself in the Supabase dashboard, check its snapshot label and count against the readback's, and give my AG-1 decision separately, by ordinal within that snapshot. Any later account action needs a fresh private identification and its own authorization. I will also report the plan and PITR add-on from the dashboard.
> Not authorized: any write; any migration, push or dry run; any account, role or permission change; any function deploy, undeploy, download or invocation; any secret or environment change, pull or JSON listing; listing or downloading storage objects; any backup restore or PITR, add-on or plan change; platform-access reads; CI reruns; merge; deployment; activation. Booking, payment, scheduler and email stay closed. Sentry stays dormant. O3b stays postponed.

## 8. Results

Not run. Filled in after authorization:
- R0 commits, migration-baseline check, CLI versions and blob check;
- R1 baseline values and `ALL` md5;
- R2 rows (counts only; snapshot label and count "matched" or "differed");
- R3 `ALL` comparison and differing object names and components;
- R4–R7 filtered outputs, with R7 recorded under the four evidence rows;
- the owner's AG-1 decision, verbatim without the label;
- deviations.

## 9. Script blobs (checked at R0)

`git hash-object` must match before any hosted run. If review changes a script, this table is updated in the same commit. The mutation check and the filter test are local only; they are listed so the reviewed evidence can be reproduced.

| Script | Blob |
|---|---|
| `scripts/phase8-s1-admin-identify.owner-only.sql` | `e45ad700090bef261760dac817692a4fbb2886fe` |
| `scripts/phase8-s1-filter.mjs` | `24b023385dc0d4942ab47300e86b2f2f3918f59c` |
| `scripts/phase8-s1-filter.test.mjs` | `5e7b5de6bf7fc54bb1bc68ead087cf9528031215` |
| `scripts/phase8-s1-fingerprint-mutation-check.mjs` | `d915f4da042bdf94aeed5889dd828a9b63081378` |
| `scripts/phase8-s1-schema-fingerprint.sql` | `63127b8fe0c68215cb70a2b1f8e4366dd941be9d` |
| `scripts/phase8-s1-security-readback.sql` | `b245788e4827d88fdb2e903dc54dd1ab490bc900` |

## 10. Verification done in this follow-up (local only)

All on the local `phase5-isolated` stack (250 migrations, latest `20261214001000`, three behind `main`; zero admin accounts). No reset. Synthetic changes ran inside transactions that were rolled back. A full fingerprint before `BEGIN` and after `ROLLBACK` was compared and found identical, and a residue query found no probe object or synthetic account.

**Filter** (`npx vitest run scripts/phase8-s1-filter.test.mjs`, also picked up by CI's unit tests): 112 tests pass, offline; no test runs npx, Supabase or Vercel. They cover:
- pinned commands and the version check before each listing; a wrong version refused before the listing runs;
- upstream failures (version check or listing) reported as metadata only: exit or signal, byte and line counts, error class. No stderr text, including an address in stderr;
- Vercel 69.1.0 tables, laid out as the CLI's bundled `formatTable` and cli-table3 settings lay them out, with Config, Secret, git-branch and empty-`created` rows. Refused:
  - a warning row (indented or not) or an error word after the header;
  - a row in another environment, an unknown type or a lower-case name;
  - a header without rows, JSON, help text, a terminal hyperlink;
  - an empty marker followed by an error or by a table, no status line or two, an update notice, another CLI version's banner;
- functions and secrets: valid and empty listings; missing or mistyped booleans, an enum miss, `updated_at` as text, in seconds, fractional or in the future, a status line before the JSON or text after it: refused;
- times: six accepted RFC 3339 forms keep their own precision in UTC. Fifteen ambiguous, impossible or implausible values are refused. Unix seconds and milliseconds are kept apart;
- backups: exact tagged output for daily and PITR cases; freshness from completed backups only; twenty malformed shapes refused (missing bounds, inverted window, wrong units, ambiguous or impossible `inserted_at`, enum miss, missing fields).

The merged filter (`2fdf8a8`) reproduces all seven cases from Codex's review in a direct run:
- a warning row becomes a name;
- an empty marker followed by an error counts as empty;
- raw stderr is printed on failure;
- a timestamp without an offset is accepted;
- an impossible date is accepted;
- millisecond window bounds are read as dates;
- a window with one bound is accepted.

**Schema fingerprint:**
- Run twice through psql: byte-identical; 1,195 objects plus the migrations, session and `ALL` rows (the same object set as before; components added).
- Run once through `supabase db query --db-url`: the same `ALL` md5 (`51dd014a…`); session `search_path` `"$user", public, extensions`, server 17.
- Scan clean.

**Synthetic checks** (`node scripts/phase8-s1-fingerprint-mutation-check.mjs <local supabase_admin URL>`): 36 of 36 pass.
- Two captures in one transaction are identical.
- Each mutation is detected in its intended component only:
  - the 21 cases from `688aefb` (trigger semantics and state, relation and function owner, relation, column and function grant options, auth trigger, both extension cases), unchanged;
  - schema USAGE grant option on `public`: `acl`; schema CREATE grant option on `private`: `acl`; a plain CREATE grant to `anon`: `eff` and `acl`;
  - enum, domain and composite type owner: type `owner`; an added enum value: type `def`.
- Run against the merged fingerprint SQL (`2fdf8a8`): all five grant-option and type-owner cases show "no change". The other two new cases change only under the old component labels.
- Admin snapshot (R2 against R2b, cumulative, rolled back): zero admins (`none`, count 0, one R2b row), one, two, and one replaced. R2 and R2b agree in every case; adding an admin changes the label; replacing one keeps the count and changes the label. The merged owner-only script returns no row with zero admins, so it could not be compared.
- Output carries object names, component names, agreement and counts only.

**Security readback:** read-only run: 31 rows, the same row set as the merged script on the same stack (the earlier record's 33 was on that day's local data), no error, scan clean. A1 snapshot row: `none|admins=0`.

**Evidence sources, read offline:** Vercel CLI 69.1.0's bundled source (`env ls`, `formatTable`, the table helper, `isSecretEnvVar`, the update-notifier switch), read from the locally cached binary's strings. `--version` of both pinned CLIs run locally: `69.1.0` on stdout with banner `Vercel CLI 69.1.0 (native)` on stderr; `2.116.0`. The Supabase Management API's published OpenAPI document (`FunctionResponse`, `SecretResponse`, `V1BackupsResponse`): a public document, not a read of the project.

**Repository checks:** `npm run scan:secrets` passes; `eslint` is clean on the three scripts; `git diff --check` is clean; relative links resolve.

**Not run:** any hosted read, Management API call against the project, Vercel or GitHub listing, dashboard step, local reset, merge or CI rerun.
