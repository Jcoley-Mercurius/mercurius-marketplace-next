-- TRACE-187: go-live rehearsal for the five homeowner emails. Each email is queued by the real
-- command that causes it (not by a direct write to the request, as SQL 150, 152, 155 and 156 do),
-- claimed as the dispatcher claims it, and refused once it is no longer true:
--   provider_confirmed  vendor_accept_job
--   completion_confirm  vendor_complete_job
--   quote_ready         admin_send_itemized_quote
--   service_cancelled   record_job_operation (customer_cancel)
--   plan_ready          submit_service_requests (two services) + vendor_accept_job + money_publish_snapshot
-- Harness as SQL 109. Payments are synthetic events only; nothing is sent to Stripe, a bank or an
-- email provider. Rolled back. Synthetic data only; addresses are example.invalid.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 homeowner, 3 provider P, 5-6 operators with finance authority.
insert into auth.users(id,email,email_confirmed_at) select ('15700000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'go-live-'||n||'@example.invalid',now()
  from unnest(array[1,3,5,6]) n;
delete from public.user_roles where user_id in (select ('15700000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from unnest(array[3,5,6]) n);
insert into public.user_roles(user_id,role) values
 ('15700000-0000-4000-8000-000000000003','vendor'),('15700000-0000-4000-8000-000000000005','admin'),('15700000-0000-4000-8000-000000000006','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('15700000-0000-4000-8000-000000000005','15700000-0000-4000-8000-000000000006','Synthetic'),
 ('15700000-0000-4000-8000-000000000006','15700000-0000-4000-8000-000000000005','Synthetic');
insert into public.service_categories(id,name) values ('synthetic-gl-cat','Synthetic go-live');
insert into public.services_catalog(id,name,category_id,one_time_price,weekly_price,monthly_price,default_frequency,available_frequencies,is_active,pricing_mode) values
 ('synthetic-gl-lawn','Synthetic go-live lawn','synthetic-gl-cat',60,40,120,'weekly','{one-time,weekly,monthly}',true,'fixed'),
 ('synthetic-gl-pool','Synthetic go-live pool','synthetic-gl-cat',80,null,0,'one-time','{one-time}',true,'fixed'),
 ('synthetic-gl-tree','Synthetic go-live tree work','synthetic-gl-cat',0,null,0,'one-time','{one-time}',true,'custom_quote');
insert into public.coverage_areas(zip_code,city,is_active,has_waitlist) values ('00157','Synthetic',true,false);
insert into private.r0_lee_zips values ('00157');
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
  select '15700000-0000-4000-8000-000000000001','00157',s,'15700000-0000-4000-8000-000000000005'
  from unnest(array['synthetic-gl-lawn','synthetic-gl-pool','synthetic-gl-tree']) s;
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('15720000-0000-4000-8000-000000000001','15700000-0000-4000-8000-000000000003','Synthetic go-live provider P',true,true);
insert into public.contractor_service_zips(contractor_id,zip_code) values ('15720000-0000-4000-8000-000000000001','00157');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review) values
 ('15740000-0000-4000-8000-000000000001','15720000-0000-4000-8000-000000000001','synthetic-gl-lawn','Synthetic go-live lawn','fixed','weekly',true,false),
 ('15740000-0000-4000-8000-000000000002','15720000-0000-4000-8000-000000000001','synthetic-gl-tree','Synthetic go-live tree quote','custom_quote','one-time',true,false),
 ('15740000-0000-4000-8000-000000000003','15720000-0000-4000-8000-000000000001','synthetic-gl-pool','Synthetic go-live pool','fixed','one-time',true,false);
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('15750000-0000-4000-8000-000000000001','15740000-0000-4000-8000-000000000001','Weekly',40,'weekly',0,'[]'),
 ('15750000-0000-4000-8000-000000000002','15740000-0000-4000-8000-000000000001','One time',60,'one-time',1,'[]'),
 ('15750000-0000-4000-8000-000000000003','15740000-0000-4000-8000-000000000003','One time',80,'one-time',0,'[]');

-- Harness (as SQL 109) ----------------------------------------------------------------------------
create temp table fx(key text primary key, id uuid);
grant select, insert on fx to authenticated;
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('15700000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select id from fx where key = k $$;
create function pg_temp.k(n integer) returns uuid language sql as $$ select ('15770000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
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
    'location',jsonb_build_object('address','1 Synthetic Way','city','Synthetic','state','FL','zip_code','00157'),
    'preferred_time','Synthetic window','selections',jsonb_build_array(p_selection)))) $$;
create function pg_temp.lawn(p_frequency text, p_tier uuid, p_total numeric) returns jsonb language sql as $$
  select jsonb_build_object('service_id','synthetic-gl-lawn','frequency',p_frequency,'package_id','15740000-0000-4000-8000-000000000001',
    'tier_id',p_tier,'preferred_contractor_id','15720000-0000-4000-8000-000000000001',
    'expected',jsonb_build_object('pricing_mode','fixed','total',p_total)) $$;
create function pg_temp.submit(p_user integer, p_key text, p_selection jsonb) returns uuid language sql as $$
  select (pg_temp.submit_raw(p_user, p_key, p_selection)#>>'{requests,0,request_id}')::uuid $$;
create function pg_temp.one_time(p_user integer, p_key text) returns uuid language sql as $$
  select pg_temp.submit(p_user, p_key, pg_temp.lawn('one-time','15750000-0000-4000-8000-000000000002',60)) $$;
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
    'tax_evidence','synthetic-tax-decision','reason','Synthetic go-live review','expires_at',now()+interval '2 days') $$;
-- Two-person commercial review: operator 6 approves, operator 5 publishes.
create function pg_temp.publish(request uuid, cents bigint) returns uuid language plpgsql as $$
declare terms jsonb:=pg_temp.terms(request, cents); prior text:=current_setting('request.jwt.claims',true);
begin
  perform set_config('request.jwt.claims','{"role":"authenticated","sub":"15700000-0000-4000-8000-000000000006"}',true);
  perform public.money_approve_review('15700000-0000-4000-8000-000000000005',
    jsonb_build_object('operation','snapshot','request',request,'terms',terms),'Independent journey review');
  perform set_config('request.jwt.claims',coalesce(prior,''),true);
  return public.money_publish_snapshot(request,terms,'15700000-0000-4000-8000-000000000005','15700000-0000-4000-8000-000000000006');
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
  select pg_temp.call(p_user, format('select public.record_job_operation(%L,%L,%L,''Synthetic go-live operation'',null,false,%L)',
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

select pg_temp.call(5, $$select to_jsonb(public.set_completion_evidence_rule('synthetic-gl-lawn', 2, 'Synthetic two-photo rule'))$$);

-- 0. Switched off (as shipped): the real commands run and nothing is queued.
select is((select enabled from private.homeowner_email_settings),false,'Homeowner emails ship switched off');
insert into fx values ('off', pg_temp.one_time(1, 'gl-off-000000000001'));
select pg_temp.offer(pg_temp.id('off'));
select pg_temp.accept(3, pg_temp.id('off'));
select is(pg_temp.st(pg_temp.id('off')),'scheduled','Switched off: the provider''s acceptance still schedules the request');
select pg_temp.cancel(pg_temp.id('off'), 1);
select is(pg_temp.st(pg_temp.id('off')),'cancelled','Switched off: the cancellation still happens');
select is((select count(*) from private.homeowner_email_notices),0::bigint,'Switched off: no email is queued by either command');

update private.homeowner_email_settings set enabled=true;

-- 1. Provider confirmed: vendor_accept_job.
insert into fx values ('a', pg_temp.one_time(1, 'gl-a-0000000000001'));
select pg_temp.offer(pg_temp.id('a'));
select is(pg_temp.mails(pg_temp.id('a'),'provider_confirmed'),0::bigint,'Provider confirmed: an offer alone queues nothing');
select pg_temp.accept(3, pg_temp.id('a'));
select is(pg_temp.st(pg_temp.id('a')),'scheduled','Provider confirmed: the provider accepts through vendor_accept_job');
select is(pg_temp.mails(pg_temp.id('a'),'provider_confirmed'),1::bigint,'Provider confirmed: the acceptance queues one email');
select is((select count(*) from public.notifications where user_id=pg_temp.u(1) and related_request_id=pg_temp.id('a') and title='Provider accepted your service'),1::bigint,
 'Provider confirmed: the in-app notice is still written, once');
insert into mail_fixture select 'a-confirmed', pg_temp.claim(pg_temp.id('a'),'provider_confirmed');
select is((select value->>'claimed' from mail_fixture where key='a-confirmed'),'true','Provider confirmed: the dispatcher''s claim succeeds');
select is((select value->>'recipient' from mail_fixture where key='a-confirmed'),'go-live-1@example.invalid','Provider confirmed: addressed to the homeowner''s confirmed address');
select is(pg_temp.sent(pg_temp.id('a'),'provider_confirmed',(select value from mail_fixture where key='a-confirmed')),'sent','Provider confirmed: the result is recorded');

-- 2. Completion: payment, start_job, vendor_complete_job.
select pg_temp.pay(pg_temp.id('a'), 6000, 'a');
select pg_temp.start(3, pg_temp.id('a'), 10);
select is(pg_temp.st(pg_temp.id('a')),'in_progress','Completion: the paid job starts');
select is(pg_temp.complete(3, pg_temp.id('a'), pg_temp.photos(pg_temp.id('a'))),'ok','Completion: the provider completes through vendor_complete_job');
select is(pg_temp.mails(pg_temp.id('a'),'completion_confirm'),1::bigint,'Completion: marking the job complete queues one email');
select is(pg_temp.mails(pg_temp.id('a'),'provider_confirmed'),1::bigint,'Completion: and no second provider-confirmed email');
insert into mail_fixture select 'a-done', pg_temp.claim(pg_temp.id('a'),'completion_confirm');
select is((select value->>'claimed' from mail_fixture where key='a-done'),'true','Completion: claimed while the job waits for the homeowner');
select is(pg_temp.sent(pg_temp.id('a'),'completion_confirm',(select value from mail_fixture where key='a-done')),'sent','Completion: the result is recorded');
select is(pg_temp.confirm(1, pg_temp.id('a'))->>'outcome','confirmed','Completion: the homeowner then confirms');

-- 2b. A completion the homeowner confirms before the email goes out is not emailed.
insert into fx values ('b', pg_temp.one_time(1, 'gl-b-0000000000001'));
select pg_temp.offer(pg_temp.id('b'));
select pg_temp.accept(3, pg_temp.id('b'));
select pg_temp.pay(pg_temp.id('b'), 6000, 'b');
select pg_temp.start(3, pg_temp.id('b'), 20);
select is(pg_temp.claim(pg_temp.id('b'),'provider_confirmed')->>'state','skipped','Provider confirmed: not sent once the work has started');
select is(pg_temp.complete(3, pg_temp.id('b'), pg_temp.photos(pg_temp.id('b'))),'ok','Completion (confirmed first): the provider completes');
select is(pg_temp.confirm(1, pg_temp.id('b'))->>'outcome','confirmed','Completion (confirmed first): the homeowner confirms through homeowner_confirm_completion');
select is(pg_temp.claim(pg_temp.id('b'),'completion_confirm')->>'state','skipped','Completion (confirmed first): the email is not sent');

-- 3. Quote ready: vendor_propose_quote, admin_send_itemized_quote.
insert into fx values ('q', pg_temp.submit(1, 'gl-q-0000000000001', jsonb_build_object('service_id','synthetic-gl-tree','frequency','one-time',
  'package_id','15740000-0000-4000-8000-000000000002','preferred_contractor_id','15720000-0000-4000-8000-000000000001',
  'expected',jsonb_build_object('pricing_mode','quote'))));
select pg_temp.offer(pg_temp.id('q'));
select pg_temp.accept(3, pg_temp.id('q'));
select is(pg_temp.mails(pg_temp.id('q'),'provider_confirmed'),1::bigint,'Quote: the provider''s acceptance of a quote request queues its provider-confirmed email');
select is(pg_temp.err(3, format('select public.vendor_propose_quote(%L,''[{"kind":"labor","description":"Limb removal","quantity":1,"unit_cents":30000}]'',''Scope'',0)', pg_temp.id('q'))),
  'ok','Quote: the provider proposes');
select is(pg_temp.mails(pg_temp.id('q'),'quote_ready'),0::bigint,'Quote: a proposal the operator has not sent queues nothing');
select is(pg_temp.err(5, format('select public.admin_send_itemized_quote(%L,''[{"kind":"labor","description":"Limb removal","quantity":1,"unit_cents":30000}]'',''Scope'',''Send'',0)', pg_temp.id('q'))),
  'ok','Quote: the operator sends it through admin_send_itemized_quote');
select is(pg_temp.mails(pg_temp.id('q'),'quote_ready'),1::bigint,'Quote: sending it queues one email');
select is((select quote_id from private.homeowner_email_notices where id=pg_temp.mail_id(pg_temp.id('q'),'quote_ready')),
  (select current_quote_id from public.service_requests where id=pg_temp.id('q')),'Quote: tied to the quote that was sent');
select is(pg_temp.in_app('Itemized quote ready to review'),1::bigint,'Quote: the in-app notice is still written, once');
create temp table first_quote as select pg_temp.mail_id(pg_temp.id('q'),'quote_ready') id;
select is(pg_temp.err(5, format('select public.admin_send_itemized_quote(%L,''[{"kind":"labor","description":"Limb removal","quantity":1,"unit_cents":32000}]'',''Scope'',''Revised'',1)', pg_temp.id('q'))),
  'ok','Quote: the operator sends a revised quote');
select is(pg_temp.mails(pg_temp.id('q'),'quote_ready'),2::bigint,'Quote: the revision queues its own email');
select is(public.homeowner_email_claim((select id from first_quote))->>'state','skipped','Quote: the email for the replaced quote is not sent');
select is((select public.homeowner_email_claim(n.id)->>'claimed' from private.homeowner_email_notices n
  where n.quote_id=(select current_quote_id from public.service_requests where id=pg_temp.id('q'))),'true','Quote: the email for the current quote is claimed');

-- 4. Service cancelled: job_cancellation_preview, record_job_operation.
insert into fx values ('c', pg_temp.one_time(1, 'gl-c-0000000000001'));
select pg_temp.offer(pg_temp.id('c'));
select pg_temp.accept(3, pg_temp.id('c'));
select pg_temp.cancel(pg_temp.id('c'), 30);
select is(pg_temp.st(pg_temp.id('c')),'cancelled','Cancelled: the homeowner cancels through record_job_operation');
select is(pg_temp.mails(pg_temp.id('c'),'service_cancelled'),1::bigint,'Cancelled: the cancellation queues one email');
select is(pg_temp.claim(pg_temp.id('c'),'provider_confirmed')->>'state','skipped','Cancelled: the unsent provider-confirmed email is not sent');
select is(pg_temp.claim(pg_temp.id('c'),'service_cancelled')->>'claimed','true','Cancelled: the cancellation email is claimed');
select pg_temp.cancel(pg_temp.id('c'), 30);
select is(pg_temp.mails(pg_temp.id('c'),'service_cancelled'),1::bigint,'Cancelled: a retry of the same cancellation queues nothing more');

-- 5. Plan ready: one submission of two services, both accepted, both prices published.
select is((select enabled from private.money_feature_gates where name='plan_checkout'),false,'Plan: the plan checkout gate ships closed');
update private.money_feature_gates set enabled=true where name='plan_checkout';
create temp table plan as select pg_temp.call(1, format('select public.submit_service_requests(%L,%L::jsonb)', 'gl-plan-00000000001', jsonb_build_object(
    'location',jsonb_build_object('address','1 Synthetic Way','city','Synthetic','state','FL','zip_code','00157'),
    'preferred_time','Synthetic window','selections',jsonb_build_array(
      pg_temp.lawn('one-time','15750000-0000-4000-8000-000000000002',60),
      jsonb_build_object('service_id','synthetic-gl-pool','frequency','one-time','package_id','15740000-0000-4000-8000-000000000003',
        'tier_id','15750000-0000-4000-8000-000000000003','preferred_contractor_id','15720000-0000-4000-8000-000000000001',
        'expected',jsonb_build_object('pricing_mode','fixed','total',80)))))) r;
insert into fx select 'p1', (r#>>'{requests,0,request_id}')::uuid from plan;
insert into fx select 'p2', (r#>>'{requests,1,request_id}')::uuid from plan;
select isnt(pg_temp.id('p2'),null,'Plan: one submission creates two requests');
select pg_temp.offer(pg_temp.id('p1'));
select pg_temp.accept(3, pg_temp.id('p1'));
select pg_temp.offer(pg_temp.id('p2'));
select pg_temp.accept(3, pg_temp.id('p2'));
select is(pg_temp.mails(pg_temp.id('p1'),'provider_confirmed')+pg_temp.mails(pg_temp.id('p2'),'provider_confirmed'),0::bigint,
 'Plan: a provider acceptance inside a plan queues no email of its own (TRACE-189); the plan-ready email covers it');
select pg_temp.publish(pg_temp.id('p1'), 6000);
select pg_temp.settle();
select is((select count(*) from private.homeowner_email_notices where kind='plan_ready'),0::bigint,'Plan: one confirmed price of two queues nothing');
select pg_temp.publish(pg_temp.id('p2'), 8000);
select pg_temp.settle();
select is(pg_temp.in_app('Your plan is ready'),1::bigint,'Plan: with both prices confirmed the in-app notice is written once');
select is((select count(*) from private.homeowner_email_notices where kind='plan_ready'),1::bigint,'Plan: and one plan-ready email is queued');
select is((select public.homeowner_email_claim(id)->>'claimed' from private.homeowner_email_notices where kind='plan_ready'),'true','Plan: it is claimed while the plan is payable');

-- 6. The whole outbox.
select results_eq($$select kind, count(*) from private.homeowner_email_notices group by kind order by kind$$,
 $$values ('completion_confirm'::text,2::bigint),('plan_ready',1::bigint),('provider_confirmed',4::bigint),('quote_ready',2::bigint),('service_cancelled',1::bigint)$$,
 'Outbox: every email in this rehearsal came from a real command, one per event');
select is((select count(*) from private.homeowner_email_notices where user_id<>pg_temp.u(1)),0::bigint,'Outbox: every email is for the homeowner; none for a provider or operator');
select is((select count(*) from private.homeowner_email_notices where state='skipped' and last_error not like 'Not sent: %'),0::bigint,'Outbox: every email not sent says why');
select is(pg_temp.call(5,'select public.admin_homeowner_emails()')->>'enabled','true','Outbox: the operator page read works for an admin');
select is(pg_temp.err(1,'select public.admin_homeowner_emails()'),'42501','Outbox: and is refused for a homeowner');

select * from finish();
rollback;
