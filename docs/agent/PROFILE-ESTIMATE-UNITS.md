# TRACE-156 — quote-estimate units: finding and proposed contract, 2026-12-03 ET

Status: **proposal only. Nothing is implemented.** A decision is needed before any schema,
editor or reader work (see "Decisions needed").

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

## Proposed contract (smallest)

1. **Data.** One nullable column on `package_tiers`, for example `estimate_unit text`, allowed
   only where `price_kind` is `starting_at` or `range`. Null keeps today's meaning (an estimate
   for the job). Additive migration; no existing amount, calculation or snapshot changes.
2. **Values.** A short fixed list, stored as keys and worded in one place:
   `sq_ft` "per sq ft", `linear_ft` "per linear ft", `hour` "per hour", `item` "per item",
   `room` "per room", `window` "per window". (Alternative: free text up to 24 characters, as
   add-ons use. See decision 1.)
3. **Editors.** A "Per" choice beside Meaning/Price on an estimate level in the admin package
   editor and the vendor offering editor, defaulting to "Whole job". It travels through the
   existing draft → approval → publish path like the other level fields, so the same review
   applies. The draft validation and publish functions carry the new key.
4. **Public read.** `TIER_SELECT` adds the column; `quoteEstimateLabel` prints
   "From $0.30 per sq ft estimate". The card and the profile share that function, so they stay
   consistent. If one offer's estimate levels disagree on unit, no combined "From" is shown
   (amounts in different units are not compared); the levels list their own.
5. **Request preview.** The server preview returns the unit with `estimate`, and
   `estimateLabel` prints it. Estimates are never payable amounts, so totals, fees and
   deposits are untouched.
6. **Existing records.** No backfill and no inference. Every published estimate level stays
   null ("whole job") until the vendor or an operator sets it through the editor. An operator
   list of published estimate levels (provider, service, level, amount) supports that review;
   it filters on nothing but `price_kind`.

## Not proposed

- No unit × quantity calculation of an estimate from a homeowner's answer.
- No change to fixed prices, add-on units, quote line items or any stored amount.

## Decisions needed

1. Fixed list (recommended: consistent wording, nothing to moderate) or free text like add-ons?
2. If a fixed list: confirm the six values above, or name the list.
3. May vendors set the unit themselves through the normal offering approval, or operators only?
4. Until existing records are reviewed, is the unlabelled estimate acceptable, or should the one
   known record be corrected first through the editor by an operator (a content change, not code)?
