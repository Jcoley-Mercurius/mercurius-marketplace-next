#!/usr/bin/env node
// TRACE-170 (Phase 8 slice S1): output filter for the read-only Management API and CLI reads in
// governance/PHASE-8-S1-READ-ONLY-READBACK.md §3. It prints only the fields that record permits.
// Fail-closed: every required field is checked for presence and type. A missing or malformed field
// refuses the whole output (exit 2); it is never shown as a default such as `false` or `?`.
//
// Hosted reads run the command through the filter, so its exit status and stderr are seen:
//   node scripts/phase8-s1-filter.mjs functions     -- npx supabase functions list --project-ref <ref> -o json --agent no
//   node scripts/phase8-s1-filter.mjs secret-names  -- npx supabase secrets list --project-ref <ref> -o json --agent no
//   node scripts/phase8-s1-filter.mjs backups       -- npx supabase backups list --project-ref <ref> -o json --agent no
//   node <repo>/scripts/phase8-s1-filter.mjs env-names -- npx -y vercel@latest env ls --environment <env>
// Saved files (and tests) use stdin instead:
//   node scripts/phase8-s1-filter.mjs scan < <saved SQL output>
//
// Exit status: 0 printed; 2 refused (empty, unexpected shape, missing or malformed field);
// 3 identity or secret pattern found (line numbers only); 4 the upstream command failed.
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const NAME = /^[A-Z][A-Z0-9_]*$/;
const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const STATUS = /^[A-Z][A-Z_]*$/;
const EMPTY_ENV = /No Environment Variables found/i;
const PATTERNS = {
  email: /[^\s@,"|]+@[^\s@,"|]+\.[a-z]{2,}/i,
  uuid: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i,
  jwt: /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/,
  key: /\b(sk|rk|pk)_(live|test)_[A-Za-z0-9]+|\bre_[A-Za-z0-9]{16,}|\bwhsec_[A-Za-z0-9]+|\bsbp_[A-Za-z0-9]{20,}/,
};

class Refusal extends Error {
  constructor(code, reason, lines = []) {
    super(reason);
    this.code = code;
    this.lines = lines;
  }
}
const refuse = (reason) => { throw new Refusal(2, reason); };

function scanHits(text) {
  const hits = [];
  text.split("\n").forEach((line, i) => {
    for (const [name, re] of Object.entries(PATTERNS)) if (re.test(line)) hits.push(`line ${i + 1}: ${name}`);
  });
  return hits;
}

function parseJson(stdout) {
  // The CLI may print a status line before the JSON; the JSON value must run to the end of output.
  const start = stdout.search(/[[{]/);
  if (start < 0) refuse("no JSON in output");
  try {
    return JSON.parse(stdout.slice(start));
  } catch {
    return refuse("output is not one JSON value");
  }
}

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function field(obj, key, check, what) {
  if (!isObject(obj) || !Object.hasOwn(obj, key)) refuse(`missing ${what}`);
  if (!check(obj[key])) refuse(`malformed ${what}`);
  return obj[key];
}
const any = () => true;
const bool = (v) => typeof v === "boolean";
const str = (re) => (v) => typeof v === "string" && re.test(v);
function utc(value, what) {
  // Precise UTC. Numbers are Unix seconds (< 1e12) or milliseconds; strings must parse as a date.
  let ms;
  if (typeof value === "number" && Number.isFinite(value) && value > 0) ms = value < 1e12 ? value * 1000 : value;
  else if (typeof value === "string" && !Number.isNaN(Date.parse(value))) ms = Date.parse(value);
  else refuse(`malformed ${what}`);
  return new Date(ms).toISOString();
}

function jsonArray(stdout, what) {
  const value = parseJson(stdout);
  if (!Array.isArray(value)) refuse(`expected a JSON array of ${what}`);
  return value;
}

const modes = {
  functions({ stdout }) {
    const rows = jsonArray(stdout, "functions").map((f, i) => {
      const at = `function ${i + 1}`;
      const slug = field(f, "slug", str(SLUG), `${at} slug`);
      const status = field(f, "status", str(STATUS), `${at} status`);
      const version = field(f, "version", (v) => Number.isInteger(v) && v >= 0, `${at} version`);
      const verifyJwt = field(f, "verify_jwt", bool, `${at} verify_jwt`);
      const updated = utc(field(f, "updated_at", any, `${at} updated_at`), `${at} updated_at`);
      return `${slug} ${status} v${version} verify_jwt=${verifyJwt} updated=${updated}`;
    });
    return rows.length ? rows.sort() : ["functions=0 (empty listing)"];
  },

  "secret-names"({ stdout }) {
    // The value column is a digest of the secret; it is never read or printed.
    const names = jsonArray(stdout, "secrets").map((s, i) => field(s, "name", str(NAME), `secret ${i + 1} name`));
    return names.length ? names.sort() : ["secrets=0 (empty listing)"];
  },

  backups({ stdout }) {
    const b = parseJson(stdout);
    if (!isObject(b)) refuse("expected a backups object");
    const region = field(b, "region", str(/^[a-z0-9-]+$/), "region");
    const pitr = field(b, "pitr_enabled", bool, "pitr_enabled");
    const walg = field(b, "walg_enabled", bool, "walg_enabled");
    const list = field(b, "backups", Array.isArray, "backups[]");
    const items = list.map((item, i) => ({
      at: utc(field(item, "inserted_at", any, `backup ${i + 1} inserted_at`), `backup ${i + 1} inserted_at`),
      status: field(item, "status", str(STATUS), `backup ${i + 1} status`),
      kind: field(item, "is_physical_backup", bool, `backup ${i + 1} is_physical_backup`) ? "physical" : "logical",
    })).sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
    let windowLine = "physical_window=absent";
    if (Object.hasOwn(b, "physical_backup_data")) {
      const p = b.physical_backup_data;
      if (!isObject(p)) refuse("malformed physical_backup_data");
      const end = (key) => (Object.hasOwn(p, key) && p[key] !== null ? utc(p[key], `physical_backup_data.${key}`) : "none");
      windowLine = `physical_window=${end("earliest_physical_backup_date_unix")}..${end("latest_physical_backup_date_unix")}`;
    }
    const readAt = new Date().toISOString();
    const completed = items.filter((x) => x.status === "COMPLETED");
    const latest = completed.length ? completed[completed.length - 1].at : null;
    const counts = {};
    for (const x of items) counts[`${x.status}:${x.kind}`] = (counts[`${x.status}:${x.kind}`] ?? 0) + 1;
    return [
      `read_at=${readAt}`,
      `region=${region}`,
      `pitr_enabled=${pitr}`,
      `walg_enabled=${walg}`,
      items.length
        ? `backups=${items.length} ${Object.entries(counts).sort().map(([k, n]) => `${k}=${n}`).join(" ")}`
        : "backups=0 (empty listing)",
      ...items.map((x) => `backup ${x.at} ${x.status} ${x.kind}`),
      latest
        ? `latest_completed=${latest} age_hours=${((Date.parse(readAt) - Date.parse(latest)) / 3.6e6).toFixed(2)}`
        : "latest_completed=none",
      windowLine,
    ];
  },

  "env-names"({ stdout, stderr }) {
    // `vercel env ls` table output only. Never `--json`: Vercel CLI 69 prints readable values with it.
    // A listing is a table whose header names the `name` and `environments` columns, or the CLI's
    // empty-listing message. Anything else (an error, a prompt, help text, JSON) is refused.
    if (/^\s*[[{]/.test(stdout)) refuse("JSON is not accepted for environment names");
    const lines = stdout.split("\n");
    const header = lines.findIndex((l) => /^\s*name\s+.*\benvironments?\b/i.test(l));
    if (header < 0) {
      const rest = stdout.trim();
      if (rest === "" && EMPTY_ENV.test(stderr)) return ["env=0 (empty listing)"];
      if (rest !== "" && rest.split("\n").every((l) => /^\s*(>\s*)?No Environment Variables found\b/i.test(l) || /^\s*Vercel CLI \d/.test(l))) {
        return ["env=0 (empty listing)"];
      }
      refuse("not an environment-variable listing (no table header and no empty-listing message)");
    }
    const names = new Set();
    for (const line of lines.slice(header + 1)) {
      if (line.trim() === "") continue;
      const token = line.trim().split(/\s+/)[0];
      if (!NAME.test(token)) refuse("listing row does not start with an environment-variable name");
      names.add(token);
    }
    return names.size ? [...names].sort() : ["env=0 (empty listing)"];
  },

  scan({ stdout }) {
    // For saved SQL output: report line numbers only, never the matching text.
    const hits = scanHits(stdout);
    if (hits.length) throw new Refusal(3, "STOP: identity or secret pattern found; do not show or record this output", hits);
    return [`clean: ${stdout.split("\n").filter(Boolean).length} lines, no email, uuid, JWT or key pattern`];
  },
};

function readInput(argv) {
  const dash = argv.indexOf("--");
  if (dash < 0) {
    const stdout = readFileSync(0, "utf8");
    if (stdout.trim() === "") refuse("empty input (an upstream command may have failed; run it through `--`)");
    return { stdout, stderr: "" };
  }
  const [cmd, ...args] = argv.slice(dash + 1);
  if (!cmd) refuse("no command after --");
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 300_000 });
  const stdout = r.stdout ?? "";
  const stderr = r.stderr ?? "";
  if (r.error || r.status !== 0) {
    // Preserve the failure. Nothing from stdout is shown; stderr is shown only if it scans clean.
    const why = r.error ? `could not run (${r.error.code ?? r.error.message})` : r.signal ? `killed by ${r.signal}` : `exit ${r.status}`;
    const hits = scanHits(stderr);
    const detail = hits.length ? [`stderr withheld; ${hits.length} pattern hit(s):`, ...hits]
      : stderr.trim() ? ["stderr:", ...stderr.trim().split("\n").slice(0, 20)] : ["stderr: empty"];
    throw new Refusal(4, `upstream command failed: ${why}`, detail);
  }
  if (stdout.trim() === "" && !EMPTY_ENV.test(stderr)) refuse("upstream command printed nothing");
  return { stdout, stderr };
}

const mode = process.argv[2];
try {
  if (!Object.hasOwn(modes, mode ?? "")) refuse(`unknown mode ${JSON.stringify(mode)}; use ${Object.keys(modes).join(", ")}`);
  const lines = modes[mode](readInput(process.argv.slice(3)));
  process.stdout.write(`${lines.join("\n")}\n`);
} catch (e) {
  if (!(e instanceof Refusal)) throw e;
  if (e.lines.length) process.stdout.write(`${e.lines.join("\n")}\n`);
  process.stderr.write(`phase8-s1-filter: ${e.message}; nothing from the command's output was printed\n`);
  process.exit(e.code);
}
