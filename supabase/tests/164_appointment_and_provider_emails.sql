-- TRACE-194 / DEC-2026-103: the appointment email to the homeowner and the two provider emails
-- (work confirmed, job cancelled), migration 20270105001000. Each is queued by the real command
-- for its event and refused at the claim when it is no longer true. Harness as SQL 109 and 163.
-- Rolled back. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 homeowner, 3 provider P, 4 provider Q, 5-6 operators.
insert into auth.users(id,email,email_confirmed_at) select ('16400000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'event-emails-'||n||'@example.invalid',now()
  from unnest(array[1,3,4,5,6]) n;
delete from public.user_roles where user_id in (select ('16400000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from unnest(array[3,4,5,6]) n);
insert into public.user_roles(user_id,role) values
 ('16400000-0000-4000-8000-000000000003','vendor'),('16400000-0000-4000-8000-000000000004','vendor'),
 ('16400000-0000-4000-8000-000000000005','admin'),('16400000-0000-4000-8000-000000000006','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('16400000-0000-4000-8000-000000000005','16400000-0000-4000-8000-000000000006','Synthetic'),
 ('16400000-0000-4000-8000-000000000006','16400000-0000-4000-8000-000000000005','Synthetic');
insert into public.service_categories(id,name) values ('synthetic-ee-cat','Synthetic event-emails');
insert into public.services_catalog(id,name,category_id,one_time_price,weekly_price,monthly_price,default_frequency,available_frequencies,is_active,pricing_mode) values
 ('synthetic-ee-lawn','Synthetic event-emails lawn','synthetic-ee-cat',60,40,120,'weekly','{one-time,weekly,monthly}',true,'fixed');
insert into public.coverage_areas(zip_code,city,is_active,has_waitlist) values ('00164','Synthetic',true,false);
insert into private.r0_lee_zips values ('00164');
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
  values ('16400000-0000-4000-8000-000000000001','00164','synthetic-ee-lawn','16400000-0000-4000-8000-000000000005');
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('16420000-0000-4000-8000-000000000001','16400000-0000-4000-8000-000000000003','Synthetic event-emails provider P',true,true),
 ('16420000-0000-4000-8000-000000000002','16400000-0000-4000-8000-000000000004','Synthetic event-emails provider Q',true,true);
insert into public.contractor_service_zips(contractor_id,zip_code) values
 ('16420000-0000-4000-8000-000000000001','00164'),('16420000-0000-4000-8000-000000000002','00164');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review,included_scope) values
 ('16440000-0000-4000-8000-000000000001','16420000-0000-4000-8000-000000000001','synthetic-ee-lawn','Synthetic event-emails lawn','fixed','weekly',true,false,'{Mowing}');
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('16450000-0000-4000-8000-000000000001','16440000-0000-4000-8000-000000000001','Weekly',40,'weekly',0,'[]'),
 ('16450000-0000-4000-8000-000000000002','16440000-0000-4000-8000-000000000001','One time',60,'one-time',1,'[]');

insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review,included_scope) values
 ('16440000-0000-4000-8000-000000000002','16420000-0000-4000-8000-000000000002','synthetic-ee-lawn','Synthetic event-emails lawn Q','fixed','weekly',true,false,'{Mowing}');
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('16450000-0000-4000-8000-000000000003','16440000-0000-4000-8000-000000000002','Weekly',40,'weekly',0,'[]'),
 ('16450000-0000-4000-8000-000000000004','16440000-0000-4000-8000-000000000002','One time',60,'one-time',1,'[]');

-- Harness (as SQL 109) ----------------------------------------------------------------------------
create temp table fx(key text primary key, id uuid);
grant select, insert on fx to authenticated;
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('16400000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select id from fx where key = k $$;
create function pg_temp.k(n integer) returns uuid language sql as $$ select ('16470000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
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
    'location',jsonb_build_object('address','1 Synthetic Way','city','Synthetic','state','FL','zip_code','00164'),
    'preferred_time','Synthetic window','selections',jsonb_build_array(p_selection)))) $$;
create function pg_temp.lawn(p_frequency text, p_tier uuid, p_total numeric) returns jsonb language sql as $$
  select jsonb_build_object('service_id','synthetic-ee-lawn','frequency',p_frequency,'package_id','16440000-0000-4000-8000-000000000001',
    'tier_id',p_tier,'preferred_contractor_id','16420000-0000-4000-8000-000000000001',
    'expected',jsonb_build_object('pricing_mode','fixed','total',p_total)) $$;
create function pg_temp.submit(p_user integer, p_key text, p_selection jsonb) returns uuid language sql as $$
  select (pg_temp.submit_raw(p_user, p_key, p_selection)#>>'{requests,0,request_id}')::uuid $$;
create function pg_temp.one_time(p_user integer, p_key text) returns uuid language sql as $$
  select pg_temp.submit(p_user, p_key, pg_temp.lawn('one-time','16450000-0000-4000-8000-000000000002',60)) $$;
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
    'tax_evidence','synthetic-tax-decision','reason','Synthetic event-emails review','expires_at',now()+interval '2 days') $$;
-- Two-person commercial review: operator 6 approves, operator 5 publishes.
create function pg_temp.publish(request uuid, cents bigint) returns uuid language plpgsql as $$
declare terms jsonb:=pg_temp.terms(request, cents); prior text:=current_setting('request.jwt.claims',true);
begin
  perform set_config('request.jwt.claims','{"role":"authenticated","sub":"16400000-0000-4000-8000-000000000006"}',true);
  perform public.money_approve_review('16400000-0000-4000-8000-000000000005',
    jsonb_build_object('operation','snapshot','request',request,'terms',terms),'Independent journey review');
  perform set_config('request.jwt.claims',coalesce(prior,''),true);
  return public.money_publish_snapshot(request,terms,'16400000-0000-4000-8000-000000000005','16400000-0000-4000-8000-000000000006');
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
  select pg_temp.call(p_user, format('select public.record_job_operation(%L,%L,%L,''Synthetic event-emails operation'',null,false,%L)',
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

-- Shape and privileges.
select ok(not has_function_privilege('service_role','private.homeowner_email_queue_appointment()','EXECUTE')
  and not has_function_privilege('authenticated','private.homeowner_email_queue_appointment()','EXECUTE')
  and not has_function_privilege('service_role','private.provider_email_queue_work_confirmed()','EXECUTE')
  and not has_function_privilege('authenticated','private.provider_email_queue_work_confirmed()','EXECUTE')
  and not has_function_privilege('service_role','private.provider_email_queue_job_cancelled()','EXECUTE')
  and not has_function_privilege('authenticated','private.provider_email_queue_job_cancelled()','EXECUTE'),'No API role can call the queueing functions');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,request_id,event_at) values('appointment_set','synthetic-164a','16400000-0000-4000-8000-000000000001',null,now())$$,
 '23514',null,'An appointment email must name its request and operation');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,event_at) values('provider_work_confirmed','synthetic-164b','16400000-0000-4000-8000-000000000003',now())$$,
 '23514',null,'A work-confirmed email must name its request');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,event_at) values('provider_job_cancelled','synthetic-164c','16400000-0000-4000-8000-000000000003',now())$$,
 '23514',null,'A job-cancelled email must name its request');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id) values('reminder','synthetic-164d','16400000-0000-4000-8000-000000000003')$$,
 '23514',null,'An unknown kind is still refused');

-- Both switches off (as shipped): every command works, every in-app notice is written, nothing is queued.
insert into fx values ('off1', pg_temp.accepted('ee-off1-00000000001'));
select is(pg_temp.appointment(pg_temp.id('off1'), 1, 5)->>'outcome','recorded','Switched off: the appointment is recorded');
select is(pg_temp.notes_titled(pg_temp.id('off1'),1,'Appointment recorded'),1::bigint,'Switched off: the homeowner''s in-app notice is still written');
select isnt(pg_temp.cancel(pg_temp.id('off1'), 2),null,'Switched off: the homeowner cancels');
select is(pg_temp.st(pg_temp.id('off1')),'cancelled','Switched off: the job is cancelled');
insert into fx values ('off2', pg_temp.completed('ee-off2-00000000001','off2',3));
select is(pg_temp.confirm(1, pg_temp.id('off2'))->>'outcome','confirmed','Switched off: the homeowner confirms');
select is((select count(*) from private.homeowner_email_notices),0::bigint,'Switched off: no email is queued');

-- Homeowner emails on, provider switch off: the appointment email is queued, the provider emails are not.
update private.homeowner_email_settings set enabled=true;
insert into fx values ('h1', pg_temp.accepted('ee-h1-000000000001'));
select pg_temp.appointment(pg_temp.id('h1'), 4, 5);
select is(pg_temp.mails(pg_temp.id('h1'),'appointment_set'),1::bigint,'Provider switch off: the homeowner''s appointment email is queued');
select isnt(pg_temp.cancel(pg_temp.id('h1'), 5),null,'Provider switch off: the homeowner cancels');
insert into fx values ('h2', pg_temp.completed('ee-h2-000000000001','h2',6));
select is(pg_temp.confirm(1, pg_temp.id('h2'))->>'outcome','confirmed','Provider switch off: the homeowner confirms');
select is((select count(*) from private.homeowner_email_notices where kind in ('provider_work_confirmed','provider_job_cancelled')),0::bigint,'Provider switch off: no provider email is queued');
-- and the cancelled job's appointment email is no longer true.
select is(pg_temp.claim(pg_temp.id('h1'),'appointment_set')->>'state','skipped','A cancelled job''s appointment email is not sent');
select is(pg_temp.why(pg_temp.id('h1'),'appointment_set'),'Not sent: the appointment has changed or passed','and says why');

update private.homeowner_email_settings set enabled=true, provider_enabled=true;

-- 1. Appointment set -----------------------------------------------------------------------------
insert into fx values ('a', pg_temp.accepted('ee-a-0000000000001'));
select is(pg_temp.mails(pg_temp.id('a'),'appointment_set'),0::bigint,'Appointment: a provider accepting queues no appointment email');
select is(pg_temp.appointment(pg_temp.id('a'), 10, 5)->>'outcome','recorded','Appointment: an operator records it through admin_record_appointment');
select is(pg_temp.mails(pg_temp.id('a'),'appointment_set'),1::bigint,'Appointment: one email is queued');
select results_eq($$select user_id, state, operation_id from private.homeowner_email_notices where request_id=pg_temp.id('a') and kind='appointment_set'$$,
 $$select pg_temp.u(1), 'pending'::text, id from public.job_operations where job_id=pg_temp.id('a') and kind='appointment'$$,'It is pending, for the homeowner, and names the operation');
select is(pg_temp.appointment(pg_temp.id('a'), 10, 5)->>'replayed','true','Appointment: the same command replayed');
select is(pg_temp.mails(pg_temp.id('a'),'appointment_set'),1::bigint,'queues nothing more');
create temp table mail_fixture(key text primary key, value jsonb);
insert into mail_fixture select 'a', pg_temp.claim(pg_temp.id('a'),'appointment_set');
select is((select value->>'claimed' from mail_fixture where key='a'),'true','Appointment: it is claimed while the appointment stands');
select is((select value->>'kind' from mail_fixture where key='a'),'appointment_set','as its kind');
select is((select value->>'recipient' from mail_fixture where key='a'),'event-emails-1@example.invalid','to the homeowner''s confirmed address');
select is(pg_temp.mails(pg_temp.id('a'),'provider_offer')+pg_temp.mails(pg_temp.id('a'),'provider_work_confirmed')+pg_temp.mails(pg_temp.id('a'),'provider_job_cancelled') - 1,0::bigint,
 'Appointment: no other provider email of this slice is queued (only their earlier offer email exists)');
-- The provider's own appointment email came later (TRACE-202, SQL 168): one per recorded operation.
select is(pg_temp.mails(pg_temp.id('a'),'provider_appointment_set'),1::bigint,'Appointment: the provider''s appointment email is queued once too');

-- The appointment is changed before the first email goes out: the first is dropped, the second speaks.
insert into fx values ('b', pg_temp.accepted('ee-b-0000000000001'));
select pg_temp.appointment(pg_temp.id('b'), 11, 5);
select is(pg_temp.call(5, format('select public.admin_record_appointment(%L,%L,%L,%L,%L,%L)', pg_temp.id('b'), pg_temp.k(12),
  pg_temp.day(6) at time zone 'America/New_York', pg_temp.day(6), pg_temp.day(5) at time zone 'America/New_York', 'Synthetic: moved a day'))->>'outcome','changed','Changed appointment: an operator changes it');
select is(pg_temp.mails(pg_temp.id('b'),'appointment_set'),2::bigint,'Changed appointment: one email per recorded change');
select is(public.homeowner_email_claim((select n.id from private.homeowner_email_notices n join public.job_operations o on o.id=n.operation_id
  where n.request_id=pg_temp.id('b') and n.kind='appointment_set' and o.operation_key=pg_temp.k(11)))->>'state','skipped','Changed appointment: the email for the replaced time is not sent');
select is(public.homeowner_email_claim((select n.id from private.homeowner_email_notices n join public.job_operations o on o.id=n.operation_id
  where n.request_id=pg_temp.id('b') and n.kind='appointment_set' and o.operation_key=pg_temp.k(12)))->>'claimed','true','Changed appointment: the email for the current time is sent');

-- The appointment passes before the email goes out.
insert into fx values ('c', pg_temp.accepted('ee-c-0000000000001'));
select pg_temp.appointment(pg_temp.id('c'), 13, 5);
update public.service_requests set scheduled_start_at = now() - interval '1 hour' where id=pg_temp.id('c');
select is(pg_temp.claim(pg_temp.id('c'),'appointment_set')->>'state','skipped','Past appointment: the email is not sent');

-- 2. Work confirmed -> provider --------------------------------------------------------------------
insert into fx values ('w', pg_temp.completed('ee-w-0000000000001','w',20));
select is(pg_temp.mails(pg_temp.id('w'),'provider_work_confirmed'),0::bigint,'Work confirmed: the provider marking it complete queues no provider email');
select is(pg_temp.confirm(1, pg_temp.id('w'))->>'outcome','confirmed','Work confirmed: the homeowner confirms through homeowner_confirm_completion');
select is(pg_temp.st(pg_temp.id('w')),'completed','Work confirmed: the confirmed job is then closed out as completed');
select is(pg_temp.mails(pg_temp.id('w'),'provider_work_confirmed'),1::bigint,'Work confirmed: one email is queued');
select results_eq($$select user_id, state, event_at from private.homeowner_email_notices where request_id=pg_temp.id('w') and kind='provider_work_confirmed'$$,
 $$select pg_temp.u(3), 'pending'::text, homeowner_confirmed_at from public.service_requests where id=pg_temp.id('w')$$,'It is pending, for the provider''s account, at the confirmation time');
insert into mail_fixture select 'w', pg_temp.claim(pg_temp.id('w'),'provider_work_confirmed');
select is((select value->>'claimed' from mail_fixture where key='w'),'true','Work confirmed: it is claimed while the confirmation stands');
select is((select value->>'recipient' from mail_fixture where key='w'),'event-emails-3@example.invalid','to the provider''s confirmed address, not the homeowner''s');

-- A dispute flag before it goes out: the confirmation no longer stands on its own.
insert into fx values ('x', pg_temp.completed('ee-x-0000000000001','x',21));
select pg_temp.confirm(1, pg_temp.id('x'));
update public.service_requests set disputed = true where id=pg_temp.id('x');
select is(pg_temp.claim(pg_temp.id('x'),'provider_work_confirmed')->>'state','skipped','Disputed job: the work-confirmed email is not sent');
select is(pg_temp.why(pg_temp.id('x'),'provider_work_confirmed'),'Not sent: the confirmation no longer stands','and says why');

-- The provider switch is turned off before it goes out.
insert into fx values ('y', pg_temp.completed('ee-y-0000000000001','y',22));
select pg_temp.confirm(1, pg_temp.id('y'));
update private.homeowner_email_settings set provider_enabled=false;
select is(pg_temp.claim(pg_temp.id('y'),'provider_work_confirmed')->>'state','skipped','Provider switch off again: the queued work-confirmed email is not sent');
select is(pg_temp.why(pg_temp.id('y'),'provider_work_confirmed'),'Not sent: provider emails are switched off','and says why');
update private.homeowner_email_settings set provider_enabled=true;

-- 3. Job cancelled -> provider ---------------------------------------------------------------------
insert into fx values ('j', pg_temp.accepted('ee-j-0000000000001'));
select isnt(pg_temp.cancel(pg_temp.id('j'), 30),null,'Job cancelled: the homeowner cancels through record_job_operation');
select is(pg_temp.st(pg_temp.id('j')),'cancelled','Job cancelled: the job is cancelled');
select is(pg_temp.mails(pg_temp.id('j'),'provider_job_cancelled'),1::bigint,'Job cancelled: one provider email is queued');
select is(pg_temp.mails(pg_temp.id('j'),'service_cancelled'),1::bigint,'and the homeowner''s cancellation email, as before');
select is(pg_temp.notes_titled(pg_temp.id('j'),3,'Job cancelled'),1::bigint,'and the provider''s in-app notice, as before');
insert into mail_fixture select 'j', pg_temp.claim(pg_temp.id('j'),'provider_job_cancelled');
select is((select value->>'claimed' from mail_fixture where key='j'),'true','Job cancelled: it is claimed while the job is cancelled');
select is((select value->>'recipient' from mail_fixture where key='j'),'event-emails-3@example.invalid','to the provider''s confirmed address');
insert into mail_fixture select 'jh', pg_temp.claim(pg_temp.id('j'),'service_cancelled');
select is((select value->>'recipient' from mail_fixture where key='jh'),'event-emails-1@example.invalid','and the homeowner''s goes to the homeowner');

-- A request cancelled while its offer is still unanswered: the provider had not accepted it. Their
-- in-app notice is written as before; no email.
insert into fx values ('k', pg_temp.one_time(1, 'ee-k-0000000000001'));
select pg_temp.offer(pg_temp.id('k'));
select isnt(pg_temp.cancel(pg_temp.id('k'), 31),null,'Offer only: the homeowner cancels before anyone accepts');
select is(pg_temp.st(pg_temp.id('k')),'cancelled','Offer only: the request is cancelled');
select is(pg_temp.notes_titled(pg_temp.id('k'),3,'Job cancelled'),1::bigint,'Offer only: the provider''s in-app notice is written, as before');
select is(pg_temp.mails(pg_temp.id('k'),'provider_job_cancelled'),0::bigint,'Offer only: no job-cancelled email is queued');

-- A provider who withdraws is not emailed that their job was cancelled.
insert into fx values ('l', pg_temp.accepted('ee-l-0000000000001'));
select is(pg_temp.withdraw(3, pg_temp.id('l'), 32),'ok','Withdrawal: the provider withdraws');
select is(pg_temp.mails(pg_temp.id('l'),'provider_job_cancelled'),0::bigint,'Withdrawal: no job-cancelled email is queued');

-- Test mode holds all three back like any other email.
insert into fx values ('t', pg_temp.accepted('ee-t-0000000000001'));
select pg_temp.appointment(pg_temp.id('t'), 40, 5);
update private.homeowner_email_settings set test_recipients=array['someone-else@example.invalid'];
select is(pg_temp.claim(pg_temp.id('t'),'appointment_set')->>'state','skipped','Test mode holds the appointment email back');
select is(pg_temp.why(pg_temp.id('t'),'appointment_set'),'Not sent: test mode is on and this address is not on the test list','and says why');
update private.homeowner_email_settings set test_recipients='{}';

-- Safety.
select is((select count(*) from private.homeowner_email_notices where kind in ('provider_work_confirmed','provider_job_cancelled','provider_offer','provider_appointment_set') and user_id not in (pg_temp.u(3),pg_temp.u(4))),0::bigint,'Every provider email is for a provider account');
select is((select count(*) from private.homeowner_email_notices where kind not in ('provider_work_confirmed','provider_job_cancelled','provider_offer','provider_appointment_set') and user_id<>pg_temp.u(1)),0::bigint,'Every other email is for the homeowner');
select is((select count(*) from private.homeowner_email_notices where state='skipped' and last_error not like 'Not sent: %'),0::bigint,'Every email not sent says why');

select * from finish();
rollback;
