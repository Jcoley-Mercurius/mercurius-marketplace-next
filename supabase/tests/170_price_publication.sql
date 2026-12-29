-- #376 (L-04): publishing the payable price of a one-time booking. Two finance operators work through the
-- signed-in commands only: prepare → approve (a different person) → publish. Covers a fixed price and an
-- accepted quote end to end (price → checkout → payment → start), the closed gate, roles, and every change that
-- voids an approval. Payments are synthetic events; nothing reaches Stripe. Rolled back. Synthetic data only.
-- along the way. Payments are synthetic events only: nothing is sent to Stripe or a bank, no refund
-- or ACH is executed, and promotions stay refused. Rolled back. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 homeowner A, 2 homeowner B, 3 provider P, 4 provider Q, 5–6 finance operators, 7 operator without
-- finance authority.
insert into auth.users(id,email) select ('17000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'price-'||n||'@example.invalid'
  from generate_series(1,7) n;
delete from public.user_roles where user_id in (select ('17000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from generate_series(3,7) n);
insert into public.user_roles(user_id,role) values
 ('17000000-0000-4000-8000-000000000003','vendor'),('17000000-0000-4000-8000-000000000004','vendor'),
 ('17000000-0000-4000-8000-000000000005','admin'),('17000000-0000-4000-8000-000000000006','admin'),
 ('17000000-0000-4000-8000-000000000007','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('17000000-0000-4000-8000-000000000005','17000000-0000-4000-8000-000000000006','Synthetic'),
 ('17000000-0000-4000-8000-000000000006','17000000-0000-4000-8000-000000000005','Synthetic');
insert into public.service_categories(id,name) values ('synthetic-pp-cat','Synthetic journeys');
insert into public.services_catalog(id,name,category_id,one_time_price,weekly_price,monthly_price,default_frequency,available_frequencies,is_active,pricing_mode) values
 ('synthetic-pp-lawn','Synthetic journey lawn','synthetic-pp-cat',60,40,120,'weekly','{one-time,weekly,monthly}',true,'fixed'),
 ('synthetic-pp-tree','Synthetic journey tree work','synthetic-pp-cat',0,null,0,'one-time','{one-time}',true,'custom_quote');
insert into public.coverage_areas(zip_code,city,is_active,has_waitlist) values ('00170','Synthetic',true,false);
insert into private.r0_lee_zips values ('00170');
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
  select ('17000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'00170',s,'17000000-0000-4000-8000-000000000005'
  from unnest(array[1,2]) n, unnest(array['synthetic-pp-lawn','synthetic-pp-tree']) s;
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('17020000-0000-4000-8000-000000000001','17000000-0000-4000-8000-000000000003','Synthetic journey provider P',true,true),
 ('17020000-0000-4000-8000-000000000002','17000000-0000-4000-8000-000000000004','Synthetic journey provider Q',true,true);
insert into public.contractor_service_zips(contractor_id,zip_code) values
 ('17020000-0000-4000-8000-000000000001','00170'),('17020000-0000-4000-8000-000000000002','00170');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review) values
 ('17040000-0000-4000-8000-000000000001','17020000-0000-4000-8000-000000000001','synthetic-pp-lawn','Synthetic journey lawn','fixed','weekly',true,false),
 ('17040000-0000-4000-8000-000000000002','17020000-0000-4000-8000-000000000001','synthetic-pp-tree','Synthetic journey tree quote','custom_quote','one-time',true,false);
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('17050000-0000-4000-8000-000000000001','17040000-0000-4000-8000-000000000001','Weekly',40,'weekly',0,'[]'),
 ('17050000-0000-4000-8000-000000000002','17040000-0000-4000-8000-000000000001','One time',60,'one-time',1,'[]');

-- Harness (as SQL 098) ----------------------------------------------------------------------------
create temp table fx(key text primary key, id uuid);
grant select, insert on fx to authenticated;
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('17000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select id from fx where key = k $$;
create function pg_temp.k(n integer) returns uuid language sql as $$ select ('17070000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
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
    'location',jsonb_build_object('address','1 Synthetic Way','city','Synthetic','state','FL','zip_code','00170'),
    'preferred_time','Synthetic window','selections',jsonb_build_array(p_selection)))) $$;
create function pg_temp.lawn(p_frequency text, p_tier uuid, p_total numeric) returns jsonb language sql as $$
  select jsonb_build_object('service_id','synthetic-pp-lawn','frequency',p_frequency,'package_id','17040000-0000-4000-8000-000000000001',
    'tier_id',p_tier,'preferred_contractor_id','17020000-0000-4000-8000-000000000001',
    'expected',jsonb_build_object('pricing_mode','fixed','total',p_total)) $$;
create function pg_temp.submit(p_user integer, p_key text, p_selection jsonb) returns uuid language sql as $$
  select (pg_temp.submit_raw(p_user, p_key, p_selection)#>>'{requests,0,request_id}')::uuid $$;
create function pg_temp.one_time(p_user integer, p_key text) returns uuid language sql as $$
  select pg_temp.submit(p_user, p_key, pg_temp.lawn('one-time','17050000-0000-4000-8000-000000000002',60)) $$;
create function pg_temp.offer(p_request uuid) returns void language sql as $$
  select private.offer_next_for_request_internal(p_request) $$;
create function pg_temp.accept(p_user integer, p_request uuid) returns jsonb language sql as $$
  select pg_temp.call(p_user, format('select to_jsonb(public.vendor_accept_job(%L))', p_request)) $$;
create function pg_temp.day(n integer) returns timestamp language sql stable as $$
  select (now() at time zone 'America/New_York')::date + n + time '09:00' $$;
create function pg_temp.appointment(p_job uuid, p_key integer, p_day integer) returns jsonb language sql as $$
  select pg_temp.call(5, format('select public.admin_record_appointment(%L,%L,%L,%L,null,%L)',
    p_job, pg_temp.k(p_key), pg_temp.day(p_day) at time zone 'America/New_York', pg_temp.day(p_day), 'Synthetic: agreed by phone')) $$;
create function pg_temp.checkout(p_user integer, p_snapshot uuid) returns uuid language sql as $$
  select (pg_temp.call(p_user, format('select to_jsonb(public.money_prepare_checkout(%L,''full''))', p_snapshot))->>'id')::uuid $$;
-- A synthetic payment-provider event, received and processed as the webhook does (no network).
create function pg_temp.event(p_id text, p_type text, p_payload jsonb) returns text language plpgsql as $$
begin
  perform public.money_receive_event(p_id, p_type, p_payload);
  return public.money_process_event(p_id);
end $$;
create function pg_temp.start(p_user integer, p_job uuid, p_key integer) returns jsonb language sql as $$
  select pg_temp.call(p_user, format('select public.start_job(%L,%L,null)', p_job, pg_temp.k(p_key))) $$;
create function pg_temp.st(p_job uuid) returns text language sql as $$ select status::text from public.service_requests where id = p_job $$;
create function pg_temp.obligation(p_job uuid) returns uuid language sql as $$ select id from public.money_obligations where service_request_id = p_job $$;

-- Price commands ----------------------------------------------------------------------------------
create function pg_temp.preview(p_user integer, p_job uuid) returns jsonb language sql as $$
  select pg_temp.call(p_user, format('select public.money_price_preview(%L)', p_job)) $$;
create function pg_temp.price_sql(p_job uuid, p_key text, p_tax bigint, p_evidence text, p_version text default null, p_until timestamptz default null) returns text language sql as $$
  select format('select public.money_operator_request_price(%L,%L,%L,%L,%L,%L,%L)', p_job, coalesce(p_version, pg_temp.preview(5, p_job)->>'source_version'),
    p_tax, p_evidence, coalesce(p_until, now()+interval '2 days'), 'Synthetic price check', p_key) $$;
create function pg_temp.prepare(p_job uuid, p_key text, p_tax bigint default 0, p_evidence text default 'Synthetic rule reference') returns uuid language sql as $$
  select (pg_temp.call(5, pg_temp.price_sql(p_job, p_key, p_tax, p_evidence))->>'request_id')::uuid $$;
create function pg_temp.approve_sql(p_review uuid) returns text language sql as $$
  select format('select public.money_operator_approve_review(%L,''Checked against the source'')', p_review) $$;
create function pg_temp.run_sql(p_review uuid) returns text language sql as $$
  select format('select public.money_operator_execute_review(%L)', p_review) $$;
create function pg_temp.review(p_user integer, p_review uuid) returns jsonb language sql as $$
  select v from jsonb_array_elements(pg_temp.call(p_user,'select public.money_finance_operations()')->'requests') v where v->>'request_id'=p_review::text $$;
create function pg_temp.queued(p_job uuid) returns jsonb language sql as $$
  select v from jsonb_array_elements(pg_temp.call(6,'select public.money_price_queue()')->'items') v where v->>'request_id'=p_job::text $$;
-- The message a call raises, or 'ok'.
create function pg_temp.msg(p_user integer, p_sql text) returns text language plpgsql as $$
begin
  perform pg_temp.call(p_user, 'select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from ('||p_sql||') x');
  return 'ok';
exception when others then return sqlerrm;
end $$;
create function pg_temp.snap(p_job uuid) returns uuid language sql as $$ select current_snapshot_id from public.money_obligations where service_request_id=p_job $$;
create function pg_temp.scheduled(p_label text, p_key text) returns void language plpgsql as $$
declare j uuid:=pg_temp.one_time(1,p_key);
begin
  perform pg_temp.offer(j); perform pg_temp.accept(3,j); insert into fx values(p_label,j);
end $$;
create function pg_temp.gate(p_on boolean) returns void language sql as $$
  update private.money_feature_gates set enabled=p_on,reason='Synthetic test' where name='price_publication' $$;

-- END CONCURRENCY SETUP
-- A. Closed by default, and who may call -----------------------------------------------------------
select is((select enabled from private.money_feature_gates where name='price_publication'), false, 'A1 price publication starts off');
select pg_temp.scheduled('fixed','17000000-0000-4000-8000-0000000000a1');
select is(pg_temp.st(pg_temp.id('fixed')), 'scheduled', 'A2 fixture: a scheduled one-time fixed booking');
select is(pg_temp.queued(pg_temp.id('fixed'))->>'price_state', 'none', 'A3 it waits in the price list');
select is(pg_temp.call(6,'select public.money_price_queue()')->>'active', 'false', 'A4 the list says publication is off');
select is(pg_temp.msg(5, pg_temp.price_sql(pg_temp.id('fixed'),'a5',0,'e')), 'Finance review not actionable: price_publication_off', 'A5 nothing is prepared while it is off');
select is((select count(*)::integer from public.money_review_requests where operation='snapshot'), 0, 'A6 and nothing was stored');
select is(array(select pg_temp.err(n, c) from unnest(array[1,3,7]) n, unnest(array['select public.money_price_queue()',
    format('select public.money_price_preview(%L)',pg_temp.id('fixed')), pg_temp.price_sql(pg_temp.id('fixed'),'a7',0,'e')]) c),
  array_fill('42501'::text, array[9]), 'A7 homeowner, provider and an operator without finance authority are refused everywhere');
select is(array(select has_function_privilege('anon',o,'execute') from unnest(array['public.money_price_queue()','public.money_price_preview(uuid)',
    'public.money_operator_request_price(uuid,text,bigint,text,timestamptz,text,text)']) o), array[false,false,false], 'A8 anonymous holds no grant');
select is(array(select has_function_privilege('authenticated',o,'execute') from unnest(array['private.money_price_breakdown(uuid)',
    'private.money_price_blocker(uuid,jsonb,jsonb)','public.money_publish_snapshot(uuid,jsonb,uuid,uuid)']) o), array[false,false,false], 'A9 the helpers and the kernel stay closed to browsers');
select pg_temp.gate(true);

-- B. Fixed price, end to end -----------------------------------------------------------------------
select is(pg_temp.preview(5,pg_temp.id('fixed')) - 'source_version', jsonb_build_object('kind','offering','service',6000,'addons',0,'discount',0,'subtotal',6000,
  'tax',null,'tax_evidence',null,'total',null,'discount_terms',null,'tip',0,'commission_rate_bps',1000,'commission',600,'provider_amount',5400),
  'B1 the preview shows the source price, 10% commission and provider amount, and leaves tax to be stated');
select is(pg_temp.err(5, pg_temp.price_sql(pg_temp.id('fixed'),'b2',null,'e')), '22023', 'B2 a fixed price needs a stated tax, even $0');
select is(pg_temp.err(5, pg_temp.price_sql(pg_temp.id('fixed'),'b3',0,' ')), '22023', 'B3 and its evidence');
select is(pg_temp.err(5, pg_temp.price_sql(pg_temp.id('fixed'),'b4',-1,'e')), '22023', 'B4 a negative tax is refused');
select is(pg_temp.err(5, pg_temp.price_sql(pg_temp.id('fixed'),'b5',0,'e','commercial-v2:other')), '40001', 'B5 a price read before the source changed is refused');
select is(pg_temp.err(5, pg_temp.price_sql(pg_temp.id('fixed'),'b6',0,'e',null,now()+interval '10 minutes')), '22023', 'B6 the payable-until time must leave time to check out');
insert into fx values('fixed-r', pg_temp.prepare(pg_temp.id('fixed'),'b7',420,'Synthetic rule reference'));
select is((pg_temp.review(6,pg_temp.id('fixed-r'))->'details') - array['payable_until','homeowner_name','service_type'], jsonb_build_object('service_request_id',pg_temp.id('fixed'),
  'payee_name','Synthetic journey provider P','kind','offering','commission_rate_bps',1000,'commission',600,'provider_amount',5400,'service',6000,'addons',0,
  'discount',0,'subtotal',6000,'tax',420,'tax_evidence','Synthetic rule reference','tip',0,'total',6420),
  'B7 the approver sees service, add-ons, discount, tax and evidence, tip, total, commission and provider amount');
select is(pg_temp.queued(pg_temp.id('fixed'))->>'open_request_id', pg_temp.id('fixed-r')::text, 'B8 the list points to the open review');
select is((pg_temp.call(5, pg_temp.price_sql(pg_temp.id('fixed'),'b7',420,'Synthetic rule reference',null,
  (select (command#>>'{terms,expires_at}')::timestamptz from public.money_review_requests where id=pg_temp.id('fixed-r'))))->>'request_id')::uuid, pg_temp.id('fixed-r'), 'B9 the same submission replays');
select is(pg_temp.err(5, pg_temp.approve_sql(pg_temp.id('fixed-r'))), '42501', 'B10 the person who prepared it cannot approve it');
select is(pg_temp.err(7, pg_temp.approve_sql(pg_temp.id('fixed-r'))), '42501', 'B11 nor can an operator without finance authority');
select isnt(pg_temp.err(5, pg_temp.run_sql(pg_temp.id('fixed-r'))), 'ok', 'B12 it cannot run unapproved');
select is(pg_temp.snap(pg_temp.id('fixed')), null, 'B13 no price is payable yet');
select is(pg_temp.err(6, pg_temp.approve_sql(pg_temp.id('fixed-r'))), 'ok', 'B14 a second finance operator approves');
select isnt(pg_temp.err(6, pg_temp.run_sql(pg_temp.id('fixed-r'))), 'ok', 'B15 the approver cannot run it');
select is(pg_temp.err(5, pg_temp.run_sql(pg_temp.id('fixed-r'))), 'ok', 'B16 the preparer publishes it');
select is((select to_jsonb(x) from (select service::bigint,addons::bigint,discount::bigint,tax::bigint,tip::bigint,total::bigint,commission_rate_bps,created_by,approved_by
    from public.money_snapshots where id=pg_temp.snap(pg_temp.id('fixed'))) x),
  jsonb_build_object('service',6000,'addons',0,'discount',0,'tax',420,'tip',0,'total',6420,'commission_rate_bps',1000,'created_by',pg_temp.u(5),'approved_by',pg_temp.u(6)),
  'B17 the published price is exactly what was approved, at 10%, with both people recorded');
select is(pg_temp.err(5, pg_temp.run_sql(pg_temp.id('fixed-r'))), 'ok', 'B18 a repeated run replays');
select is((select count(*)::integer from public.money_snapshots s join public.money_obligations o on o.id=s.obligation_id where o.service_request_id=pg_temp.id('fixed')), 1, 'B19 and still one published price');
select is(pg_temp.queued(pg_temp.id('fixed')), null, 'B20 it leaves the price list');
select pg_temp.appointment(pg_temp.id('fixed'),1,5);
select isnt(pg_temp.err(3, format('select public.start_job(%L,%L,null)',pg_temp.id('fixed'),pg_temp.k(2))), 'ok', 'B21 a published but unpaid price does not let work start');
insert into fx values('fixed-attempt', pg_temp.checkout(1,pg_temp.snap(pg_temp.id('fixed'))));
select is((select amount::bigint from public.money_checkout_attempts where id=pg_temp.id('fixed-attempt')), 6420::bigint, 'B22 the homeowner''s checkout is for the exact total');
select pg_temp.event('evt_pp_fixed','capture',jsonb_build_object('attempt_id',pg_temp.id('fixed-attempt'),'payment_id','pi_pp_fixed','amount',6420,'currency','usd'));
select is(pg_temp.err(3, format('select public.start_job(%L,%L,null)',pg_temp.id('fixed'),pg_temp.k(3))), 'ok', 'B23 once paid, the provider starts');
select is(pg_temp.msg(5, pg_temp.price_sql(pg_temp.id('fixed'),'b24',0,'e')), 'Finance review not actionable: checkout_started', 'B24 a booking with a checkout is not priced again');

-- C. Accepted quote, end to end --------------------------------------------------------------------
create function pg_temp.quoted(p_label text, p_key text, p_quote uuid) returns void language plpgsql as $$
declare j uuid:=pg_temp.submit(1,p_key,jsonb_build_object('service_id','synthetic-pp-tree','frequency','one-time','package_id','17040000-0000-4000-8000-000000000002',
  'preferred_contractor_id','17020000-0000-4000-8000-000000000001','expected',jsonb_build_object('pricing_mode','quote')));
begin
  perform pg_temp.offer(j); perform pg_temp.accept(3,j); insert into fx values(p_label,j);
  -- No command confirms a quote's tax yet (#377), so the confirmed itemized quote is a fixture, as in SQL 023.
  insert into public.request_quotes(id,request_id,revision,amount,sender_id,reason) values(p_quote,j,1,117,pg_temp.u(5),'Synthetic quote');
  insert into public.request_quote_terms(quote_id,request_id,items,scope,service_cents,addons_cents,discount_cents,subtotal_cents,tax_status,tax_cents,tax_basis,total_cents,payment_terms,policy_version)
    values(p_quote,j,'[{"kind":"service","description":"Synthetic","quantity":1,"unit_cents":10500,"amount_cents":10500},{"kind":"addon","description":"Haul","quantity":1,"unit_cents":1000,"amount_cents":1000},{"kind":"discount","description":"Loyal","quantity":1,"unit_cents":500,"amount_cents":500}]',
      'Synthetic scope',10500,1000,500,11000,'confirmed',700,'Synthetic confirmed treatment',11700,'No deposit.','DEC-2026-045');
  update public.service_requests set current_quote_id=p_quote,quote_revision=1,quote_status='submitted',
    quote_expires_at=(select expires_at from public.request_quotes where id=p_quote),quote_amount=117 where id=j;
end $$;
select pg_temp.quoted('quote','17000000-0000-4000-8000-0000000000c1','17060000-0000-4000-8000-000000000001');
select is(pg_temp.st(pg_temp.id('quote')), 'scheduled', 'C1 fixture: a scheduled quoted booking');
select is(pg_temp.queued(pg_temp.id('quote'))->>'problem', 'quote_not_accepted', 'C2 the list says the quote is not accepted');
select is(pg_temp.err(5, format('select public.money_price_preview(%L)',pg_temp.id('quote'))), 'P0001', 'C3 an unaccepted quote has no price');
select pg_temp.call(1, format('select to_jsonb(public.homeowner_respond_to_quote(%L,true,%L))',pg_temp.id('quote'),'17060000-0000-4000-8000-000000000001'));
select is(pg_temp.preview(5,pg_temp.id('quote')) - 'source_version', jsonb_build_object('kind','quote','service',10500,'addons',1000,'discount',500,'subtotal',11000,
  'tax',700,'tax_evidence','Synthetic confirmed treatment','total',11700,'discount_terms','Discount itemized in the accepted quote, revision 1','tip',0,
  'commission_rate_bps',1000,'commission',1100,'provider_amount',9900), 'C4 the accepted quote supplies every amount, its tax and its evidence');
select is(pg_temp.err(5, pg_temp.price_sql(pg_temp.id('quote'),'c5',0,'e')), '22023', 'C5 an operator cannot restate the tax the homeowner accepted');
insert into fx values('quote-r', pg_temp.prepare(pg_temp.id('quote'),'c6',null,null));
select is(pg_temp.err(6, pg_temp.approve_sql(pg_temp.id('quote-r'))), 'ok', 'C6 a second operator approves');
select is(pg_temp.err(5, pg_temp.run_sql(pg_temp.id('quote-r'))), 'ok', 'C7 the preparer publishes');
insert into fx values('quote-attempt', pg_temp.checkout(1,pg_temp.snap(pg_temp.id('quote'))));
select is((select amount::bigint from public.money_checkout_attempts where id=pg_temp.id('quote-attempt')), 11700::bigint, 'C8 checkout is for the accepted quote total');
select pg_temp.appointment(pg_temp.id('quote'),4,5);
select isnt(pg_temp.err(3, format('select public.start_job(%L,%L,null)',pg_temp.id('quote'),pg_temp.k(5))), 'ok', 'C9 unpaid work does not start');
select pg_temp.event('evt_pp_quote','capture',jsonb_build_object('attempt_id',pg_temp.id('quote-attempt'),'payment_id','pi_pp_quote','amount',11700,'currency','usd'));
select is(pg_temp.err(3, format('select public.start_job(%L,%L,null)',pg_temp.id('quote'),pg_temp.k(6))), 'ok', 'C10 once paid, the provider starts');

-- D. Changes that void an approval -----------------------------------------------------------------
select pg_temp.scheduled('d','17000000-0000-4000-8000-0000000000d1');
insert into fx values('d-r', pg_temp.prepare(pg_temp.id('d'),'d1'));
select is(pg_temp.err(6, pg_temp.approve_sql(pg_temp.id('d-r'))), 'ok', 'D1 approved before each change below');
-- Runs the approved command after a change, then undoes the change. Returns the refusal and leaves no price.
create function pg_temp.after_change(p_change text) returns text language plpgsql as $$
declare refusal text; shown text;
begin
  begin
    execute p_change;
    shown:=pg_temp.review(5,pg_temp.id('d-r'))->>'blocker';
    refusal:=pg_temp.msg(5, pg_temp.run_sql(pg_temp.id('d-r')));
    if pg_temp.snap(pg_temp.id('d')) is not null then refusal:='PUBLISHED'; end if;
    raise exception 'undo' using errcode='RB001';
  exception when sqlstate 'RB001' then null;
  end;
  return coalesce(shown,'none')||' / '||refusal;
end $$;
select is(pg_temp.after_change($$update public.service_requests set contractor_id='17020000-0000-4000-8000-000000000002' where id=pg_temp.id('d')$$),
  'source_changed / Finance review not actionable: source_changed', 'D2 a different provider voids it');
select is(pg_temp.after_change($$update public.service_requests set description='Changed scope' where id=pg_temp.id('d')$$),
  'source_changed / Finance review not actionable: source_changed', 'D3 a changed scope voids it');
select is(pg_temp.after_change($$alter table public.package_tiers disable trigger trg_package_tiers_version_guard; update public.package_tiers set price=61 where id='17050000-0000-4000-8000-000000000002'$$),
  'source_changed / Finance review not actionable: source_changed', 'D4 a changed price voids it');
select is(pg_temp.after_change($$insert into private.money_commission_policies(standard_bps,promotional_bps,decision) values(1200,600,'Synthetic')$$),
  'commission_changed / Finance review not actionable: commission_changed', 'D5 a changed commission rate voids it');
select is(pg_temp.after_change($$select pg_temp.gate(false)$$),
  'price_publication_off / Finance review not actionable: price_publication_off', 'D6 switching publication off stops an approved request');
select is(pg_temp.after_change($$delete from public.money_authorities where user_id=pg_temp.u(6)$$),
  'none / Separate authenticated approval of exact financial command required', 'D7 an approver who lost finance authority no longer counts');
select is(pg_temp.err(5, pg_temp.run_sql(pg_temp.id('d-r'))), 'ok', 'D8 with nothing changed, the same approval publishes');
insert into fx values('d-r2', pg_temp.prepare(pg_temp.id('d'),'d9',100,'Corrected rule reference')), ('d-r3', pg_temp.prepare(pg_temp.id('d'),'d10',200,'Another correction'));
select pg_temp.call(6, pg_temp.approve_sql(pg_temp.id('d-r2'))), pg_temp.call(6, pg_temp.approve_sql(pg_temp.id('d-r3')));
select is(pg_temp.err(5, pg_temp.run_sql(pg_temp.id('d-r2'))), 'ok', 'D9 before checkout a price can be corrected by a new review');
select is(pg_temp.msg(5, pg_temp.run_sql(pg_temp.id('d-r3'))), 'Finance review not actionable: price_changed', 'D10 a competing review of the replaced price is void');
select is((select total::bigint from public.money_snapshots where id=pg_temp.snap(pg_temp.id('d'))), 6100::bigint, 'D11 the corrected price is the payable one');
-- Accepted quote: a replaced quote pointer voids it.
select pg_temp.quoted('q2','17000000-0000-4000-8000-0000000000d2','17060000-0000-4000-8000-000000000002');
select pg_temp.call(1, format('select to_jsonb(public.homeowner_respond_to_quote(%L,true,%L))',pg_temp.id('q2'),'17060000-0000-4000-8000-000000000002'));
insert into fx values('q2-r', pg_temp.prepare(pg_temp.id('q2'),'d12',null,null));
select is(private.money_price_blocker(pg_temp.id('q2'),q.command,jsonb_set(q.terms,'{quote}','"17060000-0000-4000-8000-000000000009"')), 'source_changed', 'D12 a review of another quote is void')
  from public.money_review_requests q where q.id=pg_temp.id('q2-r');
select is(private.money_price_blocker(pg_temp.id('q2'),jsonb_set(q.command,'{terms,expires_at}',to_jsonb(now()+interval '5 minutes')),q.terms), 'terms_expired', 'D13 a price about to expire is void')
  from public.money_review_requests q where q.id=pg_temp.id('q2-r');

-- E. What this does not price ----------------------------------------------------------------------
insert into fx values('weekly', pg_temp.submit(1,'17000000-0000-4000-8000-0000000000e1',pg_temp.lawn('weekly','17050000-0000-4000-8000-000000000001',40)));
select is(pg_temp.err(5, format('select public.money_price_preview(%L)',pg_temp.id('weekly'))), '22023', 'E1 a recurring booking is refused by name');
select is(pg_temp.queued(pg_temp.id('weekly')), null, 'E2 and is not listed');
select is(pg_temp.err(5, format('select public.money_price_preview(%L)',gen_random_uuid())), 'P0002', 'E3 an unknown booking is refused');
select * from finish();
rollback;
