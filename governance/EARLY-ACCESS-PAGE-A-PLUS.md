# Early access page: "A+ — Premium Welcome" (TRACE-208, provisional) — 2026-12-26

**Owner instruction (2026-12-25, Josh):** implement the approved A+ direction on `/early-access` from the supplied implementation prompt, design handoff (two reference boards, decision record, acceptance checklist, asset register): Concept A's premium welcome and two-column registration, Concept B's compact photo-led service shortcuts, the existing single-page flow, and the approved confirmed-save state. Draft PR for review; no merge, deployment or policy change.
**Status:** implemented on branch `claude/vigilant-fermi-gvz00e`, PR #356. On 2026-12-26 the owner approved the reused images (§3) and then the design, with the instruction to merge once CI is green ([OWNER-APPROVALS](OWNER-APPROVALS.md)); merging releases it (DEC-2026-037). Independent Codex review had not happened and remains open, with the trace number.
**Scope:** presentation and interaction of one public route. No migration; no change to an API route, payload, validation rule, limit, consent wording, outcome mapping, analytics event, auth step, metadata, URL contract or any booking, invitation or admission rule.
**Trace number:** TRACE-208 is the next free number (206 and 207 were taken by the Find a Pro and Wave 2 service-page slices, PRs #352 and #354, while this was in review) and is provisional until Codex confirms it. No DEC number is taken: the handoff's local ids (EA-D01 to EA-D07) are the owner's approved decisions for this slice and are mapped in §2.
**Supersedes:** the public-page composition in [HOMEOWNER-EARLY-ACCESS-EXPERIENCE](HOMEOWNER-EARLY-ACCESS-EXPERIENCE.md) §1 (cream surface, three facts, category-first picker) and its H1 and helper copy. Every other section of that record, [the reconciliation](HOMEOWNER-EARLY-ACCESS-RECONCILIATION.md), TRACE-102 and TRACE-103 stand.

## 1. What changed

| Part | Implementation |
|---|---|
| Page frame | Shared `Header` and `Footer`. One DOM order at every width: introduction, registration (or its result), photograph, "What happens next". From 1024 px the introduction and photograph share the left column and the registration panel spans the right. No photograph precedes a contact field at any width. |
| Introduction | Eyebrow "Lee County early access" with a coral bar; H1 "A better way to care for your home starts here."; coral rule; "Discover local professionals and explore the services your home needs. Booking opens by invitation."; "Free to join · No account or payment required". |
| Surface | `#fff` page and panel in the light theme through one route-scoped class (`surface-pure-white` in `globals.css`), which overrides `--color-background` and `--color-card` under `<main>` only. The shared tokens, the shared header and every other route are unchanged; under `.dark` the class does nothing. |
| Registration panel | "Join early access" / "Tell us a little about your home." Email and ZIP side by side from 640 px, then service interests, optional first name, the marketing choice, the button, the disclaimer and Privacy policy link. Field labels, input types, autocomplete, the error summary, the intake guard and every message are unchanged. |
| Service interests | New `PhotoInterestPicker`: up to four photo shortcuts (2×2 from 480 px, thumbnail rows below), an in-form "Browse all services" disclosure with search and the catalog's categories, a selected count, "I’m still exploring", and a removable list of everything selected. |
| What happens next | One strip after the registration section: Join early access; Explore local services (with the page's "Browse services" link); Invitations open in stages. No date, count or guarantee. |
| Confirmed save | The panel is replaced in place: check icon, "You’re on the early-access list.", the unchanged sentence, "What happens next" (Explore services; Wait for a possible invitation), "Optional: create an account" with **Create my account** (`/register?from=early-access`, same-tab `sessionStorage` prefill as before), and **Continue exploring** (`/services`). The lower strip is removed, so the page carries one next-steps explanation, and the same photograph stays. On small screens the two introduction sentences are hidden so the result sits near the top. |
| Expansion result, boundary, refusal, not-saved, unconfirmed | Same wording, buttons, focus and behaviour as TRACE-103, inside the new panel. The expansion result keeps its shorter answer with no account step and no next steps. |

### Service selection rules

- **Catalog:** `useInterestCatalog` (unchanged): active categories and services from the live read. No service name is written into the component; a failed read shows the existing warning and "Try again" and is never replaced by a list.
- **Shortcuts:** ids `lawn-mowing`, `pool-service`, `house-cleaning`, `handyman` (`src/lib/earlyAccessPage/imagery.ts`), verified against `supabase/seed.sql` (Lawn Care, Pool Service, House Cleaning, Handyman). A shortcut is rendered only when the read holds an active service with that id, under the catalog's name. A photo that fails to load is replaced by an icon; the checkbox is unaffected.
- **One selection:** the form owns one id list. Shortcuts, the full list and the selected summary render from it; none has state of its own. A shortcut service also appears in the full list (so search is complete), bound to the same id.
- **Shared rules:** `src/lib/interestSelection.ts` now holds grouping, "choosing a service clears still exploring", and "still exploring clears services". `ServiceInterestPicker` (the account `InterestsCard`) calls the same functions; its markup and behaviour are unchanged.
- **Search** filters what is shown, by service or category name, on the client only. It never changes the selection, is not part of the payload and is not sent to analytics. Enter in the search box does not submit the form.
- **Inbound context:** `earlyAccessServicesFromQuery` and `earlyAccessHref` are untouched. Valid ids present in the catalog are applied once when the catalog is ready. If one of them has no shortcut, the full list starts open on its category so the ticked checkbox is visible. Nothing is selected without inbound context.
- **Fix found while testing:** a choice made before the catalog arrived (for example "I’m still exploring" during loading) was previously overwritten by the inbound service, leaving both ticked. The inbound context is now skipped once the visitor has chosen.
- **Empty catalog:** "No services are listed right now. You can still join by choosing “I’m still exploring.”"

## 2. Decision and acceptance mapping

| Handoff id | Where |
|---|---|
| EA-D01 split desktop, form-first mobile | `EarlyAccessExperience.tsx`, `page.tsx`; spec "the form's fields come before the photograph" |
| EA-D02 white-first, tokens, restrained coral | `surface-pure-white`; coral only on the eyebrow bar, the rule and the step dividers; green commitment button and selection |
| EA-D03 photo shortcuts, in-form catalog, summary, no default | `PhotoInterestPicker.tsx`, `interestSelection.ts`; spec group "photo-led service selection" |
| EA-D04 single page, same fields and recovery | `EarlyAccessForm.tsx` (fields, `validate`, `send`, payload and phases unchanged) |
| EA-D05 in-place result, same photo, one next-steps | `SavedResult`; `EarlyAccessExperience` removes the strip |
| EA-D06 eligibility, security, consent, booking rules | No file under `src/app/api`, `supabase/`, `src/lib/earlyAccess.ts` or `src/lib/analytics` changed |
| EA-D07 cleared imagery, real shell | §3; shared `Header`/`Footer`/logo |

The criterion-by-criterion matrix (EA-AC01 to EA-AC14 and the three MDS gates) is in the pull request.

## 3. Images

No image was sourced, generated, purchased or added. Placements and provenance: [`early-access-imagery-manifest.json`](../docs/imagery/early-access-imagery-manifest.json).

| Slot | File | Source and licence |
|---|---|---|
| Hero (entry and result) | `public/images/homeowners/hero-homeowners-panel-*.webp` | The `/homeowners` hero: AI-generated with Higgsfield, `approved_by_owner` 2026-12-24. Commercial use rests on the owner's statement of 2026-12-26 (recorded for TRACE-205); the implementer has not read the terms. |
| Lawn Care, Pool Service, House Cleaning, Handyman | `public/images/services-page/<id>-card-*.webp` | The `/services` featured photos: Pexels License, verified 2026-11-24, `approved_by_owner` 2026-12-23. |

The hero carries descriptive alt text and the caption "Representative image"; the shortcut photos have empty alt text (the catalog name beside each names its checkbox) and one caption "Representative photos". The reference boards and their artwork are not used.

## 4. Deviations and decisions for review

| # | Item |
|---|---|
| D-1 | Trace number TRACE-208 is provisional. |
| D-2 | **Images reused, new placement (owner).** All five were approved for other pages; the hero is the same image as the `/homeowners` hero. **Approved by the owner for `/early-access` on 2026-12-26** ([OWNER-APPROVALS](OWNER-APPROVALS.md)). |
| D-3 | **Shortcut photos are the reviewed stock crops**, not the boards' scenes: they show hands, a mower and a pool, with no identifiable worker, so they cannot be read as a Mercurius provider. |
| D-4 | **Required markers** stay as the words "(required)" and "(optional)" in each label (the MDS form-field pattern and the existing accessible names), not the boards' red asterisks. |
| D-5 | **Header** keeps the shared warm off-white token and its existing links ("More", "Sign In"); the boards draw a white header. A site-wide token change is a separate decision. |
| D-6 | **"Continue exploring" sits below the account card**, not inside it, because it is not part of the optional account step. Both stay full width. |
| D-7 | **Result step wording:** "Wait for a possible invitation — Invitations open in stages, by area and service. An invitation isn’t guaranteed." The board repeats the sentence already shown above it. |
| D-8 | **Captions** "Representative image" and "Representative photos" are added, as the imagery rules require; the boards show none. |
| D-9 | **Selected summary** lists every selected service as a removable button, including shortcut ones, so there is one place to review and remove. The boards show a count only. |
| D-10 | **Helper line** "No password or payment needed. Fields marked required must be filled in." is replaced by the approved "Tell us a little about your home."; "Free to join · No account or payment required" carries the first half, and every required label says so. |
| D-11 | **1024–1279 px:** the photograph keeps a 4:3 frame under the introduction rather than stretching to the panel's height, where the column is too narrow to show both people. |
| D-12 | **Light-only (DEC-2026-026):** the site renders light mode only. The page uses semantic tokens throughout and the white override is scoped to the light theme, but a dark rendering was not viewed. |
| D-13 | **Carried, not changed:** R0-EXPERIENCE D6 (an address withdrawn but kept under a hold still receives the neutral saved answer). The route and its answer are untouched. |
| D-14 | **Preview deployment not created** (DEC-2026-037: previews share the production database and email keys). Captures stand in. |

## 5. Measurement (recommendation only; nothing changed)

`early_access_submitted` still fires only on a server-confirmed save with `kind` only. It counts accepted submissions, including repeats, and excludes opted-out traffic, so it is not a count of new people. For a before/after comparison: `/early-access` page views and `early_access_submitted` by `kind` over equal periods, read alongside the record-of-truth count of active interests from the admin recruiting view. No event, property, identifier or replay was added.

## 6. Evidence

- Unit: `tests/unit/interest-selection.test.ts` (new: shared rules, shortcut ids against reviewed photos, manifest, both pickers on the shared rules, no service name in the component); existing `early-access` and `early-access-experience` unchanged and passing.
- Browser, synthetic fixtures only: `tests/e2e/early-access.spec.ts` rewritten for the new presentation with every TRACE-103 contract assertion kept (minimal payload keys, neutral answer, boundary and explicit expansion, refusal, storage failure, unconfirmed resend of the exact payload, `sessionStorage` handoff, no address in the URL) and new cases for shortcuts, in-form catalog, search, persistence, removal, inbound ids outside the shortcuts, malformed ids, a choice before the catalog arrives, missing photos, empty catalog, in-flight double submit, white surface on this route only, DOM and visual order, 44 px targets, layout shift, and axe plus reflow at 320, 390, 768, 1024 and 1440 px. `early-access-account.spec.ts` (the account picker) passes unchanged.
- Captures: `docs/agent/evidence/trace208-early-access-a-plus/` (before and after; synthetic values only).
- Not checked: Safari, Firefox, a screen reader, a physical phone, Node 24 locally (the container has Node 22), the `@visual` snapshot lane (Windows baselines), any hosted environment. No live record was created and no email was sent.

## 7. Rollback

Revert the merge commit. No data, schema, configuration or asset needs restoring.
