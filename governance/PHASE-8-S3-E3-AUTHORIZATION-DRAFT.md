# Phase 8 S3 E-3: one read-only production query of stored URL origins — DRAFT authorization (TRACE-170)

**Status: draft for Codex review. Not given; nothing has run on production.** This is the text the owner would give, in their own words or by reference, to authorize one hosted read: evidence **E-3** of the [S3 record](PHASE-8-S3-SECURITY-HEADERS.md) §7. The query, its output check and the synthetic evidence are in S3 record §15.
**Prepared by:** Claude, 2026-12-17 ET, on branch `claude/phase8-s3-e3-prep` from `main` `bd1849b` (#312 merge). The owner's instruction for this branch authorizes preparation, synthetic tests and this draft only: "Do not run any production read."
**Why:** S3c (an enforcing CSP) would block any image or direct video whose host the policy does not name. Production rows can name hosts the repository cannot see, among them signed Storage URLs from a project other than today's, and the admin's free-text "Promotional video URL" (S3b F-1). E-3 lists those hosts without reading anything else.

## 1. What would be authorized

One run, by one session, on one ET date, of one `SELECT` against the linked production Supabase project, followed by an offline check of its saved output:

From the main checkout, as for the S1 reads, with `W` the worktree checked out at the reviewed commit:

```
npx supabase db query --linked -o csv -f "$W/scripts/phase8-s3-e3-url-origins.sql" \
  > .phase5-local/phase8-s3/e3-origins.csv 2> .phase5-local/phase8-s3/e3-origins.err
node "$W/scripts/phase8-s3-e3-check.mjs" --project-ref "$(cat supabase/.temp/project-ref)" \
  < .phase5-local/phase8-s3/e3-origins.csv
```

`supabase/.temp/project-ref` is tracked in the repository, so every checkout is linked. `--linked` is used only here, and the synthetic check never uses it.

- **The query** (`scripts/phase8-s3-e3-url-origins.sql`, reviewed commit and blob in §4) is one statement. It names no writing command, and a test pins that. It reads four columns and nothing else:
  - `contractors.logo_url` (`img-src`);
  - `contractor_gallery.image_url` (`img-src`);
  - `job_photos.photo_url` (`img-src`, admin disputes);
  - `contractors.video_url` (`media-src`), only for values the app does not embed as YouTube or Vimeo. It uses the app's own regexes from `ProfileBusinessFacts.tsx`.
- **It returns** one row per distinct origin and field, `scheme://host[:port]` with no count, and 44 fixed rows: 11 rejection labels × 4 fields, each with a count. It never returns a path, query string, fragment, user name, password, row id or raw value. A value becomes an origin only if every check passes. Anything else is counted under a label and not shown.
- **Load:** three sequential scans of small tables under an `ACCESS SHARE` lock. Nothing is written, and no lock blocks writers.
- The output files go in the git-ignored `.phase5-local/` folder. The `.err` file is read for the exit status and error text only.

**Not authorized by this draft:**
- any other query, table, column or project;
- an edited query, or a retry after a failure;
- reading the saved CSV before the checker passes;
- any Storage, Auth, Vercel, PostHog or Sentry read;
- requesting any of the URLs;
- any write, migration, configuration change, merge or deployment.

## 2. What is recorded, and how

- **If the checker passes (exit 0):** its printed output is recorded in full. That is the header; the origin rows, with every `*.supabase.co` label replaced by `<ref>` for the linked project or `<other-supabase-ref-N>` for any other project; the 44 label counts; and four summary lines (`origins`, `rejected`, `may_hide_origin` per field).
- **If the query exits non-zero:** record the exit code and the first error line. If that line contains a value, record only the error class. Stop.
- **If the checker refuses (exit 2):** record its one line (`refused: <check> lines=<n> [line=<k>]`, never a value). Stop. Do not open the CSV, edit the query or rerun.
- Also recorded: start and end time (UTC), CLI version, `main` commit, and the blobs checked in §4.

**Checks applied to the record (S3 record §15.4):**
1. Each origin is compared with the deployed report-only policy (E-1, S3 record §14). For the three image fields, that is `img-src 'self' data: blob: https://<ref>.supabase.co`. For direct video, there is no `media-src`, so the policy falls back to `default-src 'self'`.
2. Every origin outside those lists is an observation for Codex. Under S3c it would be blocked.
3. Any `<other-supabase-ref-N>` is an observation: stored URLs from another Supabase project.
4. Non-zero `may_hide_origin` counts (`scheme_relative`, `nonstandard_slashes`, `userinfo`, `host_invalid`, `port_invalid`, `control_char`) mean E-3 is incomplete for that field. Those values can only be checked by E-5 or by a further reviewed query.
5. `relative` counts load from the site itself (`'self'`). For `job_photos.photo_url`, a non-zero count confirms observation O-E3-1.

## 3. What E-3 establishes, and what it does not

**Establishes**, for the instant it runs:
- the hosts that stored image URLs and direct videos would make a browser load from;
- whether each host is inside the current report-only policy;
- whether any stored URL points at another Supabase project;
- how many values cannot be resolved to a host by the strict parser.

This answers the data half of Q-S3-7 (`media-src`) and lists the `img-src` additions, or the data clean-up, that S3c would need.

**Does not establish:**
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

   At prepare time (`git hash-object`): SQL `d6f763a0…`, checker `931a4d7b…`, fixtures `70ac343c…`. They are recomputed on the final commit.
3. `npx vitest run scripts/phase8-s3-e3-check.test.mjs` passes offline (97 tests at prepare time).
4. No migration after `20261218001000` changes `contractors.logo_url`, `contractors.video_url`, `contractor_gallery.image_url` or `job_photos.photo_url`. No change to `ProfileBusinessFacts.tsx`'s video classification either; the test pins it.
5. The CLI is the repository's Supabase CLI 2.116.0. The linked project is production, verified the same way as the S1 runs: `supabase/.temp/project-ref` matches the owner-confirmed production reference, without printing it.
6. One session, one ET date, one recorded UTC start time. If any check fails, stop and record which check failed.

## 5. Text for the owner to give (fill in the date)

> I authorize E-3 for TRACE-170 Phase 8 S3, on ____-__-__ ET, once, by one session: run `scripts/phase8-s3-e3-url-origins.sql` from reviewed commit `<reviewed-commit>` against the linked production Supabase project with Supabase CLI 2.116.0 and `supabase db query --linked -o csv`, after the §4 checks pass. Save the output only to the git-ignored `.phase5-local/phase8-s3/` folder and pass it through `scripts/phase8-s3-e3-check.mjs` before anyone reads it. Record only what the draft §2 allows. If the query or the checker fails, record the failure and stop. No retry, no edited SQL, no other query, no request to any stored URL, and no write, migration, merge, deployment or configuration change.

## 6. Where the result goes

S3 record §7 (E-3) and a new dated subsection; the TRACE-170 row. Q-S3-7 and the S3c `img-src`/`media-src` list are then proposed from it for Codex review. They are not decided by the run.
