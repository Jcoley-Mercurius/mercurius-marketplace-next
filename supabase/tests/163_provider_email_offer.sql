-- TRACE-193 / DEC-2026-102: the provider job-offer email (20270104001000), queued when the real
-- matcher makes an exclusive offer, and sent only while both the email switch and the provider
-- switch are on. Harness as SQL 109 and 162. Rolled back. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 homeowner, 3 provider P, 4 provider Q, 5-6 operators.
insert into auth.users(id,email,email_confirmed_at) select ('16300000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'provider-offer-'||n||'@example.invalid',now()
  from unnest(array[1,3,4,5,6]) n;
delete from public.user_roles where user_id in (select ('16300000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from unnest(array[3,4,5,6]) n);
insert into public.user_roles(user_id,role) values
 ('16300000-0000-4000-8000-000000000003','vendor'),('16300000-0000-4000-8000-000000000004','vendor'),
 ('16300000-0000-4000-8000-000000000005','admin'),('16300000-0000-4000-8000-000000000006','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('16300000-0000-4000-8000-000000000005','16300000-0000-4000-8000-000000000006','Synthetic'),
 ('16300000-0000-4000-8000-000000000006','16300000-0000-4000-8000-000000000005','Synthetic');
insert into public.service_categories(id,name) values ('synthetic-po-cat','Synthetic provider-offer');
insert into public.services_catalog(id,name,category_id,one_time_price,weekly_price,monthly_price,default_frequency,available_frequencies,is_active,pricing_mode) values
 ('synthetic-po-lawn','Synthetic provider-offer lawn','synthetic-po-cat',60,40,120,'weekly','{one-time,weekly,monthly}',true,'fixed');
insert into public.coverage_areas(zip_code,city,is_active,has_waitlist) values ('00163','Synthetic',true,false);
insert into private.r0_lee_zips values ('00163');
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
  values ('16300000-0000-4000-8000-000000000001','00163','synthetic-po-lawn','16300000-0000-4000-8000-000000000005');
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('16320000-0000-4000-8000-000000000001','16300000-0000-4000-8000-000000000003','Synthetic provider-offer provider P',true,true),
 ('16320000-0000-4000-8000-000000000002','16300000-0000-4000-8000-000000000004','Synthetic provider-offer provider Q',true,true);
insert into public.contractor_service_zips(contractor_id,zip_code) values
 ('16320000-0000-4000-8000-000000000001','00163'),('16320000-0000-4000-8000-000000000002','00163');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review,included_scope) values
 ('16340000-0000-4000-8000-000000000001','16320000-0000-4000-8000-000000000001','synthetic-po-lawn','Synthetic provider-offer lawn','fixed','weekly',true,false,'{Mowing}');
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('16350000-0000-4000-8000-000000000001','16340000-0000-4000-8000-000000000001','Weekly',40,'weekly',0,'[]'),
 ('16350000-0000-4000-8000-000000000002','16340000-0000-4000-8000-000000000001','One time',60,'one-time',1,'[]');

insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review,included_scope) values
 ('16340000-0000-4000-8000-000000000002','16320000-0000-4000-8000-000000000002','synthetic-po-lawn','Synthetic provider-offer lawn Q','fixed','weekly',true,false,'{Mowing}');
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('16350000-0000-4000-8000-000000000003','16340000-0000-4000-8000-000000000002','Weekly',40,'weekly',0,'[]'),
 ('16350000-0000-4000-8000-000000000004','16340000-0000-4000-8000-000000000002','One time',60,'one-time',1,'[]');

-- Harness (as SQL 109) ----------------------------------------------------------------------------
create temp table fx(key text primary key, id uuid);
grant select, insert on fx to authenticated;
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('16300000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select id from fx where key = k $$;
create function pg_temp.k(n integer) returns uuid language sql as $$ select ('16370000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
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
    'location',jsonb_build_object('address','1 Synthetic Way','city','Synthetic','state','FL','zip_code','00163'),
    'preferred_time','Synthetic window','selections',jsonb_build_array(p_selection)))) $$;
create function pg_temp.lawn(p_frequency text, p_tier uuid, p_total numeric) returns jsonb language sql as $$
  select jsonb_build_object('service_id','synthetic-po-lawn','frequency',p_frequency,'package_id','16340000-0000-4000-8000-000000000001',
    'tier_id',p_tier,'preferred_contractor_id','16320000-0000-4000-8000-000000000001',
    'expected',jsonb_build_object('pricing_mode','fixed','total',p_total)) $$;
create function pg_temp.submit(p_user integer, p_key text, p_selection jsonb) returns uuid language sql as $$
  select (pg_temp.submit_raw(p_user, p_key, p_selection)#>>'{requests,0,request_id}')::uuid $$;
create function pg_temp.one_time(p_user integer, p_key text) returns uuid language sql as $$
  select pg_temp.submit(p_user, p_key, pg_temp.lawn('one-time','16350000-0000-4000-8000-000000000002',60)) $$;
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
    'tax_evidence','synthetic-tax-decision','reason','Synthetic provider-offer review','expires_at',now()+interval '2 days') $$;
-- Two-person commercial review: operator 6 approves, operator 5 publishes.
create function pg_temp.publish(request uuid, cents bigint) returns uuid language plpgsql as $$
declare terms jsonb:=pg_temp.terms(request, cents); prior text:=current_setting('request.jwt.claims',true);
begin
  perform set_config('request.jwt.claims','{"role":"authenticated","sub":"16300000-0000-4000-8000-000000000006"}',true);
  perform public.money_approve_review('16300000-0000-4000-8000-000000000005',
    jsonb_build_object('operation','snapshot','request',request,'terms',terms),'Independent journey review');
  perform set_config('request.jwt.claims',coalesce(prior,''),true);
  return public.money_publish_snapshot(request,terms,'16300000-0000-4000-8000-000000000005','16300000-0000-4000-8000-000000000006');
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
  select pg_temp.call(p_user, format('select public.record_job_operation(%L,%L,%L,''Synthetic provider-offer operation'',null,false,%L)',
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

update private.money_feature_gates set enabled=true where name='offer_terms';

-- Shape and privileges.
select ok(not has_function_privilege('service_role','private.provider_email_queue_offer()','EXECUTE')
  and not has_function_privilege('authenticated','private.provider_email_queue_offer()','EXECUTE')
  and not has_function_privilege('service_role','private.provider_email_gate()','EXECUTE')
  and not has_function_privilege('authenticated','private.provider_email_gate()','EXECUTE'),'No API role can call the queueing function or the gate');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,request_id,event_at) values('provider_offer','synthetic-163a','16300000-0000-4000-8000-000000000003',null,now())$$,
 '23514',null,'A provider offer email must name its request and offer');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id) values('reminder','synthetic-163b','16300000-0000-4000-8000-000000000003')$$,
 '23514',null,'An unknown kind is still refused');
select is((select enabled::text||'/'||provider_enabled::text from private.homeowner_email_settings),'false/false','Both switches ship off');
select is(private.provider_email_gate(),false,'The provider gate is closed as shipped');

-- Both switches off (as shipped): the offer and its in-app notice are made and nothing is queued.
insert into fx values ('off', pg_temp.one_time(1, 'po-off-000000000001'));
select pg_temp.offer(pg_temp.id('off'));
select is(pg_temp.ms(pg_temp.id('off')),'offered','Switched off: the offer is made');
select is(pg_temp.notes(pg_temp.id('off'),3),1::bigint,'Switched off: the provider''s in-app notice is still written');
select is((select count(*) from private.homeowner_email_notices),0::bigint,'Switched off: no email is queued');

-- Homeowner emails on, provider switch still off: no provider email.
update private.homeowner_email_settings set enabled=true;
select is(private.provider_email_gate(),false,'The email switch alone does not open the provider gate');
insert into fx values ('h', pg_temp.one_time(1, 'po-h-0000000000001'));
select pg_temp.offer(pg_temp.id('h'));
select is((select count(*) from private.homeowner_email_notices where kind='provider_offer'),0::bigint,'Homeowner emails on, provider switch off: no provider email is queued');

-- Provider switch on while the email switch is off: still nothing.
update private.homeowner_email_settings set enabled=false, provider_enabled=true;
select is(private.provider_email_gate(),false,'The provider switch alone does not open the gate');
insert into fx values ('p', pg_temp.one_time(1, 'po-p-0000000000001'));
select pg_temp.offer(pg_temp.id('p'));
select is((select count(*) from private.homeowner_email_notices),0::bigint,'Provider switch on, email switch off: nothing is queued');

update private.homeowner_email_settings set enabled=true, provider_enabled=true;
select is(private.provider_email_gate(),true,'Both switches on: the provider gate is open');

-- An offer is made to the preferred provider.
insert into fx values ('a', pg_temp.one_time(1, 'po-a-0000000000001'));
select is((select count(*) from private.homeowner_email_notices where request_id=pg_temp.id('a')),0::bigint,'Submitting a request queues nothing');
select pg_temp.offer(pg_temp.id('a'));
select is(pg_temp.offers(pg_temp.id('a')),1::bigint,'One offer row exists');
select is(pg_temp.mails(pg_temp.id('a'),'provider_offer'),1::bigint,'One provider offer email is queued');
select is(pg_temp.notes(pg_temp.id('a'),3),1::bigint,'and the in-app notice is written once, as before');
select results_eq($$select user_id, state, offer_id from private.homeowner_email_notices where request_id=pg_temp.id('a') and kind='provider_offer'$$,
 $$select pg_temp.u(3), 'pending'::text, id from public.job_match_attempts where service_request_id=pg_temp.id('a')$$,'It is pending, for the offered provider''s account, and names the offer');
select pg_temp.offer(pg_temp.id('a'));
select is(pg_temp.mails(pg_temp.id('a'),'provider_offer'),1::bigint,'Running the matcher again while the offer is open queues nothing more');
create temp table mail_fixture(key text primary key, value jsonb);
insert into mail_fixture select 'a', public.homeowner_email_claim(pg_temp.offer_mail(pg_temp.id('a'),3));
select is((select value->>'claimed' from mail_fixture where key='a'),'true','It is claimed while the offer is open');
select is((select value->>'kind' from mail_fixture where key='a'),'provider_offer','as its kind');
select is((select value->>'recipient' from mail_fixture where key='a'),'provider-offer-3@example.invalid','to the provider''s confirmed address, not the homeowner''s');

-- The provider answers before it goes out: nothing is left to say.
insert into fx values ('b', pg_temp.one_time(1, 'po-b-0000000000001'));
select pg_temp.offer(pg_temp.id('b'));
select is(pg_temp.decline(3, pg_temp.id('b')),'ok','Second request: the provider declines');
select is(public.homeowner_email_claim(pg_temp.offer_mail(pg_temp.id('b'),3))->>'state','skipped','Second request: the offer email is not sent');
select is(pg_temp.offer_why(pg_temp.id('b'),3),'Not sent: the offer is no longer open','and says why');
-- The homeowner allows other providers: the next provider gets their own offer email.
select is(pg_temp.consent(pg_temp.id('b')),'ok','Second request: the homeowner allows other providers');
select is(pg_temp.offers(pg_temp.id('b')),2::bigint,'Second request: a second offer row exists');
select is(pg_temp.mails(pg_temp.id('b'),'provider_offer'),2::bigint,'Second request: one email per offer');
insert into mail_fixture select 'b', public.homeowner_email_claim(pg_temp.offer_mail(pg_temp.id('b'),4));
select is((select value->>'recipient' from mail_fixture where key='b'),'provider-offer-4@example.invalid','Second request: the second email goes to the second provider');

-- The provider accepts before it goes out.
insert into fx values ('c', pg_temp.one_time(1, 'po-c-0000000000001'));
select pg_temp.offer(pg_temp.id('c'));
select isnt(pg_temp.accept(3, pg_temp.id('c')),null,'Third request: the provider accepts');
select is(public.homeowner_email_claim(pg_temp.offer_mail(pg_temp.id('c'),3))->>'state','skipped','Third request: the offer email is not sent');

-- The offer expires before it goes out.
insert into fx values ('d', pg_temp.one_time(1, 'po-d-0000000000001'));
select pg_temp.offer(pg_temp.id('d'));
update public.job_match_attempts set expires_at = now() - interval '1 minute' where service_request_id=pg_temp.id('d');
select is(public.homeowner_email_claim(pg_temp.offer_mail(pg_temp.id('d'),3))->>'state','skipped','Fourth request: an expired offer is not emailed');
select is(pg_temp.offer_why(pg_temp.id('d'),3),'Not sent: the offer is no longer open','and says why');

-- The provider switch is turned off before it goes out.
insert into fx values ('e', pg_temp.one_time(1, 'po-e-0000000000001'));
select pg_temp.offer(pg_temp.id('e'));
update private.homeowner_email_settings set provider_enabled=false;
select is(public.homeowner_email_claim(pg_temp.offer_mail(pg_temp.id('e'),3))->>'state','skipped','Fifth request: with the provider switch off the queued email is not sent');
select is(pg_temp.offer_why(pg_temp.id('e'),3),'Not sent: provider emails are switched off','and says why');
update private.homeowner_email_settings set provider_enabled=true;

-- Test mode holds a provider email back like any other.
insert into fx values ('f', pg_temp.one_time(1, 'po-f-0000000000001'));
select pg_temp.offer(pg_temp.id('f'));
update private.homeowner_email_settings set test_recipients=array['someone-else@example.invalid'];
select is(public.homeowner_email_claim(pg_temp.offer_mail(pg_temp.id('f'),3))->>'state','skipped','Sixth request: test mode holds the provider email back');
select is(pg_temp.offer_why(pg_temp.id('f'),3),'Not sent: test mode is on and this address is not on the test list','and says why');
update private.homeowner_email_settings set test_recipients='{}';

-- A recurring service: the provider is emailed for the offer of the service itself, and not for
-- the offer of each visit, which still writes its in-app notice.
insert into fx values ('s', pg_temp.submit(1, 'po-s-0000000000001', pg_temp.lawn('weekly','16350000-0000-4000-8000-000000000001',40)));
select pg_temp.offer(pg_temp.id('s'));
select is(pg_temp.mails(pg_temp.id('s'),'provider_offer'),1::bigint,'Recurring service: its own offer queues one email');
select isnt(pg_temp.accept(3, pg_temp.id('s')),null,'Recurring service: the provider accepts');
insert into fx values ('v1', (pg_temp.call(5, format('select public.admin_create_recurring_visit(%L,%L,%L,%L,%L)',
  pg_temp.id('s'), pg_temp.k(41), pg_temp.day(10) at time zone 'America/New_York', pg_temp.day(10), 'Synthetic first visit'))->>'occurrence_id')::uuid);
select isnt(pg_temp.id('v1'),null,'Recurring service: an operator adds a visit');
select is(pg_temp.offers(pg_temp.id('v1')),1::bigint,'Visit: an offer is made to the provider');
select is(pg_temp.notes(pg_temp.id('v1'),3),1::bigint,'Visit: the in-app notice is written, as before');
select is(pg_temp.mails(pg_temp.id('v1'),'provider_offer'),0::bigint,'Visit: no email is queued for a visit''s offer');

-- The operator view reports the provider switch.
select is(pg_temp.call(5,'select public.admin_homeowner_emails()')->>'provider_enabled','true','The operator view reports the provider switch as on');
update private.homeowner_email_settings set provider_enabled=false;
select is(pg_temp.call(5,'select public.admin_homeowner_emails()')->>'provider_enabled','false','and as off');
select is(pg_temp.err(1,'select public.admin_homeowner_emails()'),'42501','A homeowner cannot read the operator view');

-- Safety.
select is((select count(*) from private.homeowner_email_notices where kind='provider_offer' and user_id not in (pg_temp.u(3),pg_temp.u(4))),0::bigint,'Every offer email is for a provider account');
select is((select count(*) from private.homeowner_email_notices n join public.job_match_attempts a on a.id=n.offer_id join public.contractors c on c.id=a.contractor_id where n.kind='provider_offer' and c.user_id<>n.user_id),0::bigint,'Every offer email is for the provider the offer was made to');
select is((select count(*) from private.homeowner_email_notices where kind<>'provider_offer' and user_id<>pg_temp.u(1)),0::bigint,'Every other email is for the homeowner');
select is((select count(*) from private.homeowner_email_notices where state='skipped' and last_error not like 'Not sent: %'),0::bigint,'Every email not sent says why');

select * from finish();
rollback;
