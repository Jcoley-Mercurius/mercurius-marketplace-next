# TRACE-156 — provider page metadata, 2026-12-03 ET

Base: `main` `a392380`. Branch: `claude/trace156-profile-metadata`. Independent of the
"How a quote works" change in PR #244 (both add a link to the TRACE-156 row; resolve by keeping both).

## Before

Every `/providers/[id]` page carried the site's default title ("Mercurius Marketplace") and
description, no canonical address and no share-preview tags. Read on the eight live profiles on
2026-12-03 (public pages, signed out). The sitemap already lists the bare profile address.

## Change

`/providers/[id]/page.tsx` is a client page, so a server `layout.tsx` beside it supplies
`generateMetadata`. It reads one row with the same public listing read the page itself uses
(`r0_public_providers` with the anonymous key, no cookie, no service role, 4-second limit), so the
metadata can describe only a provider any visitor can already see.

| Listing read | Title | Description | Image | Canonical | Robots |
|---|---|---|---|---|---|
| Listed | `<name> \| Mercurius` | tagline, else description, else `<name> on Mercurius.` + site description; cut at a word boundary to 160 characters | the provider's logo when it is an https address, else `/mercurius-logo.png` | `https://www.mercuriusmarketplace.com/providers/<id>` | default |
| Not listed, or malformed id | `Provider not found \| Mercurius` | site default | none | none | `noindex, follow` |
| Read failed or timed out | site default | site default | none | none | default |

- The canonical address excludes `service`, `category` and directory-return query values. They
  choose a view of the same provider, and a layout cannot read them. Titles therefore do not vary
  by selected service.
- Nothing is composed from services, location, badges, ratings or credentials. The only text
  added to a provider's own words is their name and the existing site description.
- Public eligibility is unchanged: the listing read decides it. No schema, policy or data change.

## Verification

- Unit: `tests/unit/provider-profile-metadata.test.ts` (description order, shortening, https-only
  logo, canonical, missing/unavailable).
- Browser lane: `tests/e2e/provider-profile-metadata.spec.ts` reads the HTML a link-preview
  crawler receives for four synthetic cases (listed, sparse, unlisted/malformed, unreadable),
  checks the fallback image is served as `image/png`, and checks the browser tab title. The
  fixture answers the anonymous server read for three dedicated synthetic ids only.
- All providers in tests are synthetic. No production page was read by a test.

## Not performed

- No readback against production: branches do not deploy, and the hosted listing was not read
  from this branch. Rendered live tags, and how Facebook, LinkedIn, iMessage or X draw them,
  need checking after release.
- Whether each platform fetches a provider's signed logo address was not tested.

## Open points

1. The fallback image is the 2000×2000 transparent logo (about 700 KB). A purpose-made
   1200×630 share image is a design decision; none exists in the approved brand assets.
2. Provider logos are square, so the preview card is the small "summary" style.
3. An unlisted provider's page still answers HTTP 200 (existing behaviour of the client page);
   it is now `noindex`. Returning 404 would move the listing read into the server page.
4. One extra anonymous listing read per profile view. It streams for browsers and blocks only
   for crawlers that need tags in `<head>`.
