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
