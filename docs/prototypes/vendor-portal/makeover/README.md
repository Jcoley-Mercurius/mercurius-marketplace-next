# Vendor portal makeover: design review (TRACE-168)

Status: **mockups for design review. Nothing here is built into the app.** No code path,
migration, hosted change or policy change. Baseline: the live Vendor Overview and Profile
(TRACE-166, TRACE-167).

- `review.html`: tab map, mockups at 1440 px and 390 px for Jobs & Requests, Messages and
  Notifications, three end-to-end paths, and the reusable-layout proposal.
- `mock.html?s=<screen>` with `mock.css`: the mockup source. Screens: `offers`, `accept`,
  `accepted`, `active`, `detail`, `messages`, `messages-list`, `notifications`,
  `from-notice`. Tokens are copied from `src/app/globals.css`; wording follows the current
  pages. All data is synthetic.

## Behaviour the mockups assume that does not exist today

1. Jobs & Requests opening on a specific job (from a notification or a message). Links
   currently keep only the page.
2. Sidebar counts (offers awaiting a response, unread notices, unread messages).
3. Job detail as a side panel / full screen instead of a dialog, with a job sequence.
4. Active jobs grouped by who acts next; notices grouped by day.

Each is a decision for the group it belongs to. Approval and implementation happen one
group at a time: Work (this pass), Money and offers, Account.

## Slice 1 (implemented)

Items 1, 3 (panel only) and the first half of 4 are built in the app; the mockups above
remain the design reference for the rest.

- **Direct job links.** `/vendor/jobs?job=<uuid>` opens that job's panel;
  `&from=notifications|messages` adds the way back (the notice list, or the same
  conversation). A notice gets the link only from its `related_request_id` column, never
  from its stored link text. The link is navigation only: the panel opens for a job the
  vendor's own `service_requests` read returned, and any other or malformed id shows
  "This job isn’t available" above the vendor's current work, without saying why.
- **Job detail panel.** The former dialog is a right-hand panel on desktop and the full
  screen on a phone. It holds the same sections (appointment, work history, issue, quote,
  operations) plus a "Next step" box with the existing actions: Accept / Decline for an
  open offer, Start job, Mark done. Opening a job from the list adds a history entry, so
  Back closes the panel; a reload keeps it open.
- **Active jobs by who acts next.** "Your next step" and "Waiting on someone else", each
  card labelled You / Homeowner / Mercurius acts next. The rules restate states the page
  already described (`src/lib/vendorJobNextStep.ts`); no workflow state was added.

Not in this slice: the job sequence and payout line in the panel, the Messages context
rail, sidebar counts and notification day grouping.

## Slice 2 (implemented, separate PR)

- **Sidebar counts.** Jobs & Requests: offers the vendor can still answer (the Overview
  "awaiting your response" number). Notifications: unread notices (the page header's
  count). Messages: conversations whose latest message is from someone else and unread
  (the list's new-message state). Zero or an unreadable count shows no badge. The badge is
  hidden from the link's name and given as its description, so link names are unchanged.
  Counts refresh on each vendor page change, when the tab is looked at again, and when a
  page changes one (answering an offer, reading notices, sending a message).
- **Notification day grouping.** Notices sit under "Today", "Yesterday" or the date, by
  Eastern calendar day, newest first. Read state, "Mark visible as read" and "Load older"
  are unchanged.
