-- Phase 7 C1 / TRACE-162 (scope-freeze proposal TV-1; notification contract NM-1 gap G2-02, TRACE-152). Producer
-- acceptance for the in-app events that had no recipient or isolation assertion:
--   N-QTE-06, N-QTE-02, N-FUL-01, N-FUL-03, N-FUL-04, N-FUL-09, N-FUL-10, N-SUP-03, N-APT-02, N-APT-03,
--   N-CXL-03, N-CXL-05, N-CXL-06, N-REC-02, N-REC-03.
-- Each event is driven through the database command its client calls (or, for N-QTE-06, the lifecycle
-- worker's batch). After each command the test compares the whole notifications table with the rows that
-- existed before it, so it asserts every row the command wrote: who received it, and its type, severity,
-- title, body, link and related ids. A row to anyone else fails the test. Where the command takes an
-- idempotency key (or run ID), a replay writes no row; where it does not, the repeat is refused and writes
-- none. The last section reads every row back as each non-admin account under RLS.
--
-- The stored text is pinned as CHARACTERIZATION of the current producers, not as approved copy: the
-- copy decisions G2-03 and G3-04 are still open. Phase 7 C2b (DEC-2026-076 rows 7 and 9) closed G3-05 for
-- stored text: the homeowner's and provider's rows for N-APT-02, N-FUL-10, N-CXL-06 and N-REC-03 no longer
-- copy free text, and a resolution is titled "Dispute resolved". Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 homeowner A, 2 homeowner B (isolation peer), 3 provider P, 4 provider Q, 5 admin X, 6 admin Y,
-- 7 provider R, 8 unrelated account. New accounts get the homeowner role by default.
insert into auth.users(id,email) select ('c1351000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'c1-'||n||'@example.invalid'
  from generate_series(1,8) n;
delete from public.user_roles where user_id in (select ('c1351000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from unnest(array[3,4,5,6,7]) n);
insert into public.user_roles(user_id,role) values
 ('c1351000-0000-4000-8000-000000000003','vendor'),('c1351000-0000-4000-8000-000000000004','vendor'),
 ('c1351000-0000-4000-8000-000000000007','vendor'),
 ('c1351000-0000-4000-8000-000000000005','admin'),('c1351000-0000-4000-8000-000000000006','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('c1351000-0000-4000-8000-000000000005','c1351000-0000-4000-8000-000000000006','Synthetic'),
 ('c1351000-0000-4000-8000-000000000006','c1351000-0000-4000-8000-000000000005','Synthetic');
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('c1352000-0000-4000-8000-000000000001','c1351000-0000-4000-8000-000000000003','Synthetic C1 provider P',true,true),
 ('c1352000-0000-4000-8000-000000000002','c1351000-0000-4000-8000-000000000004','Synthetic C1 provider Q',true,true),
 ('c1352000-0000-4000-8000-000000000003','c1351000-0000-4000-8000-000000000007','Synthetic C1 provider R',true,true);
-- Two synthetic services: a fixed-price lawn service (the paid fulfillment path) and a quoted repair
-- service (offers, operations and replacements), so the two paths never compete for the same providers.
insert into public.service_categories(id,name) values ('synthetic-c1-cat','Synthetic C1');
insert into public.services_catalog(id,name,category_id,one_time_price,weekly_price,monthly_price,default_frequency,available_frequencies,is_active) values
 ('synthetic-c1-lawn','Synthetic C1 lawn','synthetic-c1-cat',60,40,120,'one-time','{one-time,weekly,monthly}',true),
 ('synthetic-c1-repair','Synthetic C1 repair','synthetic-c1-cat',90,0,0,'one-time','{one-time}',true);
insert into public.coverage_areas(zip_code,city,is_active,has_waitlist) values ('00135','Synthetic C1',true,false);
insert into private.r0_lee_zips values ('00135');
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
  select ('c1351000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'00135','synthetic-c1-lawn','c1351000-0000-4000-8000-000000000005'
  from unnest(array[1,2]) n;
insert into public.contractor_service_zips(contractor_id,zip_code)
  select ('c1352000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'00135' from generate_series(1,3) n;
-- P: a fixed lawn package with a one-time level. P, Q, R: a one-time quote package for repairs.
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review) values
 ('c1355000-0000-4000-8000-000000000001','c1352000-0000-4000-8000-000000000001','synthetic-c1-lawn','Synthetic C1 lawn','fixed','one-time',true,false);
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('c1356000-0000-4000-8000-000000000001','c1355000-0000-4000-8000-000000000001','One time',60,'one-time',0,'[]');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active)
  select ('c1355000-0000-4000-8000-00000000001'||n)::uuid,('c1352000-0000-4000-8000-00000000000'||n)::uuid,'synthetic-c1-repair',
    'Synthetic C1 repair quote','custom_quote','one-time',true
  from generate_series(1,3) n;

-- Helpers ---------------------------------------------------------------------------------------------
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('c1351000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.c(n integer) returns uuid language sql immutable as $$ select ('c1352000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.r(n integer) returns uuid language sql immutable as $$ select ('c1353000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.k(n integer) returns uuid language sql immutable as $$ select ('c1354000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.repair_pkg(n integer) returns uuid language sql immutable as $$ select ('c1355000-0000-4000-8000-00000000001'||n)::uuid $$;
-- The account behind a provider record.
create function pg_temp.vendor_user(p_contractor uuid) returns uuid language sql stable as $$ select user_id from public.contractors where id = p_contractor $$;
create function pg_temp.vendor_n(p_contractor uuid) returns integer language sql stable as $$
  select case p_contractor when pg_temp.c(1) then 3 when pg_temp.c(2) then 4 when pg_temp.c(3) then 7 end $$;
create function pg_temp.at(hours numeric) returns timestamptz language sql stable as
  $$ select date_trunc('minute', now() + make_interval(mins => (hours * 60)::int)) $$;
create function pg_temp.lt(t timestamptz) returns timestamp language sql immutable as $$ select t at time zone 'America/New_York' $$;
create function pg_temp.call(who integer, statement text) returns text language plpgsql as $$
declare result text;
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.u(who))::text, true);
  perform set_config('role', 'authenticated', true);
  execute statement into result;
  perform set_config('role', 'postgres', true);
  return result;
exception when others then
  perform set_config('role', 'postgres', true);
  raise;
end $$;
create function pg_temp.run(who integer, statement text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.u(who))::text, true);
  perform set_config('role', 'authenticated', true);
  execute statement;
  perform set_config('role', 'postgres', true);
exception when others then
  perform set_config('role', 'postgres', true);
  raise;
end $$;
-- The lifecycle worker's entry point, called as the worker calls it (service role).
create function pg_temp.batch(run_id uuid) returns jsonb language plpgsql as $$
declare result jsonb;
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform set_config('role', 'service_role', true);
  result := public.run_lifecycle_batch(run_id);
  perform set_config('role', 'postgres', true);
  return result;
exception when others then
  perform set_config('role', 'postgres', true);
  raise;
end $$;
-- SQLSTATE of a refused call, or 'ok'.
create function pg_temp.refused(who integer, statement text) returns text language plpgsql as $$
begin
  perform pg_temp.run(who, statement);
  return 'ok';
exception when others then
  return sqlstate;
end $$;

-- What a command wrote: every notification row that was not there at the last mark().
create temp table seen(id uuid primary key);
create temp table c1_rows(id uuid primary key);
create function pg_temp.mark() returns void language sql as $$
  delete from seen; insert into seen select id from public.notifications $$;
create function pg_temp.fresh() returns setof public.notifications language sql stable as $$
  select n.* from public.notifications n where not exists (select 1 from seen s where s.id = n.id) $$;
-- Recipients of the new rows, one entry per row, sorted.
create function pg_temp.recipients() returns uuid[] language sql stable as $$
  select coalesce(array_agg(user_id order by user_id), '{}') from pg_temp.fresh() $$;
create function pg_temp.sorted(ids uuid[]) returns uuid[] language sql immutable as $$
  select coalesce(array_agg(x order by x), '{}') from unnest(ids) x $$;
-- Every account holding the admin role (producers loop over user_roles, so the seed's admins count too).
create function pg_temp.admins() returns uuid[] language sql stable as $$
  select array_agg(user_id order by user_id) from public.user_roles where role = 'admin' $$;
-- The new rows one account received, one line per row: type | severity | title | body | link | request | provider | read.
create function pg_temp.shape(who uuid) returns text language sql stable as $$
  select coalesce(string_agg(concat_ws(' | ', type, severity, title, coalesce(body, '-'), coalesce(link, '-'),
    coalesce(related_request_id::text, '-'), coalesce(related_contractor_id::text, '-'), coalesce(read_at::text, 'unread')), E'\n' order by title, id), '')
  from pg_temp.fresh() where user_id = who $$;
create function pg_temp.line(type text, severity text, title text, body text, link text, request uuid, contractor uuid) returns text
  language sql immutable as $$
  select concat_ws(' | ', type, severity, title, coalesce(body, '-'), coalesce(link, '-'), coalesce(request::text, '-'),
    coalesce(contractor::text, '-'), 'unread') $$;
-- Every admin received exactly this.
create function pg_temp.each_admin(expected text) returns boolean language sql stable as $$
  select bool_and(pg_temp.shape(a) = expected) from unnest(pg_temp.admins()) a $$;
-- Keep the asserted rows for the read-isolation section.
create function pg_temp.keep() returns void language sql as $$
  insert into c1_rows select id from pg_temp.fresh() on conflict do nothing $$;

select ok(pg_temp.admins() @> array[pg_temp.u(5), pg_temp.u(6)] and pg_temp.u(3) <> all(pg_temp.admins()),
  'fixture: admins X and Y hold the admin role; the providers do not');

-- =====================================================================================================
-- N-QTE-06  The lifecycle batch expires a quote 24 h after it was sent → homeowner. Run first, before any
-- other fixture the batch would act on (pending completions, open offers).
-- =====================================================================================================
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,status,matching_status,pricing_mode,quote_only,description)
  values (pg_temp.r(1),pg_temp.u(1),pg_temp.c(1),'Synthetic C1 quote','1 Synthetic Way','scheduled','matched','custom_quote',true,'Synthetic scope');
insert into public.request_quotes(id,request_id,revision,amount,sender_id,reason,sent_at,expires_at)
  values ('c1357000-0000-4000-8000-000000000001',pg_temp.r(1),1,100,pg_temp.u(5),'Synthetic expiring quote',now() - interval '24 hours',now());
update public.service_requests r set current_quote_id=q.id,quote_revision=1,quote_status='submitted',quote_expires_at=q.expires_at,quote_amount=q.amount
  from public.request_quotes q where q.id='c1357000-0000-4000-8000-000000000001' and r.id=q.request_id;
select is((select count(*)::int from public.request_quotes where status = 'submitted' and expires_at <= now()), 1,
  'N-QTE-06 fixture: the only due quote in the database is this one');

select pg_temp.mark();
select is((pg_temp.batch(pg_temp.k(1))->>'quotes_expired')::int, 1, 'N-QTE-06: the batch expires the quote');
select is(pg_temp.recipients(), array[pg_temp.u(1)], 'N-QTE-06: one row, to the homeowner only (not the provider, not admins)');
select is(pg_temp.shape(pg_temp.u(1)), pg_temp.line('job_status','warning','Price quote expired',
  'The 24-hour approval window ended. Contact Mercurius for a new quote. This does not cancel the service.','/dashboard',pg_temp.r(1),pg_temp.c(1)),
  'N-QTE-06: the stored row (characterization)');
select is((select status::text from public.service_requests where id = pg_temp.r(1)), 'scheduled', 'N-QTE-06: the notice matches the outcome: the service is not cancelled');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.batch(pg_temp.k(1))->>'replayed', 'true', 'N-QTE-06 replay: the same run ID replays its committed result');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-QTE-06 replay: and writes no row');
select is((pg_temp.batch(pg_temp.k(2))->>'quotes_expired')::int, 0, 'N-QTE-06: a new run ID finds nothing left to expire');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-QTE-06: and writes no second row');

-- =====================================================================================================
-- N-QTE-02  Operations returns the assigned provider's quote proposal → that provider.
-- =====================================================================================================
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,status,matching_status,pricing_mode,quote_only,description)
  values (pg_temp.r(2),pg_temp.u(1),pg_temp.c(1),'Synthetic C1 quote work','1 Synthetic Way','scheduled','matched','custom_quote',true,'Synthetic scope');
select pg_temp.call(3, format('select public.vendor_propose_quote(%L,%L,%L,0)::text', pg_temp.r(2),
  '[{"kind":"labor","description":"Synthetic labor","quantity":1,"unit_cents":10000}]', 'Synthetic scope'));
create temp table qp as select id from public.request_quote_proposals where request_id = pg_temp.r(2);
select is((select count(*)::int from qp), 1, 'N-QTE-02 fixture: provider P proposed once');
select is(pg_temp.refused(1, format('select public.admin_return_quote_proposal(%L,''Synthetic'')', (select id from qp))), '42501',
  'N-QTE-02: the homeowner cannot return a proposal');
select is(pg_temp.refused(3, format('select public.admin_return_quote_proposal(%L,''Synthetic'')', (select id from qp))), '42501',
  'N-QTE-02: nor can the proposing provider');

select pg_temp.mark();
select pg_temp.run(5, format('select public.admin_return_quote_proposal(%L,%L)', (select id from qp), 'Synthetic: include the permit fee'));
select is(pg_temp.recipients(), array[pg_temp.u(3)], 'N-QTE-02: one row, to the proposing provider only (not the homeowner, not admins)');
select is(pg_temp.shape(pg_temp.u(3)), pg_temp.line('job_status','warning','Your quote proposal was returned',
  'Mercurius returned your quote proposal without sending it. Open the job to see why and propose again.','/vendor/jobs',pg_temp.r(2),pg_temp.c(1)),
  'N-QTE-02: the stored row (characterization)');
select ok(position('permit fee' in pg_temp.shape(pg_temp.u(3))) = 0, 'N-QTE-02: the operator''s reason is not copied into the notice');
select pg_temp.keep();
select pg_temp.mark();
select pg_temp.run(5, format('select public.admin_return_quote_proposal(%L,%L)', (select id from qp), 'Synthetic: include the permit fee'));
select is(pg_temp.recipients(), '{}'::uuid[], 'N-QTE-02 retry: an identical return (no key; same reason and operator) is a no-op and writes no row');
select is(pg_temp.refused(6, format('select public.admin_return_quote_proposal(%L,%L)', (select id from qp), 'Synthetic: other reason')), '22023',
  'N-QTE-02: a different return of the handled proposal is refused');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-QTE-02: and writes no row');

-- =====================================================================================================
-- N-FUL-01, N-FUL-03, N-FUL-04  A paid one-time job: the provider starts it, completes it, and the
-- homeowner confirms (fixtures as SQL 098).
-- =====================================================================================================
create temp table fx(key text primary key, id uuid);
grant select, insert on fx to authenticated;
create function pg_temp.id(k text) returns uuid language sql stable as $$ select id from fx where key = k $$;
create function pg_temp.terms(request uuid, service bigint) returns jsonb language sql as $$
  select jsonb_build_object('service',service,'addons',0,'discount',0,'adjustment',0,'subtotal',service,'tax',0,'tip',0,
    'deposit',0,'total',service,'currency','usd','source_version',private.money_source(request)->>'version','policy_version','CFG-005',
    'tax_evidence','synthetic-tax-decision','reason','Synthetic C1 review','expires_at',now()+interval '2 days') $$;
create function pg_temp.publish(request uuid) returns uuid language plpgsql as $$
declare terms jsonb := pg_temp.terms(request, (private.money_source(request)->>'service')::bigint); prior text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claims','{"role":"authenticated","sub":"c1351000-0000-4000-8000-000000000006"}',true);
  perform public.money_approve_review('c1351000-0000-4000-8000-000000000005',
    jsonb_build_object('operation','snapshot','request',request,'terms',terms),'Independent C1 review');
  perform set_config('request.jwt.claims',coalesce(prior,''),true);
  return public.money_publish_snapshot(request,terms,'c1351000-0000-4000-8000-000000000005','c1351000-0000-4000-8000-000000000006');
end $$;
create function pg_temp.paid(request uuid, n integer) returns void language plpgsql as $$
declare attempt uuid := (pg_temp.call(1, format('select to_jsonb(public.money_prepare_checkout(%L,''full''))::text', pg_temp.publish(request)))::jsonb->>'id')::uuid;
begin
  perform public.money_receive_event('evt_c1_cap_'||n, 'capture', jsonb_build_object('attempt_id',attempt,'payment_id','pi_c1_'||n,
    'amount',(select amount from public.money_checkout_attempts where id = attempt),'currency','usd'));
  perform public.money_process_event('evt_c1_cap_'||n);
end $$;
create function pg_temp.photo(p_uploader integer, p_job uuid, p_name text) returns text language plpgsql as $$
declare path text := pg_temp.u(p_uploader)::text||'/'||p_job::text||'/'||p_name;
begin
  insert into storage.objects(bucket_id, name, owner) values ('job-photos', path, pg_temp.u(p_uploader));
  return path;
end $$;
create function pg_temp.st(p_job uuid) returns text language sql stable as $$ select status::text from public.service_requests where id = p_job $$;
create function pg_temp.done_at(p_job uuid) returns timestamptz language sql stable as $$ select vendor_completed_at from public.service_requests where id = p_job $$;

select pg_temp.run(5, $$select public.set_completion_evidence_rule('synthetic-c1-lawn', 1, 'Synthetic one-photo rule')$$);
insert into fx select 'job', (pg_temp.call(1, format('select public.submit_service_requests(%L,%L::jsonb)::text', 'c1-ful-000000000001', jsonb_build_object(
    'location',jsonb_build_object('address','1 Synthetic Way','city','Synthetic','state','FL','zip_code','00135'),
    'preferred_time','Synthetic window','selections',jsonb_build_array(jsonb_build_object(
      'service_id','synthetic-c1-lawn','frequency','one-time','package_id','c1355000-0000-4000-8000-000000000001',
      'tier_id','c1356000-0000-4000-8000-000000000001','preferred_contractor_id','c1352000-0000-4000-8000-000000000001',
      'expected',jsonb_build_object('pricing_mode','fixed','total',60))))))::jsonb#>>'{requests,0,request_id}')::uuid;
select private.offer_next_for_request_internal(pg_temp.id('job'));
select pg_temp.call(3, format('select to_jsonb(public.vendor_accept_job(%L))::text', pg_temp.id('job')));
select is(pg_temp.st(pg_temp.id('job')), 'scheduled', 'N-FUL fixture: provider P accepted the one-time job');
select pg_temp.paid(pg_temp.id('job'), 1);
select is(private.one_time_job_payment(r, now())->>'state', 'paid', 'N-FUL fixture: the job is paid in full (CS-5 lets it start)')
  from public.service_requests r where r.id = pg_temp.id('job');
create temp table job_service as select service_type from public.service_requests where id = pg_temp.id('job');

-- N-FUL-01: provider starts work → homeowner.
select pg_temp.mark();
select is(pg_temp.refused(2, format('select public.start_job(%L,%L)', pg_temp.id('job'), pg_temp.k(10))), '42501', 'N-FUL-01: another homeowner cannot start the job');
select is(pg_temp.refused(4, format('select public.start_job(%L,%L)', pg_temp.id('job'), pg_temp.k(10))), '42501', 'N-FUL-01: nor another provider');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-FUL-01: the refusals write no row');
select is(pg_temp.call(3, format('select public.start_job(%L,%L)::text', pg_temp.id('job'), pg_temp.k(10)))::jsonb->>'outcome', 'started', 'N-FUL-01: provider P starts work');
select is(pg_temp.recipients(), array[pg_temp.u(1)], 'N-FUL-01: one row, to the homeowner only (not the provider, not admins)');
select is(pg_temp.shape(pg_temp.u(1)), pg_temp.line('job_status','info','Your pro has started work',
  format('Work on your %s job is now in progress.', (select service_type from job_service)),'/dashboard',pg_temp.id('job'),pg_temp.c(1)),
  'N-FUL-01: the stored row (characterization)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.call(3, format('select public.start_job(%L,%L)::text', pg_temp.id('job'), pg_temp.k(10)))::jsonb->>'outcome', 'replayed', 'N-FUL-01 replay: the same operation key replays');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-FUL-01 replay: and writes no row');
select is(pg_temp.refused(3, format('select public.start_job(%L,%L)', pg_temp.id('job'), pg_temp.k(11))), '40001', 'N-FUL-01: a second start with a new key is refused as stale');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-FUL-01: and writes no row');

-- Completion (N-FUL-02, already asserted by SQL 062) sets up the homeowner's decision.
select pg_temp.run(3, format('select public.vendor_complete_job(%L,%L)', pg_temp.id('job'), array[pg_temp.photo(3, pg_temp.id('job'), 'c1-one.png')]));
select is(pg_temp.st(pg_temp.id('job')), 'vendor_completed', 'N-FUL fixture: provider P completed the job with proof');

-- N-FUL-03 and N-FUL-04: the homeowner confirms; the job is confirmed and then closed out in one command.
select pg_temp.mark();
select is(pg_temp.refused(2, format('select public.homeowner_confirm_completion(%L,%L)', pg_temp.id('job'), pg_temp.done_at(pg_temp.id('job')))), '42501',
  'N-FUL-03: another homeowner cannot confirm');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-FUL-03: the refusal writes no row');
select is(pg_temp.call(1, format('select public.homeowner_confirm_completion(%L,%L)::text', pg_temp.id('job'), pg_temp.done_at(pg_temp.id('job'))))::jsonb->>'outcome',
  'confirmed', 'N-FUL-03/04: the homeowner confirms the completion');
select is(pg_temp.st(pg_temp.id('job')), 'completed', 'N-FUL-04: the job is closed out by the same command');
select is(pg_temp.recipients(), array[pg_temp.u(1), pg_temp.u(3), pg_temp.u(3)],
  'N-FUL-03/04: three rows: two to provider P, one to the homeowner; none to admins or anyone else');
select is(pg_temp.shape(pg_temp.u(3)),
  pg_temp.line('job_status','info','Homeowner confirmed the job',
    'The homeowner confirmed your completed work. Payout is handled separately under the approved payment policy.','/vendor/jobs',pg_temp.id('job'),pg_temp.c(1))
  ||E'\n'||pg_temp.line('job_status','info','Job completed','This job is now complete. Payout eligibility is handled separately.','/vendor/jobs',pg_temp.id('job'),pg_temp.c(1)),
  'N-FUL-03 (provider) and N-FUL-04 (provider): the stored rows (characterization)');
select is(pg_temp.shape(pg_temp.u(1)), pg_temp.line('job_status','info','Job complete',
  format('Your %s job is closed out. Thanks for using Mercurius.', (select service_type from job_service)),'/dashboard',pg_temp.id('job'),pg_temp.c(1)),
  'N-FUL-04 (homeowner): the stored row (characterization)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.call(1, format('select public.homeowner_confirm_completion(%L,%L)::text', pg_temp.id('job'), pg_temp.done_at(pg_temp.id('job'))))::jsonb->>'outcome',
  'replayed', 'N-FUL-03/04 replay: a retried confirmation replays (keyed by the completion it confirms)');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-FUL-03/04 replay: and writes no row');

-- =====================================================================================================
-- N-FUL-09, N-FUL-10  The homeowner reports an issue within 48 h; operations update and resolve it.
-- =====================================================================================================
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,service_catalog_id,frequency,zip_code,status,vendor_completed_at)
  values (pg_temp.r(40),pg_temp.u(1),pg_temp.c(1),'Synthetic C1 disputed service','Synthetic address','synthetic-c1-repair','one-time','00135',
    'vendor_completed',now() - interval '1 hour');
create function pg_temp.dispute(who integer) returns jsonb language sql as $$
  select pg_temp.call(who, format('select public.homeowner_dispute_completion(%L,%L,%L,%L)::text', pg_temp.r(40),
    (select vendor_completed_at from public.service_requests where id = pg_temp.r(40)), 'Synthetic: the back corner was missed', 'not_as_agreed'))::jsonb $$;

select pg_temp.mark();
select is(pg_temp.refused(2, format('select public.homeowner_dispute_completion(%L,%L,%L,%L)', pg_temp.r(40),
  pg_temp.done_at(pg_temp.r(40)), 'Synthetic', 'quality')), '42501', 'N-FUL-09: another homeowner cannot report the issue');
select is(pg_temp.refused(3, format('select public.homeowner_dispute_completion(%L,%L,%L,%L)', pg_temp.r(40),
  pg_temp.done_at(pg_temp.r(40)), 'Synthetic', 'quality')), '42501', 'N-FUL-09: nor the provider');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-FUL-09: the refusals write no row');
create temp table d40 as select pg_temp.dispute(1) as d;
select is((select d->>'outcome' from d40), 'disputed', 'N-FUL-09: the homeowner reports the issue');
select is(pg_temp.recipients(), pg_temp.sorted(array[pg_temp.u(1)] || pg_temp.admins()),
  'N-FUL-09: one row to the homeowner and one to every admin; none to the provider (DEC-2026-054) or anyone else');
select is(pg_temp.shape(pg_temp.u(1)), pg_temp.line('dispute','info','Dispute received',
  'Your dispute has a support ticket. Mercurius will review the evidence and contact the parties.','/dashboard',pg_temp.r(40),pg_temp.c(1)),
  'N-FUL-09 (homeowner): the stored row (characterization)');
select ok(pg_temp.each_admin(pg_temp.line('dispute','warning','Service dispute needs review',
  'Synthetic: the back corner was missed','/admin/disputes',pg_temp.r(40),pg_temp.c(1))),
  'N-FUL-09 (admins): each admin''s row carries the homeowner''s reason (characterization)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.dispute(1)->>'outcome', 'replayed', 'N-FUL-09 replay: the same report on the same completion replays');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-FUL-09 replay: and writes no row');

-- N-FUL-10 through the operator command the admin page calls (admin_decide_dispute, keyed). It calls
-- admin_resolve_dispute, which NM-1 cites as the producer; that function is not executable by clients.
select ok(not has_function_privilege('authenticated', 'public.admin_resolve_dispute(uuid,dispute_status,text)', 'execute')
  and has_function_privilege('authenticated', 'public.admin_decide_dispute(uuid,uuid,dispute_status,integer,dispute_status,text)', 'execute'),
  'N-FUL-10: clients reach the producer only through admin_decide_dispute');
create function pg_temp.decide(who integer, key integer, expected_status text, to_status text, notes text) returns jsonb language sql as $$
  select pg_temp.call(who, format('select public.admin_decide_dispute(%L,%L,%L,0,%L,%L)::text',
    (select (d->>'dispute_id')::uuid from d40), pg_temp.k(key), expected_status, to_status, notes))::jsonb $$;
select pg_temp.mark();
select is(pg_temp.refused(1, format('select public.admin_decide_dispute(%L,%L,''open'',0,''resolved'',''Self'')',
  (select (d->>'dispute_id')::uuid from d40), pg_temp.k(41))), '42501', 'N-FUL-10: the homeowner cannot decide the dispute');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-FUL-10: the refusal writes no row');
select is(pg_temp.decide(5, 42, 'open', 'vendor_contacted', 'Synthetic: asked the provider for photos')->>'replayed', 'false',
  'N-FUL-10: operations record an update');
select is(pg_temp.recipients(), array[pg_temp.u(1)], 'N-FUL-10 (update): one row, to the homeowner only (not the provider, not admins)');
select is(pg_temp.shape(pg_temp.u(1)), pg_temp.line('dispute','info','Dispute updated','Mercurius recorded an update to your dispute. Its notes are shown with the service.','/dashboard',pg_temp.r(40),pg_temp.c(1)),
  'N-FUL-10 (update): fixed text; the operator''s note stays on the dispute panel (C2b, DEC-2026-076 row 7)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.decide(5, 42, 'open', 'vendor_contacted', 'Synthetic: asked the provider for photos')->>'replayed', 'true',
  'N-FUL-10 replay: the same request key replays');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-FUL-10 replay: and writes no row');
select pg_temp.mark();
select is(pg_temp.decide(6, 43, 'vendor_contacted', 'resolved', 'Synthetic: the provider returns to trim the edges')->>'status', 'resolved',
  'N-FUL-10: operations resolve the dispute');
select is(pg_temp.recipients(), array[pg_temp.u(1)], 'N-FUL-10 (resolution): one row, to the homeowner only; the provider is not told');
select is(pg_temp.shape(pg_temp.u(1)), pg_temp.line('dispute','info','Dispute resolved','Mercurius recorded a decision on your dispute. The decision and its notes are shown with the service.','/dashboard',pg_temp.r(40),pg_temp.c(1)),
  'N-FUL-10 (resolution): titled "Dispute resolved" with fixed text (C2b, DEC-2026-076 rows 7 and 9)');
select pg_temp.keep();

-- =====================================================================================================
-- N-SUP-03  Operations reply on a support request → the request's owner.
-- =====================================================================================================
create temp table tickets as
  select 'homeowner'::text as owner, (pg_temp.call(1, format('select public.open_support_ticket(%L,%L,%L,null)::text', pg_temp.k(50), 'Synthetic gate access', 'Synthetic question')))::jsonb->>'ticket_id' as id
  union all
  select 'provider', (pg_temp.call(3, format('select public.open_support_ticket(%L,%L,%L,null)::text', pg_temp.k(51), 'Synthetic payout timing', 'Synthetic question')))::jsonb->>'ticket_id';
create function pg_temp.ticket(p_owner text) returns uuid language sql stable as $$ select id::uuid from tickets where owner = p_owner $$;
create function pg_temp.ticket_number(p_owner text) returns text language sql stable as $$
  select ticket_number from public.support_tickets where id = pg_temp.ticket(p_owner) $$;
create function pg_temp.reply(who integer, p_owner text, key integer) returns jsonb language sql as $$
  select pg_temp.call(who, format('select public.post_support_message(%L,%L,%L)::text', pg_temp.ticket(p_owner), pg_temp.k(key), 'Synthetic answer'))::jsonb $$;

select pg_temp.mark();
select is(pg_temp.refused(2, format('select public.post_support_message(%L,%L,''Intrude'')', pg_temp.ticket('homeowner'), pg_temp.k(52))), '42501',
  'N-SUP-03: another homeowner cannot post on the request');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-SUP-03: the refusal writes no row');
select is(pg_temp.reply(5, 'homeowner', 53)->>'replayed', 'false', 'N-SUP-03: operations reply on the homeowner''s request');
select is(pg_temp.recipients(), array[pg_temp.u(1)], 'N-SUP-03: one row, to the requester only (not the replying admin, not other admins)');
select is(pg_temp.shape(pg_temp.u(1)), pg_temp.line('support','info','Mercurius replied on '||pg_temp.ticket_number('homeowner'),
  'Synthetic gate access','/support',null,null), 'N-SUP-03: the stored row; the body is the request''s own subject (characterization)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.reply(5, 'homeowner', 53)->>'replayed', 'true', 'N-SUP-03 replay: the same message key replays');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-SUP-03 replay: and writes no row');
select pg_temp.mark();
select is(pg_temp.reply(6, 'provider', 54)->>'replayed', 'false', 'N-SUP-03: operations reply on a provider''s request');
select is(pg_temp.recipients(), array[pg_temp.u(3)], 'N-SUP-03 (provider owner): one row, to that provider only');
select is(pg_temp.shape(pg_temp.u(3)), pg_temp.line('support','info','Mercurius replied on '||pg_temp.ticket_number('provider'),
  'Synthetic payout timing','/support',null,null),
  'N-SUP-03 (provider owner): the same homeowner route is stored; the vendor readback maps /support to /vendor/support (characterization)');
select pg_temp.keep();

-- =====================================================================================================
-- Offers and operations (fixtures as SQL 102): a one-time repair offered to P and accepted by P.
-- =====================================================================================================
create function pg_temp.accepted(job integer, hours numeric) returns void language plpgsql as $$
begin
  insert into public.service_requests(id, customer_id, service_type, address, service_catalog_id, frequency, zip_code)
    values (pg_temp.r(job), pg_temp.u(1), 'Synthetic C1 repair ' || job, 'Synthetic address', 'synthetic-c1-repair', 'one-time', '00135');
  perform private.create_job_offer_internal(pg_temp.r(job), pg_temp.c(1), pg_temp.repair_pkg(1), null, false);
  perform pg_temp.call(3, format('select public.vendor_accept_job(%L)::text', pg_temp.r(job)));
  update public.service_requests set scheduled_start_at = pg_temp.at(hours) where id = pg_temp.r(job);
end $$;
create function pg_temp.op(who integer, job integer, key integer, kind text, reason text, starts timestamptz default null,
  initiator text default null) returns jsonb language sql as $$
  select pg_temp.call(who, format('select public.record_job_operation(%L, %L, %L, %L, %L, false, null, %L)::text',
    pg_temp.r(job), pg_temp.k(key), kind, reason, starts, initiator))::jsonb $$;
create function pg_temp.schedule(who integer, job integer) returns jsonb language sql as
  $$ select pg_temp.call(who, format('select public.job_schedule(%L)::text', pg_temp.r(job)))::jsonb $$;
create function pg_temp.req(job integer) returns public.service_requests language sql stable as
  $$ select * from public.service_requests where id = pg_temp.r(job) $$;

-- =====================================================================================================
-- N-APT-02  A reschedule request recorded by the homeowner, the provider or operations → homeowner,
-- provider and every admin. Since C2b only the admin rows carry the actor's reason.
-- =====================================================================================================
select pg_temp.accepted(60, 100);
select is((pg_temp.req(60)).status::text, 'scheduled', 'N-APT fixture: P accepted the repair');
create function pg_temp.apt_line(job integer, reason text) returns text language sql stable as $$
  select pg_temp.line('job_status','info','Service update','reschedule request: '||reason,'/notifications',pg_temp.r(job),pg_temp.c(1)) $$;
-- C2b (DEC-2026-076 row 7): the homeowner's and provider's rows carry fixed text; admin rows keep the reason (DEC-2026-068).
-- The provider's row points to job_schedule history, which the provider can read (C2b review).
create function pg_temp.apt_party_line(job integer) returns text language sql stable as $$
  select pg_temp.line('job_status','info','Service update','reschedule request recorded. The reason is shown with the service.','/notifications',pg_temp.r(job),pg_temp.c(1)) $$;
create function pg_temp.apt_provider_line(job integer) returns text language sql stable as $$
  select pg_temp.line('job_status','info','Service update','reschedule request recorded. The reason is in the service''s schedule history.','/notifications',pg_temp.r(job),pg_temp.c(1)) $$;
create function pg_temp.apt_everyone(job integer, reason text) returns boolean language sql stable as $$
  select pg_temp.shape(pg_temp.u(1)) = pg_temp.apt_party_line(job) and pg_temp.shape(pg_temp.u(3)) = pg_temp.apt_provider_line(job)
    and pg_temp.each_admin(pg_temp.apt_line(job, reason)) $$;
create temp table everyone60 as select pg_temp.sorted(array[pg_temp.u(1), pg_temp.u(3)] || pg_temp.admins()) as ids;

select pg_temp.mark();
select is(pg_temp.refused(2, format('select public.record_job_operation(%L,%L,''reschedule_request'',''Intrude'',%L)', pg_temp.r(60), pg_temp.k(600), pg_temp.at(110))),
  '42501', 'N-APT-02: another homeowner cannot ask to reschedule');
select is(pg_temp.refused(4, format('select public.record_job_operation(%L,%L,''reschedule_request'',''Intrude'',%L)', pg_temp.r(60), pg_temp.k(600), pg_temp.at(110))),
  '42501', 'N-APT-02: nor an unassigned provider');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-APT-02: the refusals write no row');
select is(pg_temp.op(1, 60, 601, 'reschedule_request', 'Synthetic: homeowner travelling', pg_temp.at(110))->>'initiator', 'homeowner',
  'N-APT-02: the homeowner asks for a different time');
select is(pg_temp.recipients(), (select ids from everyone60), 'N-APT-02 (homeowner asks): one row each to the homeowner, provider P and every admin; none to anyone else');
select ok(pg_temp.apt_everyone(60, 'Synthetic: homeowner travelling'),
  'N-APT-02 (homeowner asks): the homeowner''s and provider P''s rows carry fixed text; admin rows carry the reason; the proposed time is in none (C2b)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.op(1, 60, 601, 'reschedule_request', 'Synthetic: homeowner travelling', pg_temp.at(110))->>'operation_id',
  (select id::text from public.job_operations where operation_key = pg_temp.k(601)), 'N-APT-02 replay: the same operation key returns the recorded request');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-APT-02 replay: and writes no row');
select pg_temp.mark();
select is(pg_temp.op(3, 60, 602, 'reschedule_request', 'Synthetic: crew unavailable', pg_temp.at(112))->>'initiator', 'provider',
  'N-APT-02: provider P proposes a different time');
select is(pg_temp.recipients(), (select ids from everyone60), 'N-APT-02 (provider asks): the same recipients');
select ok(pg_temp.apt_everyone(60, 'Synthetic: crew unavailable'),
  'N-APT-02 (provider asks): the homeowner no longer reads the provider''s reason in the notice; admin rows carry it (C2b)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.op(5, 60, 603, 'reschedule_request', 'Synthetic: called in by the homeowner', pg_temp.at(114), 'homeowner')->>'initiator', 'homeowner',
  'N-APT-02: operations record a request on the homeowner''s behalf');
select is(pg_temp.recipients(), (select ids from everyone60), 'N-APT-02 (operations record it): the same recipients, the recording admin included');
select ok(pg_temp.apt_everyone(60, 'Synthetic: called in by the homeowner'), 'N-APT-02 (operations record it): party rows carry fixed text; admin rows carry the operator''s reason (C2b)');
select pg_temp.keep();

-- =====================================================================================================
-- N-APT-03  The homeowner answers the provider's proposed time → provider and every admin.
-- =====================================================================================================
select pg_temp.accepted(61, 100);
select pg_temp.accepted(62, 100);
select pg_temp.op(3, 61, 611, 'reschedule_request', 'Synthetic: crew unavailable', pg_temp.at(110));
select pg_temp.op(3, 62, 621, 'reschedule_request', 'Synthetic: crew unavailable', pg_temp.at(110));
create function pg_temp.answer_time(who integer, job integer, key integer, accept boolean, expected jsonb default null) returns jsonb language sql as $$
  select pg_temp.call(who, format('select public.respond_to_reschedule_request(%L, %L, %L, %L, %L)::text', pg_temp.r(job),
    (pg_temp.schedule(1, job)->'open_request'->>'id'), pg_temp.k(key), accept,
    coalesce(expected, pg_temp.schedule(1, job)->'open_request'->'expected')))::jsonb $$;
create temp table provider_and_admins as select pg_temp.sorted(array[pg_temp.u(3)] || pg_temp.admins()) as ids;

select pg_temp.mark();
select is(pg_temp.refused(3, format('select public.respond_to_reschedule_request(%L,%L,%L,true,%L)', pg_temp.r(61),
  pg_temp.schedule(1, 61)->'open_request'->>'id', pg_temp.k(612), pg_temp.schedule(1, 61)->'open_request'->'expected')), '42501',
  'N-APT-03: the provider cannot answer its own proposal');
select is(pg_temp.refused(2, format('select public.respond_to_reschedule_request(%L,%L,%L,true,%L)', pg_temp.r(61),
  pg_temp.schedule(1, 61)->'open_request'->>'id', pg_temp.k(612), pg_temp.schedule(1, 61)->'open_request'->'expected')), '42501',
  'N-APT-03: nor another homeowner');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-APT-03: the refusals write no row');
select is(pg_temp.answer_time(1, 61, 613, true)->>'accepted', 'true', 'N-APT-03: the homeowner accepts the proposed time');
select is(pg_temp.recipients(), (select ids from provider_and_admins), 'N-APT-03 (accept): one row to provider P and one to every admin; none to the homeowner');
select ok(pg_temp.shape(pg_temp.u(3)) = pg_temp.line('job_status','info','Proposed time accepted',
    'The homeowner accepted the proposed time. The appointment changes when Mercurius records it.','/notifications',pg_temp.r(61),pg_temp.c(1))
  and pg_temp.each_admin(pg_temp.line('job_status','info','Proposed time accepted',
    'The homeowner accepted the proposed time. The appointment changes when Mercurius records it.','/notifications',pg_temp.r(61),pg_temp.c(1))),
  'N-APT-03 (accept): the stored rows; no free text (characterization)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.answer_time(1, 61, 613, true, '{}')->>'replayed', 'true', 'N-APT-03 replay: the same response key replays');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-APT-03 replay: and writes no row');
select pg_temp.mark();
select is(pg_temp.answer_time(1, 62, 622, false)->>'accepted', 'false', 'N-APT-03: the homeowner declines on another job');
select is(pg_temp.recipients(), (select ids from provider_and_admins), 'N-APT-03 (decline): the same recipients');
select ok(pg_temp.shape(pg_temp.u(3)) = pg_temp.line('job_status','info','Proposed time declined',
    'The homeowner declined the proposed time. The current appointment stays unless Mercurius changes it.','/notifications',pg_temp.r(62),pg_temp.c(1))
  and pg_temp.each_admin(pg_temp.line('job_status','info','Proposed time declined',
    'The homeowner declined the proposed time. The current appointment stays unless Mercurius changes it.','/notifications',pg_temp.r(62),pg_temp.c(1))),
  'N-APT-03 (decline): the stored rows (characterization)');
select pg_temp.keep();

-- =====================================================================================================
-- N-CXL-03  After P withdraws, the replacement provider accepts the replacement offer → homeowner and
-- every admin. N-CXL-05  The homeowner answers the proposed replacement → that provider and every admin.
-- =====================================================================================================
create function pg_temp.propose(job integer, key integer, starts timestamptz) returns jsonb language sql as $$
  select pg_temp.call(5, format('select public.admin_propose_replacement(%L, %L, %L, %L, %L, ''Synthetic proposal'')::text',
    pg_temp.r(job), pg_temp.k(key), starts, pg_temp.lt(starts), pg_temp.schedule(5, job)->'replacement'->'admin_expected'))::jsonb $$;
create function pg_temp.answer(job integer, key integer, accept boolean, expected jsonb default null, proposal uuid default null) returns jsonb language sql as $$
  select pg_temp.call(1, format('select public.homeowner_respond_replacement(%L, %L, %L, %L)::text',
    coalesce(proposal, (pg_temp.schedule(1, job)->'replacement'->'proposal'->>'id')::uuid), pg_temp.k(key), accept,
    coalesce(expected, pg_temp.schedule(1, job)->'replacement'->'expected')))::jsonb $$;
create temp table repl(job integer primary key, contractor uuid);

select pg_temp.accepted(70, 100);
select pg_temp.op(3, 70, 701, 'provider_cancel', 'Synthetic: truck broke down');
insert into repl values (70, (pg_temp.req(70)).contractor_id);
select ok((pg_temp.req(70)).matching_status = 'offered' and (select contractor from repl where job = 70) in (pg_temp.c(2), pg_temp.c(3)),
  'N-CXL-03 fixture: after P withdraws, the search offers Q or R');
select pg_temp.mark();
select is(pg_temp.refused(3, format('select public.vendor_accept_job(%L)', pg_temp.r(70))), 'P0001',
  'N-CXL-03: the withdrawn provider P has no offer to accept');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-CXL-03: the refusal writes no row');
select pg_temp.call(pg_temp.vendor_n((select contractor from repl where job = 70)), format('select public.vendor_accept_job(%L)::text', pg_temp.r(70)));
select is((pg_temp.req(70)).matching_status, 'awaiting_homeowner', 'N-CXL-03: the replacement provider accepts; nothing is scheduled yet');
select is(pg_temp.recipients(), pg_temp.sorted(array[pg_temp.u(1)] || pg_temp.admins()),
  'N-CXL-03: one row to the homeowner and one to every admin; none to the withdrawn or the replacement provider');
select is(pg_temp.shape(pg_temp.u(1)), pg_temp.line('job_status','info','Replacement provider found',
  'Mercurius will send you the provider and an appointment time to accept. Nothing is scheduled until you accept both.','/dashboard',pg_temp.r(70),(select contractor from repl where job = 70)),
  'N-CXL-03 (homeowner): the stored row (characterization)');
select ok(pg_temp.each_admin(pg_temp.line('job_status','warning','Replacement accepted the offer',
  'Propose the replacement and an appointment time for the homeowner to accept.','/admin/requests',pg_temp.r(70),(select contractor from repl where job = 70))),
  'N-CXL-03 (admins): the stored rows (characterization)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.refused(pg_temp.vendor_n((select contractor from repl where job = 70)), format('select public.vendor_accept_job(%L)', pg_temp.r(70))), 'P0001',
  'N-CXL-03: the command takes no key; a repeated acceptance is refused (no open offer)');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-CXL-03: and writes no row');

select pg_temp.propose(70, 702, pg_temp.at(120));
select pg_temp.mark();
create temp table a70 as select pg_temp.answer(70, 703, true) as a;
select is((pg_temp.req(70)).status::text, 'scheduled', 'N-CXL-05: the homeowner accepts the replacement; the service is scheduled');
select is(pg_temp.recipients(), pg_temp.sorted(array[pg_temp.vendor_user((select contractor from repl where job = 70))] || pg_temp.admins()),
  'N-CXL-05 (accept): one row to the replacement provider and one to every admin; none to the homeowner or the withdrawn provider');
select ok(pg_temp.shape(pg_temp.vendor_user((select contractor from repl where job = 70))) = pg_temp.line('job_status','info','Replacement accepted',
    'The homeowner accepted the provider and appointment time. The service is scheduled.','/notifications',pg_temp.r(70),(select contractor from repl where job = 70))
  and pg_temp.each_admin(pg_temp.line('job_status','info','Replacement accepted',
    'The homeowner accepted the provider and appointment time. The service is scheduled.','/notifications',pg_temp.r(70),(select contractor from repl where job = 70))),
  'N-CXL-05 (accept): the stored rows (characterization)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.answer(70, 703, true, '{}', (select (a->>'proposal_id')::uuid from a70))->>'replayed', 'true', 'N-CXL-05 replay: the same response key replays');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-CXL-05 replay: and writes no row');

-- Decline: the declined provider and every admin are told; the re-match that follows is pinned too.
select pg_temp.accepted(71, 100);
select pg_temp.op(3, 71, 711, 'provider_cancel', 'Synthetic: truck broke down');
insert into repl values (71, (pg_temp.req(71)).contractor_id);
select pg_temp.call(pg_temp.vendor_n((select contractor from repl where job = 71)), format('select public.vendor_accept_job(%L)::text', pg_temp.r(71)));
select pg_temp.propose(71, 712, pg_temp.at(120));
select is(pg_temp.refused(2, format('select public.homeowner_respond_replacement(%L,%L,false,%L)',
  pg_temp.schedule(1, 71)->'replacement'->'proposal'->>'id', pg_temp.k(713), pg_temp.schedule(1, 71)->'replacement'->'expected')), '42501',
  'N-CXL-05: another homeowner cannot answer the proposal');
select pg_temp.mark();
select is(pg_temp.answer(71, 714, false)->>'accepted', 'false', 'N-CXL-05: the homeowner declines the replacement on another job');
-- The same command's re-match (private.offer_terms_rematch) offers the request to the one provider left.
insert into repl values (710, (pg_temp.req(71)).contractor_id);
select ok((select contractor from repl where job = 710) not in (pg_temp.c(1), (select contractor from repl where job = 71))
  and (pg_temp.req(71)).matching_status = 'offered', 'N-CXL-05 (decline): the re-match offers the request to the remaining provider');
select is(pg_temp.recipients(), pg_temp.sorted(array[pg_temp.vendor_user((select contractor from repl where job = 71)),
    pg_temp.vendor_user((select contractor from repl where job = 710))] || pg_temp.admins()),
  'N-CXL-05 (decline): rows to the declined provider, every admin and the newly offered provider; none to the homeowner or P');
select ok(pg_temp.shape(pg_temp.vendor_user((select contractor from repl where job = 71))) = pg_temp.line('job_status','info','Replacement declined',
    'The homeowner declined the proposed replacement. Mercurius continues the search or records no replacement.','/notifications',pg_temp.r(71),(select contractor from repl where job = 71))
  and pg_temp.each_admin(pg_temp.line('job_status','info','Replacement declined',
    'The homeowner declined the proposed replacement. Mercurius continues the search or records no replacement.','/notifications',pg_temp.r(71),(select contractor from repl where job = 71))),
  'N-CXL-05 (decline): the stored rows (characterization)');
select is(pg_temp.shape(pg_temp.vendor_user((select contractor from repl where job = 710))), pg_temp.line('job_offer','warning','New job offer — respond within four hours',
  'Accept or decline this exclusive offer before its four-hour deadline.','/vendor/jobs',pg_temp.r(71),(select contractor from repl where job = 710)),
  'N-CXL-05 (decline): the new offer is an ordinary N-REQ-01 row (characterization)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.answer(71, 714, false, '{}', (select r.proposal_id from public.job_replacement_responses r
    where r.response_key = pg_temp.k(714)))->>'replayed', 'true', 'N-CXL-05 decline replay: the same response key replays');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-CXL-05 decline replay: and writes no row, and makes no second offer');

-- =====================================================================================================
-- N-CXL-06  Operations accept a later waiver → homeowner. Two kinds: a reschedule fee, and a cancellation
-- with nothing paid (fixtures as SQL 102 E11).
-- =====================================================================================================
insert into public.service_requests(id, customer_id, contractor_id, service_type, address, status, matching_status, frequency,
  scheduled_start_at, payment_status)
select pg_temp.r(n), pg_temp.u(1), pg_temp.c(1), 'Synthetic C1 waiver ' || n, 'Synthetic address', 'scheduled', 'matched', 'one-time',
  pg_temp.at(case n when 80 then 30 else 10 end), 'pending'::public.job_payment_status
from unnest(array[80, 81]) n;
select is(pg_temp.op(1, 80, 801, 'reschedule_request', 'Synthetic: storm forecast', pg_temp.at(60))->>'fee', '25',
  'N-CXL-06 fixture: a homeowner reschedule 30 h out assesses the $25 fee');
select is(pg_temp.call(1, format('select public.record_job_operation(%L, %L, ''customer_cancel'', ''Synthetic: no longer needed'')::text',
  pg_temp.r(81), pg_temp.k(811)))::jsonb->>'refund_percent', '0', 'N-CXL-06 fixture: a cancellation 10 h out, nothing paid, is assessed at 0%');
create function pg_temp.op_id(key integer) returns uuid language sql stable as $$ select id from public.job_operations where operation_key = pg_temp.k(key) $$;
create function pg_temp.waive(who integer, key integer, op_key integer, reason text, expected jsonb default null) returns jsonb language sql as $$
  select pg_temp.call(who, format('select public.admin_record_waiver_adjustment(%L, %L, %L, %L)::text', pg_temp.op_id(op_key), pg_temp.k(key), reason,
    coalesce(expected, private.waiver_expected((select o from public.job_operations o where operation_key = pg_temp.k(op_key))))))::jsonb $$;

select pg_temp.mark();
select is(pg_temp.refused(1, format('select public.admin_record_waiver_adjustment(%L,%L,''Self'',%L)', pg_temp.op_id(801), pg_temp.k(802),
  private.waiver_expected((select o from public.job_operations o where operation_key = pg_temp.k(801))))), '42501', 'N-CXL-06: the homeowner cannot accept a waiver');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-CXL-06: the refusal writes no row');
select is(pg_temp.waive(5, 803, 801, 'Synthetic: hurricane warning')->>'replayed', 'false', 'N-CXL-06: operations waive the rescheduling fee');
select is(pg_temp.recipients(), array[pg_temp.u(1)], 'N-CXL-06 (fee): one row, to the homeowner only (not the provider, not admins)');
select is(pg_temp.shape(pg_temp.u(1)), pg_temp.line('job_status','info','Exception accepted',
  'Mercurius accepted an exception, so the rescheduling fee no longer applies. The reason is shown with the service.','/notifications',pg_temp.r(80),pg_temp.c(1)),
  'N-CXL-06 (fee): the stored row; the reason is no longer copied (C2b, DEC-2026-076 row 7)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.waive(5, 803, 801, 'Synthetic: hurricane warning', '{}')->>'replayed', 'true', 'N-CXL-06 replay: the same adjustment key replays');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-CXL-06 replay: and writes no row');
select pg_temp.mark();
select is(pg_temp.waive(6, 812, 811, 'Synthetic: storm')->>'replayed', 'false', 'N-CXL-06: operations accept an exception for the unpaid cancellation');
select is(pg_temp.recipients(), array[pg_temp.u(1)], 'N-CXL-06 (cancellation): one row, to the homeowner only');
select is(pg_temp.shape(pg_temp.u(1)), pg_temp.line('job_status','info','Exception accepted',
  'Mercurius accepted an exception for this cancellation, so the full amount is owed back. Any additional refund is reviewed separately before it is sent. The reason is shown with the service.',
  '/notifications',pg_temp.r(81),pg_temp.c(1)),
  'N-CXL-06 (cancellation): the stored row; the reason is no longer copied (C2b)');
select is(pg_temp.call(1, format('select public.job_cancellation_outcome(%L)::text', pg_temp.r(81)))::jsonb->'remaining'->>'state', 'none',
  'N-CXL-06 (cancellation): the readback says nothing is owed, while the notice says "the full amount is owed back" (pinned; reported, not repaired)');
select pg_temp.keep();

-- =====================================================================================================
-- N-REC-02  The homeowner asks to stop future visits → homeowner and every admin.
-- N-REC-03  Operations close the request without stopping → homeowner.
-- =====================================================================================================
insert into public.service_requests(id, customer_id, contractor_id, service_type, address, status, matching_status, frequency)
  values (pg_temp.r(90), pg_temp.u(1), pg_temp.c(1), 'Synthetic C1 plan', 'Synthetic address', 'scheduled', 'matched', 'weekly');
insert into public.service_requests(id, customer_id, contractor_id, service_type, address, status, matching_status, frequency, recurrence_parent_id, occurrence_key)
  values (pg_temp.r(91), pg_temp.u(1), pg_temp.c(1), 'Synthetic C1 visit', 'Synthetic address', 'scheduled', 'matched', 'weekly', pg_temp.r(90), pg_temp.k(910));
create function pg_temp.stop(who integer, key integer, reason text) returns jsonb language sql as $$
  select pg_temp.call(who, format('select public.homeowner_request_plan_stop(%L, %L, %L)::text', pg_temp.r(90), pg_temp.k(key), reason))::jsonb $$;

select pg_temp.mark();
select is(pg_temp.refused(2, format('select public.homeowner_request_plan_stop(%L,%L,''Intrude'')', pg_temp.r(90), pg_temp.k(900))), '42501',
  'N-REC-02: another homeowner cannot ask to stop the plan');
select is(pg_temp.refused(3, format('select public.homeowner_request_plan_stop(%L,%L,''Intrude'')', pg_temp.r(90), pg_temp.k(900))), '42501',
  'N-REC-02: nor the plan''s provider');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-REC-02: the refusals write no row');
create temp table q90 as select pg_temp.stop(1, 901, 'Synthetic: moving away') as q;
select is((select q->>'state' from q90), 'requested', 'N-REC-02: the homeowner asks to stop future visits');
select is(pg_temp.recipients(), pg_temp.sorted(array[pg_temp.u(1)] || pg_temp.admins()),
  'N-REC-02: one row to the homeowner and one to every admin; none to the plan''s provider or anyone else');
select is(pg_temp.shape(pg_temp.u(1)), pg_temp.line('job_status','info','Stop request received',
  'Mercurius will stop future visits. Visits already in place stay until each one is handled; nothing is cancelled by this request.','/dashboard',pg_temp.r(90),pg_temp.c(1)),
  'N-REC-02 (homeowner): the stored row (characterization)');
select ok(pg_temp.each_admin(pg_temp.line('job_status','warning','Homeowner asked to stop future visits','Synthetic: moving away','/admin/requests',pg_temp.r(90),pg_temp.c(1))),
  'N-REC-02 (admins): each admin''s row carries the homeowner''s reason (characterization)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.stop(1, 901, 'Synthetic: moving away')->>'replayed', 'true', 'N-REC-02 replay: the same request key replays');
select is(pg_temp.stop(1, 902, 'Synthetic: asked again')->>'existing', 'true', 'N-REC-02: a second request while one is open returns the open one');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-REC-02 replay and repeat: no row');

create function pg_temp.close_stop(who integer, resolution text) returns jsonb language sql as $$
  select pg_temp.call(who, format('select public.admin_close_plan_stop_request(%L, %L)::text', (select (q->>'request_id')::uuid from q90), resolution))::jsonb $$;
select pg_temp.mark();
select is(pg_temp.refused(1, format('select public.admin_close_plan_stop_request(%L,''Withdrawn'')', (select (q->>'request_id')::uuid from q90))), '42501',
  'N-REC-03: the homeowner cannot close the request');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-REC-03: the refusal writes no row');
select is(pg_temp.close_stop(5, 'Synthetic: homeowner withdrew the request')->>'state', 'closed', 'N-REC-03: operations close the request without stopping');
select is(pg_temp.recipients(), array[pg_temp.u(1)], 'N-REC-03: one row, to the homeowner only (not the provider, not admins)');
select is(pg_temp.shape(pg_temp.u(1)), pg_temp.line('job_status','info','Stop request closed',
  'Future visits were not stopped. The resolution is shown with your plan.','/dashboard',pg_temp.r(90),pg_temp.c(1)),
  'N-REC-03: the stored row; the resolution is no longer copied (C2b, DEC-2026-076 row 7)');
select pg_temp.keep();
select pg_temp.mark();
select is(pg_temp.close_stop(5, 'Synthetic: homeowner withdrew the request')->>'replayed', 'true', 'N-REC-03 retry: closing again (no key; same request) replays');
select is(pg_temp.recipients(), '{}'::uuid[], 'N-REC-03 retry: and writes no row');

-- =====================================================================================================
-- Read isolation: every row asserted above, read back under RLS as each non-admin account.
-- =====================================================================================================
create function pg_temp.visible(who integer) returns integer language sql as $$
  select pg_temp.call(who, format('select count(*)::text from public.notifications where id = any(%L::uuid[])',
    (select array_agg(id) from c1_rows)))::int $$;
select ok((select count(*) from c1_rows) >= 40, 'isolation: the asserted commands wrote at least 40 rows');
select is(pg_temp.visible(n), (select count(*)::int from public.notifications where id in (select id from c1_rows) and user_id = pg_temp.u(n)),
  'isolation: account '||n||' reads exactly its own asserted rows')
  from unnest(array[1, 2, 3, 4, 7, 8]) n;
select is(pg_temp.visible(2), 0, 'isolation: homeowner B received none and reads none');
select is(pg_temp.visible(8), 0, 'isolation: the unrelated account reads none');
select is((select count(*)::int from public.notifications where id in (select id from c1_rows) and user_id = pg_temp.u(1)) > 0
  and (select count(*)::int from public.notifications where id in (select id from c1_rows) and user_id = pg_temp.u(3)) > 0, true,
  'isolation: homeowner A and provider P each received rows, so the reads above are not vacuous');
select is(pg_temp.refused(1, format('update public.notifications set title = ''Changed'' where id = any(%L::uuid[]) and user_id <> %L',
  (select array_agg(id) from c1_rows), pg_temp.u(1))), '42501', 'isolation: an update of title aimed at other accounts'' rows is refused (UPDATE (read_at) only, 20261218001000)');
select is((select count(*)::int from public.notifications where id in (select id from c1_rows) and title = 'Changed'), 0,
  'isolation: and changes none of them');

select * from finish();
rollback;
