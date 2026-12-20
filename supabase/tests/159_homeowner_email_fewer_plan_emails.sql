-- TRACE-189 (DEC-2026-098): fewer emails for a plan. While plan checkout is open, a provider
-- confirmed for a one-time service booked together with another one-time service queues no
-- provider-confirmed email: the plan-ready email covers it. Everything else keeps its own email:
-- a single service, a recurring service, a service whose plan partner was cancelled, a provider
-- confirmed after the plan-ready notice, and every service while plan checkout is closed.
-- Real commands throughout (harness as SQL 109 and 157). Rolled back. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 homeowner, 3 provider P, 5-6 operators with finance authority.
insert into auth.users(id,email,email_confirmed_at) select ('15900000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'fewer-plan-'||n||'@example.invalid',now()
  from unnest(array[1,3,5,6]) n;
delete from public.user_roles where user_id in (select ('15900000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from unnest(array[3,5,6]) n);
insert into public.user_roles(user_id,role) values
 ('15900000-0000-4000-8000-000000000003','vendor'),('15900000-0000-4000-8000-000000000005','admin'),('15900000-0000-4000-8000-000000000006','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('15900000-0000-4000-8000-000000000005','15900000-0000-4000-8000-000000000006','Synthetic'),
 ('15900000-0000-4000-8000-000000000006','15900000-0000-4000-8000-000000000005','Synthetic');
insert into public.service_categories(id,name) values ('synthetic-fp-cat','Synthetic fewer-plan');
insert into public.services_catalog(id,name,category_id,one_time_price,weekly_price,monthly_price,default_frequency,available_frequencies,is_active,pricing_mode) values
 ('synthetic-fp-lawn','Synthetic fewer-plan lawn','synthetic-fp-cat',60,40,120,'weekly','{one-time,weekly,monthly}',true,'fixed'),
 ('synthetic-fp-pool','Synthetic fewer-plan pool','synthetic-fp-cat',80,null,0,'one-time','{one-time}',true,'fixed'),
 ('synthetic-fp-tree','Synthetic fewer-plan tree work','synthetic-fp-cat',0,null,0,'one-time','{one-time}',true,'custom_quote');
insert into public.coverage_areas(zip_code,city,is_active,has_waitlist) values ('00159','Synthetic',true,false);
insert into private.r0_lee_zips values ('00159');
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
  select '15900000-0000-4000-8000-000000000001','00159',s,'15900000-0000-4000-8000-000000000005'
  from unnest(array['synthetic-fp-lawn','synthetic-fp-pool','synthetic-fp-tree']) s;
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('15920000-0000-4000-8000-000000000001','15900000-0000-4000-8000-000000000003','Synthetic fewer-plan provider P',true,true);
insert into public.contractor_service_zips(contractor_id,zip_code) values ('15920000-0000-4000-8000-000000000001','00159');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review) values
 ('15940000-0000-4000-8000-000000000001','15920000-0000-4000-8000-000000000001','synthetic-fp-lawn','Synthetic fewer-plan lawn','fixed','weekly',true,false),
 ('15940000-0000-4000-8000-000000000002','15920000-0000-4000-8000-000000000001','synthetic-fp-tree','Synthetic fewer-plan tree quote','custom_quote','one-time',true,false),
 ('15940000-0000-4000-8000-000000000003','15920000-0000-4000-8000-000000000001','synthetic-fp-pool','Synthetic fewer-plan pool','fixed','one-time',true,false);
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('15950000-0000-4000-8000-000000000001','15940000-0000-4000-8000-000000000001','Weekly',40,'weekly',0,'[]'),
 ('15950000-0000-4000-8000-000000000002','15940000-0000-4000-8000-000000000001','One time',60,'one-time',1,'[]'),
 ('15950000-0000-4000-8000-000000000003','15940000-0000-4000-8000-000000000003','One time',80,'one-time',0,'[]');

-- Harness (as SQL 109) ----------------------------------------------------------------------------
create temp table fx(key text primary key, id uuid);
grant select, insert on fx to authenticated;
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('15900000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select id from fx where key = k $$;
create function pg_temp.k(n integer) returns uuid language sql as $$ select ('15970000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.call(p_user integer, p_sql text) returns jsonb language plpgsql as $$
declare r jsonb; previous text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',pg_temp.u(p_user))::text,true);
  set local role authenticated;
  execute p_sql into r;
  reset role;
  perform set_config('request.jwt.claims',coalesce(previous,''),true);
  return r;
exception when others then
  reset role;
  perform set_config('request.jwt.claims',coalesce(previous,''),true);
  raise;
end $$;
-- The SQLSTATE a call raises, or 'ok'.
create function pg_temp.err(p_user integer, p_sql text) returns text language plpgsql as $$
begin
  perform pg_temp.call(p_user, 'select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from ('||p_sql||') x');
  return 'ok';
exception when others then
  return sqlstate;
end $$;
create function pg_temp.submit_raw(p_user integer, p_key text, p_selection jsonb) returns jsonb language sql as $$
  select pg_temp.call(p_user, format('select public.submit_service_requests(%L,%L::jsonb)', p_key, jsonb_build_object(
    'location',jsonb_build_object('address','1 Synthetic Way','city','Synthetic','state','FL','zip_code','00159'),
    'preferred_time','Synthetic window','selections',jsonb_build_array(p_selection)))) $$;
create function pg_temp.lawn(p_frequency text, p_tier uuid, p_total numeric) returns jsonb language sql as $$
  select jsonb_build_object('service_id','synthetic-fp-lawn','frequency',p_frequency,'package_id','15940000-0000-4000-8000-000000000001',
    'tier_id',p_tier,'preferred_contractor_id','15920000-0000-4000-8000-000000000001',
    'expected',jsonb_build_object('pricing_mode','fixed','total',p_total)) $$;
create function pg_temp.submit(p_user integer, p_key text, p_selection jsonb) returns uuid language sql as $$
  select (pg_temp.submit_raw(p_user, p_key, p_selection)#>>'{requests,0,request_id}')::uuid $$;
create function pg_temp.one_time(p_user integer, p_key text) returns uuid language sql as $$
  select pg_temp.submit(p_user, p_key, pg_temp.lawn('one-time','15950000-0000-4000-8000-000000000002',60)) $$;
create function pg_temp.offer(p_request uuid) returns void language sql as $$
  select private.offer_next_for_request_internal(p_request) $$;
create function pg_temp.accept(p_user integer, p_request uuid) returns jsonb language sql as $$
  select pg_temp.call(p_user, format('select to_jsonb(public.vendor_accept_job(%L))', p_request)) $$;
create function pg_temp.day(n integer) returns timestamp language sql stable as $$
  select (now() at time zone 'America/New_York')::date + n + time '09:00' $$;
create function pg_temp.appointment(p_job uuid, p_key integer, p_day integer) returns jsonb language sql as $$
  select pg_temp.call(5, format('select public.admin_record_appointment(%L,%L,%L,%L,null,%L)',
    p_job, pg_temp.k(p_key), pg_temp.day(p_day) at time zone 'America/New_York', pg_temp.day(p_day), 'Synthetic: agreed by phone')) $$;
create function pg_temp.terms(request uuid, service bigint) returns jsonb language sql as $$
  select jsonb_build_object('service',service,'addons',0,'discount',0,'adjustment',0,'subtotal',service,'tax',0,'tip',0,
    'deposit',0,'total',service,'currency','usd','source_version',private.money_source(request)->>'version','policy_version','CFG-005',
    'tax_evidence','synthetic-tax-decision','reason','Synthetic fewer-plan review','expires_at',now()+interval '2 days') $$;
-- Two-person commercial review: operator 6 approves, operator 5 publishes.
create function pg_temp.publish(request uuid, cents bigint) returns uuid language plpgsql as $$
declare terms jsonb:=pg_temp.terms(request, cents); prior text:=current_setting('request.jwt.claims',true);
begin
  perform set_config('request.jwt.claims','{"role":"authenticated","sub":"15900000-0000-4000-8000-000000000006"}',true);
  perform public.money_approve_review('15900000-0000-4000-8000-000000000005',
    jsonb_build_object('operation','snapshot','request',request,'terms',terms),'Independent journey review');
  perform set_config('request.jwt.claims',coalesce(prior,''),true);
  return public.money_publish_snapshot(request,terms,'15900000-0000-4000-8000-000000000005','15900000-0000-4000-8000-000000000006');
end $$;
create function pg_temp.checkout(p_user integer, p_snapshot uuid) returns uuid language sql as $$
  select (pg_temp.call(p_user, format('select to_jsonb(public.money_prepare_checkout(%L,''full''))', p_snapshot))->>'id')::uuid $$;
-- A synthetic payment-provider event, received and processed as the webhook does (no network).
create function pg_temp.event(p_id text, p_type text, p_payload jsonb) returns text language plpgsql as $$
begin
  perform public.money_receive_event(p_id, p_type, p_payload);
  return public.money_process_event(p_id);
end $$;
create function pg_temp.pay(p_job uuid, p_cents bigint, p_n text) returns void language plpgsql as $$
declare attempt uuid := pg_temp.checkout(1, pg_temp.publish(p_job, p_cents));
begin
  perform pg_temp.event('evt_gl_cap_'||p_n,'capture',jsonb_build_object('attempt_id',attempt,'payment_id','pi_gl_'||p_n,'amount',p_cents,'currency','usd'));
end $$;
create function pg_temp.photo(p_uploader integer, p_job uuid, p_name text) returns text language plpgsql as $$
declare path text := pg_temp.u(p_uploader)::text||'/'||p_job::text||'/'||p_name;
begin
  insert into storage.objects(bucket_id, name, owner) values ('job-photos', path, pg_temp.u(p_uploader));
  return path;
end $$;
create function pg_temp.start(p_user integer, p_job uuid, p_key integer) returns jsonb language sql as $$
  select pg_temp.call(p_user, format('select public.start_job(%L,%L,null)', p_job, pg_temp.k(p_key))) $$;
create function pg_temp.complete(p_user integer, p_job uuid, p_paths text[]) returns text language sql as $$
  select pg_temp.err(p_user, format('select to_jsonb(public.vendor_complete_job(%L,%L))', p_job, p_paths)) $$;
create function pg_temp.done_at(p_job uuid) returns timestamptz language sql as $$ select vendor_completed_at from public.service_requests where id = p_job $$;
create function pg_temp.confirm(p_user integer, p_job uuid) returns jsonb language sql as $$
  select pg_temp.call(p_user, format('select public.homeowner_confirm_completion(%L,%L)', p_job, pg_temp.done_at(p_job))) $$;
create function pg_temp.st(p_job uuid) returns text language sql as $$ select status::text from public.service_requests where id = p_job $$;
create function pg_temp.obligation(p_job uuid) returns uuid language sql as $$ select id from public.money_obligations where service_request_id = p_job $$;
create function pg_temp.blocker(p_job uuid) returns text language sql as $$ select private.money_ach_payable(pg_temp.obligation(p_job))->>'blocker' $$;
create function pg_temp.earning(p_user integer, p_job uuid) returns jsonb language sql as $$
  select j from jsonb_array_elements(pg_temp.call(p_user, 'select public.vendor_own_earnings()')->'jobs') j where j->>'job_id' = p_job::text $$;
create function pg_temp.op(p_user integer, p_job uuid, p_key integer, p_kind text, p_expected jsonb default null) returns jsonb language sql as $$
  select pg_temp.call(p_user, format('select public.record_job_operation(%L,%L,%L,''Synthetic fewer-plan operation'',null,false,%L)',
    p_job, pg_temp.k(p_key), p_kind, p_expected)) $$;
create function pg_temp.preview(p_user integer, p_job uuid, p_kind text) returns jsonb language sql as $$
  select pg_temp.call(p_user, format('select public.job_cancellation_preview(%L,%L,false)', p_job, p_kind)) $$;

-- Email helpers.
create function pg_temp.mails(p_job uuid, k text) returns bigint language sql as $$
 select count(*) from private.homeowner_email_notices where request_id=p_job and kind=k $$;
create function pg_temp.mail_id(p_job uuid, k text) returns uuid language sql as $$
 select id from private.homeowner_email_notices where request_id=p_job and kind=k order by created_at desc, event_key desc limit 1 $$;
create function pg_temp.claim(p_job uuid, k text) returns jsonb language sql as $$ select public.homeowner_email_claim(pg_temp.mail_id(p_job,k)) $$;
create function pg_temp.sent(p_job uuid, k text, c jsonb) returns text language plpgsql as $$
begin
 perform public.homeowner_email_record(pg_temp.mail_id(p_job,k),(c->>'claim_id')::uuid,'sent','msg_synthetic',null);
 return (select state from private.homeowner_email_notices where id=pg_temp.mail_id(p_job,k));
end $$;
create function pg_temp.in_app(p_title text) returns bigint language sql as $$
 select count(*) from public.notifications where user_id=pg_temp.u(1) and title=p_title $$;
create function pg_temp.settle() returns void language plpgsql as $$ begin set constraints all immediate; set constraints all deferred; end $$;
create function pg_temp.cancel(p_job uuid, p_key integer) returns jsonb language sql as $$
 select pg_temp.op(1, p_job, p_key, 'customer_cancel', pg_temp.preview(1, p_job, 'customer_cancel')->'expected') $$;
create function pg_temp.photos(p_job uuid) returns text[] language sql as $$
 select array[pg_temp.photo(3, p_job, 'a.jpg'), pg_temp.photo(3, p_job, 'b.jpg')] $$;
create temp table mail_fixture(key text primary key, value jsonb);

select pg_temp.call(5, $$select to_jsonb(public.set_completion_evidence_rule('synthetic-fp-lawn', 2, 'Synthetic two-photo rule'))$$);


create function pg_temp.pool() returns jsonb language sql as $$
  select jsonb_build_object('service_id','synthetic-fp-pool','frequency','one-time','package_id','15940000-0000-4000-8000-000000000003',
    'tier_id','15950000-0000-4000-8000-000000000003','preferred_contractor_id','15920000-0000-4000-8000-000000000001',
    'expected',jsonb_build_object('pricing_mode','fixed','total',80)) $$;
-- One submission of two services; stores the two request ids as <k>1 and <k>2.
create function pg_temp.plan(k text, p_key text, a jsonb, b jsonb) returns void language plpgsql as $$
declare r jsonb;
begin
  r := pg_temp.call(1, format('select public.submit_service_requests(%L,%L::jsonb)', p_key, jsonb_build_object(
    'location',jsonb_build_object('address','1 Synthetic Way','city','Synthetic','state','FL','zip_code','00159'),
    'preferred_time','Synthetic window','selections',jsonb_build_array(a,b))));
  insert into fx values (k||'1', (r#>>'{requests,0,request_id}')::uuid), (k||'2', (r#>>'{requests,1,request_id}')::uuid);
end $$;
create function pg_temp.take(k text) returns void language plpgsql as $$
begin perform pg_temp.offer(pg_temp.id(k)); perform pg_temp.accept(3, pg_temp.id(k)); end $$;
create function pg_temp.one() returns jsonb language sql as $$ select pg_temp.lawn('one-time','15950000-0000-4000-8000-000000000002',60) $$;

update private.homeowner_email_settings set enabled=true;

-- 1. Plan checkout closed (as shipped): nothing changes, each service keeps its own email.
select is(private.money_gate('plan_checkout'),false,'Plan checkout ships closed');
select pg_temp.plan('c','fp-closed-000000001',pg_temp.one(),pg_temp.pool());
select isnt(pg_temp.id('c2'),null,'Closed: one submission creates two requests');
select pg_temp.take('c1'); select pg_temp.take('c2');
select is(pg_temp.st(pg_temp.id('c1'))||'/'||pg_temp.st(pg_temp.id('c2')),'scheduled/scheduled','Closed: both providers are confirmed');
select is(pg_temp.mails(pg_temp.id('c1'),'provider_confirmed')+pg_temp.mails(pg_temp.id('c2'),'provider_confirmed'),2::bigint,
 'Closed: each service still queues its own provider-confirmed email, because no plan-ready email exists');

update private.money_feature_gates set enabled=true where name='plan_checkout';

-- 2. A single service is unchanged.
insert into fx values ('s', pg_temp.one_time(1, 'fp-single-000000001'));
select pg_temp.take('s');
select is(pg_temp.mails(pg_temp.id('s'),'provider_confirmed'),1::bigint,'Single service: its provider-confirmed email is still queued');

-- 3. A plan of two one-time services: no per-provider email, one plan-ready email.
select pg_temp.plan('p','fp-plan-00000000001',pg_temp.one(),pg_temp.pool());
select pg_temp.take('p1');
select is(pg_temp.st(pg_temp.id('p1')),'scheduled','Plan: the first provider is confirmed');
select is(pg_temp.mails(pg_temp.id('p1'),'provider_confirmed'),0::bigint,'Plan: the first confirmation queues no email');
select is((select count(*) from public.notifications where user_id=pg_temp.u(1) and related_request_id=pg_temp.id('p1') and title='Provider accepted your service'),1::bigint,
 'Plan: the in-app notice for that confirmation is still written');
select pg_temp.take('p2');
select is(pg_temp.mails(pg_temp.id('p2'),'provider_confirmed'),0::bigint,'Plan: the second confirmation queues no email');
select pg_temp.publish(pg_temp.id('p1'), 6000); select pg_temp.settle();
select pg_temp.publish(pg_temp.id('p2'), 8000); select pg_temp.settle();
select is((select count(*) from private.homeowner_email_notices n join public.service_request_submission_items i on i.submission_id=n.submission_id
   where n.kind='plan_ready' and i.service_request_id=pg_temp.id('p1')),1::bigint,'Plan: one plan-ready email is queued for the whole plan');
select is((select count(*) from private.homeowner_email_notices where request_id in (pg_temp.id('p1'),pg_temp.id('p2')) or submission_id in
   (select submission_id from public.service_request_submission_items where service_request_id=pg_temp.id('p1'))),1::bigint,
 'Plan: that is the only email the plan produced');
select is((select public.homeowner_email_claim(n.id)->>'claimed' from private.homeowner_email_notices n join public.service_request_submission_items i on i.submission_id=n.submission_id
   where n.kind='plan_ready' and i.service_request_id=pg_temp.id('p1')),'true','Plan: and it is claimed while the plan is payable');

-- 4. A recurring service is never part of plan checkout: a one-time and a weekly service each keep their email.
select pg_temp.plan('m','fp-mixed-0000000001',pg_temp.lawn('weekly','15950000-0000-4000-8000-000000000001',40),pg_temp.pool());
select isnt(pg_temp.id('m2'),null,'Mixed: one submission creates a weekly and a one-time request');
select pg_temp.take('m1'); select pg_temp.take('m2');
select is(pg_temp.mails(pg_temp.id('m1'),'provider_confirmed'),1::bigint,'Mixed: the weekly service queues its own email');
select is(pg_temp.mails(pg_temp.id('m2'),'provider_confirmed'),1::bigint,'Mixed: the lone one-time service queues its own email');

-- 5. The other service was cancelled first: what is left is a single service.
select pg_temp.plan('x','fp-cancel-000000001',pg_temp.one(),pg_temp.pool());
select pg_temp.cancel(pg_temp.id('x2'), 1);
select is(pg_temp.st(pg_temp.id('x2')),'cancelled','Cancelled partner: the homeowner cancels one of the two');
select pg_temp.take('x1');
select is(pg_temp.mails(pg_temp.id('x1'),'provider_confirmed'),1::bigint,'Cancelled partner: the remaining service queues its own email');

-- 6. A provider confirmed after the plan-ready notice was written is news the plan email did not carry.
-- Fixture: the notice row is written directly, standing in for a plan that became ready earlier.
select pg_temp.plan('l','fp-late-00000000001',pg_temp.one(),pg_temp.pool());
with n as (insert into public.notifications(user_id,type,severity,title,body,link,related_request_id)
  values (pg_temp.u(1),'job_status','info','Your plan is ready','Synthetic','/dashboard',pg_temp.id('l2')) returning id)
insert into private.plan_ready_notices(submission_id,customer_id,request_id,notification_id)
  select i.submission_id, pg_temp.u(1), pg_temp.id('l2'), n.id from n, public.service_request_submission_items i where i.service_request_id=pg_temp.id('l1');
select pg_temp.take('l1');
select is(pg_temp.mails(pg_temp.id('l1'),'provider_confirmed'),1::bigint,'After plan ready: a later confirmation queues its own email');

-- 7. Safety.
select is((select count(*) from private.homeowner_email_notices where user_id<>pg_temp.u(1)),0::bigint,'Every email is for the homeowner');
select is(has_function_privilege('authenticated','private.homeowner_email_queue_provider_confirmed()','execute'),false,'The queueing function is not callable by a signed-in user');
select is(has_function_privilege('service_role','private.homeowner_email_queue_provider_confirmed()','execute'),false,'Nor by the service role');

select * from finish();
rollback;
