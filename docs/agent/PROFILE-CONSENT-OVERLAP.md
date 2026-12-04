# TRACE-156 / TRACE-157 — analytics prompt over the profile decision area, 2026-12-03 ET

Status: **documented, not fixed.** The prompt belongs to Phase 7 analytics (TRACE-157); a layout
change there needs to be scoped with that work, not inside a profile slice.

## Reproduction

Local build of `main` `a392380` with analytics configured by synthetic settings (no real project
token, every outside request blocked), synthetic gallery provider, first visit with no stored
choice, measured on load before any scroll.

| Viewport | Prompt | What it covers |
|---|---|---|
| 390×844 | fixed, bottom 12px, 250px tall (y 582–832), `z-50` | The whole fixed action bar (y 755–844, `z-40`): the primary button and its note cannot be seen or pressed until a choice is made. It also covers the lower part of the first screen, where the service selector and offer summary begin. |
| 1440×900 | fixed, bottom-centre, 210px tall, up to 672px wide | The lower-left of the sticky offer panel, including part of the price qualifier and half of the primary button. |

Captures (synthetic): `docs/agent/evidence/trace156-consent-overlap/` — `mobile-390x844-load.png`,
`desktop-1440x900-load.png`. The same overlap was visible in the live audit captures of
2026-12-03, which are not committed.

Cause: `AnalyticsConsent` (`src/components/analytics/AnalyticsConsent.tsx`) is `fixed inset-x-3
bottom-3 z-50`; the profile action bar (`ProviderProfileView.tsx`, `data-profile-action-bar`) is
`fixed inset-x-0 bottom-0 z-40`. Both claim the bottom edge and neither knows about the other.
Any page with a bottom-fixed action is affected the same way; the profile is where it costs most.

## What must not change

- Both choices stay equally prominent, with no pre-selection and no dismissal that counts as consent.
- Nothing is measured before "Allow"; the browser privacy signal still keeps tracking off.
- The prompt stays reachable by keyboard and announced as a labelled region; "Analytics
  preferences" in the footer still reopens it.
- No analytics event, property or replay setting changes.

## Proposed correction (separate slice)

Recommended: make the prompt part of the page's bottom stack instead of floating over it.

1. On pages with a bottom-fixed action bar, the prompt sits directly above the bar (the bar
   publishes its height, for example as a CSS variable on `body`; the prompt's bottom offset adds
   it). The primary action stays visible and pressable while the prompt is open.
2. Shorten the prompt on narrow screens: heading, one sentence, the link, and the two buttons
   side by side — the full explanation is already at `/privacy#usage-analytics`. Target about
   150px at 390px wide. Wording changes need the same review as the current text.
3. On wide screens, anchor it to the bottom-left with a narrower maximum width so it clears the
   right-hand offer panel.

Alternative: reserve space by adding bottom padding equal to the prompt while it is open. Simpler,
but on a phone it leaves about a third of the screen for content.

Checks the slice would need: axe and focus order at 320/390/768/1440; the bar's button pressable
with the prompt open; the analytics-privacy and consent specs unchanged and passing; matched
before/after captures on a profile, the directory and one page without a bottom bar.

## Overlap with active Phase 7 work

- The component, its copy and its tests are TRACE-157 (consent, events, masked replay) and are
  covered by the analytics-privacy CI lane.
- TRACE-158 (analytics coverage and event contract) and the Phase 7 register in draft PR #243 are
  active. Neither lists a layout item for the prompt today; this should be added to that register
  rather than opened as a competing change.
- No profile file needs to change for option 1 beyond publishing the bar height.

## Decision needed

Who owns the slice (Phase 7 analytics or profiles), and whether the shortened mobile wording is
acceptable.
