# Wave 3 | Workflow evidence register (TRACE-211, provisional)

Companion to the trace record (`governance/SERVICE-DETAIL-PAGES-WAVE-3.md`), filled from the register supplied in the Wave 3 package. Only measured or observed values are entered; anything not tracked is "Not tracked".

## Decision and stage history

| Stage | State | Evidence |
|---|---|---|
| Wave 2 dependency | Reconciled | PR #354 merged to `main` on the owner's instruction, 2026-12-26 (merge `e015890`; all CI checks green on head `652812d`). Its four pages answered 200 on the public site after the merge. Codex review of Wave 2 had not happened. |
| Wave 3 candidate discovery, scope, mock-ups, placement review, founder visual decision | As supplied | Package of 2026-12-25; references not committed. |
| Claude implementation package | Received | 2026-12-26 (UTC). |
| Claude preflight/implementation | Completed, in draft PR | Base `main` `e015890`; head is the PR's head commit. Signed-out public observation of the five services and Plumbing Repair, 2026-12-26 02:18 UTC. |
| Independent exact-commit review | Implementer-run independent review done on `2b793eb` (record §4b); Codex review still pending | Not a substitute for Codex |
| Founder rendered acceptance / governed release | Owner release instruction 2026-12-26 ("Yes please commit and merge"), without Codex review | PR #357 |
| Production verification and post-wave review | Pending | |

## Comparable measurement record

| Metric | Baseline at handoff | Final observed |
|---|---|---|
| Existing reviewed/live detail pages | 4 observed; up to 8 after Wave 2 | 8 live at preflight; 13 in this PR |
| Candidate additions | 5 | 5 implemented |
| Approved mockup count | 5 | 5 |
| Mockup regeneration/revision count | 1 | 1 |
| Founder design review cycles | 1 | 1 |
| Existing related links to upgrade | 5 | 5 upgraded, browser-tested |
| New related placements planned | 15 | 15, all to reviewed pages |
| Design photo placements present | 25/25 | 25/25 |
| Distinct logical photo keys | 19 | 19 files in use: 10 new, 9 reused |
| Production photo placements verified | 0/25 | 25/25 load and are counted in a browser test; all 10 new photos owner-approved on 2026-12-26 |
| Existing verified assets reused | Unknown | 9 photos across 15 placements (all owner-approved; the Gutter Cleaning hero with the other Wave 2 photos on 2026-12-26) |
| Newly created production assets | Unknown | 10 Higgsfield generations, 10 used, 0 regenerated |
| Placements missing, wrong crop, broken or unapproved rights | Unknown | 0 missing or broken; rights rest on the owner's statement, not verified by the implementer |
| Time from handoff to preflight; elapsed/active time | Unknown | Not tracked |
| Unit/browser/visual/a11y checks | Pending | `npm run check`: exit 0 (secret scan, lint 0 errors and 7 existing warnings, typecheck, unit 126 files / 2,393 tests, build), on the tree with `main` `aeca2e6` merged in. Playwright `service-detail services-page pricing.spec homeowners provider-directory provider-profile-route light-only early-access.spec`: 353 passed, 0 failed, 0 skipped (the Early Access spec grew on `main`). Analytics lane (`playwright.analytics.config.ts`): 29 passed. axe passes on the five new pages at 1440, 768, 390 and 320 px. |
| Image rework after handoff | n/a | 0 image regenerations |
| Rendered defects found before review | n/a | 1: the Shrub & Hedge Trimming headline ran off a 320 px screen; fixed and tested |
| Independent review findings; rework cycles | Pending | Implementer-run review: 0 code blockers, 4 should-fix (all fixed), 5 notes; 1 rework cycle. Codex: pending |
| Rendered visual exceptions | Pending | Record §4, X-4 and X-5 |
| Release timestamp and commit/deployment; post-release checks | Pending | Pending |
| Organic performance | Deferred | Separate scope |

## Per-service readiness

| Service | Supply verified | Final copy | Production imagery + rights | Exact links | Rendered QA | Release |
|---|---|---|---|---|---|---|
| Lawn Fertilization | Public observation: quote available | Owner-approved 2026-12-26 | 5/5 placements load; 2 new, owner-approved; rights per owner's statement | Pass (fixture) | 1440/768/390/320 | Pending |
| Shrub & Hedge Trimming | Public observation: quote available | Owner-approved 2026-12-26 | 5/5; 2 new, owner-approved | Pass (fixture) | 1440/768/390/320 | Pending |
| Mulching & Bed Care | Public observation: quote available | Owner-approved 2026-12-26 | 5/5; 2 new, owner-approved | Pass (fixture) | 1440/768/390/320 | Pending |
| Pest Control | Public observation: published one-time rate | Owner-approved 2026-12-26 | 5/5; 2 new, owner-approved | Pass (fixture) | 1440/768/390/320 | Pending |
| Interior Painting | Public observation: quote available | Owner-approved 2026-12-26 | 5/5; 2 new, owner-approved | Pass (fixture) | 1440/768/390/320 | Pending |

## Improvement review so far

Reused unchanged: route, resolver, pricing panel, provider section, related status, footer, mosaic, Services and Pricing links, sitemap. Changed: registry entries; one headline class (long accents wrap); test fixtures; and, separately, a readiness attribute on the analytics preferences button with one analytics test waiting for it (record §4a). The 25-row matrix made the image gap exact before generation (10, not 19 or 25), and there was no image rework. The one defect found came from rendered 320 px captures, not from the matrix.
