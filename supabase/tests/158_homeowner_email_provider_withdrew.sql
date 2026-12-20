-- TRACE-188 / DEC-2026-097: the "your provider is no longer assigned" email (20261230001000),
-- queued by the real command record_job_operation as the signed-in provider, operator and
-- homeowner. Harness as SQL 109. Rolled back. Synthetic data only; addresses are example.invalid.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 homeowner, 3 provider P, 4 provider Q, 5-6 operators.
insert into auth.users(id,email,email_confirmed_at) select ('15800000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'withdrawal-'||n||'@example.invalid',now()
  from unnest(array[1,3,4,5,6]) n;
delete from public.user_roles where user_id in (select ('15800000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from unnest(array[3,4,5,6]) n);
insert into public.user_roles(user_id,role) values
 ('15800000-0000-4000-8000-000000000003','vendor'),('15800000-0000-4000-8000-000000000004','vendor'),
 ('15800000-0000-4000-8000-000000000005','admin'),('15800000-0000-4000-8000-000000000006','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('15800000-0000-4000-8000-000000000005','15800000-0000-4000-8000-000000000006','Synthetic'),
 ('15800000-0000-4000-8000-000000000006','15800000-0000-4000-8000-000000000005','Synthetic');
insert into public.service_categories(id,name) values ('synthetic-pw-cat','Synthetic withdrawal');
insert into public.services_catalog(id,name,category_id,one_time_price,weekly_price,monthly_price,default_frequency,available_frequencies,is_active,pricing_mode) values
 ('synthetic-pw-lawn','Synthetic withdrawal lawn','synthetic-pw-cat',60,40,120,'weekly','{one-time,weekly,monthly}',true,'fixed');
insert into public.coverage_areas(zip_code,city,is_active,has_waitlist) values ('00158','Synthetic',true,false);
insert into private.r0_lee_zips values ('00158');
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
  values ('15800000-0000-4000-8000-000000000001','00158','synthetic-pw-lawn','15800000-0000-4000-8000-000000000005');
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('15820000-0000-4000-8000-000000000001','15800000-0000-4000-8000-000000000003','Synthetic withdrawal provider P',true,true),
 ('15820000-0000-4000-8000-000000000002','15800000-0000-4000-8000-000000000004','Synthetic withdrawal provider Q',true,true);
insert into public.contractor_service_zips(contractor_id,zip_code) values
 ('15820000-0000-4000-8000-000000000001','00158'),('15820000-0000-4000-8000-000000000002','00158');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review) values
 ('15840000-0000-4000-8000-000000000001','15820000-0000-4000-8000-000000000001','synthetic-pw-lawn','Synthetic withdrawal lawn','fixed','weekly',true,false);
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('15850000-0000-4000-8000-000000000001','15840000-0000-4000-8000-000000000001','Weekly',40,'weekly',0,'[]'),
 ('15850000-0000-4000-8000-000000000002','15840000-0000-4000-8000-000000000001','One time',60,'one-time',1,'[]');

-- Harness (as SQL 109) ----------------------------------------------------------------------------
create temp table fx(key text primary key, id uuid);
grant select, insert on fx to authenticated;
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('15800000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select id from fx where key = k $$;
create function pg_temp.k(n integer) returns uuid language sql as $$ select ('15870000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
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
    'location',jsonb_build_object('address','1 Synthetic Way','city','Synthetic','state','FL','zip_code','00158'),
    'preferred_time','Synthetic window','selections',jsonb_build_array(p_selection)))) $$;
create function pg_temp.lawn(p_frequency text, p_tier uuid, p_total numeric) returns jsonb language sql as $$
  select jsonb_build_object('service_id','synthetic-pw-lawn','frequency',p_frequency,'package_id','15840000-0000-4000-8000-000000000001',
    'tier_id',p_tier,'preferred_contractor_id','15820000-0000-4000-8000-000000000001',
    'expected',jsonb_build_object('pricing_mode','fixed','total',p_total)) $$;
create function pg_temp.submit(p_user integer, p_key text, p_selection jsonb) returns uuid language sql as $$
  select (pg_temp.submit_raw(p_user, p_key, p_selection)#>>'{requests,0,request_id}')::uuid $$;
create function pg_temp.one_time(p_user integer, p_key text) returns uuid language sql as $$
  select pg_temp.submit(p_user, p_key, pg_temp.lawn('one-time','15850000-0000-4000-8000-000000000002',60)) $$;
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
    'tax_evidence','synthetic-tax-decision','reason','Synthetic withdrawal review','expires_at',now()+interval '2 days') $$;
-- Two-person commercial review: operator 6 approves, operator 5 publishes.
create function pg_temp.publish(request uuid, cents bigint) returns uuid language plpgsql as $$
declare terms jsonb:=pg_temp.terms(request, cents); prior text:=current_setting('request.jwt.claims',true);
begin
  perform set_config('request.jwt.claims','{"role":"authenticated","sub":"15800000-0000-4000-8000-000000000006"}',true);
  perform public.money_approve_review('15800000-0000-4000-8000-000000000005',
    jsonb_build_object('operation','snapshot','request',request,'terms',terms),'Independent journey review');
  perform set_config('request.jwt.claims',coalesce(prior,''),true);
  return public.money_publish_snapshot(request,terms,'15800000-0000-4000-8000-000000000005','15800000-0000-4000-8000-000000000006');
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
  perform pg_temp.event('evt_pw_cap_'||p_n,'capture',jsonb_build_object('attempt_id',attempt,'payment_id','pi_pw_'||p_n,'amount',p_cents,'currency','usd'));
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
  select pg_temp.call(p_user, format('select public.record_job_operation(%L,%L,%L,''Synthetic withdrawal operation'',null,false,%L)',
    p_job, pg_temp.k(p_key), p_kind, p_expected)) $$;
create function pg_temp.preview(p_user integer, p_job uuid, p_kind text) returns jsonb language sql as $$
  select pg_temp.call(p_user, format('select public.job_cancellation_preview(%L,%L,false)', p_job, p_kind)) $$;

create function pg_temp.mails(p_job uuid, k text) returns bigint language sql as $$
 select count(*) from private.homeowner_email_notices where request_id=p_job and kind=k $$;
create function pg_temp.mail_id(p_job uuid, k text) returns uuid language sql as $$
 select id from private.homeowner_email_notices where request_id=p_job and kind=k order by created_at desc, event_key desc limit 1 $$;
create function pg_temp.claim(p_job uuid, k text) returns jsonb language sql as $$ select public.homeowner_email_claim(pg_temp.mail_id(p_job,k)) $$;
create function pg_temp.why(p_job uuid, k text) returns text language sql as $$
 select last_error from private.homeowner_email_notices where id=pg_temp.mail_id(p_job,k) $$;
-- A request accepted by provider P.
create function pg_temp.accepted(p_key text) returns uuid language plpgsql as $$
declare job uuid := pg_temp.one_time(1, p_key);
begin
 perform pg_temp.offer(job);
 perform pg_temp.accept(3, job);
 return job;
end $$;
create function pg_temp.withdraw(p_user integer, p_job uuid, p_key integer, p_kind text default 'provider_cancel') returns text language sql as $$
 select pg_temp.err(p_user, format('select public.record_job_operation(%L,%L,%L,''Synthetic: truck broke down'',null,false)', p_job, pg_temp.k(p_key), p_kind)) $$;

-- Shape and privileges.
select ok(not has_function_privilege('service_role','private.homeowner_email_queue_provider_withdrew()','EXECUTE')
  and not has_function_privilege('authenticated','private.homeowner_email_queue_provider_withdrew()','EXECUTE'),'No API role can call the queueing function');
select ok(has_function_privilege('service_role','public.homeowner_email_claim(uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.homeowner_email_claim(uuid)','EXECUTE')
  and not has_function_privilege('anon','public.homeowner_email_claim(uuid)','EXECUTE'),'Only the service role claims, as before');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id) values('provider_withdrew','synthetic-158a','15800000-0000-4000-8000-000000000001')$$,
 '23514',null,'A provider-withdrew email must name its withdrawal');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id) values('reminder','synthetic-158b','15800000-0000-4000-8000-000000000001')$$,
 '23514',null,'An unknown kind is still refused');

-- Switched off (as shipped): the withdrawal is recorded and nothing is queued.
select is((select enabled from private.homeowner_email_settings),false,'Homeowner emails ship switched off');
insert into fx values ('off', pg_temp.accepted('pw-off-000000000001'));
select is(pg_temp.withdraw(3, pg_temp.id('off'), 1),'ok','Switched off: the provider withdraws through record_job_operation');
select is((select contractor_id from public.service_requests where id=pg_temp.id('off')),null,'Switched off: the provider is taken off the request');
select is((select count(*) from private.homeowner_email_notices),0::bigint,'Switched off: no email is queued');

update private.homeowner_email_settings set enabled=true;

-- A provider's own cancellation.
insert into fx values ('a', pg_temp.accepted('pw-a-0000000000001'));
select is(pg_temp.withdraw(4, pg_temp.id('a'), 10),'42501','Another provider cannot withdraw for the assigned one');
select is(pg_temp.mails(pg_temp.id('a'),'provider_withdrew'),0::bigint,'A refused withdrawal queues nothing');
select is(pg_temp.withdraw(3, pg_temp.id('a'), 11),'ok','The assigned provider withdraws');
select is(pg_temp.st(pg_temp.id('a')),'pending','The request is not cancelled: it goes back to finding a provider');
select is(pg_temp.mails(pg_temp.id('a'),'provider_withdrew'),1::bigint,'The withdrawal queues one email');
select is(pg_temp.mails(pg_temp.id('a'),'service_cancelled'),0::bigint,'and no cancellation email');
select results_eq($$select n.user_id, n.state, n.operation_id=(select id from public.job_operations where job_id=pg_temp.id('a') and kind='provider_cancel')
   from private.homeowner_email_notices n where n.request_id=pg_temp.id('a') and n.kind='provider_withdrew'$$,
 $$values (pg_temp.u(1),'pending'::text,true)$$,'It is pending, for the homeowner, tied to that withdrawal');
select is((select count(*) from public.notifications where user_id=pg_temp.u(1) and related_request_id=pg_temp.id('a') and title='Service update'),1::bigint,
 'The in-app notice is still written, once');
select is(pg_temp.withdraw(3, pg_temp.id('a'), 11),'42501','A retry by the provider, who is no longer assigned, is refused (existing behaviour)');
select is(pg_temp.mails(pg_temp.id('a'),'provider_withdrew'),1::bigint,'and queues nothing more');
create temp table mail_fixture(key text primary key, value jsonb);
insert into mail_fixture select 'a', pg_temp.claim(pg_temp.id('a'),'provider_withdrew');
select is((select value->>'claimed' from mail_fixture where key='a'),'true','The email is claimed while the withdrawal is open');
select is((select value->>'kind' from mail_fixture where key='a'),'provider_withdrew','as its kind');
select is((select value->>'recipient' from mail_fixture where key='a'),'withdrawal-1@example.invalid','to the homeowner''s confirmed address');
select is(pg_temp.claim(pg_temp.id('a'),'provider_confirmed')->>'state','skipped','The unsent provider-confirmed email for the provider who left is not sent');

-- The homeowner cancels after the withdrawal: the cancellation email speaks instead.
insert into fx values ('b', pg_temp.accepted('pw-b-0000000000001'));
select is(pg_temp.withdraw(3, pg_temp.id('b'), 20),'ok','Second request: the provider withdraws');
select isnt(pg_temp.op(1, pg_temp.id('b'), 21, 'customer_cancel', pg_temp.preview(1, pg_temp.id('b'), 'customer_cancel')->'expected')->>'operation_id',null,
 'Second request: the homeowner then cancels');
select is(pg_temp.st(pg_temp.id('b')),'cancelled','Second request: it is cancelled');
select is(pg_temp.claim(pg_temp.id('b'),'provider_withdrew')->>'state','skipped','The provider-withdrew email is not sent once the request is cancelled');
select is(pg_temp.why(pg_temp.id('b'),'provider_withdrew'),'Not sent: the provider change is already settled','and says why');
select is(pg_temp.claim(pg_temp.id('b'),'service_cancelled')->>'claimed','true','The cancellation email is sent instead');

-- A no-show: only one recorded by an operator is a withdrawal.
insert into fx values ('c', pg_temp.accepted('pw-c-0000000000001'));
create temp table homeowner_report as select pg_temp.withdraw(1, pg_temp.id('c'), 30, 'no_show') outcome;
select is(pg_temp.mails(pg_temp.id('c'),'provider_withdrew'),0::bigint,'A no-show the homeowner reports (outcome '||(select outcome from homeowner_report)||') queues nothing');
select is(pg_temp.withdraw(5, pg_temp.id('c'), 31, 'no_show'),'ok','An operator records the no-show');
select is((select contractor_id from public.service_requests where id=pg_temp.id('c')),null,'The provider is taken off the request');
select is(pg_temp.mails(pg_temp.id('c'),'provider_withdrew'),1::bigint,'The operator''s no-show queues one email');
select is(pg_temp.claim(pg_temp.id('c'),'provider_withdrew')->>'claimed','true','and it is claimed');

-- A later withdrawal replaces an earlier, unsent one.
insert into fx values ('d', pg_temp.accepted('pw-d-0000000000001'));
select is(pg_temp.withdraw(3, pg_temp.id('d'), 40),'ok','Fourth request: the provider withdraws');
create temp table first_mail as select pg_temp.mail_id(pg_temp.id('d'),'provider_withdrew') id;
insert into public.job_operations(job_id, operation_key, actor_id, kind, reason, before_value, policy_assessment)
 values (pg_temp.id('d'), pg_temp.k(41), pg_temp.u(5), 'no_show', 'Synthetic later withdrawal', '{}', '{}');
select is(pg_temp.mails(pg_temp.id('d'),'provider_withdrew'),2::bigint,'Fourth request: a later withdrawal queues its own email');
select is(public.homeowner_email_claim((select id from first_mail))->>'state','skipped','The email for the earlier withdrawal is not sent');
select is((select public.homeowner_email_claim(n.id)->>'claimed' from private.homeowner_email_notices n
  where n.request_id=pg_temp.id('d') and n.kind='provider_withdrew' and n.id<>(select id from first_mail)),'true','while the email for the latest one is');

-- Other operations queue nothing.
insert into public.job_operations(job_id, operation_key, actor_id, kind, reason, before_value, policy_assessment)
 values (pg_temp.id('a'), pg_temp.k(50), pg_temp.u(3), 'provider_cancel', 'Synthetic: before the homeowner accepted terms', '{"matching_status":"awaiting_terms"}', '{}');
select is(pg_temp.mails(pg_temp.id('a'),'provider_withdrew'),1::bigint,'A withdrawal before the homeowner accepted that provider''s terms queues nothing');

-- Earlier kinds and the safety properties.
insert into private.homeowner_email_notices(kind,event_key,user_id) values('plan_ready','synthetic-158p',pg_temp.u(1));
select is(public.homeowner_email_claim((select id from private.homeowner_email_notices where event_key='synthetic-158p'))->>'state','skipped','A plan-ready email with no ready plan is still skipped');
select ok((select prosrc ~ 'exception when others then\s*null;' from pg_proc where oid='private.homeowner_email_queue_provider_withdrew()'::regprocedure),
 'Queueing runs inside a block that swallows any failure');
select is((select count(*) from private.homeowner_email_notices where user_id<>pg_temp.u(1)),0::bigint,'No email is queued for a provider or an operator');
select ok((select bool_and(a.attname not in ('email','recipient','subject','body','address','service_type','contractor_id','amount','reason')) from pg_attribute a
 where a.attrelid='private.homeowner_email_notices'::regclass and a.attnum>0 and not a.attisdropped),'The outbox stores no address, subject, body, service, provider, amount or reason');

select * from finish();
rollback;
