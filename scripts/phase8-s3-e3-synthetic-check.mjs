#!/usr/bin/env node
// TRACE-170, Phase 8 S3 evidence E-3: run scripts/phase8-s3-e3-url-origins.sql against synthetic rows in a
// throwaway Postgres container, with the same CLI and output option as the hosted run (Supabase CLI 2.116.0
// `db query -o csv`) but over a direct connection (`--db-url`); the hosted run (`--linked`) goes through the
// Management API instead. Compare the output byte for byte with the reference model in
// scripts/phase8-s3-e3-check.mjs.
//
//   node scripts/phase8-s3-e3-synthetic-check.mjs
//
// It starts its own container (docker run --rm, bound to 127.0.0.1 on a free port), creates only the three
// tables and four columns the query reads, loads synthetic values, sets the database read-only, runs the query,
// and removes the container. It never connects to a linked project or any other database.
// Environment: E3_PG_IMAGE (default the image of supabase/.temp/postgres-version, 17.6.1.155), E3_FUZZ (default 600 values per field),
// E3_SQL_FILE (a mutated copy of the query, for mutation checks only).
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FIELDS, Refusal, checkOutput, expectedCsv, main as checkMain } from "./phase8-s3-e3-check.mjs";
import { FIXTURES, FORBIDDEN_IN_OUTPUT, OTHER_REFS, SYNTHETIC_REF } from "./phase8-s3-e3-fixtures.mjs";

const IMAGE = process.env.E3_PG_IMAGE ?? "public.ecr.aws/supabase/postgres:17.6.1.155";
const CONTAINER = "mm-phase8-s3-e3-synthetic";
const PASSWORD = "synthetic-only";
const SQL_FILE = process.env.E3_SQL_FILE ?? fileURLToPath(new URL("./phase8-s3-e3-url-origins.sql", import.meta.url)); // override only for mutation checks
const SUPABASE = fileURLToPath(new URL("../node_modules/.bin/supabase", import.meta.url));
const FUZZ = Number(process.env.E3_FUZZ ?? 600);

const run = (cmd, args, input) => {
  const r = spawnSync(cmd, args, { input, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return { code: r.status, out: r.stdout ?? "", err: r.stderr ?? "" };
};
const psql = (sql) => run("docker", ["exec", "-i", "-e", `PGPASSWORD=${PASSWORD}`, CONTAINER, "psql", "-v", "ON_ERROR_STOP=1", "-qAtX", "-U", "postgres", "-h", "127.0.0.1", "-d", "postgres"], sql);
const fail = (message) => { throw new Error(message); };

// Seeded generator (mulberry32) of URL-like strings built from tricky parts, for a SQL-versus-model comparison.
function fuzzValues(seed, count, video) {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (xs) => xs[Math.floor(rnd() * xs.length)];
  const pad = ["", "", " ", "\t", "\n ", "\x01", " \x1f"];
  const scheme = ["https://", "https://", "http://", "HTTPS://", "HtTp://", "ftp://", "data:", "blob:", "javascript:", "//", "\\\\", "/\\", "https:/", "https:", "https:///", "https:\\\\", "", "é:", "a+b.c-d:"];
  const user = ["", "", "", "u@", "u:p@", "@", ":@"];
  const host = ["example.com", "EXAMPLE.org", "a-b.example", "xn--bcher-kva.example", "ex_ample.com", "1.2.3.4", "198.51.100.255", "1.2.3.04", "256.1.1.1", "0x10", "1234", "1.2.3", "a.1", "exa mple.com", "bücher.example", "%41.example", "[::1]", "", "example.com.", "-bad.example", "bad-.example", `${"a".repeat(63)}.example`, `${"a".repeat(64)}.example`, "x.y", "abKc.example", "youtube.com", "www.youtube.com", "youtu.be", "vimeo.com", "player.vimeo.com", `${SYNTHETIC_REF}.supabase.co`];
  const port = ["", "", "", ":443", ":80", ":8080", ":", ":0", ":065", ":65535", ":65536", ":1:2", ":abc", ":99999"];
  const tail = ["", "/", "/p.png", "?q=1", "#f", "\\p", "/watch?v=abc", "/embed/x_y-1", "/123", "/video/9", "/é", "/٣", "?v=1&youtu.be/x", "/a b.png", "/a\tb"];
  return Array.from({ length: count }, () => {
    let v = pick(pad) + pick(scheme) + pick(user) + pick(host) + pick(port) + pick(tail) + pick(pad);
    if (video && rnd() < 0.15) v = pick(["", "x ", "https://e.example/?u="]) + pick(["youtube.com/watch?v=", "youtube.com/embed/", "youtu.be/", "vimeo.com/"]) + pick(["", "a", "-", "_", "9", "é", "٣"]);
    return v;
  });
}

const hex = (s) => Buffer.from(s, "utf8").toString("hex");
const literal = (raw) => (raw === null ? "null" : `convert_from(decode('${hex(raw)}', 'hex'), 'UTF8')`);
const TABLE = { "contractors.logo_url": ["contractors", "logo_url"], "contractors.video_url": ["contractors", "video_url"], "contractor_gallery.image_url": ["contractor_gallery", "image_url"], "job_photos.photo_url": ["job_photos", "photo_url"] };

function load(rows) {
  const inserts = rows.map(({ field, raw }) => { const [t, c] = TABLE[field]; return `insert into public.${t} (${c}) values (${literal(raw)});`; });
  const r = psql(["set default_transaction_read_only = off;", "alter database postgres set default_transaction_read_only = off;", "begin;",
    "truncate public.contractors, public.contractor_gallery, public.job_photos;", ...inserts, "commit;",
    "alter database postgres set default_transaction_read_only = on;"].join("\n"));
  if (r.code !== 0) fail(`load failed: ${r.err.trim()}`);
  const ro = psql("show default_transaction_read_only;");
  if (ro.out.trim() !== "on") fail("database is not read-only for new sessions");
}

function query() {
  const url = `postgresql://postgres:${PASSWORD}@127.0.0.1:${port}/postgres?sslmode=disable`;
  const r = run(SUPABASE, ["db", "query", "--db-url", url, "-o", "csv", "-f", SQL_FILE]);
  if (r.code !== 0) fail(`query exit ${r.code}: ${r.err.trim().split("\n").filter((l) => !/new version|update/i.test(l)).join(" | ")}`);
  return r.out;
}

function compare(name, rows, extra = () => {}) {
  load(rows);
  const actual = query();
  const expected = expectedCsv(rows);
  if (actual !== expected) {
    const a = actual.split("\n"), e = expected.split("\n");
    const diff = [...a.filter((l) => !e.includes(l)).map((l) => `  sql only:   ${JSON.stringify(l)}`), ...e.filter((l) => !a.includes(l)).map((l) => `  model only: ${JSON.stringify(l)}`)];
    fail(`${name}: SQL output differs from the model\n${diff.slice(0, 40).join("\n")}`);
  }
  checkOutput(actual);
  extra(actual);
  const lines = actual.trimEnd().split("\n").length - 1;
  const origins = actual.split("\n").filter((l) => l.includes(",origin,")).length;
  console.log(`${name}: values=${rows.length} rows=${lines} origins=${origins} sql=model checker=pass`);
}

let port;
function start() {
  if (!existsSync(SUPABASE)) fail("node_modules/.bin/supabase missing: install dependencies first");
  const version = run(SUPABASE, ["--version"]).out.trim();
  if (version !== "2.116.0") fail(`Supabase CLI ${version}, expected 2.116.0`);
  if (run("docker", ["inspect", CONTAINER]).code === 0) fail(`container ${CONTAINER} already exists; remove it first`);
  const r = run("docker", ["run", "--rm", "-d", "--name", CONTAINER, "-e", `POSTGRES_PASSWORD=${PASSWORD}`, "-p", "127.0.0.1::5432", IMAGE]);
  if (r.code !== 0) fail(`docker run failed: ${r.err.trim()}`);
  port = run("docker", ["port", CONTAINER, "5432/tcp"]).out.trim().split("\n")[0].split(":").pop();
  let streak = 0;
  for (let i = 0; i < 120 && streak < 3; i += 1) {
    streak = psql("select 1;").code === 0 ? streak + 1 : 0;
    spawnSync("sleep", ["1"]);
  }
  if (streak < 3) fail("database did not become ready");
  const schema = psql(["create table public.contractors (id bigint generated always as identity primary key, logo_url text, video_url text);",
    "create table public.contractor_gallery (id bigint generated always as identity primary key, image_url text);",
    "create table public.job_photos (id bigint generated always as identity primary key, photo_url text);"].join("\n"));
  if (schema.code !== 0) fail(`schema failed: ${schema.err.trim()}`);
  console.log(`container ${CONTAINER} image=${IMAGE} server=${psql("show server_version;").out.trim()} port=127.0.0.1:${port} cli=${version}`);
}

try {
  start();
  compare("fixtures", FIXTURES, (out) => {
    for (const s of FORBIDDEN_IN_OUTPUT) if (out.includes(s)) fail(`fixtures: output contains a forbidden substring (${JSON.stringify(s)})`);
    const printed = checkMain(["--project-ref", SYNTHETIC_REF], out);
    for (const form of ["https://<ref>.supabase.co,", "https://<ref>.storage.supabase.co,", "http://<ref>.supabase.co:54321,",
      "https://<other-supabase-ref-1>.storage.supabase.co,", "https://<other-supabase-ref-2>.functions.supabase.co,",
      "https://<other-supabase-ref-2>.supabase.co,", "https://<other-supabase-ref-2>.supabase.in,"]) {
      if (!printed.includes(form)) fail(`fixtures: redaction not applied (${form})`);
    }
    for (const ref of [SYNTHETIC_REF, ...OTHER_REFS]) if (printed.includes(ref)) fail("fixtures: a Supabase reference survived redaction");
    process.stdout.write(printed.split("\n").map((l) => `  | ${l}`).join("\n").replace(/ {2}\| $/, ""));
  });
  compare("empty tables", []);
  compare(`fuzz seed 20261217 (${FUZZ} per field)`, FIELDS.flatMap(([field], i) =>
    fuzzValues(20261217 + i, FUZZ, field === "contractors.video_url").map((raw) => ({ field, raw }))));
  // A write in the query's session must fail: the database is read-only for new sessions.
  const write = run(SUPABASE, ["db", "query", "--db-url", `postgresql://postgres:${PASSWORD}@127.0.0.1:${port}/postgres?sslmode=disable`, "create table public.should_fail (x int)"]);
  if (write.code === 0) fail("read-only control: a write succeeded");
  console.log(`read-only control: write refused (exit ${write.code})`);
  console.log("RESULT pass");
} catch (error) {
  console.log(`RESULT fail: ${error instanceof Refusal ? error.message : error.message}`);
  process.exitCode = 1;
} finally {
  const rm = run("docker", ["rm", "-f", CONTAINER]);
  console.log(`container removed: ${rm.code === 0 ? "yes" : `no (${rm.err.trim()})`}`);
}
