# Vendor portal visual prototype (Overview and Profile)

Status: **visual prototype for review. Not accepted, not released, independent of Phase 7.**
No migration, no hosted change, no new product policy. Base commit `4d887cb`.
Traceability: TRACE-166. Revision 2 (2026-12-08) applies the four review corrections below.

Open `review.html` for matched before/after screenshots (1440 px and 390 px) of three
synthetic accounts, plus seven walkthroughs. Every business, job, amount and photo is synthetic.

## Run it locally

```bash
node tests/fixtures/vendor-prototype-server.mjs
```

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55831 NEXT_PUBLIC_SUPABASE_ANON_KEY=mds-synthetic-anon-key npm run build
```

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55831 NEXT_PUBLIC_SUPABASE_ANON_KEY=mds-synthetic-anon-key npx next start --hostname 127.0.0.1 --port 3103
```

```bash
node tests/prototype/capture-vendor-portal.mjs after ./test-results/vendor-portal
```

The fixture stands in for Supabase with synthetic rows only. Switch accounts with
`POST http://127.0.0.1:55831/__scenario {"name":"review"|"listed"|"quiet"|"preparing"|"stale"|"expired"|"lapsed"|"docsfail"}`; the capture
script does this and signs in with a synthetic vendor session cookie.

## Where the prototype differs from current product behavior

1. **Queue counts.** Today the Overview and Jobs & Requests count the same records with
   different rules (the baseline shows 1/2/2 on Overview and 2/1/3 on Jobs). Both now use
   `src/lib/vendorJobQueues.ts`, and each tile deep-links with `/vendor/jobs?queue=`. The
   Jobs tab now follows the `queue` parameter, so direct links, Back and Forward work.
2. **Offers: queue membership is not the same as "you can respond".** The Offers count is
   still every record in the queue, including requests Mercurius is still preparing. Only
   offers the vendor can answer now (offered to them, response window open) produce
   "Review offers" and the accent tile. Preparation records and closed windows get their own
   plain lines owned by Mercurius, with no deadline wording. The Overview now runs the same
   stale-offer expiry as Jobs before it reads; if that call fails, the clock rule still
   keeps a past-deadline offer from being presented as actionable.
3. **"Completed" is renamed "Closed work"** on the Jobs tab, heading and empty state,
   because that queue includes cancelled records.
4. **Quote-only guidance.** The current checklist tells every vendor to "Add at least one
   live price". The prototype treats a published quote option as a complete offer. For a
   vendor who is not publicly listed, saved quote options are described as saved and ready
   for Mercurius to review, not as visible to homeowners.
5. **Setup, public listing and booking access are three separate facts.** Mercurius approval
   is no longer a row in the vendor's checklist; it is the public listing fact, owned by
   Mercurius. Service ZIP codes moved from the Overview to the Profile.
6. **Booking notice is compact** but keeps the TRACE-104 disclosure as a labelled landmark:
   "Homeowner booking has not opened to the public yet", and that only invited homeowners
   can book, so offers are rare and may not arrive at all.
7. **Compliance warnings.** The page-level renewal notice (TRACE-072) is hidden on the
   Overview only while the Overview itself shows the same warning, wording and actions
   under "Needs attention" (lapsed first, with the payout hold line for a lapsed bank
   authorization). If the Overview cannot load, the notice shows as before. If the
   compliance read fails, the Overview says document status could not be checked instead
   of showing a clean state. Other vendor pages always show the notice.
8. **Tax form (W-9) and in-portal agreement signing do not exist today.** Both are shown as
   proposed interactions with sample data; nothing is uploaded, signed or saved. A real tax
   form needs owner-approved storage, access and retention rules first.
9. **Performance (views, service selections) is sample data.** No vendor-facing view or
   selection events exist. Conversion metrics are held back until provider attribution is
   verified.
10. **Public sharing is gated on the confirmed listing readback** in both the Profile and
    Marketing Tools. Today Marketing Tools copies the listing link regardless of listing
    state; in the prototype an unlisted vendor sees "Not listed yet", and a failed readback
    offers "Check again" instead of a link.
11. **"Last saved preview"** is a new Profile panel. It shows the vendor's last saved
    fields, not a render of the homeowner page, and is labelled that way. "Edit offer" opens
    the existing Pricing & Packages page; there is no inline offer editor. Coverage is one
    service area per vendor, not per service.
12. **Removed from the Overview:** launch readiness checklist, operational scorecard grid,
    profile strength tile, workload card, next best actions, growth analytics placeholder,
    and the large booking and soft-launch banners. Sidebar navigation is unchanged.
13. **Contrast fixes** on existing Profile and Marketing text that measured 4.34:1 on the
    sage tint (now `text-foreground/80`).

## Verification (revision 2)

Local run with Node 24.23.0 and the repo's Playwright 1.62.1. The pinned Chromium build
(1234) could not be downloaded in the cloud container, so the container's Chromium 1243 was
used through a local, uncommitted config. CI on the pinned browser has not run.

- `npm run typecheck`, `npm run lint`, `npm run scan:secrets`: pass.
- `npm run test:unit`: 1,769 passed in 106 files (13 in `tests/unit/vendor-portal-prototype.test.ts`).
- `tests/e2e/vendor-portal.spec.ts` (new, 25), `vendor-readiness.spec.ts` and
  `vendor-earnings.spec.ts` (updated): 49 passed. Covers offer counts and actions for open,
  preparing, mixed, expired, stale (expiry call failing), withdrawn and reassigned offers,
  direct queue links, Back and Forward; expiring and lapsed evidence, payout hold, failed
  renewal and compliance reads, Overview failure; listing readback in Profile and Marketing;
  booking landmark; one dominant action on a phone; Documents card gap; axe WCAG 2.2 AA in
  light and dark at 320 and 1440 px on Overview, Profile, Jobs and Marketing.
- All 26 browser specs that load vendor pages (442 tests, `@visual` excluded): 440 passed,
  2 failed. Neither failure is in changed code:
  - `vendor-service-areas.spec.ts:92` (axe contrast on a toast in the application form)
    fails the same way on the base commit `4d887cb` in this environment.
  - `phase4.spec.ts:11` dark (admin dialog contrast) failed once and passed 3 of 3 reruns.
- Capture: 37 screenshots, no horizontal overflow, no unmatched fixture routes.

## Upcoming work panel (separate slice, TRACE-167)

`upcoming-work.html` shows a booked and a quiet synthetic vendor at 1440 and 390 px
(`node tests/prototype/capture-upcoming-work.mjs <outDir>`, fixture scenario `booked`).

- Lists accepted work that has not started (status matched, quoted or scheduled; not an open
  offer, not in progress). At most four rows, then "N more in Active jobs".
- **Confirmed:** the job has a recorded appointment (`scheduled_start_at`). An open request
  for another time is mentioned but does not replace it.
- **Proposed time:** no appointment, and an open request for a time (from the per-job
  `job_schedule` readback), or a replacement waiting for the homeowner.
- **Not scheduled:** no appointment and no open request. If the schedule read failed, the
  row says proposed times could not be checked.
- A recurring visit is its own job row. A recurring plan is listed only when it has no
  upcoming visit. The homeowner's preferred date is not shown as a time.
- Differences from today: on desktop the three queue tiles stack beside the panel; one
  `job_schedule` read per listed job (up to 12) is added to the Overview load.
- Not decided: per-job deep links (rows are not links; the panel opens Active jobs), and
  whether in-progress work belongs here.

## Last 30 days (not implemented)

The approved design file could not be opened from the build environment, so no cards were
built. What was verified about the current "Track record" figures
(`get_vendor_operational_metrics`):

- They are all-time. The function takes no date range and returns no dates.
- "Offers accepted" counts requests assigned to the vendor by current status (quoted
  through resolved); losses are requests the vendor declined or that expired while
  assigned. No acceptance date is used, and a quote-only offer still open counts as accepted.
- "Median response" is `updated_at - assigned_at` for requests currently scheduled or
  quoted, so any later edit to the row changes it and finished jobs drop out.
- Declined requests are not readable by the vendor afterwards, so a 30-day version of these
  figures, and any link to "matching records", needs a new reviewed server read (migration).
- Jobs & Requests has no date filter; a card can only link to a whole queue today.

## Open items

- Owner visual review of revision 2; Codex review of the diff. No PR is open.
- CI on the pinned browser, including the `@visual` snapshot suite, which was not run here.
- W-9 storage/retention rules, agreement signing and Performance events are undecided and
  remain sample data.
- Service ZIP codes are no longer on the Overview (Profile only). Confirm that is wanted.
- A withdrawn or reassigned offer is not visible to the vendor at all (row-level security),
  so the Overview cannot say why an offer disappeared; it simply stops counting it.
