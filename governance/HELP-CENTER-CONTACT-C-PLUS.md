# Help Center & Contact 2.0, Concept C+ (TRACE-218, provisional) — 2026-12-27

**Owner instruction (2026-12-27, Josh):** follow the supplied implementation prompt and handoff package (approval record, experience spec, roadmap, acceptance matrix, four full-page references, 24 state captures, Stage 1 to 4 records) for the two existing public support pages, `/faq` and `/contact`. Preflight first, then one bounded slice at a time. Review branch only: no merge, deployment, environment change or production write.
**Status:** Slice 1 (support navigation and the Help Center on `/faq`) and Slice 2 (`/contact`) implemented on branch `claude/nice-lovelace-ewoz8h`. Slice 3 (integration, evidence, draft PR #368) is done on the same branch, which now includes `main` `889b5c4` (PRs #366 and #367). Nothing is merged or released: the pull request is a draft for Codex review and founder acceptance.
**Scope:** presentation and client-side behaviour on two public routes. No migration, dependency, API route, payload, auth rule, metadata, analytics event, shared header or footer file, or policy change.
**Trace number:** TRACE-218, provisional until Codex confirms it. The work was built as TRACE-217 and renumbered on 2026-12-27 when PR #367 (Geist on every page) merged to `main` under that number; TRACE-216 is the vendor application (PR #366). No DEC number is taken. The handoff's local ids (SE-R, SE-W, SE-D, SE-V, SE-A) are the owner's approved decisions for this initiative; they are not repository decision numbers.
**Supersedes:** the composition of `/faq` (centred tinted hero, four category sections, dark closing band) and of `/contact` (centred tinted hero, form card with toasts, dark side panel). The ten answers and the contact submission contract do not change.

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
| P-1 | The trace number (then TRACE-217, provisional) and Slice 1 as scoped: approved. |
| P-2 | Slice 2: the request note on `/contact` becomes generic and no longer prints the request id. The id is still normalised and appended to the saved message by the server. Agreed. |
| P-4 | 2026-12-27, with the go-ahead for Slice 2: Geist on the header and footer of these pages "for consistency" (§4, D-1). |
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
| Type | Geist, from the root layout (§4, D-1). |

Before this slice `/faq` was a client component that rendered an answer only after its row was opened, so no answer text was in the HTML. That is now fixed as a consequence of the approved design.

### Account support: what the existing guards do

Read from source, and the signed-out case exercised in the browser spec:

| Visitor | `/support` | `/vendor/support` |
|---|---|---|
| Signed out | The homeowner layout sends them to `/login?redirect=%2Fsupport`; after sign-in `postLoginPathForRoles` returns them | `src/proxy.ts` redirects to `/login/vendor?redirect=%2Fvendor%2Fsupport` |
| Signed in with the role | Support opens | Support opens |
| Signed in without the role | Sent to their own portal, or shown "Homeowner access required" | The proxy sends them to `/dashboard` |

The page relies on those guards and adds nothing to them. Eligible and wrong-role behaviour was not exercised with accounts in this slice, and nothing was checked on the hosted site: both stay release gates.

## 2b. What changed in Slice 2

| Part | Implementation |
|---|---|
| Page | `src/app/contact/page.tsx` is now a server component around `ContactCenter`. The form, channels and guide are in the server HTML. Still no metadata of its own. |
| Layout | Hero with three shortcuts (first field, channels, Help Center). Desktop: form on the left; optional guide and "Reach our team" on the right. Phone: guide (closed), form, channels. |
| Submission | Unchanged: `POST /api/contact-submissions` with `first_name`, `last_name`, `email`, `phone`, `subject`, `message`, `request_id`, `intake`, built by `contactSubmissionBody` and the existing `useIntakeGuard`. The route, its caps, the honeypot field, the saved row and the owner email are untouched. |
| Fields | First name, last name, email, phone (optional), subject, message, with the route's caps as `maxlength` and a message counter. Client checks mirror the route (required, caps, the route's email pattern); the route stays the authority. Errors are tied to their fields and focus goes to the first invalid one. Nothing known to be invalid is sent. |
| Guide | Seven topics, advice only. A topic shows existing pages and, where one exists, the related Help Center answer (`/faq#<id>`). It is never required, never sent and never stored. |
| Subject | A topic fills an untouched subject and replaces one it generated. A subject the visitor typed, including one they emptied, is never replaced. "Clear topic" removes only a generated subject. |
| States | Sending: form and guide locked, "Saving your message…" announced, a second submit ignored. Saved: only on `201` with `submitted: true`; "Message received", then "Send another message". Not saved (`400`, `429`, other `4xx`, `500`): an alert takes focus, the draft stays, the visitor may retry. Outcome unknown (no answer, any other `5xx`, a `2xx` without `submitted: true`): the alert says a second send may be received twice. Nothing is retried automatically. |
| Request reference | `?request=<id>` is read in the browser and kept only if `normalizeRequestId` accepts it. The page then shows a generic note and sends the id as `request_id`; the id itself is not displayed, and the server render does not see it. The route appends it to the saved message as before. No record is looked up. |
| Unsent message | Once the visitor has typed something: the browser's own prompt on reload, close and external navigation; a "Leave without sending?" dialog on the links this page renders (support navigation, shortcuts, guide links, privacy, Plan Builder, vendor information), with "Stay and keep my message" focused first. Header links, footer links and Back are not intercepted. Nothing is stored, and nothing is restored after a reload. A subject the guide suggested does not count as typed. |
| Feedback | The previous success and failure toasts are replaced by the in-page confirmation and alert. The previous `console.error` on failure is removed, so nothing about a failed send is logged in the browser. |

## 2c. Slice 3: integration

| Part | Result |
|---|---|
| Base | `main` moved twice while this was open. `a7bb4c9` (PR #366, vendor application, TRACE-216) touches none of the files this work reads or changes. `889b5c4` (PR #367, Geist on every page, TRACE-217) moves the font variables to `<html>`; this work dropped its own font override and took the next trace number in response. Both are merged into the branch; the documentation conflicts (handoff, traceability) were resolved by keeping every entry. |
| Together | `tests/e2e/support-pages.spec.ts`: moving between the pages through the support navigation without a reload, and Back; every Help Center route to Contact; header, footer and mobile menu on these pages; light render when the device asks for dark; reflow at 400% zoom (320 px) and with text at 200%; WCAG 1.4.12 text spacing; keyboard-only order and submission on `/contact`; keyboard-only search on `/faq`. |
| Shared shell | `src/components/layout/Header.tsx` and `Footer.tsx` have no diff against `main`. |
| References | The built pages were compared with the four full-page references and the state captures at 1440 and 390, and with the 320 and 768 stress captures. Composition, order, copy, type scale and colour follow them. Every difference found is listed in §4; none is claimed as pixel-exact. |
| Pull request | Draft, for review only. Merging it would release it (DEC-2026-037); that is a separate owner decision. |

## 3. Acceptance mapping

| Handoff id | State | Where |
|---|---|---|
| SE-A01 content parity, search, filters, no-results, disclosure, server-present answers | Evidenced locally | `tests/unit/help-center.test.ts` (parity against `tests/fixtures/faq-approved-content.json`, extracted by script from the page on `main`); `tests/e2e/help-center.spec.ts` |
| SE-A02 public access, support navigation, role distinction, sign-in path and fallback | Evidenced locally for both pages, the seven topics and the signed-out path. Eligible and wrong-role accounts and hosted checks are open | `help-center.spec.ts`, `contact-center.spec.ts`, `tests/unit/contact-center.test.ts` |
| SE-A03 contact intake | Evidenced locally against a mocked endpoint: body, optional phone, subject rules, request reference valid and malformed, validation, `201` only, `400`/`429`/`500`/dropped/`502`, draft kept, pending guard, deliberate retry. The owner notification is not exercised here: it is the unchanged route's job and keeps its own tests | `contact-center.spec.ts`, `contact-center.test.ts` |
| SE-A04 role and privacy boundaries | No lookup, no record or id shown; nothing typed is stored, logged or sent anywhere but the one submission | `help-center.spec.ts` "searching sends nothing…"; `contact-center.spec.ts` "what is typed goes nowhere…" |
| SE-A05 operations confirmation of channels and timing | Open: owner and operations | |
| SE-A06 responsive, keyboard, focus, contrast, long input | `/faq` and `/contact` (idle, guided with errors, failed, saved, leave dialog) in Chromium at 320, 390, 768 and 1440: axe WCAG 2.2 AA scan, no horizontal overflow, 44 px targets, keyboard disclosure, focus moves to the results heading, 450-character query. Not checked: screen reader, Safari, Firefox, a physical phone, 200 to 400% zoom, dark theme (§4, D-6) | `help-center.spec.ts`, `contact-center.spec.ts`; [evidence](../docs/agent/evidence/trace218-help-center-contact-c-plus/) |
| SE-A07 legacy route, metadata, footer labels, shared shell, consent and analytics | `/faq` and `/contact` return 200 with the default title; `?request=` still works; the footer keeps both "FAQ" and "Help Center"; header and footer files untouched | `help-center.spec.ts`; neighbouring suites in the evidence register |

## 4. Deviations and decisions for review

| # | Item |
|---|---|
| D-1 | **Geist.** While this was built, Geist was loaded but not applied on public pages, so these two pages named the font themselves (and, on the owner's instruction of 2026-12-27, P-4, on their header and footer too). TRACE-217 (PR #367) then applied Geist on every page from the root layout. The page-level override is removed: both pages, their header and footer, the header's menus and the leave dialog now take Geist from the root like every other page. |
| D-2 | **Audience headings.** The prototype's "Homeowners questions" and "Vendors questions" read as "Questions for homeowners" and "Questions for vendors". |
| D-3 | **"Can’t sign in? Contact us"** is added inside the account strip, so the public fallback sits beside the two account links as the prompt requires. The prototype showed this fallback only inside its simulated hand-off dialog, which is not built: the links go to the real routes. |
| D-4 | **Topic pill removed.** In a topic view the heading already names the topic, so the prototype's extra pill repeating it is left out. |
| D-5 | **Side cards and the assistance card are hidden below 1024 px**, as in the mobile reference. Their destinations stay reachable there: Contact by the two shortcuts and the closing action, the vendor application through its answer and the footer, Plan Builder through the header. |
| D-6 | **Dark theme not rendered.** The launch is light-only (DEC-2026-026, `LIGHT_ONLY_LAUNCH`). The page uses semantic tokens that have dark values, but no dark render was produced or checked. |
| D-7 | **Shared shell differences from the mock.** The real header and footer differ from the reference's representative shell (logo lockup, footer type and spacing, no "Analytics preferences" link when analytics is off). They are unchanged. |
| D-8 | **Analytics.** No event or payload is added. The search form, popular searches, topic tiles and audience filter carry the existing `data-analytics-private` opt-out, and the search form the existing `data-private` replay block, so the site's generic click event does not record which of them was used. Links keep the existing `navigation_clicked` behaviour. Session replay already masks all text and inputs. |
| D-9 | **Next.js link prefetch.** When a result shows a link, Next prefetches that public route as it does anywhere. The requests carry nothing that was typed (asserted in the spec). The two account links are excluded from prefetch. |

| D-10 | **Guide toggle.** Built as a button with `aria-expanded` over a region, not the prototype's `<details>`, so it can be open on desktop and closed on a phone in the server HTML without a layout jump. |
| D-11 | **Error wording.** The prototype has one failure message. The page separates "We couldn’t save your message" from "We couldn’t confirm that your message was saved", as the state table requires, and adds the route's own sentence for a `400`. The `429` text is "Please wait a moment and try again". |
| D-12 | **Leave dialog wording** is the implementer's: "Leave without sending?", "Your message has not been sent. If you leave this page, what you typed will be lost.", "Stay and keep my message", "Leave this page". |
| D-13 | **Analytics test selectors.** `tests/analytics/posthog.pw.ts` filled the contact form by its old labels ("First Name", "Email"); the two selectors now use the approved labels. Its assertions are unchanged. |
| D-14 | **Email and phone links** open the visitor's own mail or phone app and are not covered by the leave dialog, since they do not leave the page. |

## 5. Verification

Exact commands and results are in the [evidence register](../docs/agent/evidence/trace218-help-center-contact-c-plus/EVIDENCE.md). The reference images are prototype evidence; the captures in that folder are the built page on a local synthetic stack. Neither is operational acceptance.

## 6. Open gates

- **Codex:** independent review of the draft pull request, and confirmation of the trace number.
- **Founder:** visual acceptance of the two built pages against the approved references, and of deviations D-1 to D-14.
- **Operations owner (to be named by the owner):** confirmation of the phone number, email, hours and one-business-day response before release (SE-A05).
- A write-capable check of the real route with an isolated database and email sink was not run: the page was tested against a mocked endpoint only, and the route is unchanged.
- Eligible and wrong-role account checks with synthetic accounts, and any separately approved hosted check.
- Screen reader, Safari, Firefox and a physical phone (only Chromium is installed in the build container). Zoom and enlarged text were checked by emulation only. Dark theme cannot render while the launch is light-only.
- A separate release decision (DEC-2026-037: merging to `main` deploys). No migration and no post-deploy step are needed.

## 6b. Follow-up: uncertain submission outcomes (TRACE-219, provisional) — 2026-12-28

Operational acceptance after release. Hermes reproduced two cases in the real route with stand-in dependencies in which a submission was stored, the route answered `500`, and the page told the sender "We couldn't save your message"; sending again stored a second row.

| Case | Before | Now |
| --- | --- | --- |
| The insert commits and its answer is lost on the way back to the route | `500` "Your message could not be submitted. Please try again."; the page said it was not saved | `500` "We could not confirm whether your message was saved."; the page shows its existing unconfirmed state: draft kept, "If you send it again, we may receive it twice", email and phone offered |
| The insert succeeds and the owner email cannot be scheduled (`after()` throws) | `500`, as above, although the row was saved | `201`: the row is known to be saved. The failure is logged (`owner_email.background_failed`); the ledger row stays pending and Owner Emails reads it back as missed after the 10-minute window |
| The provider refuses the owner email after the response | `201`; ledger `failed` | Unchanged; now covered against the real database |
| `400` validation, `429` intake guard and limits | | Unchanged, messages included |

**Page:** `contactOutcome` treats every `5xx` as unknown. Other `4xx` answers stay a definite refusal. No markup, copy or style changed: the unconfirmed state already existed for dropped connections and `502`.

**Decision for review (F-1):** the instruction was to read `500` as unknown and make the route's wording neutral. The scheduling case goes one step further and answers `201`, because at that point the route holds the saved row's id and an "unconfirmed" answer would invite the duplicate this work is about. The ledger and Owner Emails still show the email was not sent. If Codex or the owner prefers `500` there, it is a three-line change.

**Not done, raise separately (F-2):** the route is not idempotent. A sender who sees the unconfirmed state and sends again stores a second submission and, normally, a second owner email. The integration test records this as current behaviour. A fix needs a client-generated submission key and a unique constraint, which is a schema change and a contract change, so it is not part of this follow-up.

**Also unchanged:** the request body and statuses, the draft, the leave prompt, the owner-email ledger and its functions, the intake guard and limits, logging (codes only, no submitted content), analytics and replay exclusions, and every account boundary. No migration, dependency or environment change.

**Evidence:** `tests/unit/contact-submission-route.test.ts` (22: the real route with stand-in database, scheduler and delivery), `tests/unit/contact-center.test.ts`, `tests/e2e/contact-center.spec.ts` (`500` now shows the unconfirmed state; `413` covers the definite refusal), and `tests/integration/contact-route.db.test.ts` (6: the real route, real database, real ledger functions and the Owner Emails readback as admin, non-admin and anonymous, with a stand-in email provider), run by `scripts/contact-route-integration.mjs` in the CI lifecycle job. The stack could not be started in the implementation container (the registries' image hosts are outside its network allowlist), so the real-database run is CI's: 6 of 6 passed on commit `7506589` (CI run 52368442686, lifecycle job, 2026-12-28), after the backend job passed. No production submission, no real email.

## 7. Rollback

The work is contained in `src/app/faq/page.tsx`, `src/app/contact/page.tsx`, `src/components/help-center/`, `src/lib/helpCenter/` and their tests, one commit per slice. Before merge, nothing is live. After a merge, either revert the pull request (the previous `/faq` and `/contact` return; nothing else depends on the new files) or promote the previous production deployment and fix forward. There is no data or schema to undo, and messages submitted through the new page are ordinary `contact_submissions` rows.
