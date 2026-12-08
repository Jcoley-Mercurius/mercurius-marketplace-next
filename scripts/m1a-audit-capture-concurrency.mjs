// TRACE-162 (Phase 7 M1-A): audit communication capture across real sessions and commits. Migration
// 20261215001000; plan governance/PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md revision 3 §3.4 (T-A9) and
// §3.5.1 (expected counts under concurrent recipient and account changes); record
// governance/PHASE-7-AUDIT-COMPLETENESS-M1A.md. Single-session cases are SQL 143.
//
// Ordering is forced, never slept: one session holds its transaction open and the other is observed
// waiting on a lock in pg_stat_activity (wait_event_type = 'Lock') before the first commits or rolls back.
// Every wait has a deadline, every session runs with lock_timeout and statement_timeout, and a watchdog
// ends the process. Each command session commits, so the deferred commit check
// (audit_capture_require_closed) runs on every capture; any 55000 fails the script.
//
// Cases:
//   T-A9   two transactions each hold an open capture; each message lands only in its own capture; a
//          pointer to the other transaction's open capture, and to a closed one, is refused.
//   CC     record_job_operation customer_cancel against an unlink (commit, rollback) and a link of the
//          provider's account, in both orders. cancel_sent and the cancellation notice share the
//          provider row lock: with the provider change held first the command is observed waiting on
//          it (this distinguishes the mutation that drops the FOR SHARE), and the captured provider
//          notice follows the committed link.
//   P3     create_job_offer against an unlink and a link of the offered provider, both orders
//          (create_job_offer_internal share-locks the provider before its insert).
//   MO     the matcher's replacement offer in a provider withdrawal against an unlink of the offered
//          provider, both orders.
//   AR     admin role grant and revoke around record_job_operation's recipient loop (loop_sent counts the
//          calls, so it can't disagree with the loop), forced before and after, then unforced races.
// Fixtures are synthetic (example.invalid users, a per-run service, IDs prefixed by a per-run tag) and
// stay; CI runs this script last and then resets the stack. The admin role this script adds is removed.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';

const container = process.env.R0_DB_CONTAINER ?? 'supabase_db_mercurius-phase5-isolated';
const psqlArgs = ['exec', '-i', container, 'psql', '-X', '-q', '-At', '-U', 'postgres', '-d', 'postgres'];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const WAIT_MS = 15_000;
const STATEMENT_MS = 30_000;
const RACES = 10;
const watchdog = setTimeout(() => { console.error('m1a-audit-capture-concurrency: watchdog expired after 10 minutes'); process.exit(2); }, 600_000);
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
      const marker = `__m1a_done_${++count}__ `;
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
  assert.equal(sqlstate, '00000', `${statement.slice(0, 100)} failed with ${sqlstate} ${out}`);
  return out;
}
async function ok(s, statement) {
  const { sqlstate, out } = await s.run(statement);
  assert.equal(sqlstate, '00000', `${s.name}: ${statement.slice(0, 100)} failed with ${sqlstate} ${out}`);
  return out;
}
const claims = sub => `set local role authenticated; set local request.jwt.claims = '${JSON.stringify({ role: 'authenticated', sub })}'`;
async function open(s, sub) { await ok(s, 'begin'); if (sub) await ok(s, claims(sub)); }
async function waitingOnLock(s, label) {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const w = await value(`select coalesce(wait_event_type, '') || ':' || coalesce(wait_event, '') from pg_stat_activity where pid = ${s.pid}`);
    if (w.startsWith('Lock:')) return w;
    if (Date.now() > deadline) throw new Error(`${label}: ${s.name} was not observed waiting on a lock within ${WAIT_MS} ms (state ${w})`);
    await sleep(25);
  }
}

// Per-run synthetic identities: <tag>-000<type>-4000-8000-<n>.
const run = randomBytes(4).toString('hex');
const id = (type, n) => `${run}-000${type}-4000-8000-${String(n).padStart(12, '0')}`;
const u = n => id(1, n), c = n => id(2, n), r = n => id(3, n), k = n => id(4, n), pkg = n => id(9, n);
const ADMIN = u(3), EXTRA = u(4);
const svc = `synthetic-m1a-svc-${run}`;
// Synthetic ZIPs start with 0 (SQL 064 treats any other active non-Lee ZIP as real); clear of SQL 143's 015xx.
const zip = w => `07${String((parseInt(run.slice(0, 4), 16) % 10) * 100 + w).padStart(3, '0')}`;
const reason = 'Synthetic M1-A concurrency';

// A world w: homeowner H u(1000+w), provider A u(2000+w)/c(1000+w), B u(3000+w)/c(2000+w) when asked, and one
// request r(w): 'accepted' (A accepted it, 100 hours out) or 'bare' (no offer).
function worldSql(w, withB, mode) {
  const users = [1000 + w, 2000 + w, ...(withB ? [3000 + w] : [])];
  const providers = [[1000 + w, 2000 + w], ...(withB ? [[2000 + w, 3000 + w]] : [])];
  return `
    insert into auth.users(id, email) values ${users.map(n => `('${u(n)}', 'm1a-c-${run}-${n}@example.invalid')`).join(', ')};
    delete from public.user_roles where user_id in (${users.slice(1).map(n => `'${u(n)}'`).join(', ')});
    insert into public.user_roles(user_id, role) values ${users.slice(1).map(n => `('${u(n)}', 'vendor')`).join(', ')};
    insert into public.coverage_areas(zip_code, city, is_active, has_waitlist) values ('${zip(w)}', 'Synthetic M1-A', true, false) on conflict do nothing;
    insert into public.contractors(id, user_id, name, is_active, marketing_enabled) values
      ${providers.map(([cn, un]) => `('${c(cn)}', '${u(un)}', 'Synthetic M1-A provider', true, true)`).join(', ')};
    insert into public.contractor_service_zips(contractor_id, zip_code) values ${providers.map(([cn]) => `('${c(cn)}', '${zip(w)}')`).join(', ')};
    insert into public.vendor_packages(id, contractor_id, service_id, name, pricing_mode, default_frequency, is_active, needs_review, included_scope) values
      ${providers.map(([cn]) => `('${pkg(cn)}', '${c(cn)}', '${svc}', 'Synthetic M1-A quote', 'custom_quote', 'one-time', true, false, '{}')`).join(', ')};
    insert into public.service_requests(id, customer_id, service_type, address, service_catalog_id, frequency, zip_code)
      values ('${r(w)}', '${u(1000 + w)}', 'Synthetic M1-A service', 'Synthetic address', '${svc}', 'one-time', '${zip(w)}');
    ${mode === 'accepted' ? `
    select private.create_job_offer_internal('${r(w)}', '${c(1000 + w)}', '${pkg(1000 + w)}', null, false);
    ${claims(u(2000 + w))}; select public.vendor_accept_job('${r(w)}'); reset role;
    update public.service_requests set scheduled_start_at = date_trunc('minute', now() + interval '100 hours') where id = '${r(w)}';` : ''}`;
}
async function world(w, withB, mode) {
  await ok(owner, 'begin');
  for (const statement of worldSql(w, withB, mode).split(';').map(x => x.trim()).filter(Boolean)) await ok(owner, statement);
  await ok(owner, 'commit');
}
const setUser = (cn, user) => `update public.contractors set user_id = ${user ? `'${user}'` : 'null'} where id = '${c(cn)}'`;
// reschedule_request carries the proposed time (200 hours out), as in SQL 143.
const opSql = (w, key, kind) => `select public.record_job_operation('${r(w)}', '${k(key)}', '${kind}', '${reason}'${
  kind === 'reschedule_request' ? ", date_trunc('minute', now() + interval '200 hours')" : ''})`;
// The capture of a committed command, by its audit row; the notifications it captured, labelled.
async function capture(source, row) {
  const line = await value(`select c.communication_count || '/' || c.expected_min || '/' || c.expected_max || '|' ||
      coalesce((select string_agg(m.recipient_id::text || ':' || m.title, ',' order by m.recipient_id, m.title) from private.audit_communications m
        where m.capture_id = c.capture_id), '')
    from private.audit_communication_captures c where c.source = '${source}' and c.audit_row_id = '${row}'`);
  assert.ok(line, `no capture for ${source} ${row}`);
  const [counts, list] = line.split('|');
  const [n, min, max] = counts.split('/').map(Number);
  assert.equal(n, min, `${source}: count equals the expected minimum`);
  assert.equal(n, max, `${source}: count equals the expected maximum`);
  return { n, recipients: list ? list.split(',') : [] };
}
const operation = (w, key) => value(`select id from public.job_operations where job_id = '${r(w)}' and operation_key = '${k(key)}'`);
const has = (cap, user, title) => cap.recipients.includes(`${user}:${title}`);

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
  await ok(owner, 'begin');
  await ok(owner, `insert into auth.users(id, email) values ('${ADMIN}', 'm1a-c-${run}-admin@example.invalid'), ('${EXTRA}', 'm1a-c-${run}-extra@example.invalid')`);
  await ok(owner, `insert into public.user_roles(user_id, role) values ('${ADMIN}', 'admin')`);
  await ok(owner, `insert into public.service_categories(id, name) values ('synthetic-m1a-cat-${run}', 'Synthetic M1-A')`);
  await ok(owner, `insert into public.services_catalog(id, name, category_id, one_time_price, weekly_price, monthly_price, default_frequency, available_frequencies, is_active)
    values ('${svc}', 'Synthetic M1-A service', 'synthetic-m1a-cat-${run}', 60, 40, 120, 'one-time', '{one-time,weekly}', true)`);
  await ok(owner, 'commit');

  // T-A9: two open captures in two transactions.
  {
    await world(1, false, 'accepted');
    const rows = (await value(`select string_agg(id::text, ',' order by id) from (select e.id from public.job_events e where e.job_id = '${r(1)}'
      and not exists (select 1 from private.audit_communication_captures x where x.source = 'job_events' and x.audit_row_id = e.id::text) order by e.id limit 2) q`)).split(',');
    assert.equal(rows.length, 2, 'two unbound job events for the two captures');
    const note = (s, user, tag) => ok(s, `select public.notify_user('${user}', 'system', 'info', 'Synthetic M1-A ${tag}', 'Synthetic M1-A body', null, null, null)`);
    await open(S1, null); const cap1 = await ok(S1, `select private.audit_capture_begin('job_events')`);
    await open(S2, null); const cap2 = await ok(S2, `select private.audit_capture_begin('job_events')`);
    await note(S1, u(1001), `T-A9 ${run} one`);
    await note(S2, u(2001), `T-A9 ${run} two`);
    assert.equal(await ok(S1, `select string_agg(n.title, ',') from private.audit_communications m join public.notifications n on n.id = m.notification_id where m.capture_id = '${cap1}'`),
      `Synthetic M1-A T-A9 ${run} one`, 'S1 captured only its own message');
    assert.equal(await ok(S2, `select string_agg(n.title, ',') from private.audit_communications m join public.notifications n on n.id = m.notification_id where m.capture_id = '${cap2}'`),
      `Synthetic M1-A T-A9 ${run} two`, 'S2 captured only its own message');
    // S2 points at S1's open capture: a message and a close are both refused, and S2's own capture is untouched.
    await ok(S2, 'savepoint other_capture');
    await ok(S2, `select set_config('mercurius.audit_capture', '${cap1}', true)`);
    const forged = await S2.run(`select public.notify_user('${u(2001)}', 'system', 'info', 'Synthetic M1-A forged', 'x', null, null, null)`);
    assert.equal(forged.sqlstate, '55000', 'a message attributed to another transaction\'s capture is refused');
    await ok(S2, 'rollback to savepoint other_capture');
    await ok(S2, 'savepoint other_capture');
    const close = await S2.run(`select private.audit_capture_end('${cap1}', 'job_events', '${rows[0]}', 1, 1)`);
    assert.equal(close.sqlstate, '55000', 'closing another transaction\'s capture is refused');
    await ok(S2, 'rollback to savepoint other_capture');
    assert.equal(await ok(S1, `select private.audit_capture_end('${cap1}', 'job_events', '${rows[0]}', 1, 1)`), '1');
    assert.equal(await ok(S2, `select private.audit_capture_end('${cap2}', 'job_events', '${rows[1]}', 1, 1)`), '1');
    await ok(S1, 'commit'); await ok(S2, 'commit');
    assert.equal(await value(`select string_agg(m.capture_id::text || '=' || n.title, ',' order by n.title) from private.audit_communications m
        join public.notifications n on n.id = m.notification_id where m.capture_id in ('${cap1}', '${cap2}')`),
      `${cap1}=Synthetic M1-A T-A9 ${run} one,${cap2}=Synthetic M1-A T-A9 ${run} two`, 'after both commits each capture holds exactly its own message');
    await open(S3, null);
    await ok(S3, `select set_config('mercurius.audit_capture', '${cap1}', true)`);
    const closed = await S3.run(`select public.notify_user('${u(1001)}', 'system', 'info', 'Synthetic M1-A late', 'x', null, null, null)`);
    assert.equal(closed.sqlstate, '55000', 'a message attributed to a committed, closed capture is refused');
    await ok(S3, 'rollback');
    console.log('ok T-A9 two transactions\' captures are isolated; foreign, and closed, pointers are refused');
  }

  // CC: customer_cancel against a change of the provider's account link.
  const cases = [
    { name: 'unlink committed first', initial: true, change: null, how: 'commit', first: 'change', notice: false },
    { name: 'unlink rolled back first', initial: true, change: null, how: 'rollback', first: 'change', notice: true },
    { name: 'link committed first', initial: false, change: 'A', how: 'commit', first: 'change', notice: true },
    { name: 'command first, then unlink', initial: true, change: null, how: 'commit', first: 'command', notice: true },
    { name: 'command first, then link', initial: false, change: 'A', how: 'commit', first: 'command', notice: false },
  ];
  let w = 10;
  for (const cc of cases) {
    w += 1;
    await world(w, false, 'accepted');
    const A = u(2000 + w);
    if (!cc.initial) await value(setUser(1000 + w, null));
    const target = cc.change === 'A' ? A : null;
    if (cc.first === 'change') {
      await open(S2, null); await ok(S2, setUser(1000 + w, target));
      await open(S1, u(1000 + w)); const pending = S1.run(opSql(w, 100 + w, 'customer_cancel'));
      await waitingOnLock(S1, `CC ${cc.name}`);
      await ok(S2, cc.how);
      const res = await pending; assert.equal(res.sqlstate, '00000', `CC ${cc.name}: ${res.out}`);
      await ok(S1, 'commit');
    } else {
      await open(S1, u(1000 + w)); await ok(S1, opSql(w, 100 + w, 'customer_cancel'));
      await open(S2, null); const pending = S2.run(setUser(1000 + w, target));
      await waitingOnLock(S2, `CC ${cc.name}`);
      await ok(S1, 'commit');
      const res = await pending; assert.equal(res.sqlstate, '00000'); await ok(S2, 'commit');
    }
    const cap = await capture('job_operations', await operation(w, 100 + w));
    assert.equal(has(cap, A, 'Job cancelled'), cc.notice, `CC ${cc.name}: the provider's cancellation notice follows the link the command saw`);
    assert.ok(has(cap, u(1000 + w), 'Job cancelled'), `CC ${cc.name}: the homeowner's cancellation notice is captured`);
    console.log(`ok CC customer_cancel, ${cc.name}: ${cc.first === 'change' ? 'the command waited on the provider row' : 'the change waited on the command'}; ${cap.n} messages, provider notice ${cc.notice}`);
  }

  // P3: create_job_offer against a change of the offered provider's account link.
  const offers = [
    { name: 'unlink committed first', initial: true, first: 'change', message: false },
    { name: 'link committed first', initial: false, first: 'change', message: true },
    { name: 'command first, then unlink', initial: true, first: 'command', message: true },
  ];
  w = 30;
  for (const p of offers) {
    w += 1;
    await world(w, true, 'bare');
    const B = u(3000 + w);
    if (!p.initial) await value(setUser(2000 + w, null));
    const target = p.initial ? null : B;
    const offerSql = `select public.create_job_offer('${r(w)}', '${c(2000 + w)}', '${pkg(2000 + w)}', null, false, '${reason}')`;
    if (p.first === 'change') {
      await open(S2, null); await ok(S2, setUser(2000 + w, target));
      await open(S1, ADMIN); const pending = S1.run(offerSql);
      await waitingOnLock(S1, `P3 ${p.name}`);
      await ok(S2, 'commit');
      const res = await pending; assert.equal(res.sqlstate, '00000', `P3 ${p.name}: ${res.out}`); await ok(S1, 'commit');
    } else {
      await open(S1, ADMIN); await ok(S1, offerSql);
      await open(S2, null); const pending = S2.run(setUser(2000 + w, target));
      await waitingOnLock(S2, `P3 ${p.name}`);
      await ok(S1, 'commit');
      assert.equal((await pending).sqlstate, '00000'); await ok(S2, 'commit');
    }
    const event = await value(`select id from public.job_events where job_id = '${r(w)}' and metadata->>'action' = 'admin_offer_override'`);
    const cap = await capture('job_events', event);
    assert.equal(cap.n, p.message ? 1 : 0, `P3 ${p.name}: the offer message follows the link at the offer's insert`);
    assert.equal(Number(await value(`select count(*) from public.notifications where related_request_id = '${r(w)}' and title like 'New job offer%'`)), cap.n);
    console.log(`ok P3 create_job_offer, ${p.name}: ${cap.n} offer message`);
  }

  // MO: the matcher's replacement offer in a provider withdrawal against an unlink of the offered provider.
  w = 40;
  for (const first of ['change', 'command']) {
    w += 1;
    await world(w, true, 'accepted');
    const A = u(2000 + w), B = u(3000 + w);
    if (first === 'change') {
      await open(S2, null); await ok(S2, setUser(2000 + w, null));
      await open(S1, A); const pending = S1.run(opSql(w, 100 + w, 'provider_cancel'));
      await waitingOnLock(S1, `MO ${first}`);
      await ok(S2, 'commit');
      const res = await pending; assert.equal(res.sqlstate, '00000', `MO ${first}: ${res.out}`); await ok(S1, 'commit');
    } else {
      await open(S1, A); await ok(S1, opSql(w, 100 + w, 'provider_cancel'));
      await open(S2, null); const pending = S2.run(setUser(2000 + w, null));
      await waitingOnLock(S2, `MO ${first}`);
      await ok(S1, 'commit');
      assert.equal((await pending).sqlstate, '00000'); await ok(S2, 'commit');
    }
    assert.equal(await value(`select string_agg(outcome, ',') from private.matching_runs where request_id = '${r(w)}'`), 'offered');
    const cap = await capture('job_operations', await operation(w, 100 + w));
    const offered = has(cap, B, 'New job offer — respond within four hours');
    assert.equal(offered, first === 'command', `MO ${first}: the offer message follows the link at the offer's insert`);
    console.log(`ok MO withdrawal with a replacement offer, ${first === 'change' ? 'unlink committed first (no offer message)' : 'command first (offer message to B)'}: ${cap.n} messages`);
  }

  // AR: admin role grant and revoke around record_job_operation's recipient loop.
  w = 50;
  const grant = `insert into public.user_roles(user_id, role) values ('${EXTRA}', 'admin')`;
  const revoke = `delete from public.user_roles where user_id = '${EXTRA}' and role = 'admin'`;
  for (const [label, change, before, expected] of [
    ['grant committed before the command', grant, true, true], ['grant committed after the command', grant, false, false],
    ['revoke committed before the command', revoke, true, false], ['revoke committed after the command', revoke, false, true],
  ]) {
    w += 1;
    await world(w, false, 'accepted');
    if (change === revoke) await value(grant);
    const A = u(2000 + w);
    await open(S2, null); await ok(S2, change);
    if (before) await ok(S2, 'commit');
    await open(S1, A);
    const res = await S1.run(opSql(w, 100 + w, 'reschedule_request'));
    assert.equal(res.sqlstate, '00000', `AR ${label}: ${res.out}`);
    if (!before) await ok(S2, 'commit');
    await ok(S1, 'commit');
    const cap = await capture('job_operations', await operation(w, 100 + w));
    assert.equal(has(cap, EXTRA, 'Service update'), expected, `AR ${label}: the extra admin is notified iff the role was committed when the loop ran`);
    await value(revoke);
    console.log(`ok AR ${label}: ${cap.n} messages, the extra admin ${expected ? 'included' : 'not included'}`);
  }
  for (let i = 0; i < RACES; i++) {
    w += 1;
    await world(w, false, 'accepted');
    await open(S1, u(2000 + w)); await open(S2, null);
    const results = await Promise.all([
      (async () => { const x = await S1.run(opSql(w, 100 + w, 'reschedule_request')); await ok(S1, 'commit'); return x; })(),
      (async () => { const x = await S2.run(i % 2 ? revoke : grant); await ok(S2, 'commit'); return x; })(),
    ]);
    for (const x of results) assert.equal(x.sqlstate, '00000', `AR race ${i}: ${x.out}`);
    await capture('job_operations', await operation(w, 100 + w));
  }
  console.log(`ok AR ${RACES} unforced races of the recipient loop against admin grants and revokes: every capture closed with its exact count`);

  assert.equal(await value(`select count(*) from private.audit_capture_sessions s where not exists (select 1 from private.audit_communication_captures c where c.capture_id = s.capture_id)`), '0',
    'no committed capture is left open');
  console.log('m1a-audit-capture concurrency: all cases passed');
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  try {
    for (const s of [S1, S2, S3]) {
      if (s.pid && s.busy) await owner.run(`select pg_terminate_backend(${s.pid})`);
    }
    for (const s of [S1, S2, S3]) {
      if (!s.busy) { try { await s.run('rollback'); } catch { /* session may be gone */ } }
    }
    try { await owner.run('rollback'); } catch { /* nothing open */ }
    await owner.run(`delete from public.user_roles where user_id in ('${ADMIN}', '${EXTRA}') and role = 'admin'`);
  } catch (error) {
    console.error('cleanup failed', error);
    failed = true;
  }
  for (const s of sessions) { if (s.busy) s.kill(); else await Promise.race([s.end(), sleep(5000)]); }
  clearTimeout(watchdog);
  process.exitCode = failed ? 1 : 0;
}
