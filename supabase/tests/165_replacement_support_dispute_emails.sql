-- TRACE-195 / DEC-2026-104: the replacement-proposed, support-reply and dispute-update emails,
-- migration 20270106001000. Each is queued by the real command for its event and refused at the
-- claim when it is no longer true. Harness as SQL 109 and 164. Rolled back. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 homeowner, 3 provider P, 4 provider Q, 5-6 operators.
insert into auth.users(id,email,email_confirmed_at) select ('16500000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'more-emails-'||n||'@example.invalid',now()
  from unnest(array[1,3,4,5,6]) n;
delete from public.user_roles where user_id in (select ('16500000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from unnest(array[3,4,5,6]) n);
insert into public.user_roles(user_id,role) values
 ('16500000-0000-4000-8000-000000000003','vendor'),('16500000-0000-4000-8000-000000000004','vendor'),
 ('16500000-0000-4000-8000-000000000005','admin'),('16500000-0000-4000-8000-000000000006','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('16500000-0000-4000-8000-000000000005','16500000-0000-4000-8000-000000000006','Synthetic'),
 ('16500000-0000-4000-8000-000000000006','16500000-0000-4000-8000-000000000005','Synthetic');
insert into public.service_categories(id,name) values ('synthetic-me-cat','Synthetic more-emails');
insert into public.services_catalog(id,name,category_id,one_time_price,weekly_price,monthly_price,default_frequency,available_frequencies,is_active,pricing_mode) values
 ('synthetic-me-lawn','Synthetic more-emails lawn','synthetic-me-cat',60,40,120,'weekly','{one-time,weekly,monthly}',true,'fixed');
insert into public.coverage_areas(zip_code,city,is_active,has_waitlist) values ('00165','Synthetic',true,false);
insert into private.r0_lee_zips values ('00165');
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
  values ('16500000-0000-4000-8000-000000000001','00165','synthetic-me-lawn','16500000-0000-4000-8000-000000000005');
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('16520000-0000-4000-8000-000000000001','16500000-0000-4000-8000-000000000003','Synthetic more-emails provider P',true,true),
 ('16520000-0000-4000-8000-000000000002','16500000-0000-4000-8000-000000000004','Synthetic more-emails provider Q',true,true);
insert into public.contractor_service_zips(contractor_id,zip_code) values
 ('16520000-0000-4000-8000-000000000001','00165'),('16520000-0000-4000-8000-000000000002','00165');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review,included_scope) values
 ('16540000-0000-4000-8000-000000000001','16520000-0000-4000-8000-000000000001','synthetic-me-lawn','Synthetic more-emails lawn','fixed','weekly',true,false,'{Mowing}');
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('16550000-0000-4000-8000-000000000001','16540000-0000-4000-8000-000000000001','Weekly',40,'weekly',0,'[]'),
 ('16550000-0000-4000-8000-000000000002','16540000-0000-4000-8000-000000000001','One time',60,'one-time',1,'[]');

insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review,included_scope) values
 ('16540000-0000-4000-8000-000000000002','16520000-0000-4000-8000-000000000002','synthetic-me-lawn','Synthetic more-emails lawn Q','fixed','weekly',true,false,'{Mowing}');
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('16550000-0000-4000-8000-000000000003','16540000-0000-4000-8000-000000000002','Weekly',40,'weekly',0,'[]'),
 ('16550000-0000-4000-8000-000000000004','16540000-0000-4000-8000-000000000002','One time',60,'one-time',1,'[]');

-- Harness (as SQL 109) ----------------------------------------------------------------------------
create temp table fx(key text primary key, id uuid);
grant select, insert on fx to authenticated;
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('16500000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select id from fx where key = k $$;
create function pg_temp.k(n integer) returns uuid language sql as $$ select ('16570000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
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
    'location',jsonb_build_object('address','1 Synthetic Way','city','Synthetic','state','FL','zip_code','00165'),
    'preferred_time','Synthetic window','selections',jsonb_build_array(p_selection)))) $$;
create function pg_temp.lawn(p_frequency text, p_tier uuid, p_total numeric) returns jsonb language sql as $$
  select jsonb_build_object('service_id','synthetic-me-lawn','frequency',p_frequency,'package_id','16540000-0000-4000-8000-000000000001',
    'tier_id',p_tier,'preferred_contractor_id','16520000-0000-4000-8000-000000000001',
    'expected',jsonb_build_object('pricing_mode','fixed','total',p_total)) $$;
create function pg_temp.submit(p_user integer, p_key text, p_selection jsonb) returns uuid language sql as $$
  select (pg_temp.submit_raw(p_user, p_key, p_selection)#>>'{requests,0,request_id}')::uuid $$;
create function pg_temp.one_time(p_user integer, p_key text) returns uuid language sql as $$
  select pg_temp.submit(p_user, p_key, pg_temp.lawn('one-time','16550000-0000-4000-8000-000000000002',60)) $$;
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
    'tax_evidence','synthetic-tax-decision','reason','Synthetic more-emails review','expires_at',now()+interval '2 days') $$;
-- Two-person commercial review: operator 6 approves, operator 5 publishes.
create function pg_temp.publish(request uuid, cents bigint) returns uuid language plpgsql as $$
declare terms jsonb:=pg_temp.terms(request, cents); prior text:=current_setting('request.jwt.claims',true);
begin
  perform set_config('request.jwt.claims','{"role":"authenticated","sub":"16500000-0000-4000-8000-000000000006"}',true);
  perform public.money_approve_review('16500000-0000-4000-8000-000000000005',
    jsonb_build_object('operation','snapshot','request',request,'terms',terms),'Independent journey review');
  perform set_config('request.jwt.claims',coalesce(prior,''),true);
  return public.money_publish_snapshot(request,terms,'16500000-0000-4000-8000-000000000005','16500000-0000-4000-8000-000000000006');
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
  perform pg_temp.event('evt_me_cap_'||p_n,'capture',jsonb_build_object('attempt_id',attempt,'payment_id','pi_me_'||p_n,'amount',p_cents,'currency','usd'));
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
  select pg_temp.call(p_user, format('select public.record_job_operation(%L,%L,%L,''Synthetic more-emails operation'',null,false,%L)',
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
 select count(*) from private.homeowner_email_notices where dispute_id=p_dispute and kind='dispute_update' $$;
create function pg_temp.dmail(p_dispute uuid, p_last boolean) returns uuid language sql as $$
 select id from private.homeowner_email_notices where dispute_id=p_dispute and kind='dispute_update'
  order by case when p_last then event_at end desc, case when not p_last then event_at end asc limit 1 $$;

update private.money_feature_gates set enabled=true where name='offer_terms';

-- Shape and privileges.
select ok(not has_function_privilege('service_role','private.homeowner_email_queue_replacement()','EXECUTE')
  and not has_function_privilege('authenticated','private.homeowner_email_queue_replacement()','EXECUTE')
  and not has_function_privilege('service_role','private.homeowner_email_queue_support_reply()','EXECUTE')
  and not has_function_privilege('authenticated','private.homeowner_email_queue_support_reply()','EXECUTE')
  and not has_function_privilege('service_role','private.homeowner_email_queue_dispute_update()','EXECUTE')
  and not has_function_privilege('authenticated','private.homeowner_email_queue_dispute_update()','EXECUTE'),'No API role can call the queueing functions');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,event_at) values('replacement_proposed','synthetic-165a','16500000-0000-4000-8000-000000000001',now())$$,
 '23514',null,'A replacement email must name its proposal');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,event_at) values('support_reply','synthetic-165b','16500000-0000-4000-8000-000000000001',now())$$,
 '23514',null,'A support-reply email must name its message');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,event_at) values('dispute_update','synthetic-165c','16500000-0000-4000-8000-000000000001',now())$$,
 '23514',null,'A dispute email must name its dispute');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id) values('reminder','synthetic-165d','16500000-0000-4000-8000-000000000001')$$,
 '23514',null,'An unknown kind is still refused');

-- Switched off (as shipped): every command works, the in-app notices are written, nothing is queued.
insert into fx values ('off1', pg_temp.replaced('me-off1-00000000001', 1));
select isnt(pg_temp.propose(pg_temp.id('off1'), 3, 7),null,'Switched off: the replacement is proposed');
select is(pg_temp.notes_titled(pg_temp.id('off1'),1,'Accept your replacement provider'),1::bigint,'Switched off: the homeowner''s in-app notice is still written');
insert into fx values ('toff', pg_temp.ticket(1, 4));
select is(pg_temp.reply(5, pg_temp.id('toff'), 5)->>'participant_notification_created','true','Switched off: operations replies and the in-app notice is written');
insert into fx values ('doff', pg_temp.disputed('me-doff-00000000001','doff',6));
select is(pg_temp.decide(pg_temp.id('doff'), 7, 'open', 'resolved')->>'status','resolved','Switched off: operations decides the dispute');
select is((select count(*) from private.homeowner_email_notices),0::bigint,'Switched off: no email is queued');

update private.homeowner_email_settings set enabled=true;

-- 1. Replacement proposed ------------------------------------------------------------------------
insert into fx values ('r', pg_temp.replaced('me-r-0000000000001', 10));
select is(pg_temp.mails(pg_temp.id('r'),'replacement_proposed'),0::bigint,'Replacement: the replacement provider accepting queues no replacement email');
select isnt(pg_temp.propose(pg_temp.id('r'), 12, 7),null,'Replacement: an operator proposes it through admin_propose_replacement');
select is(pg_temp.mails(pg_temp.id('r'),'replacement_proposed'),1::bigint,'Replacement: one email is queued');
select results_eq($$select user_id, state, proposal_id from private.homeowner_email_notices where request_id=pg_temp.id('r') and kind='replacement_proposed'$$,
 $$select pg_temp.u(1), 'pending'::text, id from public.job_replacement_proposals where job_id=pg_temp.id('r')$$,'It is pending, for the homeowner, and names the proposal');
select is(pg_temp.call(5, format('select public.admin_propose_replacement(%L,%L,%L,%L,%L,%L)', pg_temp.id('r'), pg_temp.k(12),
   pg_temp.day(7) at time zone 'America/New_York', pg_temp.day(7), '{}'::jsonb, 'Synthetic proposal'))->>'replayed','true','Replacement: the same command replayed');
select is(pg_temp.mails(pg_temp.id('r'),'replacement_proposed'),1::bigint,'queues nothing more');
create temp table mail_fixture(key text primary key, value jsonb);
insert into mail_fixture select 'r', pg_temp.claim(pg_temp.id('r'),'replacement_proposed');
select is((select value->>'claimed' from mail_fixture where key='r'),'true','Replacement: it is claimed while the proposal waits for the homeowner');
select is((select value->>'recipient' from mail_fixture where key='r'),'more-emails-1@example.invalid','to the homeowner''s confirmed address');

-- The homeowner answers before it goes out.
insert into fx values ('r2', pg_temp.replaced('me-r2-000000000001', 20));
select pg_temp.propose(pg_temp.id('r2'), 22, 7);
select is(pg_temp.answer(pg_temp.id('r2'), 23, true)->>'accepted','true','Answered replacement: the homeowner accepts');
select is(pg_temp.st(pg_temp.id('r2')),'scheduled','Answered replacement: the service is scheduled');
select is(pg_temp.claim(pg_temp.id('r2'),'replacement_proposed')->>'state','skipped','Answered replacement: the email is not sent');
select is(pg_temp.why(pg_temp.id('r2'),'replacement_proposed'),'Not sent: the replacement no longer waits for an answer','and says why');

-- The homeowner declines before it goes out.
insert into fx values ('r3', pg_temp.replaced('me-r3-000000000001', 30));
select pg_temp.propose(pg_temp.id('r3'), 32, 7);
select is(pg_temp.answer(pg_temp.id('r3'), 33, false)->>'accepted','false','Declined replacement: the homeowner declines');
select is(pg_temp.claim(pg_temp.id('r3'),'replacement_proposed')->>'state','skipped','Declined replacement: the email is not sent');

-- The request is cancelled before it goes out.
insert into fx values ('r4', pg_temp.replaced('me-r4-000000000001', 40));
select pg_temp.propose(pg_temp.id('r4'), 42, 7);
select isnt(pg_temp.cancel(pg_temp.id('r4'), 43),null,'Cancelled replacement: the homeowner cancels');
select is(pg_temp.claim(pg_temp.id('r4'),'replacement_proposed')->>'state','skipped','Cancelled replacement: the email is not sent');

-- 2. Support reply --------------------------------------------------------------------------------
insert into fx values ('t', pg_temp.ticket(1, 50));
select is(pg_temp.tmails(pg_temp.id('t')),0::bigint,'Support: opening a request queues nothing');
select is(pg_temp.reply(5, pg_temp.id('t'), 51)->>'replayed','false','Support: operations replies through post_support_message');
select is(pg_temp.tmails(pg_temp.id('t')),1::bigint,'Support: one email is queued');
select results_eq($$select kind, user_id, state from private.homeowner_email_notices where id=pg_temp.tmail(pg_temp.id('t'),51)$$,
 $$values ('support_reply'::text, pg_temp.u(1), 'pending'::text)$$,'It is the homeowner kind, pending, for the requester');
select is(pg_temp.reply(5, pg_temp.id('t'), 51)->>'replayed','true','Support: the same reply replayed');
select is(pg_temp.tmails(pg_temp.id('t')),1::bigint,'queues nothing more');
select is(pg_temp.reply(1, pg_temp.id('t'), 52)->>'replayed','false','Support: the requester replies');
select is(pg_temp.tmails(pg_temp.id('t')),1::bigint,'Support: a requester''s own message queues nothing');
-- Everything here runs in one transaction, so the requester's message carries the transaction's
-- start time. Give it the time it would have as its own request: after the reply it answers. The
-- table is append-only, so the fixture change is made with triggers off for this one statement.
set local session_replication_role = replica;
update public.support_ticket_messages set created_at = clock_timestamp() where ticket_id = pg_temp.id('t') and request_key = pg_temp.k(52);
set local session_replication_role = origin;
select is(public.homeowner_email_claim(pg_temp.tmail(pg_temp.id('t'),51))->>'state','skipped','Support: once the requester has written back, the earlier reply''s email is not sent');
select is(pg_temp.twhy(pg_temp.id('t'),51),'Not sent: the support request has moved on','and says why');
select pg_temp.reply(5, pg_temp.id('t'), 53);
insert into mail_fixture select 't', public.homeowner_email_claim(pg_temp.tmail(pg_temp.id('t'),53));
select is((select value->>'claimed' from mail_fixture where key='t'),'true','Support: the latest reply''s email is claimed');
select is((select value->>'kind' from mail_fixture where key='t'),'support_reply','as its kind');
select is((select value->>'recipient' from mail_fixture where key='t'),'more-emails-1@example.invalid','to the requester''s confirmed address');

-- Two replies in a row: only the later one is sent.
insert into fx values ('t2', pg_temp.ticket(1, 54));
select pg_temp.reply(5, pg_temp.id('t2'), 55);
select pg_temp.reply(6, pg_temp.id('t2'), 56);
select is(pg_temp.tmails(pg_temp.id('t2')),2::bigint,'Two replies: one email is queued per reply');
select is(public.homeowner_email_claim(pg_temp.tmail(pg_temp.id('t2'),55))->>'state','skipped','Two replies: the earlier one is not sent');
select is(public.homeowner_email_claim(pg_temp.tmail(pg_temp.id('t2'),56))->>'claimed','true','Two replies: the later one is');

-- An internal note is not a reply.
select is(pg_temp.err(5, format('select public.add_support_note(%L,%L,%L)', pg_temp.id('t2'), pg_temp.k(57), 'Synthetic internal note')),'ok','Internal note: operations adds one');
select is(pg_temp.tmails(pg_temp.id('t2')),2::bigint,'Internal note: no email is queued');

-- A provider's request: nothing while the provider switch is off, the provider kind when it is on.
insert into fx values ('tp', pg_temp.ticket(3, 58));
select pg_temp.reply(5, pg_temp.id('tp'), 59);
select is(pg_temp.tmails(pg_temp.id('tp')),0::bigint,'Provider request, provider switch off: no email is queued');
update private.homeowner_email_settings set provider_enabled=true;
select pg_temp.reply(5, pg_temp.id('tp'), 60);
select results_eq($$select kind, user_id from private.homeowner_email_notices where id=pg_temp.tmail(pg_temp.id('tp'),60)$$,
 $$values ('provider_support_reply'::text, pg_temp.u(3))$$,'Provider request, provider switch on: the provider kind is queued for the provider');
update private.homeowner_email_settings set provider_enabled=false;
select is(public.homeowner_email_claim(pg_temp.tmail(pg_temp.id('tp'),60))->>'state','skipped','Provider switch off again: the queued provider email is not sent');
select is(pg_temp.twhy(pg_temp.id('tp'),60),'Not sent: provider emails are switched off','and says why');
update private.homeowner_email_settings set provider_enabled=true;
select pg_temp.reply(5, pg_temp.id('tp'), 61);
insert into mail_fixture select 'tp', public.homeowner_email_claim(pg_temp.tmail(pg_temp.id('tp'),61));
select is((select value->>'recipient' from mail_fixture where key='tp'),'more-emails-3@example.invalid','Provider request: the email goes to the provider''s confirmed address');
update private.homeowner_email_settings set provider_enabled=false;

-- 3. Dispute update -------------------------------------------------------------------------------
insert into fx values ('d', pg_temp.disputed('me-d-0000000000001','d',70));
select is(pg_temp.dmails(pg_temp.id('d')),0::bigint,'Dispute: raising it queues no update email (its acknowledgement is TRACE-202, SQL 168)');
select is(pg_temp.decide(pg_temp.id('d'), 71, 'open', 'vendor_contacted')->>'status','vendor_contacted','Dispute: operations records an update through admin_decide_dispute');
select is(pg_temp.dmails(pg_temp.id('d')),1::bigint,'Dispute: one email is queued');
select results_eq($$select kind, user_id, state, request_id from private.homeowner_email_notices where dispute_id=pg_temp.id('d') and kind='dispute_update'$$,
 $$select 'dispute_update'::text, pg_temp.u(1), 'pending'::text, job_id from public.disputes where id=pg_temp.id('d')$$,'It is pending, for the homeowner, and names the service');
select is(pg_temp.decide(pg_temp.id('d'), 71, 'open', 'vendor_contacted')->>'replayed','true','Dispute: the same decision replayed');
select is(pg_temp.dmails(pg_temp.id('d')),1::bigint,'queues nothing more');
select is(pg_temp.decide(pg_temp.id('d'), 72, 'vendor_contacted', 'resolved')->>'status','resolved','Dispute: operations then resolves it');
select is(pg_temp.dmails(pg_temp.id('d')),2::bigint,'Dispute: one email per recorded change');
select is(public.homeowner_email_claim(pg_temp.dmail(pg_temp.id('d'), false))->>'state','skipped','Dispute: the earlier update''s email is not sent once a later one exists');
select is((select last_error from private.homeowner_email_notices where id=pg_temp.dmail(pg_temp.id('d'), false)),'Not sent: a later dispute update replaced it','and says why');
insert into mail_fixture select 'd', public.homeowner_email_claim(pg_temp.dmail(pg_temp.id('d'), true));
select is((select value->>'claimed' from mail_fixture where key='d'),'true','Dispute: the latest update''s email is claimed');
select is((select value->>'kind' from mail_fixture where key='d'),'dispute_update','as its kind');
select is((select value->>'recipient' from mail_fixture where key='d'),'more-emails-1@example.invalid','to the homeowner''s confirmed address');
select is((select count(*) from private.homeowner_email_notices where dispute_id is not null and user_id<>pg_temp.u(1)),0::bigint,'Dispute: the provider is not emailed');

-- Test mode holds them back like any other email.
insert into fx values ('t3', pg_temp.ticket(1, 80));
select pg_temp.reply(5, pg_temp.id('t3'), 81);
update private.homeowner_email_settings set test_recipients=array['someone-else@example.invalid'];
select is(public.homeowner_email_claim(pg_temp.tmail(pg_temp.id('t3'),81))->>'state','skipped','Test mode holds the support-reply email back');
select is(pg_temp.twhy(pg_temp.id('t3'),81),'Not sent: test mode is on and this address is not on the test list','and says why');
update private.homeowner_email_settings set test_recipients='{}';

-- Safety.
select is((select count(*) from private.homeowner_email_notices where kind in ('replacement_proposed','support_reply','dispute_update') and user_id<>pg_temp.u(1)),0::bigint,'Every homeowner email of these kinds is for the homeowner');
select is((select count(*) from private.homeowner_email_notices where kind='provider_support_reply' and user_id<>pg_temp.u(3)),0::bigint,'Every provider support email is for the provider who asked');
select is((select count(*) from private.homeowner_email_notices where state='skipped' and last_error not like 'Not sent: %'),0::bigint,'Every email not sent says why');

select * from finish();
rollback;
