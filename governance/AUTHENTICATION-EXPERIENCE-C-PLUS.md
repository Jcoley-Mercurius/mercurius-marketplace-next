# Authentication Experience 2.0, Concept C+ (TRACE-220) — 2026-12-28

**Owner instruction (2026-12-28, Josh):** follow the supplied implementation prompt and handoff package (Stage 5 final design approval, implementation playbook, experience spec, asset matrix, boards 01 to 10) for the existing account-entry, recovery, invitation and access surfaces.
**Status:** slice P1 (shared shell, `/login`, `/login/vendor`, `/register`, entry photography) implemented and accepted by the owner on 2026-12-28. Slice P2 (`/forgot-password`, `/set-password`) implemented and accepted by the owner on 2026-12-28. Slice P3 (`/invitation/open`, `/invitation`) implemented and accepted by the owner on 2026-12-28. Slice P4 (homeowner dashboard status region, portal access states) implemented and accepted by the owner on 2026-12-28. P5 (combined validation, draft pull request) done on 2026-12-29: pull request #411 merged to `main` as `e55f5a0` on 2026-12-29 and is in production. Codex reviewed it after release and requested changes (§9).
**Scope:** presentation and in-page feedback on existing routes. No migration, dependency, route, auth provider call, session or token handling, role rule, redirect rule, validation or password rule, proxy, email, analytics event or secret changes.
**Trace number:** TRACE-220, used on the owner's instruction of 2026-12-28 ("use the trace number"); confirmed by Codex on 2026-12-29 (§9). No DEC number is taken.
**Supersedes:** the composition of the three entry pages (full-height duotone photograph, grey panel, shadowed card, logo twice, feedback in toasts). TRACE-213 left the sign-in pages out of the white public surfaces; this work covers them.

## 1. Preflight (2026-12-28)

| Check | Result |
|---|---|
| Handoff integrity | `sha256sum -c HANDOFF-CHECKSUMS.sha256`: 32 of 32 files match. The uploaded prompt and Stage 5 record are identical to the copies in the package. |
| Repository | Branch at `main` `aa3ef8c` (PR #368), clean. One other open pull request (#349, documentation), no overlap. |
| Toolchain | Container Node 22.24.0 and npm 10.9.9; the repository asks for Node 24.11 or later and npm 11. `npm ci` and every check ran on the container's versions. |
| Baseline | `npm run check` on the untouched tree with the synthetic build values: exit 0, 131 files, 2,518 unit tests. |
| Design authority | MDS §5 names an `AuthenticationShell` for the entry, reset and set-password pages. None existed; each page carried its own layout. |
| Skills named by the prompt | The repository's `impeccable` skill and the `mattpocock-skills` plugin are present. Wayfinder, to-spec, to-tickets and steward are not; this record and the evidence folder stand in for them, as in TRACE-218. No skill, plugin or dependency was installed. |
| Codex review | Cannot be run by the implementer. Requested at P5. |

### Surface reconciliation

| Handoff surface | Route today | Slice | Note |
|---|---|---|---|
| S01 homeowner sign-in, S01b refused | `/login` | P1 | Built. |
| S02 vendor sign-in and pending | `/login/vendor` | P1 | Built. |
| S03 registration, S03b invalid | `/register` | P1 | Built. |
| S04 registration result | `/register` (same page, after submit) | P1 | Built as a single-column task view. |
| S05 verification return | none | deferred | G1. |
| S06 to S09 recovery and set password | `/forgot-password`, `/set-password` | P2 | Built. |
| S10 to S12 invitation, S11d refusal | `/invitation/open`, `/invitation` | P3 | Built. |
| S13 homeowner status region, S15 access states | `(homeowner)` layout, `AccountBookingState`, portal layouts | P4 | Built. |
| S14 vendor status region | none | omitted | G6. |
| S16 email companion | hosted templates | not in scope | The prompt excludes template and delivery changes. |

### Gap register

| # | Gap | Disposition |
|---|---|---|
| G1 | No verification-return page exists, and the hosted confirmation template could not be inspected from the repository. | S05 deferred. Sign-up still returns to the site origin as before. |
| G2 | The pages showed the auth provider's own error text in toasts. | Resolved in P1 on the owner's decision of 2026-12-28: generic wording in the form (§3). The reset result no longer names the address (P2). |
| G3 | A reset link returns to `/set-password` with no audience; routing after the save follows roles; an expired link offers the homeowner reset unless it came from an invitation. | Preserved in P2 and characterised in `tests/e2e/auth-recovery.spec.ts`. The saved-password screen therefore says "Continuing to the next step" and names no destination; the expired-link screen offers the vendor reset and vendor sign-in only when the link carried an invitation, otherwise the homeowner ones. A vendor whose ordinary reset link has expired is offered the homeowner reset page, as before; the request it sends is the same for both audiences. |
| G4 | Invitation open and accept are covered by existing specs. | Re-run in P3: `invitation-open`, `invitations`, `existing-provider-access`, `invitation-binding`, `invitation-operations` and `account-linking` pass with wording-only assertion updates. |
| G5 | Role order is admin, then vendor, then homeowner; only `/request` is carried from sign-in to registration. | Unchanged. Characterised in `tests/e2e/auth-entry.spec.ts`. |
| G6 | The vendor portal has no status region to restyle. | S14 omitted; reported. |
| G7 | `src/proxy.ts` matches `/admin` and `/vendor` only, while MTS says homeowner routes are protected server-side as well. | Not touched here. Filed as finding 15 in `LAUNCH-READINESS-FINDINGS.md` for an MTS review. It is a difference between the source and the blueprint, not a demonstrated weakness: data access is decided by RLS and RPC checks, which this work did not examine. |
| G8 | The handoff asks for no new analytics. | None added. The existing `login_failed`, `login_succeeded` and `signup_submitted` events fire as before from `AuthProvider`. |

## 2. Slice P1 — what was built

- **`src/components/auth/AuthenticationShell.tsx`.** `AuthEntryShell` (white surface, one header lockup with "Back to home", form column first in the document, photograph panel beside it from 1024 px) and `AuthTaskShell` (one bounded column, no photograph), with the shared eyebrow, heading, lead, feedback, field error, status icon and password field. Tokens only; no page-local colour.
- **`src/components/auth/EntryPhoto.tsx` and `src/lib/auth/entryPhotos.ts`.** Two pools of five. One draw per page load, made on the client after hydration, kept for the life of the page. The draw reads nothing about the visitor and stores nothing. The image element exists only when the panel is shown, so a phone requests no photograph. A failed load leaves the frame white.
- **`/login`, `/login/vendor`, `/register`.** Board copy and layout. The submit handlers, `AuthProvider` calls, role lookup, `postLoginPathForRoles`, continuation handling, early-access prefill, the neutral result for an existing address (TRACE-103), field ids, autocomplete values and link targets are the code that was there.
- **`docs/imagery/auth-imagery-manifest.json`.** Source, file hash, crop and display rules for the ten photographs.

## 2b. Slice P2 — what was built

- **`/forgot-password`** (`ForgotPasswordForm.tsx`). Task shell, no photograph. Audience still comes only from `?for=vendor`. The result is one neutral screen for every address and does not repeat the address entered. The reset call (`resetPassword`, redirect to `/set-password`) is the existing code.
- **`/set-password`** (`page.tsx`). Four task-shell states: checking, form, link no longer valid, saved. The link-credential handling in the page's effect (code, token hash, access and refresh token; shared in-flight exchange; removal of the one-time values from the address bar; refusal to fall back to an account already signed in), the `updateUser` call, the 8-character and equal-entries checks, role routing, the invitation continuation and the 900 ms delay are the existing code. Only what is displayed changed: the provider's text is no longer stored or shown.
- **Shell.** `AuthPasswordInput` takes a `subject` so two password fields on one form have distinct show/hide labels; `AuthFieldError` can announce itself.

## 2c. Slice P3 — what was built

- **`/invitation/open`** (`page.tsx`; `layout.tsx` untouched, so the no-referrer and no-index metadata stand). Task shell. Loading the page still sends nothing; Continue still posts the link's attempt, kind and key to `/api/invitations/open` once and follows only a `/set-password?` redirect. A server refusal (410) and an incomplete link now read as one "unavailable" state. An outage keeps the button with the server's own Mercurius message in the form, as before.
- **`/invitation`** (`page.tsx`). Task shell with six states: checking, unavailable, sign in, accept, accepted, refused. The acceptance request (`vendor-invite`, `action: accept`, with `source` for an existing provider), the signed-in check, the single in-flight guard and the sign-in link's carried destination are the existing code.
- No API route, Edge Function, key handling or library was changed. `INVITATION_LINK_INVALID_MESSAGE` is still what the API returns; the page no longer prints it.

## 2d. Slice P4 — what was built

- **Homeowner dashboard status region** (`src/components/early-access/AccountBookingState.tsx`). The four existing regions (waiting home, invited, closed with history, booking-access check failed) share one card on the portal's own card surface with a status line. The waiting home also has the board's icon chip and coral-marked "Homeowner account" label. The portal chrome, the cards beside the region, every sentence, the conditions that choose a region and every action are the existing ones (TRACE-103). It is not a page and adds no navigation.
- **Portal access states** (`src/components/auth/PortalAccessState.tsx`, used by the homeowner, vendor and admin layouts). While a layout checks the role it shows "Checking your account access." on the task shell; when the check stops the person it shows the task shell with the layout's existing heading, sentence and actions, except the homeowner layout's failed-lookup state: it uses the board's heading and sentence, no longer prints the lookup's own error text, and adds a "Contact Mercurius" link beside "Try again".
- No role check, redirect, admission read, route guard (`src/proxy.ts`), database call or session code was changed. S14 (vendor status region) is omitted as in G6.

## 2e. Trace number

This work was recorded as TRACE-219 (provisional) through P4, on the owner's instruction to "use the trace number". While it was in progress, PR #369 (contact submission: uncertain outcomes) merged to `main` under the same provisional number. On merging `main` in for P5 this work was renumbered TRACE-220 so the traceability table has one row per number. The four slice commits (`28ed1cf`, `128cef4`, `05f8338`, `d34ebf5`) say TRACE-219 in their messages. Codex confirmed TRACE-220 on 2026-12-29 (§9).

## 3. Owner decisions (2026-12-28) and how they were read

The owner's words are in `OWNER-APPROVALS.md`. Four questions were put in the preflight report:

1. **The six photographs that were not already site assets.** Owner: generated with ChatGPT; they can be used. Recorded in the manifest as stated, not independently verified.
2. **Three governed sentences the boards leave out.** The implementer recommended keeping all three. The owner answered "Governed wording, the board drops, sure." **The implementer reads "sure" as accepting that recommendation.** Two of the three are on P1 pages and are kept: "Creating an account doesn’t book a service or guarantee an invitation." and "Your account isn’t active until the email is verified." The third is on `/set-password` (P2). If the owner meant the opposite, removing them is a two-line change.
3. **Wording.** Owner: "Fix all the wording." Read as adopting the boards' generic messages in place of provider text.
4. **Trace number.** TRACE-220, since confirmed by Codex (§9).

## 4. Deviations from the boards

| # | Deviation | Reason |
|---|---|---|
| D-1 | The header uses the production lockup (logo and "Mercurius") rather than the boards' "MERCURIUS / MARKETPLACE" artwork. | That artwork is not a site asset; the shared header uses this lockup. |
| D-2 | The two governed sentences in §3 item 2 appear although the boards omit them. | Owner decision as read above. |
| D-3 | The registration result keeps "then sign in to see your early-access status" and "or sign in if you already have an account". | TRACE-103 wording that keeps the answer the same for a new and an existing address; `early-access.spec.ts` asserts it. |
| D-4 | The vendor page keeps "Vendor accounts are created after approval. Apply and our team will help you get set up." | Existing governed sentence; the board's line says the same in other words. |
| D-5 | The password field on `/register` no longer carries the `minlength` attribute. | So the page's own check (unchanged: fewer than 8 characters is refused before anything is sent) can show the approved message beside the field instead of a browser tooltip. `required` and the email check are still native. |
| D-6 | The photograph panel starts at 1024 px, and 768 px shows the single column. | The boards show 1440 and 390 only; two columns at 768 px leave the form under 44 characters wide. |
| D-7 | A refused sign-up that is not an existing address shows "Choose a stronger password, then try again." for the provider's weak-password code, otherwise "We couldn’t create your account. Check your details and try again." | The boards show no state for this; the provider's text is no longer shown. |
| D-9 | `/set-password` keeps "This sets the password for [address]." after the board's lead. | Governed sentence (TRACE-105), kept on the owner's decision as read in §3; `invitations.spec.ts` and `security-headers.spec.ts` assert it. It names the account the link confirmed, to the person holding that link. |
| D-10 | The password field on `/set-password` no longer carries the `minlength` attribute. | Same reason as D-5; the page's own 8-character check is unchanged. |
| D-11 | A refused save shows one of three Mercurius sentences (stronger password, a password not used before, or try again or request a new link) chosen by the provider's error code. | The boards show no state for this; the provider's text is no longer shown. |
| D-12 | The "Password set" toast is gone. | The saved screen says it; the board shows no toast. |
| D-13 | The expired-link screen has "Back to sign in", going to vendor sign-in when the link carried an invitation and to homeowner sign-in otherwise. | The board shows the link; the page had none. It uses the same signal the page already used to choose the reset page. |
| D-14 | Headings that receive focus when a state changes show the site's focus outline. | The global MDS focus rule applies to anything focusable; not overridden here. |
| D-15 | The invitation pages keep their existing body sentences under the boards' headings: what Continue does and that the link works until the invitation expires; that acceptance records acceptance and does not approve, list, activate or make eligible; and the two receipts. The board's "Managing your business profile is separate from compliance review." is added to the existing-provider landing. | Governed wording (DEC-2026-029 follow-up, TRACE-105) that the boards shorten; kept on the owner's decision as read in §3. The boards' shorter lines say less about eligibility than the existing ones. |
| D-16 | The refusal state (S11d) shows the existing refusal sentence under the board's heading, and adds "Try again" beneath "Contact Mercurius". | The page let the person retry after a refusal (`invitations.spec.ts` "remains retryable"); the board's state has no retry. The sentence is the same whatever the server answered. |
| D-17 | "Contact Mercurius" goes to `/contact`; the unavailable state on the open page also keeps the email address and phone number the page already showed. | The board shows a button without a target; `/contact` is the existing support page. |
| D-18 | The sign-in state keeps "Sign in with the email address that received this invitation." | It tells the person which account to use; the board's line ("the invited account") says the same less plainly. |
| D-19 | While the link is being read the pages show "Checking your invitation." | The boards have no checking state for invitations; the pages had a one-line spinner. Modelled on S08a. |
| D-20 | The status regions keep their existing headings and sentences ("Welcome, {first name}", "Early access · Waiting for an invitation", "Invited to book", "New bookings are closed for your account" and their bodies) and take only the board's presentation. | TRACE-103 wording from `HOMEOWNER-EARLY-ACCESS-EXPERIENCE.md` §3, asserted by `early-access-account.spec.ts`; board 07 is marked "existing behavior only". |
| D-21 | Board 07's "View account" and "Continue to your account" buttons are not built. | The region is on the dashboard already, and the Account card beside it has "Profile settings" to `/account`. The invited region keeps its existing "Request a service" action. The handoff says to omit an unsupported action and report it. |
| D-22 | The region uses the portal's card surface (`bg-card`), not pure white. | It sits among the portal's cards; a different white beside them reads as a mistake. |
| D-23 | S15b in the homeowner layout keeps "Try again" as the main action and adds "Contact Mercurius"; the board's "Return to sign in" is not built. | The person is signed in, so the sign-in page would send them straight back. "Try again" is the existing action. |
| D-24 | The three "access required" screens keep their existing headings, sentences and actions under the "Account access" label; only the homeowner layout's failed-lookup screen takes the board's heading. | They are existing, distinct outcomes; the handoff says not to invent or merge error categories. |
| D-8 | The notice "This account does not have vendor access" stays a toast. | It accompanies a redirect to the person's own portal, so an in-form message would not be seen. |

## 5. Behaviour that changed on purpose

Only what a person reads, and where:

- A refused sign-in shows "Unable to sign in. Check your email and password and try again." in the form. Before, a toast showed the provider's text, which could tell a wrong password from an unverified address.
- A failure after sign-in (session or role lookup) shows a generic line in the form. On the vendor page the session is still ended first.
- A short registration password is named beside the field.
- The reset result reads "If your reset request is eligible, look for an email with instructions." and no longer shows the address typed. A refused reset request shows a generic line in the form.
- The expired-link screen no longer shows the provider's description of what went wrong.
- Validation on `/set-password` is named beside the field concerned, and focus moves to that field.
- Link and button names: "Send reset link", "Back to homeowner sign in", "Back to vendor sign in", "Request a new reset link".
- Invitation headings: "Set up your provider account.", "Confirm access to your business profile." (landing), "Sign in to continue.", "Accept your provider invitation.", "Confirm your business access.", "Invitation accepted.", "This invitation link is unavailable.", "We couldn’t confirm this invitation.". The sign-in link reads "Continue to sign in".
- An invitation link the server refuses and an incomplete one now show the same words.
- After a refused acceptance the person presses "Try again" to get the Accept button back; before, the button stayed on screen under the message.
- Every portal page now shows "Checking your account access." with the Mercurius header for a moment while the role is checked, where it showed a centred spinner and "Checking homeowner/vendor/admin access...".
- The homeowner layout's failed-lookup screen reads "We couldn’t verify your access." with a fixed sentence; it used to print the lookup's error text.
- The dashboard's status regions are neutral cards; they were blue, green and amber tinted panels.
- Buttons read "Sign in" and "Create homeowner account" (sentence case); field labels read "Email address", "First name", "Last name".

## 6. Evidence

See [`docs/agent/evidence/trace220-authentication-c-plus/EVIDENCE.md`](../docs/agent/evidence/trace220-authentication-c-plus/EVIDENCE.md).

## 7. Open

- Codex confirmation of the follow-up to its review (§9). (P1 to P4 accepted by the owner on 2026-12-28.)
- Release: on 2026-12-29 the owner instructed the implementer to fix any issues on pull request #411 and merge it (`OWNER-APPROVALS.md`). The handoff asked for Codex review before release; the owner's instruction was given without one, so the merge is the owner's release decision and Codex's review follows it.
- Observed in P4, not changed: the vendor and admin layouts show "access required" when the role check itself fails, the same as when it answers no; only the homeowner layout tells the two apart. `/account` and `/notifications` have their own in-page "We couldn’t verify your homeowner account" states, which are outside this slice.
- For P3, not checked: a real invitation email, a real minted sign-in, a real acceptance by the invited and by a different account against a hosted project, and a mail scanner fetching the link. The open endpoint and the acceptance function are mocked in the browser tests; their own unit and database tests were not changed and pass in `npm run check`.
- Not checked: screen reader, Safari, Firefox, a physical phone, browser zoom by hand, password-manager autofill, a real sign-in against a hosted project. All browser evidence is Chromium against the synthetic fixture server.
- G1, G6 and G7 as above.

## 8. Rollback

Revert the slice's commit; the three slice commits revert independently in reverse order. No data, schema, configuration or hosted setting is involved.

## 9. Independent Codex review (2026-12-29)

**Reviewed:** `e55f5a052779108a56d1c2c2c55f3caf42ee59c4` against `3495ccb901993b051b059a4fcb3937c62a866822`, after release. Two Codex runs (`gpt-6-sol`, read-only, code comparison only) divided the change between them. Neither ran tests or read anything hosted.

| Part | Verdict | Findings |
|---|---|---|
| Sign-in, registration, reset, set-password, invitations | Approve | P3: after a short password is corrected on `/register`, "Check the highlighted field." stayed although no field was highlighted. No changed auth call, argument, session exchange, one-time-link clean-up, role routing, allowed redirect or explicit Continue/Accept action |
| Portal layouts, booking status, photographs, accessibility, tests, record | **Request changes** | P2: "Try again" on a refused invitation removed its own button and keyboard focus was lost. P3: this record and the traceability row overstated the change and still said it was not merged. Access decisions and data calls are unchanged, content stays withheld during the checks, and no existing assertion was weakened |

**Overall: request changes, for the P2.**

**Trace ruling:** TRACE-220 is confirmed for this work. Pull request #410 (issue #379) also used it provisionally and takes TRACE-223.

**Answers in the follow-up change:**
- P2: focus moves to the Accept step's heading; asserted in `auth-invitation.spec.ts`.
- P3, registration: the message clears when the password is edited; asserted in `auth-entry.spec.ts`.
- P3, record: corrected here and in the traceability row. The homeowner "We couldn’t verify your access." screen **adds** a "Contact Mercurius" link that did not exist before. Of the four booking status regions, only the waiting home shows the icon chip.

**Follow-up review (2026-12-29, `2f29127`):** Codex confirmed both behaviour fixes and their tests, and asked for the earlier descriptions in §2d, §2e and §3 to match this section; they now do.

**Still to do:** Codex confirmation of that wording. The checks listed as not done in §7 are still not done.
