// TRACE-162 (Phase 7 O2): operator alerts across real sessions and commits. Migration
// 20261207001000; design governance/PHASE-7-OPERATOR-ALERTS-O2-DESIGN.md §6 (concurrency); record
// governance/PHASE-7-OPERATOR-ALERTS-O2.md. Single-session cases are SQL 137.
//
// Ordering is forced, never slept: one session holds its transaction open, the other is started and
// observed waiting on a lock in pg_stat_activity (wait_event_type = 'Lock') before the first commits
// or rolls back. Every wait has a deadline (WAIT_MS), every session runs with lock_timeout and
// statement_timeout, and a watchdog ends the process. Cleanup runs in `finally`: sessions still in a
// statement are terminated, open transactions rolled back, the admin roles restored and the recipient
// put back as it was (or removed, if none was set). Alerts and acknowledgements are append-only and
// stay; they are synthetic (example.invalid users, evt_o2c_* events, TEST alerts).
//
// Cases: same alert with different keys and with one key (R-8); one key for two alerts, commit and
// rollback, then 20 unforced races (C-6); acknowledgement against a recipient change, both orders
// (C-2); against the deletion of the caller's admin role and against a change of that role to another
// role, both orders (Codex condition 2); a role-row UPDATE that changes no key, both orders (I-2, FOR
// SHARE; distinguishes mutation M13); two recipient changes (Codex condition 3: history times follow
// the serialized order); two webhook checks on fresh episodes, commit and rollback, and on episodes
// whose alerts expired, commit and rollback, the waiting check observed on the episode lock itself
// (Codex condition 1, E-4; distinguishes mutation M5); the webhook check against a recipient change, a
// role deletion and a role change, both orders; READ COMMITTED refusals of every recipient-only write
// and both owner steps; the SLA producer, a webhook check, an acknowledgement and a detector scan at
// once (no deadlock); one test-alert key in two sessions, commit and rollback (C-4). CI runs it on the
// Phase 5 synthetic stack after the SLA scripts. Equivalence arguments for M4, M5 and M13: record §4.3.1.
import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';

const container = process.env.R0_DB_CONTAINER ?? 'supabase_db_mercurius-phase5-isolated';
const psqlArgs = ['exec', '-i', container, 'psql', '-X', '-q', '-At', '-U', 'postgres', '-d', 'postgres'];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const WAIT_MS = 15_000;          // deadline for observing a lock wait
const STATEMENT_MS = 30_000;     // deadline for one statement's answer
const RACES = 20;
const watchdog = setTimeout(() => { console.error('operator-alerts-concurrency: watchdog expired after 10 minutes'); process.exit(2); }, 600_000);
watchdog.unref();

// One psql session; run() sends one statement and resolves with its output and SQLSTATE, or rejects
// after STATEMENT_MS.
const sessions = [];
function session(name) {
  const child = spawn('docker', psqlArgs, { stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '', count = 0, waiter = null;
  const check = () => {
    if (!waiter) return;
    const at = out.indexOf(waiter.marker);
    if (at < 0) return;
    const end = out.indexOf('\n', at);
    if (end < 0) return;
    const body = out.slice(0, at).trim();
    const sqlstate = out.slice(at + waiter.marker.length, end).trim();
    out = out.slice(end + 1);
    const { resolve, timer } = waiter;
    clearTimeout(timer);
    waiter = null;
    resolve({ out: body, sqlstate });
  };
  child.stdout.on('data', chunk => { out += chunk; check(); });
  child.stderr.on('data', () => {});
  const s = {
    name, pid: null, busy: false,
    run(statement) {
      assert.equal(waiter, null, `${name}: one statement at a time`);
      const marker = `__o2_done_${++count}__ `;
      s.busy = true;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`${name}: no answer within ${STATEMENT_MS} ms to ${statement.slice(0, 80)}`)), STATEMENT_MS);
        waiter = { marker, resolve: value => { s.busy = false; resolve(value); }, timer };
        child.stdin.write(`${statement};\n\\echo ${marker}:SQLSTATE\n`);
      });
    },
    end() { child.stdin.end(); return new Promise(resolve => child.on('close', resolve)); },
    kill() { child.kill('SIGKILL'); },
  };
  sessions.push(s);
  return s;
}

const owner = session('owner');
const S1 = session('S1'), S2 = session('S2'), S3 = session('S3');
async function value(statement) {
  const { out, sqlstate } = await owner.run(statement);
  assert.equal(sqlstate, '00000', `${statement.slice(0, 100)} failed with ${sqlstate}`);
  return out;
}
async function ok(s, statement) {
  const { sqlstate, out } = await s.run(statement);
  assert.equal(sqlstate, '00000', `${s.name}: ${statement.slice(0, 100)} failed with ${sqlstate} ${out}`);
  return out;
}
const claims = sub => `set local role authenticated; set local request.jwt.claims = '${JSON.stringify({ role: 'authenticated', sub })}'`;
// Open a transaction in s as user `sub` (or as the owner when sub is null).
async function open(s, sub) {
  await ok(s, 'begin');
  if (sub) await ok(s, claims(sub));
}
async function close(s, how) { await ok(s, how); }
// Resolve once session `s` is waiting on a lock; throw after WAIT_MS.
async function waitingOnLock(s, label) {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const w = await value(`select coalesce(wait_event_type, '') || ':' || coalesce(wait_event, '') from pg_stat_activity where pid = ${s.pid}`);
    if (w.startsWith('Lock:')) return w;
    if (Date.now() > deadline) throw new Error(`${label}: ${s.name} was not observed waiting on a lock within ${WAIT_MS} ms (state ${w})`);
    await sleep(25);
  }
}
const json = (result, label) => { assert.equal(result.sqlstate, '00000', `${label}: expected success, got ${result.sqlstate} ${result.out}`); return JSON.parse(result.out); };

const run = randomBytes(4).toString('hex');
const A = 'f7a2c000-0000-4000-8000-000000000001';      // the recipient during the script
const B = 'f7a2c000-0000-4000-8000-000000000002';      // another admin (scans)
const C = 'f7a2c000-0000-4000-8000-000000000003';      // the other recipient for change cases
const emails = { [A]: 'o2c-admin-a@example.invalid', [B]: 'o2c-admin-b@example.invalid', [C]: 'o2c-admin-c@example.invalid' };
const ackSql = (alert, key) => `select public.admin_acknowledge_operations_alert(${alert}, '${key}')`;
const setRecipientSql = user => `select private.operations_alert_set_recipient('${emails[user]}')`;
const testAlert = async () => {
  const key = randomUUID();
  assert.equal(JSON.parse(await value(`select private.operations_alert_send_test('${key}')`)).created, true);
  return Number(await value(`select id from private.operations_alerts where rule_id = 'TEST' and episode = '${key}'`));
};
const ackRows = async alert => Number(await value(`select count(*) from private.operations_alert_acknowledgements where alert_id = ${alert}`));
const keyRows = async key => Number(await value(`select count(*) from private.operations_alert_acknowledgements where ack_key = '${key}'`));
const tenure = async () => Number(await value(`select count(*) from private.operations_alert_acknowledgements k where not exists(
    select 1 from private.operations_alert_recipient_history h where h.user_id = k.actor and h.set_at <= k.acknowledged_at
      and not exists(select 1 from private.operations_alert_recipient_history h2 where h2.set_at > h.set_at and h2.set_at <= k.acknowledged_at))`));
const recipient = async () => value(`select coalesce((select user_id::text from private.operations_alert_recipient), '')`);

let prior = null;
let failed = false;
try {
  for (let attempt = 0; ; attempt++) {
    try { assert.equal(await value('select 1'), '1'); break; }
    catch (error) { if (attempt === 29) throw error; await sleep(1000); }
  }
  for (const s of [S1, S2, S3]) {
    s.pid = Number(await ok(s, 'select pg_backend_pid()'));
    await ok(s, `set lock_timeout = '${WAIT_MS + 5000}ms'`);
    await ok(s, `set statement_timeout = '${STATEMENT_MS - 2000}ms'`);
  }
  assert.equal(await value(`select to_regprocedure('public.admin_acknowledge_operations_alert(bigint,uuid)') is not null`), 't', 'migration 20261207001000 is applied');
  prior = await recipient();
  await value(`insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
    ('${A}','${emails[A]}',now(),'{}'),('${B}','${emails[B]}',now(),'{}'),('${C}','${emails[C]}',now(),'{}') on conflict do nothing;
    insert into public.user_roles(user_id,role) values ('${A}','admin'),('${B}','admin'),('${C}','admin') on conflict do nothing`);
  await value(setRecipientSql(A));
  assert.equal(await recipient(), A, 'A is the recipient');
  assert.equal(await tenure(), 0, 'precondition: every acknowledgement lies within its actor\'s tenure');

  // R-8: same alert, different keys. The second waits on the alert row, then returns the first's.
  {
    const alert = await testAlert(), k1 = randomUUID(), k2 = randomUUID();
    await open(S1, A); const first = json(await S1.run(ackSql(alert, k1)), 'same alert, k1');
    await open(S2, A); const pending = S2.run(ackSql(alert, k2));
    await waitingOnLock(S2, 'same alert, different keys');
    await close(S1, 'commit');
    const second = json(await pending, 'same alert, k2'); await close(S2, 'commit');
    assert.equal(first.replayed, false);
    assert.deepEqual({ ...second, replayed: undefined, already_acknowledged: undefined }, { ...first, replayed: undefined, already_acknowledged: undefined });
    assert.equal(second.replayed, true); assert.equal(second.already_acknowledged, true);
    assert.equal(await ackRows(alert), 1);
    console.log('ok R-8 same alert, different keys: one row; the second caller gets the first acknowledgement, already_acknowledged');
  }
  // R-8: same alert, same key.
  {
    const alert = await testAlert(), k = randomUUID();
    await open(S1, A); json(await S1.run(ackSql(alert, k)), 'same key, first');
    await open(S2, A); const pending = S2.run(ackSql(alert, k));
    await waitingOnLock(S2, 'same alert, same key');
    await close(S1, 'commit');
    const second = json(await pending, 'same key, second'); await close(S2, 'commit');
    assert.equal(second.replayed, true); assert.equal(second.already_acknowledged, false);
    assert.equal(await ackRows(alert), 1);
    console.log('ok R-8 same alert, same key: one row; the second reports replayed');
  }
  // C-6: one key for two alerts. The second waits on the key; commit: 22023; rollback: it acknowledges.
  for (const how of ['commit', 'rollback']) {
    const a = await testAlert(), b = await testAlert(), k = randomUUID();
    await open(S1, A); json(await S1.run(ackSql(a, k)), `one key ${how}: A`);
    await open(S2, A); const pending = S2.run(ackSql(b, k));
    await waitingOnLock(S2, `one key, two alerts (${how})`);
    await close(S1, how);
    const second = await pending; await close(S2, second.sqlstate === '00000' ? 'commit' : 'rollback');
    if (how === 'commit') {
      assert.equal(second.sqlstate, '22023', 'the loser gets 22023, never 23505');
      assert.equal(await ackRows(b), 0, 'B is not acknowledged with A\'s key');
      await open(S1, A); assert.equal((await S1.run(ackSql(b, k))).sqlstate, '22023', 'a later call with the key for B is refused too'); await close(S1, 'rollback');
    } else {
      assert.equal(json(second, 'one key rollback: B').replayed, false, 'after A rolled back, B is acknowledged with the key');
      assert.equal(await ackRows(a), 0);
    }
    assert.equal(await keyRows(k), 1, 'exactly one row holds the key');
    console.log(`ok C-6 one key, two alerts, first ${how}s: ${how === 'commit' ? 'the second gets 22023' : 'the second acknowledges'}; one row holds the key`);
  }
  // C-6: unforced races, random start order.
  {
    let wins = 0;
    for (let i = 0; i < RACES; i++) {
      const a = await testAlert(), b = await testAlert(), k = randomUUID();
      const go = async (s, alert) => { await open(s, A); const r = await s.run(ackSql(alert, k)); await close(s, r.sqlstate === '00000' ? 'commit' : 'rollback'); return r; };
      const first = Math.random() < 0.5;
      const [r1, r2] = await Promise.all([go(first ? S1 : S2, a), (async () => { await sleep(Math.floor(Math.random() * 5)); return go(first ? S2 : S1, b); })()]);
      const states = [r1.sqlstate, r2.sqlstate].sort();
      assert.deepEqual(states, ['00000', '22023'], `race ${i}: one acknowledges, the other gets 22023 (got ${states})`);
      assert.equal(await keyRows(k), 1, `race ${i}: one row holds the key`);
      wins++;
    }
    console.log(`ok C-6 ${wins} unforced races: never 23505, never two rows, the loser always 22023`);
  }

  // C-2: acknowledgement against a recipient change. (i) acknowledgement first: the change waits and
  // its set_at follows; (ii) change first: the acknowledgement waits, then is refused, writing nothing.
  {
    const alert = await testAlert();
    await open(S1, A); json(await S1.run(ackSql(alert, randomUUID())), 'C-2 (i) ack');
    await open(S3, null); const change = S3.run(setRecipientSql(C));
    await waitingOnLock(S3, 'C-2 (i) recipient change');
    await close(S1, 'commit');
    assert.equal((await change).sqlstate, '00000'); await close(S3, 'commit');
    assert.equal(await value(`select (select set_at from private.operations_alert_recipient) > (select acknowledged_at from private.operations_alert_acknowledgements where alert_id = ${alert})`), 't',
      'the change\'s time follows the acknowledgement it waited for');
    assert.equal(await tenure(), 0);
    console.log('ok C-2 (i) acknowledgement first: the change waits; its set_at is later; tenure holds');
    await value(setRecipientSql(A));
  }
  {
    const alert = await testAlert();
    await open(S3, null); await ok(S3, setRecipientSql(C));
    await open(S1, A); const pending = S1.run(ackSql(alert, randomUUID()));
    await waitingOnLock(S1, 'C-2 (ii) acknowledgement');
    await close(S3, 'commit');
    assert.equal((await pending).sqlstate, '42501', 'refused after the change committed'); await close(S1, 'rollback');
    assert.equal(await ackRows(alert), 0);
    assert.equal(await tenure(), 0);
    console.log('ok C-2 (ii) change first: the acknowledgement waits, then 42501, nothing written; tenure holds');
    await value(setRecipientSql(A));
  }
  // Codex condition 2: the caller's admin-role row, against DELETE and against a change of role.
  for (const op of ['delete', 'change']) {
    const dml = op === 'delete' ? `delete from public.user_roles where user_id = '${A}' and role = 'admin'`
      : `update public.user_roles set role = 'moderator' where user_id = '${A}' and role = 'admin'`;
    // Acknowledgement first: the role statement waits until the acknowledgement commits.
    {
      const alert = await testAlert();
      await open(S1, A); json(await S1.run(ackSql(alert, randomUUID())), `role ${op} (i) ack`);
      await open(S3, null); const pending = S3.run(dml);
      await waitingOnLock(S3, `role ${op} (i)`);
      await close(S1, 'commit');
      assert.equal((await pending).sqlstate, '00000'); await close(S3, 'rollback');
      assert.equal(await ackRows(alert), 1);
      console.log(`ok role ${op} (i) acknowledgement first: the role ${op} waits for its commit`);
    }
    // Role statement first: the acknowledgement waits, then is refused.
    {
      const alert = await testAlert();
      await open(S3, null); await ok(S3, dml);
      await open(S1, A); const pending = S1.run(ackSql(alert, randomUUID()));
      await waitingOnLock(S1, `role ${op} (ii)`);
      await close(S3, 'commit');
      assert.equal((await pending).sqlstate, '42501'); await close(S1, 'rollback');
      assert.equal(await ackRows(alert), 0);
      await value(op === 'delete' ? `insert into public.user_roles(user_id,role) values ('${A}','admin') on conflict do nothing`
        : `update public.user_roles set role = 'admin' where user_id = '${A}' and role = 'moderator'`);
      assert.equal(await value(`select public.has_role('${A}', 'admin')`), 't');
      console.log(`ok role ${op} (ii) role ${op} first: the acknowledgement waits, then 42501, nothing written`);
    }
  }
  // I-2 (FOR SHARE, not FOR KEY SHARE; mutation M13): an UPDATE of the caller's role row that changes
  // no key value still waits for an acknowledgement, and an acknowledgement waits for it. Under FOR KEY
  // SHARE neither waits. Every tenure-ending statement is blocked by both modes (record §4.3.1); this
  // case pins the stronger mode so an added non-key column could never end tenure unobserved.
  {
    const touch = `update public.user_roles set role = role where user_id = '${A}' and role = 'admin'`;
    {
      const alert = await testAlert();
      await open(S1, A); json(await S1.run(ackSql(alert, randomUUID())), 'role touch (i) ack');
      await open(S3, null); const pending = S3.run(touch);
      await waitingOnLock(S3, 'role touch (i)');
      await close(S1, 'commit');
      assert.equal((await pending).sqlstate, '00000'); await close(S3, 'rollback');
      assert.equal(await ackRows(alert), 1);
    }
    {
      const alert = await testAlert();
      await open(S3, null); await ok(S3, touch);
      await open(S1, A); const pending = S1.run(ackSql(alert, randomUUID()));
      await waitingOnLock(S1, 'role touch (ii)');
      await close(S3, 'commit');
      assert.equal(json(await pending, 'role touch (ii) ack').replayed, false, 'the row still grants admin: acknowledged after the wait'); await close(S1, 'commit');
      assert.equal(await ackRows(alert), 1);
    }
    console.log('ok I-2 a role-row UPDATE that changes no key waits for an acknowledgement, and the acknowledgement waits for it (FOR SHARE)');
  }
  // Codex condition 3: two recipient changes. The second waits; history times follow the commit order.
  {
    const before = Number(await value('select count(*) from private.operations_alert_recipient_history'));
    await open(S1, null); await ok(S1, setRecipientSql(C));
    await open(S2, null); const pending = S2.run(setRecipientSql(B));
    await waitingOnLock(S2, 'two recipient changes');
    await sleep(50);
    await close(S1, 'commit');
    assert.equal((await pending).sqlstate, '00000'); await close(S2, 'commit');
    const rows = (await value(`select string_agg(user_id::text || '@' || set_at, ',' order by id) from (select * from private.operations_alert_recipient_history order by id desc limit 2) h`)).split(',');
    assert.equal(Number(await value('select count(*) from private.operations_alert_recipient_history')), before + 2);
    const [c, b] = rows.map(r => r.split('@'));
    assert.equal(c[0], C); assert.equal(b[0], B);
    assert.equal(await value(`select '${b[1]}'::timestamptz > '${c[1]}'::timestamptz + interval '40 milliseconds'`), 't',
      'the second change\'s time is taken after the first committed (not when it started waiting)');
    assert.equal(await value(`select (select set_at from private.operations_alert_recipient) = '${b[1]}'::timestamptz`), 't');
    console.log('ok recipient changes serialize: the waiting change takes its time after the first commits');
    await value(setRecipientSql(A));
  }

  // Codex condition 1: two webhook checks on the same episodes. Fresh episodes, then episodes whose
  // alerts have all expired (E-4: one new generation each), each with the holder committing and
  // rolling back.
  const events = Array.from({ length: 3 }, (_, i) => `evt_o2c_${run}_${i}`);
  await value(`insert into public.money_webhook_events(event_id,event_type,payload,status,attempt_count,received_at) values
    ${events.map((e, i) => `('${e}','checkout_expired','{}','failed',2, now() - interval '1 hour' + interval '${i} seconds')`).join(',')}`);
  const mine = `subject_ref in (${events.map(e => `'${e}'`).join(',')})`;
  const generations = async () => (await value(`select coalesce(string_agg(subject_ref || ':' || generation, ',' order by subject_ref, generation), '') from private.operations_alerts where ${mine}`));
  const total = async () => Number(await value('select count(*) from private.operations_alerts'));
  const checkSql = 'select public.admin_check_webhook_alerts(500)';
  const expireMine = () => value(`set session_replication_role = replica; update private.operations_alerts set created_at = now() - interval '91 days' where ${mine}; set session_replication_role = origin`);
  // One round: S1 checks and holds; S2 checks and is observed waiting on S1's episode lock (an
  // advisory lock, before it reads anything); S1 ends. Without the episode lock (mutation M5) S2 would
  // instead read, try the same insert and wait on S1's uncommitted row ('Lock:transactionid'): the
  // outcome is the same (record §4.3.1), but the serialization point Codex condition 1 requires is not.
  async function round(label, how) {
    const t0 = await total();
    await open(S1, A); const r1 = json(await S1.run(checkSql), `${label}: first check`);
    await open(S2, A); const pending = S2.run(checkSql);
    assert.equal(await waitingOnLock(S2, label), 'Lock:advisory', `${label}: the second check waits on the episode lock, not on a row`);
    await close(S1, how);
    const r2 = json(await pending, `${label}: second check`); await close(S2, 'commit');
    for (const r of [r1, r2]) assert.equal(r.listed, r.created + r.already_alerted + r.over_limit, `${label}: listed = created + already_alerted + over_limit`);
    assert.equal(await total() - t0, (how === 'commit' ? r1.created : 0) + r2.created, `${label}: created counts sum to the rows written`);
    return { r1, r2 };
  }
  // Fresh episodes, the holder rolls back: the waiting check writes generation 1 once per episode.
  await round('fresh episodes, first rolls back', 'rollback');
  assert.equal(await generations(), events.map(e => `${e}:1`).join(','));
  console.log('ok webhook checks on fresh episodes, first rolls back: the waiting check writes one generation 1 per episode');
  // Expired episodes (every generation past the cutoff), the holder rolls back: one generation 2 each.
  await expireMine();
  await round('expired episodes, first rolls back', 'rollback');
  assert.equal(await generations(), events.map(e => [`${e}:1`, `${e}:2`]).flat().join(','));
  console.log('ok webhook checks on expired episodes, first rolls back: the waiting check writes one generation 2 per episode');
  // Fresh episodes with the holder committing.
  {
    const fresh = Array.from({ length: 3 }, (_, i) => `evt_o2c_${run}_c${i}`);
    await value(`insert into public.money_webhook_events(event_id,event_type,payload,status,attempt_count,received_at) values
      ${fresh.map((e, i) => `('${e}','checkout_expired','{}','failed',2, now() - interval '50 minutes' + interval '${i} seconds')`).join(',')}`);
    const { r2 } = await round('fresh episodes, first commits', 'commit');
    assert.equal(await value(`select string_agg(subject_ref || ':' || generation, ',' order by subject_ref) from private.operations_alerts where subject_ref like 'evt_o2c_${run}_c%'`),
      fresh.map(e => `${e}:1`).join(','), 'one alert per fresh episode');
    assert.equal(r2.created, 0, 'the waiting check creates nothing');
    console.log('ok webhook checks on fresh episodes, first commits: one alert per episode; the waiting check finds them alerted');
  }
  // Expired episodes with the holder committing: one generation 3 per episode, none from the waiter.
  {
    await expireMine();
    const { r2 } = await round('expired episodes, first commits', 'commit');
    assert.equal(await generations(), events.map(e => [`${e}:1`, `${e}:2`, `${e}:3`]).flat().join(','), 'exactly one new generation per expired episode');
    assert.equal(r2.created, 0, 'the waiting check creates nothing');
    console.log('ok webhook checks on expired episodes, first commits: one generation 3 per episode, none from the waiting check');
  }

  // The producer path against recipient and admin-role changes (C-2 and Codex condition 2 for the
  // webhook check, which holds the same two locks as an acknowledgement). (i) The check first: the
  // change waits for its commit, so every alert it wrote was written while its caller was the admin
  // recipient. (ii) The change first: the check waits, then is refused (42501) and writes nothing.
  {
    let tag = 0;
    const qualifying = async () => {
      const ids = Array.from({ length: 2 }, (_, i) => `evt_o2c_${run}_x${tag}_${i}`); tag++;
      await value(`insert into public.money_webhook_events(event_id,event_type,payload,status,attempt_count,received_at) values
        ${ids.map((e, i) => `('${e}','checkout_expired','{}','failed',2, now() - interval '40 minutes' + interval '${i} seconds')`).join(',')}`);
      return ids;
    };
    const alertsOf = async ids => Number(await value(`select count(*) from private.operations_alerts where subject_ref in (${ids.map(e => `'${e}'`).join(',')})`));
    const changes = {
      recipient: { dml: setRecipientSql(C), keep: true, restore: () => value(setRecipientSql(A)) },
      'role delete': { dml: `delete from public.user_roles where user_id = '${A}' and role = 'admin'`, keep: false,
        restore: () => value(`insert into public.user_roles(user_id,role) values ('${A}','admin') on conflict do nothing`) },
      'role change': { dml: `update public.user_roles set role = 'moderator' where user_id = '${A}' and role = 'admin'`, keep: false,
        restore: () => value(`update public.user_roles set role = 'admin' where user_id = '${A}' and role = 'moderator'`) },
    };
    for (const [name, c] of Object.entries(changes)) {
      {
        const ids = await qualifying();
        await open(S1, A); const r = json(await S1.run(checkSql), `check vs ${name} (i)`);
        assert.ok(r.created >= ids.length, `check vs ${name} (i): the check alerts the new events`);
        await open(S3, null); const pending = S3.run(c.dml);
        await waitingOnLock(S3, `check vs ${name} (i)`);
        await close(S1, 'commit');
        assert.equal((await pending).sqlstate, '00000'); await close(S3, c.keep ? 'commit' : 'rollback');
        assert.equal(await alertsOf(ids), ids.length, `check vs ${name} (i): its alerts are committed`);
        if (c.keep) {
          assert.equal(await value(`select (select set_at from private.operations_alert_recipient) > (select max(created_at) from private.operations_alerts
            where subject_ref in (${ids.map(e => `'${e}'`).join(',')}))`), 't', `check vs ${name} (i): the change's time follows the check's alerts`);
          await c.restore();
        }
        console.log(`ok check vs ${name} (i) check first: the ${name} waits for the check's commit`);
      }
      {
        const ids = await qualifying(); const t0 = await total();
        await open(S3, null); await ok(S3, c.dml);
        await open(S1, A); const pending = S1.run(checkSql);
        await waitingOnLock(S1, `check vs ${name} (ii)`);
        await close(S3, 'commit');
        const second = await pending; await close(S1, 'rollback');
        assert.equal(second.sqlstate, '42501', `check vs ${name} (ii): refused after the ${name} committed`);
        assert.equal(await total(), t0, `check vs ${name} (ii): nothing written`);
        assert.equal(await alertsOf(ids), 0);
        await c.restore();
        assert.equal(await recipient(), A); assert.equal(await value(`select public.has_role('${A}', 'admin')`), 't');
        console.log(`ok check vs ${name} (ii) ${name} first: the check waits, then 42501, nothing written`);
      }
    }
    // The (ii) events are still unalerted; the next check alerts them, so later cases start clean.
    await open(S1, A); json(await S1.run(checkSql), 'catch-up check'); await close(S1, 'commit');
  }

  // Every recipient-only write path and both owner steps refuse any isolation other than READ
  // COMMITTED (55000) and write nothing. This is the M4 argument's isolation precondition: a producer
  // only ever reads after its episode lock with a fresh statement snapshot. The detector's own
  // refusal is in scripts/sla-detector-concurrency.mjs.
  {
    const alert = await testAlert();
    const before = await value(`select (select count(*) from private.operations_alerts) || '/' || (select count(*) from private.operations_alert_acknowledgements)
      || '/' || (select count(*) from private.operations_alert_recipient_history)`);
    for (const level of ['repeatable read', 'serializable']) {
      for (const [label, sub, sql] of [['webhook check', A, checkSql], ['acknowledgement', A, ackSql(alert, randomUUID())],
          ['recipient setting', null, setRecipientSql(C)], ['test alert', null, `select private.operations_alert_send_test('${randomUUID()}')`]]) {
        await ok(S1, `begin isolation level ${level}`);
        if (sub) await ok(S1, claims(sub));
        const r = await S1.run(sql); await close(S1, 'rollback');
        assert.equal(r.sqlstate, '55000', `${label} at ${level}: refused with 55000 (got ${r.sqlstate})`);
      }
    }
    assert.equal(await value(`select (select count(*) from private.operations_alerts) || '/' || (select count(*) from private.operations_alert_acknowledgements)
      || '/' || (select count(*) from private.operations_alert_recipient_history)`), before, 'isolation refusals write nothing');
    console.log('ok webhook check, acknowledgement, recipient setting and test alert refuse REPEATABLE READ and SERIALIZABLE (55000), writing nothing');
  }

  // No deadlock: the SLA producer (an observation inserted as owner, held open), a webhook check, an
  // acknowledgement and a detector scan run at once and all complete. The held insert and the scan are
  // rolled back so no committed observation is left for the SLA suites.
  {
    const alert = await testAlert();
    const runKey = randomUUID();
    await open(S3, null);
    await ok(S3, `insert into private.operations_sla_detector_runs(id,actor,applied_limit,rule_set,evaluated_at,started_at) values ('${runKey}','${B}',200,'synthetic O2',now(),clock_timestamp())`);
    await ok(S3, `insert into private.operations_sla_observations(run_id,rule_id,queue,item_kind,subject_id,request_id,due_at,evaluated_at,observed_at)
      values ('${runKey}','T-5','fulfillment','confirmation_overdue','${randomUUID()}',null,now() - interval '1 hour',now(),clock_timestamp())`);
    assert.equal(await ok(S3, `select count(*) from private.operations_alerts where run_id = '${runKey}'`), '1', 'the held insert produced its alert');
    const scanKey = await value(`select (lpad(to_hex(floor(extract(epoch from clock_timestamp()) * 1000)::bigint), 12, '0') || '7000' || '8' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 15))::uuid`);
    const work = [
      (async () => { await open(S1, A); const r = await S1.run(checkSql); await close(S1, 'commit'); return r; })(),
      (async () => { await open(S2, A); const r = await S2.run(ackSql(alert, randomUUID())); await close(S2, 'commit'); return r; })(),
    ];
    const results = await Promise.all(work);
    for (const r of results) assert.equal(r.sqlstate, '00000', `concurrent work completes (${r.out})`);
    await open(S1, B); const scan = json(await S1.run(`select public.admin_detect_sla_breaches('${scanKey}', 200)`), 'scan'); await close(S1, 'rollback');
    assert.ok(['complete', 'partial', 'skipped'].includes(scan.outcome));
    await close(S3, 'rollback');
    assert.equal(await value(`select count(*) from private.operations_alerts where run_id = '${runKey}'`), '0', 'the rolled-back insert left no alert');
    console.log('ok the SLA producer, a webhook check, an acknowledgement and a scan at once: no deadlock, all complete');
  }

  // C-4: one test-alert key in two sessions: commit -> replayed; rollback -> created. One row.
  for (const how of ['commit', 'rollback']) {
    const k = randomUUID();
    await open(S1, null); assert.equal(JSON.parse(await ok(S1, `select private.operations_alert_send_test('${k}')`)).created, true);
    await open(S2, null); const pending = S2.run(`select private.operations_alert_send_test('${k}')`);
    await waitingOnLock(S2, `test alert, first ${how}s`);
    await close(S1, how);
    const second = json(await pending, `test alert ${how}`); await close(S2, 'commit');
    assert.equal(second.created, how === 'rollback'); assert.equal(second.replayed, how === 'commit');
    assert.equal(await value(`select count(*) from private.operations_alerts where rule_id = 'TEST' and episode = '${k}'`), '1');
    console.log(`ok C-4 one test key in two sessions, first ${how}s: one row; the second ${how === 'commit' ? 'replays' : 'creates it'}`);
  }

  assert.equal(await tenure(), 0, 'every acknowledgement lies within its actor\'s tenure');
  assert.equal(await value(`select count(*) from (select rule_id, item_kind, subject_ref, episode, generation from private.operations_alerts group by 1,2,3,4,5 having count(*) > 1) d`), '0');
  console.log('operator-alerts concurrency: all cases passed');
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  // Terminate any session still inside a statement, roll back the rest, then restore state.
  try {
    for (const s of [S1, S2, S3]) {
      if (s.pid && s.busy) await owner.run(`select pg_terminate_backend(${s.pid})`);
    }
    for (const s of [S1, S2, S3]) {
      if (!s.busy) { try { await s.run('rollback'); } catch { /* session may be gone */ } }
    }
    await owner.run(`insert into public.user_roles(user_id,role) values ('${A}','admin') on conflict do nothing`);
    await owner.run(`delete from public.user_roles where user_id = '${A}' and role = 'moderator'`);
    if (prior !== null) {
      if (prior === '') await owner.run('delete from private.operations_alert_recipient');
      else if (prior !== await recipient()) await owner.run(`select private.operations_alert_set_recipient((select email from auth.users where id = '${prior}'))`);
      const now = await recipient();
      if (now !== prior) { console.error(`cleanup: recipient not restored (have ${now ? 'an account' : 'none'})`); failed = true; }
    }
  } catch (error) {
    console.error('cleanup failed', error);
    failed = true;
  }
  for (const s of sessions) { if (s.busy) s.kill(); else await Promise.race([s.end(), sleep(5000)]); }
  clearTimeout(watchdog);
  process.exitCode = failed ? 1 : 0;
}
