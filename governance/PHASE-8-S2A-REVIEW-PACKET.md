# Phase 8 S2a review packet: legacy `vendor-application-notify` removed from source (TRACE-170)

**Status (2026-12-15 ET):** implemented in PR #307 and merged as `main` `a24b178`. Source removal complete. G3-R1 (2026-12-15 ET): still deployed, ACTIVE v101 (§10.3a). **G3-09 (2026-12-15 ET): undeployed at 16:05 UTC; readback shows it gone and the other 10 unchanged (§10.4a).**
**Original status:** for Codex review. Repository-only preparation. The source change in §5 is **proposed, not applied**: this branch changes governance records only. S0, the S2a/S2b split and every owner decision remain not approved.
**Authority:** the owner's instruction of 2026-12-14 ET, in part: "Continue Phase 8 under TRACE-170 from current main. Use merged PR #305 and the S0/S1 handoff to prepare a repository-only S2a review packet. … Keep S2b separate. Keep Vercel R5 pending the scratch link and dated authorization. Reuse the recorded Supabase and GitHub Actions results. … This authorizes preparation only, with no hosted read, undeploy, migration, merge, or activation."
**Base:** `main` `c0f0657` (#305). **Prepared by:** Claude, 2026-12-14 ET. **Inputs:** the [S0/S1 handoff](PHASE-8-S0-S1-CODEX-HANDOFF.md), the [S1 record](PHASE-8-S1-READ-ONLY-READBACK.md) §8 (hosted results reused as recorded) and repository source at `c0f0657`. **No hosted read was made for this packet.**

## 1. Summary

- The repository shows **no caller** of `vendor-application-notify` and **no repository automation that deploys or deletes Edge functions** (§3).
- **Correction to the handoff's S2a (§4).** It proposed leaving `EDGE-FUNCTION-INVENTORY.json` unchanged. Two scripts use that dated file as the live contract, so deleting the directory alone fails 4 unit tests in CI (§4.1). The proposed diff adds a small retirement list instead, and the dated JSON stays byte-identical (§5).
- **New repository fact on provenance (S1-3).** R4's shared update time, 2026-11-27T16:01:46.589Z, is 43.6 s after #212 merged. #212 changed no `supabase/` path. The repository cannot say what deployed the functions (§3.5). Whether merging S2a could change hosted functions is therefore an owner check (OV-1), before the merge.
- Removing the source does **not** undeploy the function. The hosted undeploy stays G3-09, a separate dated owner instruction.

## 2. Remaining findings mapped to their next decision or slice

| Item | Next decision or slice | Who | Blocks S2a? |
|---|---|---|---|
| S0 disposition (proposed states A-1, A-2, A-4, A-5, A-6, B-2, D-5, F-1; sequence; G-1 ADR mapping) | Q-S0-1. The inventory puts S2 after S0 (§3 "Order") | Codex | **Yes**, unless Codex carves S2a out explicitly (Q-S2a-5) |
| S1-1 R3-2 storage-table grants narrower on hosted | Q-S1-1. A follow-up read would be an S1 read under its own dated authorization. Any grant change belongs to S4 (storage, B-2) | Codex | No |
| S1-2 R3-1 CRLF in 11 hosted function bodies | No question number in the handoff. Codex's choice: keep as a known difference in the S5 drift check, or schedule a redefinition (a hosted write with its own authorization) | Codex | No |
| S1-3 R4 deployment provenance (one update time for all 11) | Q-S1-2. OV-1 below (Supabase GitHub integration settings, read by the owner in the dashboard). §3.5 adds the #212 timing | Codex, then the owner | **Yes for the merge order**, not for review (Q-S2a-3) |
| S1-4 six Edge secret names missing as exact names; five withheld | Q-S1-3. After S2a no Edge source reads `RESEND_API_KEY`, `TEAM_NOTIFICATION_EMAIL` or `TEAM_NOTIFICATION_FROM`. `RESEND_API_KEY` stays a Next.js server name (`src/lib/env/server.ts`, Vercel side); `LOVABLE_API_KEY` stays read by `loyalty-recommend` | Codex and the owner | No |
| S1-5 R5 Vercel names per environment | **Pending**: the owner prepares the scratch link and gives a new dated block 5 (the 2026-12-14 authorization lapses at the end of that day). A-6 stays Partial | The owner | No |
| S1-6 R7 / P8-D2 (24 h + 4.021 s interval; PITR billing unverified; no drill) | P8-D2; S8 drill | The owner | No |
| S1-7 AG-1 / P8-D1 (two admins, `verified_mfa=0`) | R2b, then AG-1 by ordinal; MFA rule in S7 | The owner | No |
| S1-8 process (one authorization, two sessions) | Q-S1-4: "one authorization, one named session" in the runbook | Codex | No |
| S1-9 R6 upload limit | Optional dashboard read | The owner | No |
| S2a | This packet: Q-S2a-1..Q-S2a-5 | Codex | — |
| G3-09 hosted undeploy of `vendor-application-notify` | Separate dated owner instruction, then an R4-style readback through the filter. Order relative to the S2a merge: Q-S2-5, Q-S2a-3 | The owner | Sequenced with S2a's merge, not its review |
| S2b notification hardening (A-3, P8-1, PD-10) | Unchanged from the [handoff §4](PHASE-8-S0-S1-CODEX-HANDOFF.md) S2b and Q-S2-2..Q-S2-4. **Kept separate: nothing in this packet touches `public.notifications`, and S2a has no migration** | Codex | No |
| K-10, K-12; Phase 7 carried gates | Unchanged, pre-booking | — | No |

## 3. What the repository establishes (at `c0f0657`)

### 3.1 Callers: none

| Search | Result |
|---|---|
| `git grep -nIiE "vendor[_-]?application[_-]?notify\|vendorApplicationNotify\|application-notify"` outside `governance/` and `docs/` | Only: the function's own `index.ts` (its error log line), `supabase/config.toml:75`, `scripts/check-edge.sh`, `scripts/test-edge.sh`, `supabase/runtime-tests/handler_test.ts:65,68`, and the S1 probes in `scripts/phase8-s1-security-readback.sql` (lines 60, 116–117), which look for a hosted caller |
| `functions.invoke(` in `src/` | `list-payment-methods`, `create-checkout`, `customer-portal`, `vendor-invite` (×3), `checkout-request` (×2), `refund-invoice`. Not this function |
| `/functions/v1/` in `src/`, `supabase/migrations/`, `supabase/functions/`, `scripts/` | Only `job-lifecycle-worker` (worker scripts), `vendor-invite` (`r0-existing-provider-access.mjs`) and the inventory-driven gateway test (§3.2). Not this function by name |
| Hosted callers (reused, not re-read) | R2, 2026-12-12: no database webhook, cron job, or `net.http_`/`/functions/v1/` caller ([S1 record](PHASE-8-S1-READ-ONLY-READBACK.md) §8) |
| Product path | The team-inbox email on a new application is N-APP-01 (TRACE-104). The [notification contract](PHASE-7-NOTIFICATION-CONTRACT.md) records N-APP-06, this function, as "superseded by TRACE-104" with "no caller in `src/`" |

The repository cannot see callers outside it, for example a third-party form or an old Lovable front end holding the project URL (OV-3).

### 3.2 Tests and checks that name or enumerate it

| Where | How it depends on the function | Runs in CI |
|---|---|---|
| `scripts/check-edge.sh` | Slug in the `deno check` loop | Yes (`backend` and `lifecycle` jobs) |
| `scripts/test-edge.sh` | Slug in the `deno test` loop | Yes (same jobs) |
| `supabase/runtime-tests/handler_test.ts` | Expected status 200 and `emailed: false`; comment "Characterization, NOT security approval: source has no handler-level auth" | Yes, through `test-edge.sh` |
| `scripts/edge-function-contract.test.mjs` | Directory list must equal the inventory's slugs; each inventory slug needs a `config.toml` block; each inventory file must exist, parse and match its digest | Yes (`npm run test:unit`, vitest) |
| `scripts/test-edge-gateway.mjs` | POSTs to every `verify_jwt` slug in the inventory on the local gateway (55421) | No: manual, per README |

### 3.3 Configuration entries

- `supabase/config.toml` lines 75–76: `[functions.vendor-application-notify]`, `verify_jwt = true`. The only per-function setting.
- `supabase/functions/config.toml`: only `project_id`. Nothing per function.
- `governance/EDGE-FUNCTION-INVENTORY.json`: the dated 2026-09-03 record (DEC-2026-002): slug, v11, ACTIVE, `verify_jwt=true`; file `index.ts` with sha256 `8f527680…` and environment names `LOVABLE_API_KEY`, `RESEND_API_KEY`, `TEAM_NOTIFICATION_EMAIL`, `TEAM_NOTIFICATION_FROM`. It is read by the two scripts in §3.2.
- The function's own `deno.json` and `deno.lock`. No shared helper is used only by it (it imports only `npm:@supabase/supabase-js@2/cors`).

### 3.4 Repository-visible deployment automation: none for Edge functions

- **Workflows** (`ci.yml`, `analytics.yml`, `error-reporting.yml`, `gallery-management.yml`): none runs `supabase functions deploy` or `delete`, `supabase link` or `db push`, and none references a Supabase access token. The project id appears once, in a local `npx supabase stop --project-id …` (`ci.yml:210`). Recorded R5 GitHub result (2026-12-13): repository secrets 0, variables 0, so no workflow holds a credential that could deploy.
- **`vercel.json`:** Git deployments for `main` only. It deploys the Next.js app, not Supabase functions.
- **Scripts:** no script deploys or deletes functions. `scripts/phase8-s1-filter.mjs` only lists them (`functions list`).
- **Recorded past deploys** were manual CLI runs, for example [R0](R0-RELEASE-CANDIDATE.md) lines 75, 173 and 175 (`supabase functions deploy … --project-ref …`).
- **Not visible in the repository:** whether the Supabase GitHub integration is connected, and what it does on a merge. The Phase 7 records show migrations from #228, #272 and #275 on production after merge with no push by Claude, each merge commit carrying a "Supabase Preview" check run linked to the production dashboard ([O2](PHASE-7-OPERATOR-ALERTS-O2.md) §9; [M1-B](PHASE-7-AUDIT-COMPLETENESS-M1B.md) V-1). They also show #179's merged migration **not** reaching production on 2026-11-19. The mechanism is unconfirmed, and it is not recorded here as "merging deploys".

### 3.5 Provenance timing (repository facts only; mechanism not established)

| Fact | Source |
|---|---|
| #212 merged as `2039d25` at 2026-11-27 16:01:03 UTC (11:01:03 ET) | `git log --first-parent main` |
| #212 changed three documentation files and no `supabase/` path | `git diff --stat 2039d25^1 2039d25` |
| All 11 functions show update time 2026-11-27T16:01:46.589Z, 43.6 s later | R4, 2026-12-12 (recorded) |
| No function source or `supabase/config.toml` changed on `main` after #198 (2026-11-24) | `git log --first-parent main -- supabase/functions supabase/config.toml` |
| Later merges that changed `supabase/migrations/` and no function (#228 `d16b953` 2026-11-30, #272 `8c28708` 2026-12-08, #275 `488222b` 2026-12-09, dates UTC) did not move the update time as of R4, although their migrations reached production | R4; `git diff --name-only`; the Phase 7 records above |
| Whether a "Supabase Preview" check ran on `2039d25` | **Not recorded.** Reading it is a GitHub API read this packet was not authorized to make |

So a merge-time event is plausible for 2026-11-27, but it is not consistent with "every merge redeploys" or "every `supabase/` change redeploys". The repository cannot tell which. For S2a the question is concrete: if an integration deploys from `main`, merging S2a could redeploy the other 10 functions from source, delete the hosted function, or do nothing. OV-1 answers it.

### 3.6 Behaviour of the deployed function, if its code equals source

- `verify_jwt = true` is a gateway check for a valid project JWT, not a role. The handler has no actor check of its own.
- With any of the three transport names unset, it logs `application_id`, `business_name` and `email` from the request body (`index.ts` lines 59–64) and answers 200 `emailed: false`. S1-4 found the three names absent as exact names, so if deployed code equals source this is the likely branch for any call.
- With transport set, it would send caller-supplied (HTML-escaped) content to the team inbox through `connector-gateway.lovable.dev`.

## 4. Corrections to the handoff's S2a

### 4.1 The dated inventory JSON cannot stay the live contract unchanged

The handoff said: delete the function, its `config.toml` block, its script and test entries; "Leave `EDGE-FUNCTION-INVENTORY.json` as the dated 2026-09-03 record". Tried offline in a scratch worktree at `c0f0657`, without the contract change:

```
× contains every deployed function and no undocumented function directory
× vendor-application-notify: preserves the observed gateway JWT setting
× vendor-application-notify/index.ts: parses and resolves its local imports without execution
× vendor-application-notify/index.ts: matches its tracked active or archived source digest
Tests  4 failed | 34 passed (38)
```

`test-edge-gateway.mjs` would also still POST to the retired slug.

Options:
- **(a) Edit the inventory JSON** to drop the entry. Simple, but it rewrites a dated DEC-2026-002 record.
- **(b) Add `governance/EDGE-FUNCTION-RETIREMENTS.json`** and have both scripts exclude its slugs. The dated record stays byte-identical. A new test asserts each retired slug was inventoried, and that its directory and `config.toml` block are gone. **Proposed** (Q-S2a-1).

### 4.2 Other files the handoff did not list

- `scripts/test-edge-gateway.mjs` (as above).
- `README.md` line 171: "all 10 protected functions" becomes 9.
- `handler_test.ts`: the shared test's name "or characterizes legacy fallback" describes only this function and is shortened.

## 5. Proposed S2a diff (not applied on this branch)

**Deleted** (blob ids at `c0f0657`):
- `supabase/functions/vendor-application-notify/deno.json`: `ee64d93d208b5110070a6ea4cda589369f2df51f`
- `supabase/functions/vendor-application-notify/deno.lock`: `522e071a45750af281e8062ed9676b8ce1f920b0`
- `supabase/functions/vendor-application-notify/index.ts`: `7aa393d8e6e078e8c10785e0aa11cae60190c9a1`

**Changed and added** (12 paths in all, 41 insertions, 192 deletions):

```diff
diff --git a/README.md b/README.md
index 7aa3f99..6cbd4d8 100644
--- a/README.md
+++ b/README.md
@@ -168,8 +168,10 @@ and stop only development stacks you are not using; do not delete Docker volumes
 or run cleanup/prune commands to address RAM pressure.
 
 With the isolated local Supabase gateway running on port 55421,
-`node scripts/test-edge-gateway.mjs` verifies missing-JWT rejection on all 10
-protected functions. It uses no credentials and never targets production.
+`node scripts/test-edge-gateway.mjs` verifies missing-JWT rejection on all 9
+protected functions; it skips the retired slugs listed in
+`governance/EDGE-FUNCTION-RETIREMENTS.json`. It uses no credentials and never
+targets production.
 
 ## MDS catalog checks
 
diff --git a/governance/EDGE-FUNCTION-RECOVERY.md b/governance/EDGE-FUNCTION-RECOVERY.md
index 3642f77..67cb2ed 100644
--- a/governance/EDGE-FUNCTION-RECOVERY.md
+++ b/governance/EDGE-FUNCTION-RECOVERY.md
@@ -57,6 +57,10 @@ or lifecycle endpoint was invoked during this export.
 - **Communications/security:** `vendor-application-notify` retains its Lovable
   connector dependency, broad gateway-level access, logging fallback, and 200
   responses for email failures. It is not invoked by the current Next.js source.
+  **Removed from source by TRACE-170 S2a** (listed in
+  `EDGE-FUNCTION-RETIREMENTS.json`; this inventory's 2026-09-03 entry is kept as
+  recorded). Removal from source does not undeploy it: the hosted undeploy is G3-09,
+  a separate owner instruction with its own readback.
 - **Optional legacy services:** `beta-access` and `loyalty-recommend` have no
   current app invocation. Their source/settings are retained for inventory, not
   activated or replaced. Loyalty recommendations require `LOVABLE_API_KEY`.
diff --git a/governance/EDGE-FUNCTION-RETIREMENTS.json b/governance/EDGE-FUNCTION-RETIREMENTS.json
new file mode 100644
index 0000000..bb92c79
--- /dev/null
+++ b/governance/EDGE-FUNCTION-RETIREMENTS.json
@@ -0,0 +1,10 @@
+{
+  "authority": "TRACE-170 S2a (P8-2, inventory A-4)",
+  "note": "Functions removed from source. EDGE-FUNCTION-INVENTORY.json stays the dated 2026-09-03 record; this list excludes these slugs from the live source contract. Hosted undeploy is a separate owner action (G3-09), recorded in governance, not here.",
+  "retired": [
+    {
+      "slug": "vendor-application-notify",
+      "reason": "Legacy team-inbox mailer, superseded by TRACE-104 (notification contract N-APP-06); no caller in src/, migrations or other functions"
+    }
+  ]
+}
diff --git a/scripts/check-edge.sh b/scripts/check-edge.sh
index c55e5bd..010fb0a 100644
--- a/scripts/check-edge.sh
+++ b/scripts/check-edge.sh
@@ -2,6 +2,6 @@
 set -eu
 # Run with Deno 2.9.6 on PATH. All checks are local; package fetches happen only
 # during dependency resolution. Do not run provider endpoints to test imports.
-for edge in beta-access checkout-request create-checkout customer-portal job-lifecycle-worker list-payment-methods loyalty-recommend refund-invoice stripe-webhook vendor-application-notify vendor-invite; do
+for edge in beta-access checkout-request create-checkout customer-portal job-lifecycle-worker list-payment-methods loyalty-recommend refund-invoice stripe-webhook vendor-invite; do
   deno check --frozen --config "supabase/functions/$edge/deno.json" "supabase/functions/$edge/index.ts"
 done
diff --git a/scripts/edge-function-contract.test.mjs b/scripts/edge-function-contract.test.mjs
index 51b2eaf..b4762e2 100644
--- a/scripts/edge-function-contract.test.mjs
+++ b/scripts/edge-function-contract.test.mjs
@@ -7,6 +7,10 @@ import { findPotentialSecrets } from "./scan-secrets.mjs";
 
 const root = path.resolve("supabase/functions");
 const inventory = JSON.parse(readFileSync("governance/EDGE-FUNCTION-INVENTORY.json", "utf8"));
+// Removed from source after the dated inventory (TRACE-170 S2a). The inventory stays as recorded.
+const retired = new Set(JSON.parse(readFileSync("governance/EDGE-FUNCTION-RETIREMENTS.json", "utf8")).retired.map((entry) => entry.slug));
+const activeFunctions = inventory.functions.filter((entry) => !retired.has(entry.slug));
+const activeFiles = inventory.files.filter((entry) => !retired.has(entry.file.split("/")[0]));
 const config = readFileSync("supabase/config.toml", "utf8");
 const retainedLocal = new Set(["checkout-request", "refund-invoice", "stripe-webhook"]);
 const source = (file) => readFileSync(path.join(root, file), "utf8");
@@ -17,10 +21,19 @@ describe("recovered Edge Function contract", () => {
     const names = readdirSync(root, { withFileTypes: true })
       .filter((entry) => entry.isDirectory() && !entry.name.startsWith("_"))
       .map((entry) => entry.name).sort();
-    expect(names).toEqual(inventory.functions.map((entry) => entry.slug).sort());
+    expect(names).toEqual(activeFunctions.map((entry) => entry.slug).sort());
   });
 
-  for (const deployed of inventory.functions) {
+  it("retires only inventoried functions and removes their source and gateway setting", () => {
+    expect(retired.size).toBeGreaterThan(0);
+    for (const slug of retired) {
+      expect(inventory.functions.map((entry) => entry.slug)).toContain(slug);
+      expect(existsSync(path.join(root, slug))).toBe(false);
+      expect(config).not.toContain(`[functions.${slug}]`);
+    }
+  });
+
+  for (const deployed of activeFunctions) {
     it(`${deployed.slug}: preserves the observed gateway JWT setting`, () => {
       const section = config.split(`[functions.${deployed.slug}]`)[1]?.split("\n[")[0];
       expect(section).toBeDefined();
@@ -28,7 +41,7 @@ describe("recovered Edge Function contract", () => {
     });
   }
 
-  for (const file of inventory.files) {
+  for (const file of activeFiles) {
     it(`${file.file}: parses and resolves its local imports without execution`, () => {
       const text = source(file.file);
       const parsed = ts.createSourceFile(file.file, text, ts.ScriptTarget.Latest, true);
diff --git a/scripts/test-edge-gateway.mjs b/scripts/test-edge-gateway.mjs
index 761b336..b419f3a 100644
--- a/scripts/test-edge-gateway.mjs
+++ b/scripts/test-edge-gateway.mjs
@@ -4,8 +4,9 @@ import { readFileSync } from "node:fs";
 // No credentials, no request body, and a fixed loopback destination. These
 // requests must be rejected by the local gateway before any handler executes.
 const inventory = JSON.parse(readFileSync("governance/EDGE-FUNCTION-INVENTORY.json", "utf8"));
+const retired = new Set(JSON.parse(readFileSync("governance/EDGE-FUNCTION-RETIREMENTS.json", "utf8")).retired.map((entry) => entry.slug));
 let count = 0;
-for (const entry of inventory.functions.filter((entry) => entry.verify_jwt)) {
+for (const entry of inventory.functions.filter((entry) => entry.verify_jwt && !retired.has(entry.slug))) {
   const response = await fetch(`http://127.0.0.1:55421/functions/v1/${entry.slug}`, {
     method: "POST", signal: AbortSignal.timeout(10000), redirect: "error",
   });
diff --git a/scripts/test-edge.sh b/scripts/test-edge.sh
index 6bdcf73..8ee04e3 100644
--- a/scripts/test-edge.sh
+++ b/scripts/test-edge.sh
@@ -1,5 +1,5 @@
 #!/bin/sh
 set -eu
-for edge in beta-access checkout-request create-checkout customer-portal job-lifecycle-worker list-payment-methods loyalty-recommend refund-invoice stripe-webhook vendor-application-notify vendor-invite; do
+for edge in beta-access checkout-request create-checkout customer-portal job-lifecycle-worker list-payment-methods loyalty-recommend refund-invoice stripe-webhook vendor-invite; do
   deno test --frozen --config "supabase/functions/$edge/deno.json" --allow-env --allow-read=supabase/functions,supabase/runtime-tests supabase/runtime-tests/handler_test.ts -- "$edge"
 done
diff --git a/supabase/config.toml b/supabase/config.toml
index 0ed7a23..6482b64 100644
--- a/supabase/config.toml
+++ b/supabase/config.toml
@@ -72,8 +72,5 @@ verify_jwt = true
 [functions.loyalty-recommend]
 verify_jwt = true
 
-[functions.vendor-application-notify]
-verify_jwt = true
-
 [functions.vendor-invite]
 verify_jwt = true
diff --git a/supabase/runtime-tests/handler_test.ts b/supabase/runtime-tests/handler_test.ts
index ceeaa73..e257145 100644
--- a/supabase/runtime-tests/handler_test.ts
+++ b/supabase/runtime-tests/handler_test.ts
@@ -53,20 +53,17 @@ Deno.test(`${name}: locked module boots and handles preflight or rejects webhook
   await response.body?.cancel();
 });
 
-Deno.test(`${name}: rejects unauthenticated operations or characterizes legacy fallback`, async () => {
+Deno.test(`${name}: rejects unauthenticated operations`, async () => {
   calls = []; unexpected = []; route = undefined;
   const response = await request(name === "beta-access" ? { action: "redeem", code: "incorrect" } : {});
   const expected: Record<string, number> = {
     "beta-access": 401, "checkout-request": 401, "create-checkout": 401,
     "customer-portal": 400, "job-lifecycle-worker": 401, "list-payment-methods": 400,
     "loyalty-recommend": 401, "refund-invoice": 401, "stripe-webhook": 400,
-    // Characterization, NOT security approval: source has no handler-level auth.
-    // With no transport credentials it explicitly returns an unemailed fallback.
-    "vendor-application-notify": 200, "vendor-invite": 401,
+    "vendor-invite": 401,
   };
   equal(response.status, expected[name]);
-  if (name === "vendor-application-notify") equal((await response.json()).emailed, false);
-  else await response.body?.cancel();
+  await response.body?.cancel();
   equal(calls, []);
 });
 
```

**Unchanged by design:** `governance/EDGE-FUNCTION-INVENTORY.json` (dated record); the S1 probes in `scripts/phase8-s1-security-readback.sql` (they detect a hosted caller and stay useful until G3-09 has a readback); `scripts/phase8-s1-filter.mjs`; `src/`; `supabase/migrations/`; `supabase/functions/_shared/`; all governance records other than `EDGE-FUNCTION-RECOVERY.md`. The PR also needs a TRACE-170 row update and a handoff entry, as usual.

## 6. Acceptance checks

Results are from the scratch trial (local, offline; Deno 2.9.6 as in CI; `node_modules` borrowed from the main checkout). They are preparation evidence, not the PR's evidence: the implementation PR reruns them, and CI is authoritative.

| # | Check | Expected | Scratch result |
|---|---|---|---|
| AC-1 | `git grep -nIi "vendor-application-notify"` outside `governance/`, `docs/` | Only the S1 probe lines in `scripts/phase8-s1-security-readback.sql` | As expected |
| AC-2 | `npx vitest run scripts/edge-function-contract.test.mjs` | All pass, including the new retirement test | 36/36 (main: 38: three per-function tests leave, one retirement test joins) |
| AC-3 | `sh scripts/check-edge.sh` | Exit 0 over 10 functions | Exit 0 |
| AC-4 | `sh scripts/test-edge.sh` | Exit 0; 10 runs | 10 runs, 63 passed, 0 failed (`c0f0657`: 11 runs, 65 passed; the two removed are this function's) |
| AC-5 | `npm run scan:secrets`; eslint on the two changed `.mjs` files | Pass | Pass; exit 0 |
| AC-6 | `governance/EDGE-FUNCTION-INVENTORY.json` | Byte-identical to `main` | Unchanged |
| AC-7 | `npm run test:unit` | All pass | 106 of 111 files and 1,925 of 1,925 tests passed. The 5 error-reporting files failed to load `@sentry/*` from the borrowed `node_modules` (an older branch's install): environment, not the diff. CI decides |
| AC-8 | Changed paths | Exactly the 12 in §5; no `src/`, `supabase/migrations/` or `_shared/` path | 12 paths |
| AC-9 | PR CI (six jobs) | Green | Not run (no PR) |
| AC-10 | Optional: `node scripts/test-edge-gateway.mjs` against a local gateway | 9 rejections | Not run (no local stack started) |

After merge, and only under G3-09's own dated instruction: hosted undeploy, then an R4-style readback through the filter showing 10 slugs and no `vendor-application-notify`. That readback is the A-4 evidence. Until then A-4 reads "removed from source; still deployed".

## 7. What still needs owner verification

| # | Question | Why it matters | How (each needs its own authorization) |
|---|---|---|---|
| OV-1 | Is the Supabase GitHub integration connected to this repository? If so: its production branch; whether it deploys Edge functions on merge; whether it deletes functions removed from source | Decides what merging S2a does on hosted (§3.5), and the G3-09 order (Q-S2-5) | The owner reads the integration settings in the Supabase dashboard; names and toggles only |
| OV-2 | The date of the G3-09 undeploy, and whether it comes before or after the S2a merge | The function stays callable until undeployed | A dated owner instruction; then a readback |
| OV-3 | Whether anything outside the repository calls the function (an old Lovable front end, a form service, a bookmark script) | The repository and R2 cover only in-repo and in-database callers | Optional: an authorized read of the function's invocation counts or recent request metadata, never payloads. Not proposed here. **The owner stated on 2026-12-15 ET that they know of no outside caller (§10.4a)** |
| OV-4 | That nobody relies on this function's team email | N-APP-01 (TRACE-104) is the current path; this confirms the product owner agrees | The owner's statement. **Given 2026-12-15 ET (§10.4a)** |
| OV-5 | Past function logs may contain applicant business names and emails (§3.6) | Data handling; retention is the platform's | The owner decides whether anything is wanted. Reading or purging logs is not proposed |

## 8. Questions for Codex

| # | Question |
|---|---|
| Q-S2a-1 | Retirement list (§4.1 b) or edit the dated inventory JSON (a)? |
| Q-S2a-2 | Accept the shortened handler test name, and dropping the characterization comment with its case? |
| Q-S2a-3 | Merge order: require OV-1 before the S2a merge? If the integration deploys functions, should G3-09 come first, so the merge cannot leave a different hosted state than the one read back? |
| Q-S2a-4 | Keep the S1 probes for `vendor-application-notify` until G3-09's readback, then retire them in a later slice? **Retired on 2026-12-15 ET after G3-09's readback, on the owner's instruction.** The webhook and cron booleans now test for `/functions/v1/` (S1 record §9); Codex reviews the change |
| Q-S2a-5 | Can S2a be implemented before S0's disposition, given it is repository-only and removes no reviewed behaviour? The inventory's order says after S0 |

## 9. Not done

No hosted read or write, undeploy, migration, dry run, push, merge, deployment, invocation or activation. No local stack started or reset. The proposed diff was applied only in a detached scratch worktree outside the repository, since removed. R5 Vercel stays pending the scratch link and a new dated authorization. S2b is untouched. Booking, payment, scheduler and email stay closed. Sentry stays dormant; O3b stays postponed. AG-1, K-10 and K-12 stay open.

## 10. After the merge (2026-12-15 ET)

**Authority:** the owner's instruction of 2026-12-15 ET, in part: "PR #307 has merged at a24b178. Verify the merge-commit CI and record S2a source removal as complete. Keep hosted retirement unverified until a readback is recorded. … Prepare a dated authorization draft for a read-only Edge function listing … If the listing later shows it is present, prepare G3-09 undeploy and verification as a separate approval. … This prompt authorizes repository work only." **No hosted read was made for this section.**

### 10.1 S2a source removal: complete

| Item | Observation |
|---|---|
| Merge | PR #307 (head `02e392c`) merged by the owner as `main` `a24b178`, 2026-12-15 12:29:37 UTC. `a24b178`'s second parent is `02e392c`, and its first is `afd96d4` (#306). The tree changes match the packet's §5 diff as implemented (14 paths, +55/−193, with `HANDOFF.md` and `TRACEABILITY.md`) |
| PR CI on the exact head | `pull_request` run 49453426089 on `02e392c`: success, attempt 1 (03:14:54–03:42:02 UTC) |
| `main` CI on the merge commit | Run 49540222067, push, on `a24b178`: **success**, attempt 1, six jobs (backend, lifecycle, application, browser 1–3), 12:29:41–12:55:41 UTC. Not rerun |
| Source state at `a24b178` | `supabase/functions/vendor-application-notify/` absent; no `[functions.vendor-application-notify]` block in `supabase/config.toml` (10 function blocks); `governance/EDGE-FUNCTION-RETIREMENTS.json` lists it; `EDGE-FUNCTION-INVENTORY.json` unchanged. The S1 probes in `scripts/phase8-s1-security-readback.sql` stay (Q-S2a-4) |
| Codex review | No Codex review of #307 is recorded in the repository. The owner merged it; this record does not treat the merge as Codex's review |
| Hosted | At the time of writing, unverified since R4. **G3-R1, 2026-12-15 13:10:55Z: still deployed, ACTIVE v101 (§10.3a).** A-4 reads "removed from source; still deployed" |

### 10.2 OV-1, Supabase GitHub integration: repository evidence, not an answer

No owner reading of the integration settings is recorded. The repository and GitHub do show the following (read with `gh`, no Supabase access):

- **The integration is connected to this repository.**
  - Every PR gets a Supabase bot comment for a preview branch. For #307, a separate preview-branch project reported Configurations, Migrations, Seeding and **Edge Functions** tasks ✅ at 03:15:56–03:16:14 UTC.
  - That is a preview branch, not production.
- **A "Supabase Preview" check runs on pushes to `main`, and links to the production project's dashboard** (the ref equals `project_id` in `supabase/config.toml`; not repeated here, as in the S1 record):
  - on `a24b178` (the #307 merge): success, 12:30:06–12:30:15 UTC, 29 s after the merge;
  - on `afd96d4` (#306, records only): success, 02:53:39–02:53:48 UTC.

  This matches the Phase 7 record of the same check on the merge commits of #228, #272 and #275, whose migrations were later found applied without a recorded push.
- **What the integration does on the production branch (Supabase documentation, read 2026-12-15):**
  - with **Deploy to production** on, a push or merge to the production branch applies new migrations and deploys "Edge Functions declared in your config file";
  - a function is uploaded again only when its bundle checksum or JWT setting changed;
  - the documentation describes no deletion of a function that is no longer declared;
  - the config step applies to production only when a `remotes` entry names it, and `supabase/config.toml` has none.
- **Inference, not established:** if Deploy to production is on, the #307 merge most likely left `vendor-application-notify` deployed (it is no longer declared, so it was not touched) and re-uploaded no other function (none changed). That would also be consistent with the 2026-11-27 shared update time, 43.6 s after #212 merged (§3.5). Only the owner's reading of the settings, and the run history, can establish it.

**Exact dashboard settings for the owner to read** (names, toggles and statuses only; no keys, logs or payloads):

1. Supabase Dashboard → project `mercurius-marketplace` → **Project Settings → Integrations → GitHub Integration**. Record:
   - (a) the connected repository, expected `Jcoley-Mercurius/mercurius-marketplace-next`, or "not connected";
   - (b) **Working directory**, expected `.`;
   - (c) **Production branch** name, expected `main`;
   - (d) **Deploy to production**: on or off;
   - (e) **Automatic branching**: on or off;
   - (f) **Supabase changes only**: on or off;
   - (g) the branch limit, if shown.
2. Optional, same project → **Branches** (Manage Branches) → the production branch → workflow runs ("View logs"). Record only the run start time and each step's status (`EXITED`, `PAUSED`, `DEAD`) for any run at about:
   - 2026-12-15 12:30 UTC (#307);
   - 2026-11-27 16:01 UTC (#212);
   - 2026-11-30 (#228).

   Do not copy log text.

**What the answers decide:**
- Whether merging S2b's migration would apply it (§4 of the [S2b characterization](PHASE-8-S2B-CHARACTERIZATION.md)).
- Whether S1-3's provenance is explained.
- The memory of #228, #272 and #275.
- Whether merging a function-source change redeploys hosted functions.

They do not decide whether `vendor-application-notify` is still deployed: an unchanged listing is consistent with both settings. That needs the listing in §10.3.

### 10.2a OV-1 answered in part by the owner (2026-12-15 ET)

**The owner, verbatim:** "OV-1: Deploy to production is on, production branch main". These are fields (c) and (d) of §10.2.

**Not given:**
- (a) the repository name, (b) the working directory, (e) automatic branching, (f) Supabase changes only, and (g) the branch limit;
- the run history (item 2).

The repository connection itself is shown by the PR bot comments and the `main` check runs (§10.2).

**What this establishes, by configuration plus Supabase's documentation of that setting:**
- **A push or merge to `main` runs the production-branch workflow.** It applies every migration file without a history entry on production, and deploys the Edge functions declared in `supabase/config.toml` whose bundle or JWT setting changed.
- **The config and seed steps do not apply to production**, because `supabase/config.toml` has no `remotes` entry.
- **Phase 7:** the #228, #272 and #275 migrations found applied after merge without a recorded push are consistent with this mechanism. The run history would confirm each case; it was not read.
- **#179 (2026-11-19):** its merged migration did not reach production. That is not explained by this answer; the setting may have been off then, or that run failed.
- **S1-3:** the shared update time of all 11 functions, 2026-11-27T16:01:46.589Z, 43.6 s after #212 merged, fits a production-branch run that re-uploaded every declared function. It is consistent with this mechanism, but not confirmed without that run's history.
- **G3-R1 (§10.3a):** nothing changed after the #307 merge. This matches the documented behaviour: no declared function changed, and an undeclared function is not touched.

**Consequences, for Codex and the owner:**
1. **G3-09 order (Q-S2a-3, Q-S2-5): settled for practical purposes.**
   - `vendor-application-notify` is no longer declared, so no later merge redeploys it, per the documentation. A G3-09 delete therefore stays deleted.
   - Nothing in the integration removes it either, so G3-09 is the only route to retirement.
2. **Migrations (DEC-2026-037; AGENTS.md "Release and deployment").** The rule "push before merge" still holds and still works: after a push, the merge finds nothing new to apply. But a migration PR merged **before** its push is now known to apply on merge, without the dry run or a separate push authorization. **Decision for the owner and Codex:** either keep the setting and treat "never merge a migration PR before its authorized dry run and push" as a hard rule, or turn the setting off so pushes are the only path. Recorded, not decided.
3. **Edge functions (new).** Merging a change to any declared function's source, `_shared/` code it bundles, or its `verify_jwt` setting deploys it to production at merge, with no separate deploy step. Function changes are therefore released by merge, like the app under DEC-2026-037. Function-changing PRs should say so in their release notes. No current PR changes function source.
4. **S2b:** see the [S2b characterization](PHASE-8-S2B-CHARACTERIZATION.md) §4 "Release".

**The owner may still record** fields (a), (b) and (e)–(g), and the run-history statuses (§10.2 item 2), to confirm S1-3 and the Phase 7 cases. They are optional for G3-09.

### 10.3 Draft authorization: read-only Edge function listing (G3-R1)

**Not given.** For the owner to give, change or decline. It reuses R4's procedure (S1 record §3 R4) and the reviewed filter. The `functions` mode is byte-identical between `b8fb5d1` (R4) and the Q10-cleared `9509a95`, which is the blob on `main` (`2800443231acab7785c611f86f3798b3f2ce652a`).

> I authorize one read-only listing of deployed Edge function metadata (G3-R1) against the verified production Supabase project, once, on December 15, 2026 ET only. Proceed only after `main` CI run 49540222067 passes on `a24b178`, or, if `main` has moved, after the latest `main` CI passes on the current `main` and no `supabase/functions/` or `supabase/migrations/` change has landed after `a24b178`. Run `node scripts/phase8-s1-filter.mjs functions --project-ref <ref>` from a clean worktree at `main`, with the filter blob `2800443231acab7785c611f86f3798b3f2ce652a`, and record only its permitted output (slug, status, version, `verify_jwt`, UTC update time) in the S2a packet §10. Do not invoke, download, deploy or delete any function, request any function URL, or read logs. If CI fails, the filter refuses, or the date passes before the read starts, stop and report back. This authorization covers that one listing only.

**R0 before the read:**
- the CI condition;
- the filter blob;
- `git status --porcelain scripts/` empty;
- the linked ref equals the production ref used for R4 (checked, not printed);
- one session only.

**How the result is read**, against R4 (2026-12-12 ET):

| Listing shows | Recorded as | Next |
|---|---|---|
| `vendor-application-notify` present (any status) | "Removed from source; **still deployed**" (A-4), with version and update time | G3-09 (§10.4) as a separate approval |
| It is absent, and the other 10 are as at R4 | "Removed from source and absent on hosted at <time>". The listing cannot say what removed it; recorded as unexplained unless OV-1's run history shows it | No G3-09. Q-S2a-4 (retire S1 probes) becomes due |
| Any of the other 10 changed version or update time since R4 | Recorded per function with the new UTC time; compared with the 12:30 UTC "Supabase Preview" run | Input to OV-1 and S1-3; no action |
| A slug not in source or retirements, or any refusal | Stop; report | Codex |

### 10.3a G3-R1 result (2026-12-15 ET)

**Authorization** (the owner, 2026-12-15 ET, verbatim):
> I authorize one G3-R1 read-only listing on December 15, 2026 ET against the verified production Supabase project mercurius-marketplace. Use one session and follow §10.3 of the S2a review packet, including the main CI and reviewed-filter preflight. Record the permitted Edge function metadata and whether vendor-application-notify is present. Stop after the single listing. This authorization covers no invocation, logs, deploy, delete, or other hosted action.

**R0** (2026-12-15, 13:10 UTC / 08:10 EST, before the read):

| Check | Observation |
|---|---|
| `main` CI | `origin/main` is `a24b178`, unchanged since the merge. Run 49540222067, push, on `a24b178`: success, attempt 1, six jobs, completed 12:55:41Z. No `supabase/functions/` or `supabase/migrations/` change after `a24b178` (none possible: `main` has not moved) |
| Worktree | A clean detached worktree at `a24b178` (`../mm-phase8-g3r1`). `git status --porcelain` is empty, including `scripts/` |
| Filter | `scripts/phase8-s1-filter.mjs` blob `2800443231acab7785c611f86f3798b3f2ce652a`, as authorized. Its `functions` parser and command builder are textually identical to `b8fb5d1` (R4) |
| Linked project | The main checkout's `supabase/.temp/project-ref` equals `linked-project.json`'s ref (name `mercurius-marketplace`), `project_id` in `supabase/config.toml` and the host of the Supabase URL in `.env.local`. That is the same source as R4's ref. The ref was passed to the filter and is not printed or recorded |
| Overrides | No `SUPABASE_*` project override variable set |
| One session | The three other agent sessions on this machine were listed at 13:10 UTC: all idle. Only this session ran the listing |
| Command | From the clean worktree: `node scripts/phase8-s1-filter.mjs functions --project-ref <ref>` (the filter checks and runs `supabase@2.116.0 functions list -o json --agent no`). No other hosted command ran |

**Read** 2026-12-15, started 13:10:55Z, ended 13:11:07Z, exit 0, once. Filter output, verbatim:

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
| `vendor-application-notify` | **Present: ACTIVE, v101, `verify_jwt=true`**, unchanged since R4. A-4 reads "removed from source; **still deployed**" |
| The other 10 | The 10 slugs in `supabase/functions/`. Status, version, `verify_jwt` and update time are each identical to R4 (2026-12-12) |
| Since the #307 merge | No function's version or update time changed. The 12:30 UTC "Supabase Preview" run deployed nothing visible here. That fits both settings of "Deploy to production": with it on, no declared function changed, so none would be re-uploaded (§10.2); with it off, nothing runs. **OV-1 is still open** |
| Unexpected slugs or refusals | None |

**Not done:** no function was invoked, downloaded, deployed or deleted. No function URL was requested and no log was read. No second listing was made. The detached worktree was removed afterwards.

**Next:** per the §10.3 table, G3-09 (§10.4) as a separate approval. Its prerequisites:
- the owner's OV-3 and OV-4 statements;
- OV-1: answered on 2026-12-15 ET for the fields that bear on G3-09: Deploy to production on, production branch `main` (§10.2a).

### 10.4 Draft authorization: G3-09 undeploy and readback (only if §10.3 shows the function present)

**Given by the owner on 2026-12-15 ET and run once; result in §10.4a.** It was a separate approval from §10.3, given after §10.3's result was recorded.

**Prerequisites:**
- §10.3 recorded with `vendor-application-notify` present;
- the owner's statements OV-3 (no known outside caller) and OV-4 (nobody relies on its team email). **Given on 2026-12-15 ET (§10.4a);**
- OV-1 read, or Codex accepting the undeploy without it. **Met for G3-09 on 2026-12-15 ET (§10.2a).** Per the documentation, a later merge deploys only declared functions, so it would not bring back a function that source no longer declares; the order should not change the result.

> I authorize G3-09: undeploy the legacy Edge function `vendor-application-notify` from the verified production Supabase project, once, on <date> ET only, followed by one read-only listing through the reviewed filter. Proceed only if the G3-R1 listing recorded in the S2a packet §10.3 shows it present and the latest `main` CI has passed. Run `npx -y supabase@2.116.0 functions delete vendor-application-notify --project-ref <ref>` once, then `node scripts/phase8-s1-filter.mjs functions --project-ref <ref>` once. Record the delete command's exit status and the filter's permitted output in §10. Do not invoke the function or request its URL, delete or redeploy any other function, change secrets, or read logs. If the delete fails, or the readback shows anything other than the same 10 functions as before with `vendor-application-notify` gone, stop and report back without retrying. This authorization covers that delete and that readback only.

**Expected readback:**
- the 10 slugs in `supabase/functions/`, each with the same version, `verify_jwt` and update time as G3-R1;
- `vendor-application-notify` absent.

If the Management API reports it as `REMOVED` rather than absent, that is recorded as removed.

**Afterwards (separate, repository only):**
- A-4 "retired";
- retire the S1 `vendor-application-notify` probes (Q-S2a-4);
- update `EDGE-FUNCTION-RECOVERY.md` with the delete time;
- the owner decides OV-5 (past logs).

**Recovery:** the source is in git at `afd96d4` (`supabase/functions/vendor-application-notify/`, see `EDGE-FUNCTION-RECOVERY.md`). Redeploying it would need its own authorization and is not proposed.

**Alternative:** the owner deletes it in the dashboard (Edge Functions → `vendor-application-notify` → settings → delete), and the agent runs only the readback, under the same authorization with the delete line removed.

### 10.4a G3-09 result (2026-12-15 ET)

**Authorization** (the owner, 2026-12-15 ET, verbatim):
> I confirm I know of no external caller of vendor-application-notify and nobody relies on its team email. I authorize G3-09 on December 15, 2026 ET only. From one session, follow the preflight in §10.4 of the S2a packet, undeploy only that function from the verified production mercurius-marketplace project, and run one reviewed metadata readback. Confirm the retired function is gone or marked REMOVED and the other ten are unchanged from G3-R1. Stop and report any discrepancy without retrying. This authorization covers that undeploy and readback only.

The first sentence is the owner's **OV-3** (no known outside caller) and **OV-4** (nobody relies on its team email) statement.

**Preflight** (2026-12-15, 16:05 UTC / 11:05 EST):

| Check | Observation |
|---|---|
| G3-R1 | Recorded in §10.3a with `vendor-application-notify` present (ACTIVE v101) |
| `main` CI | `origin/main` is still `a24b178`. Latest `main` run 49540222067, push, on `a24b178`: success, attempt 1. No `supabase/` change after `a24b178` |
| Worktree | A clean detached worktree at `a24b178` (`../mm-phase8-g309`), `git status --porcelain` empty. `supabase/functions/` holds the 10 declared slugs and no `vendor-application-notify` |
| Filter | `scripts/phase8-s1-filter.mjs` blob `2800443231acab7785c611f86f3798b3f2ce652a` (committed and working copy), as for G3-R1 |
| Delete command | `supabase@2.116.0 functions delete --help` read locally first, with no hosted call: it takes the function name and `--project-ref`, and shows no confirmation prompt |
| Linked project | The main checkout's `supabase/.temp/project-ref` equals `linked-project.json`'s ref (name `mercurius-marketplace`), `project_id` in `supabase/config.toml` and the host of the Supabase URL in `.env.local`. This is the same source as R4 and G3-R1. Checked, not printed |
| Overrides | No `SUPABASE_*` variable set |
| One session | The three other agent sessions on this machine were idle at 16:05 UTC. Only this session ran the delete and the readback |

**Delete**, once, from the clean worktree. `npx -y supabase@2.116.0 functions delete vendor-application-notify --project-ref <ref>` (stdin closed): started 16:05:41Z, ended 16:05:49Z, **exit 0**. Output, with the ref replaced:

```
{"function_slug":"vendor-application-notify","project_ref":"<ref>","message":"Deleted Edge Function."}
```

**Readback**, once, from the same worktree. `node scripts/phase8-s1-filter.mjs functions --project-ref <ref>`: started 16:05:53Z, ended 16:05:59Z, **exit 0**. Filter output, verbatim:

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
vendor-invite ACTIVE v102 verify_jwt=true updated=2026-11-27T16:01:46.589Z
```

| Comparison | Observation |
|---|---|
| `vendor-application-notify` | **Absent** from the listing. It is not listed as `REMOVED` either |
| The other 10 | `diff` against the §10.3a output with the `vendor-application-notify` line removed: **identical**. The status, version, `verify_jwt` and update time of each are unchanged from G3-R1 and R4 |
| Unexpected slugs or refusals | None |
| Discrepancy | None, so no retry was needed and none was made |

**A-4:** retired on hosted, 2026-12-15 16:05:49Z (end of the delete).

**Not done:**
- No function was invoked or downloaded, and no function URL was requested.
- No other function was deleted or deployed.
- No secret was changed and no log was read.
- No second delete or listing was made.
- The temporary worktree was removed afterwards.
- The raw outputs, which contain the ref, were kept only in the session's scratch directory.

**Still to do** (repository only, separate; none done on this branch):
- ~~mark A-4 "retired" in the inventory~~ **done 2026-12-15 ET** (inventory A-4: Present, retired);
- ~~retire the S1 `vendor-application-notify` probes (Q-S2a-4)~~ **done 2026-12-15 ET**: `scripts/phase8-s1-security-readback.sql` blob `a7a9a4f…`, proposed in S1 record §9;
- ~~record the delete time in `EDGE-FUNCTION-RECOVERY.md`~~ **done 2026-12-15 ET**;
- the owner decides OV-5 (past logs).

### 10.5 Not done

- Apart from G3-R1 (§10.3a) and G3-09 (§10.4a), each run once under its own owner authorization: no hosted read, listing, undeploy, migration, dry run, push, deployment or activation.
- No Supabase dashboard or Management API access; the OV-1 evidence above is GitHub metadata and public documentation only.
- CI not rerun.
