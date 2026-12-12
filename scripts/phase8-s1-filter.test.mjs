// TRACE-170 (Phase 8 slice S1): fail-closed behaviour of scripts/phase8-s1-filter.mjs.
// All inputs are synthetic. Key-like and address-like strings are assembled at run time so the
// repository secret scan does not see literals.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const FILTER = fileURLToPath(new URL("./phase8-s1-filter.mjs", import.meta.url));

function run(mode, { input = "", command } = {}) {
  const args = [FILTER, mode, ...(command ? ["--", ...command] : [])];
  const r = spawnSync(process.execPath, args, { input, encoding: "utf8" });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}
// An upstream command simulated with node: prints `out` to stdout, `err` to stderr, exits `code`.
const upstream = (out, code = 0, err = "") => [
  process.execPath, "-e",
  `process.stdout.write(${JSON.stringify(out)}); process.stderr.write(${JSON.stringify(err)}); process.exit(${code});`,
];
const json = (v) => JSON.stringify(v);
const ZERO_ID = ["00000000", "0000", "4000", "8000", "000000000000"].join("-");
const fn = (over = {}) => ({ id: ZERO_ID, slug: "probe-fn", name: "probe-fn", status: "ACTIVE", version: 3, verify_jwt: true, updated_at: 1725400000000, ...over });
const backups = (over = {}) => ({
  region: "us-east-1", pitr_enabled: false, walg_enabled: true,
  backups: [
    { id: 2, is_physical_backup: true, status: "COMPLETED", inserted_at: "2026-12-11T03:04:05.678Z" },
    { id: 1, is_physical_backup: true, status: "COMPLETED", inserted_at: "2026-12-10T03:01:02Z" },
  ],
  physical_backup_data: { earliest_physical_backup_date_unix: 1765335662, latest_physical_backup_date_unix: 1765422245 },
  ...over,
});
const without = (obj, key) => Object.fromEntries(Object.entries(obj).filter(([k]) => k !== key));
const refused = (r) => {
  expect(r.status).toBe(2);
  expect(r.stdout).toBe("");
};

describe("functions", () => {
  it("prints only slug, status, version, verify_jwt and precise update time", () => {
    const r = run("functions", { input: json([fn(), fn({ slug: "stripe-webhook", verify_jwt: false, version: 11 })]) });
    expect(r.status).toBe(0);
    expect(r.stdout).toBe(
      "probe-fn ACTIVE v3 verify_jwt=true updated=2024-09-03T21:46:40.000Z\n"
      + "stripe-webhook ACTIVE v11 verify_jwt=false updated=2024-09-03T21:46:40.000Z\n",
    );
    expect(r.stdout).not.toContain("00000000");
  });

  it("accepts a valid empty listing", () => {
    expect(run("functions", { input: "[]" })).toMatchObject({ status: 0, stdout: "functions=0 (empty listing)\n" });
  });

  // Codex case: a missing boolean must not be shown as false.
  it.each([
    ["missing verify_jwt", without(fn(), "verify_jwt")],
    ["string verify_jwt", fn({ verify_jwt: "false" })],
    ["null verify_jwt", fn({ verify_jwt: null })],
    ["missing status", without(fn(), "status")],
    ["string version", fn({ version: "3" })],
    ["missing updated_at", without(fn(), "updated_at")],
    ["bad slug", fn({ slug: "Probe Fn" })],
  ])("refuses %s", (_, entry) => refused(run("functions", { input: json([fn({ slug: "ok" }), entry]) })));

  it.each([
    ["an error object", json({ message: "Unauthorized" })],
    ["an envelope", json({ functions: [fn()] })],
    ["text", "Cannot find project ref. Have you run supabase link?"],
  ])("refuses %s", (_, input) => refused(run("functions", { input })));
});

describe("secret-names", () => {
  const digest = "a".repeat(64);
  it("prints names only, never the digest", () => {
    const r = run("secret-names", { input: json([{ name: "SITE_URL", value: digest }, { name: "BETA_TOKEN_SECRET", value: digest }]) });
    expect(r).toMatchObject({ status: 0, stdout: "BETA_TOKEN_SECRET\nSITE_URL\n" });
    expect(r.stdout).not.toContain(digest);
  });
  it("accepts a valid empty listing", () => {
    expect(run("secret-names", { input: "[]" })).toMatchObject({ status: 0, stdout: "secrets=0 (empty listing)\n" });
  });
  it.each([
    ["missing name", [{ value: digest }]],
    ["lower-case name", [{ name: "site_url", value: digest }]],
    ["non-object entry", ["SITE_URL"]],
    ["object, not array", { name: "SITE_URL" }],
  ])("refuses %s", (_, v) => refused(run("secret-names", { input: json(v) })));
});

describe("backups", () => {
  it("keeps precise UTC times for each backup, the latest completed one and the physical window", () => {
    const r = run("backups", { input: json(backups()) });
    expect(r.status).toBe(0);
    const lines = r.stdout.trim().split("\n");
    expect(lines[0]).toMatch(/^read_at=\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    expect(lines.slice(1, 7)).toEqual([
      "region=us-east-1",
      "pitr_enabled=false",
      "walg_enabled=true",
      "backups=2 COMPLETED:physical=2",
      "backup 2026-12-10T03:01:02.000Z COMPLETED physical",
      "backup 2026-12-11T03:04:05.678Z COMPLETED physical",
    ]);
    expect(lines[7]).toMatch(/^latest_completed=2026-12-11T03:04:05\.678Z age_hours=-?\d+\.\d\d$/);
    expect(lines[8]).toBe("physical_window=2025-12-10T03:01:02.000Z..2025-12-11T03:04:05.000Z");
  });

  it("accepts a valid empty listing", () => {
    const r = run("backups", { input: json(backups({ backups: [], physical_backup_data: {} })) });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("backups=0 (empty listing)\n");
    expect(r.stdout).toContain("latest_completed=none\n");
    expect(r.stdout).toContain("physical_window=none..none\n");
  });

  // Codex case: missing or malformed booleans must not become false.
  it.each([
    ["missing pitr_enabled", without(backups(), "pitr_enabled")],
    ["string pitr_enabled", backups({ pitr_enabled: "true" })],
    ["missing walg_enabled", without(backups(), "walg_enabled")],
    ["missing region", without(backups(), "region")],
    ["backups not an array", backups({ backups: {} })],
    ["missing is_physical_backup", backups({ backups: [{ status: "COMPLETED", inserted_at: "2026-12-10T03:01:02Z" }] })],
    ["unparseable inserted_at", backups({ backups: [{ is_physical_backup: true, status: "COMPLETED", inserted_at: "yesterday" }] })],
    ["string window end", backups({ physical_backup_data: { latest_physical_backup_date_unix: "1765422245" } })],
    ["array instead of object", [backups()]],
  ])("refuses %s", (_, v) => refused(run("backups", { input: json(v) })));
});

describe("env-names", () => {
  const table = [
    "",
    " name                 value          environments        created",
    " NEXT_PUBLIC_SITE_URL Encrypted      Production          12d ago",
    " SUPABASE_SERVICE_ROLE_KEY Encrypted Production          12d ago",
    "",
  ].join("\n");

  it("prints the name column of a table listing only", () => {
    expect(run("env-names", { input: table })).toMatchObject({ status: 0, stdout: "NEXT_PUBLIC_SITE_URL\nSUPABASE_SERVICE_ROLE_KEY\n" });
  });

  it("accepts the CLI's empty-listing message on stdout or stderr", () => {
    expect(run("env-names", { input: "> No Environment Variables found for scope/project [210ms]\n" }))
      .toMatchObject({ status: 0, stdout: "env=0 (empty listing)\n" });
    expect(run("env-names", { command: upstream("", 0, "Vercel CLI 69.1.0\n> No Environment Variables found for scope/project [210ms]\n") }))
      .toMatchObject({ status: 0, stdout: "env=0 (empty listing)\n" });
    expect(run("env-names", { input: " name   value   environments   created\n" })).toMatchObject({ status: 0, stdout: "env=0 (empty listing)\n" });
  });

  // Codex case: output that is not a listing must not yield "names".
  it.each([
    ["an error", "Error: NOT_LINKED Your codebase isn't linked to a project on Vercel.\n"],
    ["upper-case words", "WARNING DEPRECATED\nERROR\n"],
    ["help text", "Vercel CLI 69.1.0\n▲ vercel env list [options]\nOptions:\n  -e, --environment\n"],
    ["JSON", json({ envs: [{ key: "SITE_URL", value: "x" }] })],
    ["a row that is not a name", `${table}  ? Something else\n`],
  ])("refuses %s", (_, input) => refused(run("env-names", { input })));
});

describe("upstream command failures are preserved", () => {
  // Codex case: `cmd | filter` hid the command's failure. Through `--` the filter sees it.
  it("exits 4 and prints nothing from stdout when the command fails, even with valid-looking output", () => {
    const r = run("functions", { command: upstream("[]", 1, "Unauthorized\n") });
    expect(r.status).toBe(4);
    expect(r.stdout).toBe("stderr:\nUnauthorized\n");
    expect(r.stdout).not.toContain("functions=0");
    expect(r.stderr).toContain("upstream command failed: exit 1");
  });

  it("withholds stderr that contains an identity pattern", () => {
    const address = ["someone", "example.test"].join("@");
    const r = run("secret-names", { command: upstream("", 2, `Logged in as ${address}\nforbidden\n`) });
    expect(r.status).toBe(4);
    expect(r.stdout).not.toContain(address);
    expect(r.stdout).toContain("line 1: email");
  });

  it("reports a command that cannot start", () => {
    const r = run("backups", { command: ["/nonexistent/phase8-s1-command"] });
    expect(r.status).toBe(4);
    expect(r.stderr).toContain("could not run (ENOENT)");
  });

  it("refuses a successful command that prints nothing, and empty stdin", () => {
    refused(run("functions", { command: upstream("", 0) }));
    refused(run("functions", { input: "" }));
  });

  it("passes a successful command's output to the mode", () => {
    expect(run("functions", { command: upstream("Using profile\n[]") })).toMatchObject({ status: 0, stdout: "functions=0 (empty listing)\n" });
  });
});

describe("scan", () => {
  it("reports line numbers only for identity and key patterns", () => {
    const key = ["s", "k_live_", "x".repeat(20)].join("");
    const address = ["a", "b.example"].join("@");
    const r = run("scan", { input: `ok\n${address}\n${key}\n${ZERO_ID}\n` });
    expect(r.status).toBe(3);
    expect(r.stdout).toBe("line 2: email\nline 3: key\nline 4: uuid\n");
  });
  it("passes clean output", () => {
    expect(run("scan", { input: "relation|public.x|r|rls=true\n" })).toMatchObject({ status: 0, stdout: "clean: 1 lines, no email, uuid, JWT or key pattern\n" });
  });
  it("refuses an unknown mode", () => refused(run("values", { input: "x" })));
});
