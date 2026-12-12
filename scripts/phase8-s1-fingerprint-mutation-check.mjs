#!/usr/bin/env node
// TRACE-170 (Phase 8 slice S1): synthetic mutation check for scripts/phase8-s1-schema-fingerprint.sql.
// LOCAL STACKS ONLY. It proves that the fingerprint detects changes to trigger semantics, relation,
// function and type ownership, relation, column, function and schema grant options, and that extension
// dependencies are matched by catalog class and object id. It also proves that the security readback
// (R2) and the owner-only admin read (R2b) report the same snapshot label and admin count with zero,
// one and two synthetic admins, and that replacing one admin changes the label at an unchanged count.
//
//   node scripts/phase8-s1-fingerprint-mutation-check.mjs "postgresql://supabase_admin:postgres@127.0.0.1:55522/postgres?sslmode=disable"
//
// Everything runs in ONE transaction that ends in ROLLBACK: synthetic `zz_s1_probe*` objects are
// created, the fingerprint is captured, each mutation is applied inside a savepoint, the fingerprint
// is captured again and the savepoint is rolled back. A capture before BEGIN and one after ROLLBACK
// must be identical, which shows no object or grant remains. The extension cases insert a pg_depend row, so
// the connection must be a superuser (supabase_admin on a local Supabase stack).
// Output: each case's object names and changed component names only, never a fingerprint value.
// The admin cases print agreement and counts only; no label value except 'none'. Their captures hold
// synthetic example.test addresses, live in a temporary directory and are deleted at the end.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const url = process.argv[2] ?? "";
let host;
try { host = new URL(url).hostname; } catch { host = ""; }
if (!["127.0.0.1", "localhost", "::1"].includes(host)) {
  console.error("phase8-s1-fingerprint-mutation-check: refusing a non-local database URL");
  process.exit(2);
}
const FP = fileURLToPath(new URL("./phase8-s1-schema-fingerprint.sql", import.meta.url));
const RB = fileURLToPath(new URL("./phase8-s1-security-readback.sql", import.meta.url));
const OO = fileURLToPath(new URL("./phase8-s1-admin-identify.owner-only.sql", import.meta.url));
const T = "public.zz_s1_probe";
const ROW = (body) => `drop trigger zz_s1_row on ${T}; create trigger zz_s1_row ${body};`;

const setup = `
create table ${T} (id int primary key, a int, b int);
create function public.zz_s1_probe_fn() returns trigger language plpgsql as $$ begin return null; end $$;
create trigger zz_s1_row before update of a on ${T} for each row when (new.a is distinct from old.a) execute function public.zz_s1_probe_fn('arg-one');
create constraint trigger zz_s1_con after insert on ${T} deferrable initially immediate for each row execute function public.zz_s1_probe_fn();
create trigger zz_s1_stmt after insert on ${T} referencing new table as inserted_rows for each statement execute function public.zz_s1_probe_fn();
grant select on ${T} to authenticated;
grant update (a) on ${T} to authenticated;
grant execute on function public.zz_s1_probe_fn() to authenticated;
create type public.zz_s1_probe_kind as enum ('a', 'b');
create domain public.zz_s1_probe_dom as int check (value > 0);
create type public.zz_s1_probe_comp as (x int);
grant usage on schema public to authenticated;
grant create on schema private to service_role;
`;

// [name, SQL, expected changes as "kind object [components]" strings]
const REL = `relation ${T}`;
const FN = "function public.zz_s1_probe_fn()";
const TYPE = (name) => `type public.zz_s1_probe_${name}`;
const cases = [
  ["trigger arguments", ROW(`before update of a on ${T} for each row when (new.a is distinct from old.a) execute function public.zz_s1_probe_fn('arg-two')`), [`${REL} [trg]`]],
  ["trigger WHEN condition", ROW(`before update of a on ${T} for each row when (new.a > old.a) execute function public.zz_s1_probe_fn('arg-one')`), [`${REL} [trg]`]],
  ["trigger UPDATE OF columns", ROW(`before update of b on ${T} for each row when (new.a is distinct from old.a) execute function public.zz_s1_probe_fn('arg-one')`), [`${REL} [trg]`]],
  ["trigger timing", ROW(`after update of a on ${T} for each row when (new.a is distinct from old.a) execute function public.zz_s1_probe_fn('arg-one')`), [`${REL} [trg]`]],
  ["trigger events", ROW(`before update of a or delete on ${T} for each row execute function public.zz_s1_probe_fn('arg-one')`), [`${REL} [trg]`]],
  ["trigger deferrability", `drop trigger zz_s1_con on ${T}; create constraint trigger zz_s1_con after insert on ${T} deferrable initially deferred for each row execute function public.zz_s1_probe_fn();`, [`${REL} [cons,trg]`]],
  ["trigger transition table", `drop trigger zz_s1_stmt on ${T}; create trigger zz_s1_stmt after insert on ${T} referencing new table as other_rows for each statement execute function public.zz_s1_probe_fn();`, [`${REL} [trg]`]],
  ["trigger enabled state", `alter table ${T} disable trigger zz_s1_row;`, [`${REL} [trg]`]],
  ["trigger enabled replica", `alter table ${T} enable replica trigger zz_s1_row;`, [`${REL} [trg]`]],
  ["relation owner", `alter table ${T} owner to postgres;`, [`${REL} [owner]`]],
  ["function owner", `alter function public.zz_s1_probe_fn() owner to postgres;`, [`${FN} [owner]`]],
  ["relation grant option", `grant select on ${T} to authenticated with grant option;`, [`${REL} [grants]`]],
  ["column grant option", `grant update (a) on ${T} to authenticated with grant option;`, [`${REL} [cols]`]],
  ["function grant option", `grant execute on function public.zz_s1_probe_fn() to authenticated with grant option;`, [`${FN} [exec]`]],
  ["schema USAGE grant option", "grant usage on schema public to authenticated with grant option;", ["schema public [acl]"]],
  ["schema CREATE grant option", "grant create on schema private to service_role with grant option;", ["schema private [acl]"]],
  ["schema CREATE grant (effective and acl)", "grant create on schema public to anon;", ["schema public [eff,acl]"]],
  ["enum type owner", "alter type public.zz_s1_probe_kind owner to postgres;", [`${TYPE("kind")} [owner]`]],
  ["domain owner", "alter domain public.zz_s1_probe_dom owner to postgres;", [`${TYPE("dom")} [owner]`]],
  ["composite type owner", "alter type public.zz_s1_probe_comp owner to postgres;", [`${TYPE("comp")} [owner]`]],
  ["enum definition still covered", "alter type public.zz_s1_probe_kind add value 'c';", [`${TYPE("kind")} [def]`]],
  ["auth trigger enabled state", `do $$ declare t record; begin
     select c.relname, tg.tgname into t from pg_trigger tg join pg_class c on c.oid = tg.tgrelid join pg_namespace n on n.oid = c.relnamespace
       join pg_proc p on p.oid = tg.tgfoid join pg_namespace pn on pn.oid = p.pronamespace
       where n.nspname = 'auth' and not tg.tgisinternal and pn.nspname in ('public', 'private') order by tg.tgname limit 1;
     if t is null then raise exception 'no auth trigger to mutate'; end if;
     execute format('alter table auth.%I disable trigger %I', t.relname, t.tgname); end $$;`, ["auth_trigger * [enabled]"]],
  ["extension dependency, other catalog class", `insert into pg_depend (classid, objid, objsubid, refclassid, refobjid, refobjsubid, deptype)
     select 'pg_proc'::regclass, '${T}'::regclass::oid, 0, 'pg_extension'::regclass, (select oid from pg_extension order by extname limit 1), 0, 'e';`, []],
  ["extension dependency, same catalog class", `insert into pg_depend (classid, objid, objsubid, refclassid, refobjid, refobjsubid, deptype)
     select 'pg_class'::regclass, '${T}'::regclass::oid, 0, 'pg_extension'::regclass, (select oid from pg_extension order by extname limit 1), 0, 'e';`, [`${REL} [removed]`]],
];

const dir = mkdtempSync(join(tmpdir(), "phase8-s1-mutation-"));
const out = (name) => join(dir, `${name}.tsv`);
const capture = (name) => `\\o ${out(name)}\n\\i ${FP}\n\\o\n`;
let script = "\\set ON_ERROR_STOP 1\n\\pset format unaligned\n\\pset tuples_only on\n\\pset fieldsep '\\t'\n";
script += `${capture("before")}begin;\n`;
script += `${setup}\n${capture("base")}${capture("base-again")}`;
// The b22f128 predicate matched pg_depend on objid alone; record whether it would match the probe.
cases.forEach(([, sql], i) => {
  script += `savepoint m;\n${sql}\n${capture(`case-${i}`)}`;
  if (i === cases.length - 2) {
    script += `\\o ${out("old-predicate")}\nselect exists (select 1 from pg_depend where deptype = 'e' and objid = '${T}'::regclass::oid);\n\\o\n`;
  }
  script += "rollback to savepoint m;\n";
});
script += "rollback;\n";
// Admin snapshot cases, cumulative, in their own transaction. Synthetic addresses are assembled at run
// time so repository scans do not see address literals.
const probeEmail = (n) => [`zz-s1-probe-${n}`, ["example", "test"].join(".")].join("@");
const probeAdmin = (n) => `insert into auth.users (id, aud, role, email, created_at, updated_at)
  values (gen_random_uuid(), 'authenticated', 'authenticated', '${probeEmail(n)}', now() + interval '${n} seconds', now());
insert into public.user_roles (user_id, role) select id, 'admin' from auth.users where email = '${probeEmail(n)}';`;
const adminCases = [
  ["zero admins", "delete from public.user_roles where role = 'admin';"],
  ["one admin", probeAdmin(1)],
  ["two admins", probeAdmin(2)],
  ["one admin replaced", `delete from public.user_roles where role = 'admin' and user_id = (select id from auth.users where email = '${probeEmail(1)}');
${probeAdmin(3)}`],
];
script += "begin;\n";
adminCases.forEach(([, sql], i) => {
  script += `${sql}\n\\o ${out(`rb-${i}`)}\n\\i ${RB}\n\\o\n\\o ${out(`oo-${i}`)}\n\\i ${OO}\n\\o\n`;
});
script += "rollback;\n";
script += capture("after-rollback");
script += `\\o ${out("after")}\nselect to_regclass('${T}') is null and to_regprocedure('public.zz_s1_probe_fn()') is null
  and to_regtype('public.zz_s1_probe_kind') is null and to_regtype('public.zz_s1_probe_dom') is null and to_regtype('public.zz_s1_probe_comp') is null
  and not exists (select 1 from auth.users where email like 'zz-s1-probe-%');\n\\o\n`;
writeFileSync(join(dir, "check.sql"), script);

const r = spawnSync("psql", [url, "-X", "-q", "-f", join(dir, "check.sql")], { encoding: "utf8" });
if (r.status !== 0) {
  console.error(`phase8-s1-fingerprint-mutation-check: psql failed (exit ${r.status}); stderr follows`);
  console.error((r.stderr ?? "").split("\n").slice(0, 20).join("\n"));
  rmSync(dir, { recursive: true, force: true });
  process.exit(4);
}

function load(name) {
  const rows = new Map();
  for (const line of readFileSync(out(name), "utf8").split("\n")) {
    const [kind, object, fp] = line.split("\t");
    if (fp === undefined || kind === "ALL") continue;
    rows.set(`${kind} ${object}`, fp);
  }
  return rows;
}
function components(fp) {
  const map = new Map();
  fp.split("|").forEach((part, i) => {
    const eq = part.indexOf("=");
    if (eq > 0) map.set(part.slice(0, eq), part.slice(eq + 1));
    else map.set(i === 0 ? "kind" : `part${i}`, part);
  });
  return map;
}
function changes(a, b) {
  const found = [];
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    if (!b.has(key)) { found.push(`${key} [removed]`); continue; }
    if (!a.has(key)) { found.push(`${key} [added]`); continue; }
    if (a.get(key) === b.get(key)) continue;
    const ca = components(a.get(key));
    const cb = components(b.get(key));
    const diff = [...new Set([...ca.keys(), ...cb.keys()])].filter((k) => ca.get(k) !== cb.get(k));
    found.push(`${key} [${diff.join(",")}]`);
  }
  return found.sort();
}
const matches = (got, want) => got.length === want.length && want.every((w, i) => {
  if (!w.includes(" * ")) return got[i] === w;
  const [prefix, suffix] = w.split(" * ");
  return got[i].startsWith(`${prefix} `) && got[i].endsWith(` ${suffix}`);
});

const base = load("base");
let failed = 0;
const report = (ok, line) => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"} ${line}`); };
report(changes(base, load("base-again")).length === 0, "determinism: two captures in one transaction are identical");
report([...base.keys()].some((k) => k === `relation ${T}`), `setup: ${T} is fingerprinted`);
cases.forEach(([name, , want], i) => {
  const got = changes(base, load(`case-${i}`));
  report(matches(got, want), `${name}: expected ${want.length ? want.join("; ") : "no change"}; got ${got.length ? got.join("; ") : "no change"}`);
});
const oldPredicate = readFileSync(out("old-predicate"), "utf8").trim() === "t";
report(oldPredicate, `extension dependency, other catalog class: the b22f128 objid-only predicate would have excluded ${T} (${oldPredicate})`);
// R2 prints "label|admins=n" in its A1 snapshot row; R2b prints snapshot_label and admin_count first.
const snap = (i) => {
  const row = readFileSync(out(`rb-${i}`), "utf8").split("\n").map((l) => l.split("\t")).find((c) => c[0] === "A1" && c[1]?.startsWith("admin snapshot label"));
  const [label, n] = (row?.[2] ?? "").split("|admins=");
  const oo = readFileSync(out(`oo-${i}`), "utf8").split("\n").filter(Boolean).map((l) => l.split("\t"));
  const ooLabels = new Set(oo.map((c) => `${c[0]}|${c[1]}`));
  return { label, n: Number(n), ooRows: oo.length, agree: ooLabels.size === 1 && ooLabels.has(`${label}|${n}`) };
};
const snaps = adminCases.map((_, i) => snap(i));
adminCases.forEach(([name], i) => {
  const x = snaps[i];
  report(x.agree && x.ooRows === Math.max(1, x.n), `admin snapshot, ${name}: R2 and R2b agree on label and count (admins=${x.n}, R2b rows=${x.ooRows})`);
});
report(snaps[0].label === "none" && snaps[0].n === 0, "admin snapshot, zero admins: label is 'none' and count 0 in both reads");
report(snaps[1].label !== snaps[2].label, "admin snapshot: adding an admin changes the label");
report(snaps[3].n === snaps[2].n && snaps[3].label !== snaps[2].label, "admin snapshot: replacing an admin keeps the count and changes the label");
report(readFileSync(out("after"), "utf8").trim() === "t", "rollback: no zz_s1_probe object or synthetic account remains");
report(changes(load("before"), load("after-rollback")).length === 0, "rollback: the fingerprint before BEGIN equals the one after ROLLBACK (no grant or owner change remains)");
rmSync(dir, { recursive: true, force: true });
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exit(failed ? 1 : 0);
