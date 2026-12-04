# TRACE-156 — real-content review and quote steps, 2026-12-03 ET

Base: `main` `1e72e6c`. Branch: `claude/ecstatic-babbage-faxllf`. Draft PR; not merged, not deployed.

## Owner direction

Josh asked for a real-content and conversion refinement of the dynamic profiles: inspect current
main and representative live profiles, rank the content, mobile-layout and request-conversion
gaps, implement one bounded improvement in a separate branch, and keep code improvements apart
from vendor content that still needs collecting or assigning. The approved design, service
selection, photo assignments, gallery editor, before/after pairs and full-photo viewer are kept.
Phase 7, merge, deployment and production provider content are out of scope.

## What was inspected

Read-only, public pages of `www.mercuriusmarketplace.com` on 2026-12-03 through a page-rendering
service (this container cannot reach the site directly): the provider directory (8 active
providers) and four profiles at 1440×900 and 390×844 — a priced cleaning provider, a multi-service
handyman, a roofing/pool contractor and an exterior-cleaning provider. Nothing was signed in to,
written or changed. The live captures are not committed, because they show production provider
content; findings below describe them without reproducing it.

## Ranked gaps

| # | Gap | Evidence on the live profiles | Kind |
|---|---|---|---|
| 1 | A quote offer gives no reason to act. The decision panel says "Quote after walkthrough" and one sentence about price confirmation; "Published offer" then repeats the same name and line. Nothing says what a request leads to or that it costs nothing. | 7 of 8 providers lead with a quote offer in the directory; on the handyman profile the phrase appears three times in the first two phone screens with no other information. | Code (this PR) |
| 2 | Almost no provider proof. | Two of the four profiles show only the logo tile (one adds the illustrative stock photo); one shows 2 photos in the viewed service, labelled "General business photo · not specific to …"; one has a single uncaptioned photo. No before/after pair. No public reviews on any of the four. | Vendor content |
| 3 | A per-unit starting rate reads as a job price: "From $0.30 estimate". The unit (per square foot) exists only in the package description; price levels carry no unit field. | Exterior-cleaning profile and its directory card. | Code + data model (needs a slice: unit on quote estimates) |
| 4 | "Experience · 0 years" is shown as a business fact. | Handyman profile. | Code (small) and vendor content (real value) |
| 5 | A full street address follows "Based in". | Cleaning profile and its directory card. | Vendor content (location field); a code guard is possible |
| 6 | Credentials are claimed in the description but not shown as badges; only one of four profiles shows Licensed / Insured. | Exterior-cleaning description says licensed and insured; no badge. | Vendor content / admin verification |
| 7 | Every profile's browser title and share preview is "Mercurius Marketplace". | All four. | Code (server metadata from the public listing) |
| 8 | On phones the analytics choice covers the decision panel on first view. | Both phone captures. | Code, but Phase 7 analytics surface — out of scope here |
| 9 | Quote offers have no description or included scope. | Handyman and contractor offers show a name only. | Vendor content |

Phone layout otherwise holds up: decision details come before media, one fixed action bar, no
horizontal overflow in the captures.

## Selected improvement: how a quote works

Why this one: it is the only top gap code can close without new vendor content or a schema
change, it applies to the offer type most live providers lead with, and it sits beside the
request action. A quote offer shows no bookable price by design, so the profile now says what
happens instead.

- `quoteSteps()` in `src/lib/providerProfile/model.ts`: three steps — send a request (nothing is
  charged with the request), walkthrough (the provider confirms scope), review your quote (the
  itemized price is seen before anything is booked and applies only if accepted). A deposit quote
  names "any deposit" in the third step.
- `QuoteSteps` in `ProfileOfferPanels.tsx`, placed by `ProviderProfileView.tsx`: under the summary
  on phones and tablets; under the action and its note on desktop, so the action keeps its
  position in the sticky panel. Shown only when the selected offer is a quote.
- Wording restates what the product already says (the existing deposit note, the request step's
  "Quote services are priced only when you accept a quote; any deposit is set then", MPS §6.3 and
  DEC-2026-045 itemized quotes). It states no amount, timing or guarantee. The existing summary
  sentence, deposit block, estimate line and action copy are unchanged.

No database, route, pricing, access, analytics or fixture-data change. The live route and the
gated gallery share the view, so both show it.

## Evidence

Before/after pairs use the same synthetic gallery profiles and viewports (1440×900 and 390×844,
device scale 2), base `1e72e6c` against this branch, visitor state:
[`evidence/trace156-quote-steps/`](evidence/trace156-quote-steps/). The sparse handyman mirrors
the live handyman profile; the two remodeling views cover an estimate and a deposit quote. They
are synthetic renderings, not production pages.

Run in this container on 2026-12-03, Node 24:

| Check | Result |
|---|---|
| Secret scan, lint, types | Passed |
| Unit (`npx vitest run`) | 98 files, 1,630 of 1,630 passed (2 new tests) |
| Build (synthetic env, catalog on) | Exit 0 |
| Provider profile lane (`playwright.provider-profile.config.ts`) | 62 of 62 passed, including axe and reflow at 320–1440px |
| Profile gallery lane (`playwright.profile-gallery.config.ts`) | 82 of 82 passed |

Both lanes were run through a temporary local config that only points Playwright at this
container's installed Chromium; the committed configs are unchanged. The default full browser
lane, SQL and CI were not run locally; CI on the PR is the full run.

**Not performed:** real phones, screen readers, forced colours, 200% zoom, owner visual
acceptance, and any rendering of the change against production data.

## Vendor content still to collect or assign

No production content was changed. For the operator, using the existing gallery editor:

1. Photos of real work for the providers that have none; captions on the ones that exist.
2. Assign existing photos to the service they show (the contractor's photos appear as general business photos in the viewed service).
3. Before/after pairs where a provider has both images.
4. Offer descriptions and included scope for quote offers.
5. Correct years of experience; location as city and state only.
6. Credential verification where a provider states licensed/insured.
7. Reviews arrive only through completed bookings; none can be collected by content work.

## Next action

Codex reviews the draft PR. Josh decides visual acceptance and whether gaps 3, 4 and 7 become
slices.
