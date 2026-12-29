// Synthetic-only concurrency proof for #376 (booking price publication). Commits fixtures: use a throwaway
// isolated database. PRICE_DB_CONTAINER names another container than the CI one.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const container = process.env.PRICE_DB_CONTAINER ?? "supabase_db_mercurius-phase5-isolated";
function sql(source) {
  return new Promise((resolve, reject) => {
    const child = spawn("docker", ["exec", "-i", container, "psql", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"]);
    let output = "", errors = "";
    child.stdout.on("data", chunk => (output += chunk));
    child.stderr.on("data", chunk => (errors += chunk));
    child.on("error", reject);
    child.on("close", code => (code === 0 ? resolve(output.trim()) : reject(new Error(errors))));
    child.stdin.end(source);
  });
}
const user = n => `17000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const as = (n, body, name = "") => sql(`begin; ${name ? `set application_name='${name}';` : ""}
 do $$ begin perform set_config('request.jwt.claims','{"role":"authenticated","sub":"${user(n)}"}',true); end $$;
 set local role authenticated; ${body} commit;`);
const settle = promise => promise.then(value => ({ ok: true, value }), error => ({ ok: false, message: String(error.message).trim() }));
async function waitForSleep(name) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if ((await sql(`select count(*) from pg_stat_activity where application_name='${name}' and wait_event='PgSleep'`)) === "1") return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error("Timed out establishing concurrent lock holder");
}

assert.equal(await sql(`select count(*) from auth.users where id='${user(1)}'`), "0", "Use a fresh isolated database");
const suite = readFileSync("supabase/tests/170_price_publication.sql", "utf8");
assert(suite.includes("-- END CONCURRENCY SETUP"));
const setup = suite.split("-- END CONCURRENCY SETUP")[0].replace("select no_plan();", "");
const jobs = {};
const seeded = await sql(`${setup}
 select pg_temp.gate(true);
 select pg_temp.scheduled('race-a','17000000-0000-4000-8000-00000000ace1');
 select pg_temp.scheduled('race-b','17000000-0000-4000-8000-00000000ace2');
 select 'JOB '||key||' '||id from fx where key like 'race-%';
 commit;`);
for (const line of seeded.split("\n").filter(value => value.startsWith("JOB "))) { const [, key, id] = line.split(" "); jobs[key] = id; }
assert.match(jobs["race-a"], /^[0-9a-f-]{36}$/); assert.match(jobs["race-b"], /^[0-9a-f-]{36}$/);

const until = new Date(Date.now() + 2 * 86400000).toISOString();
const prepare = async (job, tax, key) => {
  const version = JSON.parse(await as(5, `select public.money_price_preview('${job}');`)).source_version;
  return as(5, `select public.money_operator_request_price('${job}','${version}',${tax},'Synthetic rule','${until}','Synthetic check','${key}')->>'request_id';`);
};
const approve = review => as(6, `select public.money_operator_approve_review('${review}','Checked');`);
const run = (review, tail = "", name = "") => settle(as(5, `select public.money_operator_execute_review('${review}');${tail}`, name));
const prices = job => sql(`select count(*) from public.money_snapshots s join public.money_obligations o on o.id=s.obligation_id where o.service_request_id='${job}'`);

// 1. The same submission sent five times at once stores one review.
const first = await prepare(jobs["race-a"], 100, "race-first");
const same = await Promise.all(Array.from({ length: 5 }, () => settle(prepare(jobs["race-a"], 100, "race-first"))));
assert(same.every(result => result.ok && result.value === first), JSON.stringify(same));

// 2. Two approved prices for one booking, run together: one is published, the other is void.
const second = await prepare(jobs["race-a"], 200, "race-second");
await approve(first); await approve(second);
const held = run(first, " select pg_sleep(6);", "price-race-one");
await waitForSleep("price-race-one");
const [loser, winner] = await Promise.all([run(second), held]);
assert(winner.ok, JSON.stringify(winner));
assert(!loser.ok && /not actionable: price_changed/.test(loser.message), JSON.stringify(loser));
assert.equal(await prices(jobs["race-a"]), "1");

// 3. The same approved review run twice together publishes once.
const third = await prepare(jobs["race-b"], 0, "race-third");
await approve(third);
const twice = await Promise.all([run(third), run(third)]);
assert(twice.every(result => result.ok), JSON.stringify(twice));
assert.equal(await prices(jobs["race-b"]), "1");

// 4. A correction racing the homeowner's checkout never replaces a price being paid.
const fourth = await prepare(jobs["race-b"], 300, "race-fourth");
await approve(fourth);
const snapshot = await sql(`select current_snapshot_id from public.money_obligations where service_request_id='${jobs["race-b"]}'`);
const paying = settle(as(1, `select id from public.money_prepare_checkout('${snapshot}','full'); select pg_sleep(6);`, "price-race-pay"));
await waitForSleep("price-race-pay");
const [late, checkout] = await Promise.all([run(fourth), paying]);
assert(checkout.ok, JSON.stringify(checkout));
assert(!late.ok && /not actionable: checkout_started/.test(late.message), JSON.stringify(late));
assert.equal(await sql(`select current_snapshot_id from public.money_obligations where service_request_id='${jobs["race-b"]}'`), snapshot);
console.log("Price publication: 4 races pass");
