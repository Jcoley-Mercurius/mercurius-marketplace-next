-- TRACE-202 / DEC-2026-107: the six remaining event emails, migration 20270109001000: proposed
-- time, service problem and dispute received to the homeowner; appointment, time answered and
-- replacement answered to the provider. Each is queued by the real command for its event and
-- refused at the claim when it is no longer true. Harness as SQL 109 and 165. Rolled back.
-- Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 homeowner, 3 provider P, 4 provider Q, 5-6 operators.
insert into auth.users(id,email,email_confirmed_at) select ('16800000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'remaining-emails-'||n||'@example.invalid',now()
  from unnest(array[1,3,4,5,6]) n;
delete from public.user_roles where user_id in (select ('16800000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from unnest(array[3,4,5,6]) n);
insert into public.user_roles(user_id,role) values
 ('16800000-0000-4000-8000-000000000003','vendor'),('16800000-0000-4000-8000-000000000004','vendor'),
 ('16800000-0000-4000-8000-000000000005','admin'),('16800000-0000-4000-8000-000000000006','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('16800000-0000-4000-8000-000000000005','16800000-0000-4000-8000-000000000006','Synthetic'),
 ('16800000-0000-4000-8000-000000000006','16800000-0000-4000-8000-000000000005','Synthetic');
insert into public.service_categories(id,name) values ('synthetic-re-cat','Synthetic remaining-emails');
insert into public.services_catalog(id,name,category_id,one_time_price,weekly_price,monthly_price,default_frequency,available_frequencies,is_active,pricing_mode) values
 ('synthetic-re-lawn','Synthetic remaining-emails lawn','synthetic-re-cat',60,40,120,'weekly','{one-time,weekly,monthly}',true,'fixed');
insert into public.coverage_areas(zip_code,city,is_active,has_waitlist) values ('00168','Synthetic',true,false);
insert into private.r0_lee_zips values ('00168');
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
  values ('16800000-0000-4000-8000-000000000001','00168','synthetic-re-lawn','16800000-0000-4000-8000-000000000005');
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('16820000-0000-4000-8000-000000000001','16800000-0000-4000-8000-000000000003','Synthetic remaining-emails provider P',true,true),
 ('16820000-0000-4000-8000-000000000002','16800000-0000-4000-8000-000000000004','Synthetic remaining-emails provider Q',true,true);
insert into public.contractor_service_zips(contractor_id,zip_code) values
 ('16820000-0000-4000-8000-000000000001','00168'),('16820000-0000-4000-8000-000000000002','00168');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review,included_scope) values
 ('16840000-0000-4000-8000-000000000001','16820000-0000-4000-8000-000000000001','synthetic-re-lawn','Synthetic remaining-emails lawn','fixed','weekly',true,false,'{Mowing}');
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('16850000-0000-4000-8000-000000000001','16840000-0000-4000-8000-000000000001','Weekly',40,'weekly',0,'[]'),
 ('16850000-0000-4000-8000-000000000002','16840000-0000-4000-8000-000000000001','One time',60,'one-time',1,'[]');

insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review,included_scope) values
 ('16840000-0000-4000-8000-000000000002','16820000-0000-4000-8000-000000000002','synthetic-re-lawn','Synthetic remaining-emails lawn Q','fixed','weekly',true,false,'{Mowing}');
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('16850000-0000-4000-8000-000000000003','16840000-0000-4000-8000-000000000002','Weekly',40,'weekly',0,'[]'),
 ('16850000-0000-4000-8000-000000000004','16840000-0000-4000-8000-000000000002','One time',60,'one-time',1,'[]');

-- Harness (as SQL 109) ----------------------------------------------------------------------------
create temp table fx(key text primary key, id uuid);
grant select, insert on fx to authenticated;
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('16800000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select id from fx where key = k $$;
create function pg_temp.k(n integer) returns uuid language sql as $$ select ('16870000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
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
    'location',jsonb_build_object('address','1 Synthetic Way','city','Synthetic','state','FL','zip_code','00168'),
    'preferred_time','Synthetic window','selections',jsonb_build_array(p_selection)))) $$;
create function pg_temp.lawn(p_frequency text, p_tier uuid, p_total numeric) returns jsonb language sql as $$
  select jsonb_build_object('service_id','synthetic-re-lawn','frequency',p_frequency,'package_id','16840000-0000-4000-8000-000000000001',
    'tier_id',p_tier,'preferred_contractor_id','16820000-0000-4000-8000-000000000001',
    'expected',jsonb_build_object('pricing_mode','fixed','total',p_total)) $$;
create function pg_temp.submit(p_user integer, p_key text, p_selection jsonb) returns uuid language sql as $$
  select (pg_temp.submit_raw(p_user, p_key, p_selection)#>>'{requests,0,request_id}')::uuid $$;
create function pg_temp.one_time(p_user integer, p_key text) returns uuid language sql as $$
  select pg_temp.submit(p_user, p_key, pg_temp.lawn('one-time','16850000-0000-4000-8000-000000000002',60)) $$;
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
    'tax_evidence','synthetic-tax-decision','reason','Synthetic remaining-emails review','expires_at',now()+interval '2 days') $$;
-- Two-person commercial review: operator 6 approves, operator 5 publishes.
create function pg_temp.publish(request uuid, cents bigint) returns uuid language plpgsql as $$
declare terms jsonb:=pg_temp.terms(request, cents); prior text:=current_setting('request.jwt.claims',true);
begin
  perform set_config('request.jwt.claims','{"role":"authenticated","sub":"16800000-0000-4000-8000-000000000006"}',true);
  perform public.money_approve_review('16800000-0000-4000-8000-000000000005',
    jsonb_build_object('operation','snapshot','request',request,'terms',terms),'Independent journey review');
  perform set_config('request.jwt.claims',coalesce(prior,''),true);
  return public.money_publish_snapshot(request,terms,'16800000-0000-4000-8000-000000000005','16800000-0000-4000-8000-000000000006');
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
  perform pg_temp.event('evt_re_cap_'||p_n,'capture',jsonb_build_object('attempt_id',attempt,'payment_id','pi_re_'||p_n,'amount',p_cents,'currency','usd'));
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
  select pg_temp.call(p_user, format('select public.record_job_operation(%L,%L,%L,''Synthetic remaining-emails operation'',null,false,%L)',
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

create function pg_temp.schedule(p_user integer, p_job uuid) returns jsonb language sql as $$
 select pg_temp.call(p_user, format('select public.job_schedule(%L)', p_job)) $$;
create function pg_temp.propose(p_job uuid, p_key integer, p_day integer) returns jsonb language sql as $$
 select pg_temp.call(5, format('select public.admin_propose_replacement(%L,%L,%L,%L,%L,%L)', p_job, pg_temp.k(p_key),
   pg_temp.day(p_day) at time zone 'America/New_York', pg_temp.day(p_day), pg_temp.schedule(5, p_job)->'replacement'->'admin_expected', 'Synthetic proposal')) $$;
create function pg_temp.answer(p_job uuid, p_key integer, p_accept boolean) returns jsonb language sql as $$
 select pg_temp.call(1, format('select public.homeowner_respond_replacement(%L,%L,%L,%L)',
   (pg_temp.schedule(1, p_job)->'replacement'->'proposal'->>'id')::uuid, pg_temp.k(p_key), p_accept, pg_temp.schedule(1, p_job)->'replacement'->'expected')) $$;
-- A request whose provider P withdrew after an appointment, and whose replacement Q accepted.
create function pg_temp.replaced(p_key text, p_k integer) returns uuid language plpgsql as $$
declare job uuid := pg_temp.accepted(p_key);
begin
 perform pg_temp.appointment(job, p_k, 5);
 if pg_temp.withdraw(3, job, p_k + 1) <> 'ok' then raise exception 'withdrawal failed'; end if;
 -- P was the homeowner's preferred provider, so the search needs their consent to go on (MPS 6.2).
 if pg_temp.ms(job) = 'awaiting_consent' and pg_temp.consent(job) <> 'ok' then raise exception 'consent failed'; end if;
 if pg_temp.ms(job) <> 'offered' then raise exception 'no replacement offer: %', pg_temp.ms(job); end if;
 perform pg_temp.accept(4, job);
 if pg_temp.ms(job) <> 'awaiting_homeowner' then raise exception 'not awaiting the homeowner: %', pg_temp.ms(job); end if;
 return job;
end $$;
create function pg_temp.ticket(p_user integer, p_key integer) returns uuid language sql as $$
 select (pg_temp.call(p_user, format('select public.open_support_ticket(%L,%L,%L,null)', pg_temp.k(p_key), 'Synthetic question', 'Synthetic description'))->>'ticket_id')::uuid $$;
create function pg_temp.reply(p_user integer, p_ticket uuid, p_key integer) returns jsonb language sql as $$
 select pg_temp.call(p_user, format('select public.post_support_message(%L,%L,%L)', p_ticket, pg_temp.k(p_key), 'Synthetic reply '||p_key)) $$;
create function pg_temp.tmails(p_ticket uuid) returns bigint language sql as $$
 select count(*) from private.homeowner_email_notices n join public.support_ticket_messages m on m.id=n.message_id where m.ticket_id=p_ticket $$;
create function pg_temp.tmail(p_ticket uuid, p_key integer) returns uuid language sql as $$
 select n.id from private.homeowner_email_notices n join public.support_ticket_messages m on m.id=n.message_id
  where m.ticket_id=p_ticket and m.request_key=pg_temp.k(p_key) $$;
create function pg_temp.twhy(p_ticket uuid, p_key integer) returns text language sql as $$
 select last_error from private.homeowner_email_notices where id=pg_temp.tmail(p_ticket,p_key) $$;
-- A job the homeowner disputed after the provider marked it complete; returns the dispute.
create function pg_temp.disputed(p_key text, p_n text, p_k integer) returns uuid language plpgsql as $$
declare job uuid := pg_temp.accepted(p_key);
begin
 perform pg_temp.pay(job, 6000, p_n);
 perform pg_temp.start(3, job, p_k);
 if pg_temp.complete(3, job, array[pg_temp.photo(3, job, 'a.jpg'), pg_temp.photo(3, job, 'b.jpg')]) <> 'ok' then raise exception 'completion failed'; end if;
 perform pg_temp.call(1, format('select public.homeowner_dispute_completion(%L,%L,''Synthetic: back corner missed'')', job, pg_temp.done_at(job)));
 return (select id from public.disputes where job_id = job);
end $$;
create function pg_temp.decide(p_dispute uuid, p_key integer, p_from text, p_to text) returns jsonb language sql as $$
 select pg_temp.call(5, format('select public.admin_decide_dispute(%L,%L,%L,0,%L,%L)', p_dispute, pg_temp.k(p_key), p_from, p_to, 'Synthetic operator notes')) $$;
create function pg_temp.dmails(p_dispute uuid) returns bigint language sql as $$
 select count(*) from private.homeowner_email_notices where dispute_id=p_dispute $$;
create function pg_temp.dmail(p_dispute uuid, p_last boolean) returns uuid language sql as $$
 select id from private.homeowner_email_notices where dispute_id=p_dispute
  order by case when p_last then event_at end desc, case when not p_last then event_at end asc limit 1 $$;

update private.money_feature_gates set enabled=true where name='offer_terms';

-- A new time asked for through record_job_operation. p_initiator null: the caller's own request.
create function pg_temp.new_time(p_user integer, p_job uuid, p_key integer, p_day integer, p_initiator text default null) returns jsonb language sql as $$
 select pg_temp.call(p_user, format('select public.record_job_operation(%L,%L,''reschedule_request'',''Synthetic: free text that must not be emailed'',%L,false,null,%L)',
   p_job, pg_temp.k(p_key), pg_temp.day(p_day) at time zone 'America/New_York', p_initiator)) $$;
create function pg_temp.open_time(p_job uuid) returns uuid language sql as $$
 select (private.open_reschedule_request(r)).id from public.service_requests r where r.id = p_job $$;
-- The homeowner answers the open proposed time.
create function pg_temp.answer_time(p_job uuid, p_key integer, p_accept boolean) returns jsonb language sql as $$
 select pg_temp.call(1, format('select public.respond_to_reschedule_request(%L,%L,%L,%L,%L,null)', p_job, pg_temp.open_time(p_job), pg_temp.k(p_key), p_accept,
   (select jsonb_build_object('request_id', pg_temp.open_time(p_job), 'appointment', r.scheduled_start_at, 'contractor_id', r.contractor_id) from public.service_requests r where r.id = p_job))) $$;
-- A request accepted by P with an appointment on day 5.
create function pg_temp.booked(p_key text, p_k integer) returns uuid language plpgsql as $$
declare job uuid := pg_temp.accepted(p_key);
begin
 perform pg_temp.appointment(job, p_k, 5);
 return job;
end $$;
create function pg_temp.mail_for(p_job uuid, k text, p_key integer) returns uuid language sql as $$
 select n.id from private.homeowner_email_notices n join public.job_operations o on o.id=n.operation_id
  where n.request_id=p_job and n.kind=k and o.operation_key=pg_temp.k(p_key) $$;
create function pg_temp.six() returns text[] language sql as $$
 select array['time_proposed','service_problem','dispute_received','provider_appointment_set','provider_time_answered','provider_replacement_answered'] $$;
create function pg_temp.prefs(p_user integer, p_booking boolean, p_job boolean) returns jsonb language sql as $$
 select pg_temp.call(p_user, format('select public.set_my_email_preferences(%L,%L)', p_booking, p_job)) $$;
create temp table mail_fixture(key text primary key, value jsonb);

update private.money_feature_gates set enabled=true where name='offer_terms';

-- Shape and privileges.
select ok((select bool_and(not has_function_privilege(r, f, 'EXECUTE')) from unnest(array['service_role','authenticated','anon']) r,
  unnest(array['private.homeowner_email_queue_time_proposed()','private.homeowner_email_queue_service_problem()','private.homeowner_email_queue_dispute_received()',
   'private.provider_email_queue_appointment()','private.provider_email_queue_time_answered()','private.provider_email_queue_replacement_answered()']) f),
  'No API role can call the queueing functions');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,event_at) values('time_proposed','synthetic-168a','16800000-0000-4000-8000-000000000001',now())$$,
 '23514',null,'A proposed-time email must name its request and operation');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,event_at) values('service_problem','synthetic-168b','16800000-0000-4000-8000-000000000001',now())$$,
 '23514',null,'A service-problem email must name its request and operation');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,event_at) values('dispute_received','synthetic-168c','16800000-0000-4000-8000-000000000001',now())$$,
 '23514',null,'A dispute-received email must name its dispute');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,event_at) values('provider_replacement_answered','synthetic-168d','16800000-0000-4000-8000-000000000004',now())$$,
 '23514',null,'A replacement-answered email must name its proposal');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id) values('reminder','synthetic-168e','16800000-0000-4000-8000-000000000003')$$,
 '23514',null,'An unknown kind is still refused');
-- The settings rule (TRACE-197) knows where each new kind belongs.
select pg_temp.prefs(1, false, null);
select pg_temp.prefs(3, null, false);
select results_eq($$select k, private.email_preference_allows(pg_temp.u(1), k), private.email_preference_allows(pg_temp.u(3), k) from unnest(pg_temp.six()) k order by 1$$,
 $$values ('dispute_received',true,true),('provider_appointment_set',true,false),('provider_replacement_answered',true,false),
   ('provider_time_answered',true,false),('service_problem',false,true),('time_proposed',true,true)$$,
 'Booking updates off stops only the service-problem email; job updates off stops only the three provider emails');
select pg_temp.prefs(1, true, null);
select pg_temp.prefs(3, null, true);

-- Both switches off (as shipped): every command works, every in-app notice is written, nothing is queued.
insert into fx values ('off1', pg_temp.booked('re-off1-00000000001', 1));
select isnt(pg_temp.new_time(3, pg_temp.id('off1'), 2, 6)->>'operation_id',null,'Switched off: the provider proposes a new time');
select is(pg_temp.notes_titled(pg_temp.id('off1'),1,'Service update'),1::bigint,'Switched off: the homeowner''s in-app notice is still written');
select is(pg_temp.answer_time(pg_temp.id('off1'), 3, false)->>'accepted','false','Switched off: the homeowner answers');
select isnt(pg_temp.op(3, pg_temp.id('off1'), 4, 'unable_to_complete')->>'operation_id',null,'Switched off: a problem is recorded');
insert into fx values ('doff', pg_temp.disputed('re-doff-00000000001','doff',5));
select is((select count(*) from private.homeowner_email_notices),0::bigint,'Switched off: no email is queued');

-- Homeowner emails on, provider switch off: the homeowner's three are queued, the provider's are not.
update private.homeowner_email_settings set enabled=true;
insert into fx values ('h1', pg_temp.booked('re-h1-000000000001', 10));
select pg_temp.new_time(3, pg_temp.id('h1'), 11, 6);
select pg_temp.answer_time(pg_temp.id('h1'), 12, true);
select pg_temp.op(3, pg_temp.id('h1'), 13, 'partial_completion');
insert into fx values ('dh', pg_temp.disputed('re-dh-0000000000001','dh',14));
select is(pg_temp.mails(pg_temp.id('h1'),'time_proposed'),1::bigint,'Provider switch off: the proposed-time email is queued');
select is(pg_temp.mails(pg_temp.id('h1'),'service_problem'),1::bigint,'Provider switch off: the service-problem email is queued');
select is((select count(*) from private.homeowner_email_notices where dispute_id=pg_temp.id('dh') and kind='dispute_received'),1::bigint,'Provider switch off: the dispute-received email is queued');
select is((select count(*) from private.homeowner_email_notices where kind in ('provider_appointment_set','provider_time_answered','provider_replacement_answered')),0::bigint,
 'Provider switch off: no provider email of these kinds is queued');

update private.homeowner_email_settings set enabled=true, provider_enabled=true;

-- 1. Proposed time -> homeowner --------------------------------------------------------------------
insert into fx values ('t', pg_temp.booked('re-t-0000000000001', 20));
select is(pg_temp.new_time(3, pg_temp.id('t'), 21, 6)->>'initiator','provider','Proposed time: the provider asks through record_job_operation');
select is(pg_temp.mails(pg_temp.id('t'),'time_proposed'),1::bigint,'Proposed time: one email is queued');
select results_eq($$select user_id, state, operation_id from private.homeowner_email_notices where request_id=pg_temp.id('t') and kind='time_proposed'$$,
 $$select pg_temp.u(1), 'pending'::text, id from public.job_operations where job_id=pg_temp.id('t') and kind='reschedule_request'$$,'It is pending, for the homeowner, and names the request');
select isnt(pg_temp.new_time(3, pg_temp.id('t'), 21, 6)->>'operation_id',null,'Proposed time: the same command replayed');
select is(pg_temp.mails(pg_temp.id('t'),'time_proposed'),1::bigint,'queues nothing more');
select is(pg_temp.mails(pg_temp.id('t'),'service_problem'),0::bigint,'and is not a service problem');
insert into mail_fixture select 't', pg_temp.claim(pg_temp.id('t'),'time_proposed');
select is((select value->>'claimed' from mail_fixture where key='t'),'true','Proposed time: it is claimed while it waits for an answer');
select is((select value->>'kind' from mail_fixture where key='t'),'time_proposed','as its kind');
select is((select value->>'recipient' from mail_fixture where key='t'),'remaining-emails-1@example.invalid','to the homeowner''s confirmed address');

-- The homeowner's own request for a new time needs no answer from them.
insert into fx values ('t2', pg_temp.booked('re-t2-000000000001', 22));
select is(pg_temp.new_time(1, pg_temp.id('t2'), 23, 6)->>'initiator','homeowner','Own request: the homeowner asks for a new time');
select is(pg_temp.mails(pg_temp.id('t2'),'time_proposed'),0::bigint,'Own request: no proposed-time email is queued');
-- An operator records the provider's request for them: it still needs the homeowner's answer.
select is(pg_temp.new_time(5, pg_temp.id('t2'), 24, 7, 'provider')->>'initiator','provider','Operator for the provider: the request is recorded');
select is(pg_temp.mails(pg_temp.id('t2'),'time_proposed'),1::bigint,'Operator for the provider: one email is queued');

-- A newer proposal replaces an older one before either goes out.
insert into fx values ('t3', pg_temp.booked('re-t3-000000000001', 25));
select pg_temp.new_time(3, pg_temp.id('t3'), 26, 6);
select pg_temp.new_time(3, pg_temp.id('t3'), 27, 7);
select is(public.homeowner_email_claim(pg_temp.mail_for(pg_temp.id('t3'),'time_proposed',26))->>'state','skipped','Replaced proposal: the email for the older time is not sent');
select is((select last_error from private.homeowner_email_notices where id=pg_temp.mail_for(pg_temp.id('t3'),'time_proposed',26)),'Not sent: the proposed time no longer waits for an answer','and says why');
select is(public.homeowner_email_claim(pg_temp.mail_for(pg_temp.id('t3'),'time_proposed',27))->>'claimed','true','Replaced proposal: the email for the current one is sent');

-- Answered before it goes out.
insert into fx values ('t4', pg_temp.booked('re-t4-000000000001', 28));
select pg_temp.new_time(3, pg_temp.id('t4'), 29, 6);
select is(pg_temp.answer_time(pg_temp.id('t4'), 30, false)->>'accepted','false','Answered: the homeowner declines through respond_to_reschedule_request');
select is(pg_temp.claim(pg_temp.id('t4'),'time_proposed')->>'state','skipped','Answered: the proposed-time email is not sent');
-- Cancelled before it goes out.
insert into fx values ('t5', pg_temp.booked('re-t5-000000000001', 31));
select pg_temp.new_time(3, pg_temp.id('t5'), 32, 6);
select isnt(pg_temp.cancel(pg_temp.id('t5'), 33),null,'Cancelled: the homeowner cancels');
select is(pg_temp.claim(pg_temp.id('t5'),'time_proposed')->>'state','skipped','Cancelled: the proposed-time email is not sent');
-- It needs an answer, so "Booking updates" off does not stop it.
insert into fx values ('t6', pg_temp.booked('re-t6-000000000001', 34));
select pg_temp.new_time(3, pg_temp.id('t6'), 35, 6);
select pg_temp.prefs(1, false, null);
select is(pg_temp.claim(pg_temp.id('t6'),'time_proposed')->>'claimed','true','Booking updates off: the proposed-time email is still sent');
select pg_temp.prefs(1, true, null);

-- 2. Time answered -> provider ---------------------------------------------------------------------
select is(pg_temp.mails(pg_temp.id('t4'),'provider_time_answered'),1::bigint,'Time answered: one email is queued for the answer');
select results_eq($$select user_id, state, operation_id from private.homeowner_email_notices where request_id=pg_temp.id('t4') and kind='provider_time_answered'$$,
 $$select pg_temp.u(3), 'pending'::text, id from public.job_operations where job_id=pg_temp.id('t4') and kind='reschedule_request'$$,'It is pending, for the provider''s account, and names the request answered');
select is(pg_temp.notes_titled(pg_temp.id('t4'),3,'Proposed time declined'),1::bigint,'and the provider''s in-app notice, as before');
insert into mail_fixture select 't4', pg_temp.claim(pg_temp.id('t4'),'provider_time_answered');
select is((select value->>'claimed' from mail_fixture where key='t4'),'true','Time answered: a decline is claimed while the request is open');
select is((select value->>'recipient' from mail_fixture where key='t4'),'remaining-emails-3@example.invalid','to the provider''s confirmed address, not the homeowner''s');
-- Accepted, and the operator records the time before the email goes out: the appointment email speaks.
insert into fx values ('t7', pg_temp.booked('re-t7-000000000001', 36));
select pg_temp.new_time(3, pg_temp.id('t7'), 37, 6);
select is(pg_temp.answer_time(pg_temp.id('t7'), 38, true)->>'accepted','true','Accepted time: the homeowner accepts');
select is(pg_temp.call(5, format('select public.admin_record_appointment(%L,%L,%L,%L,%L,%L)', pg_temp.id('t7'), pg_temp.k(39),
  pg_temp.day(6) at time zone 'America/New_York', pg_temp.day(6), pg_temp.day(5) at time zone 'America/New_York', 'Synthetic: the requested time'))->>'outcome','changed','Accepted time: an operator records it');
select is(pg_temp.claim(pg_temp.id('t7'),'provider_time_answered')->>'state','skipped','Accepted time: the time-answered email is not sent once the appointment is recorded');
select is(pg_temp.why(pg_temp.id('t7'),'provider_time_answered'),'Not sent: the proposed time is already settled','and says why');
select is(public.homeowner_email_claim(pg_temp.mail_for(pg_temp.id('t7'),'provider_appointment_set',39))->>'claimed','true','Accepted time: the provider''s appointment email for the new time is sent');

-- 3. Appointment -> provider -----------------------------------------------------------------------
select is(pg_temp.mails(pg_temp.id('t'),'provider_appointment_set'),1::bigint,'Provider appointment: one email per recorded appointment');
select is(pg_temp.mails(pg_temp.id('t'),'appointment_set'),1::bigint,'and the homeowner''s, as before');
select results_eq($$select user_id, state, operation_id from private.homeowner_email_notices where request_id=pg_temp.id('t') and kind='provider_appointment_set'$$,
 $$select pg_temp.u(3), 'pending'::text, id from public.job_operations where job_id=pg_temp.id('t') and kind='appointment'$$,'It is pending, for the provider''s account, and names the operation');
select is(pg_temp.appointment(pg_temp.id('t'), 20, 5)->>'replayed','true','Provider appointment: the same command replayed');
select is(pg_temp.mails(pg_temp.id('t'),'provider_appointment_set'),1::bigint,'queues nothing more');
insert into mail_fixture select 'pa', pg_temp.claim(pg_temp.id('t'),'provider_appointment_set');
select is((select value->>'claimed' from mail_fixture where key='pa'),'true','Provider appointment: it is claimed while the appointment stands');
select is((select value->>'recipient' from mail_fixture where key='pa'),'remaining-emails-3@example.invalid','to the provider''s confirmed address');
-- The email for a replaced time is dropped (t7: the day-5 appointment was changed to day 6).
select is(public.homeowner_email_claim(pg_temp.mail_for(pg_temp.id('t7'),'provider_appointment_set',36))->>'state','skipped','Changed appointment: the provider''s email for the replaced time is not sent');
-- The provider withdraws before it goes out.
insert into fx values ('a2', pg_temp.booked('re-a2-000000000001', 40));
select is(pg_temp.withdraw(3, pg_temp.id('a2'), 41),'ok','Withdrawn: the provider withdraws');
select is(pg_temp.claim(pg_temp.id('a2'),'provider_appointment_set')->>'state','skipped','Withdrawn: their appointment email is not sent');
select is(pg_temp.why(pg_temp.id('a2'),'provider_appointment_set'),'Not sent: the appointment has changed or passed','and says why');
-- "Job updates" off stops it.
insert into fx values ('a3', pg_temp.booked('re-a3-000000000001', 42));
select pg_temp.prefs(3, null, false);
select is(pg_temp.claim(pg_temp.id('a3'),'provider_appointment_set')->>'state','skipped','Job updates off: the provider''s appointment email is not sent');
select is(pg_temp.why(pg_temp.id('a3'),'provider_appointment_set'),'Not sent: the recipient turned these emails off','and says why');
select is(pg_temp.claim(pg_temp.id('a3'),'appointment_set')->>'claimed','true','and the homeowner''s own appointment email is unaffected');
select pg_temp.prefs(3, null, true);

-- 4. Service problem -> homeowner ------------------------------------------------------------------
insert into fx values ('p', pg_temp.booked('re-p-0000000000001', 50));
select isnt(pg_temp.op(3, pg_temp.id('p'), 51, 'unable_to_complete')->>'operation_id',null,'Problem: the provider records it through record_job_operation');
select is(pg_temp.mails(pg_temp.id('p'),'service_problem'),1::bigint,'Problem: one email is queued');
select results_eq($$select user_id, state, operation_id from private.homeowner_email_notices where request_id=pg_temp.id('p') and kind='service_problem'$$,
 $$select pg_temp.u(1), 'pending'::text, id from public.job_operations where job_id=pg_temp.id('p') and kind='unable_to_complete'$$,'It is pending, for the homeowner, and names the operation');
select isnt(pg_temp.op(3, pg_temp.id('p'), 51, 'unable_to_complete')->>'operation_id',null,'Problem: the same command replayed');
select is(pg_temp.mails(pg_temp.id('p'),'service_problem'),1::bigint,'queues nothing more');
insert into mail_fixture select 'p', pg_temp.claim(pg_temp.id('p'),'service_problem');
select is((select value->>'claimed' from mail_fixture where key='p'),'true','Problem: it is claimed');
select is((select value->>'recipient' from mail_fixture where key='p'),'remaining-emails-1@example.invalid','to the homeowner''s confirmed address');
select is((select count(*) from private.homeowner_email_notices where kind='service_problem' and user_id<>pg_temp.u(1)),0::bigint,'Problem: the provider is not emailed');
-- Each of the kinds, and a later one speaks for an earlier one.
insert into fx values ('p2', pg_temp.booked('re-p2-000000000001', 52));
select pg_temp.op(3, pg_temp.id('p2'), 53, 'customer_unavailable');
select pg_temp.op(3, pg_temp.id('p2'), 54, 'partial_completion');
select pg_temp.op(1, pg_temp.id('p2'), 55, 'no_show');
select is(pg_temp.mails(pg_temp.id('p2'),'service_problem'),3::bigint,'Problem: unavailable, partly finished and a no-show the homeowner reports each queue one');
select is(public.homeowner_email_claim(pg_temp.mail_for(pg_temp.id('p2'),'service_problem',53))->>'state','skipped','Later problem: the email for an earlier one is not sent');
select is((select last_error from private.homeowner_email_notices where id=pg_temp.mail_for(pg_temp.id('p2'),'service_problem',53)),'Not sent: the service has moved on','and says why');
select is(public.homeowner_email_claim(pg_temp.mail_for(pg_temp.id('p2'),'service_problem',55))->>'claimed','true','Later problem: the email for the latest is sent');
-- A no-show recorded by an operator is a withdrawal: the provider-withdrew email speaks for it.
insert into fx values ('p3', pg_temp.booked('re-p3-000000000001', 56));
select isnt(pg_temp.op(5, pg_temp.id('p3'), 57, 'no_show')->>'operation_id',null,'Operator no-show: it is recorded');
select is(pg_temp.mails(pg_temp.id('p3'),'service_problem'),0::bigint,'Operator no-show: no service-problem email is queued');
select is(pg_temp.mails(pg_temp.id('p3'),'provider_withdrew'),1::bigint,'Operator no-show: the provider-withdrew email is, as before');
-- Cancelled before it goes out.
insert into fx values ('p4', pg_temp.booked('re-p4-000000000001', 58));
select pg_temp.op(3, pg_temp.id('p4'), 59, 'unable_to_complete');
select isnt(pg_temp.cancel(pg_temp.id('p4'), 60),null,'Cancelled: the homeowner cancels');
select is(pg_temp.claim(pg_temp.id('p4'),'service_problem')->>'state','skipped','Cancelled: the service-problem email is not sent');
-- "Booking updates" off stops it.
insert into fx values ('p5', pg_temp.booked('re-p5-000000000001', 61));
select pg_temp.op(3, pg_temp.id('p5'), 62, 'unable_to_complete');
select pg_temp.prefs(1, false, null);
select is(pg_temp.claim(pg_temp.id('p5'),'service_problem')->>'state','skipped','Booking updates off: the service-problem email is not sent');
select is(pg_temp.why(pg_temp.id('p5'),'service_problem'),'Not sent: the recipient turned these emails off','and says why');
select pg_temp.prefs(1, true, null);

-- 5. Dispute received -> homeowner -----------------------------------------------------------------
insert into fx values ('d', pg_temp.disputed('re-d-0000000000001','d',70));
select results_eq($$select kind, user_id, state, request_id from private.homeowner_email_notices where dispute_id=pg_temp.id('d')$$,
 $$select 'dispute_received'::text, pg_temp.u(1), 'pending'::text, job_id from public.disputes where id=pg_temp.id('d')$$,'Dispute received: one email, pending, for the homeowner, naming the service');
insert into mail_fixture select 'd', public.homeowner_email_claim((select id from private.homeowner_email_notices where dispute_id=pg_temp.id('d') and kind='dispute_received'));
select is((select value->>'claimed' from mail_fixture where key='d'),'true','Dispute received: it is claimed while the dispute is open');
select is((select value->>'recipient' from mail_fixture where key='d'),'remaining-emails-1@example.invalid','to the homeowner''s confirmed address');
-- Mercurius updates it before the acknowledgement goes out: the update email speaks.
insert into fx values ('d2', pg_temp.disputed('re-d2-000000000001','d2',71));
select is(pg_temp.decide(pg_temp.id('d2'), 72, 'open', 'vendor_contacted')->>'status','vendor_contacted','Updated dispute: operations records an update');
select is(public.homeowner_email_claim((select id from private.homeowner_email_notices where dispute_id=pg_temp.id('d2') and kind='dispute_received'))->>'state','skipped','Updated dispute: the acknowledgement is not sent');
select is((select last_error from private.homeowner_email_notices where dispute_id=pg_temp.id('d2') and kind='dispute_received'),'Not sent: the dispute already has an update','and says why');
select is(public.homeowner_email_claim((select id from private.homeowner_email_notices where dispute_id=pg_temp.id('d2') and kind='dispute_update'))->>'claimed','true','Updated dispute: the update email is sent, as before');
select pg_temp.prefs(1, false, null);
insert into fx values ('d3', pg_temp.disputed('re-d3-000000000001','d3',73));
select is(public.homeowner_email_claim((select id from private.homeowner_email_notices where dispute_id=pg_temp.id('d3') and kind='dispute_received'))->>'claimed','true','Booking updates off: the dispute acknowledgement is still sent');
select pg_temp.prefs(1, true, null);
select is((select count(*) from private.homeowner_email_notices where dispute_id is not null and user_id<>pg_temp.u(1)),0::bigint,'Dispute: the provider is not emailed (DEC-2026-054)');

-- 6. Replacement answered -> provider ---------------------------------------------------------------
insert into fx values ('r', pg_temp.replaced('re-r-0000000000001', 80));
select isnt(pg_temp.propose(pg_temp.id('r'), 82, 7),null,'Replacement: an operator proposes it');
select is(pg_temp.mails(pg_temp.id('r'),'provider_replacement_answered'),0::bigint,'Replacement: proposing it queues no answer email');
select is(pg_temp.answer(pg_temp.id('r'), 83, true)->>'accepted','true','Replacement accepted: the homeowner accepts through homeowner_respond_replacement');
select is(pg_temp.mails(pg_temp.id('r'),'provider_replacement_answered'),1::bigint,'Replacement accepted: one email is queued');
select results_eq($$select user_id, state, proposal_id from private.homeowner_email_notices where request_id=pg_temp.id('r') and kind='provider_replacement_answered'$$,
 $$select pg_temp.u(4), 'pending'::text, id from public.job_replacement_proposals where job_id=pg_temp.id('r')$$,'It is pending, for the replacement provider''s account, and names the proposal');
select is(pg_temp.notes_titled(pg_temp.id('r'),4,'Replacement accepted'),1::bigint,'and the provider''s in-app notice, as before');
insert into mail_fixture select 'r', pg_temp.claim(pg_temp.id('r'),'provider_replacement_answered');
select is((select value->>'claimed' from mail_fixture where key='r'),'true','Replacement accepted: it is claimed while the job is scheduled with that provider');
select is((select value->>'recipient' from mail_fixture where key='r'),'remaining-emails-4@example.invalid','to the replacement provider, not the provider who withdrew');
-- Declined: still true, still sent.
insert into fx values ('r2', pg_temp.replaced('re-r2-000000000001', 84));
select pg_temp.propose(pg_temp.id('r2'), 86, 7);
select is(pg_temp.answer(pg_temp.id('r2'), 87, false)->>'accepted','false','Replacement declined: the homeowner declines');
select is(pg_temp.claim(pg_temp.id('r2'),'provider_replacement_answered')->>'claimed','true','Replacement declined: the email is sent');
-- Accepted, then cancelled before it goes out.
insert into fx values ('r3', pg_temp.replaced('re-r3-000000000001', 88));
select pg_temp.propose(pg_temp.id('r3'), 90, 7);
select pg_temp.answer(pg_temp.id('r3'), 91, true);
select isnt(pg_temp.cancel(pg_temp.id('r3'), 92),null,'Accepted then cancelled: the homeowner cancels');
select is(pg_temp.claim(pg_temp.id('r3'),'provider_replacement_answered')->>'state','skipped','Accepted then cancelled: the email is not sent');
select is(pg_temp.why(pg_temp.id('r3'),'provider_replacement_answered'),'Not sent: the replacement job has changed','and says why');
-- The provider switch is turned off before it goes out.
insert into fx values ('r4', pg_temp.replaced('re-r4-000000000001', 93));
select pg_temp.propose(pg_temp.id('r4'), 95, 7);
select pg_temp.answer(pg_temp.id('r4'), 96, true);
update private.homeowner_email_settings set provider_enabled=false;
select is(pg_temp.claim(pg_temp.id('r4'),'provider_replacement_answered')->>'state','skipped','Provider switch off again: the queued email is not sent');
select is(pg_temp.why(pg_temp.id('r4'),'provider_replacement_answered'),'Not sent: provider emails are switched off','and says why');
update private.homeowner_email_settings set provider_enabled=true;

-- Test mode holds these back like any other email.
insert into fx values ('m', pg_temp.booked('re-m-0000000000001', 100));
select pg_temp.new_time(3, pg_temp.id('m'), 101, 6);
update private.homeowner_email_settings set test_recipients=array['someone-else@example.invalid'];
select is(pg_temp.claim(pg_temp.id('m'),'time_proposed')->>'state','skipped','Test mode holds the proposed-time email back');
select is(pg_temp.why(pg_temp.id('m'),'time_proposed'),'Not sent: test mode is on and this address is not on the test list','and says why');
update private.homeowner_email_settings set test_recipients='{}';

-- Safety.
select is((select count(*) from private.homeowner_email_notices where kind like 'provider\_%' and kind not in ('provider_confirmed','provider_withdrew','provider_choice') and user_id not in (pg_temp.u(3),pg_temp.u(4))),0::bigint,
 'Every provider email is for a provider account');
select is((select count(*) from private.homeowner_email_notices where (kind not like 'provider\_%' or kind in ('provider_confirmed','provider_withdrew','provider_choice')) and user_id<>pg_temp.u(1)),0::bigint,
 'Every other email is for the homeowner');
select is((select count(*) from private.homeowner_email_notices where state='skipped' and last_error not like 'Not sent: %'),0::bigint,'Every email not sent says why');
select is((select count(*) from private.homeowner_email_notices n where n.kind = any(pg_temp.six()) and (n.request_id is null or n.event_at is null)),0::bigint,'Every one of the six names its service and its event time');

select * from finish();
rollback;
