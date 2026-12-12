// TRACE-170 (Phase 8 slice S1): fail-closed behaviour of scripts/phase8-s1-filter.mjs, offline.
// All inputs are synthetic. Key-like and address-like strings are assembled at run time so the
// repository secret scan does not see literals. No test runs npx, Supabase or Vercel: commands are
// checked by their argv and answered by a fake spawn.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  COMMANDS, PINNED, Refusal, execute, main, parseRfc3339, parseUnix, parseVercelEnvList, parsers,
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
const found = "> Environment Variables found for synthetic-team/synthetic-project [312ms]\n";
const none = "> No Environment Variables found for synthetic-team/synthetic-project [208ms]\n";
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
const run = (mode, opts, listing, version) => {
  const fake = fakeSpawn(listing, version);
  return { ...outcome(() => execute(mode, opts, { spawn: fake.spawn, now: () => NOW })), calls: fake.calls };
};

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
    const r = run("env-names", { environment: "production" }, { status: 0, stdout: "", stderr: "" }, { status: 0, stdout: "70.0.0\n", stderr: "" });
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
  it("prints names only, never the digest, with the names-only note", () => {
    const r = parse("secret-names", json([{ name: "SITE_URL", value: digest }, { name: "BETA_TOKEN_SECRET", value: digest, updated_at: "2026-01-01T00:00:00Z" }]));
    expect(r).toEqual({ code: 0, lines: ["BETA_TOKEN_SECRET", "SITE_URL", NAMES_ONLY] });
    expect(r.lines.join("\n")).not.toContain(digest);
  });
  it("accepts a valid empty listing", () => {
    expect(parse("secret-names", "[]")).toEqual({ code: 0, lines: ["secrets=0 (empty listing)", NAMES_ONLY] });
  });
  it.each([
    ["missing name", [{ value: digest }]],
    ["missing value field", [{ name: "SITE_URL" }]],
    ["lower-case name", [{ name: "site_url", value: digest }]],
    ["non-object entry", ["SITE_URL"]],
    ["object, not array", { name: "SITE_URL", value: digest }],
  ])("refuses %s", (_, v) => expectRefused(parse("secret-names", json(v))));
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
