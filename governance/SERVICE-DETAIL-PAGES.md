# Service detail pages (TRACE-205, provisional) — 2026-12-25

**Owner instruction (2026-12-25):** build one reusable, indexable public service page, first for Lawn Care, House Cleaning, Pool Service and Handyman, from the supplied master template, design handoff (three reference images) and implementation prompt; keep the Concept C pricing explorer (TRACE-203) as the comparison tool and link eligible services from it and from `/services`.
**Status:** merged to `main` on the owner's instruction (PR #351, merge `f447ffc`, 2026-12-25), which released it (DEC-2026-037). No other hosted action. Codex review, the trace number and the items in §§3, 4 and 6 remain open. Editorial, pricing display and discovery only: no migration, no change to a price, fee, eligibility rule, published/active filter, promotion, policy, RPC, RLS, checkout, sign-in or analytics event. The page creates no request, account change or booking.
**Trace number:** TRACE-205 is the next free number and is provisional until Codex confirms it.

## 1. What changed

| Part | Implementation |
|---|---|
| Route | One dynamic route, `src/app/services/[serviceId]/page.tsx`, rendered per request (`force-dynamic`, like `/services`). No per-service page file, no `generateStaticParams`, no build-time data read, no city or `/pricing/<id>` route. |
| Which services have a page | Only an id with an entry in `src/lib/serviceDetail/registry.ts`: `lawn-mowing`, `house-cleaning`, `pool-service`, `handyman` (the catalog ids of the four featured services). Adding a service is one reviewed registry entry. |
| Editorial registry | Per service: headline, intro, overview, three related catalog ids, three price factors, questions, closing heading, photo references, title and description. It holds no price, provider, count, rating or availability (unit test scans the file). |
| Not found | An unapproved, unknown or malformed id is refused before any read and returns HTTP 404. An approved id that a **successful** server catalog read does not hold (inactive) returns 404. |
| Catalog read failed | Not a 404. The reviewed page renders with the built-in service name, says nothing about price or availability, and links as related only other reviewed pages. |
| Hero | Breadcrumb "Services / name", one H1, intro, the live status line, one action, photo to the right from 1024 px and below the action on smaller screens. |
| Pricing panel | One bordered panel fed by `useServiceCatalog` through the pricing explorer's own functions (`availabilityOf`, `oneTimePrice`, new `recurringPrices`). Fixed: "From" rates, one row per published frequency with its own label, "Not offered" where none. Quote: "Custom quote", no number. Third state: "Not available yet in your area" (CFG-002). Loading, failed lookup (with "Try again") and catalog-without-this-service are separate. |
| Related services | Up to three tiles from real catalog ids. A service with a reviewed page links to `/services/<id>`; any other active service links to its row, `/services#service-<id>`. A tile is omitted when the service is not active in the catalog read or has no reviewed photo. |
| Price factors | Three icon-and-text factors per service, then "Your scope and total are confirmed before work begins." |
| Providers | `r0_public_providers` filtered by each listing's `services` membership for exactly this service, then the directory's batched offer read (`fetchPublicProviderOffers`), `ProviderDirectoryCard` and `providerProfileHref(id, { serviceId })`. Up to three cards and a link to `/providers`. Loading, failed listing (own "Try again"), verified-empty, and offers-unavailable (cards stay, unpriced) are separate states. No mock provider, rating or review. |
| Questions | Native `<details>` per service; the last says booking is by invitation and that joining creates no request or booking. |
| Closing | Wide photo, coral rule, centered heading and copy on white, the action, then "Back to pricing". The standard footer follows; the marketing pages' dark invitation band is not repeated. |
| Action | `serviceAction(serviceId, access)`: early access with this service selected (`earlyAccessHref([id])`) for everyone, and the existing "Request service" link only for an account whose own admission read covers the service (TRACE-171 / DEC-2026-087). The server HTML always carries the early-access link. |

**Navigation.** `/services`: the four featured cards now link to the service pages (they previously jumped to the catalog row), and those four rows' names link there too; every row keeps its anchor and its `serviceAction` link. `/pricing`: a reviewed service's name and each rate (or "Custom quote") link to its page, and its Details dialog gains "View service"; search, filters, counts, sorting, "Show more", error handling and focus restoration are unchanged. Service page: breadcrumb to `/services`, "Back to pricing", related services, provider profiles.

**SEO.** Title, description, self-referencing canonical (`https://www.mercuriusmarketplace.com/services/<id>`), Open Graph and Twitter card per service, and the reviewed copy, are in the initial HTML. No structured data. `src/app/sitemap.ts` adds the reviewed pages whose service is active in the catalog read; provider entries and `robots` are unchanged. Nothing was submitted to a search engine.

**Shared code touched.** `src/lib/pricingPage/model.ts` gains `recurringPrices` (every published recurring rate; `recurringPrice` is unchanged). `featuredServices` returns `kind` and a page address. `tests/fixtures/portal-server.mjs` gains a test-only control for what the server catalog read returns.

## 2. Claims and their sources

| Shown | Source |
|---|---|
| Rates, frequency labels, Live price / Quote available / Not available yet | `useServiceCatalog` only, through `src/lib/serviceDetail/model.ts` and `src/lib/pricingPage/model.ts`. The template's sample prices and state assignments are not in the application. |
| Service name | `services_catalog` (server read); the built-in list only when that read fails |
| Listed providers, their names, locations and offer lines | `r0_public_providers` and the directory's public offer read (TRACE-156) |
| Headlines | The implementation prompt: Lawn Care and House Cleaning as given; Pool Service and Handyman are its drafts |
| Service descriptions ("mowing, edging and yard upkeep", "odd jobs, installs and minor repairs", routine vs deep cleaning) | The catalog descriptors and catalog structure; each says scope varies by provider and is confirmed before work begins |
| "Scope and price confirmed before work begins", "starting rates … not a final quote" | `/pricing` wording (TRACE-203) |
| Booking by invitation; joining creates no request or booking | Early-access wording (TRACE-103, TRACE-200) |
| Lee County, Florida; coverage not confirmed for an address | Approved launch geography; no address check on this page |

## 3. Images

On the owner's instruction (2026-12-25, "generate all those photos to the T of how it was delivered … and get them on the website"), eleven photos were generated with Higgsfield to match the mock-ups: hero and closing for Lawn Care and House Cleaning, the six related tiles the mock-ups show (Lawn Fertilization, Shrub & Hedge Trimming, Mulching & Bed Care; Deep Cleaning, Window Cleaning, Move-In Cleaning), and a Pool Service hero. Crops are in `public/images/service-detail/`; job ids, models, source hashes and status are in `docs/imagery/service-detail-imagery-manifest.json`. Each is AI-generated and captioned "Representative image". The owner approved all images on 2026-12-26 and stated that the Higgsfield terms of service allow their use on websites (owner's statement; the implementer did not read the terms). Handyman, the Pool Service closing and the Pool Service and Handyman related tiles use existing reviewed files (no mock-up was supplied for those pages). The handoff's own screenshots are not used. Largest file a page can request: hero 171 KB (1280 px), closing 347 KB (Lawn Care, 1920 px), related tiles 15–99 KB at 720 px; closing and tiles load lazily.

## 4. Deviations and decisions for review

| # | Item |
|---|---|
| D-1 | Trace number TRACE-205 is provisional. |
| D-2 | Related tiles for Lawn Care and House Cleaning now match the mock-ups. A tile appears only when its service is active in the catalog. |
| D-3 | Closed: The owner approved all images on 2026-12-26 and stated that the Higgsfield terms of service allow their use on websites (owner's statement; the implementer did not read the terms). Pool Service and Handyman had no mock-up; only the Pool Service hero is new. |
| D-4 | Pool Service and Handyman headlines are the prompt's drafts. At 390 px the Pool Service headline breaks after "well-cared-". |
| D-5 | The sitemap now also depends on the catalog read: if it fails, the sitemap fails (as it already does for the provider read) rather than omitting the service pages. |
| D-6 | Featured cards on `/services` no longer jump to the catalog row; rows remain reachable by `/services#service-<id>` (used by `/homeowners` and related tiles). `tests/e2e/services-page.spec.ts` and `tests/e2e/pricing.spec.ts` were updated for the new links. |
| D-7 | The provider section shows at most three cards (listing order) and links to `/providers`, not to a service-filtered directory view. |
| D-8 | The pricing panel lists every published recurring frequency; the explorer's single recurring column still shows the first. |
| D-9 | The mock-up's check-mark bullets and underlined section headings are rendered as coral-ruled points and plain headings, using existing tokens only. No new token, dependency or SDK. |
| D-11 | The analytics page allowlist (`src/lib/analytics/policy.ts`) is unchanged, so no analytics event is recorded for the service pages. The error-reporting route template list gains `/services/[serviceId]` (its unit test requires every App Router route). |
| D-10 | The overview, factor and question copy is new editorial wording and needs owner approval with the headlines. |

## 5. Evidence

- Unit: `tests/unit/service-detail.test.ts` (20), plus the updated `services-page` and `pricing-page` unit tests.
- Browser (synthetic fixtures only): `tests/e2e/service-detail.spec.ts` (40) — four routes' initial HTML, metadata and canonical; 404 for unknown, unapproved, malformed, `/pricing/<id>`, city path and confirmed-inactive; failed catalog read; sitemap coverage, uniqueness and failure; fixed, recurring-only, quote, not-available, loading and error states; provider ready, offers-unavailable, error with its own retry, and empty; related, breadcrumb, pricing and explorer links; invited and other visitors; no write on open; keyboard order and questions; 1440 / 768 / 390 / 320 overflow, target size and axe; missing images.
- Captures: `docs/agent/evidence/trace205-service-detail/` (22 JPEGs).
- Not checked: Safari, Firefox, a screen reader, Node 24 locally, the full browser suite locally (CI runs it), any hosted environment.

## 6. Open after release

Released on the owner's instruction without a separate sign-off of each item, so these remain open: owner confirmation of the copy (D-4, D-10); Codex review and the trace number (D-1); the production deployment itself was not checked by the implementer.
