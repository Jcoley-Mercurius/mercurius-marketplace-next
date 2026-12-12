# Phase 8 slice S1: read-only security and recovery readback, prepared (TRACE-170)

**Status:** PREPARED FOR CODEX REVIEW. **No hosted read has been run.** This authorizes nothing. S0 (Codex review of the [Phase 8 inventory](PHASE-8-SECURITY-RECOVERY-INVENTORY.md)) and the inventory's proposed sequence are **not** treated as approved.
**Authority:** the owner's instruction of 2026-12-12 ET, in part: "Prepare S1 for Codex review … Prepare narrowly scoped SELECT-only scripts and read-only inspection steps, with expected results, permitted output and stop conditions. Account identities needed for the owner's access decision must stay out of repository files and public PR output. Do not execute hosted reads yet." Phase 7 stays closed with named exceptions ([DEC-2026-086](DECISION-LOG.md)); its carried pre-booking obligations stay in the [register](PHASE-7-FOLLOW-UP-REGISTER.md), unchanged.
**Base:** `main` `b7da289` (#289). **Prepared by:** Claude, 2026-12-12 ET.

## 1. State verified before work (no hosted read)

| Item | Observation |
|---|---|
| `main` | `b7da289` = #289 merge (records only: the handoff, the register and one line of the Phase 8 inventory, against `71da298`) |
| CI on `b7da289` | run 48981229898 **in progress** when read (started 13:42 UTC). Not rerun, not waited on |
| Last completed `main` CI | run 48924381366 on `71da298`: success (attempt 1, all six jobs). Not rerun |
| Open register items | Unchanged. This slice changes no Phase 7 row |
| Working tree | Separate worktree from `origin/main`; the main checkout's two uncommitted edits (PostHog AN-R1 note, one TRACEABILITY line) are untouched |

## 2. Data-handling rules for every S1 read

- **Repository and PR may contain:** counts; object names (tables, functions, policies, buckets, Edge function slugs); flags; md5s; month-precision dates; environment-variable **names**; admin **ordinals** (#1, #2) with non-identifying attributes.
- **Never in the repository, PR, chat or logs:** an email, account id, name, IP, object path, row content, secret value or secret **digest**, trigger arguments, cron command text, or a whole role/database/function setting array.
- **Identities for AG-1** reach only the owner, through the owner-only query (R2b), which the owner runs in the Supabase dashboard. No agent runs it.
- **Raw outputs** go to `.phase5-local/phase8-s1/` (git-ignored) and pass `node scripts/phase8-s1-filter.mjs scan` before any of it is shown or summarized. The Management API reads pipe through the same filter's field-picking modes, so a disallowed field never reaches the screen.
- **Script integrity:** the hosted run uses the scripts at the reviewed commit; their `git hash-object` blobs are checked against §9 first.

## 3. The reads

Each read names its tool, what it may print, what is expected, and when to stop. Unless a stop condition says otherwise, an unexpected value is **recorded and not acted on**; the remaining reads continue (all are read-only). No read is retried with edited SQL or flags without Codex review.

**Common stop conditions (every read):**
- the scan finds an email, uuid, JWT or key pattern: discard that output unseen and stop the read;
- any prompt asks to confirm a change, or a command would write, deploy, invoke, pull or restore anything: stop the read;
- the linked project is not the production project the authorization names: stop everything;
- an authentication or permission error: stop the read and report it. Do not re-authenticate to a different account.

### R0 Preconditions (local)

1. `git rev-parse origin/main` equals the commit named in the authorization; script blobs equal §9.
2. In the main checkout, `supabase/.temp/project-ref` names the production project the authorization names.
3. `uptime` load allows a local reset (host notes: reset 5–15 min).

### R1 Local baseline (local only; needs the owner's wording because it resets a local stack)

- **What:** reset the local `phase5-isolated` stack to the authorized commit (`node scripts/prepare-phase5-local.mjs`, then `sh scripts/phase5-db.sh reset`). Run both SQL scripts through the **same client** as the hosted run: `npx supabase db query --db-url "postgresql://postgres:postgres@127.0.0.1:55522/postgres?sslmode=disable" -o csv -f <script> > .phase5-local/phase8-s1/baseline-<name>.csv`.
- **Why:** R2's "local baseline" rows and all of R3 compare hosted against a clean replay of `main`. CI's `backend` job replays cleanly but does not publish these values.
- **Expected:** `Z migrations` = `253|20261217001000`. Record the baseline values in §8.
- **Stop:** the reset does not reach `20261217001000` (check `supabase_migrations.schema_migrations` first; storage health timeouts under load are a known false failure).
- **Precheck already done (§10):** both scripts run on the current isolated stack, which is three migrations behind (`250|20261214001000`). Those values are indicative only, not the baseline.

### R2 Security readback: `scripts/phase8-s1-security-readback.sql` (hosted SQL, one statement)

`npx supabase db query --linked -o csv -f <script> > .phase5-local/phase8-s1/hosted-readback.csv`, then `scan`.

| Step | Covers | Expected | Stop / handling |
|---|---|---|---|
| A1 role counts | A-1, AG-1 | `admin=2` (2026-11-28, 2026-12-10). DEC-2026-025's model is one administrator | Any count other than 2: record. **No account action** |
| A1 admin #n | A-1, AG-1 | Two rows: one `owner-address` with `recipient=false`, one `other-address` with `recipient=true` (O2 §9.6 then §9.8 moved the recipient) | Record. A `banned`, `deleted` or `anonymous` admin, or one with `other_roles` ≠ `none`: a finding for the AG-1 card (§4) |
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
| Z server version; migrations | context | `17`; `253|20261217001000` | A different migration count or latest is recorded as provenance evidence, not "fixed" |

### R2b Owner-only identification: `scripts/phase8-s1-admin-identify.owner-only.sql`

- **Who:** the owner, alone, in the Supabase dashboard SQL Editor. Not an agent.
- **What it shows:** each admin's ordinal (same order as R2's A1), email, sign-in providers, creation and last sign-in time, confirmation and verified MFA count.
- **Output:** stays on the owner's screen. The owner gives the AG-1 decision **by ordinal** (§4), with no address.
- **Stop:** the ordinal count differs from R2's A1 count, because an account was added or removed between the reads. The owner re-runs R2 first.

### R3 Schema fingerprint: `scripts/phase8-s1-schema-fingerprint.sql` (hosted SQL, one statement)

- **What it covers:** in `public` and `private`, each relation (kind, RLS, columns, constraints, indexes, policies, client grants, triggers, view definition), each function (kind, definer flag, definition md5, client execute), types, schema usage, the realtime publication and migration history. Also policies and grants on `storage.objects` and `storage.buckets`, and auth-table triggers that call app functions. About 1,200 rows of names and md5s.
- **Command:** `npx supabase db query --linked -o csv -f <script> > .phase5-local/phase8-s1/hosted-fingerprint.csv`, then `scan`.
- **Compare:** `diff <(sort baseline-fingerprint.csv) <(sort hosted-fingerprint.csv)`. The `ALL` row gives a one-line equality check. The `session` rows (search_path, server major) must match, or the comparison is invalid.
- **Expected:** `ALL` equal to the R1 baseline; the `migrations` row equal to `253|20261217001000|<baseline md5>`.
- **Recorded on a difference:** each differing object name and which component differs (e.g. `pol=`, `grants=`, `def=`). No hosted definition is printed or fetched to "see why". Explaining it is a follow-up read for Codex to scope.
- **Stop:** the `session` rows differ, which makes the comparison invalid. Record that and stop R3.
- **Not covered (stated limits):** Supabase-managed schema internals (`auth`, `storage` tables, `realtime`), extension versions, Edge function code, default privileges for future objects, and PostgREST's exposed-schema setting.

### R4 Edge function deployed state (Management API)

- **Command:** `npx supabase functions list --project-ref <ref> -o json | node scripts/phase8-s1-filter.mjs functions`.
- **May print:** slug, status, version, `verify_jwt` and update day.
- **Expected:** compare with the [2026-09-03 inventory](EDGE-FUNCTION-INVENTORY.json): 11 functions ACTIVE, all `verify_jwt=true` except `stripe-webhook`; `vendor-application-notify` v11. Also compare with `supabase/functions/`, which holds the same 11 slugs. A version above the inventory means a deployment after 2026-09-03; record it.
- **Stop:**
  - Never `functions download`, `deploy` or `delete`.
  - **Never invoke any function or request its URL.** `vendor-application-notify` mails the team inbox (P8-2).
  - Undeploying `vendor-application-notify` is S2's separate instruction (G3-09), not S1.

### R5 Secret and environment names only

| Source | Command (names only) | Expected names |
|---|---|---|
| Supabase Edge secrets | `npx supabase secrets list --project-ref <ref> -o json \| node scripts/phase8-s1-filter.mjs secret-names` (the filter drops the digest column) | Read by function code: `SITE_URL`, `MERCURIUS_MONEY_MODE`, `STRIPE_SECRET_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `JOB_LIFECYCLE_ENABLED`, `JOB_WORKER_SECRET`, `RESEND_API_KEY`, `BETA_ACCESS_CODE`, `BETA_TOKEN_SECRET`, `LOVABLE_API_KEY`, `TEAM_NOTIFICATION_EMAIL`, `TEAM_NOTIFICATION_FROM` (+ any platform-provided `SUPABASE_*`) |
| Vercel, per environment (production, preview, development) | from a scratch directory: `npx -y vercel@latest env ls <environment> \| node <repo>/scripts/phase8-s1-filter.mjs env-names` | The 29 names in `.env.example`, minus any not used in that environment. `RESEND_WEBHOOK_SECRET*` and `EMAIL_EVIDENCE_PROBES_ENABLED` are expected **absent or unarmed** (email receiver unarmed; register item 9) |
| GitHub Actions | `gh secret list --json name --jq '.[].name'`; `gh variable list --json name --jq '.[].name'` | None: no workflow references `secrets.` or `vars.` |

- **Record:** per source, the names; names expected but missing; names present but unused by code (candidates for S7's rotation inventory, not deletion).
- **Stop:**
  - Never `vercel env pull`, `vercel env add`/`rm`, `supabase secrets set`/`unset`, or any decrypt option.
  - Never use the Vercel MCP environment tools, which can return values.
  - Never print `gh variable list` without `--json name`, because variables carry values.

### R6 Storage settings beyond buckets (owner observation, optional)

The bucket settings are R2's B2. The project-wide upload size limit lives in Dashboard → Storage → Settings. The owner reads the number, if willing. No CLI command used here lists objects. **Never `supabase storage ls`/`cp`**: object paths contain user ids.

### R7 Backups and PITR against RPO 24 h (CFG-011)

- **Command:** `npx supabase backups list --project-ref <ref> -o json | node scripts/phase8-s1-filter.mjs backups`.
- **May print:** region, `pitr_enabled`, `walg_enabled`, backup counts by status, first and last backup day, and the physical-backup window.
- **Owner observation:** in Organization → Billing and Project → Add-ons, the plan name and whether the PITR add-on is on.

Supabase documentation (read 2026-12-12; pages show no last-updated date):
- the Free plan has no automatic backups and is told to export with `db dump`;
- Pro keeps 7 days of daily backups (Team 14, Enterprise up to 30);
- PITR is an add-on for Pro and above, with worst-case RPO 2 minutes, about $100/month for 7 days and not covered by the spend cap. When PITR is on, daily backups stop;
- "Database backups do not include objects you store via the Storage API".

| Observed | Reading against RPO 24 h | Next |
|---|---|---|
| Free plan, no backups | **Not met** | P8-D2 (owner): upgrade, scheduled export, or a scoped accepted risk |
| Pro, daily backups, no PITR | **Borderline.** The worst case is the 24 h interval plus backup duration and any failed day | Codex rules (§6 Q5); then P8-D2 if not met |
| PITR on | Met for the database | F-3 drill still required |
| Any plan | Storage objects not covered | F-2 / P8-D3, unchanged |

**Stop:** never `backups restore`, a PITR change, an add-on change or a plan change.

### R8 Platform access (proposed; excluded unless Codex and the owner include it)

DEC-2026-025's compensating controls name MFA on Supabase, Vercel, GoDaddy, Resend and Google Workspace. The inventory's A-1 covers only application admins. If included, the reads would give counts by role only:
- GitHub repository collaborators: `gh api repos/{owner}/{repo}/collaborators --jq '[.[].role_name] | group_by(.) | map({(.[0]): length}) | add'`;
- Vercel team members by role;
- Supabase organization members, as an owner dashboard observation.

Identities stay owner-only.

## 4. AG-1 decision card (P8-D1), for the owner after R2 and R2b

**Known now:**
- DEC-2026-025 makes Josh the sole administrator for R0, and its exception does not carry to R1.
- Its 2026-09-30 update recorded two remaining admin accounts, both Josh's. Two admin users were seen on 2026-11-28 and 2026-12-10.
- The alert recipient was the owner-address account (O2 §9.6). On 2026-12-10 it moved to "my usual account", the other admin (O2 §9.8). That move did not decide admin access.
- MTS lists the Supabase Auth MFA decision as open, so no admin-MFA rule exists to test against.

**R2 adds** each ordinal's sign-in method, verified MFA, confirmation, ban/deletion state, other roles, contractor link, and month of creation and last sign-in. **R2b** lets the owner tell which ordinal is which account, privately.

**Options (the owner chooses; nothing is changed by S1):**

| Option | Meaning | What follows |
|---|---|---|
| A. Keep both | Both ordinals are the owner's own accounts; record a named exception to DEC-2026-025 for the second admin account, with its purpose. DEC-2026-025 already says no duplicate account implies backup coverage | Records only. The admin-MFA question goes to S7 / the MTS MFA decision |
| B. Remove admin from #n | The owner names the ordinal. Precondition: #n is **not** the alert recipient. If it is, the recipient moves first, by separate instruction | A separate, dated write instruction through an audited path, Codex-reviewed, with readback. Not S1 |
| C. Not recognized | An admin the owner does not recognize | Treat as a security incident: stop, record, and the owner decides containment by separate instruction. No agent action by inference |

**Wording the owner can use**, by ordinal and with no address (fill in after R2b):
> AG-1: I reviewed the S1 admin readback privately. Admin #\_ and #\_ are both my accounts. [A] Keep both as an approved exception to DEC-2026-025; #\_ is for \_\_\_. / [B] Remove the admin role from #\_ under a separate instruction; #\_ stays admin and alert recipient. / [C] I do not recognize #\_.

## 5. Inventory corrections proposed for Codex (not applied)

| # | Inventory row | Correction |
|---|---|---|
| C-1 | B-2 | The bucket list omits **`vendor-documents`** (private, 10 MB, PDF and images) and **`vendor-media`** (private, 10 MB, images). There are six buckets, not four. The two public buckets, `vendor-gallery` and `vendor-logos`, have **no size or MIME limit** in any migration. That is a finding for S4 |
| C-2 | A-4 | "Hosted state unknown" should read "last read 2026-09-03 ([inventory JSON](EDGE-FUNCTION-INVENTORY.json): v11, ACTIVE, `verify_jwt=true`); current state unknown" |
| C-3 | A-6 | Edge function code reads five names absent from `.env.example`: `BETA_ACCESS_CODE`, `BETA_TOKEN_SECRET`, `LOVABLE_API_KEY` (legacy, `loyalty-recommend` and `vendor-application-notify`), `TEAM_NOTIFICATION_EMAIL`, `TEAM_NOTIFICATION_FROM`. The names inventory needs Supabase Edge secrets and GitHub as sources, not only Vercel |
| C-4 | A-5 | Cite G2-06 and TV-5. G2-06 also asks for hosted grants, policies and the realtime publication, which R2/R3 now cover |
| C-5 | A-1 | A-1 covers application admins only. Platform access (Supabase org, Vercel team, GitHub, Stripe, Resend, registrar, Google Workspace) is not in the inventory. Propose A-1b (R8 or a later slice) |
| C-6 | F-1, F-2 | Add the Supabase documentation facts in R7. The storage exclusion is now sourced, which strengthens F-2's separate drill |
| C-7 | D-5 | State the drift check's limits (R3, "Not covered"). D-5 becomes "Partial: S1 fingerprint script" once R3 runs |
| C-8 | A-2 | "Fixed `search_path`": R2 checks SECURITY DEFINER functions only. Whether MTS §11 requires it of every function is for Codex (Q7) |

## 6. Decisions Codex must settle before the owner authorizes

| # | Question | Proposal |
|---|---|---|
| Q1 | May S1 be authorized before S0's disposition of the inventory? | Codex rules. S1 is read-only and its results feed S0's corrections, but the inventory's order is S0 → S1 |
| Q2 | Are month-precision creation and last-sign-in dates, sign-in providers and the owner-address flag acceptable in the repository for admin ordinals? | Yes: none identifies the second account. Alternative: drop the months |
| Q3 | Owner-only identification channel | Owner runs R2b in the dashboard (proposed). Rejected alternative: an agent runs it into a git-ignored file, which puts identities in agent hands |
| Q4 | The local baseline resets the `phase5-isolated` stack | Accept, named in the authorization. Alternative: no baseline, with A2/R3 compared only against earlier records (weaker) |
| Q5 | Do daily backups (Pro, no PITR) satisfy "RPO 24 hours"? | Codex rules. If not, P8-D2 goes to the owner |
| Q6 | Include R8 platform access in S1? | Defer to a later slice unless Codex wants it now |
| Q7 | `search_path` scope (C-8); acceptable drift classes (for example Supabase-managed grants) | Rule after R3's diff is seen, not in advance |
| Q8 | Per-bucket object counts are business volume, not identity. Permitted in the repository? | Yes, counts only |
| Q9 | Is the `-o json` shape of `functions list`, `secrets list` and `backups list` in CLI 2.111 as the filter expects? | Not verifiable without a hosted call. The filter refuses other shapes (exit 2) and prints nothing; that read then stops for review |

## 7. Exact authorization wording for the owner (after Codex review)

Replace `<PR>`, `<commit>` and `<date>`. Each numbered read is separate and can be struck out.

> I authorize Phase 8 slice S1, the read-only security and recovery readback prepared in PR #<PR> at commit <commit>, on <date> ET only, against the production Supabase project and the production Vercel project:
> 1. Reset the local phase5-isolated Supabase stack to <commit> and run both S1 SQL scripts on it as the baseline.
> 2. Run scripts/phase8-s1-security-readback.sql once on production with `supabase db query --linked`.
> 3. Run scripts/phase8-s1-schema-fingerprint.sql once on production the same way and compare it with the baseline.
> 4. Read the deployed Edge function list (slug, status, version, JWT setting, update day).
> 5. List secret and environment-variable names only, never values or digests: Supabase Edge secrets, Vercel production/preview/development, GitHub Actions secrets and variables.
> 6. Read the Supabase backup list and PITR status.
>
> I will run the owner-only admin identification myself in the Supabase dashboard and give my AG-1 decision separately, by ordinal. I will also report the plan and PITR add-on from the dashboard.
> Not authorized: any write; any migration, push or dry run; any account, role or permission change; any function deploy, undeploy, download or invocation; any secret or environment change or pull; listing or downloading storage objects; any backup restore or PITR, add-on or plan change; CI reruns; merge; deployment; activation. Booking, payment, scheduler and email stay closed. Sentry stays dormant. O3b stays postponed.

## 8. Results

Not run. Filled in after authorization: R1 baseline values and `ALL` md5; R2 rows (no identity); R3 `ALL` comparison and differing object names; R4–R7 filtered outputs; the owner's R2b-based AG-1 decision, verbatim; deviations.

## 9. Script blobs (checked at R0)

`git hash-object` must match before any hosted run. If Codex review changes a script, this table is updated in the same commit.

| Script | Blob |
|---|---|
| `scripts/phase8-s1-admin-identify.owner-only.sql` | `e11a2da9465709df14b57e6029a67a39c6d78a32` |
| `scripts/phase8-s1-filter.mjs` | `8b69641832c7fc8a8530bcf0892a7f3bc434958c` |
| `scripts/phase8-s1-schema-fingerprint.sql` | `67dae2f415a99445e047dfc71440ab3fd5da996c` |
| `scripts/phase8-s1-security-readback.sql` | `038f7b222e53b2f25935163264e4af403e1c7315` |

## 10. Verification done in this preparation (local only)

- **Security readback:** run on the local `phase5-isolated` stack (250 migrations, `20261214001000`) inside `begin read only … rollback`. All rows returned; no error.
- **Admin rows:** exercised with two synthetic `example.test` admins and a synthetic recipient, inserted in a transaction that was rolled back. The output shows ordinals only. A count afterwards confirmed no synthetic row remains. The SQL SHA-256 of a mixed-case address equals Node's.
- **Schema fingerprint:** run twice through psql, byte-identical (1,196 objects plus `ALL`). Run once through `supabase db query --db-url`: the same `ALL` md5 (`439056ba…`), and the session `search_path` was `"$user", public, extensions` in both.
- **Owner-only query:** run with the same synthetic admins, rolled back. Its ordinals match the readback's order.
- **Filter:** each mode exercised with synthetic input, including refused shapes (exit 2) and an email in scanned text (exit 3, line number only). `scan` on the local fingerprint output: clean.
- **Not run:** any hosted read, Management API call, Vercel or GitHub listing, dashboard step, local reset, or CI.
