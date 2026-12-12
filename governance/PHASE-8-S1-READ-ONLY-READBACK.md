# Phase 8 slice S1: read-only security and recovery readback, prepared (TRACE-170)

**Status:** REVISED AFTER CODEX REVIEW OF `b22f128`, FOR RE-REVIEW. **No hosted read has been run.** This authorizes nothing. S0 (Codex review of the [Phase 8 inventory](PHASE-8-SECURITY-RECOVERY-INVENTORY.md)), the inventory's slice sequence and every owner choice in it are **not** treated as approved.
**Authority:**
- The owner's instruction of 2026-12-12 ET, in part: "Prepare S1 for Codex review … Prepare narrowly scoped SELECT-only scripts and read-only inspection steps, with expected results, permitted output and stop conditions. Account identities needed for the owner's access decision must stay out of repository files and public PR output. Do not execute hosted reads yet."
- The owner's relay of Codex's review of `b22f128`, 2026-12-12 ET: "Revise PR #290 in place." Five change requests (filter validation, fingerprint coverage, separate script and baseline commits, owner-only admin details, backup evidence), plus "Apply the reviewed factual inventory corrections without treating S0's whole sequence or owner choices as approved" and "No hosted read, reset, write, merge, service setup or activation is authorized yet."

Phase 7 stays closed with named exceptions ([DEC-2026-086](DECISION-LOG.md)). Its carried pre-booking obligations stay in the [register](PHASE-7-FOLLOW-UP-REGISTER.md), unchanged. Sentry stays dormant and O3b's spending stays postponed.
**Base:** `main` `b7da289` (#289). **Prepared by:** Claude, 2026-12-12 ET; revised the same day.

## 1. State verified before work (no hosted read)

| Item | Observation |
|---|---|
| `main` | `b7da289` = #289 merge (records only: the handoff, the register and one line of the Phase 8 inventory, against `71da298`). Unchanged at revision time |
| CI on `b7da289` | run 48981229898 **in progress** when first read (started 13:42 UTC). Not rerun, not waited on |
| Last completed `main` CI | run 48924381366 on `71da298`: success (attempt 1, all six jobs). Not rerun |
| Open register items | Unchanged. This slice changes no Phase 7 row |
| Working tree | Separate worktree from `origin/main`; the main checkout's two uncommitted edits (PostHog AN-R1 note, one TRACEABILITY line) are untouched |

## 2. Data-handling rules for every S1 read

- **Repository and PR may contain:** counts; object and role names (tables, functions, policies, buckets, Edge function slugs, owners); flags; md5s; environment-variable **names**; backup times in UTC.
- **Owner-only (never in the repository, PR, chat or logs):** any per-account admin detail: ordinal-to-account mapping, address, providers, creation and sign-in times, MFA, alert-recipient flag, roles. These come only from R2b, on the owner's screen.
- **Never anywhere:** an email, account id, name, IP, object path, row content, secret value or secret **digest**, trigger arguments or conditions, function bodies, cron command text, or a whole role/database/function setting array.
- **Admin snapshot label:** a 12-hex md5 prefix over the admin account ids, printed by R2 and R2b. It is compared, not recorded: the repository records only "labels matched" or "differed". The agent may tell the owner the label in chat for the comparison.
- **Raw outputs** go to `.phase5-local/phase8-s1/` (git-ignored) and pass `node scripts/phase8-s1-filter.mjs scan` before any of it is shown or summarized. Management API, Vercel and CLI listings run **through** the filter (`filter <mode> -- <command>`), so a disallowed field never reaches the screen and the command's own failure is seen.
- **Two commits, never conflated:**
  - **`<script-commit>`**: the reviewed PR head. Every S1 script and the filter are run from a checkout at exactly this commit, with blobs equal to §9.
  - **`<baseline-commit>`**: the `main` commit whose migrations the local baseline replays (R1), and against which hosted is compared. The PR is not merged (merge is not authorized), so the two commits differ.

## 3. The reads

Each read names its tool, what it may print, what is expected, and when to stop. Unless a stop condition says otherwise, an unexpected value is **recorded and not acted on**; the remaining reads continue (all are read-only). No read is retried with edited SQL or flags without Codex review.

**Common stop conditions (every read):**
- the scan finds an email, uuid, JWT or key pattern (filter exit 3): discard that output unseen and stop the read;
- the filter refuses the output (exit 2) or reports the command failed (exit 4): record the filter's one-line reason (and the command's stderr when the filter shows it) and stop that read;
- any prompt asks to confirm a change, or a command would write, deploy, invoke, pull or restore anything: stop the read;
- the linked project is not the production project the authorization names: stop everything;
- an authentication or permission error: stop the read and report it. Do not re-authenticate to a different account.

### R0 Preconditions (local)

1. **Script commit.** In the S1 worktree: `git rev-parse HEAD` equals `<script-commit>`; `git status --porcelain scripts/` is empty; `git hash-object` of each file in §9 equals its blob.
2. **Baseline commit.** `git fetch origin && git rev-parse origin/main` equals `<baseline-commit>`. If `main` has moved, stop: a new baseline commit needs new wording. Record `git diff --stat <baseline-commit> <script-commit> -- supabase/migrations` (expected empty: this PR changes no migration).
3. **Linked project.** Hosted SQL runs from the main checkout, which holds the link, with `-f <S1 worktree>/scripts/<script>`. Its `supabase/.temp/project-ref` names the production project the authorization names.
4. **Host load.** `uptime` allows a local reset (host notes: reset 5–15 min).

### R1 Local baseline at `<baseline-commit>` (local only; needs the owner's wording because it resets a local stack)

- **Replay:** `git worktree add --detach ../mm-s1-baseline <baseline-commit>`; in it, `node scripts/prepare-phase5-local.mjs && sh scripts/phase5-db.sh reset` (resets the `phase5-isolated` stack, ports 55520–55527, synthetic data only).
- **Scripts from `<script-commit>`:** from the S1 worktree, `npx supabase db query --db-url "postgresql://postgres:postgres@127.0.0.1:55522/postgres?sslmode=disable" -o csv -f scripts/<script> > .phase5-local/phase8-s1/baseline-<name>.csv`, for both SQL scripts. Same client as the hosted run.
- **Why:** R2's "local baseline" rows and all of R3 compare hosted against a clean replay of `main`. CI's `backend` job replays cleanly but does not publish these values.
- **Expected:** `Z migrations` equals `<baseline-commit>`'s migrations (at `b7da289`: `253|20261217001000`). Record the baseline values in §8, then `git worktree remove ../mm-s1-baseline`.
- **Stop:** the reset does not reach `<baseline-commit>`'s latest migration (check `supabase_migrations.schema_migrations` first; storage health timeouts under load are a known false failure).
- **Precheck already done (§10):** both scripts run on the current isolated stack, which is three migrations behind (`250|20261214001000`). Those values are indicative only, not the baseline.

### R2 Security readback: `scripts/phase8-s1-security-readback.sql` (hosted SQL, one statement)

From the main checkout: `npx supabase db query --linked -o csv -f <S1 worktree>/scripts/phase8-s1-security-readback.sql > .phase5-local/phase8-s1/hosted-readback.csv`, then `scan`.

| Step | Covers | Expected | Stop / handling |
|---|---|---|---|
| A1 role counts | A-1, AG-1 | `admin=2` (2026-11-28, 2026-12-10). DEC-2026-025's model is one administrator | Any count other than 2: record. **No account action** |
| A1 posture counts | A-1, AG-1 | Counts across admins only: `owner_address=1`; `banned`, `deleted`, `anonymous` = 0; the rest recorded | A non-zero `banned`, `deleted` or `anonymous`: record; the owner reviews it in R2b |
| A1 snapshot label | AG-1 | Equal to R2b's label | Compared, not recorded (§2). Different: see R2b |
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
| Z server version; migrations | context | `17`; equal to `<baseline-commit>` (`253|20261217001000` at `b7da289`) | A different migration count or latest is recorded as provenance evidence, not "fixed" |

### R2b Owner-only admin review: `scripts/phase8-s1-admin-identify.owner-only.sql`

- **Who:** the owner, alone, in the Supabase dashboard SQL Editor. Not an agent.
- **What it shows:** the snapshot label, then for each admin account an ordinal, email, sign-in providers, creation and last sign-in time, confirmation, verified MFA count and types, alert-recipient flag, ban/deletion/SSO/anonymous state, other roles and contractor link.
- **Ordinals are snapshot labels.** `#1`, `#2` name accounts only within one snapshot (creation time, then id), identified by the snapshot label. They are not durable names for accounts.
- **Same snapshot first.** Before deciding, the owner checks that R2b's label equals R2's. Different labels mean the set of admin accounts changed between the reads: no decision; R2 and R2b are run again together.
- **Later changes.** Any later account change needs a fresh R2b and a fresh owner identification before a decision is relied on, even if the admin count is unchanged: an admin added, removed or replaced, or a role or recipient move. An unchanged count is not evidence of unchanged accounts. A decision is stated with the label it was made on (§4).
- **Output:** stays on the owner's screen. Nothing from it enters the repository, PR, chat or logs.

### R3 Schema fingerprint: `scripts/phase8-s1-schema-fingerprint.sql` (hosted SQL, one statement)

- **What it covers:**
  - in `public` and `private`, each relation: kind, **owner**, RLS, columns (with column grants and grant options), constraints, indexes, policies, client grants **with grant options**, triggers, view definition;
  - each function: kind, **owner**, definer flag, definition md5, client execute **with grant options**;
  - types, schema owner and usage, the realtime publication and migration history;
  - owner, policies and grants on `storage.objects` and `storage.buckets`; auth-table triggers that call app functions.
  - **Triggers:** one md5 per relation over each trigger's full definition (`pg_get_triggerdef`: timing, events, `UPDATE OF` columns, row or statement level, `WHEN`, transition tables, deferrability, function and arguments) and its enabled state. Arguments and conditions are never printed.
  - **Extension objects** are excluded by matching `pg_depend` on catalog class **and** object id, so an object in one catalog is not excluded because an extension member in another catalog shares its OID.
  - About 1,200 rows of names, role names and md5s.
- **Proven by synthetic mutation (§10):** each trigger property above, enabled state, relation and function owner, relation, column and function grant options, an auth-trigger change, and both extension-dependency cases are detected in the intended component only.
- **Command:** from the main checkout, `npx supabase db query --linked -o csv -f <S1 worktree>/scripts/phase8-s1-schema-fingerprint.sql > .phase5-local/phase8-s1/hosted-fingerprint.csv`, then `scan`.
- **Compare:** `diff <(sort baseline-fingerprint.csv) <(sort hosted-fingerprint.csv)`. The `ALL` row gives a one-line equality check. The `session` rows (search_path, server major) must match, or the comparison is invalid.
- **Expected:** `ALL` equal to the R1 baseline; the `migrations` row equal to the baseline's.
- **Recorded on a difference:** each differing object name and which component differs (e.g. `owner=`, `grants=`, `trg=`). No hosted definition is printed or fetched to "see why". Explaining it is a follow-up read for Codex to scope.
- **Stop:** the `session` rows differ, which makes the comparison invalid. Record that and stop R3.
- **Not covered (stated limits):** Supabase-managed schema internals (`auth`, `storage` tables, `realtime`), extension versions, Edge function code, default privileges for future objects, PostgREST's exposed-schema setting, and type ownership.

### R4 Edge function deployed state (Management API)

- **Command:** `node scripts/phase8-s1-filter.mjs functions -- npx supabase functions list --project-ref <ref> -o json --agent no`.
- **May print:** slug, status, version, `verify_jwt` and the UTC update time. Every one of these fields must be present with its type, or the whole listing is refused.
- **Expected:** compare with the [2026-09-03 inventory](EDGE-FUNCTION-INVENTORY.json): 11 functions ACTIVE, all `verify_jwt=true` except `stripe-webhook`; `vendor-application-notify` v11. Also compare with `supabase/functions/`, which holds the same 11 slugs. A version above the inventory means a deployment after 2026-09-03; record it.
- **Stop:**
  - Never `functions download`, `deploy` or `delete`.
  - **Never invoke any function or request its URL.** `vendor-application-notify` mails the team inbox (P8-2).
  - Undeploying `vendor-application-notify` is S2's separate instruction (G3-09), not S1.

### R5 Secret and environment names only

| Source | Command (names only) | Expected names |
|---|---|---|
| Supabase Edge secrets | `node scripts/phase8-s1-filter.mjs secret-names -- npx supabase secrets list --project-ref <ref> -o json --agent no` (the digest column is never printed) | Read by function code: `SITE_URL`, `MERCURIUS_MONEY_MODE`, `STRIPE_SECRET_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `JOB_LIFECYCLE_ENABLED`, `JOB_WORKER_SECRET`, `RESEND_API_KEY`, `BETA_ACCESS_CODE`, `BETA_TOKEN_SECRET`, `LOVABLE_API_KEY`, `TEAM_NOTIFICATION_EMAIL`, `TEAM_NOTIFICATION_FROM` (+ any platform-provided `SUPABASE_*`) |
| Vercel, per environment (production, preview, development) | from a linked scratch directory: `node <S1 worktree>/scripts/phase8-s1-filter.mjs env-names -- npx -y vercel@latest env ls --environment <environment>` | The 29 names in `.env.example`, minus any not used in that environment. `RESEND_WEBHOOK_SECRET*` and `EMAIL_EVIDENCE_PROBES_ENABLED` are expected **absent or unarmed** (email receiver unarmed; register item 9) |
| GitHub Actions | `gh secret list --json name --jq '.[].name'`; `gh variable list --json name --jq '.[].name'` | None: no workflow references `secrets.` or `vars.` |

- **Record:** per source, the names; names expected but missing; names present but unused by code (candidates for S7's rotation inventory, not deletion). A valid empty listing is recorded as `0`.
- **Refused:** an environment output that is not a listing, such as an error, a link prompt, help text or JSON.
- **Stop:**
  - Never `vercel env pull`, `vercel env add`/`rm`, `supabase secrets set`/`unset`, or any decrypt option.
  - Never `vercel env ls --json`: Vercel CLI 69.1.0's help says it outputs "readable Environment Variable values".
  - Never use the Vercel MCP environment tools, which can return values.
  - Never print `gh variable list` without `--json name`, because variables carry values.

### R6 Storage settings beyond buckets (owner observation, optional)

The bucket settings are R2's B2. The project-wide upload size limit lives in Dashboard → Storage → Settings. The owner reads the number, if willing. No CLI command used here lists objects. **Never `supabase storage ls`/`cp`**: object paths contain user ids.

### R7 Backups and recovery evidence against RPO 24 h (CFG-011)

- **Command:** `node scripts/phase8-s1-filter.mjs backups -- npx supabase backups list --project-ref <ref> -o json --agent no`.
- **May print, in UTC to the millisecond:**
  - the read time, region, `pitr_enabled` and `walg_enabled`;
  - each backup's time, status and kind (no backup id);
  - the latest completed backup and its age at read time;
  - the physical-backup window's start and end.
  A missing or malformed boolean, status or time refuses the whole listing.
- **Owner observation:** in Organization → Billing and Project → Add-ons, the plan name and whether the PITR add-on is on.

Supabase documentation (read 2026-12-12; pages show no last-updated date):
- the Free plan has no automatic backups and is told to export with `db dump`;
- Pro keeps 7 days of daily backups (Team 14, Enterprise up to 30);
- PITR is an add-on for Pro and above, with worst-case RPO 2 minutes, about $100/month for 7 days and not covered by the spend cap. When PITR is on, daily backups stop;
- "Database backups do not include objects you store via the Storage API".

**Evidence model.** CFG-011 says "Backup and restore drills must demonstrate the targets". A plan name or `pitr_enabled=true` is therefore never recorded as "RPO met". S1 records four kinds of evidence separately:

| Evidence | What it means | Source | What S1 can establish |
|---|---|---|---|
| Capability | Automatic backups exist at an interval of 24 h or less (daily backups, or PITR) with stated retention | R7 listing; the owner's plan and add-on observation; documentation | Yes, as of `read_at` |
| Freshness | The latest **completed** backup, or the latest end of the physical window, is within 24 h of `read_at`. No `FAILED` backup in the listed span | R7 precise times | A point-in-time sample on one day; not sustained freshness |
| Recovery coverage | What a restore would return: the window from its start to its end, retention in days. Database only: Storage objects are excluded (F-2), and Edge secrets and Vercel environment are outside database backups | R7 window; documentation | Yes, as stated limits |
| Drill evidence | A restore into a non-production target with measured RPO and RTO (F-3) | S8 drill record | **No.** None exists, so RPO 24 h is **not demonstrated** |

- **Recording rule:** each row is recorded as observed or not evidenced. The strongest S1 conclusion is "capability, freshness and coverage consistent with RPO 24 h on `<read_at>`; not demonstrated until F-3".
- **If capability or freshness falls short** (for example the Free plan, or no completed backup in 24 h): record it. P8-D2 then goes to the owner as a separate decision.
- **No upgrade, add-on, plan or PITR change is authorized** by S1 or by this record.

**Stop:** never `backups restore`, a PITR change, an add-on change or a plan change.

### R8 Platform access (proposed; excluded unless Codex and the owner include it)

DEC-2026-025's compensating controls name MFA on Supabase, Vercel, GoDaddy, Resend and Google Workspace. The inventory's A-1 covers only application admins (corrected in the inventory). If included, the reads would give counts by role only:
- GitHub repository collaborators: `gh api repos/{owner}/{repo}/collaborators --jq '[.[].role_name] | group_by(.) | map({(.[0]): length}) | add'`;
- Vercel team members by role;
- Supabase organization members, as an owner dashboard observation.

Identities stay owner-only.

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
| B. Remove admin from #n | The owner names the ordinal and label. Precondition: #n is **not** the alert recipient. If it is, the recipient moves first, by separate instruction | A separate, dated write instruction through an audited path, Codex-reviewed, with readback. That instruction starts with a fresh R2b, because ordinals are snapshot labels. Not S1 |
| C. Not recognized | An admin the owner does not recognize | Treat as a security incident: stop, record, and the owner decides containment by separate instruction. No agent action by inference |

**Wording the owner can use**, by ordinal and label, with no address (fill in after R2b). The label is not copied into the repository:
> AG-1: I reviewed the S1 admin accounts privately; R2 and R2b showed the same snapshot label. In that snapshot, admin #\_ and #\_ are both my accounts. [A] Keep both as an approved exception to DEC-2026-025; #\_ is for \_\_\_. / [B] Remove the admin role from #\_ under a separate instruction, after a fresh owner identification; #\_ stays admin and alert recipient. / [C] I do not recognize #\_.

## 5. Inventory corrections

The factual corrections below are **applied** to the [inventory](PHASE-8-SECURITY-RECOVERY-INVENTORY.md), dated 2026-12-12, per the relayed review: "Apply the reviewed factual inventory corrections without treating S0's whole sequence or owner choices as approved". Proposals that are choices stay **not applied**.

| # | Inventory row | Correction | Applied? |
|---|---|---|---|
| C-1 | B-2 | Six buckets, not four: adds **`vendor-documents`** (private, 10 MB, PDF and images) and **`vendor-media`** (private, 10 MB, images). The public `vendor-gallery` and `vendor-logos` have **no size or MIME limit** in any migration | Applied. Whether that is an S4 finding is S4's |
| C-2 | A-4 | Last hosted read 2026-09-03 ([inventory JSON](EDGE-FUNCTION-INVENTORY.json): v11, ACTIVE, `verify_jwt=true`); current state unknown | Applied |
| C-3 | A-6 | Five names read by Edge function code but absent from `.env.example`. Sources are Vercel, Supabase Edge secrets and GitHub | Applied |
| C-4 | A-5 | Cites G2-06 and TV-5; G2-06 also asks for hosted grants, policies and the realtime publication | Applied |
| C-5 | A-1 | A-1 covers application admins only; platform access is not covered | Scope statement applied. **A new row A-1b, or R8 in S1: not applied** (Q6) |
| C-6 | F-1, F-2 | Supabase documentation facts; Storage objects are outside database backups; a plan or add-on alone does not show RPO is met | Applied |
| C-7 | D-5 | The drift check's limits stated; state stays Absent until a comparison has run | Limits applied. **State change to Partial: not applied** |
| C-8 | A-2 | S1 checks `search_path` on SECURITY DEFINER functions only | Fact applied. **Scope of the requirement: open** (Q7) |

## 6. Codex rulings on Q1–Q9, as relayed

The relayed review (2026-12-12) gives five change requests and the instructions quoted in the header. It does **not** give an itemized ruling for each question. Below, each question shows the relayed text that bears on it, verbatim, or "no ruling relayed". Nothing here is inferred into a ruling. Questions without a relayed ruling stay open for Codex.

| # | Question (b22f128) | Relayed text bearing on it | Effect in this revision |
|---|---|---|---|
| Q1 | May S1 be authorized before S0's disposition of the inventory? | No ruling relayed. Related: "without treating S0's whole sequence or owner choices as approved" | Open. S0 and the sequence are not treated as approved |
| Q2 | Admin attributes (months, providers, owner-address flag) in the repository? | "Keep admin identity details owner-only. Explain that ordinals are snapshot labels; a later account change requires fresh owner identification, not merely an unchanged count." | Per-account details moved to R2b; R2 prints counts and a compare-only snapshot label |
| Q3 | Owner-only identification channel | Same text as Q2; no channel named | R2b stays the owner's dashboard run |
| Q4 | The local baseline resets the `phase5-isolated` stack | No ruling relayed. Related: "Separate reviewed script SHA from schema-baseline SHA throughout R0, commands and authorization wording"; "No hosted read, reset … is authorized yet" | Open. Baseline kept, now at `<baseline-commit>`; the reset is still in the wording (§7 item 1) |
| Q5 | Do daily backups (Pro, no PITR) satisfy "RPO 24 hours"? | "Preserve precise UTC backup/recovery-window times. Replace automatic 'PITR on = RPO met' with capability, freshness, recovery coverage and drill evidence. No upgrade is authorized." | R7 evidence model; precise times; no conclusion from a plan or flag; no upgrade |
| Q6 | Include R8 platform access in S1? | No ruling relayed | Open; R8 stays excluded |
| Q7 | `search_path` scope; acceptable drift classes | No ruling relayed | Open |
| Q8 | Per-bucket object counts in the repository? | No ruling relayed | Open; counts stay in the B2 output |
| Q9 | CLI JSON shapes as the filter expects? | "Make every filter mode validate required fields and types. Missing/malformed booleans must not become false. Reject non-listing environment output and preserve upstream command failures." | Strict validation, refusal of non-listings, commands run through the filter. The shapes themselves stay unverified until a hosted call |

**New questions from the revision:**
- **N1.** Is the snapshot label (12 hex of an md5 over admin ids, told to the owner in chat and never recorded) acceptable, or should the owner compare it only on screen?
- **N2.** Should `<baseline-commit>` be the `main` commit at authorization time (proposed), or the commit Vercel production is serving, if they differ?
- **N3.** The filter's empty-listing and table-header rules for `vercel env ls` (CLI 69) are written from its help text and conventions, not from a live listing. Fail-closed refusal is the fallback. Acceptable?

## 7. Exact authorization wording for the owner (after Codex re-review)

Replace `<PR>`, `<script-commit>`, `<baseline-commit>` and `<date>`. Each numbered read is separate and can be struck out.

> I authorize Phase 8 slice S1, the read-only security and recovery readback prepared in PR #<PR>, on <date> ET only, against the production Supabase project and the production Vercel project. Scripts and the output filter run from a checkout of reviewed commit <script-commit> with the blobs its record lists. The schema baseline is `main` commit <baseline-commit>; if `main` has moved past it, the run stops.
> 1. Reset the local phase5-isolated Supabase stack to the migrations of <baseline-commit> and run both S1 SQL scripts from <script-commit> on it as the baseline.
> 2. Run scripts/phase8-s1-security-readback.sql from <script-commit> once on production with `supabase db query --linked`.
> 3. Run scripts/phase8-s1-schema-fingerprint.sql from <script-commit> once on production the same way and compare it with the baseline.
> 4. Read the deployed Edge function list through the filter (slug, status, version, JWT setting, update time).
> 5. List secret and environment-variable names only, through the filter, never values or digests: Supabase Edge secrets, Vercel production/preview/development, GitHub Actions secrets and variables.
> 6. Read the Supabase backup list and PITR status through the filter, with UTC times.
>
> I will run the owner-only admin review myself in the Supabase dashboard, check its snapshot label against the readback's, and give my AG-1 decision separately, by ordinal within that snapshot. I will also report the plan and PITR add-on from the dashboard.
> Not authorized: any write; any migration, push or dry run; any account, role or permission change; any function deploy, undeploy, download or invocation; any secret or environment change or pull; listing or downloading storage objects; any backup restore or PITR, add-on or plan change; CI reruns; merge; deployment; activation. Booking, payment, scheduler and email stay closed. Sentry stays dormant. O3b stays postponed.

## 8. Results

Not run. Filled in after authorization:
- R0 commits and blob check;
- R1 baseline values and `ALL` md5;
- R2 rows (counts only; snapshot labels "matched" or "differed");
- R3 `ALL` comparison and differing object names and components;
- R4–R7 filtered outputs, with R7 recorded under the four evidence rows;
- the owner's AG-1 decision, verbatim without the label;
- deviations.

## 9. Script blobs (checked at R0)

`git hash-object` must match before any hosted run. If review changes a script, this table is updated in the same commit. The mutation check and the filter test are local only; they are listed so the reviewed evidence can be reproduced.

| Script | Blob |
|---|---|
| `scripts/phase8-s1-admin-identify.owner-only.sql` | `7b4f8c15ece80730f16514956f0020250a77e3f0` |
| `scripts/phase8-s1-filter.mjs` | `d035ffaa9566eb790addca5fa0a2295da81d8246` |
| `scripts/phase8-s1-filter.test.mjs` | `6077a4183e2e3f8c4e0b366e7e6716ced280973c` |
| `scripts/phase8-s1-fingerprint-mutation-check.mjs` | `fc327fca43076ae342a817a475bccbbcca81de48` |
| `scripts/phase8-s1-schema-fingerprint.sql` | `05da59c10e7a37b573335c5d17c397c071e0bdcc` |
| `scripts/phase8-s1-security-readback.sql` | `14a63b6f01606c1af42c27c868ed2abfff307aaa` |

## 10. Verification done in this preparation (local only)

All on the local `phase5-isolated` stack (250 migrations, latest `20261214001000`, three behind `main`). No reset. Synthetic changes ran inside transactions that were rolled back, and a count afterwards confirmed none remained.

**Filter** (`npx vitest run scripts/phase8-s1-filter.test.mjs`, also picked up by CI's unit tests): 44 tests pass. They cover:
- every mode's valid listing and valid empty listing;
- missing, null or string booleans, missing statuses, malformed versions and times: each refused (exit 2) with nothing printed;
- non-listing environment output (errors, upper-case words, help text, JSON, a stray row): refused;
- a command that prints `[]` and exits 1: exit 4 with nothing from stdout; stderr containing an address is withheld; a command that cannot start; an empty successful output;
- precise UTC backup times and the physical window.

The same test file run against the `b22f128` filter fails 26 of the 44: booleans shown as `false`, non-listings accepted, upstream failures hidden, and empty listings refused or printed as a blank line.

**Schema fingerprint:**
- Run twice through psql: byte-identical; 1,195 objects plus the migrations, session and `ALL` rows.
- Run once through `supabase db query --db-url`: the same `ALL` md5 (`f914a2aa…`); session `search_path` `"$user", public, extensions`, server 17.
- The object set equals `b22f128`'s on the same stack (`b22f128`'s `ALL` is still `439056ba…`). The earlier record's "1,196 objects" counted the migrations row.
- Scan clean.

**Synthetic mutation check** (`node scripts/phase8-s1-fingerprint-mutation-check.mjs <local supabase_admin URL>`): 21 of 21 pass.
- Two captures in one transaction are identical.
- Each mutation is detected in its intended component only:
  - trigger arguments, `WHEN` condition, `UPDATE OF` columns, timing, events, transition table, disabled and replica-enabled states: `trg`;
  - constraint-trigger deferrability: `cons` and `trg`, because the constraint row also changes;
  - relation owner: `owner`; function owner: function `owner`;
  - relation grant option: `grants`; column grant option: `cols`; function grant option: `exec`;
  - an auth trigger disabled: auth trigger `enabled`.
- Extension dependencies:
  - a `pg_depend` extension row with another catalog class and the probe table's OID changes nothing (the `b22f128` objid-only predicate would have excluded the table);
  - the same row with class `pg_class` removes the table.
- No probe object remains after rollback.
- Output carries object names and component names only.

**Security readback:**
- Read-only run: 33 rows, no error, scan clean.
- With synthetic `example.test` admins and recipient: R2 shows counts and the label only, and its label equals the owner-only script's.
- After moving the admin role from one synthetic account to another, the count stays 2 and both labels change together. That is the case an unchanged count would miss.

**Repository checks:** `npm run scan:secrets` passes; `git diff --check` is clean; relative links resolve.

**Not run:** any hosted read, Management API call, Vercel or GitHub listing, dashboard step, local reset, merge or CI rerun.
