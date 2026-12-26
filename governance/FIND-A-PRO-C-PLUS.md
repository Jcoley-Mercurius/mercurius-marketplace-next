# Find a Pro: "C+" composition on `/providers` (TRACE-206, provisional) — 2026-12-25

**Owner instruction (2026-12-25):** implement the approved Find a Pro C+ full-page composition on `/providers` from the supplied handoff (mockup and implementation prompt), plan first, then build in slices; draft PR for Codex review and founder acceptance; no merge, deployment or launch-gate change.
**Owner decisions on the plan (2026-12-25), verbatim:** "Yes, I approve the plan with the recommended 1, 2, and 4. And then for imagery, please use the Higgs field. And then with Higgs field, you can create any new images that you need. Please move forward with plan." The four numbered items are in §4.
**Status:** TRACE-206 released: merged to `main` on 2026-12-26 as `149e550` (PR #352) on the owner's instruction, after the independent review in §6 (not a Codex review); the production deployment completed and the live page served the new title, headline and canonical link the same day. Live public acceptance (Hermes) is not recorded here. The spotlight (§7, TRACE-208) was released separately on 2026-12-26: PR #355 merged as `e6da4cf` on the owner's instruction after two independent reviews, CI green on the merged head, production deployment completed.

## 1. What changed

| Section | Implementation |
|---|---|
| Header, footer | Shared `MarketingShell`, unchanged. |
| Hero | Split hero: H1 "Find the right pro for your home.", "Discover local professionals, explore their work and find services that fit your needs.", one search field ("Service or professional") and "Find pros", which moves to the results. A generated photo captioned "Representative image". **No ZIP field** (D-1). |
| Explore by service | Photo tiles for Lawn care, House cleaning, Pool service, Handyman and Pressure washing by exact catalog id (`lawn-mowing`, `house-cleaning`, `pool-service`, `handyman`, `pressure-washing`). A tile appears only while its service is in the active catalog; it filters the results to that exact service and is a real link (`/providers?service=<id>#find-a-professional`). "All services" goes to `/services`. |
| Discover local businesses | Not in TRACE-206 (D-2). Added by TRACE-208 under the owner-approved rotation: see §7. |
| Find a professional | One result list under one filter: All services, a category, or one service. Result count in words, clear action, twelve cards at a time with "Show more professionals". The approved provider card (TRACE-156) is unchanged, and now leads with the provider's own photo when one is linked to the service the card shows (D-5). Loading, unavailable, empty-network and no-match states are separate; no count is stated while loading or after a failed read. |
| Get to know your pro | What a profile shows (business details, services and published prices, photos of their work), the existing review sentence, and a link to `/how-it-works`. |
| Closing | "Booking is opening by invitation." with the existing early-access sentence and action. |

**Grouping rule (owner-approved, item 4).** All services shows every listed provider once, with its first published offer. A category shows the providers listed for a service in it, each once, leading with that category's offer. A service tile shows the providers listed for that exact service, and their card links open that service on the profile. A provider with no listed service appears under All services only. Order is the listing's own (business name); nothing is ranked, weighted or promoted. `?category=` and `?service=` are validated against the active catalog and persist as filter state; an unknown value shows All services. Before this change a category was a scroll position and a provider with services in two categories had two cards.

**Search** matches business name, the provider's own location text and the names of its listed services, as before. It does not read ZIP codes and infers no coverage.

## 2. Claims and their sources

| Text on the page | Source |
|---|---|
| "Find the right pro for your home." and the supporting sentence | Handoff prompt, approved copy. |
| "Booking is opening by invitation." | Handoff prompt; DEC-2026-026 (invitation-only launch). |
| "Join early access and we'll invite Lee County homeowners in stages as approved providers and services are ready in their area." | Existing sentence from the directory (TRACE-104), unchanged. |
| "Providers apply with license, insurance, and background-check documentation that Mercurius reviews before they join the network." | Existing sentence from the directory, unchanged. It describes the application review; the page states no badge, rating, licence or insurance status for any business. |
| "Business details", "Services and published prices", "Photos of their work" | What the public profile shows today (TRACE-155 to TRACE-177). Each is worded as conditional on the provider having published it. |
| Card prices and bases | Published offers only, through `fetchPublicProviderOffers` (TRACE-156); unchanged. |
| "No professionals are listed for {service} yet." | The listing returned no provider with a live offering for that service. It is a statement about the listing, not about a ZIP code. |

No "Book now", rating, review count, guarantee, sponsored or featured label, or availability claim appears. A unit test holds the list.

## 3. Images

Four generated with Higgsfield on the owner's instruction, recorded in [the manifest](../docs/imagery/find-a-pro-imagery-manifest.json) with job id, model, prompt and SHA-256: the hero, the pressure-washing tile, the "Get to know your pro" photo and the closing home. The owner approved all four on 2026-12-25 ("Yes, I approve the images"). The other four tiles reuse the owner-approved TRACE-201 photos. Generated people are not presented as any provider's team: the hero and split photo are captioned "Representative image", the tiles "Representative images", and no generated image is ever placed on a provider's card or profile. Licence: see D-6.

## 4. Deviations and decisions

| # | Item | State |
|---|---|---|
| D-1 | **ZIP field omitted** (plan item 1, owner-approved). The public listing does not return coverage, and matching a visitor's ZIP to providers needs a reviewed server-side contract. The page neither approximates it nor shows a field that does nothing. | Deferred to a separate reviewed slice. |
| D-2 | **Spotlight omitted from the live page** (plan item 2, owner-approved). No approved rule says which business appears, in what order or how often. Proposed for a later decision: every listed provider with a bio and a service-linked photo is a candidate; alphabetical, one per day; labelled as a rotation, not a ranking or placement; every provider stays in the grid. | Rule approved by the owner on 2026-12-26 ("I approve spotlight rotation rule, build it next."). Built as TRACE-208 (§7). |
| D-3 | **Pure white surfaces; approved green buttons kept.** Founder direction of 2026-12-26: pure white (`#FFFFFF`) backgrounds and primary surfaces are mandatory on the redesigned public pages, coral buttons are not required, and site-wide token changes are reviewed separately. The page content sits in a page-scoped `.public-white` surface, so its sections, fields and provider cards are `#FFFFFF` in the light theme. The shared header and footer and the dark theme keep the site tokens. Direction recorded in MDS §3.4. | Closed for this page. Site-wide token change: separate slice. |
| D-4 | **`?category=` now persists** and `?service=` and `from_service` are new address parameters. TRACE-156 removed the category from the address after scrolling to it; a filter has to survive reload, Back and sharing. The `provider` return marker is still removed after focus is restored. | For Codex review. |
| D-5 | **New public read:** `fetchPublicProviderServicePhotos` reads `contractor_gallery` rows that carry a service link, for the listed provider ids only, in one batched, count-checked read. Same RLS-public rows the profile already shows; no new column, RPC or policy. A failed read costs only the photos. | For Codex review. |
| D-6 | Four generated images: approved by the owner on 2026-12-25. Higgsfield's official guidance (read 2026-12-26) says it claims no ownership of outputs and does not restrict commercial use on any plan (Terms §4.4, last updated 2026-12-16); outputs are not exclusive; AI disclosure applies where law requires (§5.5), and the "Representative image" labels stay. Supplemental terms (§1.3): none was presented in the generation flow; third-party model providers' acceptable-use policies were not read individually; whether an Enterprise Agreement applies is not known to the implementer. Full note in the manifest. | Closed, with the limits stated. |
| D-7 | The mockup's card layout (large photo, chips, rating row) is not built; the approved TRACE-156 card is kept, since the mockup's ratings and badges have no approved source. | Recorded. |
| D-8 | Canonical link `https://www.mercuriusmarketplace.com/providers` on every filter and search address, written the way `/early-access` and `/plan-builder` write theirs. | Closed. |
| D-9 | No analytics event was added. | Recorded. |
| D-10 | `/mds/find-a-pro-spotlight` was added to the error-reporting route list, which must name every route. | Recorded. |

## 5. Evidence

Run locally on 2026-12-25 and 2026-12-26 against the production build with synthetic fixtures only (no production data, no hosted call):

- `npm run scan:secrets`, `npm run lint` (0 errors), `npm run typecheck`, `npm run test:unit`, `next build`: results in the pull request.
- `tests/e2e/provider-directory-cards.spec.ts`: composition, axe (WCAG 2.2 AA rules) and reflow at 320, 390, 768, 1024 and 1440 px; measured contrast at rest, hover, focus and pressed; offers; category and service filters with reload and Back; unknown filters; search and profile return with focus; loading, unavailable, empty and no-match states; paging; tap sizes and link names; service-linked photos and a failed photo read; title, links and absence of a ZIP field, spotlight and "Book now"; keyboard order; the gated prototype.
- `tests/unit/find-a-pro.test.ts`: filter, search, address and summary rules; the photo reader; images against the manifest; tile ids against the reference catalog; claim boundaries.
- Captures with made-up businesses: [evidence folder](../docs/agent/evidence/trace206-find-a-pro-c-plus/).

**Not verified:** Safari, Firefox, a screen reader, dark theme, real devices, production data, Core Web Vitals in the field, and visual fidelity beyond the captures. Chromium only. No preview deployment exists (DEC-2026-037).

## 6. Independent review (2026-12-26)

A separate reviewer session, with no part in the implementation, read commit `d6715a6` against its merge base with `main`, read-only. No blocking finding.

| Area | Result |
|---|---|
| Public photo access | No finding. Both gallery tables are public to read by existing policy and hold no hidden or approval column; the read asks only for ids the public listing returned and the profile's own columns plus `contractor_id`; a failed read leaves logo covers. The listed-ids limit is in the client, as public read of every gallery row predates this change. |
| Filter and return addresses | Every value reaching a link is validated; no value reaches a query; no open redirect. One should-fix: typing before the listing loaded dropped the address's filter. Fixed, with a browser test. Also fixed: stale parameters are tidied from the address; a category nobody is listed in shows as the pressed filter; Back and Forward restart paging; a control that removes itself hands focus to the results heading. |
| Privacy | No finding. No personal data, email or secret added. The evidence images were not opened by the reviewer; they were captured from made-up fixtures. |
| SEO | No finding. Canonical matches the site origin and sitemap entry; the gated prototype is `noindex` and absent without the gate. |
| TRACE numbering | No finding. TRACE-206 throughout; table rows intact. |
| Claim boundaries | One gap: the generated closing image had no label. Fixed: it is captioned "Representative image". |

**Second pass.** The fixes were made in commit `2747db0`. A second independent session read `d6715a6..2747db0`, read-only: no blocking finding in the code. It verified that the address-tidying effect keeps the profile return marker and the hash and cannot loop or overwrite a search being typed, that focus moves only from controls that remove themselves, and that the new chip and caption are correct. It raised a timing weakness in one new browser test and inaccurate wording in this record; both were corrected in the following commit, which changes tests and documents only. So the production code that merges is the code reviewed through `2747db0`.

Left as recorded, not fixed: before the listing loads, an address carrying both a valid category and an unknown service loses the category on the first keystroke (no link on the site produces such an address); the tidying rewrites parameter order and encoding once. Not covered by a test: the paging restart on Back and Forward.

## 7. Discover local businesses (TRACE-208, provisional) — 2026-12-26

Numbered TRACE-207 while in review; renumbered to TRACE-208 when `main` took 207 for the Wave 2 service pages (#354).

**Owner approval (2026-12-26), verbatim:** "I approve spotlight rotation rule, build it next." Recorded in `governance/OWNER-APPROVALS.md`.

**The rule, as built** (`src/lib/findAPro/directory.ts`, `spotlightFor`):

| Part | Implementation |
|---|---|
| Who can appear | A provider the public listing returns, with a non-blank introduction and at least one photo of its own linked to a service it currently lists. Nothing else qualifies or disqualifies. |
| Order | Business name, alphabetical (case-insensitive), then id for equal names. |
| How often | One business per calendar day in Lee County (America/New_York). Every visitor sees the same business on the same day. The day number modulo the number of candidates picks the business, so a business joining or leaving the list shifts later turns. |
| What is shown | Name, logo, the provider's own location text and introduction, up to three listed service names, its own service-linked photo, and "View profile". |
| Label | "Listed businesses with an introduction and a photo of their work take turns here, one a day, in alphabetical order. Not a ranking, a recommendation or a paid placement." |
| Not used | Ratings, reviews, bookings, price, coverage, visitor location, search or filter, payment, any private or performance signal. |
| Absent when | Nobody qualifies, or the photo read failed. The section is then not rendered; the rest of the page is unchanged. |
| Grid | The business keeps its ordinary card. Search and filters do not change the spotlight. |

No new read: it uses the listing and the service-linked photo read already made for the cards. No migration, ranking, analytics event or eligibility change. `/mds/find-a-pro-spotlight` remains as a gated review copy with a made-up business.

**Label wording.** The label first read "A different listed business each day…". An independent review (2026-12-26, commit `fcabeee`, read-only, no blocking finding) pointed out that this is untrue when only one business qualifies and omitted the conditions for appearing. It now reads as in the table: businesses "take turns", which stays true with one candidate and when turns shift. The owner approved the new wording on 2026-12-26 ("The new label wording is fine, keep it"). The same review confirmed the rule, rendering, claims, data use and tests otherwise; its smaller points (date parts read without string parsing, a comment, this table) were corrected in commit `5d09e3c`. A second read-only review of `fcabeee..687bd50` found no blocking finding and confirmed the day reading across 2020–2035 including both clock changes; its remaining notes are minor (the label says "a photo of their work" while the rule checks only that the photo is the provider's own and linked to a listed service; the day test covers daylight time only).

**For review:** a turn is not a guaranteed share: with the modulo rule, when the number of candidates changes the sequence shifts, so a business can occasionally repeat or wait longer. A fixed published calendar would need stored state and is not built.

**Evidence:** `tests/unit/find-a-pro.test.ts` (candidates, turn order, the Lee County day boundary, wording); `tests/e2e/provider-directory-cards.spec.ts` (three fixed days, who qualifies, label, link, photo, card kept, search does not change it, axe, reflow at 320 and 1440 px, absence on a failed photo read); capture `find-a-pro-spotlight-live-rule-1440.jpg` with made-up businesses. Not verified: production data, Safari, Firefox, screen reader, dark theme.
