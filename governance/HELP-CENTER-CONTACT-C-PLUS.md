# Help Center & Contact 2.0, Concept C+ (TRACE-217, provisional) — 2026-12-27

**Owner instruction (2026-12-27, Josh):** follow the supplied implementation prompt and handoff package (approval record, experience spec, roadmap, acceptance matrix, four full-page references, 24 state captures, Stage 1 to 4 records) for the two existing public support pages, `/faq` and `/contact`. Preflight first, then one bounded slice at a time. Review branch only: no merge, deployment, environment change or production write.
**Status:** Slice 1 (support navigation and the Help Center on `/faq`) implemented on branch `claude/nice-lovelace-ewoz8h`. Slice 2 (`/contact`) and Slice 3 (integration, evidence, pull request) are not started. Nothing is merged or released.
**Scope of Slice 1:** presentation and client-side discovery on one public route. No migration, dependency, API route, payload, auth rule, metadata, analytics event, shared header or footer, or policy change.
**Trace number:** TRACE-217 is the next free number (TRACE-216 is claimed by open PR #366, the vendor application) and is provisional until Codex confirms it. No DEC number is taken. The handoff's local ids (SE-R, SE-W, SE-D, SE-V, SE-A) are the owner's approved decisions for this initiative; they are not repository decision numbers.
**Supersedes:** the composition of `/faq` (centred tinted hero, four category sections, dark closing band). The ten answers do not change.

## 1. Preflight (2026-12-27)

| Check | Result |
|---|---|
| Base | `main` `0894751` (PR #365); clean worktree |
| Source drift | None. The fifteen paths in the handoff's source evidence have the recorded blob ids, including `src/app/faq/page.tsx` `eb9944e`, `src/app/contact/page.tsx` `00d2009`, the contact route `a4b8214`, `requestContext.ts` `4da3c6e`, `IntakeGuard.tsx` `fad41fb` and both support pages. |
| Stack | Next 16.4.6, React 19.2.8, Tailwind 4, TypeScript 5, `geist` 1.7, `lucide-react` 1.28; Node 24.24.0, npm 11.21.3 |
| Baseline | `npm run typecheck` and `npm run test:unit` (127 files, 2,432 tests) passed before any edit |
| Test isolation | No `.env.local` exists in the working container, so no hosted key is present. The browser suite runs `next start` against `tests/fixtures/portal-server.mjs` on `127.0.0.1:55831` with a synthetic key. No contact form was submitted, hosted or local. |
| Policy parity | Hours, the one-business-day response and same-day priority limited to that day's appointments match MPS (support commitment) and CONFIGURATION-DECISIONS. Phone and email match the current `/contact`. |
| Workflow skills | Wayfinder, Grill Me, to-spec, to-tickets and steward are not in the repository (only `impeccable` is). None was installed; this record, the evidence folder and the handoff entry follow TRACE-210 to 215. |

### Decisions recorded with the owner (2026-12-27)

| # | Decision |
|---|---|
| P-1 | TRACE-217 (provisional) and Slice 1 as scoped: approved. |
| P-2 | Slice 2: the request note on `/contact` becomes generic and no longer prints the request id. The id is still normalised and appended to the saved message by the server. Agreed. |
| P-3 | Slice 2: unsent-draft protection is the browser's own leave prompt for reload, close and external navigation, plus a confirm-or-stay dialog on the links the Contact page itself renders. Header links, footer links and the Back button are not intercepted; nothing is stored. Agreed. |

## 2. What changed in Slice 1

| Part | Implementation |
|---|---|
| Page | `src/app/faq/page.tsx` is now a server component: shared `Header`, the support navigation, `<main id="main-content">`, shared `Footer`. It still exports no metadata, so the title, description and indexability are the root defaults as before. |
| Support navigation | `SupportSubnav`: "Help Center" (`/faq`) and "Contact us" (`/contact`) under the public header, the current page marked with `aria-current`. It adds no route. It is on `/faq` only until Slice 2 adds it to `/contact`. |
| Content | `src/lib/helpCenter/content.ts`: the ten questions, answers, links and link labels, unchanged and in their original order, each given one of six topics, audience tags and search tags. |
| Search | `src/lib/helpCenter/search.ts`: runs in the page on that content only. Explicit submit (button or Enter). Title match outranks tag match, which outranks answer match; every term must match; ties keep the original order; common stopwords are dropped unless they are the whole query; a term of four letters or more also matches the start of a word. |
| Views | Default: search, four popular searches, six topics, the account strip, all ten answers. A search, a topic or an audience shows the results directly under the search, hides the topic grid, shows a count and "Reset and browse all", and keeps the account strip below. No results: "No matching answers" with a reset and a Contact link. |
| Scope rules | A search or popular search clears the earlier topic and audience. A topic clears the earlier search and audience. The audience filter then narrows whichever view is showing. A search opens its best match. |
| Answers | Native `<details>` rows. All ten are in the server HTML whether open or not, so they are readable without scripts and indexable. `/faq#<answer-id>` opens that answer; the fragment is accepted only when it is one of the ten fixed ids. |
| Account strip | "Homeowner support" links to `/support` and "Vendor support" to `/vendor/support`, with "Can’t sign in? Contact us" beside them. No parameter is added and neither link is prefetched. |
| Type | `<main>` and the support navigation name the Geist variable directly (§4, D-1). |

Before this slice `/faq` was a client component that rendered an answer only after its row was opened, so no answer text was in the HTML. That is now fixed as a consequence of the approved design.

### Account support: what the existing guards do

Read from source, and the signed-out case exercised in the browser spec:

| Visitor | `/support` | `/vendor/support` |
|---|---|---|
| Signed out | The homeowner layout sends them to `/login?redirect=%2Fsupport`; after sign-in `postLoginPathForRoles` returns them | `src/proxy.ts` redirects to `/login/vendor?redirect=%2Fvendor%2Fsupport` |
| Signed in with the role | Support opens | Support opens |
| Signed in without the role | Sent to their own portal, or shown "Homeowner access required" | The proxy sends them to `/dashboard` |

The page relies on those guards and adds nothing to them. Eligible and wrong-role behaviour was not exercised with accounts in this slice, and nothing was checked on the hosted site: both stay release gates.

## 3. Acceptance mapping (Slice 1 only)

| Handoff id | State | Where |
|---|---|---|
| SE-A01 content parity, search, filters, no-results, disclosure, server-present answers | Evidenced locally | `tests/unit/help-center.test.ts` (parity against `tests/fixtures/faq-approved-content.json`, extracted by script from the page on `main`); `tests/e2e/help-center.spec.ts` |
| SE-A02 public access, support navigation, role distinction, sign-in path and fallback | Partly: `/faq` side and the signed-out path. The Contact guide, eligible and wrong-role accounts, and hosted checks are open | `help-center.spec.ts` "account support…", "default view…" |
| SE-A03 contact intake | Not started (Slice 2) | |
| SE-A04 role and privacy boundaries | `/faq` side: no lookup, no record shown, nothing typed is sent or stored | `help-center.spec.ts` "searching sends nothing…" |
| SE-A05 operations confirmation of channels and timing | Open: owner and operations | |
| SE-A06 responsive, keyboard, focus, contrast, long input | `/faq` in Chromium at 320, 390, 768 and 1440: axe WCAG 2.2 AA scan, no horizontal overflow, 44 px targets, keyboard disclosure, focus moves to the results heading, 450-character query. Not checked: screen reader, Safari, Firefox, a physical phone, 200 to 400% zoom, dark theme (§4, D-6) | `help-center.spec.ts`; [evidence](../docs/agent/evidence/trace217-help-center-contact-c-plus/) |
| SE-A07 legacy route, metadata, footer labels, shared shell, consent and analytics | `/faq` returns 200 with the default title; the footer keeps both "FAQ" and "Help Center"; header and footer files untouched | `help-center.spec.ts`; neighbouring suites in the evidence register |

## 4. Deviations and decisions for review

| # | Item |
|---|---|
| D-1 | **Geist on these two pages only.** Geist is loaded but not applied on public pages (pre-existing, recorded for TRACE-215: the `--font-sans` token is declared on `:root`, where the `<body>` font variable cannot be read). The approved reference is set in Geist, so `<main>` and the support navigation name the font variable directly. The shared header and footer on this page still use the system stack, as on every other page. A site-wide fix is a separate decision. |
| D-2 | **Audience headings.** The prototype's "Homeowners questions" and "Vendors questions" read as "Questions for homeowners" and "Questions for vendors". |
| D-3 | **"Can’t sign in? Contact us"** is added inside the account strip, so the public fallback sits beside the two account links as the prompt requires. The prototype showed this fallback only inside its simulated hand-off dialog, which is not built: the links go to the real routes. |
| D-4 | **Topic pill removed.** In a topic view the heading already names the topic, so the prototype's extra pill repeating it is left out. |
| D-5 | **Side cards and the assistance card are hidden below 1024 px**, as in the mobile reference. Their destinations stay reachable there: Contact by the two shortcuts and the closing action, the vendor application through its answer and the footer, Plan Builder through the header. |
| D-6 | **Dark theme not rendered.** The launch is light-only (DEC-2026-026, `LIGHT_ONLY_LAUNCH`). The page uses semantic tokens that have dark values, but no dark render was produced or checked. |
| D-7 | **Shared shell differences from the mock.** The real header and footer differ from the reference's representative shell (logo lockup, footer type and spacing, no "Analytics preferences" link when analytics is off). They are unchanged. |
| D-8 | **Analytics.** No event or payload is added. The search form, popular searches, topic tiles and audience filter carry the existing `data-analytics-private` opt-out, and the search form the existing `data-private` replay block, so the site's generic click event does not record which of them was used. Links keep the existing `navigation_clicked` behaviour. Session replay already masks all text and inputs. |
| D-9 | **Next.js link prefetch.** When a result shows a link, Next prefetches that public route as it does anywhere. The requests carry nothing that was typed (asserted in the spec). The two account links are excluded from prefetch. |

## 5. Verification

Exact commands and results are in the [evidence register](../docs/agent/evidence/trace217-help-center-contact-c-plus/EVIDENCE.md). The reference images are prototype evidence; the captures in that folder are the built page on a local synthetic stack. Neither is operational acceptance.

## 6. Open gates

- Slice 2 (`/contact`) and Slice 3 (integration, full evidence, pull request).
- Operations and owner confirmation of the phone number, email, hours and response time before release (SE-A05).
- Eligible and wrong-role account checks with synthetic accounts, and any separately approved hosted check.
- Screen reader, Safari, Firefox, physical phone, zoom and dark theme.
- Codex review and trace number confirmation; founder acceptance of the built page; a separate release decision (DEC-2026-037: merging to `main` deploys).

## 7. Rollback

Slice 1 is contained in `src/app/faq/page.tsx`, `src/components/help-center/`, `src/lib/helpCenter/` and its tests. Reverting the commit restores the previous page; nothing else depends on the new files, and there is no data or schema to undo.
