#!/usr/bin/env node
// TRACE-170 (Phase 8 slice S1): runs the read-only Management API and CLI listings of
// governance/PHASE-8-S1-READ-ONLY-READBACK.md §3 and prints only the fields that record permits.
//
// Fail-closed:
// - The filter builds each command itself, with a pinned CLI version, and checks that version
//   before the listing. It accepts no free-form command and no listing on stdin.
// - Every required field is checked for presence, type, format and unit. A missing or malformed
//   field, an unknown output line or an impossible time refuses the whole output (exit 2).
// - When a command fails, only approved metadata is printed (exit status, byte and line counts, one
//   error class). Raw stderr and stdout are never printed, and nothing is written to disk.
//
// Hosted reads (only under the owner's S1 authorization):
//   node scripts/phase8-s1-filter.mjs functions    --project-ref <ref>     (Supabase CLI 2.116.0)
//   node scripts/phase8-s1-filter.mjs secret-names --project-ref <ref>
//   node scripts/phase8-s1-filter.mjs backups      --project-ref <ref>
//   node scripts/phase8-s1-filter.mjs env-names    --environment <production|preview|development>
//                                                  --team-id <team_…> --project-id <prj_…>
//                                                  (Vercel CLI 69.1.0, from a scratch directory linked to
//                                                  mercurius-projects/mercurius-marketplace-next)
// Saved SQL output:
//   node scripts/phase8-s1-filter.mjs scan < <saved SQL output>
//
// Exit status: 0 printed; 2 refused; 3 identity or secret pattern found (line numbers only, or for
// secret names, counts and pattern kinds only); 4 the version check or the listing command failed.
// Secret names (Q10): only the exact reviewed R5 names are printed. The first line states
// status=complete or status=partial; a partial listing exits 0, and every other entry is withheld and
// counted by class. A secret-name contract refusal (exit 2) prints one metadata line of counts.
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const PINNED = Object.freeze({ supabase: "2.116.0", vercel: "69.1.0" });
// The owner-authorized Vercel target (team slug and project name, as recorded in the Phase 7 O3 and
// M1-B records). The team and project ids are supplied at run time and compared with the local link;
// they are never printed or recorded.
export const VERCEL_TARGET = Object.freeze({ team: "mercurius-projects", project: "mercurius-marketplace-next" });
const TEAM_ID = /^team_[A-Za-z0-9]{1,64}$/;
const PROJECT_ID = /^prj_[A-Za-z0-9]{1,64}$/;
// Vercel CLI 69.1.0 takes its project from these variables instead of the local link (getLinkedProject).
const VERCEL_TARGET_OVERRIDES = ["VERCEL_ORG_ID", "VERCEL_PROJECT_ID", "NOW_ORG_ID", "NOW_PROJECT_ID"];

const NAME = /^[A-Z][A-Z0-9_]*$/;
const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const PROJECT_REF = /^[a-z]{20}$/;
const ENVIRONMENTS = ["production", "preview", "development"];
const FUNCTION_STATUS = ["ACTIVE", "REMOVED", "THROTTLED"]; // Management API enum (FunctionResponse)
const BACKUP_STATUS = ["COMPLETED", "FAILED", "PENDING", "REMOVED", "ARCHIVED", "CANCELLED"]; // V1BackupsResponse
const EARLIEST = Date.UTC(2020, 0, 1); // no plausible project time is earlier; catches seconds read as ms
const SKEW_MS = 5 * 60 * 1000; // a time later than read_at + 5 min is impossible; catches ms read as seconds
const NAMES_ONLY = "names_only=true (a name's presence does not show its value or whether the feature it gates is armed)";
const PATTERNS = {
  email: /[^\s@,"|]+@[^\s@,"|]+\.[a-z]{2,}/i,
  uuid: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i,
  jwt: /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/,
  key: /\b(sk|rk|pk)_(live|test)_[A-Za-z0-9]+|\bre_[A-Za-z0-9]{16,}|\bwhsec_[A-Za-z0-9]+|\bsbp_[A-Za-z0-9]{20,}/,
};
// Upstream failures are reported as one of these classes, never as text.
const ERROR_CLASSES = [
  ["not_linked", /not linked|isn.t linked|supabase link|vercel link|project ref/i],
  ["auth", /unauthori[sz]ed|forbidden|\b40[13]\b|access token|not logged in|log ?in|credentials/i],
  ["not_found", /not found|\b404\b/i],
  ["rate_limited", /rate limit|too many requests|\b429\b/i],
  ["network", /ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|network|dial tcp|TLS|certificate/i],
];

export class Refusal extends Error {
  constructor(code, reason, lines = []) {
    super(reason);
    this.code = code;
    this.lines = lines;
  }
}
const refuse = (reason) => { throw new Refusal(2, reason); };

export function scanHits(text) {
  const hits = [];
  text.split("\n").forEach((line, i) => {
    for (const [name, re] of Object.entries(PATTERNS)) if (re.test(line)) hits.push(`line ${i + 1}: ${name}`);
  });
  return hits;
}

// Names of the identity or secret patterns a string matches (kinds only, never the match).
const scanKinds = (text) => Object.entries(PATTERNS).filter(([, re]) => re.test(text)).map(([kind]) => kind);

// Secret names: the Management API's create-time maximum is 256 characters (JSON Schema maxLength,
// which counts code points).
const NAME_MAX = 256;
const chars = (s) => [...s].length;
const conforms = (name) => NAME.test(name) && chars(name) <= NAME_MAX;
// Q10: the only Supabase Edge secret names this filter prints, exactly as reviewed in the S1 record
// (§3 R5, "Read by function code"): the 14 first reviewed, plus four read through helpers and added
// under TRACE-170 after a source check (STRIPE_WEBHOOK_SECRET, required by stripe-webhook; the three
// MERCURIUS_INVITATION_* settings, read by vendor-invite only for its hosted delivery mode). Sorted in
// code-unit order, as printed. Any other entry, even one matching NAME, is withheld and counted.
// Changing this list changes what the filter may print, so it needs its own review.
export const REVIEWED_SECRET_NAMES = Object.freeze([
  "BETA_ACCESS_CODE", "BETA_TOKEN_SECRET", "JOB_LIFECYCLE_ENABLED", "JOB_WORKER_SECRET", "LOVABLE_API_KEY",
  "MERCURIUS_INVITATION_MODE", "MERCURIUS_INVITATION_PROJECT_REF", "MERCURIUS_INVITATION_SITE_ORIGIN",
  "MERCURIUS_MONEY_MODE", "RESEND_API_KEY", "SITE_URL", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET",
  "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_URL", "TEAM_NOTIFICATION_EMAIL",
  "TEAM_NOTIFICATION_FROM",
]);
const REVIEWED = new Set(REVIEWED_SECRET_NAMES);

// Why a name fails NAME, as character classes only. A name can fall in several categories.
// Nothing derived from the name other than these labels is returned.
export const NAME_CATEGORIES = [
  "empty", "too_long", "leading_digit", "leading_underscore", "lowercase", "whitespace", "hyphen", "dot",
  "other_punctuation", "control", "non_ascii", "unclassified",
];
export function nameCategories(name) {
  const cats = new Set();
  if (name.length === 0) cats.add("empty");
  if (chars(name) > NAME_MAX) cats.add("too_long");
  if (/^[0-9]/.test(name)) cats.add("leading_digit");
  if (/^_/.test(name)) cats.add("leading_underscore");
  if (/[a-z]/.test(name)) cats.add("lowercase");
  if (/ /.test(name)) cats.add("whitespace");
  if (/-/.test(name)) cats.add("hyphen");
  if (/\./.test(name)) cats.add("dot");
  // ASCII punctuation (0x21-0x2F, 0x3A-0x40, 0x5B-0x5E, 0x60, 0x7B-0x7E) other than "-" and ".".
  if (/[\x21-\x2c\x2f\x3a-\x40\x5b-\x5e\x60\x7b-\x7e]/.test(name)) cats.add("other_punctuation");
  if (/[\u0000-\u001f\u007f]/.test(name)) cats.add("control");
  if (/[^\u0000-\u007f]/.test(name)) cats.add("non_ascii");
  if (!cats.size && !conforms(name)) cats.add("unclassified");
  return NAME_CATEGORIES.filter((c) => cats.has(c));
}
// "a:2,b:1" in a fixed order, so the line does not depend on the input's order.
const tally = (labels) => {
  const order = ["unreviewed", ...NAME_CATEGORIES, ...Object.keys(PATTERNS)];
  const counts = new Map();
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  return [...counts].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([l, n]) => `${l}:${n}`).join(",");
};

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function field(obj, key, check, what) {
  if (!isObject(obj) || !Object.hasOwn(obj, key)) refuse(`missing ${what}`);
  if (!check(obj[key])) refuse(`malformed ${what}`);
  return obj[key];
}
const bool = (v) => typeof v === "boolean";
const oneOf = (list) => (v) => typeof v === "string" && list.includes(v);
const str = (re) => (v) => typeof v === "string" && re.test(v);
const int = (v) => Number.isSafeInteger(v);

function parseJson(stdout) {
  // Supabase CLI prints JSON only on stdout with `-o json`; anything before or after it is refused.
  const text = stdout.trim();
  if (!/^[[{]/.test(text)) refuse("output is not a JSON value");
  try {
    return JSON.parse(text);
  } catch {
    return refuse("output is not one JSON value");
  }
}

// ---- Times: explicit formats and units, precise UTC, no guessing ----
// A time is { ns: BigInt nanoseconds since the epoch, iso: UTC text with the source's precision }.
const RFC3339 = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}(?::?\d{2})?)$/;
const pad = (n, w = 2) => String(n).padStart(w, "0");

function isoFromMs(ms, fraction) {
  const d = new Date(ms);
  const base = `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  return `${base}${fraction ? `.${fraction}` : ""}Z`;
}

function checkRange(t, what, nowMs) {
  const ms = Number(t.ns / 1_000_000n);
  if (ms < EARLIEST) refuse(`${what} is before 2020-01-01 (wrong unit or format)`);
  if (ms > nowMs + SKEW_MS) refuse(`${what} is after read_at (wrong unit or format)`);
  return t;
}

// RFC 3339 text with an explicit offset; `T` or a space between date and time; up to 9 fraction
// digits, kept as given. Refused: no offset, a date alone, numbers, impossible calendar values.
export function parseRfc3339(value, what, nowMs) {
  if (typeof value !== "string") refuse(`malformed ${what} (not RFC 3339 text)`);
  const m = RFC3339.exec(value);
  if (!m) refuse(`malformed ${what} (not RFC 3339 with an explicit offset)`);
  const [, y, mo, d, h, mi, s, frac = "", off] = m;
  const [Y, M, D, H, MI, S] = [y, mo, d, h, mi, s].map(Number);
  const daysInMonth = new Date(Date.UTC(Y, M, 0)).getUTCDate();
  if (M < 1 || M > 12 || D < 1 || D > daysInMonth || H > 23 || MI > 59 || S > 59) refuse(`impossible ${what}`);
  let offsetMin = 0;
  if (off !== "Z") {
    const digits = off.slice(1).replace(":", "");
    const oh = Number(digits.slice(0, 2));
    const om = digits.length > 2 ? Number(digits.slice(2)) : 0;
    if (oh > 14 || om > 59) refuse(`impossible ${what} offset`);
    offsetMin = (off[0] === "-" ? -1 : 1) * (oh * 60 + om);
  }
  const secondsMs = Date.UTC(Y, M - 1, D, H, MI, S) - offsetMin * 60_000;
  const ns = BigInt(secondsMs) * 1_000_000n + BigInt(frac.padEnd(9, "0") || "0");
  return checkRange({ ns, iso: isoFromMs(secondsMs, frac) }, what, nowMs);
}

// Integer Unix seconds (no fraction shown) or integer Unix milliseconds (3 digits shown).
export function parseUnix(value, unit, what, nowMs) {
  if (!int(value)) refuse(`malformed ${what} (not an integer of Unix ${unit})`);
  const ms = unit === "seconds" ? value * 1000 : value;
  const t = { ns: BigInt(ms) * 1_000_000n, iso: isoFromMs(ms, unit === "seconds" ? "" : pad(((ms % 1000) + 1000) % 1000, 3)) };
  return checkRange(t, what, nowMs);
}

const hours = (ns) => (Number(ns) / 3.6e12).toFixed(2);
const nowTime = (nowMs) => ({ ns: BigInt(nowMs) * 1_000_000n, iso: new Date(nowMs).toISOString() });

// ---- Vercel CLI 69.1.0 `env ls` output, from its bundled source ----
// stdout: "\n" + table + "\n". The table header is the five dim column titles below, separated by
// at least four spaces, the first indented one space; each row is " " + name + padding, a value
// column (up to 19 characters of a Config value, a System value, or "Hidden" for Secrets: its content
// is never read or printed here), the type,
// the environments ("Production, Preview" plus an optional " (branch)") and "<n><unit> ago".
// stderr: "> Environment Variables found for <team>/<project> [<elapsed>]", or the same starting
// "No Environment Variables found" with nothing on stdout, optionally after a "Vercel CLI" banner.
// <team>/<project> is formatProject(getOrgSlug(org), project.name): it must be VERCEL_TARGET for both
// forms. getOrgSlug falls back to the team id when no slug is known; that is refused too.
const SGR = /\x1b\[[0-9;]*m/g;
const CONTROL = /[\x00-\x08\x0b-\x1f\x7f]/;
const VERCEL_HEADER = /^ name {4,}value {4,}type {4,}environments(?: \(git branch\))? {4,}created *$/;
const VERCEL_BANNER = new RegExp(`^Vercel CLI ${PINNED.vercel.replaceAll(".", "\\.")}(?: \\(native\\))?$`); // seen locally: "(native)"
const VERCEL_STATUS = /^> (No )?Environment Variables found for ([A-Za-z0-9._-]+\/[A-Za-z0-9._-]+) \[(?:\d+ms|\d+[smhd])\]$/;
const ENV_LABEL = "(?:Production|Preview|Development|[a-z0-9][a-z0-9-]*)";
const ENV_CELL = new RegExp(`^${ENV_LABEL}(?:, ${ENV_LABEL})*(?: \\([^()]+\\))? {4,}$`);
const CREATED_CELL = /^(?:\d+(?:ms|s|m|h|d) ago)?$/;

function cleanLines(text, what) {
  const plain = text.replace(SGR, "");
  if (CONTROL.test(plain.replaceAll("\n", ""))) refuse(`${what} contains control characters`);
  return plain.split("\n");
}

export function parseVercelEnvList(stdout, stderr, environment) {
  if (!ENVIRONMENTS.includes(environment)) refuse("environment must be production, preview or development");
  const status = [];
  cleanLines(stderr, "stderr").forEach((raw, i) => {
    const line = raw.trimEnd();
    if (line === "" || VERCEL_BANNER.test(line)) return;
    const m = VERCEL_STATUS.exec(line);
    if (!m) refuse(`stderr line ${i + 1} is not an approved Vercel ${PINNED.vercel} status line`);
    // Checked before stdout is read. The other target is not echoed.
    if (m[2] !== `${VERCEL_TARGET.team}/${VERCEL_TARGET.project}`) {
      refuse(`the listing is not for ${VERCEL_TARGET.team}/${VERCEL_TARGET.project}; nothing from it is shown`);
    }
    status.push(m[1] ? "empty" : "found");
  });
  if (status.length !== 1) refuse(`expected one Vercel status line, found ${status.length}`);
  const out = cleanLines(stdout, "stdout").map((l) => l.trimEnd());
  if (status[0] === "empty") {
    if (out.some((l) => l !== "")) refuse("output after an empty-listing message");
    return ["env=0 (empty listing)", NAMES_ONLY];
  }
  while (out.length && out[0] === "") out.shift();
  while (out.length && out[out.length - 1] === "") out.pop();
  if (!out.length || !VERCEL_HEADER.test(out[0])) refuse("no Vercel 69.1.0 table header");
  const header = out[0];
  const cols = ["name", "value", "type", "environments", "created"].map((c) => header.indexOf(c, 1));
  const [nameAt, valueAt, typeAt, envAt, createdAt] = cols;
  const rows = out.slice(1);
  if (!rows.length) refuse("a found message with no rows");
  const title = environment[0].toUpperCase() + environment.slice(1);
  const names = new Set();
  rows.forEach((line, i) => {
    const at = `row ${i + 1}`;
    const row = line.padEnd(header.length); // an empty last cell was trimmed with its gap
    if (row.slice(0, nameAt) !== " ") refuse(`${at} is not a table row`);
    const nameCell = /^([A-Z][A-Z0-9_]*) {4,}$/.exec(row.slice(nameAt, valueAt));
    if (!nameCell) refuse(`${at} does not start with an environment-variable name and column gap`);
    if (!/ {4,}$/.test(row.slice(valueAt, typeAt))) refuse(`${at} has a malformed value column`); // content never read
    if (!/^(?:Secret|Config|System) {4,}$/.test(row.slice(typeAt, envAt))) refuse(`${at} has a malformed type column`);
    const envCell = row.slice(envAt, createdAt);
    if (!ENV_CELL.test(envCell)) refuse(`${at} has a malformed environments column`);
    if (!envCell.trimEnd().replace(/ \([^()]+\)$/, "").split(", ").includes(title)) refuse(`${at} is not in the requested environment`);
    if (!CREATED_CELL.test(row.slice(createdAt).trim())) refuse(`${at} has a malformed created column`);
    names.add(nameCell[1]);
  });
  return [...[...names].sort(), NAMES_ONLY];
}

// ---- Vercel local link, checked before any Vercel command runs ----
// Vercel CLI 69.1.0 reads <cwd>/.vercel/project.json ({projectId, orgId, projectName?, settings?};
// `vercel link` writes projectName). It moves to an ancestor "project root" (one holding .vercel,
// vercel.json, vercel.toml or .git) in some configurations, and a vercel.json in the directory can
// set a scope. So the directory must hold only .vercel, no ancestor may hold any of those, and the
// link must name the authorized team id, project id and project name. Refusals never echo a value.
const LINK_FIELDS = ["projectId", "orgId", "projectName", "settings"];
const ROOT_MARKERS = [".vercel", "vercel.json", "vercel.toml", ".git", ".now"];

export function checkVercelLink(cwd, { teamId, projectId }, env = process.env) {
  const set = VERCEL_TARGET_OVERRIDES.filter((k) => (env[k] ?? "") !== "");
  if (set.length) refuse(`${set.join(", ")} set in the environment would override the local link; unset ${set.length > 1 ? "them" : "it"}`);
  const dir = resolve(cwd);
  const kind = (p) => { try { return lstatSync(p); } catch { return null; } };
  const list = (p) => { try { return readdirSync(p); } catch { return refuse("the scratch directory or its .vercel cannot be read"); } };
  const top = list(dir).sort();
  if (top.length !== 1 || top[0] !== ".vercel") refuse("the scratch directory must contain only .vercel");
  if (!kind(join(dir, ".vercel"))?.isDirectory()) refuse(".vercel must be a directory, not a link");
  const inner = list(join(dir, ".vercel"));
  if (!inner.includes("project.json") || inner.some((f) => !["project.json", "README.txt"].includes(f))) {
    refuse(".vercel must contain project.json and at most README.txt");
  }
  const file = kind(join(dir, ".vercel", "project.json"));
  if (!file?.isFile() || file.size > 4096) refuse(".vercel/project.json must be a small regular file");
  for (let up = dirname(dir); ; up = dirname(up)) {
    if (ROOT_MARKERS.some((m) => kind(join(up, m)))) refuse("an ancestor directory holds .vercel, vercel.json, vercel.toml, .now or .git; use a scratch directory outside any project");
    if (dirname(up) === up) break;
  }
  let link;
  try { link = JSON.parse(readFileSync(join(dir, ".vercel", "project.json"), "utf8")); } catch { refuse(".vercel/project.json is not JSON"); }
  if (!link || typeof link !== "object" || Array.isArray(link)) refuse(".vercel/project.json is not an object");
  if (Object.keys(link).some((k) => !LINK_FIELDS.includes(k))) refuse(".vercel/project.json has an unexpected field");
  if (link.orgId !== teamId) refuse("the local link's team id is not the authorized team id");
  if (link.projectId !== projectId) refuse("the local link's project id is not the authorized project id");
  if (link.projectName !== VERCEL_TARGET.project) refuse(`the local link's project name is not ${VERCEL_TARGET.project}`);
}

// ---- Modes ----
export const parsers = {
  functions({ stdout }, { now }) {
    const list = parseJson(stdout);
    if (!Array.isArray(list)) refuse("expected a JSON array of functions");
    const rows = list.map((f, i) => {
      const at = `function ${i + 1}`;
      const slug = field(f, "slug", str(SLUG), `${at} slug`);
      const status = field(f, "status", oneOf(FUNCTION_STATUS), `${at} status`);
      const version = field(f, "version", (v) => int(v) && v >= 0, `${at} version`);
      const verifyJwt = field(f, "verify_jwt", bool, `${at} verify_jwt`);
      const updated = parseUnix(field(f, "updated_at", int, `${at} updated_at`), "milliseconds", `${at} updated_at`, now);
      return `${slug} ${status} v${version} verify_jwt=${verifyJwt} updated=${updated.iso}`;
    });
    return rows.length ? rows.sort() : ["functions=0 (empty listing)"];
  },

  "secret-names"({ stdout }) {
    // The value column is a digest of the secret; it is never read or printed.
    // Supabase CLI 2.116.0 prints the Management API's SecretResponse array sorted by name. Its
    // contract types `name` as any string (create-time rules: at most 256 characters, no SUPABASE_
    // prefix), which is wider than what this filter prints (Q10). In order:
    //   1. structure, per entry: an object with a string `value` (presence only) and a string `name`;
    //   2. every name is scanned for identity and key patterns: a hit stops the read (exit 3);
    //   3. every name must be inside the contract (at most 256 characters) and unique, or the whole
    //      listing is refused (exit 2);
    //   4. only names in REVIEWED_SECRET_NAMES are printed. Every other entry is withheld: counted as
    //      `unreviewed` if it matches NAME, otherwise by its character classes. The first line states
    //      status=complete or status=partial (some entry withheld); both exit 0.
    // No withheld name, no value or digest, and no position in the sorted list is ever printed.
    const list = parseJson(stdout);
    if (!Array.isArray(list)) refuse("expected a JSON array of secrets");
    const names = list.map((s, i) => {
      field(s, "value", (v) => typeof v === "string", `secret ${i + 1} value field`); // presence only
      return field(s, "name", (v) => typeof v === "string", `secret ${i + 1} name (not a string)`);
    });
    const scanned = names.map(scanKinds).filter((kinds) => kinds.length);
    if (scanned.length) {
      throw new Refusal(3, "STOP: identity or secret pattern found in a secret name; do not show or record this output", [
        `name_scan: entries_hit=${scanned.length} entries=${names.length} kinds=${tally(scanned.flat())}`,
      ]);
    }
    const overLong = names.filter((n) => chars(n) > NAME_MAX).length;
    if (overLong) {
      throw new Refusal(2, `a secret name is outside Supabase CLI ${PINNED.supabase}'s contract (over ${NAME_MAX} characters); no name was printed`, [
        `name_contract: over_${NAME_MAX}=${overLong} entries=${names.length}`,
      ]);
    }
    const repeats = names.length - new Set(names).size;
    if (repeats) {
      throw new Refusal(2, "secret names are not unique; no name was printed", [
        `name_contract: repeated_entries=${repeats} entries=${names.length}`,
      ]);
    }
    const printed = names.filter((n) => REVIEWED.has(n)).sort();
    const withheld = names.filter((n) => !REVIEWED.has(n)).map((n) => (conforms(n) ? ["unreviewed"] : nameCategories(n)));
    const status = withheld.length ? "partial" : "complete";
    return [
      `listing: status=${status} printed=${printed.length} withheld=${withheld.length} entries=${names.length} reviewed_names=${REVIEWED.size}${names.length ? "" : " (empty listing)"}`,
      ...(withheld.length
        ? [`withheld: categories=${tally(withheld.flat())} (counted only; no withheld name, value, digest or position is printed)`]
        : []),
      ...printed,
      NAMES_ONLY,
    ];
  },

  backups({ stdout }, { now }) {
    // Units: inserted_at is RFC 3339 text with an offset; physical-window bounds are integer Unix seconds.
    const b = parseJson(stdout);
    if (!isObject(b)) refuse("expected a backups object");
    const region = field(b, "region", str(/^[a-z0-9-]+$/), "region");
    const pitr = field(b, "pitr_enabled", bool, "pitr_enabled");
    const walg = field(b, "walg_enabled", bool, "walg_enabled");
    const list = field(b, "backups", Array.isArray, "backups[]");
    const window = field(b, "physical_backup_data", isObject, "physical_backup_data");
    const items = list.map((item, i) => {
      const at = `backup ${i + 1}`;
      field(item, "id", int, `${at} id`); // validated, never printed
      return {
        time: parseRfc3339(field(item, "inserted_at", (v) => typeof v === "string", `${at} inserted_at`), `${at} inserted_at`, now),
        status: field(item, "status", oneOf(BACKUP_STATUS), `${at} status`),
        kind: field(item, "is_physical_backup", bool, `${at} is_physical_backup`) ? "physical" : "logical",
      };
    }).sort((x, y) => (x.time.ns < y.time.ns ? -1 : x.time.ns > y.time.ns ? 1 : 0));

    const bound = (key) => {
      if (!Object.hasOwn(window, key) || window[key] === null) return null;
      return parseUnix(window[key], "seconds", `physical_backup_data.${key}`, now);
    };
    const earliest = bound("earliest_physical_backup_date_unix");
    const latest = bound("latest_physical_backup_date_unix");
    if ((earliest === null) !== (latest === null)) refuse("physical window has one bound without the other");
    if (pitr && earliest === null) refuse("pitr_enabled=true without a physical window");
    if (earliest && earliest.ns > latest.ns) refuse("physical window starts after it ends");

    const read = nowTime(now);
    const counts = {};
    for (const x of items) counts[`${x.status}:${x.kind}`] = (counts[`${x.status}:${x.kind}`] ?? 0) + 1;
    const completed = items.filter((x) => x.status === "COMPLETED");
    const last = completed.at(-1);
    let maxGap = 0n;
    completed.forEach((x, i) => { if (i > 0 && x.time.ns - completed[i - 1].time.ns > maxGap) maxGap = x.time.ns - completed[i - 1].time.ns; });
    if (last && read.ns - last.time.ns > maxGap) maxGap = read.ns - last.time.ns;
    return [
      `read_at=${read.iso}`,
      `capability: region=${region} pitr_enabled=${pitr} walg_enabled=${walg}`,
      items.length
        ? `listing: backups=${items.length} ${Object.entries(counts).sort().map(([k, n]) => `${k}=${n}`).join(" ")}`
        : "listing: backups=0 (empty listing)",
      ...items.map((x) => `backup ${x.time.iso} ${x.status} ${x.kind}`),
      last
        ? `freshness: latest_completed=${last.time.iso} age_hours=${hours(read.ns - last.time.ns)} not_completed_in_listing=${items.length - completed.length}`
        : `freshness: latest_completed=none not_completed_in_listing=${items.length}`,
      completed.length
        ? `coverage: completed_span=${completed[0].time.iso}..${last.time.iso} max_gap_hours=${hours(maxGap)} (including latest to read_at)`
        : "coverage: completed_span=none",
      earliest
        ? `coverage: physical_window=${earliest.iso}..${latest.iso} span_hours=${hours(latest.ns - earliest.ns)} end_lag_hours=${hours(read.ns - latest.ns)}`
        : "coverage: physical_window=absent",
      "coverage: database only (Storage objects, Edge secrets and Vercel environment are not in database backups)",
      "drill: not observable from a listing; RPO 24 h is not demonstrated by this read (F-3)",
    ];
  },

  scan({ stdout }) {
    // For saved SQL output: report line numbers only, never the matching text.
    const hits = scanHits(stdout);
    if (hits.length) throw new Refusal(3, "STOP: identity or secret pattern found; do not show or record this output", hits);
    return [`clean: ${stdout.split("\n").filter(Boolean).length} lines, no email, uuid, JWT or key pattern`];
  },
};
parsers["env-names"] = ({ stdout, stderr }, { environment }) => parseVercelEnvList(stdout, stderr, environment);

// ---- Pinned commands ----
const npx = (pkg, version, args) => ({ cmd: "npx", args: ["-y", `${pkg}@${version}`, ...args] });
export const COMMANDS = {
  functions: ({ projectRef }) => npx("supabase", PINNED.supabase, ["functions", "list", "--project-ref", projectRef, "-o", "json", "--agent", "no"]),
  "secret-names": ({ projectRef }) => npx("supabase", PINNED.supabase, ["secrets", "list", "--project-ref", projectRef, "-o", "json", "--agent", "no"]),
  backups: ({ projectRef }) => npx("supabase", PINNED.supabase, ["backups", "list", "--project-ref", projectRef, "-o", "json", "--agent", "no"]),
  "env-names": ({ environment }) => npx("vercel", PINNED.vercel, ["env", "ls", "--environment", environment]),
};
const PACKAGE = { functions: "supabase", "secret-names": "supabase", backups: "supabase", "env-names": "vercel" };
// Environment additions only: no colour, update notice, "next steps" guidance or CLI telemetry.
const CHILD_ENV = {
  NO_COLOR: "1", FORCE_COLOR: "0", NO_UPDATE_NOTIFIER: "1", VERCEL_GUIDANCE_DISABLED: "1",
  VERCEL_TELEMETRY_DISABLED: "1", DO_NOT_TRACK: "1",
};

export function failureMetadata(r, step) {
  const stderr = r.stderr ?? "";
  const why = r.error ? `could_not_run=${r.error.code ?? "error"}` : r.signal ? `signal=${r.signal}` : `exit=${r.status}`;
  const cls = r.error ? "spawn" : (ERROR_CLASSES.find(([, re]) => re.test(stderr))?.[0] ?? "unclassified");
  return new Refusal(4, `${step} failed`, [
    `${step}: ${why} stdout_bytes=${Buffer.byteLength(r.stdout ?? "")} stderr_lines=${stderr.split("\n").filter((l) => l.trim()).length} error_class=${cls}`,
  ]);
}

export function parseArgs(mode, argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 2) {
    const [key, value] = [argv[i], argv[i + 1]];
    if (key === "--project-ref" && PACKAGE[mode] === "supabase" && PROJECT_REF.test(value ?? "")) opts.projectRef = value;
    else if (key === "--environment" && mode === "env-names" && ENVIRONMENTS.includes(value)) opts.environment = value;
    else if (key === "--team-id" && mode === "env-names" && TEAM_ID.test(value ?? "")) opts.teamId = value;
    else if (key === "--project-id" && mode === "env-names" && PROJECT_ID.test(value ?? "")) opts.projectId = value;
    else refuse(`unexpected or malformed argument at position ${i + 1}`);
  }
  if (PACKAGE[mode] === "supabase" && !opts.projectRef) refuse("--project-ref <20 lower-case letters> is required");
  if (mode === "env-names" && !opts.environment) refuse("--environment production|preview|development is required");
  if (mode === "env-names" && (!opts.teamId || !opts.projectId)) refuse("--team-id team_… and --project-id prj_… are required");
  return opts;
}

// Runs the Vercel link check (env-names), the version check, the listing, then the parser.
// `spawn`, `cwd`, `env` and `now` are injectable for tests.
export function execute(mode, opts, { spawn = spawnSync, now = Date.now, cwd = process.cwd(), env = process.env } = {}) {
  if (mode === "env-names") checkVercelLink(cwd, opts, env);
  const childEnv = { ...env, ...CHILD_ENV };
  for (const k of VERCEL_TARGET_OVERRIDES) delete childEnv[k];
  const run = ({ cmd, args }) => spawn(cmd, args, {
    cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 300_000,
    stdio: ["ignore", "pipe", "pipe"], env: childEnv,
  });
  const pkg = PACKAGE[mode];
  const version = run(npx(pkg, PINNED[pkg], ["--version"]));
  if (version.error || version.status !== 0) throw failureMetadata(version, "version check");
  const reported = (version.stdout ?? "").trim().split("\n").at(-1)?.trim().replace(/^v/, "");
  if (reported !== PINNED[pkg]) refuse(`version check: ${pkg} did not report ${PINNED[pkg]}`);
  const r = run(COMMANDS[mode](opts));
  if (r.error || r.status !== 0) throw failureMetadata(r, "listing");
  return parsers[mode]({ stdout: r.stdout ?? "", stderr: r.stderr ?? "" }, { ...opts, now: now() });
}

export function main(argv, { stdin = () => readFileSync(0, "utf8"), ...deps } = {}) {
  const [mode, ...rest] = argv;
  if (mode === "scan") {
    if (rest.length) refuse("scan takes no arguments; it reads saved output on stdin");
    const text = stdin();
    if (text.trim() === "") refuse("empty input");
    return parsers.scan({ stdout: text });
  }
  if (!Object.hasOwn(COMMANDS, mode ?? "")) refuse(`unknown mode; use ${[...Object.keys(COMMANDS), "scan"].join(", ")}`);
  return execute(mode, parseArgs(mode, rest), deps);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.stdout.write(`${main(process.argv.slice(2)).join("\n")}\n`);
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    if (e.lines.length) process.stdout.write(`${e.lines.join("\n")}\n`);
    process.stderr.write(`phase8-s1-filter: ${e.message}; nothing from the command's output was printed\n`);
    process.exit(e.code);
  }
}
