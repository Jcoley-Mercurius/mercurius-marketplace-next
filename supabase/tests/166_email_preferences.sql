-- TRACE-196 / DEC-2026-105: each person's own email settings, migration 20270107001000. A person
-- reads and changes only their own; an optional email they turned off is refused at the claim; an
-- always-on email is not affected. Harness as SQL 164. Rolled back. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();


-- Users: 1 homeowner, 3 provider P, 4 provider Q, 5-6 operators.
insert into auth.users(id,email,email_confirmed_at) select ('16600000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'email-prefs-'||n||'@example.invalid',now()
  from unnest(array[1,3,4,5,6]) n;
delete from public.user_roles where user_id in (select ('16600000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from unnest(array[3,4,5,6]) n);
insert into public.user_roles(user_id,role) values
 ('16600000-0000-4000-8000-000000000003','vendor'),('16600000-0000-4000-8000-000000000004','vendor'),
 ('16600000-0000-4000-8000-000000000005','admin'),('16600000-0000-4000-8000-000000000006','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('16600000-0000-4000-8000-000000000005','16600000-0000-4000-8000-000000000006','Synthetic'),
 ('16600000-0000-4000-8000-000000000006','16600000-0000-4000-8000-000000000005','Synthetic');
insert into public.service_categories(id,name) values ('synthetic-pf-cat','Synthetic email-prefs');
insert into public.services_catalog(id,name,category_id,one_time_price,weekly_price,monthly_price,default_frequency,available_frequencies,is_active,pricing_mode) values
 ('synthetic-pf-lawn','Synthetic email-prefs lawn','synthetic-pf-cat',60,40,120,'weekly','{one-time,weekly,monthly}',true,'fixed');
insert into public.coverage_areas(zip_code,city,is_active,has_waitlist) values ('00166','Synthetic',true,false);
insert into private.r0_lee_zips values ('00166');
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
  values ('16600000-0000-4000-8000-000000000001','00166','synthetic-pf-lawn','16600000-0000-4000-8000-000000000005');
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('16620000-0000-4000-8000-000000000001','16600000-0000-4000-8000-000000000003','Synthetic email-prefs provider P',true,true),
 ('16620000-0000-4000-8000-000000000002','16600000-0000-4000-8000-000000000004','Synthetic email-prefs provider Q',true,true);
insert into public.contractor_service_zips(contractor_id,zip_code) values
 ('16620000-0000-4000-8000-000000000001','00166'),('16620000-0000-4000-8000-000000000002','00166');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review,included_scope) values
 ('16640000-0000-4000-8000-000000000001','16620000-0000-4000-8000-000000000001','synthetic-pf-lawn','Synthetic email-prefs lawn','fixed','weekly',true,false,'{Mowing}');
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('16650000-0000-4000-8000-000000000001','16640000-0000-4000-8000-000000000001','Weekly',40,'weekly',0,'[]'),
 ('16650000-0000-4000-8000-000000000002','16640000-0000-4000-8000-000000000001','One time',60,'one-time',1,'[]');

insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review,included_scope) values
 ('16640000-0000-4000-8000-000000000002','16620000-0000-4000-8000-000000000002','synthetic-pf-lawn','Synthetic email-prefs lawn Q','fixed','weekly',true,false,'{Mowing}');
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('16650000-0000-4000-8000-000000000003','16640000-0000-4000-8000-000000000002','Weekly',40,'weekly',0,'[]'),
 ('16650000-0000-4000-8000-000000000004','16640000-0000-4000-8000-000000000002','One time',60,'one-time',1,'[]');

-- Harness (as SQL 109) ----------------------------------------------------------------------------
create temp table fx(key text primary key, id uuid);
grant select, insert on fx to authenticated;
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('16600000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select id from fx where key = k $$;
create function pg_temp.k(n integer) returns uuid language sql as $$ select ('16670000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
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
    'location',jsonb_build_object('address','1 Synthetic Way','city','Synthetic','state','FL','zip_code','00166'),
    'preferred_time','Synthetic window','selections',jsonb_build_array(p_selection)))) $$;
create function pg_temp.lawn(p_frequency text, p_tier uuid, p_total numeric) returns jsonb language sql as $$
  select jsonb_build_object('service_id','synthetic-pf-lawn','frequency',p_frequency,'package_id','16640000-0000-4000-8000-000000000001',
    'tier_id',p_tier,'preferred_contractor_id','16620000-0000-4000-8000-000000000001',
    'expected',jsonb_build_object('pricing_mode','fixed','total',p_total)) $$;
create function pg_temp.submit(p_user integer, p_key text, p_selection jsonb) returns uuid language sql as $$
  select (pg_temp.submit_raw(p_user, p_key, p_selection)#>>'{requests,0,request_id}')::uuid $$;
create function pg_temp.one_time(p_user integer, p_key text) returns uuid language sql as $$
  select pg_temp.submit(p_user, p_key, pg_temp.lawn('one-time','16650000-0000-4000-8000-000000000002',60)) $$;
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
    'tax_evidence','synthetic-tax-decision','reason','Synthetic email-prefs review','expires_at',now()+interval '2 days') $$;
-- Two-person commercial review: operator 6 approves, operator 5 publishes.
create function pg_temp.publish(request uuid, cents bigint) returns uuid language plpgsql as $$
declare terms jsonb:=pg_temp.terms(request, cents); prior text:=current_setting('request.jwt.claims',true);
begin
  perform set_config('request.jwt.claims','{"role":"authenticated","sub":"16600000-0000-4000-8000-000000000006"}',true);
  perform public.money_approve_review('16600000-0000-4000-8000-000000000005',
    jsonb_build_object('operation','snapshot','request',request,'terms',terms),'Independent journey review');
  perform set_config('request.jwt.claims',coalesce(prior,''),true);
  return public.money_publish_snapshot(request,terms,'16600000-0000-4000-8000-000000000005','16600000-0000-4000-8000-000000000006');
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
  perform pg_temp.event('evt_ee_cap_'||p_n,'capture',jsonb_build_object('attempt_id',attempt,'payment_id','pi_ee_'||p_n,'amount',p_cents,'currency','usd'));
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
  select pg_temp.call(p_user, format('select public.record_job_operation(%L,%L,%L,''Synthetic email-prefs operation'',null,false,%L)',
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
create function pg_temp.offers(p_job uuid) returns bigint language sql as $$ select count(*) from public.job_match_attempts where service_request_id=p_job $$;
create function pg_temp.notes(p_job uuid, p_user integer) returns bigint language sql as $$
 select count(*) from public.notifications where user_id=pg_temp.u(p_user) and related_request_id=p_job and type='job_offer' $$;
-- The offer email for a request, for one provider.
create function pg_temp.offer_mail(p_job uuid, p_user integer) returns uuid language sql as $$
 select id from private.homeowner_email_notices where request_id=p_job and kind='provider_offer' and user_id=pg_temp.u(p_user) $$;
create function pg_temp.offer_why(p_job uuid, p_user integer) returns text language sql as $$
 select last_error from private.homeowner_email_notices where id=pg_temp.offer_mail(p_job,p_user) $$;

create function pg_temp.cancel(p_job uuid, p_key integer) returns jsonb language sql as $$
 select pg_temp.op(1, p_job, p_key, 'customer_cancel', pg_temp.preview(1, p_job, 'customer_cancel')->'expected') $$;
create function pg_temp.photos(p_job uuid) returns text[] language sql as $$
 select array[pg_temp.photo(3, p_job, 'a.jpg'), pg_temp.photo(3, p_job, 'b.jpg')] $$;
create function pg_temp.notes_titled(p_job uuid, p_user integer, p_title text) returns bigint language sql as $$
 select count(*) from public.notifications where user_id=pg_temp.u(p_user) and related_request_id=p_job and title=p_title $$;
create function pg_temp.new_kinds() returns bigint language sql as $$
 select count(*) from private.homeowner_email_notices where kind in ('appointment_set','provider_work_confirmed','provider_job_cancelled') $$;
-- A job taken to the provider marking it complete.
create function pg_temp.completed(p_key text, p_n text, p_k integer) returns uuid language plpgsql as $$
declare job uuid := pg_temp.accepted(p_key);
begin
 perform pg_temp.pay(job, 6000, p_n);
 perform pg_temp.start(3, job, p_k);
 if pg_temp.complete(3, job, pg_temp.photos(job)) <> 'ok' then raise exception 'completion failed'; end if;
 return job;
end $$;

create function pg_temp.prefs(p_user integer) returns jsonb language sql as $$ select pg_temp.call(p_user, 'select public.my_email_preferences()') $$;
create function pg_temp.set_prefs(p_user integer, p_args text) returns jsonb language sql as $$
 select pg_temp.call(p_user, 'select public.set_my_email_preferences('||p_args||')') $$;
create temp table mail_fixture(key text primary key, value jsonb);

-- Shape and privileges.
select ok(has_function_privilege('authenticated','public.my_email_preferences()','EXECUTE')
  and has_function_privilege('authenticated','public.set_my_email_preferences(boolean,boolean)','EXECUTE'),'A signed-in person can read and change their settings');
select ok(not has_function_privilege('anon','public.my_email_preferences()','EXECUTE')
  and not has_function_privilege('anon','public.set_my_email_preferences(boolean,boolean)','EXECUTE'),'A visitor cannot');
select ok(not has_function_privilege('authenticated','private.email_preference_allows(uuid,text)','EXECUTE')
  and not has_function_privilege('service_role','private.email_preference_allows(uuid,text)','EXECUTE'),'No API role can call the grouping function');
select ok(not has_table_privilege('authenticated','private.email_preferences','SELECT')
  and not has_table_privilege('service_role','private.email_preferences','SELECT')
  and not has_table_privilege('authenticated','private.email_preferences','UPDATE'),'No API role can read or write the stored settings directly');
select throws_ok($$select public.my_email_preferences()$$,'42501','Sign in required','Reading without a signed-in person is refused');
select throws_ok($$select public.set_my_email_preferences(false, false)$$,'42501','Sign in required','Changing without a signed-in person is refused');

-- The grouping (DEC-2026-105). Only the two optional groups follow a setting.
insert into private.email_preferences(user_id, booking_updates, job_updates) values (pg_temp.u(6), false, false);
select results_eq($$select k from unnest(array['plan_ready','completion_confirm','provider_confirmed','quote_ready','service_cancelled','provider_withdrew',
   'no_provider','provider_choice','provider_offer','appointment_set','provider_work_confirmed','provider_job_cancelled','replacement_proposed',
   'support_reply','provider_support_reply','dispute_update']) k where not private.email_preference_allows(pg_temp.u(6), k) order by 1$$,
 $$values ('appointment_set'),('no_provider'),('provider_confirmed'),('provider_job_cancelled'),('provider_withdrew'),('provider_work_confirmed'),('service_cancelled')$$,
 'With both groups off, exactly the five booking updates and the two job updates are refused; the nine others are always on');
select ok(private.email_preference_allows(pg_temp.u(6), 'a_kind_added_later'),'A kind in no group is always on');
delete from private.email_preferences where user_id=pg_temp.u(6);

-- Defaults, and a person's own row only.
select is(pg_temp.prefs(1),'{"booking_updates":true,"job_updates":true}'::jsonb,'Nothing stored: both groups are on');
select is((select count(*) from private.email_preferences),0::bigint,'Reading stores nothing');
select is(pg_temp.set_prefs(1,'p_booking_updates => false'),'{"booking_updates":false,"job_updates":true}'::jsonb,'The homeowner turns booking updates off; job updates are untouched');
select is(pg_temp.prefs(1),'{"booking_updates":false,"job_updates":true}'::jsonb,'and reads it back');
select is(pg_temp.prefs(3),'{"booking_updates":true,"job_updates":true}'::jsonb,'Another person''s settings are unchanged');
select is(pg_temp.set_prefs(1,'p_job_updates => false'),'{"booking_updates":false,"job_updates":false}'::jsonb,'A null argument leaves the other group as it is');
select is(pg_temp.set_prefs(1,'true, true'),'{"booking_updates":true,"job_updates":true}'::jsonb,'Both can be turned back on');
select is((select count(*) from private.email_preferences where user_id=pg_temp.u(1)),1::bigint,'One row per person');

update private.homeowner_email_settings set enabled=true, provider_enabled=true;

-- 1. Homeowner booking updates off -------------------------------------------------------------
select pg_temp.set_prefs(1,'p_booking_updates => false');
insert into fx values ('a', pg_temp.accepted('pf-a-0000000000001'));
select is(pg_temp.mails(pg_temp.id('a'),'provider_confirmed'),1::bigint,'Booking updates off: the provider-confirmed email is still queued (the choice is checked at send time)');
select cmp_ok((select count(*) from public.notifications where user_id=pg_temp.u(1) and related_request_id=pg_temp.id('a')),'>',0::bigint,'Booking updates off: the homeowner''s in-app notice is still written');
select is(pg_temp.claim(pg_temp.id('a'),'provider_confirmed')->>'state','skipped','Booking updates off: the provider-confirmed email is not sent');
select is(pg_temp.why(pg_temp.id('a'),'provider_confirmed'),'Not sent: the recipient turned these emails off','and says why');
select is(pg_temp.appointment(pg_temp.id('a'), 10, 5)->>'outcome','recorded','An appointment is recorded');
select is(pg_temp.claim(pg_temp.id('a'),'appointment_set')->>'state','skipped','Booking updates off: the appointment email is not sent');
select is(pg_temp.why(pg_temp.id('a'),'appointment_set'),'Not sent: the recipient turned these emails off','and says why');
-- The provider's emails on the same job do not follow the homeowner's setting.
insert into mail_fixture select 'ao', pg_temp.claim(pg_temp.id('a'),'provider_offer');
select isnt(pg_temp.why(pg_temp.id('a'),'provider_offer'),'Not sent: the recipient turned these emails off','The provider''s offer email is not refused by the homeowner''s setting');
select isnt(pg_temp.cancel(pg_temp.id('a'), 11),null,'The homeowner cancels');
select is(pg_temp.claim(pg_temp.id('a'),'service_cancelled')->>'state','skipped','Booking updates off: the cancellation email is not sent');
insert into mail_fixture select 'aj', pg_temp.claim(pg_temp.id('a'),'provider_job_cancelled');
select is((select value->>'claimed' from mail_fixture where key='aj'),'true','but the provider''s job-cancelled email is sent: their own setting is on');

-- Always-on: an email that needs the homeowner's answer ignores the setting.
insert into fx values ('c', pg_temp.completed('pf-c-0000000000001','c',20));
select is(pg_temp.mails(pg_temp.id('c'),'completion_confirm'),1::bigint,'Booking updates off: the confirm-completion email is queued');
insert into mail_fixture select 'c', pg_temp.claim(pg_temp.id('c'),'completion_confirm');
select is((select value->>'claimed' from mail_fixture where key='c'),'true','and sent: emails that need an answer stay on');

-- Turned back on before the email goes out: it is sent.
insert into fx values ('b', pg_temp.accepted('pf-b-0000000000001'));
select pg_temp.appointment(pg_temp.id('b'), 30, 5);
select pg_temp.set_prefs(1,'p_booking_updates => true');
insert into mail_fixture select 'b', pg_temp.claim(pg_temp.id('b'),'appointment_set');
select is((select value->>'claimed' from mail_fixture where key='b'),'true','Turned back on before sending: the appointment email is sent');
select is((select value->>'recipient' from mail_fixture where key='b'),'email-prefs-1@example.invalid','to the homeowner');

-- 2. Provider job updates off ------------------------------------------------------------------
select pg_temp.set_prefs(3,'p_job_updates => false');
insert into fx values ('w', pg_temp.completed('pf-w-0000000000001','w',40));
select is(pg_temp.confirm(1, pg_temp.id('w'))->>'outcome','confirmed','The homeowner confirms a completed job');
select is(pg_temp.mails(pg_temp.id('w'),'provider_work_confirmed'),1::bigint,'Job updates off: the work-confirmed email is still queued');
select is(pg_temp.claim(pg_temp.id('w'),'provider_work_confirmed')->>'state','skipped','Job updates off: it is not sent');
select is(pg_temp.why(pg_temp.id('w'),'provider_work_confirmed'),'Not sent: the recipient turned these emails off','and says why');
insert into fx values ('j', pg_temp.accepted('pf-j-0000000000001'));
select isnt(pg_temp.cancel(pg_temp.id('j'), 50),null,'The homeowner cancels an accepted job');
select is(pg_temp.claim(pg_temp.id('j'),'provider_job_cancelled')->>'state','skipped','Job updates off: the job-cancelled email is not sent');
select is(pg_temp.notes_titled(pg_temp.id('j'),3,'Job cancelled'),1::bigint,'Job updates off: the provider''s in-app notice is still written');
insert into mail_fixture select 'jh', pg_temp.claim(pg_temp.id('j'),'service_cancelled');
select is((select value->>'claimed' from mail_fixture where key='jh'),'true','and the homeowner''s cancellation email is sent: their own setting is on again');
-- Always-on: a new job offer ignores the provider's setting.
insert into mail_fixture select 'jo', pg_temp.claim(pg_temp.id('j'),'provider_offer');
select isnt(pg_temp.why(pg_temp.id('j'),'provider_offer'),'Not sent: the recipient turned these emails off','Job updates off: a job offer email is not refused by the setting');

-- 3. The operator switches stay above a personal setting ------------------------------------------
select pg_temp.set_prefs(3,'p_job_updates => true');
insert into fx values ('s', pg_temp.completed('pf-s-0000000000001','s',60));
select pg_temp.confirm(1, pg_temp.id('s'));
update private.homeowner_email_settings set provider_enabled=false;
select is(pg_temp.claim(pg_temp.id('s'),'provider_work_confirmed')->>'state','skipped','Setting on, provider switch off: the email is not sent');
select is(pg_temp.why(pg_temp.id('s'),'provider_work_confirmed'),'Not sent: provider emails are switched off','because of the switch');
update private.homeowner_email_settings set enabled=false;
select is(public.homeowner_email_claim((select id from private.homeowner_email_notices where state='pending' limit 1))->>'state','disabled','Master switch off: nothing is claimed, whatever a person chose');

select is((select count(*) from private.homeowner_email_notices where state='skipped' and last_error not like 'Not sent: %'),0::bigint,'Every email not sent says why');

select * from finish();
rollback;
