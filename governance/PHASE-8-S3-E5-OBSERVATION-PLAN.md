# Phase 8 S3 E-5: production browser observation of the report-only CSP — DRAFT plan and authorization (TRACE-170)

**Status: draft for Codex review. Not authorized; nothing has run.** It covers evidence **E-5** of the [S3 record](PHASE-8-S3-SECURITY-HEADERS.md) §7. It authorizes nothing by itself, and it does not enforce CSP.
**Prepared by:** Claude, 2026-12-22 ET, on branch `claude/phase8-s3-e5-plan` from `main` `e50bd9f`. The owner's instruction: "Prepare the E-5 browser observation plan for separate review and dated founder authorization. Use only founder-controlled sessions and define the routes, expected behavior, sanitized evidence and stop conditions. … Do not repeat E-3, run E-5, enforce CSP, merge, deploy, or activate anything."
**Question it answers:** on these production pages, with real configuration and data, does Chrome report anything the policy would block?

## 1. Who runs it, and in which sessions

- **The founder runs every step by hand.** No agent, script or shared browser drives it, and nobody else receives a password, cookie or screen share.
- **Sessions:** signed out, plus up to three accounts that the founder personally controls: homeowner (H), vendor (V) and admin (A). No customer or real vendor account, no impersonation, no borrowed session, and no account created or changed for this run. A missing account means that pass is skipped and recorded as `not available`.
- **Browser:** current desktop Chrome, in a **Guest window**, which has no extensions and no saved sign-in. Use a new Guest window for each pass, and stay signed out of Vercel (its toolbar would add its own scripts).
- **At the end of a pass, close the Guest window. Do not use "Sign out":** the app's sign-out also ends that account's sessions on its other devices.

## 2. Routes and expected behavior

Site: `https://www.mercuriusmarketplace.com`. Load each route by typing its address, once, except the reload in #3 and the sign-in steps.

| # | Pass | Route | What to do | Expected besides `control=report` and `violations=none` |
|---|---|---|---|---|
| 1 | Signed out | `/` | Choose **Decline analytics**. Scroll to the bottom | Spotlight logos load, if any provider is featured |
| 2 | Signed out | `/providers/[id]` | A public profile with gallery photos, and a video if one exists. Scroll through it. Do not press play | Stored images all loaded; `frames=1` if it has a YouTube or Vimeo video; Socket: yes |
| 3 | Analytics on | `/` | New Guest window. Choose **Allow analytics**, then reload and scroll | PostHog runs with no report |
| 4 | Analytics on | `/providers/[id]` | The same profile as #2 | As #2 |
| 5 | H | `/login?redirect=/notifications` | Decline analytics, then sign in | Lands on `/notifications` |
| 6 | H | `/notifications` | Look only | Socket: yes |
| 7 | H | `/messages` | Look only | Socket: yes |
| 8 | H | `/checkout/[id]` | **Only if** this account already has a checkout link. Look only | Breakdown or its normal message. No Stripe page opens |
| 9 | V | `/login/vendor?redirect=/vendor/notifications` | Decline analytics, then sign in | Lands on `/vendor/notifications` |
| 10 | V | `/vendor/notifications` | Look only | Socket: yes |
| 11 | V | `/vendor/messages` | Look only | Socket: yes |
| 12 | V | `/vendor/profile` | Scroll. Do not save or upload | Logo and gallery images loaded |
| 13 | A | `/login?redirect=/admin/notifications` | Decline analytics, then sign in | Lands on `/admin/notifications` |
| 14 | A | `/admin/notifications` | Look only | Socket: yes |

**"Look only" means** no form, button, menu item, notification or message is used. Opening a notification marks it read.

**Never open during E-5:**

| Route | Why |
|---|---|
| `/dashboard`, `/vendor`, `/vendor/jobs`, `/admin/requests` | Loading them calls `expire_stale_matches`, which **writes**: it expires overdue job offers. The first two are also the default pages after sign-in, so steps 5 and 9 must use the exact addresses above |
| `/account` | Loading it calls `r0_my_interest`, which **writes**: it links early-access records with the same confirmed email to the account |
| `/admin/disputes`, `/admin/messages`, other admin pages | They show customers' information and are not needed for this question |
| `/forgot-password`, `/set-password`, `/invitation/open` | Using them sends email, or changes a password or an invitation (Q-E5-2) |

**Side effects that remain:** ordinary page requests and Vercel Web Analytics; one sign-in per account used; and, for #3 and #4 only, PostHog page events and a masked replay for an anonymous visitor.

## 3. Procedure for each row

1. Open DevTools (F12) → **Network** → filter **Socket**, then load the route. Wait 15 seconds, and scroll to the bottom and back.
2. Where the table expects a socket, check for a `websocket` row with status `101`. Write down only `Socket: yes` or `Socket: no`.
3. Check that the address bar shows the site and the expected route. In **Console**, paste the collector and press Enter. Chrome may first ask you to type `allow pasting`.
4. After about three seconds it prints a block that starts with `E-5`. **Copy that block only.** Add the row number, the UTC time and the Socket answer.

For the sign-in rows (5, 9, 13), run the collector after landing. That page is still the same document, so the block covers the sign-in page too. Then load the next row's address afresh.

**Collector** (reads the page's own violation reports; stores nothing, and sends nothing anywhere):

```js
(async () => {
  const SEEN = [];
  new ReportingObserver((list) => SEEN.push(...list), { types: ["csp-violation"], buffered: true }).observe();
  const CONTROL = "https://csp-control.invalid";
  new Image().src = CONTROL + "/";
  await new Promise((done) => setTimeout(done, 3000));
  const KNOWN = ["https://us.i.posthog.com", "https://us-assets.i.posthog.com", "https://www.youtube.com", "https://player.vimeo.com", CONTROL];
  const where = (raw) => {
    if (/^(inline|eval|wasm-eval|data|blob|trusted-types-policy|trusted-types-sink)$/.test(raw || "")) return raw;
    try {
      const u = new URL(raw);
      if (u.origin === location.origin) return "self";
      if (/\.supabase\.(co|in)$/.test(u.hostname)) return u.protocol + "//<supabase>";
      if (KNOWN.includes(u.origin)) return u.origin;
      return u.protocol === "chrome-extension:" ? "extension" : "OTHER-HOST";
    } catch { return "unparsed"; }
  };
  const WORDS = new Set(["login", "vendor", "admin", "vendors", "providers", "checkout", "notifications", "messages", "account", "profile", "privacy", "forgot-password"]);
  const route = "/" + location.pathname.split("/").filter(Boolean).map((p) => (WORDS.has(p) ? p : "[id]")).join("/");
  const counts = {};
  let control = "MISSING";
  for (const { body } of SEEN) {
    const at = where(body.blockedURL);
    if (at === CONTROL) { control = body.disposition; continue; }
    const key = [body.disposition, body.effectiveDirective, at].join(" ");
    counts[key] = (counts[key] || 0) + 1;
  }
  const images = [...document.images].filter((i) => i.currentSrc && i.complete);
  const stored = images.filter((i) => where(i.currentSrc).endsWith("<supabase>"));
  console.log(["E-5", "route=" + route, "control=" + control,
    "stored_images=" + stored.filter((i) => i.naturalWidth > 0).length + "/" + stored.length + " loaded",
    "frames=" + document.querySelectorAll("iframe").length, "videos=" + document.querySelectorAll("video").length,
    ...(Object.keys(counts).length ? Object.entries(counts).map(([k, n]) => "violation " + k + " reports=" + n) : ["violations=none"])].join("\n"));
})();
```

- **It sees violations from before it was pasted**, because Chrome buffers them (up to 100 reports per page).
- **`control=`** proves the collector can see reports. It asks for an image at `csp-control.invalid`, a reserved name that cannot exist, so no server receives it. `report` means the policy is present and report-only. `enforce` or `MISSING` is a stop condition.
- **Checked locally only** (Chromium 151, synthetic pages on `127.0.0.1`, 2026-12-22): it reported image, media, frame, fetch and WebSocket violations raised before it ran. It printed `control=report`, `enforce` and `MISSING` in the right cases, and no planted host, token, ID or name leaked.

## 4. Sanitized evidence

**May be recorded:** the collector's block, row number, UTC time, `Socket: yes/no`, Chrome's major version, the `main` commit, and `not available` for a skipped row.

The block holds only: a route pattern with every variable part shown as `[id]`; counts; the directive; and a location that is `self`, `inline`, `eval`, `data`, `blob`, `<supabase>`, one of four public hosts already named in the policy, or `OTHER-HOST`. An unlisted host is never named.

**Never recorded, pasted or sent to anyone:** screenshots or recordings; HAR files; the rest of the Console or Network panel; full addresses; the project reference; names, emails, phone numbers, message text or amounts; account or record IDs; cookies, tokens or passwords.

If a block contains anything outside the list above, do not send it. Stop, and say only that the block was not clean.

## 5. Results and stop conditions

**A row passes** if it shows `control=report`, `violations=none`, every stored image loaded, and `Socket: yes` where expected. An image or socket failure without a violation is recorded as an observation: it is not a CSP finding.

**A violation is a finding, not an emergency.** Nothing is blocked today. Record the block and continue. Do not investigate, reload or fix anything in the session.

**Stop the whole run, without retrying, if:**
1. a page lands somewhere other than its expected route, above all on a "never open" route. Record the route pattern;
2. `control=enforce` or `control=MISSING`;
3. another person's account appears to be signed in;
4. anything was submitted, changed, sent or paid, or a Stripe page opened;
5. sign-in fails, or asks for a reset or an extra step;
6. a block is not clean (§4);
7. `main` or the production deployment changes during the run, or the authorized date ends.

After a stop, close the Guest window and report which condition was met.

**What E-5 will not show:** Safari or Firefox behavior; pages not listed; violations inside workers; password reset and invitation returns in production; or anything saved after the run. It does not by itself make CSP ready to enforce: E-7, E-8, E-9 and Q-S3-7 are separate.

## 6. Checks before the first page (R0)

1. Codex has reviewed this plan, and the owner has given the §7 text with a date.
2. The latest `main` CI passed, and the founder has confirmed in Vercel that production runs that commit.
3. `next.config.ts` and `src/lib/security/` are unchanged since `dbed387`, the policy E-1 observed (true at `e50bd9f`). If not, the expected policy is re-derived first.
4. No listed route writes marketplace data on load. At `e50bd9f`, every database function reached from the listed pages was traced in source, including the functions they call; the ones that write run only from a button. The agent repeats the check at the reviewed commit.
5. The founder has confirmed which of H, V and A exist and are theirs, and has chosen the public profile for #2. Neither accounts nor profile are named in the record.

## 7. Text for the owner to give (fill in the date and commit)

> I authorize E-5 for TRACE-170 Phase 8 S3, on ____-__-__ ET, once. I will run it myself in Chrome Guest windows, signed out and with only accounts I control, following the E-5 plan at reviewed commit `<reviewed-commit>`. Only the routes in the 14 listed rows may be opened, loaded only as §2 says. I will share only the collector's output and the notes §4 allows, and stop on any §5 stop condition without retrying.
>
> This covers browser observation only. It does not authorize E-3 again, any other route or account, any form, message, upload, payment or password change, any agent access to my sessions, or any CSP enforcement, code change, migration, merge, deployment or activation. CSP stays report-only.

The result goes in a new dated subsection of the S3 record, the §7 E-5 row and the TRACE-170 row, for Codex review. Those files are left unchanged here because #339 is editing them.

## 8. Questions for Codex

| # | Question | Recommendation |
|---|---|---|
| Q-E5-1 | Is it enough to leave out the five routes that write on load? | Yes. They load data from the same Supabase, PostHog and site origins as the listed pages. Record them as not observed |
| Q-E5-2 | The hosted half of E-6 (password reset and invitation returns) sends email and changes a credential. Include it? | No. Give it its own plan and authorization, using a founder-controlled account |
| Q-E5-3 | Is desktop Chrome enough for this run? | Yes for E-5. The collector relies on Chrome's report buffer. Check Safari and Firefox separately, with Q-S3-8 |
| Q-E5-4 | `OTHER-HOST` hides the host's name. If one appears, how is it identified? | From source first. If that fails, a separately reviewed step in which the founder reads out the host name only |
