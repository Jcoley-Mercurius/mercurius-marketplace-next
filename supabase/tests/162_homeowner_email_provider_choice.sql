-- TRACE-192 / DEC-2026-101: the "your choice is needed" email (20270103001000), queued when the
-- real matcher records that the homeowner's preferred provider can't take the request and another
-- eligible provider needs their consent (vendor_decline_job as the signed-in preferred provider).
-- Harness as SQL 109 and 161. Rolled back. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 homeowner, 3 provider P, 4 provider Q, 5-6 operators.
insert into auth.users(id,email,email_confirmed_at) select ('16200000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'provider-choice-'||n||'@example.invalid',now()
  from unnest(array[1,3,4,5,6]) n;
delete from public.user_roles where user_id in (select ('16200000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from unnest(array[3,4,5,6]) n);
insert into public.user_roles(user_id,role) values
 ('16200000-0000-4000-8000-000000000003','vendor'),('16200000-0000-4000-8000-000000000004','vendor'),
 ('16200000-0000-4000-8000-000000000005','admin'),('16200000-0000-4000-8000-000000000006','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('16200000-0000-4000-8000-000000000005','16200000-0000-4000-8000-000000000006','Synthetic'),
 ('16200000-0000-4000-8000-000000000006','16200000-0000-4000-8000-000000000005','Synthetic');
insert into public.service_categories(id,name) values ('synthetic-pc-cat','Synthetic provider-choice');
insert into public.services_catalog(id,name,category_id,one_time_price,weekly_price,monthly_price,default_frequency,available_frequencies,is_active,pricing_mode) values
 ('synthetic-pc-lawn','Synthetic provider-choice lawn','synthetic-pc-cat',60,40,120,'weekly','{one-time,weekly,monthly}',true,'fixed');
insert into public.coverage_areas(zip_code,city,is_active,has_waitlist) values ('00162','Synthetic',true,false);
insert into private.r0_lee_zips values ('00162');
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
  values ('16200000-0000-4000-8000-000000000001','00162','synthetic-pc-lawn','16200000-0000-4000-8000-000000000005');
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('16220000-0000-4000-8000-000000000001','16200000-0000-4000-8000-000000000003','Synthetic provider-choice provider P',true,true),
 ('16220000-0000-4000-8000-000000000002','16200000-0000-4000-8000-000000000004','Synthetic provider-choice provider Q',true,true);
insert into public.contractor_service_zips(contractor_id,zip_code) values
 ('16220000-0000-4000-8000-000000000001','00162'),('16220000-0000-4000-8000-000000000002','00162');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review,included_scope) values
 ('16240000-0000-4000-8000-000000000001','16220000-0000-4000-8000-000000000001','synthetic-pc-lawn','Synthetic provider-choice lawn','fixed','weekly',true,false,'{Mowing}');
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('16250000-0000-4000-8000-000000000001','16240000-0000-4000-8000-000000000001','Weekly',40,'weekly',0,'[]'),
 ('16250000-0000-4000-8000-000000000002','16240000-0000-4000-8000-000000000001','One time',60,'one-time',1,'[]');

insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review,included_scope) values
 ('16240000-0000-4000-8000-000000000002','16220000-0000-4000-8000-000000000002','synthetic-pc-lawn','Synthetic provider-choice lawn Q','fixed','weekly',true,false,'{Mowing}');
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('16250000-0000-4000-8000-000000000003','16240000-0000-4000-8000-000000000002','Weekly',40,'weekly',0,'[]'),
 ('16250000-0000-4000-8000-000000000004','16240000-0000-4000-8000-000000000002','One time',60,'one-time',1,'[]');

-- Harness (as SQL 109) ----------------------------------------------------------------------------
create temp table fx(key text primary key, id uuid);
grant select, insert on fx to authenticated;
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('16200000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select id from fx where key = k $$;
create function pg_temp.k(n integer) returns uuid language sql as $$ select ('16270000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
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
    'location',jsonb_build_object('address','1 Synthetic Way','city','Synthetic','state','FL','zip_code','00162'),
    'preferred_time','Synthetic window','selections',jsonb_build_array(p_selection)))) $$;
create function pg_temp.lawn(p_frequency text, p_tier uuid, p_total numeric) returns jsonb language sql as $$
  select jsonb_build_object('service_id','synthetic-pc-lawn','frequency',p_frequency,'package_id','16240000-0000-4000-8000-000000000001',
    'tier_id',p_tier,'preferred_contractor_id','16220000-0000-4000-8000-000000000001',
    'expected',jsonb_build_object('pricing_mode','fixed','total',p_total)) $$;
create function pg_temp.submit(p_user integer, p_key text, p_selection jsonb) returns uuid language sql as $$
  select (pg_temp.submit_raw(p_user, p_key, p_selection)#>>'{requests,0,request_id}')::uuid $$;
create function pg_temp.one_time(p_user integer, p_key text) returns uuid language sql as $$
  select pg_temp.submit(p_user, p_key, pg_temp.lawn('one-time','16250000-0000-4000-8000-000000000002',60)) $$;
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
    'tax_evidence','synthetic-tax-decision','reason','Synthetic provider-choice review','expires_at',now()+interval '2 days') $$;
-- Two-person commercial review: operator 6 approves, operator 5 publishes.
create function pg_temp.publish(request uuid, cents bigint) returns uuid language plpgsql as $$
declare terms jsonb:=pg_temp.terms(request, cents); prior text:=current_setting('request.jwt.claims',true);
begin
  perform set_config('request.jwt.claims','{"role":"authenticated","sub":"16200000-0000-4000-8000-000000000006"}',true);
  perform public.money_approve_review('16200000-0000-4000-8000-000000000005',
    jsonb_build_object('operation','snapshot','request',request,'terms',terms),'Independent journey review');
  perform set_config('request.jwt.claims',coalesce(prior,''),true);
  return public.money_publish_snapshot(request,terms,'16200000-0000-4000-8000-000000000005','16200000-0000-4000-8000-000000000006');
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
  select pg_temp.call(p_user, format('select public.record_job_operation(%L,%L,%L,''Synthetic provider-choice operation'',null,false,%L)',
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

create function pg_temp.decline(p_user integer, p_job uuid) returns text language sql as $$
 select pg_temp.err(p_user, format('select public.vendor_decline_job(%L,%L)', p_job, 'Synthetic decline')) $$;
create function pg_temp.consent(p_job uuid) returns text language sql as $$
 select pg_temp.err(1, format('select public.consent_to_provider_fallback(%L)', p_job)) $$;
create function pg_temp.ms(p_job uuid) returns text language sql as $$ select matching_status::text from public.service_requests where id=p_job $$;
create function pg_temp.notes(p_job uuid) returns bigint language sql as $$
 select count(*) from public.notifications where user_id=pg_temp.u(1) and related_request_id=p_job and title='Provider choice needed' $$;
-- A request whose preferred provider P was offered it and declined, with provider Q eligible.
create function pg_temp.declined(p_key text) returns uuid language plpgsql as $$
declare job uuid := pg_temp.one_time(1, p_key);
begin
 perform pg_temp.offer(job);
 if pg_temp.decline(3, job) <> 'ok' then raise exception 'Synthetic decline failed'; end if;
 return job;
end $$;

-- A fixed-price one-time request can be offered to a provider other than the one whose offering
-- it was priced on only while offers at other terms are active (O-10, DEC-2026-063); otherwise
-- that provider is not offerable and the request runs out instead of asking for a choice. Both
-- offerings include the same work, so the other provider's offering covers what was requested.
update private.money_feature_gates set enabled=true where name='offer_terms';

-- Shape and privileges.
select ok(not has_function_privilege('service_role','private.homeowner_email_queue_provider_choice()','EXECUTE')
  and not has_function_privilege('authenticated','private.homeowner_email_queue_provider_choice()','EXECUTE'),'No API role can call the queueing function');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id) values('provider_choice','synthetic-162a','16200000-0000-4000-8000-000000000001')$$,
 '23514',null,'A provider-choice email must name its request');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id) values('reminder','synthetic-162b','16200000-0000-4000-8000-000000000001')$$,
 '23514',null,'An unknown kind is still refused');

-- Switched off (as shipped): the matcher works and nothing is queued.
select is((select enabled from private.homeowner_email_settings),false,'Homeowner emails ship switched off');
insert into fx values ('off', pg_temp.declined('pc-off-000000000001'));
select is(pg_temp.st(pg_temp.id('off'))||'/'||pg_temp.ms(pg_temp.id('off')),'pending/awaiting_consent','Switched off: the request waits for the homeowner''s choice');
select is(pg_temp.notes(pg_temp.id('off')),1::bigint,'Switched off: the in-app notice is still written');
select is((select count(*) from private.homeowner_email_notices),0::bigint,'Switched off: no email is queued');

update private.homeowner_email_settings set enabled=true;

-- The preferred provider declines and another provider is eligible.
insert into fx values ('a', pg_temp.one_time(1, 'pc-a-0000000000001'));
select pg_temp.offer(pg_temp.id('a'));
select is(pg_temp.mails(pg_temp.id('a'),'provider_choice'),0::bigint,'An offer queues nothing');
select is(pg_temp.decline(3, pg_temp.id('a')),'ok','The preferred provider declines');
select is(pg_temp.st(pg_temp.id('a'))||'/'||pg_temp.ms(pg_temp.id('a')),'pending/awaiting_consent','The request waits for the homeowner''s choice');
select is(pg_temp.mails(pg_temp.id('a'),'provider_choice'),1::bigint,'One provider-choice email is queued');
select is(pg_temp.mails(pg_temp.id('a'),'no_provider'),0::bigint,'and no not-available email');
select is(pg_temp.notes(pg_temp.id('a')),1::bigint,'and the in-app notice is written once, as before');
select results_eq($$select user_id, state from private.homeowner_email_notices where request_id=pg_temp.id('a') and kind='provider_choice'$$,
 $$values (pg_temp.u(1),'pending'::text)$$,'It is pending, for the homeowner');
select pg_temp.offer(pg_temp.id('a'));
select is(pg_temp.mails(pg_temp.id('a'),'provider_choice'),1::bigint,'Running the matcher again while the choice is open queues nothing more');
create temp table mail_fixture(key text primary key, value jsonb);
insert into mail_fixture select 'a', pg_temp.claim(pg_temp.id('a'),'provider_choice');
select is((select value->>'claimed' from mail_fixture where key='a'),'true','It is claimed while the choice is still needed');
select is((select value->>'kind' from mail_fixture where key='a'),'provider_choice','as its kind');
select is((select value->>'recipient' from mail_fixture where key='a'),'provider-choice-1@example.invalid','to the homeowner''s confirmed address');

-- The homeowner allows other providers before it goes out: nothing is left to ask.
insert into fx values ('b', pg_temp.declined('pc-b-0000000000001'));
select is(pg_temp.consent(pg_temp.id('b')),'ok','Second request: the homeowner allows other providers');
select is(pg_temp.ms(pg_temp.id('b')),'offered','Second request: it is offered to the other provider');
select is(pg_temp.claim(pg_temp.id('b'),'provider_choice')->>'state','skipped','Second request: the provider-choice email is not sent');
select is(pg_temp.why(pg_temp.id('b'),'provider_choice'),'Not sent: the provider choice is no longer needed','and says why');
-- The other provider then declines too: the not-available email speaks, and no second choice email.
select is(pg_temp.decline(4, pg_temp.id('b')),'ok','Second request: the other provider declines too');
select is(pg_temp.ms(pg_temp.id('b')),'exhausted','Second request: it runs out of providers');
select is(pg_temp.mails(pg_temp.id('b'),'provider_choice')||'/'||pg_temp.mails(pg_temp.id('b'),'no_provider'),'1/1','Second request: one not-available email, still one provider-choice email');
select is(pg_temp.claim(pg_temp.id('b'),'no_provider')->>'claimed','true','Second request: the not-available email is sent');

-- The homeowner cancels before it goes out: the cancellation email speaks instead.
insert into fx values ('c', pg_temp.declined('pc-c-0000000000001'));
select isnt(pg_temp.op(1, pg_temp.id('c'), 21, 'customer_cancel', pg_temp.preview(1, pg_temp.id('c'), 'customer_cancel')->'expected')->>'operation_id',null,
 'Third request: the homeowner cancels');
select is(pg_temp.claim(pg_temp.id('c'),'provider_choice')->>'state','skipped','Third request: the provider-choice email is not sent');
select is(pg_temp.why(pg_temp.id('c'),'provider_choice'),'Not sent: the provider choice is no longer needed','and says why');
select is(pg_temp.claim(pg_temp.id('c'),'service_cancelled')->>'claimed','true','Third request: the cancellation email is sent');

-- The confirmed preferred provider withdraws and another provider is eligible: the withdrawal email
-- says the provider is gone, and the provider-choice email asks for the decision only the
-- homeowner can make. Both are sent.
insert into fx values ('w', pg_temp.accepted('pc-w-0000000000001'));
select is(pg_temp.withdraw(3, pg_temp.id('w'), 31),'ok','Withdrawal: the confirmed preferred provider withdraws');
select is(pg_temp.ms(pg_temp.id('w')),'awaiting_consent','Withdrawal: the request waits for the homeowner''s choice');
select is(pg_temp.mails(pg_temp.id('w'),'provider_withdrew')||'/'||pg_temp.mails(pg_temp.id('w'),'provider_choice')||'/'||pg_temp.mails(pg_temp.id('w'),'no_provider'),'1/1/0','Withdrawal: the two emails are queued, and no not-available email');
select is(pg_temp.claim(pg_temp.id('w'),'provider_withdrew')->>'claimed','true','Withdrawal: the provider-withdrew email is sent');
select is(pg_temp.claim(pg_temp.id('w'),'provider_choice')->>'claimed','true','Withdrawal: the provider-choice email is sent');

-- Safety.
select is((select count(*) from private.matching_runs where outcome='consent_needed' and plan_visit),0::bigint,'No plan visit asked for a choice in this journey');
select is((select count(*) from private.homeowner_email_notices where kind='provider_choice'),
 (select count(*) from private.matching_runs where outcome='consent_needed' and not plan_visit)-1,'One email per recorded choice request once switched on');
select is((select count(*) from private.homeowner_email_notices where user_id<>pg_temp.u(1)),0::bigint,'Every email is for the homeowner');
select is((select count(*) from private.homeowner_email_notices where state='skipped' and last_error not like 'Not sent: %'),0::bigint,'Every email not sent says why');

select * from finish();
rollback;
