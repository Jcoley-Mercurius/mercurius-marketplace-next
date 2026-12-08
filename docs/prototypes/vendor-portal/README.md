# Vendor portal visual prototype (Overview and Profile)

Status: **visual prototype for review. Not accepted, not released, independent of Phase 7.**
No migration, no hosted change, no new product policy. Base commit `4d887cb`.

Open `review.html` for matched before/after screenshots (1440 px and 390 px) of three
synthetic accounts, plus the walkthroughs. Every business, job, amount and photo is synthetic.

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
`POST http://127.0.0.1:55831/__scenario {"name":"review"|"listed"|"quiet"}`; the capture
script does this and signs in with a synthetic vendor session cookie.

## Where the prototype differs from current product behavior

1. **Queue counts.** Today the Overview and Jobs & Requests count the same records with
   different rules (the baseline shows 1/2/2 on Overview and 2/1/3 on Jobs). Both now use
   `src/lib/vendorJobQueues.ts`, and each tile deep-links with `/vendor/jobs?queue=`.
2. **"Completed" is renamed "Closed work"** on the Jobs tab, heading and empty state,
   because that queue includes cancelled records.
3. **Quote-only guidance.** The current checklist tells every vendor to "Add at least one
   live price". The prototype treats a published quote option as a complete offer.
4. **Setup, public listing and booking access are three separate facts.** Mercurius approval
   is no longer a row in the vendor's checklist; it is the public listing fact, owned by
   Mercurius. Service ZIP codes moved from the Overview to the Profile.
5. **Tax form (W-9) and in-portal agreement signing do not exist today.** Both are shown as
   proposed interactions with sample data; nothing is uploaded, signed or saved. A real tax
   form needs owner-approved storage, access and retention rules first.
6. **Performance (views, service selections) is sample data.** No vendor-facing view or
   selection events exist. Conversion metrics are held back until provider attribution is
   verified.
7. **Public sharing is gated on a confirmed listing** on the Profile. The existing Marketing
   Tools page still copies the listing link regardless of listing state (unchanged here).
8. **Homeowner preview** is a new panel. "Published" shows the last saved values, not a
   render of the public page. "Edit offer" opens the existing Pricing & Packages page; there
   is no inline offer editor. Coverage is one service area per vendor, not per service.
9. **The page-level renewal notice is not repeated on the Overview**, where the same renewal
   appears under "Needs attention". Other vendor pages still show it.
10. **Removed from the Overview:** launch readiness checklist, operational scorecard grid,
    profile strength tile, workload card, next best actions, growth analytics placeholder,
    and the large booking and soft-launch banners (now a compact booking fact and one
    earnings line). Sidebar navigation is unchanged.

## Not done

- `tests/e2e/vendor-readiness.spec.ts` and the Overview test in
  `tests/e2e/vendor-earnings.spec.ts` assert the current Overview copy (TRACE-104 booking
  notice as a landmark, "Listing requirements" list, ZIP codes, the "No subscriptions · 10%
  commission" badge). They were not run and are expected to fail until updated to the
  approved design. No e2e or axe run was made against the prototype.
- Captures used the container's Node 22 and Chromium, not the pinned versions.
- No traceability entry yet; one is needed before this becomes an implementation slice.
