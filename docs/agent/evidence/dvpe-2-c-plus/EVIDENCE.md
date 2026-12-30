# DVPE 2.0 Concept C+ — implementation evidence (TRACE-156)

**Status:** implemented on a work branch; owner approved the rendered screenshots on 2026-12-30; awaiting Codex review. Not merged, not
deployed, no hosted system read or written, no schema, policy, pricing, admission or booking change.

- Branch `claude/exciting-cerf-2ci0ls`, base `aa6bda5` (`origin/main` at the time of work). The handoff
  package was written against `7299060`; it stays outside the working tree.
- Route: `/providers/[id]` and the gated review gallery `/mds/profiles/[scenario]`, which render the same
  `ProviderProfileView`.
- Screenshots use the repository's synthetic profile fixtures only.

## What changed

| File | Change |
|---|---|
| `src/components/provider-profile/ProviderProfileView.tsx` | Recomposed: compact identity, service choice, All services cards, selected-service offer beside a summary card, coverage beside reviews, closing band. Data, URL, announcement, admission and handoff logic untouched. |
| `src/components/provider-profile/ProfileMediaGallery.tsx` | Photo overview (lead plus bounded previews) and a viewer for every photo; no logo cover when there are no photos. |
| `src/components/provider-profile/ProfileOfferPanels.tsx` | `ServiceCards`, shared services sentence, quote steps in one row on desktop, coral selected state. |
| `src/components/provider-profile/ProfileServiceArea.tsx` | Heading "Check your service area", optional `className`; ZIP logic untouched. |
| `tests/e2e/provider-profile-route.spec.ts`, `tests/e2e/profile-gallery.spec.ts` | Updated for the new photo section, back-link wording and omitted empty sections. No assertion about prices, admission, handoff or URL state was weakened. |

## Checks run (Node v22.24.0; the repo asks for >= 24.11)

| Command | Result |
|---|---|
| `npm run scan:secrets` | passed |
| `npm run lint` | 0 errors, 7 warnings, all in files this work did not touch |
| `npx tsc --noEmit` | clean |
| `npm run test:unit` | 133 files, 2550 tests passed |
| `npm run build` (synthetic env) | passed |
| `playwright.provider-profile.config.ts` | 64 passed |
| `playwright.profile-gallery.config.ts` | 90 passed |
| `playwright.provider-directory.config.ts` | 45 passed |
| default lane: `provider-service-area`, `provider-profile-metadata`, `provider-badges`, `service-detail`, `home` | 133 passed |

The profile specs include axe and horizontal-overflow checks at 320, 390, 768, 1024 and 1440 px.
Not run: the full default browser suite, `test:visual`, 200% zoom, screen-reader and reduced-motion
passes, open-consent collision at each width by hand, and any check against hosted data.

## Acceptance matrix

| ID | Result | Note |
|---|---|---|
| A01 | Pass (automated + screenshots) | Identity, chooser, service cards; no business-wide price. |
| A02 | Pass (automated) | URL, history and directory-return tests unchanged and passing. |
| A03 | Pass (automated) | Missing, invalid service, failed read and retry tests passing. |
| A04 | Pass (automated) | Offer reconciliation, announcement and ZIP persistence tests passing. |
| A05 | Pass (automated) | Price, cadence, extras and size-guide tests passing; no pricing code changed. |
| A06 | Pass (automated + screenshot) | Quote wording and steps; steps now one row on desktop. |
| A07 | Pass (automated) | `nextStepCopy` untouched; all viewer states tested. |
| A08 | Pass (automated) | Request handoff tests passing. |
| A09 | Pass (automated) | Overview, viewer, captions, pairs, dropped broken photos. |
| A10 | Pass (automated) | Exact, general-labelled, illustration, none, and read failure. |
| A11 | Pass (automated) | `provider-service-area` spec passing. |
| A12 | Pass (automated) | No rating line or About heading when there is nothing to show. |
| A13 | Owner approved the screenshots (2026-12-30) | Approval covers the rendered screenshots and the deviations below; Codex review and the unrun manual checks remain. |
| A14 | Partly verified | Widths automated; 200% zoom and consent collision not checked by hand. |
| A15 | Partly verified | axe clean, viewer focus and Escape tested; no screen-reader pass. |
| A16 | Pass (automated) | Metadata spec passing; no SEO, analytics or consent code changed. |
| A17 | Pass | See checks above. No performance measurement was taken. |
| A18 | Pass | Work branch only; nothing merged or deployed. |

## Deviations from the mockups and open decisions

1. **Action button stays green** (`commitment` token), not navy: no new tokens were allowed.
2. **One action per width.** The closing band repeats the action only in the All services view; with a
   service selected it links back to the summary instead (DVPE-D10 and the existing one-action test).
3. **Service cards carry no icon or description**: the profile model has neither. Cards show a photo only
   when every listed service has its own saved photo.
4. **No "About" photo and no per-service icons** in the lower sections, for the same reason.
5. **Closing heading** is "Booking is opening by invitation." for early access, otherwise
   "Your next step with {provider}". The mockup wording "Be among the first to book…" was not used
   because it is new marketing copy; owner to choose.
6. **Closing photo** is the approved Find a Pro closing image, labelled "Representative image".
7. **Review line in the identity** shows only when published reviews exist; "Profile sections" link row
   removed; back link reads "Find a Pro".
8. Live profiles still have no source for service questions; that section appears only with data.

## Screenshots

`before/` is the baseline at `aa6bda5`; `after/` is this branch. Names are
`{view}-{fixture}-{width}.png`; `photo-viewer-*.png` is the full-photo viewer.
