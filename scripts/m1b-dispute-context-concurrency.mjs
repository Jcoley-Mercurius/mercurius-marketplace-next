// TRACE-162 (Phase 7 M1-B): dispute decision money context across real sessions and commits. Migration
// 20261216001000; plan governance/PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md revision 3 §4 (lock order
// L1 request advisory lock → L2 dispute → L3 request row → L4 obligation FOR SHARE; S1/S3 reference reads);
// record governance/PHASE-7-AUDIT-COMPLETENESS-M1B.md. Single-session cases are SQL 144.
//
// Ordering is forced, never slept: one session holds its transaction open and the other is observed
// waiting on a lock in pg_stat_activity (wait_event_type = 'Lock') before the first commits. The wait event
// names the lock that orders the pair (advisory = L1, transactionid/tuple = a row lock, here L4 against the
// obligation FOR UPDATE), so a mutation that drops L4 fails the forced cases. Every wait has a deadline,
// every session runs with lock_timeout and statement_timeout, and a watchdog ends the process.
//
// Cases (each writer in both orders, then unforced races; no 40P01, and no 55000 outside C-B7):
//   C-B1  snapshot publication (public.money_publish_snapshot) creates the obligation under L1.
//   C-B2  money_operator_place_hold (obligation FOR UPDATE; conflicts at L4, not L1).
//   C-B3  money_operator_release_hold (obligation FOR UPDATE).
//   C-B4  refund authorization through the kernel public.money_authorize_refund (obligation FOR UPDATE).
//         The plan expected money_operator_execute_review to meet the recorder at L1; for refund
//         authorization it takes only the subject lock and then the obligation, so the conflict is at L4.
//   C-B5  payout preparation (public.money_prepare_ach → money_lock_lifecycle, L1): a resolved decision
//         lets the item be created after it commits; an unresolved one leaves the lifecycle hold.
//   C-B7  the isolation guard (20261217001000; record §12). S1/S3 are fresh only in READ COMMITTED, where each
//         statement takes a new snapshot after L1-L4. A REPEATABLE READ, SERIALIZABLE or READ UNCOMMITTED
//         transaction whose snapshot predates a committed hold is refused with 55000 and writes nothing;
//         the same decision in READ COMMITTED then lists that hold. Replays are refused outside READ
//         COMMITTED and replay as before inside it. The refusal comes before L1 and after the
//         authorization and request-key checks. SQL 145 proves the guard is the only change.
// The context row must equal the committed state its decision observed: a writer that committed first is
// in it, a writer that waited is not. Fixtures are synthetic (example.invalid users, IDs prefixed by a
// per-run tag, ACH periods in a per-run far-future range) and stay; CI runs this script after M1-A's and
// then resets the stack. The admin roles and finance authorities this script adds are removed.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';

const container = process.env.R0_DB_CONTAINER ?? 'supabase_db_mercurius-phase5-isolated';
const psqlArgs = ['exec', '-i', container, 'psql', '-X', '-q', '-At', '-U', 'postgres', '-d', 'postgres'];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const WAIT_MS = 15_000;
const STATEMENT_MS = 30_000;
const RACES = 5;
const watchdog = setTimeout(() => { console.error('m1b-dispute-context-concurrency: watchdog expired after 15 minutes'); process.exit(2); }, 900_000);
watchdog.unref();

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
    // The marker line is "<marker>:<SQLSTATE> <LAST_ERROR_MESSAGE>"; the message counts only on failure.
    const [sqlstate, ...message] = out.slice(at + waiter.marker.length, end).trim().split(' ');
    out = out.slice(end + 1);
    const { resolve, timer } = waiter;
    clearTimeout(timer);
    waiter = null;
    resolve({ out: sqlstate === '00000' ? body : `${body} ${message.join(' ')}`.trim(), sqlstate });
  };
  child.stdout.on('data', chunk => { out += chunk; check(); });
  child.stderr.on('data', () => {});
  const s = {
    name, pid: null, busy: false,
    run(statement) {
      assert.equal(waiter, null, `${name}: one statement at a time`);
      const marker = `__m1b_done_${++count}__ `;
      s.busy = true;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`${name}: no answer within ${STATEMENT_MS} ms to ${statement.slice(0, 80)}`)), STATEMENT_MS);
        waiter = { marker, resolve: value => { s.busy = false; resolve(value); }, timer };
        child.stdin.write(`${statement};\n\\echo ${marker}:SQLSTATE :LAST_ERROR_MESSAGE\n`);
      });
    },
    end() { child.stdin.end(); return new Promise(resolve => child.on('close', resolve)); },
    kill() { child.kill('SIGKILL'); },
  };
  sessions.push(s);
  return s;
}

const owner = session('owner');
const S1 = session('S1'), S2 = session('S2');
async function value(statement) {
  const { out, sqlstate } = await owner.run(statement);
  assert.equal(sqlstate, '00000', `${statement.slice(0, 100)} failed with ${sqlstate} ${out}`);
  return out;
}
async function ok(s, statement) {
  const { sqlstate, out } = await s.run(statement);
  assert.equal(sqlstate, '00000', `${s.name}: ${statement.slice(0, 100)} failed with ${sqlstate} ${out}`);
  return out;
}
const claims = sub => `set local role authenticated; set local request.jwt.claims = '${JSON.stringify({ role: 'authenticated', sub })}'`;
async function open(s, sub) { await ok(s, 'begin'); if (sub) for (const x of claims(sub).split('; ')) await ok(s, x); }
async function waitingOnLock(s, label) {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const w = await value(`select coalesce(wait_event_type, '') || ':' || coalesce(wait_event, '') from pg_stat_activity where pid = ${s.pid}`);
    if (w.startsWith('Lock:')) return w;
    if (Date.now() > deadline) throw new Error(`${label}: ${s.name} was not observed waiting on a lock within ${WAIT_MS} ms (state ${w})`);
    await sleep(25);
  }
}
const isAdvisory = w => w === 'Lock:advisory';
const isRow = w => w === 'Lock:transactionid' || w === 'Lock:tuple';

// Per-run synthetic identities: <tag>-000<type>-4000-8000-<n>.
const run = randomBytes(4).toString('hex');
const id = (type, n) => `${run}-000${type}-4000-8000-${String(n).padStart(12, '0')}`;
const u = n => id(1, n), c = n => id(2, n), r = n => id(3, n), k = n => id(4, n), q = n => id(5, n), d = n => id(6, n), a = n => id(7, n);
const X = u(3), Y = u(4), H = u(5), V = u(6), C = c(1), APP = a(1);
// ACH batches may not overlap in period: each run takes its own eight-day slots far in the future.
const periodBase = 3000 + (parseInt(run, 16) % 2000) * 3;
const period = w => `(date '${periodBase}-01-01' + ${w * 8})`;
const note = 'Synthetic M1-B concurrency';

const terms = w => `jsonb_build_object('service', 10000, 'addons', 0, 'discount', 0, 'adjustment', 0, 'subtotal', 10000, 'tax', 700, 'tip', 1000,
  'deposit', 0, 'total', 11700, 'currency', 'usd', 'source_version', private.money_source('${r(w)}')->>'version', 'policy_version', 'CFG-005',
  'tax_evidence', 'synthetic', 'reason', '${note}', 'expires_at', date_trunc('day', now()) + interval '2 days')`;
const asUser = (sub, statement) => `do $$ begin perform set_config('request.jwt.claims', '${JSON.stringify({ role: 'authenticated', sub })}', true); ${statement}; perform set_config('request.jwt.claims', '', true); end $$`;
const approve = command => asUser(Y, `perform public.money_approve_review('${X}', ${command}, 'Synthetic separate approval')`);
const snapshotCommand = w => `jsonb_build_object('operation', 'snapshot', 'request', '${r(w)}'::uuid, 'terms', ${terms(w)})`;
const publishSql = w => `select public.money_publish_snapshot('${r(w)}', ${terms(w)}, '${X}', '${Y}') is not null`;
const obligation = w => value(`select coalesce((select id::text from public.money_obligations where service_request_id = '${r(w)}'), '')`);

// World w: a completed request with an accepted quote by provider C, homeowner-confirmed `confirmedHours`
// ago and then disputed (the flag and an open dispute d(w)); with `published`, a two-person snapshot; with
// `captured`, a captured checkout attempt; with `confirmed`, the money lifecycle confirmation.
async function world(w, { published = false, captured = false, confirmed = false, confirmedHours = 1 } = {}) {
  await ok(owner, 'begin');
  for (const statement of [
    `insert into public.service_requests(id, customer_id, contractor_id, service_type, address, zip_code, service_catalog_id, matching_status, scheduled_start_at)
      values ('${r(w)}', '${H}', '${C}', 'house-cleaning', 'Synthetic M1-B', '33901', 'house-cleaning', 'matched', now() + interval '100 hours')`,
    `insert into public.request_quotes(id, request_id, revision, amount, sender_id, reason, status, decision_actor, decided_at)
      values ('${q(w)}', '${r(w)}', 1, 117, '${X}', 'Synthetic quote', 'accepted', '${H}', now())`,
    `update public.service_requests set status = 'scheduled', current_quote_id = '${q(w)}', quote_revision = 1, quote_status = 'accepted' where id = '${r(w)}'`,
    `update public.service_requests set status = 'vendor_completed', vendor_completed_at = now() - interval '4 days', photo_proof_urls = array['synthetic-proof'] where id = '${r(w)}'`,
    `update public.service_requests set status = 'completed', homeowner_confirmed_at = now() - interval '${confirmedHours} hours' where id = '${r(w)}'`,
  ]) await ok(owner, statement);
  if (published) {
    await ok(owner, approve(snapshotCommand(w)));
    await ok(owner, publishSql(w));
  }
  if (captured) {
    await ok(owner, `update public.money_obligations set captured = 11700 where service_request_id = '${r(w)}'`);
    await ok(owner, `insert into public.money_checkout_attempts(obligation_id, snapshot_id, customer_id, mode, amount, currency, business_key, stripe_idempotency_key, stripe_payment_id, status, expires_at, completed_at)
      select o.id, o.current_snapshot_id, '${H}', 'full', 11700, 'usd', 'm1b-c-${run}-${w}', 'm1b-c-idem-${run}-${w}', 'pi_m1b_${run}_${w}', 'captured', now() + interval '1 day', now()
      from public.money_obligations o where o.service_request_id = '${r(w)}'`);
  }
  if (confirmed) {
    await ok(owner, `insert into public.money_lifecycle_confirmations(request_id, homeowner_id, contractor_id, confirmed_at)
      select id, customer_id, contractor_id, homeowner_confirmed_at from public.service_requests where id = '${r(w)}'`);
  }
  await ok(owner, `update public.service_requests set disputed = true where id = '${r(w)}'`);
  await ok(owner, `insert into public.disputes(id, job_id, homeowner_id, vendor_id, reason, status) values ('${d(w)}', '${r(w)}', '${H}', '${C}', 'Synthetic M1-B dispute', 'open')`);
  await ok(owner, 'commit');
}
const decideSql = (w, key, from, to) => `select public.admin_decide_dispute('${d(w)}', '${k(key)}', '${from}', 0, '${to}', '${note}') is not null`;
// The context row of decision k(key): obl|holds|refunds|items|before|after, IDs as given.
async function context(key) {
  const line = await value(`select concat_ws('|', coalesce(x.obligation_id::text, '-'), array_to_string(x.open_hold_ids, ','),
      array_to_string(x.pending_refund_authorization_ids, ','), array_to_string(x.payout_item_ids, ','),
      x.copied_lifecycle_blocker_before::text, x.copied_lifecycle_blocker_after::text)
    from private.dispute_decision_money_context x join public.dispute_decisions dd on dd.id = x.decision_id where dd.request_key = '${k(key)}'`);
  assert.ok(line, `no context row for decision ${k(key)}`);
  const [obl, holds, refunds, items, before, after] = line.split('|');
  const list = s => (s ? s.split(',') : []);
  return { obl: obl === '-' ? null : obl, holds: list(holds), refunds: list(refunds), items: list(items), before, after };
}

// A forced pair: `first` runs its statement in S_a and holds the transaction; `second` runs in S_b and must be
// observed waiting on a lock of kind `expect` (a predicate on the wait event); then both commit in order.
async function forced(label, first, second, expect) {
  await open(first.s, first.sub);
  await ok(first.s, first.sql);
  await open(second.s, second.sub);
  const pending = second.s.run(second.sql);
  const w = await waitingOnLock(second.s, label);
  assert.ok(expect(w), `${label}: ${second.s.name} waited on ${w}, not the expected lock`);
  await ok(first.s, 'commit');
  const res = await pending;
  if (res.sqlstate === '00000') await ok(second.s, 'commit'); else await ok(second.s, 'rollback');
  return { wait: w, second: res };
}
// An unforced race of two transactions; both must commit (or the writer may meet an expected refusal).
async function race(label, one, two) {
  await open(one.s, one.sub); await open(two.s, two.sub);
  const results = await Promise.all([one, two].map(async x => {
    const res = await x.s.run(x.sql);
    await ok(x.s, res.sqlstate === '00000' ? 'commit' : 'rollback');
    return res;
  }));
  for (const res of results) assert.ok(!['40P01', '55000'].includes(res.sqlstate), `${label}: ${res.sqlstate} ${res.out}`);
  return results;
}

let failed = false;
try {
  for (let attempt = 0; ; attempt++) {
    try { assert.equal(await value('select 1'), '1'); break; }
    catch (error) { if (attempt === 29) throw error; await sleep(1000); }
  }
  for (const s of [S1, S2]) {
    s.pid = Number(await ok(s, 'select pg_backend_pid()'));
    await ok(s, `set lock_timeout = '${WAIT_MS + 5000}ms'`);
    await ok(s, `set statement_timeout = '${STATEMENT_MS - 2000}ms'`);
  }
  // Two finance admins (X decides and requests, Y approves), a homeowner H, and an onboarded provider C.
  await ok(owner, 'begin');
  for (const statement of [
    `insert into auth.users(id, email) values ('${X}', 'm1b-c-${run}-x@example.invalid'), ('${Y}', 'm1b-c-${run}-y@example.invalid'),
      ('${H}', 'm1b-c-${run}-h@example.invalid'), ('${V}', 'm1b-c-${run}-v@example.invalid')`,
    `delete from public.user_roles where user_id = '${V}'`,
    `insert into public.user_roles(user_id, role) values ('${X}', 'admin'), ('${Y}', 'admin'), ('${V}', 'vendor')`,
    `insert into public.money_authorities(user_id, granted_by, reason) values ('${X}', '${Y}', '${note}'), ('${Y}', '${X}', '${note}')`,
    `insert into private.r0_trial_admissions(homeowner_id, zip_code, service_id, granted_by) values ('${H}', '33901', 'house-cleaning', '${Y}')`,
    `insert into public.contractors(id, user_id, name, is_active) values ('${C}', '${V}', 'Synthetic M1-B provider', false)`,
    `insert into public.vendor_applications(id, business_name, first_name, last_name, email, phone, contractor_id)
      values ('${APP}', 'Synthetic M1-B provider', 'Test', 'Fixture', 'm1b-c-${run}-app@example.invalid', 'synthetic', '${C}')`,
    asUser(X, `perform public.vendor_begin_review('${C}', (select v.id from public.vendor_application_versions v where v.application_id = '${APP}' order by v.revision desc limit 1));
      perform public.vendor_record_evidence('${C}', kind, 'synthetic-rule', 'private-synthetic-' || kind, now() - interval '1 hour', now() + interval '1 year')
        from unnest(array['identity','agreement','coverage','license','insurance','bank_authorization','profile_pricing','availability','test_notification']) kind;
      perform public.vendor_decide_onboarding('${C}', 1, 'activate', 'Synthetic review', 'm1b-c-activate-${run}')`),
  ]) await ok(owner, statement);
  await ok(owner, 'commit');
  const contextsBefore = Number(await value('select count(*) from private.dispute_decision_money_context'));
  let w = 0, key = 0;

  // C-B1: publication against the recorder. Recorder first: the publisher waits on L1 and the context has no
  // obligation. Publisher first: the recorder waits on L1 and the context carries the new obligation.
  {
    w += 1; await world(w);
    await ok(owner, approve(snapshotCommand(w)));
    const kk = ++key;
    const x = await forced('C-B1 recorder first', { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'vendor_contacted') },
      { s: S2, sql: publishSql(w) }, isAdvisory);
    assert.equal(x.second.sqlstate, '00000', `C-B1 recorder first: the publication proceeds after the decision (${x.second.out})`);
    const ctx = await context(kk), obl = await obligation(w);
    assert.ok(obl, 'C-B1 recorder first: the obligation exists after both commit');
    assert.deepEqual([ctx.obl, ctx.holds, ctx.refunds, ctx.items, ctx.before, ctx.after], [null, [], [], [], 'true', 'true'],
      'C-B1 recorder first: the context records no obligation');
    console.log(`ok C-B1 recorder first: publisher waited on ${x.wait}; context without obligation`);
  }
  {
    w += 1; await world(w);
    await ok(owner, approve(snapshotCommand(w)));
    const kk = ++key;
    const x = await forced('C-B1 publisher first', { s: S2, sql: publishSql(w) },
      { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'vendor_contacted') }, isAdvisory);
    assert.equal(x.second.sqlstate, '00000', `C-B1 publisher first: the decision proceeds (${x.second.out})`);
    const ctx = await context(kk);
    assert.equal(ctx.obl, await obligation(w), 'C-B1 publisher first: the context carries the committed obligation');
    console.log(`ok C-B1 publisher first: recorder waited on ${x.wait}; context carries the obligation`);
  }

  // C-B2: placing a hold. The operator command locks the obligation FOR UPDATE; the recorder holds it FOR SHARE.
  const holdKey = (w, n) => `m1b-c-hold-${run}-${w}-${n}`;
  const placeSql = (w, obl, n = 1) => `select public.money_operator_place_hold('${obl}', '${note}', 'synthetic evidence', '${holdKey(w, n)}') is not null`;
  const holdId = (w, n = 1) => value(`select coalesce((select id::text from public.money_holds where business_key = '${holdKey(w, n)}'), '')`);
  {
    w += 1; await world(w, { published: true }); const obl = await obligation(w); const kk = ++key;
    const x = await forced('C-B2 recorder first', { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'vendor_contacted') },
      { s: S2, sub: Y, sql: placeSql(w, obl) }, isRow);
    assert.equal(x.second.sqlstate, '00000', `C-B2 recorder first: the hold is placed after the decision (${x.second.out})`);
    const ctx = await context(kk);
    assert.equal(ctx.obl, obl); assert.deepEqual(ctx.holds, [], 'C-B2 recorder first: the later hold is not in the context');
    assert.ok(await holdId(w), 'C-B2 recorder first: the hold exists');
    console.log(`ok C-B2 recorder first: hold placement waited on ${x.wait} (L4), context without the hold`);
  }
  {
    w += 1; await world(w, { published: true }); const obl = await obligation(w); const kk = ++key;
    const x = await forced('C-B2 hold first', { s: S2, sub: Y, sql: placeSql(w, obl) },
      { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'vendor_contacted') }, isRow);
    assert.equal(x.second.sqlstate, '00000', `C-B2 hold first: the decision proceeds (${x.second.out})`);
    const ctx = await context(kk);
    assert.deepEqual(ctx.holds, [await holdId(w)], 'C-B2 hold first: the committed hold is in the context');
    console.log(`ok C-B2 hold first: recorder waited on ${x.wait} at L4; context carries the hold`);
  }

  // C-B3: releasing a hold placed earlier.
  const releaseSql = hold => `select public.money_operator_release_hold('${hold}', '${note}', 'synthetic evidence') is not null`;
  const placeCommitted = async (w, obl) => { await ok(owner, asUser(Y, `perform public.money_operator_place_hold('${obl}', '${note}', 'synthetic evidence', '${holdKey(w, 1)}')`)); return holdId(w); };
  {
    w += 1; await world(w, { published: true }); const obl = await obligation(w); const hold = await placeCommitted(w, obl); const kk = ++key;
    const x = await forced('C-B3 recorder first', { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'vendor_contacted') },
      { s: S2, sub: Y, sql: releaseSql(hold) }, isRow);
    assert.equal(x.second.sqlstate, '00000', `C-B3 recorder first: the release follows (${x.second.out})`);
    assert.deepEqual((await context(kk)).holds, [hold], 'C-B3 recorder first: the hold was open when the decision read it');
    assert.equal(await value(`select count(*) from public.money_hold_resolutions where hold_id = '${hold}'`), '1');
    console.log(`ok C-B3 recorder first: release waited on ${x.wait}; context carries the then-open hold`);
  }
  {
    w += 1; await world(w, { published: true }); const obl = await obligation(w); const hold = await placeCommitted(w, obl); const kk = ++key;
    const x = await forced('C-B3 release first', { s: S2, sub: Y, sql: releaseSql(hold) },
      { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'vendor_contacted') }, isRow);
    assert.equal(x.second.sqlstate, '00000', `C-B3 release first: the decision proceeds (${x.second.out})`);
    assert.deepEqual((await context(kk)).holds, [], 'C-B3 release first: the released hold is not open in the context');
    console.log(`ok C-B3 release first: recorder waited on ${x.wait} at L4; context without the released hold`);
  }

  // C-B4: refund authorization through the kernel, approved by Y for X's exact command.
  const refundKey = w => `m1b-c-refund-${run}-${w}`;
  const refundCommand = (w, obl) => `jsonb_build_object('operation', 'refund', 'obligation', '${obl}'::uuid, 'payment', 'pi_m1b_${run}_${w}', 'service', 1000, 'tax', 0, 'tip', 0,
    'key', '${refundKey(w)}', 'policy', 'synthetic policy', 'reason', '${note}')`;
  const refundSql = (w, obl) => `select public.money_authorize_refund('${obl}', 'pi_m1b_${run}_${w}', 1000, 0, 0, '${refundKey(w)}', '${X}', '${Y}', 'synthetic policy', '${note}') is not null`;
  const refundId = w => value(`select coalesce((select id::text from public.money_refund_authorizations where business_key = '${refundKey(w)}'), '')`);
  {
    w += 1; await world(w, { published: true, captured: true }); const obl = await obligation(w); await ok(owner, approve(refundCommand(w, obl))); const kk = ++key;
    const x = await forced('C-B4 recorder first', { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'vendor_contacted') },
      { s: S2, sql: refundSql(w, obl) }, isRow);
    assert.equal(x.second.sqlstate, '00000', `C-B4 recorder first: the authorization follows (${x.second.out})`);
    assert.deepEqual((await context(kk)).refunds, [], 'C-B4 recorder first: the later authorization is not in the context');
    assert.ok(await refundId(w));
    console.log(`ok C-B4 recorder first: refund authorization waited on ${x.wait} (L4, not L1); context without it`);
  }
  {
    w += 1; await world(w, { published: true, captured: true }); const obl = await obligation(w); await ok(owner, approve(refundCommand(w, obl))); const kk = ++key;
    const x = await forced('C-B4 refund first', { s: S2, sql: refundSql(w, obl) },
      { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'vendor_contacted') }, isRow);
    assert.equal(x.second.sqlstate, '00000', `C-B4 refund first: the decision proceeds (${x.second.out})`);
    assert.deepEqual((await context(kk)).refunds, [await refundId(w)], 'C-B4 refund first: the pending authorization is in the context');
    console.log(`ok C-B4 refund first: recorder waited on ${x.wait} at L4; context carries the pending authorization`);
  }

  // C-B5: payout preparation. A funded world confirmed 49 hours ago, its payout held only by the dispute.
  const achCommand = (w, obl) => `jsonb_build_object('operation', 'ach', 'period', ${period(w)}, 'obligations', array['${obl}'::uuid], 'bank_ref', 'private-form', 'reason', '${note}')`;
  const prepareSql = (w, obl) => `select public.money_prepare_ach(${period(w)}, array['${obl}'::uuid], '${X}', '${Y}', 'private-form', '${note}') is not null`;
  const items = obl => value(`select count(*) from public.money_ach_items where obligation_id = '${obl}'`);
  const funded = async w => { await world(w, { published: true, captured: true, confirmed: true, confirmedHours: 49 }); const obl = await obligation(w); await ok(owner, approve(achCommand(w, obl))); return obl; };
  {
    w += 1; const obl = await funded(w); const kk = ++key;
    const x = await forced('C-B5 resolved first', { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'resolved') },
      { s: S2, sql: prepareSql(w, obl) }, isAdvisory);
    assert.equal(x.second.sqlstate, '00000', `C-B5 resolved first: the payout is prepared after the resolution (${x.second.out})`);
    const ctx = await context(kk);
    assert.deepEqual([ctx.items, ctx.before, ctx.after], [[], 'true', 'false'], 'C-B5 resolved first: no item yet; the copied blocker clears');
    assert.equal(await items(obl), '1');
    console.log(`ok C-B5 resolved first: preparation waited on ${x.wait} (L1); item created after, context before=true after=false`);
  }
  {
    w += 1; const obl = await funded(w); const kk = ++key;
    const x = await forced('C-B5 unresolved first', { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'vendor_contacted') },
      { s: S2, sql: prepareSql(w, obl) }, isAdvisory);
    assert.notEqual(x.second.sqlstate, '00000', 'C-B5 unresolved first: the lifecycle hold still refuses the payout');
    assert.match(x.second.out, /Lifecycle dispute or completion hold/);
    const ctx = await context(kk);
    assert.deepEqual([ctx.items, ctx.before, ctx.after], [[], 'true', 'true']);
    assert.equal(await items(obl), '0');
    console.log(`ok C-B5 unresolved first: preparation waited on ${x.wait} then met the lifecycle hold; context before=true after=true`);
  }
  {
    w += 1; const obl = await funded(w); const kk = ++key;
    // Preparation first: under the open dispute it is refused, and PostgreSQL releases a transaction's locks
    // when an error aborts it, so the refused preparation holds no L1 the recorder could wait on. The decision
    // proceeds while that aborted transaction is still open and records no item. A payout item committed
    // before the dispute is SQL 144 T-B2 (funded world 12).
    await open(S2, null);
    const prep = await S2.run(prepareSql(w, obl));
    assert.match(prep.out, /Lifecycle dispute or completion hold/, 'C-B5 preparation first: refused under the open dispute');
    await open(S1, X);
    await ok(S1, decideSql(w, kk, 'open', 'resolved'));
    await ok(S1, 'commit');
    await ok(S2, 'rollback');
    const ctx = await context(kk);
    assert.deepEqual([ctx.items, ctx.before, ctx.after], [[], 'true', 'false']);
    assert.equal(await items(obl), '0');
    console.log('ok C-B5 preparation first: refused under the open dispute, holding no lock after its error; the decision records no item');
  }

  // C-B6: unforced races of every pairing; each context is one of the two committed orders.
  for (let i = 0; i < RACES; i++) {
    { // publication
      w += 1; await world(w); await ok(owner, approve(snapshotCommand(w))); const kk = ++key;
      await race(`C-B6 publication ${i}`, { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'vendor_contacted') }, { s: S2, sql: publishSql(w) });
      const ctx = await context(kk), obl = await obligation(w);
      assert.ok(ctx.obl === null || ctx.obl === obl, `C-B6 publication ${i}: context obligation is none or the committed one`);
    }
    { // hold placement
      w += 1; await world(w, { published: true }); const obl = await obligation(w); const kk = ++key;
      await race(`C-B6 hold ${i}`, { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'vendor_contacted') }, { s: S2, sub: Y, sql: placeSql(w, obl) });
      const holds = (await context(kk)).holds, hold = await holdId(w);
      assert.ok(holds.length === 0 || (holds.length === 1 && holds[0] === hold), `C-B6 hold ${i}`);
    }
    { // hold release
      w += 1; await world(w, { published: true }); const obl = await obligation(w); const hold = await placeCommitted(w, obl); const kk = ++key;
      await race(`C-B6 release ${i}`, { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'vendor_contacted') }, { s: S2, sub: Y, sql: releaseSql(hold) });
      const holds = (await context(kk)).holds;
      assert.ok(holds.length === 0 || (holds.length === 1 && holds[0] === hold), `C-B6 release ${i}`);
    }
    { // refund authorization
      w += 1; await world(w, { published: true, captured: true }); const obl = await obligation(w); await ok(owner, approve(refundCommand(w, obl))); const kk = ++key;
      await race(`C-B6 refund ${i}`, { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'vendor_contacted') }, { s: S2, sql: refundSql(w, obl) });
      const refunds = (await context(kk)).refunds, ra = await refundId(w);
      assert.ok(refunds.length === 0 || (refunds.length === 1 && refunds[0] === ra), `C-B6 refund ${i}`);
    }
    { // payout preparation against a resolving decision
      w += 1; const obl = await funded(w); const kk = ++key;
      const [, prep] = await race(`C-B6 payout ${i}`, { s: S1, sub: X, sql: decideSql(w, kk, 'open', 'resolved') }, { s: S2, sql: prepareSql(w, obl) });
      const ctx = await context(kk);
      assert.deepEqual(ctx.items, [], `C-B6 payout ${i}: a payout item can't precede the resolving decision`);
      assert.equal(await items(obl), prep.sqlstate === '00000' ? '1' : '0', `C-B6 payout ${i}: an item exists iff the preparation committed`);
      if (prep.sqlstate !== '00000') assert.match(prep.out, /Lifecycle dispute or completion hold/, `C-B6 payout ${i}`);
    }
  }
  console.log(`ok C-B6 ${RACES} unforced races of each pairing: every decision committed, no 40P01 or 55000, each context matches a commit order`);

  // C-B7: the isolation guard. Every level other than READ COMMITTED is refused with 55000, before any lock
  // and without writes; READ COMMITTED decisions and replays are unchanged.
  {
    const levels = ['repeatable read', 'serializable', 'read uncommitted'];
    const refusedKey = n => 7000 + n;
    let refusals = 0;
    // Rows a decision or its capture writes, and the money rows a context names.
    const written = () => value(`select concat_ws('|', (select count(*) from public.dispute_decisions), (select count(*) from private.dispute_decision_money_context),
      (select count(*) from public.notifications), (select count(*) from public.job_events), (select count(*) from private.audit_capture_sessions),
      (select count(*) from private.audit_communications), (select count(*) from public.support_tickets), (select count(*) from public.money_holds),
      (select count(*) from public.money_refund_authorizations), (select count(*) from public.money_ach_items))`);
    const state = w => value(`select concat_ws('/', x.status, x.resolution_version, r.status, r.disputed) from public.disputes x join public.service_requests r on r.id = x.job_id where x.id = '${d(w)}'`);
    const atLevel = async (level, sub) => { await ok(S1, `begin isolation level ${level}`); if (sub) for (const x of claims(sub).split('; ')) await ok(S1, x); };
    const refused = (res, label) => {
      assert.equal(res.sqlstate, '55000', `${label}: refused with 55000 (got ${res.sqlstate} ${res.out})`);
      assert.match(res.out, /Deciding a dispute requires READ COMMITTED isolation/, label);
    };
    let last = null;
    for (const level of levels) {
      // The transaction's snapshot is taken before a hold commits; the hold then commits; the decision is refused.
      w += 1; await world(w, { published: true }); const obl = await obligation(w);
      await atLevel(level, X);
      await ok(S1, 'select 1');
      await ok(owner, asUser(Y, `perform public.money_operator_place_hold('${obl}', '${note}', 'synthetic evidence', '${holdKey(w, 1)}')`));
      const hold = await holdId(w);
      assert.ok(hold, `C-B7 ${level}: the hold committed after the snapshot`);
      const before = await written(), was = await state(w);
      refused(await S1.run(decideSql(w, refusedKey(++refusals), 'open', 'vendor_contacted')), `C-B7 ${level}, snapshot older than a committed hold`);
      await ok(S1, 'rollback');
      assert.equal(await written(), before, `C-B7 ${level}: the refusal wrote nothing`);
      assert.equal(await state(w), was, `C-B7 ${level}: the dispute and request are unchanged`);
      assert.equal(await value(`select count(*) from public.dispute_decisions where request_key = '${k(refusedKey(refusals))}'`), '0');
      // The same decision in READ COMMITTED sees the committed hold.
      const kk = ++key;
      await open(S1, X); await ok(S1, decideSql(w, kk, 'open', 'vendor_contacted')); await ok(S1, 'commit');
      assert.deepEqual((await context(kk)).holds, [hold], `C-B7 ${level}: in READ COMMITTED the decision lists the hold committed before it`);
      console.log(`ok C-B7 ${level}: refused (55000) with a snapshot older than a committed hold, writing nothing; READ COMMITTED then lists the hold`);
      last = { w, kk };
    }
    // Replays: READ COMMITTED replays as before and writes nothing; every other level is refused.
    {
      const { w: lw, kk } = last;
      const before = await written();
      await open(S1, X);
      const replay = await ok(S1, `select public.admin_decide_dispute('${d(lw)}', '${k(kk)}', 'open', 0, 'vendor_contacted', '${note}')->>'replayed'`);
      await ok(S1, 'commit');
      assert.equal(replay, 'true', 'C-B7 a READ COMMITTED replay returns the recorded decision');
      for (const level of levels) {
        await atLevel(level, X);
        refused(await S1.run(decideSql(lw, kk, 'open', 'vendor_contacted')), `C-B7 ${level} replay`);
        await ok(S1, 'rollback');
      }
      assert.equal(await written(), before, 'C-B7 replays write nothing, at any level');
      console.log('ok C-B7 replays: READ COMMITTED replays the recorded decision; other levels are refused; nothing written');
    }
    // Before any lock: with L1 held by another session the refusal still returns at once (no lock wait).
    {
      w += 1; await world(w);
      await ok(S2, 'begin');
      await ok(S2, `select pg_advisory_xact_lock(hashtextextended('${r(w)}', 0))`);
      for (const level of levels) {
        await atLevel(level, X);
        await ok(S1, `set local lock_timeout = '3s'`);
        refused(await S1.run(decideSql(w, refusedKey(++refusals), 'open', 'vendor_contacted')), `C-B7 ${level} with L1 held elsewhere`);
        await ok(S1, 'rollback');
      }
      await ok(S2, 'rollback');
      console.log('ok C-B7 the refusal comes before L1: no lock wait with the request lock held by another session');
    }
    // The authorization and request-key checks still come first, at any level.
    {
      const was = await state(w);
      for (const level of levels) {
        await atLevel(level, H);
        const res = await S1.run(decideSql(w, refusedKey(++refusals), 'open', 'vendor_contacted'));
        await ok(S1, 'rollback');
        assert.equal(res.sqlstate, '42501', `C-B7 ${level}: a non-operator is refused by authorization first (got ${res.sqlstate})`);
        await atLevel(level, X);
        const nokey = await S1.run(`select public.admin_decide_dispute('${d(w)}', null, 'open', 0, 'vendor_contacted', '${note}')`);
        await ok(S1, 'rollback');
        assert.equal(nokey.sqlstate, '22023', `C-B7 ${level}: a missing request key is refused first (got ${nokey.sqlstate})`);
      }
      assert.equal(await state(w), was, 'C-B7 the refused calls left the dispute and request unchanged');
      console.log('ok C-B7 authorization (42501) and the request-key check (22023) still come before the isolation guard');
    }
  }

  assert.equal(Number(await value('select count(*) from private.dispute_decision_money_context')) - contextsBefore, key, 'one context row per decision');
  console.log('m1b-dispute-context concurrency: all cases passed');
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  try {
    for (const s of [S1, S2]) {
      if (s.pid && s.busy) await owner.run(`select pg_terminate_backend(${s.pid})`);
    }
    for (const s of [S1, S2]) {
      if (!s.busy) { try { await s.run('rollback'); } catch { /* session may be gone */ } }
    }
    try { await owner.run('rollback'); } catch { /* nothing open */ }
    await owner.run(`delete from public.money_authorities where user_id in ('${X}', '${Y}')`);
    await owner.run(`delete from public.user_roles where user_id in ('${X}', '${Y}') and role = 'admin'`);
  } catch (error) {
    console.error('cleanup failed', error);
    failed = true;
  }
  for (const s of sessions) { if (s.busy) s.kill(); else await Promise.race([s.end(), sleep(5000)]); }
  clearTimeout(watchdog);
  process.exitCode = failed ? 1 : 0;
}
