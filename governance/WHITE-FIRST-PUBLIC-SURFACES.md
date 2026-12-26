# White-first public surfaces (TRACE-213, provisional)

**Status:** implemented. Owner approval 2026-12-26, verbatim: "Ok to commit the pure white for every where else on the site." and "Merge the white-first PR once CI is green too". Numbered TRACE-210 while local; renumbered to TRACE-213 because `main` took 210–212.

**Direction (owner, 2026-12-26), verbatim:** "prepare the shared white-first design update: pure white light-mode public backgrounds and primary surfaces, with our full Mercurius palette for accents and hierarchy. Preserve approved layouts, imagery, functionality and dark-mode accessibility. Capture before-and-after views of affected public pages for founder review."

## What changed

One CSS rule and one attribute.

- `src/components/layout/Header.tsx`: the public header carries `data-public-header`.
- `src/app/globals.css`: in the light theme, when the page contains that header, these resolve to `#FFFFFF`: `--color-background`, `--color-card`, `--color-warm-white` (footer), `--color-cream`, `--gradient-hero`, and the cream, gray, mint and slate section bands.

No layout, copy, image, component or behaviour change. No page file edited.

## Where it applies

Every route that renders the public header: `/`, `/homeowners`, `/vendors`, `/vendors/apply`, `/providers`, `/providers/[id]`, `/services`, `/services/[id]`, `/pricing`, `/how-it-works`, `/early-access`, `/plan-builder`, `/contact`, `/faq`, `/terms`, `/privacy`, `/reschedule-policy`, and **`/request`**, the invitation-gated request flow, which a signed-in homeowner uses under the public header. The gated `/mds/*` review galleries that render the header also show the white tokens.

## What did not change

- **Portals** (homeowner, vendor, admin dashboards) and the sign-in pages do not render the public header; they keep the site tokens. Tested on `/login`; no portal page is tested directly.
- **Dark theme:** the rule applies only when `.dark` is absent; dark tokens are untouched. Dark is applied only by that class and the site ships light-only (`LIGHT_ONLY_LAUNCH`), so dark was not exercised in a browser.
- **Accents:** navy panels, the sage feature card, coral markers and the approved green buttons are as before. The light sage, coral and slate tints and the hover surfaces are mixed over the background token, so they are marginally lighter.

## Separation on white (independent review, commit `e23b424`, not Codex; no blocking finding)

- The section divider was half-strength border colour, close to invisible on white. Within the same scope it now uses the full border colour.
- Cards in the former tinted bands (testimonials, trust section) have faint borders and now stand on their shadow alone. Left as is; a matter for the home page redesign.
- `--gradient-card` keeps its warm stop.

## Decided by the owner (shown the captures, 2026-12-26: white everywhere)

1. **Section bands on the home page.** "How Mercurius Works" (gray), "Package Rates" (mint), "Spotlight Providers" (slate) and "No More Chasing Contractors" (cream) are now white, separated by a hairline rule and spacing. This follows "pure white backgrounds mandatory", and it is the most visible change: see `home-before-after-1440.jpg`. If a neutral slate band should stay for rhythm, it is a one-line change.
2. **Plan builder and early access** sat on a cream page; both are now white.

## Evidence

Before-and-after pairs (left before, right after), production build, synthetic fixtures, Chromium: `docs/agent/evidence/trace213-white-first-public-surfaces/` — twelve pages at 1440 px (home, homeowners, vendors, providers, services, service detail, pricing, how it works, early access, plan builder, contact, FAQ) and three at 390 px (home, services, contact).

`tests/e2e/public-white-surfaces.spec.ts`: on fifteen public routes the body, footer and the seven surface tokens compute to `rgb(255, 255, 255)`; `/login` does not.

Contrast: every surface moved from near-white to white, so text contrast on those surfaces is equal or higher; no light foreground sits on a whitened surface. Non-text separation is weaker, as described above. The existing axe suites for the public pages pass.

**Not verified:** Safari and Firefox (the rule uses `:has()`, supported in current versions of both; a browser without it keeps today's near-white surfaces), dark theme in a browser, `/services/[id]` and `/providers/[id]` beyond the captures, screen reader.
