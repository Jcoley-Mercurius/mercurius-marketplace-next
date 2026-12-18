// TRACE-172 / DEC-2026-088 (3), DEC-2026-089: one payment for a multi-service plan, across real
// sessions and commits. Migration 20261220001000; single-session cases are SQL 147; lock order in
// docs/agent/PLAN-CHECKOUT-LOCK-ORDER.md.
//
// Run only against the isolated local stack after a clean reset. Leaves synthetic fixtures in that
// disposable database; a clean reset is required before delivery. The gate this script opens is
// closed again before it ends.
//
// Cases (no 40P01 anywhere):
//   P1  eight concurrent plan prepares produce one plan checkout with one attempt per service.
//   P2  a plan prepare racing single prepares on its services: either the plan checkout exists or the
//       single attempts do, never both, and no service ever has two open attempts.
//   P3  one plan capture delivered eight times at once, then eight duplicates: each service is
//       captured once for its own total.
//   P4  concurrent refunds against the shared payment: a refund on one service is not limited by a
//       refund on the other, and two that over-subscribe one service leave exactly one.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const container = process.env.PLAN_DB_CONTAINER ?? 'supabase_db_mercurius-phase5-isolated';
function sql(source) {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', ['exec', '-i', container, 'psql', '-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { stdio: ['pipe', 'pipe', 'pipe'] });
    let output = '', errors = '';
    child.stdout.on('data', chunk => { output += chunk; }); child.stderr.on('data', chunk => { errors += chunk; });
    child.on('error', reject); child.on('close', code => code === 0 ? resolve(output.trim()) : reject(new Error(errors)));
    child.stdin.end(source);
  });
}
const settled = async (work) => {
  const results = await Promise.allSettled(work);
  for (const result of results) {
    if (result.status === 'rejected') assert.ok(!/deadlock|40P01/i.test(result.reason.message), `Deadlock: ${result.reason.message}`);
  }
  return results;
};
const owner = 'e1460000-0000-4000-8000-000000000001', actor = 'e1460000-0000-4000-8000-000000000003', reviewer = 'e1460000-0000-4000-8000-000000000004';
const contractor = 'e1460000-0000-4000-8000-0000000000c1';
const request = n => `e1461000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const quote = n => `e1462000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const asOwner = statement => `begin; set local role authenticated;
do $$ begin perform set_config('request.jwt.claims','{"role":"authenticated","sub":"${owner}"}',true); end $$;
${statement} commit;`;

for (let attempt = 0; ; attempt++) {
  try { assert.equal(await sql('select 1'), '1'); break; }
  catch (error) { if (attempt === 29) throw error; await new Promise(resolve => setTimeout(resolve, 1000)); }
}
assert.equal(await sql(`select count(*) from auth.users where id='${owner}'`), '0', 'Reset the isolated database before rerunning concurrency fixtures.');
assert.equal(await sql("select enabled from private.money_feature_gates where name='plan_checkout'"), 'f', 'The plan checkout gate ships closed');

// Four accepted-quote requests with published terms: plan A = 1,2; plan B = 3,4.
await sql(`begin;
insert into auth.users(id,raw_user_meta_data) values('${owner}','{}'),('${actor}','{}'),('${reviewer}','{}');
insert into public.user_roles(user_id,role) values('${actor}','admin'),('${reviewer}','admin');
insert into public.money_authorities(user_id,granted_by,reason) values('${actor}','${reviewer}','synthetic'),('${reviewer}','${actor}','synthetic');
insert into public.contractors(id,name,is_active) values('${contractor}','Synthetic plan concurrency provider',false);
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by) values('${owner}','33901','house-cleaning','${reviewer}');
commit;`);
for (const n of [1, 2, 3, 4]) {
  await sql(`begin;
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,zip_code,service_catalog_id) values('${request(n)}','${owner}','${contractor}','house-cleaning','Synthetic plan concurrency','33901','house-cleaning');
insert into public.request_quotes(id,request_id,revision,amount,sender_id,reason,status,decision_actor,decided_at) values('${quote(n)}','${request(n)}',1,107,'${actor}','Synthetic quote','accepted','${owner}',now());
update public.service_requests set status='scheduled',current_quote_id='${quote(n)}',quote_revision=1,quote_status='accepted' where id='${request(n)}';
create temporary table terms as select jsonb_build_object('service',10000,'addons',0,'discount',0,'adjustment',0,'subtotal',10000,'tax',700,'tip',0,'deposit',0,'total',10700,'currency','usd','source_version',private.money_source('${request(n)}')->>'version','policy_version','CFG-005','tax_evidence','synthetic','reason','synthetic','expires_at',now()+interval '1 day') value;
do $$ begin
perform set_config('request.jwt.claims','{"role":"authenticated","sub":"${reviewer}"}',true);
perform public.money_approve_review('${actor}',jsonb_build_object('operation','snapshot','request','${request(n)}','terms',(select value from terms)),'Synthetic separate approval'); end $$;
select public.money_publish_snapshot('${request(n)}',(select value from terms),'${actor}','${reviewer}'); commit;`);
}
for (const [label, members] of [['a', [1, 2]], ['b', [3, 4]]]) {
  await sql(`with sub as (insert into public.service_request_submissions(customer_id,submission_key,payload_hash,result)
    values('${owner}','synthetic-plan-concurrency-${label}','\\x00','{}') returning id)
  insert into public.service_request_submission_items(submission_id,selection_index,service_request_id)
    select sub.id,x.ordinality-1,x.id::uuid from sub, unnest(array['${request(members[0])}','${request(members[1])}']) with ordinality as x(id,ordinality);`);
}
const obligation = async n => sql(`select id from public.money_obligations where service_request_id='${request(n)}'`);
const snapshot = async n => sql(`select current_snapshot_id from public.money_obligations where service_request_id='${request(n)}'`);
const openAttempts = n => sql(`select count(*) from public.money_checkout_attempts a join public.money_obligations o on o.id=a.obligation_id
  where o.service_request_id='${request(n)}' and a.status in ('prepared','session_created','reconcile')`);

await sql("update private.money_feature_gates set enabled=true where name='plan_checkout'");
try {
  // P1
  const preparePlan = n => sql(asOwner(`select public.money_prepare_plan_checkout('${request(n)}')->>'id';`));
  const plans = await settled(Array.from({ length: 8 }, (_, i) => preparePlan(1 + (i % 2))));
  assert.ok(plans.every(x => x.status === 'fulfilled'), 'Every concurrent plan prepare returns the plan checkout');
  const planA = plans[0].value;
  assert.deepEqual([...new Set(plans.map(x => x.value))], [planA], 'Concurrent plan prepares share one plan checkout');
  assert.equal(await sql(`select count(*)||':'||sum(amount) from public.money_checkout_attempts where plan_checkout_id='${planA}'`), '2:21400');
  assert.equal(await sql(`select count(*) from public.money_plan_checkouts`), '1');

  // P2
  const snapshots = [await snapshot(3), await snapshot(4)];
  const race = await settled([
    preparePlan(3), preparePlan(4), preparePlan(3),
    ...snapshots.map(id => sql(asOwner(`select (public.money_prepare_checkout('${id}','full')).id;`))),
  ]);
  const planB = await sql(`select count(*) from public.money_plan_checkouts p join public.service_request_submissions s on s.id=p.submission_id where s.submission_key='synthetic-plan-concurrency-b'`);
  const singles = await sql(`select count(*) from public.money_checkout_attempts a join public.money_obligations o on o.id=a.obligation_id
    where o.service_request_id in ('${request(3)}','${request(4)}') and a.plan_checkout_id is null`);
  assert.ok((planB === '1') !== (Number(singles) > 0), `A plan checkout (${planB}) and separate attempts (${singles}) never coexist`);
  assert.ok(race.some(x => x.status === 'fulfilled'), 'One side of the race prepares a checkout');
  for (const n of [3, 4]) assert.ok(Number(await openAttempts(n)) <= 1, 'No service has two open attempts');

  // P3
  const payload = JSON.stringify({ plan_checkout_id: planA, payment_id: 'pi_plan_concurrent', amount: 21400, currency: 'usd' });
  await sql(`select public.money_receive_event('evt_plan_concurrent','plan_capture','${payload}');`);
  const processed = await settled(Array.from({ length: 8 }, () => sql("select public.money_process_event('evt_plan_concurrent')")));
  assert.deepEqual([...new Set(processed.map(x => x.status === 'fulfilled' ? x.value : x.reason.message))], ['processed']);
  await settled(Array.from({ length: 8 }, (_, i) => sql(`select public.money_receive_event('evt_plan_duplicate_${i}','plan_capture','${payload}'); select public.money_process_event('evt_plan_duplicate_${i}');`)));
  for (const n of [1, 2]) {
    assert.equal(await sql(`select captured from public.money_obligations where service_request_id='${request(n)}'`), '10700');
    assert.equal(await sql(`select count(*) from public.money_journals j join public.money_obligations o on o.id=j.obligation_id where o.service_request_id='${request(n)}'`), '2', 'One capture and one earnings entry per service');
  }
  assert.equal(await sql(`select status||':'||stripe_payment_id from public.money_plan_checkouts where id='${planA}'`), 'captured:pi_plan_concurrent');
  assert.equal(await sql(`select count(*) from public.money_webhook_events where event_id like 'evt_plan_%' and status<>'processed'`), '0');

  // P4
  const [first, second] = [await obligation(1), await obligation(2)];
  const approve = (target, key, service) => sql(`begin; do $$ begin
perform set_config('request.jwt.claims','{"role":"authenticated","sub":"${reviewer}"}',true);
perform public.money_approve_review('${actor}',jsonb_build_object('operation','refund','obligation','${target}','payment','pi_plan_concurrent','service',${service},'tax',0,'tip',0,'key','${key}','policy','synthetic-policy','reason','synthetic'),'Synthetic second approval'); end $$; commit;`);
  const authorize = (target, key, service) => sql(`select public.money_authorize_refund('${target}','pi_plan_concurrent',${service},0,0,'${key}','${actor}','${reviewer}','synthetic-policy','synthetic')`);
  // 6,000 + 6,000 over-subscribes the first service; 10,000 on the second is within its own total
  // although the three together exceed either service's share of the one payment.
  await approve(first, 'plan-refund-a', 6000); await approve(first, 'plan-refund-b', 6000); await approve(second, 'plan-refund-c', 10000);
  const refunds = await settled([authorize(first, 'plan-refund-a', 6000), authorize(first, 'plan-refund-b', 6000), authorize(second, 'plan-refund-c', 10000)]);
  assert.equal(refunds[2].status, 'fulfilled', 'A refund on one service is not limited by refunds on another service of the same payment');
  assert.equal(refunds.slice(0, 2).filter(x => x.status === 'fulfilled').length, 1, 'One service is never refunded past its own total');
  assert.equal(refunds.slice(0, 2).filter(x => x.status === 'rejected' && x.reason.message.includes('Refund exceeds remaining components')).length, 1);
  assert.equal(await sql(`select sum(service) from public.money_refund_authorizations where obligation_id='${first}'`), '6000');
  assert.equal(await sql(`select sum(service) from public.money_refund_authorizations where obligation_id='${second}'`), '10000');
} finally {
  await sql("update private.money_feature_gates set enabled=false where name='plan_checkout'");
}
assert.equal(await sql("select enabled from private.money_feature_gates where name='plan_checkout'"), 'f');
console.log('plan checkout concurrency: P1-P4 passed');
