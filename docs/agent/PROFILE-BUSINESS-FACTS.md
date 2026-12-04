# TRACE-156 — incomplete business information on profiles, 2026-12-03 ET

Base: `main` `a392380`. Branch: `claude/trace156-profile-facts`. Independent of PR #244 and the
metadata PR (#247); all three add a sentence to the TRACE-156 row.

## 1. "Experience · 0 years"

**Seen:** one live profile shows an Experience tile reading "0 years" (public page, 2026-12-03).

**Why:** `ProfileBusinessFacts` showed the tile whenever `years_experience` was not null.

**What zero means under the existing contract — not provided:**

| Evidence | Where |
|---|---|
| The application stores a blank as 0 (`Number.parseInt(value \|\| "0") \|\| 0`); the column is `NOT NULL DEFAULT 0` | `src/app/vendors/apply/page.tsx`, migration `20260316091214` |
| The vendor editor treats `<= 0` as missing: no points, and prompts "Add years of experience" | `src/app/vendor/profile/page.tsx` |
| Matching scores experience only when it is above zero | `COALESCE(years_experience, 0) > 0` in the matching migrations |
| The legacy review copy writes a missing figure as 0 | migration `20261004001000` |

No path treats zero as a meaningful public claim. A business in its first year is not
distinguishable from a blank today; if that is wanted, it needs its own field or wording
(decision 1).

**Change (presentation only):** `statedYearsExperience` returns a figure above zero, else null.
The public profile's Experience tile and the home spotlight's "N+ yrs" use it. The stored value,
the vendor editor, the admin screens ("0y", "0 years experience") and matching are untouched, so
operators still see exactly what is stored.

**Evidence (synthetic provider, same data and signed-out state, before = `a392380`):**
`docs/agent/evidence/trace156-profile-facts/` — `before-…` and `after-…` at
`desktop-1440x900` and `mobile-390x844`.

Checks: lint, typecheck, unit (1 new case), production build, provider-profile route lane
63 passed (1 new case). The home spotlight line was changed by the same rule and is covered by
the unit case only; it has no rendered comparison here.

## 2. Location on cards and profiles — proposal, not implemented

**Today:** one free-text field, `contractors.location`, edited by the vendor and by operators
and printed as "Based in {location}" on the directory card and the profile. Live values on
2026-12-03 include "City, FL", "City FL" (no comma), "Lee County, FL" and one full street
address. Nothing validates or structures it.

**Not done:** no city or state is parsed out of that text. A parser would guess, and would turn
a street address into a wrong or partial claim.

**Proposed reliable display:**

1. Add a nullable base-city value chosen from the existing coverage list
   (`coverage_areas.city`, the Lee County allowlist) in the vendor and admin editors; the state is
   always FL under the approved geography. Additive migration.
2. Public card and profile print "Based in {city}, FL" from that value only.
3. Existing free text is not migrated by inference. Until a provider's city is chosen, either
   keep printing the existing text (no regression, inconsistent) or print nothing (consistent,
   loses a line for some providers) — decision 2.
4. A provider based outside Lee County that serves it needs either "Other" with operator entry
   or no base line — decision 3.

**Content correction available now, without code:** the listing whose location holds a full
street address can be changed to its city by the vendor or an operator in the existing editor.
That is production content and was not changed here.

## 3. Claimed credentials and verified badges

- Verified: the badge row (operator-set; vendors cannot write `badges`) and "Verified specialty".
- Claimed: anything in the provider's tagline or description, including "licensed", "insured",
  certifications and memberships. It is shown as the provider's own words with no badge styling.
- This change adds no badge, tile or metadata from claimed text, and the proposed "needs
  attention" guidance keeps verification as an operator action, separate from content prompts.
- Four live profiles claim licensing, insurance or certification in text with no badge. Those are
  operator verification tasks (see the content inventory), not display changes.

## Decisions needed

1. Should a genuine first-year business be able to say so ("Less than a year")? Needs a separate
   stored meaning; not inferable from zero.
2. Structured base city: approve the contract, and choose the interim display for providers
   without one.
3. How to show a provider based outside Lee County.
