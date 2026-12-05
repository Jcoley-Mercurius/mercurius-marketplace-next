# TRACE-156 — quote-estimate units: finding and proposed contract, 2026-12-03 ET

Status: **proposal only, revised 2026-12-04. Nothing is implemented.** Decisions are needed
before any schema, editor or reader work (see "Decisions needed").

## What is shown

One live quote offer shows "From $0.30 estimate" on its directory card and profile. The
provider's own description says the price is per square foot; the estimate line carries no unit,
so it reads as a 30-cent job.

## Trace

| Step | Where | What it holds |
|---|---|---|
| Stored price | `package_tiers.price`, `price_kind` (`starting_at` / `range`), `price_max` (migration `20261018001000`) | An amount and its meaning. **No unit.** |
| Editors | `PackageContentEditor` (admin), vendor offering editor (`20261104001000`) | A level has Meaning, Price and To. No "per" field. |
| Public read | `src/lib/providerProfile/publicOffers.ts` (`TIER_SELECT`) | Reads the three price columns. |
| Profile model | `quoteEstimateLabel` in `src/lib/providerProfile/model.ts` | Lowest estimate amount → "From $X estimate" or "$X–$Y estimate". |
| Profile panel | `ProfileOfferPanels.tsx` | Prints `offer.estimateLabel`. |
| Directory card | `offerPriceLine` → `ProviderDirectoryCard` | Prints the same label as the card's detail. |
| Request preview | `estimateLabel` in `src/lib/requestPreview.ts`, from the server preview's `estimate.min/max` | "from $X" with no unit. |

Units that do exist, and why none of them is the estimate's unit:

- `package_addons.unit_label` (24 characters, "+$5 per can"): belongs to an optional extra.
- `package_qualifying_questions.unit`: the unit of a homeowner's answer (for example a
  measurement). Nothing links a question to a level's price as its basis.
- The offer description: free text. Not used, as instructed.

**Finding: there is no authoritative structured unit for a quote estimate.** A consistent unit
cannot be shown today without inferring it, so no presentation change was made.

## Proposed contract (revised 2026-12-04)

Revision: a missing unit is **unconfirmed**, not "whole job". The first draft let a blank mean
a whole-job estimate, which would have silently classified every existing amount. Nothing below
assigns a meaning to an existing record.

### States of an estimate level

| Stored `estimate_unit` | Meaning | Who set it |
|---|---|---|
| null | **Unconfirmed.** Nobody has said what the amount is per. | Every existing record after the migration; nothing writes null deliberately afterwards |
| `job` | Confirmed: the amount is for the whole job | A person, in the editor |
| `sq_ft`, `linear_ft`, `hour`, `item`, `room`, `window` | Confirmed: the amount is per that unit | A person, in the editor |

### Contract

1. **Data.** One nullable column on `package_tiers`, `estimate_unit text`, allowed only where
   `price_kind` is `starting_at` or `range`, constrained to the keys above. Additive. No default,
   no backfill: existing rows are null, which reads as unconfirmed. No amount, calculation or
   booking snapshot changes.
2. **Editors.** A required "This estimate is per…" choice on an estimate level in the admin
   package editor and the vendor offering editor, with **no preselected value**. "Whole job" is
   one of the choices and has to be picked like any other. An existing level opens with the
   choice empty and marked "Not confirmed".
3. **Saving and publishing.** A new estimate level, or an edit to an existing one, cannot be
   saved for publication without a choice. A level nobody touches stays published and
   unconfirmed; the rule never unpublishes anything by itself. The choice travels through the
   existing draft → approval → publish path, so the same review applies.
4. **Public read and display.** `TIER_SELECT` adds the column. One function words the estimate
   for the directory card, the profile and the request preview:
   - confirmed per unit: "From $0.30 per sq ft estimate";
   - confirmed whole job: "From $450 estimate" (today's wording);
   - **unconfirmed: see decision 1.** It is never worded as a whole-job estimate by default.
   Levels of one offer that disagree on unit, or mix confirmed and unconfirmed, get no combined
   "From"; each level states its own.
5. **Request preview.** The server preview returns the unit (or null) beside `estimate`; the same
   wording function prints it. Estimates are never payable, so totals, fees, deposits and money
   snapshots are untouched.
6. **Review of existing records.** An operator list of published estimate levels still
   unconfirmed (provider, service, level, amount), filtered on `price_kind` and the null unit
   only. Each is confirmed by a person in the editor: the vendor through the normal offering
   approval, or an operator. Nothing is inferred from descriptions, captions, names or the size
   of the amount.

## Not proposed

- No backfill, default or heuristic for existing amounts, including "small amounts are per unit".
- No unit × quantity calculation of an estimate from a homeowner's answer.
- No change to fixed prices, add-on units, quote line items or any stored amount.
- No schema or production content change in this PR; this is a document.

## Decisions needed

1. **How an unconfirmed estimate is shown publicly.** Options:
   a. *Recommended:* show no amount until confirmed; the offer reads "Quote after walkthrough"
      like a quote with no estimate. Nothing stored changes, and no homeowner sees an amount
      whose basis is unknown. Cost: every existing estimate disappears from public view on
      release until reviewed, so the review should be done before or with the release.
   b. Keep the amount and say so: "From $0.30 estimate · basis not confirmed". Honest, but puts
      an internal state in front of homeowners.
   c. Keep today's unlabelled wording until reviewed. No visible change, and the known
      misleading case stays live.
2. Fixed list (recommended: one wording per unit, nothing to moderate) or free text like add-ons?
3. If a fixed list: confirm `job`, `sq_ft`, `linear_ft`, `hour`, `item`, `room`, `window`, or
   name the list.
4. May vendors confirm the unit themselves through the normal offering approval, or operators only?
5. Should an unconfirmed level block re-publication of the *whole offer* when another part of
   it is edited, or only when that level is edited (proposed: only that level)?
6. How many published estimate levels exist today, and who reviews them. Only one is known from
   the public pages; the count needs an operator read.
