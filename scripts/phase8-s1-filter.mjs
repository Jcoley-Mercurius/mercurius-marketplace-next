#!/usr/bin/env node
// TRACE-170 (Phase 8 slice S1): output filter for the read-only Management API and CLI reads in
// governance/PHASE-8-S1-READ-ONLY-READBACK.md §3. It reads one command's output on stdin and prints
// only the fields that record permits. On any unexpected shape it prints nothing from the input and
// exits 2, so a value, digest or identity is never shown by falling through.
//
//   supabase functions list ... | node scripts/phase8-s1-filter.mjs functions
//   supabase secrets list ...   | node scripts/phase8-s1-filter.mjs secret-names
//   supabase backups list ...   | node scripts/phase8-s1-filter.mjs backups
//   vercel env ls <env>         | node scripts/phase8-s1-filter.mjs env-names
//   <any saved SQL output>      | node scripts/phase8-s1-filter.mjs scan
import { readFileSync } from "node:fs";

const mode = process.argv[2];
const input = readFileSync(0, "utf8");
const NAME = /^[A-Z][A-Z0-9_]*$/;

function fail(reason) {
  process.stderr.write(`phase8-s1-filter: ${reason}; nothing from the input was printed\n`);
  process.exit(2);
}

function parseJson() {
  // The CLI can print a status line before the JSON; take the first JSON value.
  const start = input.search(/[[{]/);
  if (start < 0) fail("no JSON in input");
  try {
    return JSON.parse(input.slice(start));
  } catch {
    fail("input is not JSON");
  }
}

function list(value) {
  if (Array.isArray(value)) return value;
  for (const key of ["functions", "secrets", "items", "data"]) if (Array.isArray(value?.[key])) return value[key];
  fail("expected a JSON array");
}

const pick = (value, allowed) => typeof value === "string" && allowed.test(value) ? value : "?";
const day = (value) => typeof value === "number"
  ? new Date(value < 1e12 ? value * 1000 : value).toISOString().slice(0, 10)
  : typeof value === "string" && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString().slice(0, 10) : "?";

const modes = {
  functions() {
    const rows = list(parseJson()).map((f) => {
      if (typeof f?.slug !== "string") fail("function without a slug");
      return [pick(f.slug, /^[a-z0-9-]+$/), pick(f.status, /^[A-Z_]+$/), Number.isInteger(f.version) ? `v${f.version}` : "v?",
        `verify_jwt=${f.verify_jwt === true}`, `updated=${day(f.updated_at)}`].join(" ");
    });
    return rows.sort();
  },
  "secret-names"() {
    return list(parseJson()).map((s) => {
      if (typeof s?.name !== "string" || !NAME.test(s.name)) fail("secret entry without an environment-style name");
      return s.name;
    }).sort();
  },
  backups() {
    const b = parseJson();
    if (typeof b !== "object" || b === null || Array.isArray(b) || !("pitr_enabled" in b) || !Array.isArray(b.backups)) {
      fail("expected an object with pitr_enabled and backups[]");
    }
    const byStatus = {};
    for (const item of b.backups) {
      const key = `${pick(item?.status, /^[A-Z]+$/)}:${item?.is_physical_backup === true ? "physical" : "logical"}`;
      byStatus[key] = (byStatus[key] ?? 0) + 1;
    }
    const days = b.backups.map((item) => day(item?.inserted_at)).filter((d) => d !== "?").sort();
    const p = b.physical_backup_data ?? {};
    return [
      `region=${pick(b.region, /^[a-z0-9-]+$/)}`,
      `pitr_enabled=${b.pitr_enabled === true}`,
      `walg_enabled=${b.walg_enabled === true}`,
      `backups=${b.backups.length} ${Object.entries(byStatus).sort().map(([k, n]) => `${k}=${n}`).join(" ") || "none"}`,
      `backup_days=${days.length ? `${days[0]}..${days[days.length - 1]}` : "none"}`,
      `physical_window=${p.earliest_physical_backup_date_unix ? day(p.earliest_physical_backup_date_unix) : "none"}..${p.latest_physical_backup_date_unix ? day(p.latest_physical_backup_date_unix) : "none"}`,
    ];
  },
  "env-names"() {
    // Table output: keep only the first token of a row when it looks like an environment name.
    const names = new Set();
    for (const line of input.split("\n")) {
      const token = line.trim().split(/\s+/)[0];
      if (token && NAME.test(token) && token !== "NAME") names.add(token);
    }
    if (names.size === 0) fail("no environment names found");
    return [...names].sort();
  },
  scan() {
    // For saved SQL output: report line numbers only, never the matching text.
    const patterns = {
      email: /[^\s@,"|]+@[^\s@,"|]+\.[a-z]{2,}/i,
      uuid: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i,
      jwt: /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/,
      key: /\b(sk|rk|pk)_(live|test)_[A-Za-z0-9]+|\bre_[A-Za-z0-9]{16,}|\bwhsec_[A-Za-z0-9]+/,
    };
    const hits = [];
    input.split("\n").forEach((line, i) => {
      for (const [name, re] of Object.entries(patterns)) if (re.test(line)) hits.push(`line ${i + 1}: ${name}`);
    });
    if (hits.length) {
      process.stdout.write(`${hits.join("\n")}\n`);
      process.stderr.write("phase8-s1-filter: STOP: identity or secret pattern found; do not show or record this output\n");
      process.exit(3);
    }
    return [`clean: ${input.split("\n").filter(Boolean).length} lines, no email, uuid, JWT or key pattern`];
  },
};

if (!modes[mode]) fail(`unknown mode ${JSON.stringify(mode)}; use ${Object.keys(modes).join(", ")}`);
process.stdout.write(`${modes[mode]().join("\n")}\n`);
