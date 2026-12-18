#!/usr/bin/env node
// TRACE-170, Phase 8 S3 evidence E-3: fail-closed check of the output of
// scripts/phase8-s3-e3-url-origins.sql (Supabase CLI `db query -o csv`), before anyone reads it.
//
//   node scripts/phase8-s3-e3-check.mjs --project-ref <linked project ref> < <saved CSV>
//   node scripts/phase8-s3-e3-check.mjs --query-failed <exit status> < <saved stderr>
//
// First form, only after the query exited 0: it reads the saved output on stdin and either prints it, with
// every Supabase project reference replaced by `<ref>` (the linked project) or `<other-supabase-ref-N>`, or
// refuses (exit 2) with the name of the failed check only: never a value, a line number or a line count.
// The SQL is the first guard; this is the second.
//
// Second form, only after the query exited non-zero: it reads the query's saved stderr and prints the exit
// status and one error class from a fixed list (exit 3), never the error text.
//
// It also exports a JavaScript reference model of the SQL's rules (`classify`) and the app's video
// classification (`appEmbedsVideo`), which the tests compare with the browser URL parser and with the SQL
// itself (scripts/phase8-s3-e3-synthetic-check.mjs).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const HEADER = "field,directive,kind,value,count";

/** Field, CSP directive; the output order (collate "C"). */
export const FIELDS = [
  ["contractor_gallery.image_url", "img-src"],
  ["contractors.logo_url", "img-src"],
  ["contractors.video_url", "media-src"],
  ["job_photos.photo_url", "img-src"],
];

/** Rejection labels in the order the SQL tests them (first match wins). */
export const LABELS = [
  "blank", "control_char", "scheme_relative", "relative", "scheme_data", "scheme_blob",
  "scheme_other", "nonstandard_slashes", "userinfo", "host_invalid", "port_invalid",
];

/**
 * Labels that, for direct video only, the deployed policy blocks: there is no `media-src`, so `<video src>`
 * falls back to `default-src 'self'`, which names no scheme. (`img-src` lists `data:` and `blob:`.)
 */
export const VIDEO_OUTSIDE_POLICY = new Set(["scheme_data", "scheme_blob"]);

/** Labels whose values may name a host that the output therefore does not show. */
export const HIDES_ORIGIN = new Set([
  "scheme_relative", "nonstandard_slashes", "userinfo", "host_invalid", "port_invalid", "control_char",
]);

export const MAX_ORIGINS_PER_FIELD = 200;

const DNS = /^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/;
const NUMERIC_LAST_LABEL = /(^|\.)(0x[0-9a-f]*|[0-9]+)$/;
const OCTET = "(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])";
const IPV4 = new RegExp(`^(${OCTET}\\.){3}${OCTET}$`);

function hostOk(host) {
  return DNS.test(host) && host.length <= 253 && (!NUMERIC_LAST_LABEL.test(host.toLowerCase()) || IPV4.test(host));
}

function portOk(port) {
  return /^[1-9][0-9]{0,4}$/.test(port) && Number(port) <= 65535;
}

/** The app's ProviderVideo choice (ProfileBusinessFacts.tsx): true when it embeds, false when <video src>. */
export const APP_YOUTUBE = /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]+)/;
export const APP_VIMEO = /vimeo\.com\/(\d+)/;
export function appEmbedsVideo(url) {
  return APP_YOUTUBE.test(url) || APP_VIMEO.test(url);
}

/**
 * Reference model of the SQL for one stored value: `{ origin }`, `{ reason }`, or `{ embedded: true }` for a
 * video the app embeds (not read by the SQL), or `null` for SQL NULL (not read).
 */
export function classify(field, raw) {
  if (raw === null || raw === undefined) return null;
  if (field === "contractors.video_url" && appEmbedsVideo(raw)) return { embedded: true };
  const v = raw.replace(/^[\x01-\x20]+|[\x01-\x20]+$/g, "");
  const schemeMatch = /^([A-Za-z][A-Za-z0-9+.-]*):/.exec(v);
  const scheme = schemeMatch ? schemeMatch[1].toLowerCase() : null;
  if (v === "") return { reason: "blank" };
  if (/[\x01-\x1f\x7f]/.test(v)) return { reason: "control_char" };
  if (scheme === null) return { reason: /^[/\\]{2}/.test(v) ? "scheme_relative" : "relative" };
  if (scheme === "data") return { reason: "scheme_data" };
  if (scheme === "blob") return { reason: "scheme_blob" };
  if (scheme !== "http" && scheme !== "https") return { reason: "scheme_other" };
  const rest = v.slice(scheme.length + 1);
  if (!/^\/\/[^/\\]/.test(rest)) return { reason: "nonstandard_slashes" };
  const auth = /^\/\/([^/?#\\]*)/.exec(rest)[1];
  if (auth.includes("@")) return { reason: "userinfo" };
  const colon = auth.indexOf(":");
  const host = colon >= 0 ? auth.slice(0, colon) : auth;
  const port = colon >= 0 ? auth.slice(colon + 1) : null;
  if (!hostOk(host)) return { reason: "host_invalid" };
  if (port !== null && !portOk(port)) return { reason: "port_invalid" };
  const defaultPort = (scheme === "https" && port === "443") || (scheme === "http" && port === "80");
  return { origin: `${scheme}://${host.toLowerCase()}${port === null || defaultPort ? "" : `:${port}`}` };
}

const C = (a, b) => (a < b ? -1 : a > b ? 1 : 0); // code-unit order, as collate "C" for ASCII

/** The CSV the SQL should print for these stored values: [{ field, raw }]. */
export function expectedCsv(rows) {
  const origins = new Map(FIELDS.map(([f]) => [f, new Set()]));
  const counts = new Map(FIELDS.map(([f]) => [f, new Map(LABELS.map((l) => [l, 0]))]));
  for (const { field, raw } of rows) {
    const result = classify(field, raw);
    if (!result || result.embedded) continue;
    if (result.origin) origins.get(field).add(result.origin);
    else counts.get(field).set(result.reason, counts.get(field).get(result.reason) + 1);
  }
  const out = [];
  for (const [field, directive] of FIELDS) {
    for (const origin of origins.get(field)) out.push([field, directive, "origin", origin, "-"]);
    for (const label of LABELS) out.push([field, directive, "rejected", label, String(counts.get(field).get(label))]);
  }
  out.sort((a, b) => C(a[0], b[0]) || C(a[2], b[2]) || C(a[3], b[3]));
  return [HEADER, ...out.map((r) => r.join(","))].join("\n") + "\n";
}

export class Refusal extends Error {}

const ORIGIN = /^(https?):\/\/([a-z0-9.-]+)(?::([0-9]+))?$/;

function checkOrigin(value) {
  const m = ORIGIN.exec(value);
  if (!m) return false;
  const [, scheme, host, port] = m;
  if (!hostOk(host)) return false;
  if (port === undefined) return true;
  if (!portOk(port)) return false;
  return !((scheme === "https" && port === "443") || (scheme === "http" && port === "80"));
}

/**
 * Validate the saved output. Returns the data rows as arrays; throws Refusal with a message that names the
 * check, the line count and at most a line number.
 */
export function checkOutput(text) {
  const lines = text.split("\n");
  if (lines.at(-1) === "") lines.pop();
  const n = lines.length;
  // A refusal names the check only: the error class is the evidence, never a line, a count or a value.
  const refuse = (check) => { throw new Refusal(`refused: ${check}`); };
  if (n === 0) refuse("empty output");
  if (lines.some((l) => l.includes("\r"))) refuse("carriage return");
  if (lines[0] !== HEADER) refuse("header");
  const directive = new Map(FIELDS);
  const rows = [];
  for (let i = 1; i < n; i += 1) {
    const line = lines[i];
    if (!/^[\x21-\x7e]+$/.test(line) || line.includes('"')) refuse("characters outside printable ASCII, or quoting");
    const cells = line.split(",");
    if (cells.length !== 5) refuse("column count");
    const [field, dir, kind, value, count] = cells;
    if (!directive.has(field) || directive.get(field) !== dir) refuse("field or directive");
    if (kind === "origin") {
      if (count !== "-" || !checkOrigin(value)) refuse("origin row");
    } else if (kind === "rejected") {
      if (!LABELS.includes(value) || !/^(0|[1-9][0-9]{0,9})$/.test(count)) refuse("rejected row");
    } else refuse("kind");
    if (rows.length) {
      const p = rows.at(-1);
      if ((C(p[0], field) || C(p[2], kind) || C(p[3], value)) >= 0) refuse("order or duplicate");
    }
    rows.push(cells);
  }
  for (const [field] of FIELDS) {
    const mine = rows.filter((r) => r[0] === field);
    if (mine.filter((r) => r[2] === "rejected").length !== LABELS.length) refuse(`rejected rows for ${field}`);
    if (mine.filter((r) => r[2] === "origin").length > MAX_ORIGINS_PER_FIELD) refuse(`more than ${MAX_ORIGINS_PER_FIELD} origins for ${field}`);
  }
  return rows;
}

// Any host under supabase.co or supabase.in, with its port: `<ref>.supabase.co`, `<ref>.storage.supabase.co`,
// `<ref>.functions.supabase.co`, `<ref>.supabase.in`, ... The first label is the project reference; any other
// label shaped like one (20 lower-case letters) is treated the same way. The service labels and port stay.
const SUPABASE_HOST = /^(https?:\/\/)((?:[a-z0-9-]+\.)+)(supabase\.(?:co|in))((?::[0-9]+)?)$/;
const REF_SHAPED = /^[a-z]{20}$/;

function supabaseHost(row) {
  const m = row[2] === "origin" && SUPABASE_HOST.exec(row[3]);
  if (!m) return null;
  const labels = m[2].slice(0, -1).split(".");
  return { scheme: m[1], labels, isRef: labels.map((l, i) => i === 0 || REF_SHAPED.test(l)), suffix: m[3], port: m[4] };
}

/**
 * Replace Supabase project references: the linked project becomes `<ref>`, any other `<other-supabase-ref-N>`,
 * numbered in code-unit order of the reference, so one project has one alias in every host form and field.
 * Refuses if the linked reference still appears anywhere afterwards.
 */
export function redact(rows, projectRef) {
  const others = [...new Set(rows.flatMap((r) => {
    const h = supabaseHost(r);
    return h ? h.labels.filter((l, i) => h.isRef[i] && l !== projectRef) : [];
  }))].sort(C);
  const alias = (label) => (label === projectRef ? "<ref>" : `<other-supabase-ref-${others.indexOf(label) + 1}>`);
  const out = rows.map((r) => {
    const h = supabaseHost(r);
    if (!h) return r;
    const host = h.labels.map((l, i) => (h.isRef[i] ? alias(l) : l)).join(".");
    return [r[0], r[1], r[2], `${h.scheme}${host}.${h.suffix}${h.port}`, r[4]];
  });
  if (out.some((r) => r[3].includes(projectRef))) throw new Refusal("refused: linked project reference outside a Supabase host");
  return out;
}

/** Error classes for a failed query, first match wins. Only the class name is ever printed. */
export const ERROR_CLASSES = [
  ["no_stderr", (t) => t.trim() === ""],
  ["auth", /unauthori[sz]ed|\b401\b|access token|not logged in|invalid api key/i],
  ["forbidden", /\b403\b|forbidden/i],
  ["not_linked", /project ref|not linked|supabase link/i],
  ["rate_limited", /\b429\b|too many requests|rate limit/i],
  ["timeout", /timed? ?out|deadline exceeded|canceling statement/i],
  ["network", /no such host|connection refused|connection reset|dial tcp|\btls\b|\beof\b|network is unreachable/i],
  ["permission", /permission denied|insufficient privilege|42501/i],
  ["sql", /\bERROR:|SQLSTATE|syntax error|does not exist/i],
  ["server", /\b50[0-4]\b|internal server error|bad gateway|service unavailable/i],
];

export function errorClass(stderr) {
  const hit = ERROR_CLASSES.find(([, test]) => (typeof test === "function" ? test(stderr) : test.test(stderr)));
  return hit ? hit[0] : "unrecognized";
}

const USAGE = "refused: usage: --project-ref <20 lower-case letters> < saved CSV, or --query-failed <exit status 1-255> < saved stderr";

export function main(argv, stdinText) {
  if (argv[0] === "--query-failed") {
    const status = argv[1];
    if (argv.length !== 2 || !/^[1-9][0-9]{0,2}$/.test(status ?? "") || Number(status) > 255) throw new Refusal(USAGE);
    return `query failed: exit=${status} class=${errorClass(stdinText)}\n`;
  }
  const projectRef = argv[0] === "--project-ref" ? argv[1] : undefined;
  if (argv.length !== 2 || !projectRef || !/^[a-z]{20}$/.test(projectRef)) throw new Refusal(USAGE);
  const rows = redact(checkOutput(stdinText), projectRef);
  const sum = (mine, keep) => mine.filter((r) => r[2] === "rejected" && keep(r[3])).reduce((s, r) => s + Number(r[4]), 0);
  const summary = FIELDS.map(([field]) => {
    const mine = rows.filter((r) => r[0] === field);
    const line = `${field}: origins=${mine.filter((r) => r[2] === "origin").length} rejected=${sum(mine, () => true)} may_hide_origin=${sum(mine, (l) => HIDES_ORIGIN.has(l))}`;
    return field === "contractors.video_url" ? `${line} data_or_blob_outside_policy=${sum(mine, (l) => VIDEO_OUTSIDE_POLICY.has(l))}` : line;
  });
  return [HEADER, ...rows.map((r) => r.join(",")), "# check passed", ...summary.map((s) => `# ${s}`)].join("\n") + "\n";
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    process.stdout.write(main(process.argv.slice(2), readFileSync(0, "utf8")));
    if (process.argv[2] === "--query-failed") process.exitCode = 3;
  } catch (error) {
    process.stderr.write(`${error instanceof Refusal ? error.message : "refused: internal error"}\n`);
    process.exit(2);
  }
}
