# Wave 2 | Workflow evidence register (TRACE-207, provisional)

Companion to the Marketplace trace record (`governance/SERVICE-DETAIL-PAGES-WAVE-2.md`), filled from the register supplied in the Wave 2 package. Only measured or observed values are entered; anything not tracked is "Not tracked".

## Decision and stage history

| Stage | State | Evidence |
|---|---|---|
| Wave 1 rollout inspection | Completed | As supplied in the package (Dec 25 public inspection). |
| Wave 2 service selection | Approved | As supplied. |
| Shared design/content specification | Prepared | As supplied. |
| Four Wave 2 full-page mockups | Completed | Four reference PNGs in the package; not committed. |
| Founder visual decision | Approved | As supplied: December 25, 2026, all four layouts. |
| Claude implementation package | Received | 2026-12-26 (UTC). |
| Claude preflight/implementation | Completed, in draft PR | Base `main` as stated in the record; head is the PR's head commit. Signed-out public observation of the four services 2026-12-26 00:38 UTC. Scope and code paths: record §2. |
| Independent exact-commit review | Pending | |
| Founder rendered acceptance / governed release | Pending | |
| Production verification | Pending | |

## Comparable measurement record

| Metric | Wave 2 baseline | Final observed |
|---|---|---|
| Existing public detail pages | 4 | 4 live (observed `/services/house-cleaning` 200 on 2026-12-26 00:38 UTC); 8 in this PR |
| Candidate additions | 4 | 4 implemented |
| Approved mockup count | 4 | 4 |
| Mockup regeneration/revision count | None | None |
| Founder design review cycles | 1 | 1 |
| Existing related links to upgrade | 5 | 5 upgraded (House Cleaning ×3; Pool Service and Handyman ×1 each), browser-tested |
| Services that passed supply, content and asset gates | Not yet verified | Supply: 4 of 4 by public observation. Content and photos: 4 of 4 drafted, 0 of 4 owner-approved |
| Time from handoff to Claude preflight | Unknown until tracked | Not tracked |
| Implementation elapsed/active time | Unknown until tracked | Not tracked |
| Production photo generations | n/a | 10 Higgsfield generations, 8 used, 2 replaced; account balance moved from 597.46 to 585.46 credits |
| Unit/browser/visual/a11y checks | Pending | `npm run check`: exit 0 (secret scan, lint 0 errors and 7 existing warnings, typecheck, unit 124 files / 2,362 tests, build). Playwright `service-detail services-page pricing.spec homeowners light-only early-access.spec provider-directory provider-profile-route`: first run 275 passed, 4 failed (test expectations for the new links); after fixing those expectations `services-page pricing.spec` 56 passed. axe passes on the four new pages at 1440, 390 and 320 px. No skips. |
| Independent review findings by impact | Pending | Pending |
| Rework cycles before acceptance | Pending | Pending |
| Rendered visual exceptions | Pending | Record §4, W-2 (template kept where the mock-ups differ) |
| Actual release timestamp and commit/deployment | Pending | Pending |
| Post-release correct route/link targets | Pending | Pending |
| Organic performance | Deferred | Separate scope |

## Per-service readiness

| Service | Supply verified | Final copy | Production imagery/rights | Exact links | Rendered QA | Release |
|---|---|---|---|---|---|---|
| Deep Cleaning | Public observation: published one-time rate | Drafted, owner approval pending | Generated, owner-approved 2026-12-26; rights per owner's statement | Pass (fixture) | Captured at 1440/768/390/320 | Pending |
| Window Cleaning | Public observation: quote available | Drafted, owner approval pending | Generated, owner-approved 2026-12-26; rights per owner's statement | Pass (fixture) | Captured at 1440/768/390/320 | Pending |
| Move-In Cleaning | Public observation: published one-time rate | Drafted, owner approval pending | Generated, owner-approved 2026-12-26; rights per owner's statement | Pass (fixture) | Captured at 1440/768/390/320 | Pending |
| Gutter Cleaning | Public observation: quote available | Drafted, owner approval pending | Generated, owner-approved 2026-12-26; rights per owner's statement | Pass (fixture) | Captured at 1440/768/390/320 | Pending |

## Post-wave improvement review

To be completed after acceptance. Observed so far: the route, template, resolver, pricing and Services links were reused without change; the registry, one status component, the footer and the mosaic changed. Tests that hard-coded "four pages" or catalog-row addresses needed updating in five spec files.
