# Analytics prompt and the profile request action (TRACE-157 layout fix)

**Status:** implemented on `claude/trace157-consent-layout`, draft for Codex review. Not merged or deployed.
**Scope:** layout only. The prompt's wording, buttons, cookie, events and consent logic are unchanged.
**Finding it answers:** `docs/agent/PROFILE-CONSENT-OVERLAP.md` (measured on TRACE-156, PR #249).

## What was wrong

Measured on the synthetic review profile (`/mds/profiles/palmetto-exterior-care?service=pressure-washing`), prompt open, page just loaded:

| Screen | Before | After |
|---|---|---|
| Phone 390×844 | Prompt y 582–832 covered the action bar (y 755–844) | Prompt y 493–743; bar fully clear |
| Desktop 1440×900 | Prompt x 384–1056 overlapped the offer panel (x 912–1264) | Prompt x 24–472; panel clear |
| Desktop 1024×768 | Prompt x 176–848 overlapped the offer panel (x 640–992) | Prompt x 24–472; panel clear |
| Reflow 320×480 | Prompt y 114–468 covered the bar (y 375–480) | Prompt y 12–363, scrolls inside itself; bar clear |

A second defect was found while testing both choices: on a phone, at the end of a profile page, the
footer's "Analytics preferences" button (y 752–796) sat under the action bar (y 755–844), so a
choice could not be reopened by touch there. Keyboard activation worked.

## The change

- `src/components/analytics/consentLayout.ts`: a page with its own fixed action calls
  `useKeepActionClearOfConsent(ref)`. It publishes the bar's measured height as
  `--page-bottom-action-height` on the root element and marks the root with
  `data-page-side-action`; both are removed when the page unmounts.
- `AnalyticsConsent.tsx`: the prompt's bottom offset adds that height (0 when absent); its height is
  capped to the space above the bar and it scrolls inside itself when the screen is very short; on
  wide screens, only while a page declares a side action, it anchors bottom-left at up to 28rem.
- `Footer.tsx`: bottom padding equal to the same height, so the last footer controls clear the bar.
- `ProviderProfileView.tsx`: the profile's action bar uses the hook. No other page does.

Pages that do not use the hook render the prompt exactly as before (asserted on `/faq`: 12px from the
bottom, centred, 672px wide at 1440×900).

## Phase 7 coordination

The prompt belongs to TRACE-157 (Phase 7 analytics). On 2026-12-04 no open pull request touched
`AnalyticsConsent.tsx`, `Footer.tsx`, `tests/analytics/posthog.pw.ts` or `ProviderProfileView.tsx`
(open: #247–#252). The Phase 7 follow-up register is not edited here; if Codex wants a register row
for prompt layout on other pages with fixed actions, that is a separate decision.

## Evidence

Synthetic profile, public visitor, no choice stored, same data and viewport before and after:
`docs/agent/evidence/trace157-consent-layout/{before,after}-{desktop-1440x900,mobile-390x844}.png`.

Checks run locally on this branch:

- Analytics privacy lane (`playwright.analytics.config.ts`): 28 passed, including 4 new tests —
  phone (prompt above the bar, action takes a pointer hit, Decline then Allow from the keyboard,
  footer control reachable), desktop 1440 and 1024 (prompt clear of the offer panel), 320×480
  reflow (inside the screen, no sideways scroll, choices reachable, axe clean on the prompt), and
  an unchanged-position check on a page without a bar.
- Provider profile browser lane: 62 passed. Unit: 1,642 passed. Lint and typecheck: clean.

Not performed: the full default browser suite locally (runs in CI); real devices; screen readers;
browsers other than Chromium; iOS safe-area behaviour on hardware.

## Open decisions

1. Should the wide-screen prompt sit bottom-left on every page, not only profiles? (Kept page-specific here.)
2. Other pages with fixed bottom actions (if any are added) must opt in with the hook.
