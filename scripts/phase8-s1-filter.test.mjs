// TRACE-170 (Phase 8 slice S1): fail-closed behaviour of scripts/phase8-s1-filter.mjs, offline.
// All inputs are synthetic. Key-like and address-like strings are assembled at run time so the
// repository secret scan does not see literals. No test runs npx, Supabase or Vercel: commands are
// checked by their argv and answered by a fake spawn.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import {
  COMMANDS, NAME_CATEGORIES, PINNED, REVIEWED_SECRET_NAMES, Refusal, VERCEL_TARGET, checkVercelLink, execute, main,
  nameCategories,
  parseRfc3339, parseUnix, parseVercelEnvList, parsers,
} from "./phase8-s1-filter.mjs";

const FILTER = fileURLToPath(new URL("./phase8-s1-filter.mjs", import.meta.url));
const NOW = Date.UTC(2026, 11, 12, 12, 0, 0); // read_at 2026-12-12T12:00:00.000Z
const REF = "abcdefghijklmnopqrst";
const NAMES_ONLY = "names_only=true (a name's presence does not show its value or whether the feature it gates is armed)";
const json = (v) => JSON.stringify(v);
const without = (obj, key) => Object.fromEntries(Object.entries(obj).filter(([k]) => k !== key));
const ZERO_ID = ["00000000", "0000", "4000", "8000", "000000000000"].join("-");
const ADDRESS = ["someone", "example.test"].join("@");

function outcome(fn) {
  try {
    return { code: 0, lines: fn() };
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    return { code: e.code, reason: e.message, lines: e.lines };
  }
}
const parse = (mode, stdout, extra = {}) => outcome(() => parsers[mode]({ stdout, stderr: extra.stderr ?? "" }, { now: NOW, ...extra }));
const expectRefused = (r, reason) => {
  expect(r.code).toBe(2);
  expect(r.lines).toEqual([]);
  if (reason) expect(r.reason).toMatch(reason);
};

// ---- Vercel CLI 69.1.0 `env ls` fixtures, laid out as its bundled formatTable + cli-table3 do:
// data cells padded to multiples of 8 when wider than 8, every column then padded to its widest cell
// plus four spaces (padding-left 0, padding-right 4), no borders, lines joined with "\n".
function vercelTable(records, { branch = false } = {}) {
  const header = ["name", "value", "type", branch ? "environments (git branch)" : "environments", "created"];
  const rows = records.map((r) => [r.name, r.value ?? "Hidden", r.type ?? "Secret", r.envs ?? "Production", r.created ?? "12d ago"]);
  const padding = header.map((_, i) => Math.max(1, ...rows.map((row) => Math.ceil(row[i].length / 8))));
  const all = [[` ${header[0]}`, ...header.slice(1)], ...rows.map((row) => row.map((cell, j) => {
    const col = j === 0 ? ` ${cell}` : cell;
    return padding[j] > 1 ? col.padEnd(padding[j] * 8) : col;
  }))];
  const widths = header.map((_, j) => Math.max(...all.map((row) => row[j].length)) + 4);
  return `\n${all.map((row) => row.map((cell, j) => cell.padEnd(widths[j])).join("")).join("\n")}\n`;
}
const TARGET = "mercurius-projects/mercurius-marketplace-next"; // the owner-authorized team/project
const found = `> Environment Variables found for ${TARGET} [312ms]\n`;
const none = `> No Environment Variables found for ${TARGET} [208ms]\n`;
const banner = `Vercel CLI ${PINNED.vercel} (native)\n`;
const records = [
  { name: "NEXT_PUBLIC_SITE_URL", value: "https://synthetic.…", type: "Config", envs: "Production, Preview" },
  { name: "SUPABASE_SERVICE_ROLE_KEY", envs: "Production", created: "3d ago" },
  { name: "RESEND_API_KEY", envs: "Production, Preview, Development", created: "" },
];
const vercel = (stdout, stderr = found, environment = "production") => outcome(() => parseVercelEnvList(stdout, stderr, environment));

// ---- A fake spawn: answers the version check, then the listing ----
function fakeSpawn(listing, version) {
  const calls = [];
  const spawn = (cmd, args, options) => {
    calls.push({ cmd, args, env: options.env });
    if (args.includes("--version")) return version ?? { status: 0, stdout: `${args[1].split("@")[1]}\n`, stderr: "" };
    return listing;
  };
  return { spawn, calls };
}
const run = (mode, opts, listing, version, deps = {}) => {
  const fake = fakeSpawn(listing, version);
  return { ...outcome(() => execute(mode, opts, { spawn: fake.spawn, now: () => NOW, ...deps })), calls: fake.calls };
};

// ---- Synthetic Vercel links in scratch directories (ids assembled at run time) ----
const TEAM_ID = ["team", "S1synthTeam0000000000001"].join("_");
const PROJECT_ID = ["prj", "S1synthProject00000000000001"].join("_");
const OTHER_TEAM_ID = ["team", "S1synthOther000000000002"].join("_");
const OTHER_PROJECT_ID = ["prj", "S1synthOther0000000000000002"].join("_");
const IDS = { teamId: TEAM_ID, projectId: PROJECT_ID };
const GOOD_LINK = { projectId: PROJECT_ID, orgId: TEAM_ID, projectName: VERCEL_TARGET.project };
const SCRATCH = mkdtempSync(join(tmpdir(), "s1-vercel-link-"));
afterAll(() => rmSync(SCRATCH, { recursive: true, force: true }));
let dirs = 0;
function linkedDir(link = GOOD_LINK, { readme = false, extra = {}, raw } = {}) {
  const dir = join(SCRATCH, `d${++dirs}`);
  mkdirSync(join(dir, ".vercel"), { recursive: true });
  writeFileSync(join(dir, ".vercel", "project.json"), raw ?? json(link));
  if (readme) writeFileSync(join(dir, ".vercel", "README.txt"), "synthetic\n");
  for (const [name, text] of Object.entries(extra)) writeFileSync(join(dir, name), text);
  return dir;
}
const envListing = (opts = {}, listing = { status: 0, stdout: vercelTable(records), stderr: found }, deps = {}) =>
  run("env-names", { environment: "production", ...IDS, ...opts }, listing, undefined, { cwd: linkedDir(), env: {}, ...deps });

describe("pinned commands", () => {
  it("builds each listing from a pinned CLI version, never a free-form command", () => {
    expect(COMMANDS.functions({ projectRef: REF })).toEqual({ cmd: "npx", args: ["-y", "supabase@2.116.0", "functions", "list", "--project-ref", REF, "-o", "json", "--agent", "no"] });
    expect(COMMANDS["secret-names"]({ projectRef: REF }).args.slice(1, 4)).toEqual(["supabase@2.116.0", "secrets", "list"]);
    expect(COMMANDS.backups({ projectRef: REF }).args.slice(1, 4)).toEqual(["supabase@2.116.0", "backups", "list"]);
    expect(COMMANDS["env-names"]({ environment: "preview" })).toEqual({ cmd: "npx", args: ["-y", "vercel@69.1.0", "env", "ls", "--environment", "preview"] });
    expect(JSON.stringify(COMMANDS)).not.toMatch(/json|pull|decrypt/i);
  });

  it("checks the CLI version first, then runs the listing with colour, update notices, guidance and telemetry off", () => {
    const r = run("functions", { projectRef: REF }, { status: 0, stdout: "[]", stderr: "" });
    expect(r.code).toBe(0);
    expect(r.calls.map((c) => c.args.join(" "))).toEqual([
      "-y supabase@2.116.0 --version",
      `-y supabase@2.116.0 functions list --project-ref ${REF} -o json --agent no`,
    ]);
    expect(r.calls[1].env).toMatchObject({ NO_COLOR: "1", NO_UPDATE_NOTIFIER: "1", VERCEL_GUIDANCE_DISABLED: "1", VERCEL_TELEMETRY_DISABLED: "1" });
  });

  it("refuses when the CLI reports another version, and does not run the listing", () => {
    const r = run("env-names", { environment: "production", ...IDS }, { status: 0, stdout: "", stderr: "" }, { status: 0, stdout: "70.0.0\n", stderr: "" }, { cwd: linkedDir(), env: {} });
    expectRefused(r, /did not report 69\.1\.0/);
    expect(r.calls).toHaveLength(1);
  });

  it("reports a failed version check as metadata only", () => {
    const r = run("backups", { projectRef: REF }, {}, { status: 1, stdout: "", stderr: `npm error 404 for ${ADDRESS}\n` });
    expect(r.code).toBe(4);
    expect(r.lines).toEqual(["version check: exit=1 stdout_bytes=0 stderr_lines=1 error_class=not_found"]);
  });
});

describe("upstream command failures are preserved, with approved metadata only", () => {
  it("exits 4 and prints no stdout or stderr text when the listing fails, even with valid-looking output", () => {
    const r = run("functions", { projectRef: REF }, { status: 1, stdout: "[]", stderr: `Unauthorized: logged in as ${ADDRESS}\nretry\n` });
    expect(r.code).toBe(4);
    expect(r.lines).toEqual(["listing: exit=1 stdout_bytes=2 stderr_lines=2 error_class=auth"]);
    expect(r.lines.join("\n")).not.toContain(ADDRESS);
    expect(r.lines.join("\n")).not.toContain("functions=0");
  });

  it.each([
    ["not linked", "Error: Your codebase isn't linked to a project on Vercel.", "not_linked"],
    ["rate limit", "429 Too Many Requests", "rate_limited"],
    ["network", "dial tcp: lookup api.supabase.com: ENOTFOUND", "network"],
    ["anything else", "panic: something odd", "unclassified"],
  ])("classifies %s without echoing it", (_, stderr, cls) => {
    const r = run("secret-names", { projectRef: REF }, { status: 2, stdout: "", stderr });
    expect(r.lines).toEqual([`listing: exit=2 stdout_bytes=0 stderr_lines=1 error_class=${cls}`]);
  });

  it("reports a command that cannot start or is killed", () => {
    const err = Object.assign(new Error("spawn npx ENOENT"), { code: "ENOENT" });
    expect(run("backups", { projectRef: REF }, {}, { error: err, status: null, stdout: "", stderr: "" }).lines)
      .toEqual(["version check: could_not_run=ENOENT stdout_bytes=0 stderr_lines=0 error_class=spawn"]);
    expect(run("backups", { projectRef: REF }, { status: null, signal: "SIGTERM", stdout: "", stderr: "" }).lines)
      .toEqual(["listing: signal=SIGTERM stdout_bytes=0 stderr_lines=0 error_class=unclassified"]);
  });

  it("refuses a successful listing that prints nothing", () => {
    expectRefused(run("functions", { projectRef: REF }, { status: 0, stdout: "", stderr: "" }));
  });
});

describe("functions", () => {
  const fn = (over = {}) => ({ id: ZERO_ID, slug: "probe-fn", name: "probe-fn", status: "ACTIVE", version: 3, created_at: 1725400000000, updated_at: 1725400000123, verify_jwt: true, ...over });

  it("prints only slug, status, version, verify_jwt and the update time (integer Unix milliseconds)", () => {
    const r = parse("functions", json([fn(), fn({ slug: "stripe-webhook", verify_jwt: false, version: 11 })]));
    expect(r).toEqual({ code: 0, lines: [
      "probe-fn ACTIVE v3 verify_jwt=true updated=2024-09-03T21:46:40.123Z",
      "stripe-webhook ACTIVE v11 verify_jwt=false updated=2024-09-03T21:46:40.123Z",
    ] });
    expect(r.lines.join("\n")).not.toContain("00000000");
  });

  it("accepts a valid empty listing", () => {
    expect(parse("functions", "[]")).toEqual({ code: 0, lines: ["functions=0 (empty listing)"] });
  });

  it.each([
    ["missing verify_jwt", without(fn(), "verify_jwt")],
    ["string verify_jwt", fn({ verify_jwt: "false" })],
    ["null verify_jwt", fn({ verify_jwt: null })],
    ["status outside the API enum", fn({ status: "DEPLOYING" })],
    ["string version", fn({ version: "3" })],
    ["missing updated_at", without(fn(), "updated_at")],
    ["updated_at as text", fn({ updated_at: "2024-09-03T21:46:40Z" })],
    ["updated_at in seconds (wrong unit)", fn({ updated_at: 1725400000 })],
    ["updated_at in the future", fn({ updated_at: NOW + 3_600_000 })],
    ["fractional updated_at", fn({ updated_at: 1725400000000.5 })],
    ["bad slug", fn({ slug: "Probe Fn" })],
  ])("refuses %s", (_, entry) => expectRefused(parse("functions", json([fn({ slug: "ok" }), entry]))));

  it.each([
    ["an error object", json({ message: "Unauthorized" })],
    ["an envelope", json({ functions: [fn()] })],
    ["text", "Cannot find project ref. Have you run supabase link?"],
    ["a status line before the JSON", `Using profile\n${json([fn()])}`],
    ["text after the JSON", `${json([fn()])}\nA new version of Supabase CLI is available`],
  ])("refuses %s", (_, input) => expectRefused(parse("functions", input)));
});

describe("secret-names", () => {
  const digest = "a".repeat(64);
  // Supabase CLI 2.116.0 (`apps/cli/src/legacy/commands/secrets/list/list.handler.ts`): `-o json`
  // prints the SecretResponse array sorted by name, indented, fields in alphabetical order,
  // `updated_at` optional. The API types `name` as any string (OpenAPI `SecretResponse`).
  const cliJson = (secrets) => `${JSON.stringify([...secrets].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)), null, 2)}\n`;
  const entry = (name, updated) => (updated ? { name, updated_at: "2026-11-27T16:01:46.589Z", value: digest } : { name, value: digest });
  const STATUS = (status, printed, withheld, entries) =>
    `listing: status=${status} printed=${printed} withheld=${withheld} entries=${entries} reviewed_names=18${entries ? "" : " (empty listing)"}`;
  const WITHHELD = (counts) =>
    `withheld: categories=${counts} (counted only; no withheld name, value, digest or position is printed)`;
  const expectNoneOf = (r, strings) => { for (const s of strings) expect(r.lines.join("\n")).not.toContain(s); };

  // The exact names reviewed in the S1 record, §3 R5 ("Read by function code"). Pinned here so a
  // change to the filter's list fails this test and needs its own review.
  const FIRST_REVIEWED_14 = [
    "BETA_ACCESS_CODE", "BETA_TOKEN_SECRET", "JOB_LIFECYCLE_ENABLED", "JOB_WORKER_SECRET", "LOVABLE_API_KEY",
    "MERCURIUS_MONEY_MODE", "RESEND_API_KEY", "SITE_URL", "STRIPE_SECRET_KEY", "SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_URL", "TEAM_NOTIFICATION_EMAIL", "TEAM_NOTIFICATION_FROM",
  ];
  // Added under TRACE-170 after the source check (S1 record §3 R5): read through helpers, which a
  // literal Deno.env.get("…") search misses.
  const WEBHOOK_REQUIRED = ["STRIPE_WEBHOOK_SECRET"]; // stripe-webhook, requireEdgeEnvironment
  const INVITATION_CONDITIONAL = [ // vendor-invite/delivery.ts; the last two only in mode `hosted`
    "MERCURIUS_INVITATION_MODE", "MERCURIUS_INVITATION_PROJECT_REF", "MERCURIUS_INVITATION_SITE_ORIGIN",
  ];
  const ADDED_4 = [...WEBHOOK_REQUIRED, ...INVITATION_CONDITIONAL];
  const codeUnitSort = (a) => [...a].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
  const REVIEWED_18 = codeUnitSort([...FIRST_REVIEWED_14, ...ADDED_4]);
  it("prints only the exact reviewed R5 names, which are the 18 recorded in §3 R5", () => {
    expect(REVIEWED_18).toHaveLength(18);
    expect([...REVIEWED_SECRET_NAMES]).toEqual(REVIEWED_18);
    expect(new Set(REVIEWED_SECRET_NAMES).size).toBe(18);
    expect([...REVIEWED_SECRET_NAMES]).toEqual(codeUnitSort(REVIEWED_SECRET_NAMES)); // the printed order
    expect(Object.isFrozen(REVIEWED_SECRET_NAMES)).toBe(true);
    for (const n of REVIEWED_18) {
      expect(n).toMatch(/^[A-Z][A-Z0-9_]*$/);
      expect(parse("scan", n).code).toBe(0); // no reviewed name trips the identity or key scan
    }
  });

  it("a listing of reviewed names only is status=complete, names only, never the digest", () => {
    const r = parse("secret-names", json([{ name: "SITE_URL", value: digest }, { name: "BETA_TOKEN_SECRET", value: digest, updated_at: "2026-01-01T00:00:00Z" }]));
    expect(r).toEqual({ code: 0, lines: [STATUS("complete", 2, 0, 2), "BETA_TOKEN_SECRET", "SITE_URL", NAMES_ONLY] });
    expectNoneOf(r, [digest, "withheld:"]);
  });
  it("all 18 reviewed names, in the CLI's contract shape, are printed and complete", () => {
    const r = parse("secret-names", cliJson(REVIEWED_18.map((n, i) => entry(n, i % 2 === 0))));
    expect(r).toEqual({ code: 0, lines: [STATUS("complete", 18, 0, 18), ...REVIEWED_18, NAMES_ONLY] });
  });
  it("prints the four added names (webhook secret and invitation settings) exactly, status=complete", () => {
    const r = parse("secret-names", cliJson([entry("SUPABASE_URL"), ...ADDED_4.map((n) => entry(n, true))]));
    expect(r).toEqual({ code: 0, lines: [STATUS("complete", 5, 0, 5), ...codeUnitSort(["SUPABASE_URL", ...ADDED_4]), NAMES_ONLY] });
  });
  it("an absent reviewed name is not withheld: the 14 alone, without the four added names, are complete", () => {
    const r = parse("secret-names", cliJson(FIRST_REVIEWED_14.map((n) => entry(n))));
    expect(r).toEqual({ code: 0, lines: [STATUS("complete", 14, 0, 14), ...FIRST_REVIEWED_14, NAMES_ONLY] });
    expectNoneOf(r, ADDED_4);
  });
  it("a valid empty listing is status=complete with zero entries", () => {
    expect(parse("secret-names", "[]")).toEqual({ code: 0, lines: [STATUS("complete", 0, 0, 0), NAMES_ONLY] });
  });

  it.each([
    ["missing name", [{ value: digest }], /^missing secret 1 name/],
    ["missing value field", [{ name: "SITE_URL" }], /^missing secret 1 value field/],
    ["non-object entry", ["SITE_URL"], /^missing secret 1 value field/],
    ["object, not array", { name: "SITE_URL", value: digest }, /expected a JSON array/],
    ["numeric name", [{ name: 7, value: digest }], /^malformed secret 1 name \(not a string\)$/],
    ["null name", [{ name: null, value: digest }], /^malformed secret 1 name \(not a string\)$/],
    ["non-string name after a valid one", [{ name: "SITE_URL", value: digest }, { name: ["X"], value: digest }], /^malformed secret 2 name \(not a string\)$/],
    ["non-string value", [{ name: "SITE_URL", value: 1 }], /^malformed secret 1 value field$/],
  ])("refuses %s (malformed response), without a metadata line", (_, v, reason) => expectRefused(parse("secret-names", json(v)), reason));

  // Regression: an upper-case credential-shaped string saved as a name matches ^[A-Z][A-Z0-9_]*$ and
  // none of the scan's key patterns. A pattern-based filter (b8fb5d1, 431ae72, the first Q10 draft)
  // prints it; the reviewed-name filter withholds it. Assembled at run time; synthetic.
  const UPPER_ACCESS_KEY = ["AKIA", "Q7SYNTHETIC0TEST"].join("");
  const UPPER_BASE32 = ["JBSWY3DPEHPK3PXP", "SYNTHETIC2TEST7Q"].join("");
  it("withholds an upper-case credential-shaped name: not printed, counted as unreviewed, status=partial", () => {
    for (const n of [UPPER_ACCESS_KEY, UPPER_BASE32]) {
      expect(n).toMatch(/^[A-Z][A-Z0-9_]*$/);
      expect(parse("scan", n).code).toBe(0); // the scan's patterns do not catch it
    }
    const r = parse("secret-names", cliJson([entry("SITE_URL"), entry(UPPER_ACCESS_KEY, true), entry(UPPER_BASE32)]));
    expect(r).toEqual({ code: 0, lines: [STATUS("partial", 1, 2, 3), WITHHELD("unreviewed:2"), "SITE_URL", NAMES_ONLY] });
    expectNoneOf(r, [UPPER_ACCESS_KEY, UPPER_BASE32, "AKIA", digest]);
  });

  it("withholds conforming names outside the reviewed list, including names no function reads", () => {
    // A platform-provided name; two names _shared/env.ts's type allows but no caller reads; and
    // near-variants of the added names (S1 record §3 R5).
    const others = ["SUPABASE_DB_URL", "NEXT_PUBLIC_SITE_URL", "VERCEL_URL", "STRIPE_WEBHOOK_SECRET_OLD", "MERCURIUS_INVITATION"];
    const r = parse("secret-names", cliJson([entry("SUPABASE_URL"), ...others.map((n) => entry(n))]));
    expect(r).toEqual({ code: 0, lines: [STATUS("partial", 1, 5, 6), WITHHELD("unreviewed:5"), "SUPABASE_URL", NAMES_ONLY] });
    expectNoneOf(r, others);
  });

  it.each([
    ["lower-case", "site_url", "lowercase"],
    ["trailing space", "SITE_URL ", "whitespace"],
    ["trailing newline", "SITE_URL\n", "control"],
    ["zero-width space", "SITE\u200bURL", "non_ascii"],
    ["Cyrillic DZE in place of S", "SITE_URL".replace("S", "\u0405"), "non_ascii"],
    ["prefix", "XSITE_URL", "unreviewed"],
    ["suffix", "SITE_URL_2", "unreviewed"],
  ])("matching is exact: a %s variant of a reviewed name is withheld", (_, variant, cat) => {
    const r = parse("secret-names", cliJson([entry("BETA_ACCESS_CODE"), entry(variant)]));
    expect(r).toEqual({ code: 0, lines: [STATUS("partial", 1, 1, 2), WITHHELD(`${cat}:1`), "BETA_ACCESS_CODE", NAMES_ONLY] });
    expect(r.lines).not.toContain("SITE_URL");
  });

  it.each([
    ["lower-case", "STRIPE_WEBHOOK_SECRET", "stripe_webhook_secret", "lowercase"],
    ["trailing space", "MERCURIUS_INVITATION_MODE", "MERCURIUS_INVITATION_MODE ", "whitespace"],
    ["zero-width space", "STRIPE_WEBHOOK_SECRET", "STRIPE_WEBHOOK\u200bSECRET", "non_ascii"],
    ["hyphen", "MERCURIUS_INVITATION_PROJECT_REF", "MERCURIUS-INVITATION-PROJECT-REF", "hyphen"],
    ["prefix", "MERCURIUS_INVITATION_PROJECT_REF", "XMERCURIUS_INVITATION_PROJECT_REF", "unreviewed"],
    ["suffix", "MERCURIUS_INVITATION_SITE_ORIGIN", "MERCURIUS_INVITATION_SITE_ORIGIN_2", "unreviewed"],
  ])("matching is exact for the added names: a %s variant of %s is withheld", (_, name, variant, cat) => {
    const r = parse("secret-names", cliJson([entry("SITE_URL"), entry(variant)]));
    expect(r).toEqual({ code: 0, lines: [STATUS("partial", 1, 1, 2), WITHHELD(`${cat}:1`), "SITE_URL", NAMES_ONLY] });
    expect(r.lines).not.toContain(name);
    expectNoneOf(r, [variant]);
  });

  it.each([
    ["", ["empty"]],
    ["1PASSWORD_KEY", ["leading_digit"]],
    ["_PRIVATE", ["leading_underscore"]],
    ["Site_Url", ["lowercase"]],
    ["SITE URL", ["whitespace"]],
    ["SITE-URL", ["hyphen"]],
    ["SITE.URL", ["dot"]],
    ["SITE|URL", ["other_punctuation"]],
    ["SITE$URL", ["other_punctuation"]],
    ["SITE\tURL", ["control"]],
    ["SITÉ_URL", ["non_ascii"]],
    ["9a-b.c d", ["leading_digit", "lowercase", "whitespace", "hyphen", "dot"]],
  ])("withholds %j and counts it by character class %j", (name, cats) => {
    const r = parse("secret-names", cliJson([entry("SITE_URL"), entry(name, true), entry("BETA_ACCESS_CODE")]));
    expect(r).toEqual({
      code: 0,
      lines: [STATUS("partial", 2, 1, 3), WITHHELD(cats.map((c) => `${c}:1`).join(",")), "BETA_ACCESS_CODE", "SITE_URL", NAMES_ONLY],
    });
    if (name.length > 1) expectNoneOf(r, [name]);
    expectNoneOf(r, [digest]);
  });

  it("counts every withheld entry, in a fixed order, whatever the input order, with no position", () => {
    const names = ["lower_one", "lower_two", "DASH-NAME", "UNREVIEWED_NAME", "SITE_URL", "BETA_TOKEN_SECRET"];
    const a = parse("secret-names", cliJson(names.map((n) => entry(n))));
    const b = parse("secret-names", json([...names].reverse().map((n) => entry(n))));
    const lines = [STATUS("partial", 2, 4, 6), WITHHELD("unreviewed:1,lowercase:2,hyphen:1"), "BETA_TOKEN_SECRET", "SITE_URL", NAMES_ONLY];
    expect(a).toEqual({ code: 0, lines });
    expect(b).toEqual({ code: 0, lines });
    expectNoneOf(a, ["lower_one", "lower_two", "DASH-NAME", "UNREVIEWED_NAME", "secret 1", digest]);
  });

  it("is status=partial even when every entry is withheld, and prints no name", () => {
    const r = parse("secret-names", cliJson([entry("alpha"), entry("OTHER_NAME")]));
    expect(r).toEqual({ code: 0, lines: [STATUS("partial", 0, 2, 2), WITHHELD("unreviewed:1,lowercase:1"), NAMES_ONLY] });
  });

  it("the status line comes before every printed name", () => {
    const r = parse("secret-names", cliJson([entry("SITE_URL"), entry("aaa")]));
    expect(r.lines[0]).toMatch(/^listing: status=partial /);
    expect(r.lines.indexOf("SITE_URL")).toBeGreaterThan(1);
  });

  // Whole-listing refusals are kept for the contract, duplicates and identity or key patterns.
  it.each([
    ["an upper-case name", "X".repeat(257)],
    ["a lower-case name", "x".repeat(257)],
    ["a name of 257 astral characters", "\u{1F511}".repeat(257)],
  ])("refuses the whole listing for %s, over 256 characters (outside the contract)", (_, long) => {
    const r = parse("secret-names", cliJson([entry("SITE_URL"), entry(long)]));
    expect(r.code).toBe(2);
    expect(r.reason).toBe("a secret name is outside Supabase CLI 2.116.0's contract (over 256 characters); no name was printed");
    expect(r.lines).toEqual(["name_contract: over_256=1 entries=2"]);
    expectNoneOf(r, ["SITE_URL", long.slice(0, 16), digest]);
  });

  it("counts length in characters (code points), as the contract's maxLength does", () => {
    expect(parse("secret-names", cliJson([entry("SITE_URL"), entry("X".repeat(256))])))
      .toEqual({ code: 0, lines: [STATUS("partial", 1, 1, 2), WITHHELD("unreviewed:1"), "SITE_URL", NAMES_ONLY] });
    const astral = "\u{1F511}".repeat(256); // 256 characters, 512 UTF-16 code units: inside the contract
    expect(parse("secret-names", cliJson([entry("SITE_URL"), entry(astral)])))
      .toEqual({ code: 0, lines: [STATUS("partial", 1, 1, 2), WITHHELD("non_ascii:1"), "SITE_URL", NAMES_ONLY] });
  });

  it.each([
    ["a repeated reviewed name", ["SITE_URL", "SITE_URL", "BETA_ACCESS_CODE"], 1],
    ["a repeated withheld name", ["site_url", "site_url", "SITE_URL"], 1],
    ["a name repeated three times", ["X_1", "X_1", "X_1"], 2],
  ])("refuses the whole listing for %s (names are not unique)", (_, names, repeats) => {
    const r = parse("secret-names", json(names.map((n) => entry(n))));
    expect(r.code).toBe(2);
    expect(r.reason).toBe("secret names are not unique; no name was printed");
    expect(r.lines).toEqual([`name_contract: repeated_entries=${repeats} entries=${names.length}`]);
    expectNoneOf(r, [...names, digest]);
  });

  it("stops with exit 3 and pattern kinds only when a name carries an identity or key pattern", () => {
    const keyLike = ["sk", "live", "A".repeat(24)].join("_");
    const r = parse("secret-names", cliJson([entry("SITE_URL"), entry(ADDRESS), entry(keyLike), entry(`TOKEN-${ZERO_ID}`)]));
    expect(r.code).toBe(3);
    expect(r.lines).toEqual(["name_scan: entries_hit=3 entries=4 kinds=email:1,uuid:1,key:1"]);
    for (const s of [ADDRESS, keyLike, ZERO_ID, "SITE_URL", digest]) expect(r.lines.join("\n")).not.toContain(s);
  });

  it("the scan runs before withholding: a pattern in a would-be-withheld name stops the whole listing", () => {
    const r = parse("secret-names", cliJson([entry("SITE_URL"), entry("lower_case"), entry(ADDRESS)]));
    expect(r.code).toBe(3);
    expect(r.lines).toEqual(["name_scan: entries_hit=1 entries=3 kinds=email:1"]);
    expectNoneOf(r, ["SITE_URL", "lower_case", ADDRESS]);
  });

  it("the scan runs before the contract checks: an over-long name with a pattern exits 3", () => {
    const keyLike = ["sk", "live", "A".repeat(300)].join("_");
    const r = parse("secret-names", cliJson([entry("SITE_URL"), entry(keyLike)]));
    expect(r.code).toBe(3);
    expect(r.lines).toEqual(["name_scan: entries_hit=1 entries=2 kinds=key:1"]);
  });

  it("through execute(): a partial listing exits 0 with its status, the reviewed names only, and no withheld name", () => {
    const r = run("secret-names", { projectRef: REF }, { status: 0, stdout: cliJson([entry("SITE_URL"), entry(UPPER_ACCESS_KEY)]), stderr: "" });
    expect(r.code).toBe(0);
    expect(r.lines).toEqual([STATUS("partial", 1, 1, 2), WITHHELD("unreviewed:1"), "SITE_URL", NAMES_ONLY]);
    expect(r.lines.join("\n")).not.toContain(UPPER_ACCESS_KEY);
  });

  it("through execute(): a contract refusal exits 2 with its metadata line only", () => {
    const r = run("secret-names", { projectRef: REF }, { status: 0, stdout: cliJson([entry("SITE_URL"), entry("SITE_URL")]), stderr: "" });
    expect(r.code).toBe(2);
    expect(r.lines).toEqual(["name_contract: repeated_entries=1 entries=2"]);
  });
});

describe("nameCategories", () => {
  it("returns no category for a conforming name and at least one for every non-conforming name", () => {
    expect(nameCategories("SUPABASE_DB_URL")).toEqual([]);
    for (let c = 0; c < 0x80; c += 1) {
      for (const name of [String.fromCharCode(c), `A${String.fromCharCode(c)}`]) {
        const cats = nameCategories(name);
        if (/^[A-Z][A-Z0-9_]*$/.test(name)) expect(cats).toEqual([]);
        else {
          expect(cats.length).toBeGreaterThan(0);
          expect(cats).not.toContain("unclassified");
        }
      }
    }
  });
  it("labels come from the fixed list only", () => {
    for (const name of ["", "a", "_", "1", "-", ".", " ", "\u0000", "é", "x".repeat(300)]) {
      for (const c of nameCategories(name)) expect(NAME_CATEGORIES).toContain(c);
    }
  });
});

describe("time formats and units", () => {
  const t = (v) => outcome(() => [parseRfc3339(v, "t", NOW).iso]);
  it.each([
    ["2026-12-11T03:04:05Z", "2026-12-11T03:04:05Z"],
    ["2026-12-11T03:04:05.678Z", "2026-12-11T03:04:05.678Z"],
    ["2026-12-11 03:04:05.123456+00", "2026-12-11T03:04:05.123456Z"],
    ["2026-12-11T22:04:05.5-05:00", "2026-12-12T03:04:05.5Z"],
    ["2026-12-11T08:34:05.123456789+0530", "2026-12-11T03:04:05.123456789Z"],
    ["2024-02-29T00:00:00+00:00", "2024-02-29T00:00:00Z"],
  ])("normalizes %s to UTC with its own precision", (input, iso) => expect(t(input)).toEqual({ code: 0, lines: [iso] }));

  it.each([
    ["no offset (ambiguous)", "2026-12-11T03:04:05"],
    ["a date alone", "2026-12-11"],
    ["a number", 1765422245],
    ["a numeric string", "1765422245"],
    ["words", "yesterday"],
    ["a month 13", "2026-13-01T00:00:00Z"],
    ["February 30", "2026-02-30T00:00:00Z"],
    ["February 29 in a common year", "2025-02-29T00:00:00Z"],
    ["hour 24", "2026-12-11T24:00:00Z"],
    ["second 60", "2026-12-11T03:04:60Z"],
    ["offset beyond 14 hours", "2026-12-11T03:04:05+15:00"],
    ["ten fraction digits", "2026-12-11T03:04:05.1234567890Z"],
    ["lower-case separator", "2026-12-11t03:04:05Z"],
    ["before 2020 (implausible)", "1970-01-01T00:00:00Z"],
    ["after read_at (impossible)", "2026-12-12T13:00:00Z"],
  ])("refuses %s", (_, input) => expectRefused(t(input)));

  it("keeps Unix seconds and milliseconds distinct and refuses the other unit", () => {
    const s = Date.UTC(2026, 11, 5) / 1000;
    expect(parseUnix(s, "seconds", "t", NOW).iso).toBe("2026-12-05T00:00:00Z");
    expect(parseUnix(s * 1000 + 7, "milliseconds", "t", NOW).iso).toBe("2026-12-05T00:00:00.007Z");
    expectRefused(outcome(() => parseUnix(s * 1000, "seconds", "t", NOW)), /after read_at/);
    expectRefused(outcome(() => parseUnix(s, "milliseconds", "t", NOW)), /before 2020/);
    expectRefused(outcome(() => parseUnix(String(s), "seconds", "t", NOW)), /not an integer/);
  });
});

describe("backups", () => {
  const S = (...a) => Date.UTC(...a) / 1000;
  const backups = (over = {}) => ({
    region: "us-east-1", walg_enabled: true, pitr_enabled: false,
    backups: [
      { id: 2, is_physical_backup: true, status: "COMPLETED", inserted_at: "2026-12-11T03:04:05.678Z" },
      { id: 1, is_physical_backup: true, status: "COMPLETED", inserted_at: "2026-12-10 03:01:02.123456+00" },
    ],
    physical_backup_data: {},
    ...over,
  });
  const tail = [
    "coverage: database only (Storage objects, Edge secrets and Vercel environment are not in database backups)",
    "drill: not observable from a listing; RPO 24 h is not demonstrated by this read (F-3)",
  ];

  it("keeps capability, freshness, coverage and drill evidence apart, with precise UTC times", () => {
    expect(parse("backups", json(backups()))).toEqual({ code: 0, lines: [
      "read_at=2026-12-12T12:00:00.000Z",
      "capability: region=us-east-1 pitr_enabled=false walg_enabled=true",
      "listing: backups=2 COMPLETED:physical=2",
      "backup 2026-12-10T03:01:02.123456Z COMPLETED physical",
      "backup 2026-12-11T03:04:05.678Z COMPLETED physical",
      "freshness: latest_completed=2026-12-11T03:04:05.678Z age_hours=32.93 not_completed_in_listing=0",
      "coverage: completed_span=2026-12-10T03:01:02.123456Z..2026-12-11T03:04:05.678Z max_gap_hours=32.93 (including latest to read_at)",
      "coverage: physical_window=absent",
      ...tail,
    ] });
  });

  it("reports a PITR window from integer Unix seconds, and an empty daily list", () => {
    const r = parse("backups", json(backups({
      pitr_enabled: true, backups: [],
      physical_backup_data: { earliest_physical_backup_date_unix: S(2026, 11, 5), latest_physical_backup_date_unix: S(2026, 11, 12, 11, 58) },
    })));
    expect(r.lines.slice(1)).toEqual([
      "capability: region=us-east-1 pitr_enabled=true walg_enabled=true",
      "listing: backups=0 (empty listing)",
      "freshness: latest_completed=none not_completed_in_listing=0",
      "coverage: completed_span=none",
      "coverage: physical_window=2026-12-05T00:00:00Z..2026-12-12T11:58:00Z span_hours=179.97 end_lag_hours=0.03",
      ...tail,
    ]);
  });

  it("counts backups that did not complete and measures freshness from completed ones only", () => {
    const r = parse("backups", json(backups({ backups: [
      { id: 3, is_physical_backup: false, status: "FAILED", inserted_at: "2026-12-12T03:00:00Z" },
      { id: 2, is_physical_backup: true, status: "COMPLETED", inserted_at: "2026-12-11T03:00:00Z" },
    ] })));
    expect(r.lines).toContain("freshness: latest_completed=2026-12-11T03:00:00Z age_hours=33.00 not_completed_in_listing=1");
    expect(r.lines).toContain("listing: backups=2 COMPLETED:physical=1 FAILED:logical=1");
    expect(r.lines.join("\n")).not.toMatch(/RPO (is )?met|satisf/i);
  });

  const at = (inserted_at) => backups({ backups: [{ id: 1, is_physical_backup: true, status: "COMPLETED", inserted_at }] });
  it.each([
    ["missing pitr_enabled", without(backups(), "pitr_enabled")],
    ["string pitr_enabled", backups({ pitr_enabled: "true" })],
    ["missing walg_enabled", without(backups(), "walg_enabled")],
    ["missing region", without(backups(), "region")],
    ["missing physical_backup_data", without(backups(), "physical_backup_data")],
    ["backups not an array", backups({ backups: {} })],
    ["missing is_physical_backup", backups({ backups: [{ id: 1, status: "COMPLETED", inserted_at: "2026-12-10T03:01:02Z" }] })],
    ["missing id", backups({ backups: [{ is_physical_backup: true, status: "COMPLETED", inserted_at: "2026-12-10T03:01:02Z" }] })],
    ["status outside the API enum", backups({ backups: [{ id: 1, is_physical_backup: true, status: "DONE", inserted_at: "2026-12-10T03:01:02Z" }] })],
    ["ambiguous inserted_at (no offset)", at("2026-12-10T03:01:02")],
    ["inserted_at as Unix seconds", at(1765335662)],
    ["impossible inserted_at", at("2026-11-31T03:01:02Z")],
    ["inserted_at after read_at", at("2026-12-13T00:00:00Z")],
    ["a window with a start only", backups({ physical_backup_data: { earliest_physical_backup_date_unix: S(2026, 11, 5) } })],
    ["a window with an end only", backups({ physical_backup_data: { latest_physical_backup_date_unix: S(2026, 11, 5) } })],
    ["PITR on without a window", backups({ pitr_enabled: true })],
    ["a window that starts after it ends", backups({ physical_backup_data: { earliest_physical_backup_date_unix: S(2026, 11, 6), latest_physical_backup_date_unix: S(2026, 11, 5) } })],
    ["window bounds in milliseconds (wrong unit)", backups({ physical_backup_data: { earliest_physical_backup_date_unix: S(2026, 11, 5) * 1000, latest_physical_backup_date_unix: S(2026, 11, 6) * 1000 } })],
    ["window bounds as text", backups({ physical_backup_data: { earliest_physical_backup_date_unix: "1765843200", latest_physical_backup_date_unix: "1765929600" } })],
    ["array instead of object", [backups()]],
  ])("refuses %s", (_, v) => expectRefused(parse("backups", json(v))));
});

describe("env-names (Vercel CLI 69.1.0 table)", () => {
  it("prints the name column only, for rows in the requested environment", () => {
    const stdout = vercelTable(records);
    expect(stdout).not.toMatch(/\x1b/);
    expect(vercel(stdout, banner + found)).toEqual({ code: 0, lines: ["NEXT_PUBLIC_SITE_URL", "RESEND_API_KEY", "SUPABASE_SERVICE_ROLE_KEY", NAMES_ONLY] });
  });

  it("reads git-branch rows and colour codes, and lists a repeated name once", () => {
    const stdout = vercelTable([
      { name: "FEATURE_FLAG", envs: "Preview (synthetic-branch)" },
      { name: "FEATURE_FLAG", envs: "Preview" },
    ], { branch: true });
    expect(vercel(stdout.replace("FEATURE_FLAG", "\x1b[1mFEATURE_FLAG\x1b[22m"), found, "preview").lines).toEqual(["FEATURE_FLAG", NAMES_ONLY]);
  });

  it("accepts the empty-listing message with nothing on stdout", () => {
    expect(vercel("", banner + none)).toEqual({ code: 0, lines: ["env=0 (empty listing)", NAMES_ONLY] });
  });

  // Codex cases: a warning after the header is not a name; an empty marker followed by an error is not empty.
  it.each([
    ["a warning row after the header", `${vercelTable(records)}WARN\n`],
    ["an indented warning row after the header", `${vercelTable(records)} WARN\n`],
    ["an indented warning with a colon", `${vercelTable(records)} WARNING: 2 variables could not be listed\n`],
    ["a warning sentence after the header", `${vercelTable(records)}Warning: the project has more variables than shown\n`],
    ["an upper-case word after a blank line", `${vercelTable(records)}\nERROR\n`],
    ["a row in another environment", vercelTable([{ name: "ONLY_PREVIEW", envs: "Preview" }])],
    ["a row with an unknown type", vercelTable([{ name: "SITE_URL", type: "Encrypted" }])],
    ["a lower-case name", vercelTable([{ name: "site_url" }])],
    ["a header with no rows", vercelTable([]).replace(/\n$/, "") + "\n"],
    ["JSON", json({ envs: [{ key: "SITE_URL", value: "x" }] })],
    ["help text", "▲ vercel env list [options]\nOptions:\n  -e, --environment\n"],
    ["a terminal hyperlink", vercelTable(records).replace("Production, Preview", "\x1b]8;;https://x\x07Production\x1b]8;;\x07, Preview")],
  ])("refuses %s", (_, stdout) => expectRefused(vercel(stdout)));

  it.each([
    ["an empty marker followed by an error", "", `${none}Error: Request failed with status 500\n`],
    ["an empty marker followed by a found table", vercelTable(records), none],
    ["an empty marker with stdout text", "SITE_URL\n", none],
    ["no status line", vercelTable(records), ""],
    ["two status lines", vercelTable(records), found + found],
    ["an update notice", vercelTable(records), `${found}Update available for Vercel CLI (v69.1.0 → v70.0.0)\n`],
    ["another CLI's banner", vercelTable(records), `Vercel CLI 70.0.0\n${found}`],
    ["a found marker with no table", "", found],
  ])("refuses %s", (_, stdout, stderr) => expectRefused(vercel(stdout, stderr)));
});

describe("env-names target binding (mercurius-projects/mercurius-marketplace-next)", () => {
  const OTHER_TEAM = "synthetic-other-team";
  const OTHER_PROJECT = "synthetic-other-project";
  const FRAGMENT = "S1-SYNTH-VALUE-FRAG";
  // A syntactically valid listing whose value cells hold a marker that must never surface.
  const leaky = vercelTable([
    { name: "OTHER_PROJECT_SECRET_NAME", value: `${FRAGMENT}…`, type: "Config" },
    { name: "SYSTEM_VALUE_NAME", value: `${FRAGMENT}-full-system-value`, type: "System" },
  ]);
  const leaked = (r) => [FRAGMENT, "OTHER_PROJECT_SECRET_NAME", "SYSTEM_VALUE_NAME", OTHER_TEAM, OTHER_PROJECT, TEAM_ID, PROJECT_ID]
    .filter((s) => JSON.stringify(r).includes(s));

  it("lists the authorized project from a verified link, in that directory, without target overrides", () => {
    const dir = linkedDir(GOOD_LINK, { readme: true });
    const env = { PATH: "/usr/bin", VERCEL_ORG_ID: "", VERCEL_PROJECT_ID: "" };
    const r = run("env-names", { environment: "production", ...IDS }, { status: 0, stdout: vercelTable(records), stderr: banner + found }, undefined, { cwd: dir, env });
    expect(r.code).toBe(0);
    expect(r.lines).toEqual(["NEXT_PUBLIC_SITE_URL", "RESEND_API_KEY", "SUPABASE_SERVICE_ROLE_KEY", NAMES_ONLY]);
    expect(r.calls.map((c) => c.args.join(" "))).toEqual(["-y vercel@69.1.0 --version", "-y vercel@69.1.0 env ls --environment production"]);
    for (const c of r.calls) {
      expect(c.env).not.toHaveProperty("VERCEL_ORG_ID");
      expect(c.env).not.toHaveProperty("VERCEL_PROJECT_ID");
      expect(c.env).toHaveProperty("PATH", "/usr/bin");
    }
  });

  it("accepts the authorized empty listing and a link with settings", () => {
    const dir = linkedDir({ ...GOOD_LINK, settings: { framework: "nextjs" } });
    const r = run("env-names", { environment: "preview", ...IDS }, { status: 0, stdout: "", stderr: none }, undefined, { cwd: dir, env: {} });
    expect(r).toMatchObject({ code: 0, lines: ["env=0 (empty listing)", NAMES_ONLY] });
  });

  // The returned team/project must match for populated and empty output, before stdout is read.
  it.each([
    ["another team, populated", leaky, `> Environment Variables found for ${OTHER_TEAM}/${VERCEL_TARGET.project} [312ms]\n`],
    ["another project, populated", leaky, `> Environment Variables found for ${VERCEL_TARGET.team}/${OTHER_PROJECT} [312ms]\n`],
    ["another team and project, populated", leaky, `${banner}> Environment Variables found for ${OTHER_TEAM}/${OTHER_PROJECT} [1s]\n`],
    ["the team id in place of the slug (getOrgSlug fallback)", leaky, `> Environment Variables found for ${TEAM_ID}/${VERCEL_TARGET.project} [312ms]\n`],
    ["a case variant of the team", leaky, `> Environment Variables found for Mercurius-Projects/${VERCEL_TARGET.project} [312ms]\n`],
    ["a project name with a suffix", leaky, `> Environment Variables found for ${TARGET}-old [312ms]\n`],
    ["another team, empty", "", `> No Environment Variables found for ${OTHER_TEAM}/${VERCEL_TARGET.project} [208ms]\n`],
    ["another project, empty", "", `> No Environment Variables found for ${VERCEL_TARGET.team}/${OTHER_PROJECT} [208ms]\n`],
  ])("refuses a valid listing for %s without exposing values, fragments, names or the target", (_, stdout, stderr) => {
    const parsed = vercel(stdout, stderr);
    expectRefused(parsed, /is not for mercurius-projects\/mercurius-marketplace-next/);
    expect(leaked(parsed)).toEqual([]);
    const ran = envListing({}, { status: 0, stdout, stderr });
    expectRefused(ran, /is not for mercurius-projects\/mercurius-marketplace-next/);
    expect(ran.calls).toHaveLength(2);
    expect(leaked({ code: ran.code, reason: ran.reason, lines: ran.lines })).toEqual([]);
  });

  // Before any Vercel command runs: the local link must name the authorized team and project.
  const before = (r, reason) => {
    expectRefused(r, reason);
    expect(r.calls).toHaveLength(0);
    expect(leaked({ code: r.code, reason: r.reason, lines: r.lines })).toEqual([]);
  };
  it.each([
    ["another team id", { ...GOOD_LINK, orgId: OTHER_TEAM_ID }, /team id is not the authorized/],
    ["another project id", { ...GOOD_LINK, projectId: OTHER_PROJECT_ID }, /project id is not the authorized/],
    ["another project name", { ...GOOD_LINK, projectName: OTHER_PROJECT }, /project name is not mercurius-marketplace-next/],
    ["no project name", { projectId: PROJECT_ID, orgId: TEAM_ID }, /project name is not/],
    ["an unexpected field", { ...GOOD_LINK, scope: OTHER_TEAM }, /unexpected field/],
    ["an array", [GOOD_LINK], /not an object/],
  ])("refuses a link with %s before running anything", (_, link, reason) => {
    before(run("env-names", { environment: "production", ...IDS }, {}, undefined, { cwd: linkedDir(link), env: {} }), reason);
  });

  it("refuses a link that is not JSON, or authorized ids that do not match it", () => {
    before(run("env-names", { environment: "production", ...IDS }, {}, undefined, { cwd: linkedDir(GOOD_LINK, { raw: "{projectId:" }), env: {} }), /not JSON/);
    before(run("env-names", { environment: "production", teamId: OTHER_TEAM_ID, projectId: PROJECT_ID }, {}, undefined, { cwd: linkedDir(), env: {} }), /team id/);
    before(run("env-names", { environment: "production", teamId: TEAM_ID, projectId: OTHER_PROJECT_ID }, {}, undefined, { cwd: linkedDir(), env: {} }), /project id/);
  });

  it.each([
    ["a vercel.json beside the link (it can set a scope)", { extra: { "vercel.json": json({ scope: OTHER_TEAM }) } }, /only \.vercel/],
    ["an env file beside the link", { extra: { ".env.local": "X=1\n" } }, /only \.vercel/],
  ])("refuses %s", (_, options, reason) => {
    before(run("env-names", { environment: "production", ...IDS }, {}, undefined, { cwd: linkedDir(GOOD_LINK, options), env: {} }), reason);
  });

  it("refuses links, extra files and missing files in .vercel, and a missing directory", () => {
    const linkedVercel = join(SCRATCH, "symlinked-vercel");
    mkdirSync(linkedVercel);
    symlinkSync(join(linkedDir(), ".vercel"), join(linkedVercel, ".vercel"));
    before(run("env-names", { environment: "production", ...IDS }, {}, undefined, { cwd: linkedVercel, env: {} }), /not a link/);

    const linkedFile = linkedDir();
    rmSync(join(linkedFile, ".vercel", "project.json"));
    writeFileSync(join(SCRATCH, "elsewhere.json"), json(GOOD_LINK));
    symlinkSync(join(SCRATCH, "elsewhere.json"), join(linkedFile, ".vercel", "project.json"));
    before(run("env-names", { environment: "production", ...IDS }, {}, undefined, { cwd: linkedFile, env: {} }), /regular file/);

    const extraInVercel = linkedDir();
    writeFileSync(join(extraInVercel, ".vercel", "repo.json"), "{}");
    before(run("env-names", { environment: "production", ...IDS }, {}, undefined, { cwd: extraInVercel, env: {} }), /at most README/);

    const noLink = join(SCRATCH, "no-link");
    mkdirSync(join(noLink, ".vercel"), { recursive: true });
    before(run("env-names", { environment: "production", ...IDS }, {}, undefined, { cwd: noLink, env: {} }), /project\.json/);

    before(run("env-names", { environment: "production", ...IDS }, {}, undefined, { cwd: join(SCRATCH, "missing"), env: {} }), /cannot be read/);
  });

  it.each([".git", "vercel.json", ".vercel"])("refuses a scratch directory below an ancestor holding %s", (marker) => {
    const parent = join(SCRATCH, `ancestor-${marker.replace(".", "dot-")}`);
    mkdirSync(join(parent, marker === "vercel.json" ? "" : marker), { recursive: true });
    if (marker === "vercel.json") writeFileSync(join(parent, marker), "{}");
    const dir = join(parent, "child");
    mkdirSync(join(dir, ".vercel"), { recursive: true });
    writeFileSync(join(dir, ".vercel", "project.json"), json(GOOD_LINK));
    before(run("env-names", { environment: "production", ...IDS }, {}, undefined, { cwd: dir, env: {} }), /ancestor directory/);
  });

  it.each([
    [{ VERCEL_ORG_ID: OTHER_TEAM_ID, VERCEL_PROJECT_ID: OTHER_PROJECT_ID }],
    [{ VERCEL_PROJECT_ID: OTHER_PROJECT_ID }],
    [{ NOW_ORG_ID: OTHER_TEAM_ID, NOW_PROJECT_ID: OTHER_PROJECT_ID }],
  ])("refuses target-override variables in the environment: %o", (env) => {
    before(run("env-names", { environment: "production", ...IDS }, {}, undefined, { cwd: linkedDir(), env }), /override the local link/);
  });

  it("is the same check the CLI path uses", () => {
    expect(() => checkVercelLink(linkedDir(), IDS, {})).not.toThrow();
    expect(outcome(() => checkVercelLink(linkedDir({ ...GOOD_LINK, orgId: OTHER_TEAM_ID }), IDS, {})).code).toBe(2);
  });
});

describe("command line", () => {
  const cli = (args, input = "") => spawnSync(process.execPath, [FILTER, ...args], { input, encoding: "utf8" });
  it.each([
    ["an unknown mode", ["values"]],
    ["a missing project ref", ["functions"]],
    ["a malformed project ref", ["functions", "--project-ref", "ABC"]],
    ["a free-form command", ["functions", "--project-ref", REF, "--", "sh", "-c", "env"]],
    ["an unknown environment", ["env-names", "--environment", "staging"]],
    ["--json", ["env-names", "--environment", "production", "--json"]],
    ["a project ref on env-names", ["env-names", "--project-ref", REF]],
    ["env-names without ids", ["env-names", "--environment", "production"]],
    ["env-names without a project id", ["env-names", "--environment", "production", "--team-id", TEAM_ID]],
    ["a malformed team id", ["env-names", "--environment", "production", "--team-id", "mercurius-projects", "--project-id", PROJECT_ID]],
    ["a malformed project id", ["env-names", "--environment", "production", "--team-id", TEAM_ID, "--project-id", VERCEL_TARGET.project]],
    ["ids on a Supabase mode", ["functions", "--project-ref", REF, "--team-id", TEAM_ID]],
  ])("refuses %s before running anything", (_, args) => {
    const r = cli(args);
    expect(r.status).toBe(2);
    expect(r.stdout).toBe("");
  });

  it("scans saved output from stdin and reports line numbers only", () => {
    const key = ["s", "k_live_", "x".repeat(20)].join("");
    const r = cli(["scan"], `ok\n${ADDRESS}\n${key}\n${ZERO_ID}\n`);
    expect(r.status).toBe(3);
    expect(r.stdout).toBe("line 2: email\nline 3: key\nline 4: uuid\n");
    expect(cli(["scan"], "relation|public.x|r|rls=true\n")).toMatchObject({ status: 0, stdout: "clean: 1 lines, no email, uuid, JWT or key pattern\n" });
    expect(cli(["scan"], "").status).toBe(2);
    expect(outcome(() => main(["scan", "extra"], { stdin: () => "x" })).code).toBe(2);
  });
});
