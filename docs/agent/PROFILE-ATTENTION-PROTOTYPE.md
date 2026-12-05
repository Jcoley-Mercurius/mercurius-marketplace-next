# TRACE-156 — "Profile needs attention" prototype, 2026-12-03 ET

Base: `main` `a392380`. Branch: `claude/trace156-attention-prototype`.
Status: **prototype for review. Not integrated into the vendor or admin portal.** Its behaviour
and design are not approved.

## What exists today

- Vendor portal `/vendor/profile`: a scored "Profile Strength" card (maximum 95) with point-valued
  actions for name, location, services, email, phone, experience, description, logo, up to three
  photos, specialty verification and promise. It counts photos but knows nothing about captions,
  service links, before/after pairs or offer descriptions.
- Photos: the shared gallery editor inside `/vendor/profile#profile-media` (captions, service
  links, order, pairs). Offers: `/vendor/packages`. Operators edit the same content from
  `/admin/vendors/[id]`.

## The prototype

- `src/lib/providerProfile/attention.ts` — a pure function over the same public profile model a
  homeowner's page is built from. It returns missing-content items in a fixed order:
  no photos; uncaptioned photos; photos not linked to a service (only when the provider has more
  than one service; general photos are explicitly fine); no before/after pair (worded "if you
  have one"); quoted services with no description; no business description; experience not
  provided; no location.
- `src/components/mds/profiles/ProfileAttentionPanel.tsx` — the panel, using existing tokens and
  the profile panel's card treatment. Each item links to the **existing** editor section.
- `/mds/profile-attention` — gated like the rest of `/mds` (404 unless the review gate is on),
  showing three synthetic cases: sparse, partial, complete.

Deliberate limits:

- No score, percentage, ranking or required count. It does not replace or change Profile Strength.
- It never affects listing, activation or matching, and says so in the panel.
- It never prompts for licence, insurance, badges or specialty verification; those stay operator
  decisions. Claimed credentials in a provider's text are not read.
- A part of the profile that could not be read produces no item (unknown is not missing).
- It writes nothing and adds no editing surface.

## Evidence (synthetic providers)

`docs/agent/evidence/trace156-attention-prototype/` — `sparse-…`, `partial-…`, `complete-…` at
`desktop-1440x900` and `mobile-390x844`.

Checks: lint, typecheck, unit (5 new cases), production build, profile-gallery lane 83 passed
(1 new prototype case with axe and no-overflow at 390 and 1440; gate-off 404 extended to the new
route). One existing gallery test ("the dropdown and the chips are one selection") failed on the
first run and passed on the second with no change to it; treat as intermittent.

Not performed: any use inside the real vendor or admin portal, a signed-in walkthrough of the
editor links, real phones, screen readers, owner review.

## Questions for approval before integration

1. Does it sit beside Profile Strength, or should Profile Strength's action list be replaced by
   it? Two lists on one page would compete.
2. Operator view: the same wording, or operator wording with links to `/admin/vendors/[id]`?
3. Is the before/after suggestion wanted for every trade?
4. Should an item be dismissible ("these photos are general")? That needs stored state; none is
   proposed here.
