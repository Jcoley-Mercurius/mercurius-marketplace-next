# Phase 8 S3 Q-E3-5: one linked format rehearsal before E-3 — DRAFT authorization (TRACE-170)

**Status: merged in #322 as `92c0e30` (2026-12-20T15:27:07Z; no GitHub review recorded on the PR). Files pinned to that commit in §5 and §7; Q-R-1..4 recommendations in §9 await Codex's ruling. Authorized by the owner for 2026-12-21 ET and run once that day: PASS (`bytes: identical`, checker passed, `exit=0`). The authorization is spent; another run needs a new one.** Result: [S3 record](PHASE-8-S3-SECURITY-HEADERS.md) §20. Final handoff: §19 there. The text below is kept as it stood for the run. This is the text the owner would give, in their own words or by reference, to authorize the one hosted read that [E-3 draft](PHASE-8-S3-E3-AUTHORIZATION-DRAFT.md) §4 check 7 requires before E-3 can run. It authorizes nothing else: **not E-3 and not E-5.** Evidence and offline results: [S3 record](PHASE-8-S3-SECURITY-HEADERS.md) §18.
**Prepared by:** Claude, 2026-12-19 ET, on branch `claude/phase8-s3-q-e3-5-rehearsal` from `main` `7a69459` (#320 merge). The owner's instruction for this branch: "Prepare only the Q-E3-5 CSV format rehearsal required by the merged E-3 runbook §4 check 7. … Return the draft for review. Do not run the hosted rehearsal, E-3, or E-5. Keep CSP report-only. No merge, deployment, migration, or activation."
**Why:** Q-E3-5 ruling (relayed 2026-12-19 ET; S3 record §17.5): "rehearse the format first". E-3 goes through the Supabase Management API (`--linked`), and its checker refuses any output whose format differs from what it requires. A refusal shows no data but spends E-3's one authorized read. The direct-connection path (`--db-url`) is already tested; the Management API path is not.

## 1. What would be authorized

One run, by one session, on one ET date, of one `SELECT` of fixed synthetic constants against the linked production Supabase project, through the Management API. Its saved output is compared byte for byte with a committed fixture and passed through the unchanged E-3 checker.

**The query** (`scripts/phase8-s3-q-e3-5-format-rehearsal.sql`, blob in §5):
- one statement: `select field, directive, kind, value, count from (values …) as r(field, directive, kind, value, count) order by field collate "C", kind collate "C", value collate "C";`
- 53 constant rows. It names **no table, view, function or schema**, so it reads no stored data and takes no relation lock. A test pins that, and that it names no writing command.
- Every value is invented: reserved example hosts (RFC 2606), one documentation address (RFC 5737), and the synthetic Supabase references of the E-3 fixtures (`abcdefghijklmnopqrst`, `mnopqrstuvwxyzabcdef`). The counts are arbitrary.
- It matches E-3's output in shape: the same five columns in the same order, every column `text` (the first tuple casts all five), origin rows with count `-`, all 44 label rows (11 labels × 4 fields), and E-3's `order by` clause. Tests pin each of these against `scripts/phase8-s3-e3-url-origins.sql`.

**Expected output** (`scripts/phase8-s3-q-e3-5-expected.csv`): 54 lines (header and 53 rows), 3,130 bytes, LF only, no CR, no quoting, one trailing LF. SHA-256 `15b49e442ec7355d820f84376a743042af2c28f3a09d7d85198bd4dd5a58c5e4`. CLI 2.116.0 over a direct connection to a throwaway container printed exactly these bytes, twice (S3 record §18.3).

**Not authorized by this draft:**
- E-3, E-5, or any other query, table, column or project;
- an edited query, or a second run, whether the first passes or fails;
- opening the saved output or error file;
- any Storage, Auth, Vercel, PostHog or Sentry read;
- any write, migration, configuration change, merge or deployment.

## 2. Commands

Run from the main checkout, as for the S1 reads and E-3, as one block in one shell. Set `W` to a worktree checked out at the reviewed commit:

```
mkdir -p .phase5-local/phase8-s3
D=.phase5-local/phase8-s3
rc=0
npx supabase db query --linked -o csv -f "$W/scripts/phase8-s3-q-e3-5-format-rehearsal.sql" \
  > "$D/q-e3-5.csv" 2> "$D/q-e3-5.err" || rc=$?
if [ "$rc" -ne 0 ]; then
  node "$W/scripts/phase8-s3-e3-check.mjs" --query-failed "$rc" < "$D/q-e3-5.err"
  st=$?
elif cmp -s "$D/q-e3-5.csv" "$W/scripts/phase8-s3-q-e3-5-expected.csv"; then
  echo "bytes: identical"
  node "$W/scripts/phase8-s3-e3-check.mjs" --project-ref abcdefghijklmnopqrst < "$D/q-e3-5.csv"
  st=$?
else
  echo "bytes: differ"
  printf 'shape: bytes=%s lf=%s cr=%s quotes=%s header=%s last_byte=%s\n' \
    "$(wc -c < "$D/q-e3-5.csv" | tr -d ' ')" "$(wc -l < "$D/q-e3-5.csv" | tr -d ' ')" \
    "$(tr -cd '\r' < "$D/q-e3-5.csv" | wc -c | tr -d ' ')" "$(tr -cd '"' < "$D/q-e3-5.csv" | wc -c | tr -d ' ')" \
    "$(head -n 1 "$D/q-e3-5.csv" | grep -qx 'field,directive,kind,value,count' && echo same || echo different)" \
    "$(tail -c 1 "$D/q-e3-5.csv" | od -An -tx1 | tr -d ' \n')"
  node "$W/scripts/phase8-s3-e3-check.mjs" --project-ref abcdefghijklmnopqrst < "$D/q-e3-5.csv" > /dev/null
  st=$?
  [ "$st" -eq 0 ] && st=4
fi
echo "exit=$st"
(exit "$st")
```

- **`--project-ref abcdefghijklmnopqrst`** is the synthetic reference, not production's. The output contains only constants, so the real reference is never needed, never passed and never printed. The expected output is therefore the same on any project.
- **`exit=`** is the block's own status, kept after printing as in the E-3 block (`(exit "$st")`):
  - `0`: bytes identical to the fixture and the checker passed;
  - `2`: the checker refused (bytes necessarily differ);
  - `3`: the query failed (the classifier's line only);
  - `4`: bytes differ, but the checker passed. The format is not the fixture's even though the checker accepts it (for example, no trailing LF). E-3's checker would have passed such output; the rehearsal still fails, and Codex decides what it means;
  - any other status (for example `1`, `node` itself failing): a failure; record only the status.
- **The `shape:` line** prints only counts and two fixed words: byte count, LF count, CR count, double-quote count, whether line 1 equals the header exactly (`same`/`different`, never the line; a CR at its end makes it `different`), and the last byte in hex. It prints no content, so nothing the CLI might put in stdout (a notice, an account detail, a reference) reaches the terminal.
- **The checker's refusal** (exit 2) goes to stderr as `refused: <check>`, which names the failed check and nothing else. On the `bytes: differ` branch, the checker's stdout is discarded.
- On exit 0 the printed rows are the redacted constants, identical to §3's expected text. No production value can appear in them.
- **Load:** one constant `SELECT`; no table is scanned or locked.

## 3. What may be recorded

**On `exit=0`** (pass), in full:
- `bytes: identical`;
- the checker's output: the header, 53 rows, `# check passed` and four summary lines. The nine origin rows and the summary lines must read exactly:

  ```
  contractor_gallery.image_url,img-src,origin,https://<ref>.storage.supabase.co,-
  contractor_gallery.image_url,img-src,origin,https://photos.example.com,-
  contractors.logo_url,img-src,origin,http://img.example.org:8080,-
  contractors.logo_url,img-src,origin,https://198.51.100.7,-
  contractors.logo_url,img-src,origin,https://<ref>.supabase.co,-
  contractors.logo_url,img-src,origin,https://<other-supabase-ref-1>.supabase.co,-
  contractors.video_url,media-src,origin,https://media.example.com,-
  contractors.video_url,media-src,origin,https://player.vimeo.com,-
  job_photos.photo_url,img-src,origin,http://<ref>.supabase.co:54321,-
  # check passed
  # contractor_gallery.image_url: origins=2 rejected=4 may_hide_origin=3
  # contractors.logo_url: origins=4 rejected=15 may_hide_origin=0
  # contractors.video_url: origins=2 rejected=6 may_hide_origin=0 data_or_blob_outside_policy=2
  # job_photos.photo_url: origins=1 rejected=1024 may_hide_origin=0
  ```

  `<ref>` here is the synthetic reference, not production's. These counts are the constants' and describe no database;
- `exit=0`.

**On `exit=3`:** only `query failed: exit=<n> class=<class>` and `exit=3`. Do not open the CSV or `.err` file.
**On `exit=2`:** only `bytes: differ`, the `shape:` line, `refused: <check>` and `exit=2`.
**On `exit=4`:** only `bytes: differ`, the `shape:` line and `exit=4`.
**On any other status:** only `exit=<n>`.

**Always recorded:** start and end time (UTC), CLI version, `main` commit, the blobs and the fixture SHA-256 checked in §5, and the block's own status (`echo $?` after the block).

Nobody opens `.phase5-local/phase8-s3/q-e3-5.csv` or `.err`, in any outcome. They stay in the git-ignored folder.

## 4. Pass criteria and stop conditions

**The rehearsal passes only if all of these hold:**
1. the query exits 0;
2. the block prints `bytes: identical`: the saved output equals `scripts/phase8-s3-q-e3-5-expected.csv` byte for byte (SHA-256 `15b49e44…`). This implies one header line naming the five columns in E-3's order, LF endings, no CR, no quoting, rows in the query's order and one trailing LF;
3. the checker passes and prints exactly the §3 text;
4. the block prints `exit=0` and its own status is 0.

A pass satisfies E-3 draft §4 check 7. It does not authorize E-3, which still needs its own dated authorization and its own §4 checks.

**Stop conditions:**
- **Before the run:** any §5 check fails. Record which check failed, and do not run the query.
- **During the run:** the CLI prompts for anything (login, project choice, confirmation). Interrupt it, record `interrupted at prompt`, and stop. That counts as the one run.
- **After the run:** any outcome other than §4's pass. Record only what §3 allows for that outcome, and stop. No retry, no edited SQL or fixture, no inspection of the saved files, and E-3 stays blocked until Codex reviews the result and the owner decides.
- **After a pass:** stop too. One run only; E-3 is not started in the same session unless the owner has separately given E-3's own authorization.

## 5. Preconditions (R0) the session checks before the query

1. `main` contains the reviewed commit `92c0e3032022b6cd279a726b570ca08d8b6d1503` (#322 merge; `git merge-base --is-ancestor 92c0e30 origin/main`), and the latest `main` CI run succeeded.
2. Files in `W` (checked out at `92c0e30`) equal the pinned files:
   - `scripts/phase8-s3-q-e3-5-format-rehearsal.sql`: blob `8c870ada2555837a1e9c75d94a8c611dc7917d17`;
   - `scripts/phase8-s3-e3-check.mjs`: blob `a18ea454cadb39d9e202c8227791a0d092692e21` (the E-3 checker, unchanged by #322);
   - `scripts/phase8-s3-q-e3-5-expected.csv`: blob `e2742db5cec3bcf13f87b89db1e7de185caed6a9`, and `sha256sum` of the working-tree file equals `15b49e442ec7355d820f84376a743042af2c28f3a09d7d85198bd4dd5a58c5e4`. The working file is checked, not only the blob, so a checkout that converted line endings is caught.

   Check each with `git -C "$W" hash-object <file>` (the working file, not `HEAD:<file>`). These are the prepare-time blobs (S3 record §18.5), unchanged at the #322 head `4a1f438` and at `92c0e30` (S3 record §19.2). `.gitattributes` pins the fixture to LF.
3. `npx vitest run scripts/phase8-s3-q-e3-5-rehearsal.test.mjs scripts/phase8-s3-e3-check.test.mjs` passes offline (145 tests at prepare time).
4. The CLI is the repository's Supabase CLI 2.116.0, the version E-3 will use. The linked project is production, verified the same way as the S1 runs and E-3 §4 check 5: `supabase/.temp/project-ref` matches the owner-confirmed production reference, without printing it.
5. One session, one ET date, one recorded UTC start time.

## 6. What a pass establishes, and what it does not

**Establishes**, for CLI 2.116.0 on that date and the linked project:
- that `supabase db query --linked -o csv` renders a five-column, all-`text` result in E-3's row shape exactly as the direct-connection path renders it, byte for byte: column names and order, LF endings, no CR, no quoting, row order kept, one trailing LF;
- that the unchanged E-3 checker passes that output, so the format alone would not make E-3 refuse.

**Does not establish:**
- anything about production data. No table is read;
- that the Management API may read the four E-3 tables, or E-3's runtime, timeout or lock behaviour;
- the format of output larger than 53 rows and 3,130 bytes. E-3 prints 44 label rows plus one row per distinct origin, at most 200 per field before its checker refuses;
- the rendering of characters the constants do not use. E-3's SQL restricts its output to the same alphabet (lower-case origins, digits, `.-:/`, fixed labels and counts), which the constants cover;
- the format under any other CLI version, or on a later date.

## 7. Text for the owner to give (fill in the date)

> I authorize the Q-E3-5 format rehearsal for TRACE-170 Phase 8 S3, on ____-__-__ ET, once, by one session. Run `scripts/phase8-s3-q-e3-5-format-rehearsal.sql` (blob `8c870ada2555837a1e9c75d94a8c611dc7917d17`) from reviewed commit `92c0e3032022b6cd279a726b570ca08d8b6d1503` against the linked production Supabase project, through the Management API, with Supabase CLI 2.116.0 and `supabase db query --linked -o csv`. The query selects fixed synthetic constants and names no table. Use the rehearsal draft §2 command block as written, after the §5 checks pass. Save the output only to the git-ignored `.phase5-local/phase8-s3/` folder.
>
> Compare the saved output with `scripts/phase8-s3-q-e3-5-expected.csv` (SHA-256 `15b49e442ec7355d820f84376a743042af2c28f3a09d7d85198bd4dd5a58c5e4`) and pass it through `scripts/phase8-s3-e3-check.mjs` (blob `a18ea454cadb39d9e202c8227791a0d092692e21`) with the synthetic reference, as the block does. Nobody opens the saved output or error file. Record only what the draft §3 allows.
>
> Whether it passes or fails, stop after this one run. No retry, no edited SQL or fixture, no other query, and no write, migration, merge, deployment or configuration change. This does not authorize E-3 or E-5. CSP stays report-only.

## 8. Where the result goes

S3 record, a new dated subsection; E-3 draft §4 check 7 (satisfied or not); the TRACE-170 row. Codex reviews the result before any E-3 authorization is given.

## 9. Questions for Codex

| # | Question |
|---|---|
| Q-R-1 | Size: the rehearsal is 53 rows (3,130 bytes). E-3's output is 44 rows plus its distinct origins, unknown until it runs. Is 53 enough, or should the constants include more origin rows (each a literal tuple; no generated rows, to stay constants-only)? |
| Q-R-2 | Failure detail: on `exit=3` only the error class is recorded, as for E-3, although this query reads no stored data. Keep that, or may the owner (not the agent) read the `.err` file after a failed rehearsal? |
| Q-R-3 | Interval: should E-3 §4 check 7 also require that the rehearsal ran with the same CLI version within a set number of days of E-3, so that a CLI or API change between the two is less likely? |
| Q-R-4 | `exit=4` (bytes differ, checker passes): treated as a failed rehearsal. Agree, or should Codex be able to accept it from the `shape:` line alone (for example, a missing trailing LF)? |

**Recommendations (Claude, 2026-12-20 ET, final review handoff; for Codex to rule; none is a ruling).** None changes the §2 block, §3, §4 or the §7 text. Only Q-R-3 would change another document, the E-3 draft, and only if accepted.

| # | Recommendation | Why |
|---|---|---|
| Q-R-1 | **Keep 53 rows.** Record size as a limit, as §6 already does. | The rehearsal tests how rows are rendered, not how many fit. The 53 rows already cover every row form E-3 prints: origin rows with count `-`, label rows with counts from `0` to `1024`, a port, an IP address, the synthetic project reference and a second reference, and every label. More literal rows would add length but no new character or code path. E-3's own checker refuses above 200 origins per field, so its output is at most 844 rows (44 + 4 × 200). Testing size would need new SQL and a new fixture, so a new review, not an edit to this authorization. |
| Q-R-2 | **Keep the class only, and nobody opens `.err` during this run.** | This is the E-3 rule. `.err` can hold CLI or Management API text that names the project or account, and nothing the record needs comes from it. If the rehearsal fails, E-3 stays blocked either way. Whether the owner then reads `.err` is a separate decision made afterwards, outside this authorization, so §7 stays as written. |
| Q-R-3 | **Yes, and add it to E-3 §4 check 7 when E-3's authorization is prepared.** The rehearsal pass must have used the same CLI (2.116.0) and the same linked project, and E-3 must run within 7 ET days of the pass. Otherwise a new rehearsal needs its own authorization. | The CLI is pinned in the repository, but the Management API changes on Supabase's side, so a shorter gap makes it less likely the format changed in between. E-3 already needs its own dated authorization, so the window only limits how far apart the two dates can be. Not applied here: it changes the E-3 draft, not this one. |
| Q-R-4 | **Agree: `exit=4` fails, and the `shape:` line alone cannot clear it.** | The `shape:` line prints counts only, by design, so it cannot show which bytes differ. A harmless missing trailing LF looks the same as changed values the checker cannot know about: it checks form and order, not the constants' counts. Telling them apart means reading the file, which this authorization forbids. After `exit=4`, E-3 stays blocked until Codex and the owner decide the next step (for example, a new rehearsal with a reviewed, wider `shape:` line). |
