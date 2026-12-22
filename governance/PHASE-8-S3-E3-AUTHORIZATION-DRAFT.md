# Phase 8 S3 E-3: one read-only production query of stored URL origins — DRAFT authorization (TRACE-170)

**Status: authorized by the owner for 2026-12-22 ET with pins commit `e50bd9fafdec794a2f6b164d05dca904dddb023d`, SQL blob `d6f763a0f8579e89e190c84b9b706ee18b4d6a30`, checker blob `a18ea454cadb39d9e202c8227791a0d092692e21` (given in the authorization; §4 and §5 below keep their placeholders as merged), and run once that day: checker passed, `exit=0`. The authorization is spent; another run needs a new one. Result: [S3 record](PHASE-8-S3-SECURITY-HEADERS.md) §21.** Before that it was a draft for Codex re-review, revised after Codex review of `c219a76` (#315, merged as `33208e1`) and again by the follow-up of 2026-12-19 ET. This is the text the owner would give, in their own words or by reference, to authorize one hosted read: evidence **E-3** of the [S3 record](PHASE-8-S3-SECURITY-HEADERS.md) §7. The query, its output check and the synthetic evidence are in S3 record §15.
**Prepared by:** Claude, 2026-12-17 ET, on branch `claude/phase8-s3-e3-prep` from `main` `bd1849b` (#312 merge). The owner's instruction for this branch authorizes preparation, synthetic tests and this draft only: "Do not run any production read."
**Revised by:** Claude, 2026-12-18 ET, on branch `claude/phase8-s3-e3-review-fixes` from `main` `bea7d95` (#311 merge), with the corrections and dispositions in S3 record §16. The owner's instruction for the revision: "No hosted checks, reset, merge, deploy, paid setup, or activation. Keep CSP report-only."
**Follow-up:** Claude, 2026-12-19 ET, on branch `claude/phase8-s3-e3-runbook-followup` from `main` `33208e1` (#315 merge), with the corrections in S3 record §17: the command block keeps its exit status after printing it; redacted aliases are candidate project references; `relative` counts are inventory evidence only; Q-E3-5..7 recorded. The owner's instruction: "Leave the authorization undated, preserve unrelated edits, and keep CSP report-only. No production reads, merge, deployment, or activation."
**Why:** S3c (an enforcing CSP) would block any image or direct video whose host the policy does not name. Production rows can name hosts the repository cannot see, among them signed Storage URLs from a project other than today's, and the admin's free-text "Promotional video URL" (S3b F-1). E-3 lists those hosts without reading anything else.

## 1. What would be authorized

One run, by one session, on one ET date, of one `SELECT` against the linked production Supabase project. Its saved output is checked offline only if the query exits 0.

Run it from the main checkout, as for the S1 reads, as one block in one shell. Set `W` to the worktree checked out at the reviewed commit:

```
mkdir -p .phase5-local/phase8-s3
rc=0
npx supabase db query --linked -o csv -f "$W/scripts/phase8-s3-e3-url-origins.sql" \
  > .phase5-local/phase8-s3/e3-origins.csv 2> .phase5-local/phase8-s3/e3-origins.err || rc=$?
if [ "$rc" -eq 0 ]; then
  node "$W/scripts/phase8-s3-e3-check.mjs" --project-ref "$(cat supabase/.temp/project-ref)" \
    < .phase5-local/phase8-s3/e3-origins.csv
else
  node "$W/scripts/phase8-s3-e3-check.mjs" --query-failed "$rc" < .phase5-local/phase8-s3/e3-origins.err
fi
st=$?
echo "exit=$st"
(exit "$st")
```

`supabase/.temp/project-ref` is tracked in the repository, so every checkout is linked. `--linked` is used only here, and the synthetic check never uses it.

- **The gate.** The checker reads the CSV only if the query exits 0. The failure classes are a fixed list matched against the CLI's likely messages; anything else is `unrecognized`, and only the class name is printed (Q-E3-7 ruling, relayed 2026-12-19 ET: keep the list).
  - On a non-zero exit, nobody opens the CSV or the `.err` file. The checker's `--query-failed` form reads `.err` and prints one line: `query failed: exit=<n> class=<class>`.
  - The class comes from a fixed list: `no_stderr`, `auth`, `forbidden`, `not_linked`, `rate_limited`, `timeout`, `network`, `permission`, `sql`, `server`, `unrecognized`. The error text itself is never printed.
  - The final `exit=<n>` line is the exit status of whichever step ran: 0 the checker passed, 2 the checker refused, 3 the query failed.
  - After printing it, the block keeps that status as its own: `st` holds it, and `(exit "$st")` sets `$?` to it without closing the shell. *Corrected 2026-12-19 (S3 record §17): the block ended with `echo "exit=$?"`, so its own status was always the `echo`'s, 0, even after a refusal or a failed query.*
  - Any status other than 0, 2 or 3 (for example 1, `node` itself failing) counts as a failure: record only the status and stop.
  - Rehearsed against a stubbed `npx` only: S3 record §16.4, and for 0, 2 and 3 with the status kept, §17.3.
- **Transport (corrected; S3 record §16.3).**
  - `--linked` sends the query to the Supabase Management API's query endpoint over HTTPS, authenticated by the CLI's access token. The CLI's help says: "Queries the linked project's database via Management API". It opens no database connection.
  - The synthetic check (S3 record §15.4) used `--db-url`, a direct Postgres connection to a throwaway container. It therefore tested the SQL's results, the checker, and the CLI's `-o csv` rendering of rows read directly. It did not exercise the Management API path.
  - Three things support the expected format of the hosted output:
    - the same CLI, 2.116.0, renders both;
    - every output column is `text` in the SQL, so no number or NULL needs rendering;
    - the earlier S1 hosted reads through `--linked -o csv` (git-ignored outputs, inspected for shape only) had one header line, LF endings, no CR and one trailing LF. The checker requires exactly that.
  - If the format still differs, the checker refuses. No data is shown, but the one authorized read is spent.
  - **Q-E3-5 ruling (relayed 2026-12-19 ET): rehearse the format first.** The Management API's `-o csv` output is to be checked by a separate hosted read, under its own authorization, before E-3 runs (§4 check 7). That rehearsal is drafted separately, with its own authorization text, in the [Q-E3-5 rehearsal draft](PHASE-8-S3-Q-E3-5-REHEARSAL-DRAFT.md) (S3 record §18). This draft does not authorize it, and it does not authorize E-3.

- **The query** (`scripts/phase8-s3-e3-url-origins.sql`, reviewed commit and blob in §4) is one statement. It names no writing command, and a test pins that. It reads four columns and nothing else:
  - `contractors.logo_url` (`img-src`);
  - `contractor_gallery.image_url` (`img-src`);
  - `job_photos.photo_url` (`img-src`, admin disputes);
  - `contractors.video_url` (`media-src`), only for values the app does not embed as YouTube or Vimeo. It uses the app's own regexes from `ProfileBusinessFacts.tsx`.
- **It returns** one row per distinct origin and field, `scheme://host[:port]` with no count, and 44 fixed rows: 11 rejection labels × 4 fields, each with a count. It never returns a path, query string, fragment, user name, password, row id or raw value. A value becomes an origin only if every check passes. Anything else is counted under a label and not shown.
- **Load:** three sequential scans of small tables under an `ACCESS SHARE` lock. Nothing is written, and no lock blocks writers.
- The output files go in the git-ignored `.phase5-local/` folder. No person opens either file. The checker reads the CSV only after exit 0, and the classifier reads the `.err` file only after a non-zero exit.

**Not authorized by this draft:**
- any other query, table, column or project;
- an edited query, or a retry after a failure;
- reading the saved CSV before the checker passes;
- any Storage, Auth, Vercel, PostHog or Sentry read;
- requesting any of the URLs;
- any write, migration, configuration change, merge or deployment.

## 2. What is recorded, and how

- **If the checker passes (exit 0):** its printed output is recorded in full:
  - the header;
  - the origin rows, with every Supabase project reference replaced: `<ref>` for the linked project, `<other-supabase-ref-N>` for any other candidate. One candidate keeps the same `N` in every host form and field. Service labels and ports are kept, for example `https://<ref>.storage.supabase.co` and `http://<other-supabase-ref-1>.supabase.co:54321`;
  - `<other-supabase-ref-N>` is a **candidate** project reference, not a confirmed project. The checker replaces the first label of any `*.supabase.co`/`.in` host, and any later label shaped like a reference, without knowing whether a project of that name exists (Q-E3-6). A hypothetical `cdn.<ref>.supabase.co` would print as `<other-supabase-ref-N>.<ref>.supabase.co`;
  - the 44 label counts;
  - four summary lines: `origins`, `rejected` and `may_hide_origin` per field, plus `data_or_blob_outside_policy` on the `contractors.video_url` line.
- **If the query exits non-zero:** record only the classifier's line, `query failed: exit=<n> class=<class>`. Do not open the CSV or the `.err` file. Stop.
- **If the checker refuses (exit 2):** record only its line, `refused: <check>`. It names the failed check and nothing else: no line number, line count or value. Stop. Do not open the CSV, edit the query or rerun.
- Also recorded: start and end time (UTC), CLI version, `main` commit, and the blobs checked in §4.

**Checks applied to the record (S3 record §15.4):**
1. Each origin is compared with the deployed report-only policy (E-1, S3 record §14). For the three image fields, that is `img-src 'self' data: blob: https://<ref>.supabase.co`. For direct video, there is no `media-src`, so the policy falls back to `default-src 'self'`.
2. Every origin outside those lists is an observation for Codex. Under S3c it would be blocked.
3. Any `<other-supabase-ref-N>` is an observation: stored URLs that name a candidate project reference other than the linked one. E-3 does not establish that the candidate is a project, which project it is, or who owns it. *Corrected 2026-12-19 (S3 record §17): this read "stored URLs from another Supabase project".*
4. Non-zero `may_hide_origin` counts (`scheme_relative`, `nonstandard_slashes`, `userinfo`, `host_invalid`, `port_invalid`, `control_char`) mean E-3 is incomplete for that field. Those values can only be checked by E-5 or by a further reviewed query.
5. `relative` counts are inventory evidence only: how many stored values, at that instant, have no scheme and no host. A browser would resolve such a value against the site (`'self'`), so it needs no CSP addition. The count does not show which values any page renders, whether a load succeeds, or how many disputes are affected. For `job_photos.photo_url` it is consistent with observation O-E3-1 (a path rendered without signing) but does not confirm it. *Corrected 2026-12-19 (S3 record §17): this read "a non-zero count confirms observation O-E3-1".*
6. A non-zero `data_or_blob_outside_policy` on the `contractors.video_url` line is an observation that matters for the CSP. It is the sum of that field's `scheme_data` and `scheme_blob` counts.
   - The app plays those values through `<video src>`. With no `media-src`, the policy falls back to `default-src 'self'`, which allows neither `data:` nor `blob:`.
   - Today each such load is a report-only violation. Under S3c it would be blocked.
   - It feeds Q-S3-7: add `media-src`, or restrict the field.
   - For the three image fields, `img-src` already lists `data:` and `blob:`, so their counts are not flagged.

## 3. What E-3 establishes, and what it does not

**Establishes**, for the instant it runs:
- the hosts that stored image URLs and direct videos would make a browser load from;
- whether each host is inside the current report-only policy;
- whether any stored URL names a candidate Supabase project reference other than the linked one (§2 check 3);
- how many values cannot be resolved to a host by the strict parser, and how many are relative (inventory only, §2 check 5).

This answers the data half of Q-S3-7 (`media-src`) and lists the `img-src` additions, or the data clean-up, that S3c would need.

**Does not establish:**
- whether a candidate reference names a real project, or whose;
- whether a URL still works (signed tokens, deleted objects);
- which values any page actually shows (it reads every row, whatever the vendor's state);
- browser behaviour, including Safari, Firefox and redirects;
- origins added after the run. The admin video field is free text, so new hosts can appear at any time until input is restricted or a check repeats.

E-5 (a production console observation) remains necessary.

## 4. Preconditions (R0) the session checks before the query

1. `main` contains the reviewed commit of this branch (`<reviewed-commit>`, filled in after Codex review), and the latest `main` CI run succeeded.
2. Blob hashes at the reviewed commit equal the files run:
   - `scripts/phase8-s3-e3-url-origins.sql`: `<blob>`;
   - `scripts/phase8-s3-e3-check.mjs`: `<blob>`.

   At revision time (`git hash-object`; S3 record §16.5): SQL `d6f763a0…`, unchanged since `c219a76`; checker `a18ea454…`; fixtures `8ad03824…`. They are recomputed on the final commit.
3. `npx vitest run scripts/phase8-s3-e3-check.test.mjs` passes offline (122 tests at revision time; 97 at prepare time).
4. No migration after `20261226001000` changes `contractors.logo_url`, `contractors.video_url`, `contractor_gallery.image_url` or `job_photos.photo_url`. That is the latest migration on `main` `f0bca40`, file 261. The six migrations #311 added (`20261220001000`–`20261225001000`) and the one #314 added (`20261226001000`) were checked at revision time and touch none of them (S3 record §16.2). `ProfileBusinessFacts.tsx`'s video classification must not change either; the test pins it.
5. The CLI is the repository's Supabase CLI 2.116.0. The linked project is production, verified the same way as the S1 runs: `supabase/.temp/project-ref` matches the owner-confirmed production reference, without printing it.
6. One session, one ET date, one recorded UTC start time. If any check fails, stop and record which check failed.
7. The Q-E3-5 format rehearsal has run under its own authorization, and its result shows the `--linked -o csv` format the checker requires (one header line, LF endings, no CR, one trailing LF). Until then, E-3 does not run. The rehearsal and its pass criteria: [Q-E3-5 rehearsal draft](PHASE-8-S3-Q-E3-5-REHEARSAL-DRAFT.md) §4 (`exit=0`: output byte-identical to `scripts/phase8-s3-q-e3-5-expected.csv`, and this checker passes). **Satisfied 2026-12-21 ET** (S3 record §20): one authorized run, CLI 2.116.0, `exit=0`; Codex reviews the result before any E-3 authorization is given. This does not authorize E-3.

## 5. Text for the owner to give (fill in the date)

> I authorize E-3 for TRACE-170 Phase 8 S3, on ____-__-__ ET, once, by one session. Run `scripts/phase8-s3-e3-url-origins.sql` (blob `<blob>`) from reviewed commit `<reviewed-commit>` against the linked production Supabase project, through the Management API, with Supabase CLI 2.116.0 and `supabase db query --linked -o csv`. Use the draft §1 command block as written, after the §4 checks pass. Save the output only to the git-ignored `.phase5-local/phase8-s3/` folder.
>
> Only if the query exits 0, pass the saved CSV through `scripts/phase8-s3-e3-check.mjs` (blob `<blob>`) before anyone reads it. If the query exits non-zero, record only its exit status and the checker's error class, and do not open the output or error files. If the checker refuses, record only its exit status and the name of the failed check. Record only what the draft §2 allows.
>
> After any failure, stop. No retry, no edited SQL, no other query, no request to any stored URL, and no write, migration, merge, deployment or configuration change. CSP stays report-only.

## 6. Where the result goes

S3 record §7 (E-3) and a new dated subsection; the TRACE-170 row. Q-S3-7 and the S3c `img-src`/`media-src` list are then proposed from it for Codex review. They are not decided by the run.
