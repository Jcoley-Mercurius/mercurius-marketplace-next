# TRACE-214 (provisional): Plan Builder 2.0, Concept C+ captures

Taken 2026-12-26 from a production build served locally (`next start`), Chromium, reduced motion, with a synthetic catalog (eight services in six categories), synthetic package prices and synthetic answers for ZIP 33904. No production data, account or hosted call. Record: [`governance/PLAN-BUILDER-C-PLUS.md`](../../../governance/PLAN-BUILDER-C-PLUS.md).

Files are `after-<nn>-<state>-<width>.jpg`, full page unless noted, at 1440, 1280, 1024, 768, 390 and 320 px. Horizontal overflow measured 0 px in every capture.

| State | What it shows |
|---|---|
| 01-welcome | Signed-out entry: two starts, optional ZIP, hero |
| 02-guide-empty, 03-guide-selected | The optional guide, without and with answers |
| 04-suggestions, 05-suggestions-added | Explained suggestions; then three added by hand |
| 06-studio-no-zip | Studio with lowest published prices, no local claim |
| 07-studio-zip (1024 and up) | Studio after ZIP 33904: available, quote required, not available yet in your area; totals by cadence |
| 07-studio-explore, 08-studio-plan (below 1024) | The two small-screen views with the fixed bar |
| 09-details (viewport) | Service details dialog |
| 10-review; 11-review-first-screen (viewport, below 1024) | Review with the early-access action |
| 12-keyboard-focus (1440, 390; viewport) | Focus ring on the first start after tabbing |
| 13-no-results (1440, 390) | Search with no match |

Not captured: catalog loading and failure, a failed line check, the admitted "Continue to request" review, long service names, the TRACE-165 page before this change (its captures are with that trace). The failure and admitted states are asserted in `tests/e2e/plan-builder.spec.ts`.
