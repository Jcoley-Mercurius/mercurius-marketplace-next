# Phase 8 slice S1: read-only security and recovery readback, prepared (TRACE-170)

**Status:** PR #291 merged as `main` `7842e26`. **R4 and R7 run on 2026-12-12 ET under the owner's authorization of those two reads only (§8).** **R1, the local synthetic baseline, run on 2026-12-12 ET under its own separate authorization (§8): an exact replay of `2fdf8a8`'s 253 migrations.** **R2 and R3 run on 2026-12-12 ET under the owner's authorization of those two reads only (§8): R2 equal to the baseline; R3 valid, with 13 differing objects recorded as open findings R3-1 and R3-2.** **Follow-up of 2026-12-13 ET (offline and local only, §8):** R3-1 explained by CRLF in the 11 function bodies (Codex disposition), with a reproducible local check; R3-2 stays open, with an offline-derived candidate grant list; follow-up read R3-F prepared, revised to 14 rows without the Storage migration probe, and dry-run locally. **R3-F run on 2026-12-13 ET under the owner's authorization of that read only (§8): both ACL hashes equal to R3 hosted, so the offline candidate is confirmed by direct read and the grants are unchanged since R3; R3-2 stays open for Codex review.** **R5 run in part on 2026-12-13 ET under the owner's authorization of that read only (§8): GitHub Actions repository secrets 0 and variables 0; the Supabase Edge secret listing refused by the filter (exit 2, "malformed secret 1 name"), no names recorded; the three Vercel listings not run, because no owner-prepared scratch link was supplied.** **PR #299 (secret-name category diagnostics, proposed) merged as `main` `431ae72`. Q10 withhold-and-count prepared offline on 2026-12-13 ET at the owner's instruction (PR #301), then revised the same day to print only the exact reviewed R5 names (§3 R5, §10): Codex review pending, not in force. Fresh wording for the Supabase retry and the Vercel listings is in §7 blocks 4 and 5; neither is authorized. GitHub Actions R5 is complete (0 and 0).** **After PR #302 merged as `main` `2f2568c`, four source-verified names that function code reads through helpers were added to the reviewed list at the owner's instruction, making 18 (§3 R5, §10). PR #303 merged as `main` `356b488`; Codex cleared the 18-name filter at `9509a95`, as the owner relayed on 2026-12-14 ET.** **R5 Supabase Edge secret-name retry run on 2026-12-14 ET under the owner's authorization of one listing (§8). Deviation: two agent sessions each ran it once, one second apart, so two listings ran where one was authorized; the outputs were identical:** `status=partial`, 12 of 17 entries printed and 5 withheld (4 unreviewed, 1 whitespace); 6 of the 15 expected names missing as exact names; the three invitation settings present.** **R5 Vercel, authorized for 2026-12-14 ET under §7 block 5: not run. The owner's scratch link had not been prepared, so no Vercel command ran (§8).** **A repository-only handoff for Codex on the remaining S0/S1 findings and a proposed S2 scope: [PHASE-8-S0-S1-CODEX-HANDOFF.md](PHASE-8-S0-S1-CODEX-HANDOFF.md).** No other hosted read has been run. This authorizes nothing. S0 (Codex review of the [Phase 8 inventory](PHASE-8-SECURITY-RECOVERY-INVENTORY.md)), the inventory's slice sequence and every owner choice in it are **not** treated as approved.
**Authority:**
- The owner's instruction of 2026-12-12 ET, in part: "Prepare S1 for Codex review … Prepare narrowly scoped SELECT-only scripts and read-only inspection steps, with expected results, permitted output and stop conditions. Account identities needed for the owner's access decision must stay out of repository files and public PR output. Do not execute hosted reads yet."
- The owner's relay of Codex's review of `b22f128`, 2026-12-12 ET: five change requests, applied in PR #290 at `688aefb`.
- The owner's relay of Codex's review of `688aefb`, 2026-12-12 ET: "Prepare one focused follow-up patch with regression evidence": fail-closed output filtering with the complete Vercel listing shape and a pinned CLI version; schema USAGE/CREATE grant options and type ownership in the fingerprint; separate script, migration-baseline and serving-deployment references; zero-admin agreement between R2 and R2b; explicit backup time formats and units. Also: "S1 may proceed before the full Phase 8 sequence is approved, after technical clearance and Josh's explicit authorization for the selected reads", "Keep R8 out", and "This prompt authorizes repository preparation and synthetic tests only. No hosted reads or writes, local DB reset, merge, deployment, paid setup, or activation."
- The owner's relay of Codex's review of `f5bbd5a`, 2026-12-12 ET: "Revise PR #291 in place under TRACE-170." It asks for the R5 target binding ("Before starting Vercel env ls, verify that the local link identifies the owner-authorized team and project. Require the returned team/project to match for both populated and empty output. A syntactically valid listing for another project must be refused without exposing values or value fragments"), GitHub Actions commands bound to `Jcoley-Mercurius/mercurius-marketplace-next`, and the Q4, Q7, Q8 and N1 dispositions (§6). "Keep R8 out." "No production reads or writes, local DB reset, merge, deployment, paid setup, or activation is authorized."
- The owner's instruction of 2026-12-13 ET, relaying Codex's dispositions of R3-1 and R3-2, in part: "Record Codex's R3-1 disposition in the existing S1 evidence: explained by CRLF in the 11 function bodies. Preserve the original mismatch and add a reproducible offline check, including the pricing_server_now control. Drop the function checks from R3-F." "Keep R3-2 open. Record the candidate grant lists and matching hashes as offline-derived evidence. Prepare and test locally a single SELECT-only R3-F that checks direct grants and grant options on storage.buckets and storage.objects for PUBLIC, anon, authenticated and service_role. Include the canonical ACL hash for each table so it can be compared to the original R3 snapshot. If the hash has changed, record the new observation separately. Keep any Storage migration metadata only if you can explain what the local-versus-hosted comparison would establish." "This authorizes repository work and a read-only local dry run only. No hosted reads, changes, resets, or activation."
- The owner's instruction of 2026-12-13 ET revising PR #295 in place, in part: "Remove the storage.migrations probe from R3-F. … validate the expected row keys as well as the count. Treat any difference from the original hosted hash, including a return to the baseline hash, as a separate observation. R3-2 stays open." "No hosted read or merge is authorized."
- The owner's instruction of 2026-12-13 ET, after PR #299 merged, in part: "Prepare the Q10 change offline: emit conforming Supabase secret names only, withhold and count contract-valid names outside the output pattern, and label any such listing partial. Keep whole-list refusal for invalid response structure or possible secret or identity matches. Add synthetic tests and return the exact commit for Codex review." "Prepare fresh, separate authorization wording for the Supabase retry and the remaining Vercel names-only reads. Keep GitHub Actions R5 marked complete, preserve my unrelated checkout edits, and leave the Storage grants finding open. This prompt authorizes offline preparation only."
- The owner's instruction of 2026-12-13 ET, after PR #301 opened, in part: "Revise Q10 to emit only exact, reviewed R5 names and count all other entries as withheld. Keep exit 0 with an explicit partial status, and retain whole-list refusals for malformed responses, duplicate or overlength names, and identity or key pattern hits. Add an uppercase-credential regression fixture. Verify against current main, preserve my checkout edits, and open a PR for Codex review. No hosted read is authorized by this instruction."

Phase 7 stays closed with named exceptions ([DEC-2026-086](DECISION-LOG.md)). Its carried pre-booking obligations stay in the [register](PHASE-7-FOLLOW-UP-REGISTER.md), unchanged. Booking, payment, scheduler and email stay closed. Sentry stays dormant and O3b's spending stays postponed. As relayed: M1-B source review is complete with no blocker; Josh's and the bookkeeper's separate finance sign-offs remain outstanding.
**Base:** `main` `2fdf8a8` (#290). **Prepared by:** Claude, 2026-12-12 ET; follow-up and its revision the same day. R4 and R7 were recorded on a branch from `main` `7842e26`.

## 1. State verified before work (no hosted read)

| Item | Observation |
|---|---|
| `main` | `2fdf8a8` = #290 merge (PR head `688aefb`), merged 2026-12-12 17:02:35 UTC. No migration since `b7da289`: 253 files, latest `20261217001000` |
| CI | PR run 48994053432 on `688aefb`: success, attempt 1, six jobs. `main` run 49001258832 on `2fdf8a8`: success at 17:29:27 UTC, attempt 1, six jobs. PR #291 run 49006326923 on `f5bbd5a`: success, attempt 1, six jobs. The push run 49006322937 on `f5bbd5a` was cancelled by concurrency and later shows success at attempt 2; that rerun was not Claude's |
| Open PRs | Before the revision: #291 only, head `f5bbd5a`, mergeable; `main` still `2fdf8a8` |
| Working tree | Separate worktree from `origin/main`; the main checkout's two uncommitted edits (PostHog AN-R1 note, one TRACEABILITY line) are untouched |

## 2. Data-handling rules for every S1 read

- **Repository and PR may contain:** counts; object and role names (tables, functions, policies, buckets, Edge function slugs, owners); flags; md5s; environment-variable **names**; backup times in UTC.
- **Owner-only (never in the repository, PR, chat or logs):** any per-account admin detail: ordinal-to-account mapping, address, providers, creation and sign-in times, MFA, alert-recipient flag, roles. These come only from R2b, on the owner's screen.
- **Never anywhere:** an email, account id, name, IP, object path, row content, secret value or secret **digest**, an environment value or value fragment, trigger arguments or conditions, function bodies, cron command text, or a whole role/database/function setting array.
- **Admin snapshot label (N1, ruled):** a 12-hex md5 prefix over the admin account ids, printed with the admin count by R2 and R2b. Josh compares the two labels privately on his own screen. The agent never displays, repeats or records the label: it reads R2's output with the label row excluded and the count extracted (R2). The record holds only the admin count and whether the labels matched.
- **Raw outputs:** SQL outputs go to `.phase5-local/phase8-s1/` (git-ignored) and pass `node scripts/phase8-s1-filter.mjs scan` before any of it is shown or summarized. Management API and Vercel listings are run **by** the filter, which builds each command with a pinned CLI version and holds the raw output in memory only. Never run those listing commands outside the filter, and never through `tee` or a pipe.
- **Three references, never conflated:**
  - **`<script-commit>`**: the reviewed commit whose S1 scripts and filter are run, with blobs equal to §9. Proposed: this follow-up's reviewed head. After it merges, `main` contains the same blobs, but the check is still against this commit and §9.
  - **`<baseline-commit>`**: the pinned `main` commit whose **migrations** the local baseline replays (R1), and against which hosted schema is compared. Proposed: `2fdf8a8`. A later `main` commit without migration changes does not move it.
  - **Serving deployment:** which deployment and commit Vercel production is serving. S1 does not observe it. If the owner later authorizes that observation, it is recorded as its own item and does not replace either commit.

## 3. The reads

Each read names its tool, what it may print, what is expected, and when to stop. Unless a stop condition says otherwise, an unexpected value is **recorded and not acted on**; the remaining reads continue (all are read-only). No read is retried with edited SQL or flags without Codex review.

**Common stop conditions (every read):**
- the scan finds an email, uuid, JWT or key pattern (filter exit 3): discard that output unseen and stop the read;
- the filter refuses the output (exit 2), or reports that the version check or command failed (exit 4): record the filter's one-line reason and any metadata line it prints, then stop that read. At `b8fb5d1` a metadata line (exit status, byte and line counts, error class) is printed for exit 4 only; under the proposed Q10 change (R5), a secret-name contract refusal (exit 2) also prints one `name_contract` line of counts, and a secret-name pattern hit (exit 3) one `name_scan` line of counts and pattern kinds. The filter never prints the command's stderr or stdout text;
- under the proposed Q10 change only: a secret-name listing whose first line is `listing: status=partial` (exit 0) is **not** a stop. Record its status and `withheld:` lines and the printed names (R5);
- any prompt asks to confirm a change, or a command would write, deploy, invoke, pull or restore anything: stop the read;
- the linked project is not the production project the authorization names: stop everything;
- an authentication or permission error: stop the read and report it. Do not re-authenticate to a different account.

### R0 Preconditions (local)

1. **Script commit.** In the S1 worktree: `git rev-parse HEAD` equals `<script-commit>`; `git status --porcelain scripts/` is empty; `git hash-object` of each file in §9 equals its blob.
2. **Migration baseline.** `git fetch origin`, then `git diff --name-only <baseline-commit> origin/main -- supabase/migrations` is empty. If a migration was added after `<baseline-commit>`, stop: a new baseline commit needs new wording. Other `main` movement is recorded, not a stop. Also record `git diff --stat <baseline-commit> <script-commit> -- supabase/migrations` (expected empty: no S1 change touches a migration).
3. **Linked project.** Hosted SQL and the Supabase listings run from the main checkout, which holds the link, with the S1 worktree's script paths. Its `supabase/.temp/project-ref` names the production project the authorization names; that ref is passed to the filter as `--project-ref` and is not recorded.
4. **CLI versions.** The filter checks them itself before each listing: Supabase CLI `2.116.0` (the repository's pinned dev dependency) and Vercel CLI `69.1.0`, each run as `npx -y <package>@<version>`. Another reported version refuses the read.
5. **Vercel target.** The owner-authorized target is team `mercurius-projects`, project `mercurius-marketplace-next` (the names recorded by the Phase 7 O3 and M1-B reads). The owner prepares the scratch link and supplies its team id and project id (R5). The filter checks the link before any Vercel command runs. The ids are not recorded.
6. **GitHub target.** The Actions listings name `--repo Jcoley-Mercurius/mercurius-marketplace-next` explicitly; `GH_HOST` is unset or `github.com`.
7. **Host load** (R1 only, if separately authorized): `uptime` allows a local reset (host notes: reset 5–15 min).

### R1 Local baseline at `<baseline-commit>` (local only; separate owner authorization, Q4)

- **Authorization (Q4, ruled):** the `phase5-isolated` reset needs its own owner authorization (§7, first block), separate from the hosted reads. The exact replay is required before any R2 or R3 baseline comparison.
- **Without an exact replay:** R2's baseline rows (A2 drift rows, A5 md5 and grants, B2 storage policies) and R3's comparison are recorded as **not compared**. The indicative values in §10, from an older stack, are never used as the baseline.

- **Replay:** `git worktree add --detach ../mm-s1-baseline <baseline-commit>`; in it, `node scripts/prepare-phase5-local.mjs && sh scripts/phase5-db.sh reset` (resets the `phase5-isolated` stack, ports 55520–55527, synthetic data only).
- **Scripts from `<script-commit>`:** from the S1 worktree, `npx supabase db query --db-url "postgresql://postgres:postgres@127.0.0.1:55522/postgres?sslmode=disable" -o csv -f scripts/<script> > .phase5-local/phase8-s1/baseline-<name>.csv`, for both SQL scripts. Same client as the hosted run.
- **Why:** R2's "local baseline" rows and all of R3 compare hosted against a clean replay of `main`'s migrations. CI's `backend` job replays cleanly but does not publish these values.
- **Expected (exact replay):** `Z migrations` equals `<baseline-commit>`'s migrations exactly (at `2fdf8a8`: `253|20261217001000`), with no migration applied from any other commit. Record the baseline values in §8, then `git worktree remove ../mm-s1-baseline`.
- **Stop:** the reset does not reach exactly `<baseline-commit>`'s latest migration (check `supabase_migrations.schema_migrations` first; storage health timeouts under load are a known false failure). The comparisons then stay not compared.
- **Precheck already done (§10):** both scripts run on the current isolated stack, which is three migrations behind (`250|20261214001000`). Those values are indicative only, not the baseline.

### R2 Security readback: `scripts/phase8-s1-security-readback.sql` (hosted SQL, one statement)

From the main checkout: `npx supabase db query --linked -o csv -f <S1 worktree>/scripts/phase8-s1-security-readback.sql > .phase5-local/phase8-s1/hosted-readback.csv`, then `scan`.

**Reading the output without the label (N1).** The agent reads only:
- `grep -v -F 'admin snapshot label' .phase5-local/phase8-s1/hosted-readback.csv` (every row except the label row);
- `grep -F 'admin snapshot label' .phase5-local/phase8-s1/hosted-readback.csv | grep -o -E 'admins=[0-9]+'` (the count alone).

Josh opens the label row himself, in his own terminal and not through the agent, beside R2b, and tells the agent "matched" or "differed".

| Step | Covers | Expected | Stop / handling |
|---|---|---|---|
| A1 role counts | A-1, AG-1 | `admin=2` (2026-11-28, 2026-12-10). DEC-2026-025's model is one administrator | Any count other than 2: record. **No account action** |
| A1 posture counts | A-1, AG-1 | Counts across admins only: `owner_address=1`; `banned`, `deleted`, `anonymous` = 0; the rest recorded | A non-zero `banned`, `deleted` or `anonymous`: record; the owner reviews it in R2b |
| A1 snapshot label and admin count | AG-1 | `<label>|admins=<n>`, equal to R2b's `snapshot_label` and `admin_count`. With no admin account: `none|admins=0` in both | Josh compares the labels privately on screen. Recorded: the count and "matched" or "differed" only (N1). Different: see R2b |
| A1 orphan admins; recipient rows | A-1 | `0`; `1|1` | Record |
| A2 public tables without RLS | A-2 | `none` | Any name is a finding (no fix in S1) |
| A2 anon table access; definer functions without `search_path`; anon-executable public functions; views without `security_invoker`; realtime tables | A-2, G2-06 | Equal to the R1 baseline. Indicative (older local stack): 11 public catalog/coverage tables anon can read; `none`; `9|e8af37f3…`; `none`; 4 tables | A difference is a drift finding. A SECURITY DEFINER function without a fixed `search_path` is a finding against the ruled requirement (Q7). Unexplained drift stays open |
| A2 private schema usage; private relations open to clients | A-2 | `false|false`; `none` | A `true` or a name is a finding |
| A4 database webhooks; functions calling `/functions/v1/` or `net.http_`; cron jobs (booleans, no command) | A-4, PD-1 | `none`; baseline (`none`); `cron not installed` or `none` | An active cron job, or a webhook to `vendor-application-notify`: record as a finding. **Since 2026-12-15 ET** (probes retired after G3-09), the webhook and cron booleans test for `/functions/v1/` (any Edge function) instead of that slug; any webhook calling an Edge function, or an active cron job, is a finding. **Do not disable it** |
| A5 `record_match_offer` exists, definer, md5 | A-5, P8-3, G2-06 | Equal to the R1 baseline (indicative `true|true|cb5f13ee…`) | Different md5: record |
| A5 triggers executing it; `trg_record_match_offer` anywhere | A-5 | `none`; `0` | **Any attached trigger is a P8-3 finding.** Record and report the same day. No detach in S1 |
| A5 execute grants | A-5 | Equal to baseline (indicative `false|false|false`) | Record |
| B2 each bucket | B-2 | The six buckets in migrations with the settings shown in the script; aggregate object count per approved bucket | A bucket `NOT IN MIGRATIONS`, or settings ≠ expected: record. Per approved bucket, the aggregate count may be recorded, never an object identifier, path or content (Q8) |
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
- **Recorded on a difference:** each differing object name and which component differs (e.g. `owner=`, `grants=`, `trg=`, `acl=`). No hosted definition is printed or fetched to "see why". Explaining it is a follow-up read for Codex to scope. **Unexplained drift stays open (Q7):** no difference is classed as acceptable in S1. Locally `public` is owned by `pg_database_owner`; a hosted project created earlier may show another owner, which is recorded as a schema `owner=` difference.
- **Stop:** the `session` rows differ, which makes the comparison invalid. Record that and stop R3.
- **Not covered (stated limits):** Supabase-managed schema internals (`auth`, `storage` tables, `realtime`), extension versions, Edge function code, default privileges for future objects, PostgREST's exposed-schema setting, type USAGE grants, range types, and schema grants to roles other than the four client roles.

### R3-F Storage grants follow-up for R3-2: `scripts/phase8-s1-r3f-storage-grants.sql` (hosted SQL, one statement; prepared 2026-12-13 ET, revised the same day; not authorized)

- **Purpose:** to observe directly the grants R3 reduced to `grants=041cf8e8…` on `storage.buckets` and `storage.objects`. The offline candidate is in §8.
  - R3-F reads **no function**: R3-1 needs no hosted read (§8).
  - It reads **no Storage migration metadata**: the `storage.migrations` probe of the first draft was removed on revision (owner's instruction, §8).
- **What it reads, from `pg_class` only, for each of the two tables:**
  - the direct ACL entries (`relacl`, or the owner's default when it is NULL) to `PUBLIC`, `anon`, `authenticated` and `service_role`, each privilege marked `*` when it carries WITH GRANT OPTION;
  - which of those grantees hold any grant option;
  - whether `relacl` is explicit or the owner default;
  - the **canonical ACL hash**, built exactly as R3's `grants=` component and compared in SQL with R3's two recorded values.
- **What it does not read:** no row of either table, no other table, no role setting, no function. Grants inherited through role membership are not read either: only direct ACL entries.
- **Command:** from the main checkout, `npx supabase db query --linked -o csv -f <S1 worktree>/scripts/phase8-s1-r3f-storage-grants.sql > .phase5-local/phase8-s1/hosted-r3f.csv`, then `scan`. Supabase CLI 2.116.0.
- **Output:** a header `kind,object,value` and **14 data rows**, in this key order (`kind,object`, collate "C"):

  ```text
  acl_hash,storage.buckets
  acl_hash,storage.objects
  acl_source,storage.buckets
  acl_source,storage.objects
  grant_option,storage.buckets
  grant_option,storage.objects
  grants,storage.buckets PUBLIC
  grants,storage.buckets anon
  grants,storage.buckets authenticated
  grants,storage.buckets service_role
  grants,storage.objects PUBLIC
  grants,storage.objects anon
  grants,storage.objects authenticated
  grants,storage.objects service_role
  ```

- **Shape check, before any value is read** (after `scan`). Both commands must succeed. The second checks the count and the keys together: a missing, extra, renamed or reordered row fails it.

  ```sh
  F=.phase5-local/phase8-s1/hosted-r3f.csv
  [ "$(head -n 1 "$F")" = "kind,object,value" ]
  tail -n +2 "$F" | cut -d, -f1,2 | diff - <(printf '%s\n' acl_hash,storage.buckets acl_hash,storage.objects acl_source,storage.buckets acl_source,storage.objects grant_option,storage.buckets grant_option,storage.objects 'grants,storage.buckets PUBLIC' 'grants,storage.buckets anon' 'grants,storage.buckets authenticated' 'grants,storage.buckets service_role' 'grants,storage.objects PUBLIC' 'grants,storage.objects anon' 'grants,storage.objects authenticated' 'grants,storage.objects service_role')
  ```

- **Allowed output (repository and PR):** the header and every data row verbatim. It holds role names, privilege names, `none`, fixed labels and md5s. Nothing else is read.
- **Expected, if the offline candidate is right:**

  | Row | Expected |
  |---|---|
  | `grants` `anon`, `authenticated` (each table) | `DELETE,INSERT,SELECT,UPDATE` |
  | `grants` `service_role` (each table) | `DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE` |
  | `grants` `PUBLIC`; `grant_option` | `none`; `none` |
  | `acl_source` | `explicit relacl` |
  | `acl_hash` (each table) | `041cf8e8f22f867a6977a74526c67d7f|equal to R3 hosted` |

- **Hash labels.** Only `041cf8e8…` reads `equal to R3 hosted`. **Every other hash reads `CHANGED from R3 hosted`**, with one of two endings:
  - `equal to R3 baseline`: the hash has returned to the local replay's `5f2f532e…`;
  - `equal to neither R3 value`.
- **Recording:**
  - R3-F's rows go in a new dated table in §8. R3's rows and the candidate are not edited.
  - `equal to R3 hosted` (both tables): the candidate is confirmed by direct read, and the grants are unchanged since R3. That establishes **what** differs, not why. R3-2 stays open for Codex.
  - Any `CHANGED`, **including a return to the baseline hash**: recorded **as a separate new observation** of the grants at R3-F's time. The R3 snapshot and the candidate stand as recorded; the candidate is neither confirmed nor refuted, and R3-2 is not closed by it. A return to the baseline is not treated as "resolved": it would mean hosted grants changed after R3.
- **Stop conditions:**
  - the common stop conditions (§3);
  - an R0 check fails:
    - the blob differs from §9;
    - a migration has been added to `main` after `2fdf8a8` (a repository migration could then change these grants);
    - the linked project is not the authorized production project;
    - the CLI is not 2.116.0;
  - the statement returns an error: record its SQLSTATE and class only. No retry and no edited SQL;
  - the shape check fails (header, row count or keys): record the line count and which check failed, and stop without reading or interpreting the values;
  - any `CHANGED`, a `PUBLIC` grant, any grant option, or `owner default`: record it. No further read.
  - **Whatever the result:** no GRANT, REVOKE or other write in S1.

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
| Supabase Edge secrets | from the main checkout: `node <S1 worktree>/scripts/phase8-s1-filter.mjs secret-names --project-ref <ref>` (runs `supabase@2.116.0 secrets list … -o json`; the digest column is never printed) | Read by function code: 18 names, the filter's reviewed list (Q10). **Expected (15):** `SITE_URL`, `MERCURIUS_MONEY_MODE`, `STRIPE_SECRET_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `JOB_LIFECYCLE_ENABLED`, `JOB_WORKER_SECRET`, `RESEND_API_KEY`, `BETA_ACCESS_CODE`, `BETA_TOKEN_SECRET`, `LOVABLE_API_KEY`, `TEAM_NOTIFICATION_EMAIL`, `TEAM_NOTIFICATION_FROM` (the first 14), and `STRIPE_WEBHOOK_SECRET` (the `stripe-webhook` requirement). **Conditional (3), presence or absence recorded:** `MERCURIUS_INVITATION_MODE`, `MERCURIUS_INVITATION_PROJECT_REF`, `MERCURIUS_INVITATION_SITE_ORIGIN` (`vendor-invite` delivery settings). See "Four code-read names added" below. Any other platform-provided `SUPABASE_*` name is withheld and counted under Q10 |
| Vercel `mercurius-projects/mercurius-marketplace-next`, per environment (production, preview, development) | from the scratch directory below: `node <S1 worktree>/scripts/phase8-s1-filter.mjs env-names --environment <environment> --team-id <team id> --project-id <project id>` (after the link check, runs `vercel@69.1.0 env ls --environment <environment>`) | The 29 names in `.env.example`, minus any not used in that environment. `RESEND_WEBHOOK_SECRET*` and `EMAIL_EVIDENCE_PROBES_ENABLED`: presence or absence recorded |
| GitHub Actions, repository `Jcoley-Mercurius/mercurius-marketplace-next` | `gh secret list --repo Jcoley-Mercurius/mercurius-marketplace-next --app actions --json name --jq '.[].name'`; `gh variable list --repo Jcoley-Mercurius/mercurius-marketplace-next --json name --jq '.[].name'` | None: no workflow references `secrets.` or `vars.` |

- **Vercel target binding (before the listing):**
  - The owner makes an empty scratch directory outside any repository (for example `mktemp -d` under `/tmp`). The owner writes `.vercel/project.json` in it by hand: `{"projectId": "<project id>", "orgId": "<team id>", "projectName": "mercurius-marketplace-next"}`. The ids come from the Vercel dashboard of `mercurius-projects/mercurius-marketplace-next` (Team Settings → General, Project Settings → General). Do not use `vercel link` here: in a terminal it can offer to pull development values into `.env.local`.
  - The same two ids are passed to the filter as `--team-id` and `--project-id`. They are not recorded in the repository, PR or §8.
  - Before any Vercel command runs, the filter refuses:
    - a directory holding anything but `.vercel`, or a `.vercel` that is a link;
    - `.vercel` holding anything but `project.json` (and optionally `README.txt`), or a `project.json` that is a link or not a small regular file;
    - an ancestor directory holding `.vercel`, `vercel.json`, `vercel.toml`, `.now` or `.git`. Vercel CLI 69.1.0 can move to such a "project root", and a `vercel.json` can set a scope;
    - `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `NOW_ORG_ID` or `NOW_PROJECT_ID` set, because they replace the link;
    - a link whose `orgId`, `projectId` or `projectName` is not the authorized one, or with a field other than `projectId`, `orgId`, `projectName` and `settings`.

    Refusals name the check, never a value. The four variables are also removed from the command's environment.
  - **After the listing:** the status line's `<team>/<project>` must be exactly `mercurius-projects/mercurius-marketplace-next`, for both "found" and "No … found". It is checked before stdout is read. Another team, another project, a team id in place of the slug (the CLI's fallback when it knows no slug), or any variant refuses the listing. The refusal prints no name, value, value fragment or the other target. Record "link check passed" and the names only.
- **GitHub target binding:** every `gh` listing names `--repo Jcoley-Mercurius/mercurius-marketplace-next`. `gh secret list` also names `--app actions`. Environment-level and organization-level secrets and variables are not listed (stated limit).

- **Vercel listing shape (from Vercel CLI 69.1.0's bundled source):**
  - stderr holds exactly one status line, `> Environment Variables found for mercurius-projects/mercurius-marketplace-next [<elapsed>]` or `> No Environment Variables found for mercurius-projects/mercurius-marketplace-next [<elapsed>]`, optionally after the `Vercel CLI 69.1.0` banner. Any other stderr line refuses the listing. So does an empty-listing line followed by an error.
  - With "No … found", stdout must be empty.
  - With "found", stdout is one table: a header ` name  value  type  environments  created` (columns at least four spaces apart), then one or more rows. Every row is checked against the header's column positions: a name; a value column (never read); type `Secret`, `Config` or `System`; environments including the requested one; and `<n><unit> ago` or empty. A warning or any other line after the header refuses the listing.
  - The filter adds `NO_COLOR`, `NO_UPDATE_NOTIFIER`, `VERCEL_GUIDANCE_DISABLED` and `VERCEL_TELEMETRY_DISABLED` to the command's environment, so colour codes, update notices and "next steps" text do not appear.
  - The table's value column holds up to 19 characters of every non-Secret value. This is why the command is run only by the filter, which prints the name column alone.
- **Supabase secret shape:** a JSON array of objects with a `name` (upper-case, digits, underscores) and a string `value` field, which is checked for presence and never printed.
- **Proposed 2026-12-13 ET, after R5's Supabase refusal (Codex review pending; not in force).** The reviewed filter for any listing stays `b8fb5d1` (§9) until Codex clears this change. Offline contract of Supabase CLI 2.116.0, from its public source at tag `v2.116.0` (`apps/cli/src/legacy/commands/secrets/list/list.handler.ts`, its `SIDE_EFFECTS.md`, and `packages/api/src/generated/openapi.json`):
  - `secrets list -o json` prints the Management API's `GET /v1/projects/{ref}/secrets` array **sorted by name** (JavaScript code-unit order) before encoding, as indented JSON with fields in alphabetical order: `name`, optional `updated_at`, `value`. `value` is a digest.
  - The API types `SecretResponse.name` as a required **string with no pattern**. The only create-time rules (`CreateSecretBody`) are at most 256 characters and no `SUPABASE_` prefix. Names that are lower-case, mixed-case, hyphenated, dotted or digit-first, or that contain spaces, are valid under that contract. The filter's `^[A-Z][A-Z0-9_]*$` is narrower.
  - So at `b8fb5d1`, `malformed secret 1 name` means: the first entry **in sorted order** has a `name` field that exists but is not a string or does not match the filter's pattern. A missing field is refused as `missing …`.
  - Proposed parser change (fail-closed kept: the listing is still refused, and no name is printed when any name fails):
    1. Shape per entry, as before: object, string `value` present (never read), `name` present. A non-string `name` is refused as `malformed secret <n> name (not a string)`, with no metadata line.
    2. Every string name is scanned for the identity and key patterns first. A hit stops with exit 3 and one line, `name_scan: entries_hit=<n> entries=<n> kinds=<kind>:<n>,…`. The line holds no name, no match and no position.
    3. Every name is then checked against `^[A-Z][A-Z0-9_]*$`, and names over 256 characters also fail. Any failure refuses with exit 2 and one line, `name_check: failed=<n> entries=<n> pattern=^[A-Z][A-Z0-9_]{0,255}$ categories=<category>:<n>,…`, in a fixed category order. The categories are character classes only: `empty`, `too_long`, `leading_digit`, `leading_underscore`, `lowercase`, `whitespace`, `hyphen`, `dot`, `other_punctuation`, `control`, `non_ascii` (`unclassified` exists as a fallback; tests show no ASCII case reaches it). No name, value, digest or position in the sorted list is printed. At `b8fb5d1` the position was printed (`secret <n>`), and with sorted output a position hints at the name.
  - **Not proposed here (question for Codex, Q10 in §6):** accepting contract-valid names that fail the pattern, printing the conforming names and only counting the rest by category. That would let one listing complete, but it changes the fail-closed rule for this read. *(Superseded by the Q10 bullet below, at the owner's instruction.)*
- **Q10, prepared 2026-12-13 ET at the owner's instruction, revised the same day (Codex review pending; not in force).** It revises the proposal above, merged as `main` `431ae72`. The first draft (PR #301, `e15d8ad`) printed every name matching `^[A-Z][A-Z0-9_]{0,255}$`. At the owner's instruction, the revision prints **only the exact reviewed R5 names** and withholds and counts every other entry. The listing completes, with an explicit status. The checks run in this order:
  1. **Structure (unchanged).** The output is a JSON array of objects. Each object has a string `value` (presence only) and a string `name`. Anything else refuses the whole listing (exit 2, no metadata line).
  2. **Scan (unchanged).** Every name is scanned for the email, uuid, JWT and key patterns, including names that would be withheld. Any hit stops the whole listing (exit 3, one `name_scan` line of counts and pattern kinds).
  3. **Contract.**
     - Length: a name over 256 characters is one the API cannot create, so the whole listing is refused (exit 2, `name_contract: over_256=<n> entries=<n>`). Characters are counted in code points, as the contract's `maxLength` counts them.
     - Uniqueness: a repeated name refuses the whole listing (exit 2, `name_contract: repeated_entries=<n> entries=<n>`). At `b8fb5d1` and `431ae72`, a repeated name was printed twice (§10).
  4. **Print only reviewed names; withhold and count the rest.**
     - The filter holds `REVIEWED_SECRET_NAMES`: exactly the 18 names in the table above ("Read by function code"): the 14 first reviewed, and the four added after PR #302 (below). Only a name equal to one of them, compared exactly as a string, is printed, sorted. Changing the list changes what the filter may print, so it needs its own review. A test pins the 18, and checks that they are sorted, unique, upper-case and clear of the scan.
     - Every other entry is **withheld**: never printed, only counted. A name matching `^[A-Z][A-Z0-9_]*$` is counted as `unreviewed`. Any other name is counted under its character categories (`lowercase`, `hyphen`, `control`, `non_ascii` and so on). Near-variants of a reviewed name (a different case, a trailing space or newline, a zero-width or look-alike character, a prefix or suffix) are withheld.
     - The first line always states the status: `listing: status=complete|partial printed=<n> withheld=<n> entries=<n> reviewed_names=18`, with ` (empty listing)` added for zero entries. `partial` means at least one entry was withheld. Both exit 0.
     - A partial listing's second line is `withheld: categories=<category>:<n>,… (…)`. The printed names and the names-only note follow.
  - **What a partial listing still shows.** Presence or absence is exact for the 18 reviewed names: each one is either printed or absent. Expected-but-missing applies to the 15 expected names only; the three invitation settings are conditional (below). A partial listing cannot show what a withheld entry is, whether it is a variant of a reviewed name, or whether function code reads it.
  - **Residual closed.** A pattern-based filter (`b8fb5d1`, `431ae72` and the first Q10 draft) prints any upper-case name that matches no key pattern, for example an upper-case credential saved as a name. The revision withholds it as `unreviewed`. The regression fixture is in §10.
  - **Finding for Codex: the reviewed 14 are not every name function code reads.** On `main` `292c4f7`, three more files read names, through calls a literal `Deno.env.get("…")` search misses:
    - `supabase/functions/stripe-webhook/index.ts` reads `STRIPE_WEBHOOK_SECRET`, through `requireEdgeEnvironment` in `_shared/env.ts`;
    - `supabase/functions/vendor-invite/delivery.ts` reads `MERCURIUS_INVITATION_MODE`, `MERCURIUS_INVITATION_PROJECT_REF` and `MERCURIUS_INVITATION_SITE_ORIGIN`, through `invitationDeliverySite((name) => Deno.env.get(name))`;
    - `_shared/env.ts`'s type also allows `NEXT_PUBLIC_SITE_URL` and `VERCEL_URL`, but no caller passes them.

    The table above, and the R5 R0 row "reads exactly the 14 names in §3 R5" (§8), are therefore incomplete. As instructed, the filter prints only the reviewed 14, so these four names would be withheld and counted as `unreviewed`, and their presence would not be shown. Adding them to the reviewed list is a decision for Codex and the owner. It is not made here. *(Added after PR #302 merged, at the owner's instruction: next bullet.)*
- **Four code-read names added (2026-12-13 ET, after PR #302 merged as `main` `2f2568c`; offline; Codex review pending; not in force).** The owner: "Add these exact, source-verified names to the R5 Supabase output list: STRIPE_WEBHOOK_SECRET, MERCURIUS_INVITATION_MODE, MERCURIUS_INVITATION_PROJECT_REF, and MERCURIUS_INVITATION_SITE_ORIGIN." `REVIEWED_SECRET_NAMES` now holds 18 names. Exact matching, the withheld-entry counts, the status line and every refusal are unchanged; only the list and the status line's `reviewed_names` count change.
  - **Source check, on `main` `2f2568c`.** Every name that function code reads, through a literal call, a helper or the delivery reader, is exactly the reviewed 14 plus these four (§10 gives the command):
    - `supabase/functions/stripe-webhook/index.ts` reads `STRIPE_WEBHOOK_SECRET` through `requireEdgeEnvironment` (`_shared/env.ts`);
    - `supabase/functions/vendor-invite/index.ts` calls `invitationDeliverySite((name) => Deno.env.get(name))`, and `vendor-invite/delivery.ts` reads `MERCURIUS_INVITATION_MODE`, then, in mode `hosted` only, `MERCURIUS_INVITATION_PROJECT_REF` and `MERCURIUS_INVITATION_SITE_ORIGIN`.
  - **`STRIPE_WEBHOOK_SECRET` is a requirement.** `stripe-webhook` (ACTIVE in R4) needs it to verify each event's signature. It reads it after its own gates, `MERCURIUS_MONEY_MODE` equal to `test` and a test-mode Stripe key, and `requireEdgeEnvironment` throws when it is absent or blank, inside the signature check, so every event is answered as an invalid signature (400). It is recorded with the expected names, so its absence is an expected-but-missing finding. Names cannot show the money mode. Absence means the webhook could not verify events once money processing is in test mode; it does not show that the webhook is failing now.
  - **The three invitation settings are conditional.** Invitation dispatch is off by default: `vendor-invite` refuses a send with `INVITATION_DELIVERY_DISABLED` (503) unless `MERCURIUS_INVITATION_MODE` names `local-test` or `hosted` and every condition of that mode holds. `hosted` needs `MERCURIUS_INVITATION_PROJECT_REF` to match the `SUPABASE_URL` project, and `MERCURIUS_INVITATION_SITE_ORIGIN` to match `SITE_URL`'s origin. The absence of any of the three is consistent with dispatch being off, the fail-closed default, so none is recorded as expected-but-missing. Record each one's presence or absence on its own line. A present name shows neither the mode's value nor that dispatch is armed ("What names cannot show", below). A pinning name present without `MERCURIUS_INVITATION_MODE` is inert: record it as present, not as armed.
  - **Not added:** `NEXT_PUBLIC_SITE_URL` and `VERCEL_URL`. `_shared/env.ts`'s type allows them, but no function reads them. If present, they are withheld as `unreviewed`.
- **Record:** per source, the names; names expected but missing; names present but unused by code (candidates for S7's rotation inventory, not deletion). A valid empty listing is recorded as `0`. Under Q10, record the Supabase listing's status line verbatim, and for `status=partial` its `withheld:` line too. For that listing, expected-but-missing is taken over the 15 expected names; the three conditional invitation settings are recorded as present or absent, each on its own line, and are not counted as missing. Withheld names are not recorded, and no other read, flag or tool is used to identify them.
- **What names cannot show:** a name's presence does not show its value, whether the value is correct, or whether a feature it gates is armed. Every filtered listing ends with that note. S1 records presence and absence only; armed state comes from the gate's own evidence, outside S1.
- **Stop:**
  - Never `vercel env pull`, `vercel env add`/`rm`/`update`/`run`, `supabase secrets set`/`unset`, or any decrypt option.
  - Never `vercel env ls --json`: its help says it outputs "readable Environment Variable values", and its source includes `value` for every non-Secret variable. The filter's command builder cannot add it.
  - Never use the Vercel MCP environment tools, which can return values.
  - Never print `gh variable list` without `--json name`, because variables carry values. Never run a `gh` listing without `--repo Jcoley-Mercurius/mercurius-marketplace-next`.
  - A Vercel refusal for the target ("is not for mercurius-projects/mercurius-marketplace-next", or any link-check refusal) stops all Vercel reads. The common rule for a wrong linked project applies.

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
| C-8 | A-2 | S1 checks `search_path` on SECURITY DEFINER functions only | Fact applied. **Scope of the requirement ruled** (Q7): a fixed `search_path` applies to SECURITY DEFINER functions. No inventory row changes in this revision |

## 6. Codex rulings, as relayed

Three relayed reviews (all 2026-12-12) bear on the questions. Below, each question shows the relayed text that bears on it, verbatim, or "no ruling relayed". Nothing here is inferred into a ruling. Questions without a relayed ruling stay open for Codex.

| # | Question | Relayed text bearing on it | Effect |
|---|---|---|---|
| Q1 | May S1 be authorized before S0's disposition of the inventory? | Review of `688aefb`: "S1 may proceed before the full Phase 8 sequence is approved, after technical clearance and Josh's explicit authorization for the selected reads." | **Ruled.** S1 needs technical clearance and the owner's explicit authorization of the selected reads; S0 and the sequence stay unapproved |
| Q2 | Admin attributes in the repository? | Review of `b22f128`: "Keep admin identity details owner-only. Explain that ordinals are snapshot labels; a later account change requires fresh owner identification, not merely an unchanged count." Review of `688aefb`: "Keep per-account admin details owner-only … Treat ordinals as labels within one snapshot. Any later account action requires fresh private owner identification and separate authorization." | Per-account details only in R2b; R2 prints counts and a compare-only label and count; any later action needs a fresh private identification and its own authorization |
| Q3 | Owner-only identification channel | Same texts as Q2; no channel named | R2b stays the owner's dashboard run |
| Q4 | The local baseline resets the `phase5-isolated` stack | Review of `f5bbd5a`: "the phase5-isolated reset needs separate owner authorization, and the exact replay is required before R2/R3 baseline comparisons." | **Ruled.** R1 has its own authorization block in §7. Without an exact replay, R2's baseline rows and R3 are recorded as not compared (R1) |
| Q5 | Do daily backups (Pro, no PITR) satisfy "RPO 24 hours"? | Review of `b22f128`: "Replace automatic 'PITR on = RPO met' with capability, freshness, recovery coverage and drill evidence. No upgrade is authorized." Review of `688aefb`: "Keep capability, freshness, usable recovery coverage, and restore-drill evidence distinct." | R7 evidence model; tagged output lines; no conclusion from a plan or flag; no upgrade |
| Q6 | Include R8 platform access in S1? | Review of `688aefb`: "Keep R8 out." | **Ruled.** R8 excluded |
| Q7 | `search_path` scope; acceptable drift classes | Review of `f5bbd5a`: "fixed search_path applies to security-definer functions; unexplained drift stays open." | **Ruled.** The requirement covers SECURITY DEFINER functions (R2 A2, C-8). No drift class is accepted. An unexplained R2 or R3 difference stays open |
| Q8 | Per-bucket object counts in the repository? | Review of `f5bbd5a`: "aggregate counts per approved bucket may be recorded without object identifiers, paths or contents." | **Ruled.** §8 may record each approved bucket's aggregate count. Never an object identifier, path or content |
| Q9 | CLI JSON shapes as the filter expects? | Review of `688aefb`: "Validate the complete Vercel listing shape … Pin the CLI version used in the command and validate parser fixtures offline." | Versions pinned and checked; Vercel shape taken from its bundled source; Supabase shapes from the published Management API schema; fixtures tested offline. Live output still unseen: any mismatch refuses the read |
| N1 | Snapshot label told to the owner in chat, never recorded? | Review of `f5bbd5a`: "Josh compares the admin snapshot label privately on screen; record only the count and whether it matched." | **Ruled.** The label is not told in chat. The agent reads R2 with the label row excluded (R2). Josh compares on his own screen. The record holds the count and "matched" or "differed" |
| N2 | Baseline: `main` at authorization, or the serving commit? | Review of `688aefb`: "Keep the reviewed script SHA and pinned main migration-baseline SHA separate … Keep any later authorized serving-deployment observation separate from both SHAs." | **Ruled.** Baseline is a pinned `main` commit for migrations; a serving-deployment observation, if ever authorized, is a separate record (§2) |
| N3 | Vercel `env ls` rules written from help text? | Same text as Q9 | Replaced by rules from Vercel CLI 69.1.0's bundled source (R5) |
| R5 | Target binding for the Vercel and GitHub listings | Review of `f5bbd5a`: "Require the returned team/project to match for both populated and empty output … Bind the GitHub Actions names-only commands to Jcoley-Mercurius/mercurius-marketplace-next explicitly and name that repository in the authorization draft." | Applied (R0, R5, §7). Regression cases in §10 |
| Q10 | R5 Supabase secret names: the filter's name pattern is narrower than Supabase CLI 2.116.0's contract (any string) | Open, 2026-12-13 ET. The owner: "Investigate the Supabase CLI 2.116.0 response contract offline using source and synthetic fixtures. If a parser change is warranted, propose it separately for Codex review with regression tests and safe diagnostics that report the failure category without exposing names, values, or digests. Do not retry the production listing." | Proposed: category diagnostics with fail-closed refusal kept (R5, §10). For Codex: (a) clear the diagnostics; (b) decide whether contract-valid names that fail the pattern should be withheld and counted, with the listing completing, instead of refused. A new listing needs the owner's separate authorization. **2026-12-13 ET, after PR #299 merged as `431ae72`:** the owner: "Prepare the Q10 change offline: emit conforming Supabase secret names only, withhold and count contract-valid names outside the output pattern, and label any such listing partial. Keep whole-list refusal for invalid response structure or possible secret or identity matches." Prepared (R5, §10). For Codex: clear or revise Q10, including exit 0 for a partial listing and the two added whole-listing refusals (a name over 256 characters, a repeated name). Whether Codex cleared #299's diagnostics is not relayed here. **Revised 2026-12-13 ET, after PR #301 opened:** the owner: "Revise Q10 to emit only exact, reviewed R5 names and count all other entries as withheld. Keep exit 0 with an explicit partial status, and retain whole-list refusals for malformed responses, duplicate or overlength names, and identity or key pattern hits. Add an uppercase-credential regression fixture." Prepared (R5, §10). For Codex: clear or revise the revision, and decide on the finding that four code-read names are outside the reviewed 14 (R5). Retrying the listing needs the owner's separate authorization (§7 block 4). **2026-12-13 ET, after PR #302 merged as `2f2568c`:** the owner: "Add these exact, source-verified names to the R5 Supabase output list: STRIPE_WEBHOOK_SECRET, MERCURIUS_INVITATION_MODE, MERCURIUS_INVITATION_PROJECT_REF, and MERCURIUS_INVITATION_SITE_ORIGIN." Prepared (R5, §10): 18 reviewed names, `STRIPE_WEBHOOK_SECRET` expected and the three invitation settings conditional. For Codex: clear or revise the 18-name list and that distinction |

## 7. Exact authorization wording for the owner (after Codex review)

Replace `<script-commit>`, `<baseline-commit>` and `<date>`. Proposed: `<script-commit>` is PR #291's reviewed head; `<baseline-commit>` is `2fdf8a8`. The two blocks are separate authorizations (Q4). Each numbered read is separate and can be struck out.

**Block 1, local baseline (separate authorization, Q4):**
> I authorize resetting the local phase5-isolated Supabase stack (synthetic data only) on <date> ET, as an exact replay of the migrations of `main` commit <baseline-commit>, and running both S1 SQL scripts from reviewed commit <script-commit> on it as the S1 baseline. Nothing hosted is touched.

**Block 2, hosted reads:**
> I authorize Phase 8 slice S1, the read-only security and recovery readback prepared in PR #290 and PR #291, on <date> ET only. The targets are the production Supabase project, the Vercel project `mercurius-projects/mercurius-marketplace-next`, and the GitHub repository `Jcoley-Mercurius/mercurius-marketplace-next`. Scripts and the output filter run from a checkout of reviewed commit <script-commit> with the blobs its record lists. The schema baseline is the migrations of `main` commit <baseline-commit>; if a migration has been added to `main` after it, the run stops. Baseline comparisons are made only against an exact replay under block 1; without one, they are recorded as not compared. This does not include observing which deployment production is serving.
> 1. Run scripts/phase8-s1-security-readback.sql from <script-commit> once on production with `supabase db query --linked`.
> 2. Run scripts/phase8-s1-schema-fingerprint.sql from <script-commit> once on production the same way, and compare it with the block 1 baseline.
> 3. Read the deployed Edge function list through the filter, with Supabase CLI 2.116.0 (slug, status, version, JWT setting, update time).
> 4. List secret and environment-variable names only, never values, value fragments or digests:
>    - Supabase Edge secrets, through the filter (Supabase CLI 2.116.0);
>    - Vercel production, preview and development of `mercurius-projects/mercurius-marketplace-next`, through the filter (Vercel CLI 69.1.0), from a scratch link I prepare with that project's team id and project id;
>    - GitHub Actions repository secrets and variables of `Jcoley-Mercurius/mercurius-marketplace-next`, with `--repo` named explicitly.
> 5. Read the Supabase backup list and PITR status through the filter, with Supabase CLI 2.116.0 and UTC times.
>
> I will run the owner-only admin review myself in the Supabase dashboard. I will compare its snapshot label with the readback's privately on my own screen, and report only the admin count and whether they matched. I will give my AG-1 decision separately, by ordinal within that snapshot. Any later account action needs a fresh private identification and its own authorization. I will also report the plan and PITR add-on from the dashboard.
> Not authorized: any write; any migration, push or dry run; any account, role or permission change; any function deploy, undeploy, download or invocation; any secret or environment change, pull or JSON listing; listing or downloading storage objects; any backup restore or PITR, add-on or plan change; platform-access reads; CI reruns; merge; deployment; activation. Booking, payment, scheduler and email stay closed. Sentry stays dormant. O3b stays postponed.

**Block 3, R3-F (prepared 2026-12-13 ET, revised the same day; after Codex review of this revision).** Replace `<date>` and `<script-commit>`. `<script-commit>` is this revision's reviewed head. It is a separate authorization; blocks 1 and 2 are not reused.
> I authorize Phase 8 S1 read R3-F only, once, on <date> ET, against the verified production Supabase project. Before running, verify current `main` and its CI, confirm that no migration has been added to `main` after `2fdf8a8`, and verify the §9 blob of `scripts/phase8-s1-r3f-storage-grants.sql` at reviewed commit <script-commit>. Run that script once with Supabase CLI 2.116.0 and `supabase db query --linked`, write its output to the git-ignored S1 folder, and pass the filter scan before reading it. Before reading any value, confirm the header and the 14 expected row keys in order, as §3 R3-F specifies; if the header, count or keys differ, stop and record only the line count and which check failed. Record the 14 permitted rows in §8 and compare each table's ACL hash with the original R3 hosted hash. Any difference from it, including a return to the baseline hash, is recorded as a separate new observation. R3-2 stays open. This authorization covers R3-F only. Not authorized: any other hosted read; any GRANT, REVOKE or other write; a retry or edited SQL; a reset; merge; deployment; activation.

**Block 4: R5 Supabase Edge secret names, retry.** Prepared 2026-12-13 ET, for use after Codex clears Q10.
- Replace `<date>` and `<filter-commit>`. `<filter-commit>` is the Codex-cleared Q10 commit, and its filter blob must match §9.
- This is a separate authorization. It does not reuse R5's authorization of 2026-12-13 ET, blocks 1 to 3, or block 5.
> I authorize Phase 8 S1 R5, Supabase Edge secret names only, once, on <date> ET, against the verified production Supabase project. Before running, verify current `main` and its exact-commit CI, verify the §9 blob of `scripts/phase8-s1-filter.mjs` at reviewed commit <filter-commit>, and check the linked project from local files only. Run `node scripts/phase8-s1-filter.mjs secret-names --project-ref <ref>` from that commit once; the filter checks Supabase CLI 2.116.0 before the listing. Record what the filter prints in §8: its status line, the printed names (only the 18 reviewed names can be printed), and for `status=partial` its `withheld:` line; then the expected-but-missing names among the 15 expected names (the first 14 and `STRIPE_WEBHOOK_SECRET`), and the presence or absence of each of the three conditional `MERCURIUS_INVITATION_*` settings, without inferring the delivery mode or the money mode from them. Do not try to identify a withheld name by any other read, flag or tool. If the filter refuses (exit 2), finds a pattern (exit 3) or reports a failure (exit 4), record only its one-line reason and metadata line, and stop; do not retry. Keep values, value fragments and digests out of the record. GitHub Actions R5 is complete (0 secrets, 0 variables, 2026-12-13 ET) and is not run again. R3-2 stays open. Not authorized: the Vercel listings; any other hosted read; `supabase secrets set` or `unset`; any write; a retry or edited filter; merge; deployment; activation.

**Block 5: R5 Vercel names only.** Prepared 2026-12-13 ET.
- Replace `<date>` and `<filter-commit>`.
- The filter's `env-names` path is identical at `b8fb5d1` (reviewed for R5, blob `8f75cd6f…`), at `431ae72` and in the Q10 change (§10). So `<filter-commit>` may be `b8fb5d1` or a later Codex-cleared commit; its filter blob must match §9.
- The owner prepares the scratch link by hand (§3 R5) and supplies its directory, team id and project id at run time. None of them is recorded.
- This is a separate authorization from block 4: either can be given without the other.
> I authorize Phase 8 S1 R5, Vercel environment-variable names only, on <date> ET, for `mercurius-projects/mercurius-marketplace-next`: one listing each for production, preview and development, through `scripts/phase8-s1-filter.mjs env-names` from reviewed commit <filter-commit>, with Vercel CLI 69.1.0. I have prepared the scratch link by hand as §3 R5 describes and will give its directory, team id and project id at run time; do not record them. Before the first listing, verify current `main` and its exact-commit CI, the §9 filter blob, and that `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `NOW_ORG_ID` and `NOW_PROJECT_ID` are unset. Record "link check passed", the names per environment and the expected-but-missing names in §8. A link-check or target refusal stops all three listings. Any other refusal or failure stops that listing: record only its one-line reason and do not retry. Never use `vercel link`, `vercel env pull`, `vercel env ls --json` or the Vercel MCP environment tools. Keep values and value fragments out of the record. GitHub Actions R5 is complete and is not run again. R3-2 stays open. Not authorized: the Supabase listing; any other hosted read; any environment or project change; any write; merge; deployment; activation.

## 8. Results

**R4 and R7 run on 2026-12-12 ET, once each. R0 checks below cover those two reads only.** **R1 (local only) run on 2026-12-12 ET under a separate authorization, with its own R0 checks ([R1 local baseline](#r1-local-baseline-local-synthetic-only) below).** **R2 and R3 run on 2026-12-12 ET, once each, with their own R0 checks ([R2 and R3](#r2-and-r3-hosted-once-each) below).** **R3-F run on 2026-12-13 ET, once, with its own R0 checks ([R3-F](#r3-f-hosted-once) below).** **R5 run in part on 2026-12-13 ET with its own R0 checks ([R5](#r5-hosted-names-only) below): GitHub Actions secrets 0 and variables 0; the Supabase Edge secret listing refused by the filter (exit 2); Vercel not run (no owner-prepared scratch link).** **The Supabase Edge secret-name retry ran on 2026-12-14 ET, with its own R0 checks ([R5 Supabase retry](#r5-supabase-edge-secret-names-retry-hosted-names-only) below). Two identical listings ran, one per agent session, where one was authorized (Deviations): `status=partial`, 12 of 17 entries printed, 5 withheld; 6 of the 15 expected names missing; all three invitation settings present.** **The Vercel listings, authorized for 2026-12-14 ET, did not run: no owner-prepared scratch link ([R5 Vercel](#r5-vercel-names-only-block-5-2026-12-14-et-not-run) below).** Every other read in this record is not run and not authorized: R2b, R6 and R8.

**Authorization** (the owner, 2026-12-12 ET, verbatim):
> I authorize Phase 8 S1 R4 (deployed Edge function metadata) and R7 (backup and PITR status) against the verified production Supabase project, once each on December 12, 2026 ET only. Proceed only after main CI run 49024318735 passes on 7842e26. Use the pinned filter from reviewed commit b8fb5d1 and record only permitted output in §8. If CI fails or the authorization date expires before a read starts, stop and report back. This authorization covers R4 and R7 only.

An earlier draft of the authorization had `[date]` unfilled. No read ran under it; the agent asked for the date first.

### R0 preconditions (for R4 and R7)

| Check | Observation |
|---|---|
| `main` CI | Run 49024318735, push, on `7842e26` (#291 merge): **success**, attempt 1, six jobs (backend, lifecycle, application, browser 1–3), completed 2026-12-12T21:12:45Z. Neither read started before it passed |
| `<script-commit>` | `b8fb5d1b139f5e02ea2adcf72d63aa592a26d308` (PR #291's reviewed head, a parent of `7842e26`). The S1 worktree `HEAD` equals it; `git status --porcelain scripts/` is empty |
| §9 blobs | All six `git hash-object` values match §9, on disk at `<script-commit>`. They are identical on `main` `7842e26`, which carries this record unchanged |
| Migration baseline | `git diff --name-only 2fdf8a8 origin/main -- supabase/migrations`: empty. `git diff --stat 2fdf8a8 b8fb5d1 -- supabase/migrations`: empty |
| Filter tests (offline) | `npx vitest run scripts/phase8-s1-filter.test.mjs` at `<script-commit>`: 144 of 144 pass |
| Linked project | The main checkout's `supabase/.temp/project-ref` equals the production ref recorded earlier, and the host of the Supabase URL in `.env.local`. The ref was passed to the filter and not printed. It is not recorded |
| CLI version | Checked by the filter before each listing (`supabase@2.116.0`). Both reads passed the check (exit 0) |
| Commands | From the main checkout: `node <S1 worktree>/scripts/phase8-s1-filter.mjs functions --project-ref <ref>`, then `… backups --project-ref <ref>`. No other hosted command ran |

### R4 Edge function deployed state

Read 2026-12-12, started 21:13:15Z, exit 0. Filter output, verbatim:

```
beta-access ACTIVE v101 verify_jwt=true updated=2026-11-27T16:01:46.589Z
checkout-request ACTIVE v107 verify_jwt=true updated=2026-11-27T16:01:46.589Z
create-checkout ACTIVE v102 verify_jwt=true updated=2026-11-27T16:01:46.589Z
customer-portal ACTIVE v101 verify_jwt=true updated=2026-11-27T16:01:46.589Z
job-lifecycle-worker ACTIVE v101 verify_jwt=true updated=2026-11-27T16:01:46.589Z
list-payment-methods ACTIVE v101 verify_jwt=true updated=2026-11-27T16:01:46.589Z
loyalty-recommend ACTIVE v101 verify_jwt=true updated=2026-11-27T16:01:46.589Z
refund-invoice ACTIVE v91 verify_jwt=true updated=2026-11-27T16:01:46.589Z
stripe-webhook ACTIVE v103 verify_jwt=false updated=2026-11-27T16:01:46.589Z
vendor-application-notify ACTIVE v101 verify_jwt=true updated=2026-11-27T16:01:46.589Z
vendor-invite ACTIVE v102 verify_jwt=true updated=2026-11-27T16:01:46.589Z
```

| Comparison | Observation |
|---|---|
| Slugs | 11 deployed. The same 11 slugs as the [2026-09-03 inventory](EDGE-FUNCTION-INVENTORY.json) and as `supabase/functions/`. None missing, none extra |
| Status and JWT | All ACTIVE. `verify_jwt=true` for all except `stripe-webhook` (`false`). Matches the inventory |
| Versions | Every function is 90 or 91 versions above the inventory. +90: six functions v11 → v101 (`beta-access`, `customer-portal`, `job-lifecycle-worker`, `list-payment-methods`, `loyalty-recommend`, `vendor-application-notify`), `stripe-webhook` v13 → v103, `refund-invoice` v1 → v91. +91: `checkout-request` v16 → v107, `create-checkout` and `vendor-invite` v11 → v102. **Recorded:** each function was deployed again after 2026-09-03 |
| Update time | All 11 share one update time, 2026-11-27T16:01:46.589Z. **Recorded, not explained.** The listing does not show who or what made the deployments, whether the code changed, or which commit they came from. Explaining it is a follow-up for Codex to scope |
| `vendor-application-notify` | Still deployed and ACTIVE (v101). Undeploying it is S2's separate instruction (G3-09); P8-2 stands. It was not invoked, and its URL was not requested |

No function was downloaded, deployed, deleted or invoked.

### R7 Backups and recovery evidence

Read 2026-12-12, started 21:13:50Z, exit 0. Filter output, verbatim:

```
read_at=2026-12-12T21:14:39.019Z
capability: region=us-east-2 pitr_enabled=false walg_enabled=true
listing: backups=8 COMPLETED:physical=8
backup 2026-12-05T09:31:07.415Z COMPLETED physical
backup 2026-12-06T09:31:05.063Z COMPLETED physical
backup 2026-12-07T09:31:01.795Z COMPLETED physical
backup 2026-12-08T09:31:05.816Z COMPLETED physical
backup 2026-12-09T09:31:03.678Z COMPLETED physical
backup 2026-12-10T09:31:01.419Z COMPLETED physical
backup 2026-12-11T09:30:58.800Z COMPLETED physical
backup 2026-12-12T09:30:55.586Z COMPLETED physical
freshness: latest_completed=2026-12-12T09:30:55.586Z age_hours=11.73 not_completed_in_listing=0
coverage: completed_span=2026-12-05T09:31:07.415Z..2026-12-12T09:30:55.586Z max_gap_hours=24.00 (including latest to read_at)
coverage: physical_window=absent
coverage: database only (Storage objects, Edge secrets and Vercel environment are not in database backups)
drill: not observable from a listing; RPO 24 h is not demonstrated by this read (F-3)
```

**Exact gaps**, computed after the read from the listed times above (no further read). The filter rounds to two decimals, so `max_gap_hours=24.00` hides a gap over 24 h:

| From → to (UTC) | Gap |
|---|---|
| 12-05 09:31:07.415 → 12-06 09:31:05.063 | 23.99935 h (−2.352 s) |
| 12-06 09:31:05.063 → 12-07 09:31:01.795 | 23.99909 h (−3.268 s) |
| **12-07 09:31:01.795 → 12-08 09:31:05.816** | **24.00112 h (+4.021 s)** |
| 12-08 09:31:05.816 → 12-09 09:31:03.678 | 23.99941 h (−2.138 s) |
| 12-09 09:31:03.678 → 12-10 09:31:01.419 | 23.99937 h (−2.259 s) |
| 12-10 09:31:01.419 → 12-11 09:30:58.800 | 23.99927 h (−2.619 s) |
| 12-11 09:30:58.800 → 12-12 09:30:55.586 | 23.99911 h (−3.214 s) |
| 12-12 09:30:55.586 → `read_at` 21:14:39.019 | 11.72873 h |

The four kinds of evidence, each from its own lines only:

| Evidence | Recorded | Basis |
|---|---|---|
| Capability | **Observed:** automatic daily physical backups, 8 listed, all COMPLETED. **PITR off** (`pitr_enabled=false` in the 2026-12-12 production read); WAL-G on. The listing does not show a retention setting. **Plan: Pro,** as relayed by the owner: the Supabase connection verified the Mercurius organization is on Pro. This is not an S1 read, and no plan is inferred from the listing. **PITR add-on billing status: unverified** in the dashboard | `capability:` and `listing:` lines; the owner's relayed plan verification |
| Freshness | **Observed on 2026-12-12 only:** latest completed backup 2026-12-12T09:30:55.586Z, 11.73 h before `read_at`; 0 backups not completed. One sample; this does not show sustained freshness | `freshness:` line |
| Usable recovery coverage | **Observed as listed:** completed span 2026-12-05T09:31:07.415Z to 2026-12-12T09:30:55.586Z (8 daily points); no physical (PITR) window. **One gap exceeds 24 h, by 4.021 s** (12-07 → 12-08); the other six are 2–3.3 s under 24 h. Listed times are when each backup was recorded, not proven restore points. Database only: Storage objects (F-2), Edge secrets and Vercel environment are outside these backups. This does not show that a restore succeeds | `coverage:` lines; the gap table |
| Restore-drill evidence | **Not evidenced.** No restore drill exists (F-3, S8). **RPO 24 h is not demonstrated** | `drill:` line |

**Conclusion, as far as the recording rule allows:** daily backup capability and same-day freshness were observed on 2026-12-12. Listed coverage is daily, with one interval 4.021 s over 24 h. That interval is recorded as falling short of a strict 24 h reading. It is not classed as acceptable here. RPO 24 h is not demonstrated until F-3. Nothing was changed: no restore, PITR, add-on or plan change.

**Owner update, 2026-12-12 ET** (relayed, verbatim): "The Supabase connection verified the Mercurius organization is on Pro. The December 12 production read reported pitr_enabled=false. Dashboard add-on billing status remains unverified. Keep P8-D2 open pending verified recovery coverage and the non-production restore drill. This is a records-only update."

- **Plan:** Pro, owner-verified through the Supabase connection. The agent made no further hosted read for it.
- **PITR:** off, from R7 (`pitr_enabled=false`). The add-on's billing status in the dashboard is unverified.
- **P8-D2: open.** It stays open until recovery coverage is verified and the non-production restore drill (F-3, S8) has run. The plan and the R7 listing do not close it.

### R1 local baseline (local, synthetic only)

**Authorization** (the owner, verbatim as sent):
> I authorize Phase 8 S1 R1 only on [insert date and mark it ET]. Reset the local phase5-isolated Supabase stack containing synthetic data only, and replay the migrations pinned at main commit 2fdf8a877b8103cd9aec4fcf545f5f83f06360f9.
>
> Re-verify current main and exact-commit CI, and confirm the migration files still match the pinned baseline. Preserve my unrelated worktree edits. Use the two reviewed baseline SQL scripts from b8fb5d1b139f5e02ea2adcf72d63aa592a26d308 and verify their §9 blobs before running them.
>
> Record the migration count and latest version, the baseline fingerprint, and any discrepancies in the existing S1 record. Return the result and the exact R2/R3 authorization wording for my separate approval. This authorization covers the local synthetic baseline only.

The date was left as a placeholder. Before anything was reset, the agent asked which date the authorization covers, and the owner chose **"December 12, 2026 ET"**. The read-only prechecks ran before that answer; the reset ran after it.

**R0 for R1** (2026-12-12 ET, before the reset):

| Check | Observation |
|---|---|
| Current `main` | `5f0763d` (#292 merge, this record's R4/R7 evidence). `2fdf8a8` is its ancestor. The commits since `2fdf8a8` are #291 and #292 only |
| Current `main` CI | Run 49043040314, push, on `5f0763d`: **success**, attempt 1, six jobs (backend, lifecycle, application, browser 1–3), completed 2026-12-13T00:25:53Z (19:25:53 ET). The reset started after it passed |
| Exact-commit CI | Run 49001258832, push, on `2fdf8a8`: **success**, attempt 1, six jobs, completed 2026-12-12T17:29:27Z (as in §1) |
| Migration baseline | `git diff --name-only 2fdf8a8 origin/main -- supabase/migrations`: empty. `git diff --stat 2fdf8a8 b8fb5d1 -- supabase/migrations`: empty. `2fdf8a8` and `main`: 253 files each, latest `20261217001000`. `supabase/config.toml`, `scripts/prepare-phase5-local.mjs` and `scripts/phase5-db.sh`: unchanged between `2fdf8a8` and `main` |
| `<script-commit>` | The S1 worktree `HEAD` equals `b8fb5d1b139f5e02ea2adcf72d63aa592a26d308`; `git status --porcelain scripts/` is empty |
| §9 blobs | All six `git hash-object` values on disk at `<script-commit>` match §9, and match `main` `5f0763d`. The two scripts run: `phase8-s1-security-readback.sql` `b245788e…`, `phase8-s1-schema-fingerprint.sql` `63127b8f…` |
| Replay copy | In the detached `2fdf8a8` worktree, `prepare-phase5-local.mjs` copied 253 migrations; `diff -r supabase/migrations .phase5-local/supabase/migrations` is empty; `project_id = "mercurius-phase5-isolated"` (ports 55520–55527) |
| Stack before reset | `phase5-isolated`, synthetic data only: `250|20261214001000` in `supabase_migrations.schema_migrations` |
| Host load | `uptime` 7.11 at the reset start |
| Owner edits | The main checkout's two uncommitted edits (`governance/POSTHOG-ANALYTICS.md`, `governance/TRACEABILITY.md`) were not touched. This record was edited in a separate worktree from `main` |

**Reset:** `sh scripts/phase5-db.sh reset` in the `2fdf8a8` worktree, Supabase CLI 2.116.0, started 2026-12-13T00:26:29Z (19:26:29 ET), ended 00:28:22Z, exit 0, run once. No storage-health failure.

**Replay readback** (`supabase_migrations.schema_migrations`):
- **Migrations: 253, latest `20261217001000`** (earliest `20260212100013`).
- The sorted applied versions equal the sorted version prefixes of `2fdf8a8`'s 253 migration files exactly: no migration is missing, and none came from another commit.
- `auth.users`: 0 rows (zero admin accounts).

**Scripts from `<script-commit>`:** run with `npx supabase db query --db-url <local 55522> -o csv -f scripts/<script>` from the S1 worktree (CLI 2.116.0, the same client as the hosted run), once each. Both exited 0, and `scan` was clean on both outputs (32 and 1,199 lines). The raw CSVs stay in the git-ignored `.phase5-local/phase8-s1/` (`baseline-readback.csv`, `baseline-fingerprint.csv`) for the R2 and R3 comparison. The A1 label row was read with its count only (`admins=0`), per N1.

**Baseline fingerprint** (`scripts/phase8-s1-schema-fingerprint.sql`):

| Row | Baseline value |
|---|---|
| `ALL` | 1,195 objects (migrations excluded): `51dd014a540f37f3d95d595c82b2bd16` |
| `migrations` | `253|20261217001000|f1029df8f0c60f961283e4260d379257` |
| `session` | search_path `"$user", public, extensions`; server major 17 |
| Object rows by kind | 894 function, 287 relation, 10 type, 2 schema, 1 publication, 1 auth_trigger |

**Baseline readback rows** that R2 compares with (`scripts/phase8-s1-security-readback.sql`, 31 rows):

| Step | Baseline value |
|---|---|
| A2 public tables anon can read or write | 11: `contractor_gallery`, `contractor_gallery_pairs`, `contractor_gallery_services`, `contractor_service_zips`, `coverage_areas`, `featured_providers`, `package_addons`, `package_qualifying_questions`, `package_tiers`, `service_categories`, `services_catalog` |
| A2 SECURITY DEFINER functions without `search_path` | `none` |
| A2 public functions anon can execute | `9|e8af37f325194f745bdd3f40e5a7bc63` |
| A2 public views without `security_invoker` | `none` |
| A2 realtime publication tables | `public.loyalty_accounts`, `public.loyalty_transactions`, `public.messages`, `public.notifications` |
| A4 functions calling `/functions/v1/` or `net.http_` | `none` |
| A4 cron jobs | `none` |
| A5 `record_match_offer` exists, definer, md5 | `true|true|cb5f13eef28b16f441fd6f4ae9fb53b3` |
| A5 execute: anon, authenticated, public | `false|false|false` |
| B2 storage.objects policies | `22|a05f76eb65f86a16df849aef92b5b008` |
| B2 buckets | the six buckets in migrations, settings equal to the script's expected values, 0 objects each; 0 objects outside them |
| Z | server 17; `253|20261217001000` |

Locally, the hosted-only expectations are not baseline values: A1 `user_roles` is `NULL` (no roles), the posture counts are 0, and the alert recipient rows are `0|0`. The fixed-expectation rows (A2 public tables without RLS, private schema usage and relations, A4 webhooks, A5 triggers) show their expected values.

**After:** the `2fdf8a8` worktree was removed (`git worktree remove`). The stack stays at `253|20261217001000`.

### R2 and R3 (hosted, once each)

**Authorization** (the owner, verbatim). The first one, for December 13, 2026 ET, arrived on December 12 ET. The agent stopped without running anything and reported back:
> I authorize Phase 8 S1 reads R2 and R3 only, once each, on December 13, 2026 ET, against the verified production Supabase project.
>
> Before running, verify current main, confirm CI run 49055054496 passed on merge commit 61463d9, and confirm the migration files still match the pinned baseline at 2fdf8a8. Use Supabase CLI 2.116.0 and the two reviewed SQL scripts from b8fb5d1b139f5e02ea2adcf72d63aa592a26d308. Verify the §9 script blobs and reuse the R1 baseline from PR #293. No new reset.
>
> Follow the S1 runbook and record the permitted R2 observations and R3 comparison in §8. If the R3 session settings differ, report the comparison as invalid. Record unexplained drift as an open finding. Keep the admin snapshot label private.
>
> This authorization covers R2 and R3 only. R2b, R5, other hosted reads, writes, and activation require separate authorization. If the date or preflight conditions are not met, stop and report back.

A second instruction kept the main checkout's two uncommitted files untouched and asked for a separate evidence worktree from verified `origin/main`. The governing authorization then replaced the first one:
> I authorize R2 and R3 once each against the verified production Supabase project on December 12, 2026 ET. This replaces the December 13 authorization. Cancel the background wait so there's only one execution path. Run the existing preflight and proceed only if every check passes. Leave both uncommitted files untouched and use the separate evidence worktree.

The agent had started a background wait for December 13 ET. It cancelled that wait before the preflight, so only one execution path remained.

**R0 for R2 and R3** (2026-12-12 ET, 22:19 to 22:20 EST, before either read):

| Check | Observation |
|---|---|
| Date | 2026-12-12 22:19 EST, inside the governing authorization's date |
| Current `main` | `git fetch origin`: `origin/main` is `61463d9b15b4089f36a0bdefac99503e1b26c5e3` (#293 merge, the R1 record) |
| `main` CI | Run 49055054496, push, on `61463d9`: **success**, attempt 1, six jobs (backend, lifecycle, application, browser 1–3) |
| Migration baseline | `git diff --name-only 2fdf8a8 origin/main -- supabase/migrations`: empty. `git diff --stat 2fdf8a8 b8fb5d1 -- supabase/migrations`: empty. `origin/main` has 253 files, latest `20261217001000` |
| `<script-commit>` | The S1 worktree `HEAD` is `b8fb5d1b139f5e02ea2adcf72d63aa592a26d308`; `git status --porcelain scripts/` is empty |
| §9 blobs | All six match §9 at `b8fb5d1` and on `main` `61463d9`. On disk: `phase8-s1-security-readback.sql` `b245788e…`, `phase8-s1-schema-fingerprint.sql` `63127b8f…` |
| Filter tests (offline) | `npx vitest run scripts/phase8-s1-filter.test.mjs` at `<script-commit>`: 144 of 144 pass |
| CLI | `npx supabase --version` in the main checkout: `2.116.0` (the repository's pinned dev dependency) |
| Linked project | Checked from local files only, with no Management API call. The main checkout's `supabase/.temp/project-ref` equals the production ref recorded earlier, equals `linked-project.json`'s `ref` (name `mercurius-marketplace`), and equals the host of the Supabase URL in `.env.local`. The ref is not recorded |
| R1 baseline | Reused from PR #293, no new reset: `.phase5-local/phase8-s1/baseline-readback.csv` (32 lines) and `baseline-fingerprint.csv` (1,199 lines) in the main checkout (git-ignored). `ALL` `51dd014a…`, `migrations` and `session` rows as recorded in R1 above |
| Owner edits | The main checkout's two uncommitted edits (`governance/POSTHOG-ANALYTICS.md`, `governance/TRACEABILITY.md`) were not touched: no branch switch, stash, commit or reset. This record was edited in a separate worktree from `origin/main` `61463d9` |

**Commands**, from the main checkout (only as the working directory for the link), with absolute script paths into the S1 worktree at `b8fb5d1`:
- R2: `npx supabase db query --linked -o csv -f <S1 worktree>/scripts/phase8-s1-security-readback.sql > .phase5-local/phase8-s1/hosted-readback.csv`. Started 2026-12-13T03:20:25Z (22:20:25 EST, December 12), exit 0, 32 lines.
- R3: `npx supabase db query --linked -o csv -f <S1 worktree>/scripts/phase8-s1-schema-fingerprint.sql > .phase5-local/phase8-s1/hosted-fingerprint.csv`. Started 2026-12-13T03:20:46Z (22:20:46 EST, December 12), exit 0, 1,199 lines.

Each ran once. `scan` was clean on both outputs and on both stderr files, which hold only the CLI's login and update notices. No other hosted command ran.

#### R2 Security readback

The agent read the output with the label row excluded (`grep -v -F 'admin snapshot label'`), and read the count from the label row alone (`grep -o -E 'admins=[0-9]+'`). The label was not displayed, repeated or recorded (N1).

| Step | Hosted (2026-12-12 ET) | Against expectation or R1 baseline |
|---|---|---|
| A1 users per role | `admin=2`, `homeowner=30`, `vendor=17` | `admin=2` as expected. DEC-2026-025's model is one administrator: recorded, **no account action** |
| A1 admin count (label row) | `admins=2` | Agrees with A1. **Label comparison with R2b: not done.** R2b is not authorized; Josh's private comparison is pending |
| A1 admins with no `auth.users` row | `0` | As expected |
| A1 admin posture counts | `owner_address=1`, `verified_mfa=0`, `unconfirmed=0`, `banned=0`, `deleted=0`, `anonymous=0`, `sso=0`, `other_roles=2`, `contractor_linked=2`, `never_signed_in=1` | `owner_address=1` and `banned`, `deleted`, `anonymous` = 0, as expected. The rest are recorded for AG-1. `verified_mfa=0`: no admin account has verified MFA. MTS leaves the MFA decision open, so there is no rule to test against (§4) |
| A1 alert recipient rows, holding admin | `1|1` | As expected |
| A2 public tables without RLS | `none` | As expected |
| A2 public tables anon can read or write | The same 11 tables as the baseline | **Equal to baseline** |
| A2 private schema usage (anon, authenticated) | `false|false` | As expected |
| A2 private relations open to clients | `none` | As expected |
| A2 SECURITY DEFINER functions without `search_path` | `none` | **Equal to baseline.** Meets the ruled requirement (Q7) |
| A2 public functions anon can execute | `9|e8af37f325194f745bdd3f40e5a7bc63` | **Equal to baseline** |
| A2 public views without `security_invoker` | `none` | **Equal to baseline** |
| A2 realtime publication tables | `public.loyalty_accounts`, `public.loyalty_transactions`, `public.messages`, `public.notifications` | **Equal to baseline** |
| A4 database webhooks | `none` | As expected |
| A4 functions calling `/functions/v1/` or `net.http_` | `none` | **Equal to baseline** |
| A4 cron jobs | `none` | **Equal to baseline.** The scheduler is not activated (PD-1) |
| A5 `record_match_offer` exists, definer, md5 | `true|true|cb5f13eef28b16f441fd6f4ae9fb53b3` | **Equal to baseline** |
| A5 triggers executing it; `trg_record_match_offer` anywhere | `none`; `0` | As expected. No P8-3 trigger finding |
| A5 execute: anon, authenticated, public | `false|false|false` | **Equal to baseline** |
| B2 bucket ids | `job-photos`, `vendor-documents`, `vendor-documents-quarantine`, `vendor-gallery`, `vendor-logos`, `vendor-media` | The six buckets in migrations; none `NOT IN MIGRATIONS` |
| B2 bucket settings | Each equal to the script's expected public flag, size limit and MIME types | As expected. `vendor-gallery` and `vendor-logos` are public with no size or MIME limit, as C-1 records |
| B2 aggregate objects per approved bucket (Q8) | `vendor-documents` 36, `vendor-media` 148, `vendor-logos` 0, `vendor-gallery` 0, `job-photos` 0, `vendor-documents-quarantine` 0 | Counts only. No identifier, path or content was read |
| B2 objects outside the six buckets | `0` | As expected |
| B2 `storage.objects` policies | `22|a05f76eb65f86a16df849aef92b5b008` | **Equal to baseline** |
| Z server major; migrations | `17`; `253|20261217001000` | As expected; **equal to baseline** |

**R2 result:** every row compared with the baseline is equal. Diffing the full baseline and hosted outputs (label row excluded) shows differences only in the hosted-only rows: A1 role and posture counts, recipient rows, and the B2 object counts, where the local baseline holds no data. **No R2 finding.** The admin count is 2, and the label comparison waits for R2b.

#### R3 Schema fingerprint

| Row | R1 baseline | Hosted | Result |
|---|---|---|---|
| `session` | `"$user", public, extensions` \| 17 | `"$user", public, extensions` \| 17 | **Equal: the comparison is valid** |
| `migrations` | `253|20261217001000|f1029df8f0c60f961283e4260d379257` | `253|20261217001000|f1029df8f0c60f961283e4260d379257` | **Equal** |
| `ALL` | 1,195 objects, `51dd014a540f37f3d95d595c82b2bd16` | 1,195 objects, `8abff68e4efe43a7d62e42af9172cb5c` | **Different** |

`diff <(sort baseline-fingerprint.csv) <(sort hosted-fingerprint.csv)`: **13 objects differ**. Each exists on both sides, so no object is missing or extra. The other 1,182 objects are identical.

**Finding R3-1 (open): 11 public functions differ in `def=` only.** Owner (`postgres`), SECURITY DEFINER flag and execute grants are equal on both sides. Only the definition md5 differs. The "last defined in" column comes from a text search of `supabase/migrations/` in this worktree. It is repository context, not a hosted read and not an explanation.

| Function | `secdef` | Execute | Last defined in migration (repository) |
|---|---|---|---|
| `public.find_eligible_packages(uuid, text, text, text, uuid)` | true | authenticated, service_role | `20260815120000` |
| `public.find_public_eligible_providers(text, text, text)` | true | anon, authenticated, service_role | `20260815140000` |
| `public.offer_next_for_request(uuid)` | true | authenticated, service_role | `20260815120000` |
| `public.start_request_matching(uuid)` | true | authenticated, service_role | `20260815120000` |
| `public.get_completed_job_counts(uuid[])` | true | anon, authenticated, service_role | `20260810140000` |
| `public.get_vendor_operational_metrics(uuid)` | true | authenticated, service_role | `20260810220000` |
| `public.get_vendor_earnings_metrics(uuid)` | true | service_role | `20260810230000` |
| `public.stamp_invoice_released_at()` | false | service_role | `20260810230000` |
| `public.refresh_custom_package_price_review_from_package()` | true | service_role | `20260809200000` |
| `public.refresh_custom_package_price_review_from_tier()` | true | service_role | `20260809200000` |
| `public.resolve_package_tier_price(uuid, uuid)` | true | anon, authenticated, service_role | `20260809120000` (defined twice) |

All 11 were last defined in migrations dated 2026-08-09 to 2026-08-15. Ten are SECURITY DEFINER, and three can be executed by `anon`. The hosted definitions were not printed or fetched (§3 R3). Finding out whether the difference is in behaviour, formatting, or an out-of-band hosted change is a follow-up read for Codex to scope.

**Finding R3-2 (open): `storage.buckets` and `storage.objects` differ in `grants=` only.** Both changed from the same grants md5 (`5f2f532e…`) to the same other md5 (`041cf8e8…`). Owner (`supabase_storage_admin`), RLS, `force` and policies are equal, and the `storage.objects` policy component (`22:6a1a01f3…`) matches, as R2's B2 policy md5 does. These are Supabase-managed tables. One unverified possibility is a difference in platform storage version between the local CLI stack and hosted. Per Q7 it is **not** classed as acceptable, and it stays open until explained.

Nothing was changed, and no hosted definition or grant list was read to explain either finding.

#### R3 follow-up: R3-1 disposition, R3-2 offline evidence, R3-F dry run (2026-12-13 ET; offline and local only)

The two findings above stay as recorded on 2026-12-12; their text and tables are unchanged. This follow-up ran **no hosted read**. The hosted md5s used here are copied from R3's recorded output. The only database reads were SELECT statements on the local `phase5-isolated` stack, with `default_transaction_read_only=on`; the R3-F guard test also used a read-only transaction that was rolled back. That stack is still the R1 replay:
- before the reads: `schema_migrations` `253|20261217001000`, fingerprint `ALL` `51dd014a…`;
- after them: both unchanged.

##### R3-1: explained by CRLF in the 11 function bodies (Codex disposition)

**Disposition, as relayed by the owner:** R3-1 is explained by CRLF in the 11 function bodies. The original mismatch above is preserved as observed.

**Mechanism:**
- R3's `def=` is `md5(pg_get_functiondef(oid))`.
- `pg_get_functiondef` rebuilds the header (`CREATE OR REPLACE FUNCTION … AS $function$`) with LF line ends, and copies the stored body (`prosrc`) unchanged.
- No file in `supabase/migrations/` contains a CR byte (`grep -lU $'\r'` finds none).
- So a hosted body created from a CRLF copy of the same source keeps a CR before each LF, in the body only.

**Reproducible check:** `scripts/phase8-s1-r3-1-crlf-check.sql`.
- One SELECT, local only.
- It embeds R3's baseline and hosted md5s for the 11 functions and the control, and prints names, booleans and LF counts only.
- Command: `PGOPTIONS='-c default_transaction_read_only=on' psql "<local db url>" -AtX -f scripts/phase8-s1-r3-1-crlf-check.sql`.
- Columns: does the local definition's md5 equal R3's baseline? Does it equal R3's hosted md5, (a) as stored, (b) with the body's LFs turned into CRLFs, (c) with every LF turned into CRLF, header included? The last column counts the LFs in the body.

| Function | as stored = baseline | as stored = hosted | body CRLF = hosted | all CRLF = hosted | body LFs |
|---|---|---|---|---|---|
| `find_eligible_packages(uuid, text, text, text, uuid)` | true | false | **true** | false | 36 |
| `find_public_eligible_providers(text, text, text)` | true | false | **true** | false | 32 |
| `get_completed_job_counts(uuid[])` | true | false | **true** | false | 23 |
| `get_vendor_earnings_metrics(uuid)` | true | false | **true** | false | 41 |
| `get_vendor_operational_metrics(uuid)` | true | false | **true** | false | 74 |
| `offer_next_for_request(uuid)` | true | false | **true** | false | 20 |
| `refresh_custom_package_price_review_from_package()` | true | false | **true** | false | 10 |
| `refresh_custom_package_price_review_from_tier()` | true | false | **true** | false | 17 |
| `resolve_package_tier_price(uuid, uuid)` | true | false | **true** | false | 56 |
| `stamp_invoice_released_at()` | true | false | **true** | false | 11 |
| `start_request_matching(uuid)` | true | false | **true** | false | 23 |
| **Control:** `pricing_server_now()` | true | **true** | true | false | **0** |

All functions are in `public`. The output's sha256 over two identical runs is `7a443af0…`.

**Reading:**
- **The 11 functions.** Each hosted md5 is reproduced exactly from the local definition by turning the body's LFs into CRLFs. No other form tried reproduces it: neither the definition as stored nor one with the header's LFs converted too.
- **The control.** `pricing_server_now()` was last defined in `20260809120000`, the same migration as `resolve_package_tier_price`, and its R3 md5 is equal on both sides. Its body, `SELECT now();`, is on one line and has no LF, so a CRLF source could not show up in it; the transform leaves its md5 unchanged.
- **The header.** "All CRLF" is false for every row, the control included. The hosted headers carry LF, as `pg_get_functiondef` generates them.
- **Supplementary check.** An ad-hoc tokenizer (not a committed script) read the 11 local bodies, handling comments and quoted, `E''` and dollar-quoted literals. It printed counts only: 81 literals, **0 spanning a line break**. On that reading, the CRs sit only in whitespace and comments and change no literal value. This is a heuristic, not reviewed evidence. Codex can ask for it as a script.
- **Not established:** how the CRs reached hosted, meaning which migrations were applied from a CRLF copy, and when. No hosted definition was fetched.
- **Later R3 runs.** The fingerprint is unchanged, so these 11 rows keep differing until hosted is redefined from an LF source. That would be a write, needing its own authorization. A later comparison can rerun this check instead of raising R3-1 again.
- **R3-F.** It carries no function check (the owner's instruction).

##### R3-2: stays open; offline-derived candidate grant list

R3's `grants=` is an md5 over `<grantee>:<PRIVILEGE>[*]` entries for `PUBLIC`, `anon`, `authenticated` and `service_role`, joined with `,` in collate "C" order (the fingerprint's `acl` CTE). Both tables carry the same list on each side.

| Side | Grant list (each table) | md5 | Source |
|---|---|---|---|
| R3 baseline | `anon`, `authenticated`, `service_role` each: `DELETE`, `INSERT`, `MAINTAIN`, `REFERENCES`, `SELECT`, `TRIGGER`, `TRUNCATE`, `UPDATE`. No grant option; `PUBLIC` none | `5f2f532e0401b04a7aedca2cae39f0b8` | Read directly from the local R1 stack's `relacl` with R3's expression |
| R3 hosted, **candidate** | `anon`, `authenticated` each: `DELETE`, `INSERT`, `SELECT`, `UPDATE`. `service_role`: all eight. No grant option; `PUBLIC` none | `041cf8e8f22f867a6977a74526c67d7f` | **Offline search; not read from hosted** |

The exact strings, which reproduce both md5s with `printf %s '<list>' | md5sum`:

```text
baseline:  anon:DELETE,anon:INSERT,anon:MAINTAIN,anon:REFERENCES,anon:SELECT,anon:TRIGGER,anon:TRUNCATE,anon:UPDATE,authenticated:DELETE,authenticated:INSERT,authenticated:MAINTAIN,authenticated:REFERENCES,authenticated:SELECT,authenticated:TRIGGER,authenticated:TRUNCATE,authenticated:UPDATE,service_role:DELETE,service_role:INSERT,service_role:MAINTAIN,service_role:REFERENCES,service_role:SELECT,service_role:TRIGGER,service_role:TRUNCATE,service_role:UPDATE
candidate: anon:DELETE,anon:INSERT,anon:SELECT,anon:UPDATE,authenticated:DELETE,authenticated:INSERT,authenticated:SELECT,authenticated:UPDATE,service_role:DELETE,service_role:INSERT,service_role:MAINTAIN,service_role:REFERENCES,service_role:SELECT,service_role:TRIGGER,service_role:TRUNCATE,service_role:UPDATE
```

**How the candidate was found** (offline; the scratch programs are not committed):
1. **125 hand-written variants.** Each role with all eight privileges, with seven (no `MAINTAIN`, as after a `GRANT ALL` made before PG17), or with none, and grant option on or off per role. **None matched hosted.** A missing `MAINTAIN` alone does not explain R3-2.
2. **An exhaustive search.** In R3's exact format, with `PUBLIC` holding nothing, each of `anon`, `authenticated` and `service_role` independently held any subset of the eight PG17 table privileges, with grant option on all or none of them: 133,432,831 lists. Exactly two matched:
   - the baseline list, which the search recovered as a check on itself;
   - the candidate above.

**What this does and does not establish:**
- An md5 match is strong evidence that the candidate is the string R3 hashed. But it is derived, not observed, and it is not a hosted read.
- If the candidate is right, hosted `anon` and `authenticated` lack `MAINTAIN`, `REFERENCES`, `TRIGGER` and `TRUNCATE` on both tables, which the local replay grants. The match says nothing about why or when.
- R3-2 **stays open** (Q7). The candidate is neither an explanation nor classed as acceptable, though it would grant clients fewer privileges than the replay does.
- R3-F (§3) is prepared to observe the grants directly.

##### R3-F local dry run (R1 stack; read-only), repeated after revision

**Revision (owner's instruction, 2026-12-13 ET), in part:** "Remove the storage.migrations probe from R3-F. Keep the two table ACL queries, grant-option flags, ACL source, and canonical hashes. Update the runbook and authorization draft for the resulting 14 data rows, and validate the expected row keys as well as the count. Treat any difference from the original hosted hash, including a return to the baseline hash, as a separate observation. R3-2 stays open." It also directs: "Keep the R3-1 evidence and raw fingerprint unchanged. Keep the scratch helpers out of the repo."

What the revision changed:
- the `storage.migrations` probe and its guard are removed, so R3-F reads `pg_class` only;
- every hash other than R3 hosted reads `CHANGED from R3 hosted`, a return to the baseline included. The first draft labelled a return to the baseline `equal to R3 baseline, not R3 hosted`;
- the `grant_option` list is ordered in collate "C";
- the runbook (§3) adds the shape check on the header, the 14 row keys and their order;
- authorization block 3 (§7) follows the revision.

The R3-1 check, `scripts/phase8-s1-r3-1-crlf-check.sql`, the fingerprint script and R3's raw outputs are unchanged. The first draft's dry run (16 lines with the probe) is superseded by the run below.

- **Stack:** before the run, `schema_migrations` `253|20261217001000`.
- **Runs** (revised blob `71a2b0dd…`, §9):
  - `supabase db query --db-url <local> -o csv`, the client the hosted run would use, with the repository's pinned CLI 2.116.0 (`--version` `2.116.0`): exit 0, twice, byte-identical (md5 `794a05bd…`), 15 lines;
  - psql with `default_transaction_read_only=on`: exit 0;
  - `scan` clean on stdout (15 lines) and on stderr (the CLI's update notice only).
- **Shape check** (§3), run on the CLI output: header ok; the 14 keys equal the expected list in order (`diff` empty).
- **Output** on the local baseline:
  - `acl_hash`: `5f2f532e0401b04a7aedca2cae39f0b8|CHANGED from R3 hosted: equal to R3 baseline`, both. This is R3's baseline value, so R3-F's hash is R3's `grants=` expression. Locally this label is expected, because the local replay is the baseline;
  - `acl_source`: `explicit relacl`, both;
  - `grant_option`: `none`, both;
  - `grants`: `PUBLIC` `none` on both tables; `anon`, `authenticated` and `service_role` each `DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE` on both.
- **Low-privilege run:** `set local role authenticated` inside a read-only transaction, rolled back. The 14 rows are identical to the `postgres` run, so the read needs no privilege beyond reading `pg_class`.
- **Literal ACLs**, in a scratch copy with the catalog source replaced by literal `aclitem[]` values, SELECT only. Each case returned 14 rows:

  | Literal ACL | `acl_hash` result |
  |---|---|
  | The candidate, plus an owner entry | `041cf8e8…|equal to R3 hosted`, with the candidate lists. The owner entry is excluded |
  | The baseline list (a return to the baseline) | `5f2f532e…|CHANGED from R3 hosted: equal to R3 baseline` |
  | `service_role` with grant options | `CHANGED from R3 hosted: equal to neither R3 value`, with `grant_option` `service_role` |
  | `PUBLIC` `SELECT` added | `CHANGED from R3 hosted: equal to neither R3 value` |
  | NULL `relacl` | `-|CHANGED from R3 hosted: equal to neither R3 value`, with `owner default` and every grantee `none` |

- **Stack after:** unchanged, `253|20261217001000`, `ALL` `51dd014a…`.
- **Deviations:**
  - The first revised run errored: `ORDER BY ... collate "C"` inside a `DISTINCT` aggregate is invalid. The CLI exited 1 with empty stdout, the filter refused the empty input, and the shape check failed with all 14 keys missing. That is the intended refusal. The aggregate was rewritten as an ordered aggregate over a `DISTINCT` subquery before the recorded runs.
  - In the first draft, `npx` in the fresh worktree resolved the global CLI 2.111.0. Every recorded run here used the repository's 2.116.0 binary from the main checkout's `node_modules`. For the hosted run, R0 requires 2.116.0.

### R3-F (hosted, once)

**Authorization** (the owner, 2026-12-13 ET, verbatim):
> I authorize Phase 8 S1 read R3-F only, once on December 13, 2026 ET, against the verified production Supabase project mercurius-marketplace.
>
> Confirm merge-commit CI run 49139965744 passed on 9c4e1c1 and the migration files still match the pinned baseline at 2fdf8a8. Use Supabase CLI 2.116.0 and the reviewed R3-F SQL from commit 8a1cff351688fabb66bc2b39f119157a3c7e4565. Verify its §9 blob and preserve my unrelated checkout edits.
>
> Follow the runbook's scan and output checks, including the expected header and 14 row keys. Record only permitted results in §8. Treat any hash different from the original hosted hash, including a return to the baseline hash, as a new observation. Keep R3-2 open for review.
>
> If a preflight check fails or the date expires, stop and report back. This authorizes no retry, additional hosted read, write, reset, merge, deployment, or activation.

**R0 for R3-F** (2026-12-13 ET, 12:28 to 12:50 EST, before the read):

| Check | Observation |
|---|---|
| Date | 2026-12-13 12:28 EST at the start, 12:50 EST at the last check: inside the authorization's date |
| Current `main` | `git fetch origin`: `origin/main` is `9c4e1c1e04770d0e1bf7d1fcc1d2c838d30f63e9` (#295 merge; parents `3bd17ba` and `8a1cff3`), at the first check and again just before the read |
| `main` CI | Run 49139965744, push, on `9c4e1c1`: in progress at the first check; then **success**, attempt 1, six jobs (backend, lifecycle, application, browser 1–3), completed 17:48:56Z |
| Migration baseline | `git diff --name-only 2fdf8a8 origin/main -- supabase/migrations`: empty, at the first check and again just before the read. `git diff --stat 2fdf8a8 8a1cff3 -- supabase/migrations`: empty. `origin/main` has 253 files, latest `20261217001000` |
| `<script-commit>` | The S1 worktree `HEAD` is `8a1cff351688fabb66bc2b39f119157a3c7e4565`; `git status --porcelain scripts/` is empty |
| §9 blob | `scripts/phase8-s1-r3f-storage-grants.sql`: `71a2b0dd84f9ccca92c56245707ffe86cbb12c3d` at `8a1cff3`, on `origin/main` `9c4e1c1` and on disk, equal to §9. The other seven §9 blobs (including the filter, `8f75cd6f…`) also match on disk |
| CLI | `npx supabase --version` in the main checkout: `2.116.0` (the repository's pinned dev dependency in `node_modules`) |
| Linked project | Checked from local files only, with no Management API call. The main checkout's `supabase/.temp/project-ref` equals `linked-project.json`'s `ref` (name `mercurius-marketplace`) and the host of the Supabase URL in `.env.local`. The ref is not recorded |
| Owner edits | The main checkout's two uncommitted edits (`governance/POSTHOG-ANALYTICS.md`, `governance/TRACEABILITY.md`) were not touched: no branch switch, stash, commit or reset. This record was edited in a separate worktree from `origin/main` `9c4e1c1` |

**Command**, from the main checkout (only as the working directory for the link), with the absolute script path into the S1 worktree at `8a1cff3`: `npx supabase db query --linked -o csv -f <S1 worktree>/scripts/phase8-s1-r3f-storage-grants.sql > .phase5-local/phase8-s1/hosted-r3f.csv`. Started 2026-12-13T17:50:47Z (12:50:47 EST), exit 0, 15 lines, 852 bytes. It ran once. No other hosted command ran.

**Checks before any value was read:**
- `scan`: exit 0 (clean) on the output, and on the stderr file, which holds only the CLI's login and update notices;
- shape check (§3), exactly as written: header check exit 0; key check exit 0 (the 14 keys equal the expected list, in order).

**Output** (header and the 14 data rows verbatim; md5 of the file `f4d5635f6e8678e199e2564501669a03`):

```text
kind,object,value
acl_hash,storage.buckets,041cf8e8f22f867a6977a74526c67d7f|equal to R3 hosted
acl_hash,storage.objects,041cf8e8f22f867a6977a74526c67d7f|equal to R3 hosted
acl_source,storage.buckets,explicit relacl
acl_source,storage.objects,explicit relacl
grant_option,storage.buckets,none
grant_option,storage.objects,none
grants,storage.buckets PUBLIC,none
grants,storage.buckets anon,"DELETE,INSERT,SELECT,UPDATE"
grants,storage.buckets authenticated,"DELETE,INSERT,SELECT,UPDATE"
grants,storage.buckets service_role,"DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE"
grants,storage.objects PUBLIC,none
grants,storage.objects anon,"DELETE,INSERT,SELECT,UPDATE"
grants,storage.objects authenticated,"DELETE,INSERT,SELECT,UPDATE"
grants,storage.objects service_role,"DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE"
```

**Comparison** with §3's expected values and with R3:

| Row | Hosted (2026-12-13 ET) | Result |
|---|---|---|
| `acl_hash`, each table | `041cf8e8f22f867a6977a74526c67d7f|equal to R3 hosted` | **Equal to the original R3 hosted hash.** Not a `CHANGED` observation |
| `acl_source`, each table | `explicit relacl` | As expected; not `owner default` |
| `grant_option`, each table | `none` | As expected; no grant option |
| `grants` `PUBLIC`, each table | `none` | As expected; no `PUBLIC` grant |
| `grants` `anon`, `authenticated`, each table | `DELETE,INSERT,SELECT,UPDATE` | Equal to the offline candidate |
| `grants` `service_role`, each table | `DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE` | Equal to the offline candidate |

**Reading (R3-2 stays open):**
- The offline candidate (§8, R3-2) is **confirmed by direct read**: hosted `anon` and `authenticated` hold `DELETE`, `INSERT`, `SELECT` and `UPDATE` on `storage.buckets` and `storage.objects`, and lack `MAINTAIN`, `REFERENCES`, `TRIGGER` and `TRUNCATE`, which the local replay grants. `service_role` holds all eight on both sides.
- Both hashes equal R3's hosted value, so the direct grants are **unchanged since R3** (2026-12-12 ET). No `CHANGED`, `PUBLIC` grant, grant option or owner default was observed, so no new observation is recorded.
- This establishes **what** differs, not why or when. Only direct ACL entries were read, not grants through role membership. **R3-2 stays open for Codex review** (Q7); the difference is not classed as acceptable, and nothing was changed. R3's rows, the candidate table and the local dry run above are unchanged.

### R5 (hosted, names only)

**Authorization** (the owner, 2026-12-13 ET, verbatim):
> I authorize Phase 8 S1 R5 only, on December 13, 2026 ET. Run each names-only listing once: Supabase Edge secrets for the verified production project, Vercel production/preview/development for mercurius-projects/mercurius-marketplace-next, and GitHub Actions repository secrets and variables for Jcoley-Mercurius/mercurius-marketplace-next.
>
> Verify current main and exact-commit CI before starting. At the last check, main was f2d2c49 and CI run 49160919967 was still running. Follow the S1 runbook's pinned filter, target checks, and Vercel scratch-link preflight. Preserve my unrelated checkout edits. Stop per the runbook if a target, version, or output check fails.
>
> Record names and expected-but-missing names by source in §8. Keep values, fragments, and digests out of the record. Keep R3-2 open. This authorizes R5 only.

**R0 for R5** (2026-12-13 ET, 15:42 to 16:04 EST, before the first listing):

| Check | Observation |
|---|---|
| Date | 2026-12-13 15:42 EST at the start, 16:04 EST at the last check: inside the authorization's date |
| Current `main` | `git fetch origin`: `origin/main` is `f2d2c4944d2ad278f97144e9ddd3621f08d64e22` (#297 merge), at the first check and again just before the first listing |
| `main` CI | Run 49160919967, push, on `f2d2c49`: in progress at the first check (backend job only); then **success**, attempt 1, six jobs (backend, lifecycle, application, browser 1–3), completed 21:04:02Z. No listing started before it passed |
| Migration baseline | `git diff --name-only 2fdf8a8 origin/main -- supabase/migrations`: empty, at the first check and again just before the first listing |
| `<script-commit>` | The S1 worktree `HEAD` is `b8fb5d1b139f5e02ea2adcf72d63aa592a26d308` (the filter's reviewed commit, as for R4 and R7); `git status --porcelain scripts/` is empty |
| §9 blobs | The six original §9 blobs match on disk at `b8fb5d1` and on `origin/main` `f2d2c49`, including the filter `8f75cd6f563b606770632dfa2dad1e5dc29edf78` |
| Filter tests (offline) | `npx vitest run scripts/phase8-s1-filter.test.mjs` at `b8fb5d1`: 144 of 144 pass |
| Linked project | Checked from local files only, with no Management API call. The main checkout's `supabase/.temp/project-ref` equals `linked-project.json`'s `ref` and the host of the Supabase URL in `.env.local`. The ref was passed to the filter and not printed. It is not recorded |
| CLI version | Checked by the filter before the Supabase listing (`supabase@2.116.0`): passed (the refusal below is the parser's exit 2, not the version check's exit 4) |
| GitHub target | `GH_HOST` unset; `gh` authenticated to `github.com`. Both listings name `--repo Jcoley-Mercurius/mercurius-marketplace-next` |
| Vercel overrides | `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `NOW_ORG_ID`, `NOW_PROJECT_ID`: none set in the shell |
| Vercel scratch link | **Not prepared.** No owner-prepared scratch directory had been supplied when the other listings ran; see Vercel below |
| Expected names (offline, `origin/main`) | No workflow under `.github/` references `secrets.` or `vars.`. `Deno.env.get` in `supabase/functions/` reads exactly the 14 names in §3 R5. `.env.example` lists 29 names. *(Correction, 2026-12-13 ET, offline: the 14 were found by literal calls only. Four more names are read through helpers; see the Q10 finding in §3 R5. They were added to the reviewed list after PR #302 merged, making 18.)* |
| Owner edits | The main checkout's two uncommitted edits (`governance/POSTHOG-ANALYTICS.md`, `governance/TRACEABILITY.md`) were not touched: no branch switch, stash, commit or reset. This record was edited in a separate worktree from `origin/main` `f2d2c49` |

**Supabase Edge secrets: refused by the filter (exit 2); no names recorded.**
- Command, once, from the main checkout: `node <S1 worktree>/scripts/phase8-s1-filter.mjs secret-names --project-ref <ref>`. Started just after the last R0 check at 16:04:23 EST (21:04Z); the exact start time was not captured.
- Filter output, its only line: `phase8-s1-filter: malformed secret 1 name; nothing from the command's output was printed`. Exit 2. No metadata line was printed. At `b8fb5d1` the filter prints a metadata line (exit status, byte and line counts, error class) only when the version check or the listing command fails (exit 4, `failureMetadata`). A parser refusal (exit 2) prints its one-line reason only. §3's common stop condition names both exits in one sentence, so its "metadata line" applies to exit 4 only. Recorded as a wording point, not a filter fault.
- Meaning, from the filter source at `b8fb5d1` (offline): the CLI's output parsed as a JSON array; the first entry, in the CLI's order, is an object with a string `value` field (presence only), and its `name` field **exists but failed type or format validation**: it is not a string, or it does not match `^[A-Z][A-Z0-9_]*$`. An absent field would have been refused as `missing secret 1 name`. Which of the two, and which secret, is not known: nothing from the output was shown.
- Per §3, the read stopped. It was not retried, and the filter was not changed. **Names present, names missing and unused names for this source are not observed.** The 14 expected names are neither confirmed nor shown missing.

**GitHub Actions, repository `Jcoley-Mercurius/mercurius-marketplace-next`:**
- `gh secret list --repo Jcoley-Mercurius/mercurius-marketplace-next --app actions --json name --jq '.[].name'`: exit 0, no names. **Repository Actions secrets = 0.**
- `gh variable list --repo Jcoley-Mercurius/mercurius-marketplace-next --json name --jq '.[].name'`: exit 0, no names. **Repository Actions variables = 0.**
- Each ran once. Expected: none (no workflow references `secrets.` or `vars.`). Expected but missing: none. Present but unused: none. Environment-level and organization-level secrets and variables were not listed (stated limit).

**Vercel `mercurius-projects/mercurius-marketplace-next`: not run.** §3 R5 and the §7 wording require a scratch link the owner prepares by hand from the dashboard ids. None had been supplied, so no Vercel command ran and the link check has not run.

**Names cannot show values:** a name's presence does not show its value, whether the value is correct, or whether a feature it gates is armed. No value, value fragment or digest was read into this record.

### R5 Supabase Edge secret names, retry (hosted, names only)

**Authorization** (the owner, 2026-12-14 ET, verbatim):
> I authorize one Phase 8 S1 R5 Supabase Edge secret-name retry on December 14, 2026 ET, against the verified production mercurius-marketplace project.
>
> Codex cleared the 18-name filter at 9509a952edb60f92e42858994b070276254ee687. Verify the §9 filter blob 2800443231acab7785c611f86f3798b3f2ce652a, confirm CI run 49369479707 passed on 356b488, and follow the runbook preflight with Supabase CLI 2.116.0.
>
> Record allowed names, aggregate counts, and expected-but-missing names in §8. Record the three invitation settings as present or absent separately from required names. If the filter refuses or the authorization window expires, stop and report back.
>
> Preserve my unrelated checkout edits. This covers the single Supabase retry only. Vercel remains separate, GitHub Actions is complete, and R3-2 stays open.

Codex's clearance of Q10 at `9509a95` is recorded as the owner relayed it.

**R0 for the retry** (2026-12-14 ET, 14:15 to 14:41 EST, before the listing):

| Check | Observation |
|---|---|
| Date | 2026-12-14 14:15 EST at the first check, 14:41 EST just before the listing: inside the authorization's date |
| Current `main` | `git fetch origin`: `origin/main` is `356b488a3ad0ed319a9a5870d595fbdb88826690` (#303 merge, PR head `9509a95`), at the first check and again just before the listing |
| `main` CI | Run 49369479707, push, on `356b488`: in progress at the first check (backend job only); then **success**, attempt 1, six jobs (backend, lifecycle, application, browser 1–3), completed 19:41:00Z. The listing did not start before it passed |
| Migration baseline | `git diff --name-only 2fdf8a8 origin/main -- supabase/migrations`: empty, at the first check and again just before the listing |
| `<filter-commit>` | The worktree used for the filter is at `9509a952edb60f92e42858994b070276254ee687`; `git status --porcelain` is empty. `9509a95` is an ancestor of `origin/main` |
| §9 blobs | Filter `2800443231acab7785c611f86f3798b3f2ce652a` and test `8fffbdffc4d53b3ff4b8f4b40d9359da6d7514a5` match the Q10 18-name rows, on disk at `9509a95` and on `origin/main` `356b488`. The four SQL and mutation-check blobs match the original §9 rows |
| Filter tests (offline) | `npx vitest run scripts/phase8-s1-filter.test.mjs` at `9509a95`: 195 of 195 pass |
| Linked project | Checked from local files only, with no Management API call. The main checkout's `supabase/.temp/project-ref` equals `linked-project.json`'s `ref` (project name `mercurius-marketplace`) and the host of the Supabase URL in `.env.local`. The ref was passed to the filter and not printed. It is not recorded |
| CLI version | The repository's CLI reports `2.116.0`. The filter checked `supabase@2.116.0` itself before the listing: passed (exit 0) |
| Owner edits | The main checkout's two uncommitted edits (`governance/POSTHOG-ANALYTICS.md`, `governance/TRACEABILITY.md`) were not touched: no branch switch, stash, commit or reset. This record was edited in a separate worktree from `origin/main` `356b488` |

**Command**, from the main checkout: `node <filter worktree at 9509a95>/scripts/phase8-s1-filter.mjs secret-names --project-ref <ref>`.
- **Run 1** (this record's session): start 2026-12-14T19:41:37Z (14:41:37 EST), end 19:42:02Z, exit 0.
- **Run 2** (a second agent session working from the same owner authorization, reported by that session after the fact): the same command, from the main checkout with the same filter worktree (`HEAD` `9509a95`), start 19:41:38Z, ended by 19:42:02Z, exit 0. That session's own preflight: first check 14:21 EST; CI run 49369479707 success before the start; filter worktree at `9509a95` with blob `28004432…`; tests 195/195; link checked from local files only. It made no change to this record.
- **The authorization covered one listing; two ran, one second apart (Deviations).** Neither session retried. The output below is run 1's. The second session reports that run 2's was identical: the same status line, the same `withheld:` counts and the same 12 names. Run 2's output was not seen by this record's session. Both runs are recorded here at the owner's instruction, relayed by the second session: "Let the other session record both runs in §8".

**Filter output, verbatim** (the filter prints only reviewed names and counts):
```
listing: status=partial printed=12 withheld=5 entries=17 reviewed_names=18
withheld: categories=unreviewed:4,whitespace:1 (counted only; no withheld name, value, digest or position is printed)
BETA_ACCESS_CODE
BETA_TOKEN_SECRET
JOB_WORKER_SECRET
MERCURIUS_INVITATION_MODE
MERCURIUS_INVITATION_PROJECT_REF
MERCURIUS_INVITATION_SITE_ORIGIN
SITE_URL
STRIPE_SECRET_KEY
STRIPE_WEBHOOK_SECRET
SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
SUPABASE_URL
names_only=true (a name's presence does not show its value or whether the feature it gates is armed)
```

**Aggregate counts:** 17 entries; 12 printed (reviewed names present); 5 withheld: 4 `unreviewed` (match `^[A-Z][A-Z0-9_]*$` but are not reviewed names), 1 `whitespace` (contains whitespace).

**Expected names (15): 9 present, 6 missing.**
- Present: `BETA_ACCESS_CODE`, `BETA_TOKEN_SECRET`, `JOB_WORKER_SECRET`, `SITE_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`.
- **Expected but missing (as exact names):** `JOB_LIFECYCLE_ENABLED`, `LOVABLE_API_KEY`, `MERCURIUS_MONEY_MODE`, `RESEND_API_KEY`, `TEAM_NOTIFICATION_EMAIL`, `TEAM_NOTIFICATION_FROM`.

**Conditional invitation settings (3), recorded separately and not counted as missing:**
- `MERCURIUS_INVITATION_MODE`: present.
- `MERCURIUS_INVITATION_PROJECT_REF`: present.
- `MERCURIUS_INVITATION_SITE_ORIGIN`: present.

Presence shows neither the mode's value nor that invitation dispatch is armed (§3 R5). Neither the delivery mode nor the money mode is inferred from these names or from `MERCURIUS_MONEY_MODE`'s absence.

**Limits of a partial listing (§3 R5):**
- The five withheld entries are not identified. No other read, flag or tool was used to identify them.
- "Missing" means absent **as an exact name**. A withheld entry could be a variant of a missing name (for example, one with whitespace). The listing cannot show this, so none of the six is confirmed absent in every form.
- Names present but unused by code: none among the printed names, since every reviewed name is read by function code. Whether any withheld entry is unused is not observable.
- The refusal of 2026-12-13 ET (`malformed secret 1 name` at `b8fb5d1`, whose pattern was `^[A-Z][A-Z0-9_]*$`) is consistent with these counts. If the set has not changed since then, the `whitespace` entry is the only one that fails that pattern. This was not checked further.

**Names cannot show values:** no value, value fragment or digest was read into this record.

### R5 Vercel names only, block 5 (2026-12-14 ET): not run

**Authorization** (the owner, 2026-12-14 ET, verbatim):
> I authorize Phase 8 S1 R5 Vercel names-only listings on December 14, 2026 ET for mercurius-projects/mercurius-marketplace-next, once each for production, preview, and development. Use one Claude session, the reviewed b8fb5d1 filter, Vercel CLI 69.1.0, and my prepared scratch link.
>
> Verify current main and exact-commit CI, then follow §7 block 5 and the runbook target checks. Record the permitted names and expected-but-missing names in §8. Stop all Vercel listings if the scratch link or target fails verification.
>
> Reuse the Supabase and GitHub Actions results already recorded. After the Vercel read, prepare a repository-only handoff for Codex covering the remaining S0/S1 findings and the proposed S2 scope. This authorizes the Vercel reads only, with no production changes or activation.

**R0 for block 5** (2026-12-14 ET, from 17:16 EST, before any Vercel command):

| Check | Observation |
|---|---|
| Date | 2026-12-14 17:16 EST at the first check: inside the authorization's date |
| Current `main` | `git fetch origin`: `origin/main` is `777cbbc9fc573c8c6ef53c600cbfc811f7696197` (#304 merge, the Supabase retry record), at 17:16 and again at 17:21 EST |
| `main` CI | Run 49406140673, push, on `777cbbc`, attempt 1: in progress (backend job only) at 17:16 and 17:21 EST. Then **success**, attempt 1, six jobs (backend, lifecycle, application, browser 1–3), completed 22:42:12Z (17:42 EST). No Vercel command would have started before it passed; in the event, none ran (scratch link below) |
| Migration baseline | `git diff --name-only 2fdf8a8 origin/main -- supabase/migrations`: empty |
| `<filter-commit>` | `b8fb5d1b139f5e02ea2adcf72d63aa592a26d308`, as authorized. The S1 worktree used for R4, R7 and R2/R3 is at that commit; `git status --porcelain` is empty; `b8fb5d1` is an ancestor of `origin/main` |
| §9 blobs | The six original §9 blobs match on disk at `b8fb5d1`, including the filter `8f75cd6f563b606770632dfa2dad1e5dc29edf78` |
| `env-names` unchanged since `b8fb5d1` | `git diff b8fb5d1 origin/main -- scripts/phase8-s1-filter.mjs` has three hunks: the usage comment, the scan helpers and the secret-names parser. None touches the link check, the Vercel command builder or the Vercel listing parser |
| Filter tests (offline) | `npx vitest run scripts/phase8-s1-filter.test.mjs` at `b8fb5d1`: 144 of 144 pass |
| Vercel overrides | `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `NOW_ORG_ID`, `NOW_PROJECT_ID`: none set in the shell |
| One session | The other agent sessions on this machine were listed at 17:16 EST: all idle, none working on these listings. Only this record's session acted on block 5 |
| Scratch link | **Not prepared.** Block 5 has the owner give the directory, team id and project id at run time. They were not in the authorization. A search by path (no file contents read) found no scratch `.vercel` link under `/tmp` or the home directory, only other projects' folders. Asked for the three values, the owner answered "Not prepared yet" (between 17:17 and 17:21 EST) |
| Vercel CLI version | Not checked. The filter checks `vercel@69.1.0` only after the link check, so no Vercel command ran |
| Owner edits | The main checkout's two uncommitted edits (`governance/POSTHOG-ANALYTICS.md`, `governance/TRACEABILITY.md`) were not touched. This record was edited in a separate worktree from `origin/main` `777cbbc` |

**Result: not run.** With no scratch link, the authorization's stop rule applied to all three listings before the link check ("Stop all Vercel listings if the scratch link or target fails verification"). No Vercel command ran, and no name, value or fragment was read. **Names per environment, expected-but-missing names and "link check passed" remain unobserved.** The authorization is dated December 14, 2026 ET. If the owner supplies a prepared link before that date ends, the listings can still run under it. After that date, block 5 needs a fresh date.

### Deviations

- None from the R4 or R7 procedure. Each read ran once, through the filter, with exit 0; no refusal and no retry.
- The gap table is computed from printed times. It is not a filter output line; it exists because the filter's two-decimal rounding hides a sub-minute excess.
- **R1, authorization date:** the authorization arrived with its date unfilled. The reset waited for the owner's answer (December 12, 2026 ET).
- **R1, CLI path:** `scripts/phase5-db.sh` puts `.phase5-local/tools-linux/node_modules/.bin` on its `PATH` and then requires `supabase --version` to be `2.116.0`. A fresh worktree has no such directory. In the main checkout, `.phase5-local/tools-linux` is a dangling link to another worktree. Either way the global CLI (`2.111.0`) is found, and the script exits 1 at its version check before doing anything. To proceed, the `2fdf8a8` worktree's git-ignored `.phase5-local/tools-linux/node_modules` was linked to the main checkout's `node_modules` (the repository's pinned `supabase` 2.116.0). Then the version check passed. No tracked file changed. §3 R1's replay step does not mention this. It is a procedure gap for Codex, not a change to the baseline.
- **R1, §10 indicative values:** §10 describes the earlier local stack as `250|20261214001000`, "three behind `main`", yet its fingerprint `ALL` (`51dd014a…`, 1,195 objects) equals this exact replay of 253 migrations. Its indicative readback values also equal the replay's. The three later migrations add private tables and functions and replace `public.admin_decide_dispute`, all of which the fingerprint covers (they appear in the baseline). The likely explanation is that those migrations' objects had been applied to the old stack outside `schema_migrations`. This cannot be checked now, because the reset replaced that stack. §10 is unchanged. Its values stay indicative only, and the baseline is this R1 replay.
- **R1, `main` moved:** `main` is `5f0763d`, not `2fdf8a8`. The commits in between (#291, #292) touch no migration, so per R0 step 2 this is recorded, not a stop.
- **R2/R3, authorization date:** the first authorization named December 13 ET and arrived on December 12 ET, so nothing ran under it. A background wait for December 13 was started, then cancelled at the owner's instruction when the December 12 authorization replaced the first one. Both reads ran on December 12 ET (03:20Z December 13).
- **R2/R3, link check:** the production link was verified from local files: the project-ref, `linked-project.json` and the `.env.local` URL host. No Management API call was made to confirm it, since none was authorized.
- **R2/R3, extra scan:** `scan` was also run on the two stderr files before they were read (CLI notices only). The runbook names only the SQL outputs.
- **R2/R3, no other deviation:** each read ran once with exit 0, from `<script-commit>` with matching blobs, against the reused R1 baseline. No retry and no edited SQL.
- **R3-F, CI wait:** at the first check, `main` CI run 49139965744 on `9c4e1c1` was still in progress. The read waited until it completed with success; the date, `origin/main` and the migration diff were checked again just before the read.
- **R3-F, extra scan:** as for R2/R3, `scan` was also run on the stderr file before it was read (CLI notices only).
- **R3-F, no other deviation:** the read ran once with exit 0, from `8a1cff3` with the §9 blob. No retry and no edited SQL.
- **R5, CI wait:** at the first check, `main` CI run 49160919967 on `f2d2c49` was still in progress. No listing started until it completed with success; `origin/main` and the migration diff were checked again just before the first listing.
- **R5, Supabase refusal:** the filter refused the secret listing (exit 2, "malformed secret 1 name": the name field exists but failed type or format validation). The read stopped; no retry, no filter change. Why a name fails the filter's pattern is open for Codex review. Resolving it needs a reviewed filter change or a reviewed explanation, and a separate authorization to list again.
- **R5, Vercel not run:** the owner-prepared scratch link had not been supplied. The three Vercel listings did not run.
- **R5 Supabase retry, CI wait:** at the first check, `main` CI run 49369479707 on `356b488` was still in progress. The listing did not start until the run completed with success. `origin/main`, the migration diff and the time were checked again just before the listing.
- **R5 Supabase retry, duplicate listing:** two agent sessions each acted on the same owner authorization of one listing and ran it once, at 19:41:37Z and 19:41:38Z. Neither session knew of the other's run until afterwards. So two read-only listings ran where one was authorized. The second session reported its run and identical output to this session and to the owner. Both listings are read-only names listings through the same filter, so nothing was written and no value or digest was printed. The authorization's "single retry" was still exceeded. Recorded for the owner and Codex. A process point: one owner authorization should go to one agent session.
- **R5 Supabase retry, otherwise:** each listing ran from `9509a95` with matching §9 blobs and exited 0 with `status=partial`, which is not a stop under §3. Neither was a retry, and the filter was not changed.
- **R5 Vercel, block 5 (2026-12-14 ET), not run:** the authorization referred to a prepared scratch link, but none had been prepared (the owner's answer). No Vercel command ran. The handoff it asked for "after the Vercel read" was prepared anyway, with Vercel marked not run ([S0/S1 handoff](PHASE-8-S0-S1-CODEX-HANDOFF.md)).

### Still to fill in after separate authorization

Not run:
- R0 checks for the hosted read R6 (R5's are recorded above);
- R2b (owner-only), and Josh's private comparison of the R2 and R2b snapshot labels: record "matched" or "differed" only;
- explaining R3-2: R3-F has run once (2026-12-13 ET, [R3-F](#r3-f-hosted-once) above) and observed the grants directly; **R3-2 stays open for Codex review**. R3-1 is explained by Codex's disposition and needs no hosted read (§8);
- R5: the three Vercel listings (not run on 2026-12-13 or 2026-12-14 ET: no owner-prepared scratch link either time; wording in §7 block 5; for Vercel, "link check passed" without the ids). **GitHub Actions R5 is complete** (0 secrets and 0 variables, recorded above) and is not run again. **The Supabase Edge secret names ran on 2026-12-14 ET (`status=partial`, recorded above; two identical listings where one was authorized, see Deviations)** and are not run again. The six expected-but-missing names and the five withheld entries are open for Codex and the owner;
- R6 output;
- the dashboard's PITR add-on billing status (R7; the plan is recorded as Pro, owner-verified);
- the owner's AG-1 decision, verbatim without the label;
- deviations.

## 9. Script blobs (checked at R0)

`git hash-object` must match before any hosted run. If review changes a script, this table is updated in the same commit. This revision changes the filter and its test only; the four other blobs are unchanged from `f5bbd5a`. The mutation check and the filter test are local only; they are listed so the reviewed evidence can be reproduced.

| Script | Blob |
|---|---|
| `scripts/phase8-s1-admin-identify.owner-only.sql` | `e45ad700090bef261760dac817692a4fbb2886fe` |
| `scripts/phase8-s1-filter.mjs` | `8f75cd6f563b606770632dfa2dad1e5dc29edf78` |
| `scripts/phase8-s1-filter.test.mjs` | `2a2141b790532f5baca0b4b908e244cf6a4a90e2` |
| `scripts/phase8-s1-fingerprint-mutation-check.mjs` | `d915f4da042bdf94aeed5889dd828a9b63081378` |
| `scripts/phase8-s1-schema-fingerprint.sql` | `63127b8fe0c68215cb70a2b1f8e4366dd941be9d` |
| `scripts/phase8-s1-security-readback.sql` | `b245788e4827d88fdb2e903dc54dd1ab490bc900` |

**Added 2026-12-13 ET (R3 follow-up).** The six blobs above are unchanged. R3-F's blob is checked at its own R0. The CRLF check is local only and listed for reproduction.

| Script | Blob |
|---|---|
| `scripts/phase8-s1-r3f-storage-grants.sql` | `71a2b0dd84f9ccca92c56245707ffe86cbb12c3d` (revised; the first draft was `840a3cb3…`) |
| `scripts/phase8-s1-r3-1-crlf-check.sql` | `727bb7b7c88f3e0604747674f6a382ce80dab900` |

**Proposed 2026-12-13 ET (R5 secret-name diagnostics; Codex review pending).** If cleared, these two replace the filter and test rows above for any later listing. Until then the reviewed filter is `8f75cd6f…` at `b8fb5d1`. The SQL scripts and the mutation check are unchanged.

| Script | Blob |
|---|---|
| `scripts/phase8-s1-filter.mjs` | `333b33313074b5d74c4b6d017871cd4d92f02230` (proposed) |
| `scripts/phase8-s1-filter.test.mjs` | `258d819c324c827e8f4321006ec62ea0a2f32448` (proposed) |

PR #299 merged these two blobs as `main` `431ae72` (checked 2026-12-13 ET).

**Proposed 2026-12-13 ET (Q10, revised to reviewed names only; Codex review pending).** The first draft's blobs (PR #301, `e15d8ad`: filter `3af36168…`, test `b140fc81…`) are superseded.
- If Codex clears Q10, these two replace the rows above for the block 4 listing. Until a clearance is relayed, the reviewed filter is `8f75cd6f…` at `b8fb5d1`.
- The `env-names` code is the same in all of these filters, so block 5 may use `b8fb5d1`.
- The SQL scripts and the mutation check are unchanged.

| Script | Blob |
|---|---|
| `scripts/phase8-s1-filter.mjs` | `4f04968a13dacec853df930b896a4db7963c1ef0` (proposed) |
| `scripts/phase8-s1-filter.test.mjs` | `e583e806e2ef06600ae861a63bfad5766166e156` (proposed) |

PR #302 merged these two blobs as `main` `2f2568c` (checked 2026-12-13 ET).

**Proposed 2026-12-13 ET (Q10 reviewed list extended to 18 names; Codex review pending).** These supersede the PR #302 blobs above.
- If Codex clears Q10 with this list, these two replace the rows above for the block 4 listing. Until a clearance is relayed, the reviewed filter is `8f75cd6f…` at `b8fb5d1`.
- `env-names` is unchanged, so block 5 may still use `b8fb5d1`.
- The SQL scripts and the mutation check are unchanged.

| Script | Blob |
|---|---|
| `scripts/phase8-s1-filter.mjs` | `2800443231acab7785c611f86f3798b3f2ce652a` (proposed) |
| `scripts/phase8-s1-filter.test.mjs` | `8fffbdffc4d53b3ff4b8f4b40d9359da6d7514a5` (proposed) |

**Proposed 2026-12-15 ET (TRACE-170: `vendor-application-notify` probes retired after G3-09; Codex review pending).** This blob supersedes the readback row above for any later R2. The other blobs are unchanged.
- **What changed:**
  - the webhook row's label and boolean, `calls vendor-application-notify` → `calls /functions/v1/` (expected still `none`);
  - the cron row's `vendor-application-notify=` field is removed (`functions_v1=` and `literal_jwt=` remain);
  - two comments.
- **Unchanged:** the R2 baseline values, since neither row had a match on the R1 replay. The `scan` patterns, the mutation check (it reads only the A1 rows from this script) and the filter are also unchanged.
- **Checked offline only**, in a throwaway `postgres:15` container with no published port, removed afterwards; no Mercurius stack or hosted read:
  - both the old and the new script pass a PL/pgSQL syntax parse, and a broken-syntax control is rejected;
  - the extracted A4 rows, on fixtures (one webhook trigger and one cron job calling `/functions/v1/vendor-application-notify`, plus one of each that does not), give the same `true`/`false` per trigger. The cron row is identical apart from the removed field.

| Script | Blob |
|---|---|
| `scripts/phase8-s1-security-readback.sql` | `a7a9a4f49983866fd7f9984c0e110a152d32a0e0` (proposed; was `b245788e…`) |

## 10. Verification done in this follow-up (local only)

### Four code-read names added to the reviewed list (2026-12-13 ET; offline only)

No hosted command ran, and the Supabase listing was not retried. All inputs are synthetic. The base is current `main` `2f2568c` (PR #302's merge).

- **PR #302 on `main`:** the filter and test blobs equal §9's proposed #302 rows (`4f04968a…`, `e583e806…`), and the test file passes 187 of 187 there.
- **Source check** (on `2f2568c`): `grep -rhoE "env(\.get)?\(\s*['\"][A-Z_0-9]+['\"]|read\(env, \"[A-Z_0-9]+\"|EdgeEnvironment\(\"[A-Z_0-9]+\"" supabase/functions --include=*.ts`, reduced to names, gives exactly 18. They are the reviewed 14, `STRIPE_WEBHOOK_SECRET`, and the three `MERCURIUS_INVITATION_*` names. The callers of `requireEdgeEnvironment` (`stripe-webhook`, `refund-invoice`, `_shared/moneyCheckoutHandler.ts`) pass only `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. `optionalEdgeEnvironment` has no caller outside `_shared/env.ts`.
- **Filter:** only `REVIEWED_SECRET_NAMES` changes, from 14 to 18 names, kept in code-unit order (the printed order). No other line of `secret-names`, `env-names` or the Vercel link check changes.
- **Filter tests** (`npx vitest run scripts/phase8-s1-filter.test.mjs`): 195 of 195 pass (187 before, plus 8). The changes:
  - the pin compares against the first 14 plus the four added names, sorted. It also checks 18 entries, unique, sorted, upper-case, frozen, and that no reviewed name trips `scan`. The status helper expects `reviewed_names=18`;
  - all 18 in the CLI's shape give `status=complete printed=18`;
  - new: the four added names with `SUPABASE_URL` give `status=complete printed=5`;
  - new: the first 14 alone, without the four, give `status=complete printed=14` (an absent reviewed name is not withheld);
  - the outside-the-list case now uses names no function reads: `SUPABASE_DB_URL`, `NEXT_PUBLIC_SITE_URL`, `VERCEL_URL`, and near-variants of the added names (`STRIPE_WEBHOOK_SECRET_OLD`, `MERCURIUS_INVITATION`). All are withheld as `unreviewed:5`;
  - new, exact matching for the added names (6 cases): lower-case, trailing-space, zero-width (`\u200b`, written as an escape), hyphen, prefix and suffix variants are withheld under their category, and the reviewed name is not printed;
  - the uppercase-credential fixture, the refusals (malformed, scan, over 256 characters, repeated) and the category cases are unchanged and pass.
- **Against PR #302's filter:** the same test file gives 37 failures and 158 passes against `main`'s filter (`4f04968a…`). Every status line now expects `reviewed_names=18`, and #302 withholds the four added names.
- **Replay** of synthetic CLI-shaped listings (first two output lines):

  | Synthetic listing | PR #302 (`2f2568c`) | This change |
  |---|---|---|
  | The four added names and `SUPABASE_URL` | `status=partial printed=1 withheld=4`, `unreviewed:4` | `status=complete printed=5 withheld=0` |
  | `STRIPE_WEBHOOK_SECRET` and `SITE_URL` | `status=partial printed=1 withheld=1`, `unreviewed:1` | `status=complete printed=2 withheld=0` |
  | Suffix variant of an added name, and `SITE_URL` | `status=partial`, `unreviewed:1` | `status=partial`, `unreviewed:1` |
  | `VERCEL_URL` (type-allowed, not read) and `SITE_URL` | `status=partial`, `unreviewed:1` | `status=partial`, `unreviewed:1` |

- **Lint and scan:** `npx eslint` on both files is clean, and the repository diff passes `scan`.
- **Owner edits:** the main checkout's two uncommitted edits were not touched. The work was done in a separate worktree from `origin/main` `2f2568c`.

### Q10 revised to reviewed names only (2026-12-13 ET; offline only)

No hosted command ran. All inputs are synthetic. The base is current `main` `292c4f7` (#300 touches no S1 file). The first draft `e15d8ad` was carried onto it unchanged (`311f517`), and the revision is the next commit.

- **Filter tests** (`npx vitest run scripts/phase8-s1-filter.test.mjs`): 187 of 187 pass. The secret-name block is rewritten:
  - `REVIEWED_SECRET_NAMES` is pinned to the 14 names in §3 R5, and frozen;
  - reviewed names only, all 14 in the CLI's shape, and an empty listing each give `status=complete`;
  - malformed responses are refused (unchanged);
  - the **upper-case credential regression fixture**: two synthetic names assembled at run time, an access-key-shaped one and a base32-shaped one. Both match `^[A-Z][A-Z0-9_]*$` and pass `scan`. They are withheld as `unreviewed:2` and never printed, also through `execute()`;
  - conforming names outside the list (`SUPABASE_DB_URL`, `STRIPE_WEBHOOK_SECRET`, `MERCURIUS_INVITATION_MODE`) are withheld as `unreviewed`;
  - exact matching: lower-case, trailing-space, trailing-newline, zero-width, Cyrillic look-alike, prefix and suffix variants of a reviewed name are withheld;
  - the character-category cases from the first draft, counting independent of input order, every entry withheld, and the status line printed before any name;
  - over 256 characters (3 cases) and code-point counting; repeated names (3 cases); the scan before withholding and before the contract checks.
- **Against earlier filters:** the same test file gives 37 failures and 150 passes against `main`'s filter (`431ae72`'s blob), and 30 failures and 157 passes against the first draft `e15d8ad`. Each failure is a reviewed-name, status-line, fixture or exact-match case; against `431ae72`, the contract cases fail too.
- **Replay** of synthetic CLI-shaped listings (the fixture name is not shown here):

  | Synthetic listing | `b8fb5d1` | `431ae72` | `e15d8ad` (draft) | Revised Q10 |
  |---|---|---|---|---|
  | Reviewed names only | exit 0, names | exit 0, names | exit 0, names | exit 0, `status=complete printed=2 withheld=0`, names |
  | Upper-case credential-shaped name | **exit 0, printed** | **exit 0, printed** | **exit 0, printed** | exit 0, `status=partial printed=1 withheld=1`, `unreviewed:1` |
  | Unreviewed conforming name (`STRIPE_WEBHOOK_SECRET`) | exit 0, printed | exit 0, printed | exit 0, printed | exit 0, `status=partial`, `unreviewed:1` |
  | Lower-case variant of a reviewed name | exit 2 | exit 2, `lowercase:1` | exit 0, `partial`, `lowercase:1` | exit 0, `status=partial`, `lowercase:1` |
  | Empty listing | `secrets=0 (empty listing)` | the same | the same | `status=complete printed=0 withheld=0 entries=0 … (empty listing)` |
  | Non-string name | exit 2 | exit 2 | exit 2 | exit 2 |
  | Name over 256 characters | **exit 0, printed** | exit 2 | exit 2, `over_256=1` | exit 2, `over_256=1` |
  | Repeated name | **exit 0, printed twice** | **exit 0, printed twice** | exit 2 | exit 2 |
  | Address-shaped name | exit 2 | exit 3 | exit 3 | exit 3 |

- **Lint, scan and source:** `npx eslint` on both files is clean, and the repository diff passes `scan`. The new test lines write non-ASCII inputs as `\u` escapes, with no raw invisible characters.
- **Code-read names:** the finding in §3 R5 comes from `grep -rhoE 'Deno\.env\.get\(\s*[^)]*\)' supabase/functions/`, which shows two dynamic `Deno.env.get(name)` calls. Their callers were traced to `_shared/env.ts` and `vendor-invite/delivery.ts`.
- **Owner edits:** the main checkout's two uncommitted edits were not touched; the work was done in the separate worktree.

### Q10 withhold-and-count, first draft (2026-12-13 ET; offline only; superseded by the revision above)

No hosted command ran. The production listing was not retried. All inputs are synthetic. The base is `main` `431ae72`.

- **Contract, rechecked:** Supabase CLI public source at tag `v2.116.0`, read through the GitHub API.
  - `openapi.json`, `SecretResponse`: `name` and `value` are required strings, and `updated_at` is an optional string. No pattern or length is set.
  - `CreateSecretBody`: `name` has `maxLength` 256 and pattern `^(?!SUPABASE_).*`, with no `minLength`. So an empty name is contract-valid; Q10 withholds it as `empty`.
  - `list.handler.ts`: `-o json` prints `encodeGoJson(sortSecrets(response))`, sorted with JavaScript `<` on `name`, with alphabetical keys and Go escapes. This is the shape recorded for #299.
- **Review of PR #299 at `431ae72`:**
  - Its two blobs match §9's proposed rows, and its tests pass 168 of 168.
  - Between `b8fb5d1` and `431ae72`, the filter diff touches only secret-name code: `env-names` and the link check are unchanged.
  - Two points, both addressed in Q10:
    1. It counted length in UTF-16 code units, while the contract's `maxLength` counts code points. Only names with astral characters are affected. Q10 counts code points.
    2. A repeated name was printed twice, at `b8fb5d1` as well. Q10 refuses the listing.
- **Filter tests** (`npx vitest run scripts/phase8-s1-filter.test.mjs`): 180 of 180 pass. #299's format-refusal cases are replaced by these:
  - withholding, one case per category (including a newline name), with the conforming names printed and the partial label;
  - counting across entries in a fixed category order, the same whatever the input order, with no position;
  - every name withheld (`printed=0`);
  - a fully conforming listing unchanged and unlabelled;
  - the label printed before every name;
  - over 256 characters refused: upper-case, lower-case and astral names;
  - code-point counting: 256 `X` printed; 256 astral characters (512 code units) withheld, not refused;
  - repeated names refused: conforming, withheld, and three times;
  - the scan before withholding, and before the contract checks (exit 3);
  - a partial listing and a contract refusal through `execute()` with a fake spawn.
- **Against `431ae72`:** the same test file run against `main`'s filter gives 26 failures and 154 passes. The 26 are exactly the new withhold, partial-label, contract and uniqueness cases.
- **Replay** of synthetic CLI-shaped listings through the three filters (labels abbreviated; Q10's `withheld:` line ends with its fixed note):

  | Synthetic listing | `b8fb5d1` | `431ae72` (#299) | Q10 |
  |---|---|---|---|
  | Conforming names only | exit 0, names | exit 0, names | exit 0, the same names, no label |
  | Digit-first name (sorts first) | exit 2, `malformed secret 1 name` | exit 2, `categories=leading_digit:1` | exit 0, `partial printed=1 withheld=1`, `leading_digit:1`, the conforming name |
  | Lower-case name (sorts last of 3) | exit 2, `malformed secret 3 name` | exit 2, `categories=lowercase:1` | exit 0, `partial printed=2 withheld=1`, `lowercase:1` |
  | Two lower-case and one hyphenated, one conforming | exit 2, `malformed secret 1 name` | exit 2, `failed=3`, `lowercase:2,hyphen:1` | exit 0, `partial printed=1 withheld=3`, `lowercase:2,hyphen:1` |
  | Every name withheld | exit 2 | exit 2 | exit 0, `partial printed=0 withheld=2`, no name |
  | Non-string name first | exit 2, `malformed secret 1 name` | exit 2, `… (not a string)` | exit 2, `… (not a string)` |
  | Name over 256 characters | **exit 0, printed** | exit 2, `too_long:1` | exit 2, `name_contract: over_256=1` |
  | Repeated name | **exit 0, printed twice** | **exit 0, printed twice** | exit 2, `name_contract: repeated_entries=1` |
  | Address-shaped name | exit 2, `malformed secret 2 name` | exit 3, `name_scan … email:1` | exit 3, `name_scan … email:1` |

- **Lint and scan:** `npx eslint` on both files is clean, and the repository diff passes `scan`.
- **Owner edits:** the main checkout's two uncommitted edits (`governance/POSTHOG-ANALYTICS.md`, `governance/TRACEABILITY.md`) were not touched. This work was done in a separate worktree from `origin/main` `431ae72`.

### Proposed secret-name diagnostics after R5's Supabase refusal (2026-12-13 ET; offline only)

No hosted command ran: the production listing was not retried. Inputs are synthetic.
- **Contract source:** Supabase CLI public source at tag `v2.116.0`, read through the GitHub API: `list.handler.ts`, `secrets.format.ts`, `list/SIDE_EFFECTS.md`, `packages/api/src/generated/openapi.json` (`SecretResponse`, `CreateSecretBody`), and the recorded E2E fixture `GET_v1_projects___PROJECT_REF___secrets/default.response.json` (an empty array). `npx supabase --version` in the main checkout reports `2.116.0`. Details in R5 (§3).
- **Filter tests** (`npx vitest run scripts/phase8-s1-filter.test.mjs`): 168 of 168 pass with the proposed filter. The earlier 144 are kept, except that the `b8fb5d1` case "refuses lower-case name" is replaced by the category cases. New cases:
  - type versus format: a numeric, null or array `name` is refused as `malformed secret <n> name (not a string)` with no metadata line;
  - the CLI's contract shape (sorted, indented, alphabetical fields, optional `updated_at`) is accepted and prints names only;
  - one case per category, including a 257-character upper-case name, which `b8fb5d1` accepted and printed;
  - counting across entries: the same line whatever the input order, and no position;
  - exit 3 with pattern kinds only for an address, key-like or uuid-bearing name; the scan runs before the format check;
  - the same refusal through `main()` with a fake spawn: exit 2, the metadata line only;
  - every one-character and `A`+one-character ASCII name: no category if it conforms, and otherwise at least one, never `unclassified`.
- **Against `b8fb5d1`:** the same test file run against the `b8fb5d1` filter: 23 fail, 145 pass. The 23 are exactly the new type, category, scan and `nameCategories` cases.
- **Replay** of synthetic CLI-shaped listings through both filters:

  | Synthetic listing | `b8fb5d1` | Proposed |
  |---|---|---|
  | Conforming names only | exit 0, names | exit 0, the same names |
  | Digit-first name (sorts first) | exit 2, `malformed secret 1 name` | exit 2, `categories=leading_digit:1` |
  | Hyphenated name sorting first | exit 2, `malformed secret 1 name` | exit 2, `categories=hyphen:1` |
  | Lower-case name (sorts last of 3) | exit 2, `malformed secret 3 name` | exit 2, `categories=lowercase:1` |
  | Mixed-case name sorting first | exit 2, `malformed secret 1 name` | exit 2, `categories=lowercase:1` |
  | Non-string name first | exit 2, `malformed secret 1 name` | exit 2, `malformed secret 1 name (not a string)` |

  The production message is reproduced by any string name that fails the pattern and sorts first, and by a non-string first name. Which applies in production is not known; R5's partial evidence (PR #298) is unchanged.
- **Lint and scan:** `npx eslint` on both files: clean. The repository diff passes `scan`. A first draft's punctuation class held a literal `@` next to `.test` and tripped the email pattern; it was rewritten with hex ranges.

### Revision after Codex review of `f5bbd5a` (R5 target binding)

Offline only: no Vercel, GitHub, Supabase or database command ran for this revision. The SQL scripts and the mutation harness are unchanged, so their evidence below stands.

**Source facts used, from Vercel CLI 69.1.0's bundled source (cached binary, read offline):**
- `env ls` gets its project from `getLinkedProject`. That reads `VERCEL_ORG_ID`/`VERCEL_PROJECT_ID` (or `NOW_…`) first, then `<cwd>/.vercel/project.json` (`projectId`, `orgId`, optional `projectName`, `settings`).
- `resolveProjectCwd` can move to an ancestor holding `.vercel`, `vercel.json`, `vercel.toml` or `.git`.
- The status line prints `formatProject(getOrgSlug(org), project.name)` for both the "found" and "No … found" forms. `getOrgSlug` falls back to the team id when no slug is known.
- `vercel link` writes `projectName`, and in a terminal can offer to pull development values into `.env.local`.

**Filter** (`npx vitest run scripts/phase8-s1-filter.test.mjs`): 144 tests pass (112 before), offline. 32 cases are new; the wrong-version case now runs from a verified link:
- **Accepted:** a verified link to the authorized team and project, for a populated listing (both commands run in that directory, override variables removed) and for an empty one.
- **Refused after the listing, before stdout is read:** a syntactically valid listing for:
  - another team;
  - another project;
  - another team and project;
  - the team id in place of the slug;
  - a case variant;
  - a suffixed project name;
  - another team or project with an empty listing.

  Each one is checked through the parser and through `execute`. The refusal and output carry none of the synthetic value fragment, the names, the other target or the ids.
- **Refused before any command runs (zero spawns):**
  - another team id, project id or project name;
  - no project name, an unexpected field, an array, or text that is not JSON;
  - ids supplied that do not match the link;
  - a `vercel.json` or `.env.local` beside the link;
  - a symlinked `.vercel` or `project.json`, an extra file in `.vercel`, a missing `project.json`, a missing directory;
  - an ancestor holding `.git`, `vercel.json` or `.vercel`;
  - `VERCEL_ORG_ID`/`VERCEL_PROJECT_ID` (both or one) or `NOW_…` set.
- **Command line:** `env-names` without ids, with one id, with malformed ids, and ids on a Supabase mode: refused.

**Regression reproduction:** the same synthetic inputs, run directly against the filter at `f5bbd5a`:
- a populated listing for another team and project: accepted, and its name printed;
- an empty listing for another project: accepted as `env=0`;
- `execute` with override variables set and no link: ran both commands and printed the other project's name.

The revised filter refuses all three. In the third case it refuses before any command runs.

**Repository checks:** eslint clean on the three S1 scripts; `npm run scan:secrets` passes; `git diff --check` clean; §9 blobs match.

### Follow-up at `f5bbd5a`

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
