begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- TRACE-172 / DEC-2026-088 (3), DEC-2026-089: one payment for a multi-service plan
-- (20261218001000). Synthetic fixture only.
insert into auth.users(id,raw_user_meta_data) values
 ('a1460000-0000-4000-8000-000000000001','{}'),('a1460000-0000-4000-8000-000000000002','{}'),
 ('a1460000-0000-4000-8000-000000000003','{}'),('a1460000-0000-4000-8000-000000000004','{}');
insert into public.user_roles(user_id,role) values('a1460000-0000-4000-8000-000000000003','admin'),('a1460000-0000-4000-8000-000000000004','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('a1460000-0000-4000-8000-000000000003','a1460000-0000-4000-8000-000000000004','Synthetic'),
 ('a1460000-0000-4000-8000-000000000004','a1460000-0000-4000-8000-000000000003','Synthetic');
insert into public.contractors(id,name,is_active,marketing_enabled) values('a1460000-0000-4000-8000-0000000000c1','Synthetic plan provider',true,true);
insert into public.coverage_areas(zip_code,city) values('00000','Synthetic') on conflict do nothing;
insert into public.contractor_service_zips(contractor_id,zip_code) values('a1460000-0000-4000-8000-0000000000c1','00000');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review)
 values('a1460000-0000-4000-8000-0000000000a1','a1460000-0000-4000-8000-0000000000c1',(select id from public.services_catalog where is_active order by id limit 1),'Synthetic offering','fixed','one-time',true,false);
insert into public.package_tiers(id,package_id,frequency,price,name) values('a1460000-0000-4000-8000-0000000000b1','a1460000-0000-4000-8000-0000000000a1','one-time',100,'Synthetic tier');
create function pg_temp.req(n integer) returns uuid language sql immutable as $$ select ('a1461000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,status,service_catalog_id,frequency,zip_code,pricing_mode,package_id,package_tier_id)
 select pg_temp.req(n),'a1460000-0000-4000-8000-000000000001','a1460000-0000-4000-8000-0000000000c1',
 'Synthetic service '||n,'Synthetic plan address','scheduled',(select service_id from public.vendor_packages where id='a1460000-0000-4000-8000-0000000000a1'),'one-time','00000','fixed',
 'a1460000-0000-4000-8000-0000000000a1','a1460000-0000-4000-8000-0000000000b1' from generate_series(1,13) n;
update public.service_requests r set pricing_inputs = jsonb_build_object('version','pricing-v2','package_id',p.id,'lineage_id',p.lineage_id,
    'revision_number',p.revision_number,'package_revision',private.package_revision_hash(p.id),'frequency',r.frequency,
    'answers',coalesce(r.package_question_answers,'{}'::jsonb),'priced_at',now())
  || private.price_selection(private.package_content(p.id),r.frequency,r.package_tier_id::text,r.package_question_answers,'[]'::jsonb),
  total_amount=coalesce(r.total_amount,t.price)
 from public.vendor_packages p, public.package_tiers t where p.id=r.package_id and t.id=r.package_tier_id and r.id in (select pg_temp.req(n) from generate_series(1,13) n);
insert into private.r0_lee_zips values ('00000') on conflict do nothing;
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
 select 'a1460000-0000-4000-8000-000000000001','00000',service_id,'a1460000-0000-4000-8000-000000000001'
 from public.vendor_packages where id='a1460000-0000-4000-8000-0000000000a1';

-- Plans: A = 1,2,3; B = 4,5; C = 6,7,8; D = 9,10; E = 11,12. Request 13 is in no plan.
create function pg_temp.plan(label text,variadic members integer[]) returns void language plpgsql as $$
declare sub uuid;
begin
 insert into public.service_request_submissions(customer_id,submission_key,payload_hash,result)
  values('a1460000-0000-4000-8000-000000000001','synthetic-plan-key-'||label,'\x00','{}') returning id into sub;
 insert into public.service_request_submission_items(submission_id,selection_index,service_request_id)
  select sub,ordinality-1,pg_temp.req(member) from unnest(members) with ordinality as x(member,ordinality);
end $$;
select pg_temp.plan('a',1,2,3); select pg_temp.plan('b',4,5); select pg_temp.plan('c',6,7,8); select pg_temp.plan('d',9,10); select pg_temp.plan('e',11,12);

create function pg_temp.publish(n integer) returns uuid language plpgsql as $$
declare previous text:=current_setting('request.jwt.claims',true); terms jsonb;
begin
 terms:=jsonb_build_object('service',10000,'addons',0,'discount',0,'adjustment',0,'subtotal',10000,'tax',700,'tip',0,'deposit',0,'total',10700,'currency','usd',
  'source_version',private.money_source(pg_temp.req(n))->>'version','policy_version','CFG-005','tax_evidence','synthetic-tax-decision','reason','Synthetic reviewed source','expires_at',now()+interval '1 day');
 perform set_config('request.jwt.claims','{"role":"authenticated","sub":"a1460000-0000-4000-8000-000000000004"}',true);
 perform public.money_approve_review('a1460000-0000-4000-8000-000000000003',jsonb_build_object('operation','snapshot','request',pg_temp.req(n),'terms',terms),'Synthetic second review');
 perform set_config('request.jwt.claims',coalesce(previous,''),true);
 return public.money_publish_snapshot(pg_temp.req(n),terms,'a1460000-0000-4000-8000-000000000003','a1460000-0000-4000-8000-000000000004');
end $$;
select pg_temp.publish(n) from unnest(array[1,2,4,5,6,7,8,9,10,11,13]) n;

create function pg_temp.obl(n integer) returns uuid language sql as $$ select id from public.money_obligations where service_request_id=pg_temp.req(n) $$;
create function pg_temp.snap(n integer) returns uuid language sql as $$ select current_snapshot_id from public.money_obligations where service_request_id=pg_temp.req(n) $$;
create function pg_temp.captured(n integer) returns bigint language sql as $$ select captured from public.money_obligations where service_request_id=pg_temp.req(n) $$;
create function pg_temp.as_user(n integer) returns void language sql as $$
 select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1460000-0000-4000-8000-00000000000'||n||'"}',true) $$;
-- The homeowner's calls run as the homeowner; everything else in this file runs as the owner role.
create function pg_temp.prepare(n integer,who integer default 1) returns jsonb language plpgsql as $$
declare previous text:=current_setting('request.jwt.claims',true); result jsonb;
begin
 perform pg_temp.as_user(who);
 begin result:=public.money_prepare_plan_checkout(pg_temp.req(n));
 exception when others then perform set_config('request.jwt.claims',coalesce(previous,''),true); raise; end;
 perform set_config('request.jwt.claims',coalesce(previous,''),true);
 return result;
end $$;
create function pg_temp.view(n integer,who integer default 1) returns jsonb language plpgsql as $$
declare previous text:=current_setting('request.jwt.claims',true); result jsonb;
begin
 perform pg_temp.as_user(who); result:=public.homeowner_plan_payment(pg_temp.req(n));
 perform set_config('request.jwt.claims',coalesce(previous,''),true); return result;
end $$;
create function pg_temp.single(n integer) returns public.money_checkout_attempts language plpgsql as $$
declare previous text:=current_setting('request.jwt.claims',true); result public.money_checkout_attempts;
begin
 perform pg_temp.as_user(1);
 begin result:=public.money_prepare_checkout(pg_temp.snap(n),'full');
 exception when others then perform set_config('request.jwt.claims',coalesce(previous,''),true); raise; end;
 perform set_config('request.jwt.claims',coalesce(previous,''),true);
 return result;
end $$;
create function pg_temp.event(label text,kind text,payload jsonb) returns text language plpgsql as $$
begin
 perform public.money_receive_event('evt_'||label,kind,payload);
 return public.money_process_event('evt_'||label);
end $$;
create function pg_temp.states(n integer) returns text language sql as $$
 select string_agg(x->>'state',',' order by ordinality) from jsonb_array_elements(pg_temp.view(n)->'services') with ordinality as t(x,ordinality) $$;
create function pg_temp.issues(n integer) returns jsonb language sql as $$ select private.money_obligation_reconciliation(pg_temp.obl(n),now())->'issues' $$;
create temp table plan_fixture(key text primary key,id uuid);

-- Privileges.
select ok(has_function_privilege('authenticated','public.money_prepare_plan_checkout(uuid)','EXECUTE'),'A homeowner can ask to pay for a plan');
select ok(not has_function_privilege('anon','public.money_prepare_plan_checkout(uuid)','EXECUTE'),'A visitor cannot');
select ok(not has_function_privilege('authenticated','public.money_attach_plan_checkout(uuid,text,text)','EXECUTE'),'The browser cannot attach a session');
select ok(not has_function_privilege('authenticated','public.money_flag_plan_checkout(uuid,text)','EXECUTE'),'The browser cannot flag a plan checkout');
select ok(not has_function_privilege('authenticated','public.money_process_plan_event(text)','EXECUTE'),'The browser cannot process plan events');
select ok(not has_function_privilege('service_role','public.money_process_plan_event(text)','EXECUTE'),'Plan events are processed only through money_process_event');
select ok(not has_function_privilege('authenticated','private.money_apply_capture(uuid,text,text,text)','EXECUTE'),'The browser cannot record a capture');
select ok(not has_function_privilege('authenticated','private.money_prepare_checkout_admitted(uuid,text)','EXECUTE'),'The browser cannot bypass the single-checkout wrapper');
select ok(not has_table_privilege('authenticated','public.money_plan_checkouts','INSERT') and not has_table_privilege('authenticated','public.money_plan_checkouts','UPDATE'),'Plan checkouts are not writable by the browser');

-- The gate is closed by default (DEC-2026-089 d).
select is((select enabled from private.money_feature_gates where name='plan_checkout'),false,'The plan checkout gate ships closed');
select throws_ok($$select pg_temp.prepare(4)$$,'55000','Plan checkout is not activated','A closed gate refuses a plan payment');
select is(pg_temp.view(4)->>'activated','false','The homeowner view reports the gate closed');
select is(pg_temp.view(4)->>'payable','false','A plan is not payable while the gate is closed');
select is((select count(*) from public.money_checkout_attempts where customer_id='a1460000-0000-4000-8000-000000000001'),0::bigint,'A refused plan payment creates no attempt');
update private.money_feature_gates set enabled=true where name='plan_checkout';

-- Ownership.
select throws_ok($$select pg_temp.prepare(4,2)$$,'42501','Homeowner authorization required','Another homeowner cannot pay for the plan');
select throws_ok($$select pg_temp.prepare(13)$$,'42501','Homeowner authorization required','A request outside any plan has no plan payment');
select is(pg_temp.view(4,2),null,'Another homeowner sees nothing about the plan');

-- DEC-2026-089 b: the payment waits for every service still in the plan.
select is(pg_temp.states(1),'ready,ready,confirming_price','A service without confirmed terms keeps the plan waiting');
select is(pg_temp.view(1)->>'payable','false','The plan is not payable while a service waits');
select throws_ok($$select pg_temp.prepare(1)$$,'55000','Plan not ready: every service needs confirmed terms','A waiting service refuses the plan payment');
select is((select count(*) from public.money_checkout_attempts where obligation_id in (pg_temp.obl(1),pg_temp.obl(2))),0::bigint,'A refused plan payment leaves no attempt behind');
update public.service_requests set status='matched',quote_status='submitted' where id=pg_temp.req(12);
select is(pg_temp.states(11),'ready,quote_needs_answer','A quote awaiting the homeowner keeps the plan waiting');
select throws_ok($$select pg_temp.prepare(11)$$,'55000','Plan not ready: every service needs confirmed terms','An unanswered quote refuses the plan payment');

-- DEC-2026-089 a: a removed (cancelled) service leaves the plan; the rest can be paid.
-- Fixture state written as owner maintenance (TRACE-131); the cancellation command is proven elsewhere.
set local mercurius.owner_maintenance = 'on';
update public.service_requests set status='cancelled' where id=pg_temp.req(3);
set local mercurius.owner_maintenance = 'off';
select is(pg_temp.states(1),'ready,ready,removed','A cancelled service is out of the plan');
select is(pg_temp.view(1)->>'payable','true','The rest of the plan is payable');
select is((pg_temp.view(1)->>'total')::bigint,21400::bigint,'The plan total is the sum of the remaining services');
insert into plan_fixture select 'a',(pg_temp.prepare(1)->>'id')::uuid;
select is((select amount from public.money_plan_checkouts where id=(select id from plan_fixture where key='a')),21400::bigint,'One checkout for the sum of the remaining services');
select is(jsonb_array_length(pg_temp.prepare(2)->'lines'),2,'The checkout lists one line per service');
select is((pg_temp.prepare(2)->>'id')::uuid,(select id from plan_fixture where key='a'),'Asking again returns the same plan checkout');
select is((select count(*) from public.money_checkout_attempts where plan_checkout_id=(select id from plan_fixture where key='a') and status='prepared' and mode='full' and amount=10700),2::bigint,
 'Each service has its own full-amount attempt, for its own total');
select is((select count(*) from public.money_plan_checkouts where submission_id=(select submission_id from public.service_request_submission_items where service_request_id=pg_temp.req(1))),1::bigint,'One open plan checkout per plan');
select throws_ok($$select pg_temp.single(1)$$,'55000','This service is being paid with its plan','A service in an open plan checkout has no separate checkout');

-- Session attachment, as the single checkout does it.
select throws_ok($$select public.money_attach_plan_checkout((select id from plan_fixture where key='a'),'bad','https://checkout.stripe.com/x')$$,'P0001','Invalid Stripe session','A malformed session is refused');
select lives_ok($$select public.money_attach_plan_checkout((select id from plan_fixture where key='a'),'cs_plan_a','https://checkout.stripe.com/plan-a')$$,'The session is attached');
select is((select status from public.money_plan_checkouts where id=(select id from plan_fixture where key='a')),'session_created','The plan checkout has its session');
select throws_ok($$select public.money_attach_plan_checkout((select id from plan_fixture where key='a'),'cs_other','https://checkout.stripe.com/other')$$,'P0001','Session reconciliation required','A second session is refused');
select is(pg_temp.prepare(1)->>'checkout_url','https://checkout.stripe.com/plan-a','A retry returns the same session');

-- Capture: only the plan's own event settles it, all or nothing.
select is(pg_temp.event('a_single','capture',jsonb_build_object('attempt_id',(select id from public.money_checkout_attempts where obligation_id=pg_temp.obl(1)),'payment_id','pi_a_single','amount',10700,'currency','usd')),
 'failed','A single-capture event cannot settle one service of a plan');
select is(pg_temp.event('a_short','plan_capture',jsonb_build_object('plan_checkout_id',(select id from plan_fixture where key='a'),'payment_id','pi_plan_a','amount',10700,'currency','usd')),
 'failed','A capture for the wrong amount is refused');
select is(pg_temp.captured(1)+pg_temp.captured(2),0::bigint,'A refused capture records nothing');
select is(pg_temp.event('a_paid','plan_capture',jsonb_build_object('plan_checkout_id',(select id from plan_fixture where key='a'),'payment_id','pi_plan_a','amount',21400,'currency','usd')),
 'processed','The plan capture is processed');
select is(pg_temp.captured(1),10700::bigint,'The first service is paid its own total');
select is(pg_temp.captured(2),10700::bigint,'The second service is paid its own total');
select is(pg_temp.captured(3),null,'The removed service is not charged');
select is((select count(*) from public.money_checkout_attempts where plan_checkout_id=(select id from plan_fixture where key='a') and status='captured' and stripe_payment_id='pi_plan_a'),2::bigint,
 'Both attempts carry the plan payment');
select is((select status||':'||stripe_payment_id from public.money_plan_checkouts where id=(select id from plan_fixture where key='a')),'captured:pi_plan_a','The plan checkout is captured');
select is((select count(*) from public.money_journals where business_key in ('capture:pi_plan_a:'||pg_temp.obl(1),'capture:pi_plan_a:'||pg_temp.obl(2))),2::bigint,'One capture entry per service');
select is((select count(*) from public.money_journals where kind='earnings' and obligation_id in (pg_temp.obl(1),pg_temp.obl(2))),2::bigint,'Earnings are recorded per service');
select is((select sum((l->>'credit')::bigint)::bigint from public.money_journals j, jsonb_array_elements(j.lines) l where j.kind='earnings' and j.obligation_id=pg_temp.obl(1) and l->>'account'='platform_revenue'),
 1000::bigint,'The platform fee is 10% of each service subtotal (DEC-2026-067)');
select is(pg_temp.states(1),'paid,paid,removed','The homeowner sees both services paid');
select is(pg_temp.view(1)->>'payable','false','A paid plan is not payable again');
select is(pg_temp.event('a_paid','plan_capture',jsonb_build_object('plan_checkout_id',(select id from plan_fixture where key='a'),'payment_id','pi_plan_a','amount',21400,'currency','usd')),
 'processed','A redelivered capture is idempotent');
select is(pg_temp.event('a_again','plan_capture',jsonb_build_object('plan_checkout_id',(select id from plan_fixture where key='a'),'payment_id','pi_plan_a','amount',21400,'currency','usd')),
 'processed','A second event for the same payment changes nothing');
select is(pg_temp.captured(1)+pg_temp.captured(2),21400::bigint,'Nothing is captured twice');
select is(pg_temp.event('a_other','plan_capture',jsonb_build_object('plan_checkout_id',(select id from plan_fixture where key='a'),'payment_id','pi_plan_other','amount',21400,'currency','usd')),
 'failed','A second payment for a paid plan needs review');
select is(pg_temp.prepare(1)->>'status','captured','A paid plan returns its captured checkout, never a new one');
-- The refused events above were reviewed; clear them so later holds are attributable.
update public.money_webhook_events set status='processed' where event_id in ('evt_a_single','evt_a_short','evt_a_other');

-- A plan payment id cannot settle a single checkout, and the reverse.
select lives_ok($$select pg_temp.single(13)$$,'A request outside a plan still has its single checkout');
select is(pg_temp.event('s13_plan_pi','capture',jsonb_build_object('attempt_id',(select id from public.money_checkout_attempts where obligation_id=pg_temp.obl(13)),'payment_id','pi_plan_a','amount',10700,'currency','usd')),
 'failed','A plan payment id cannot settle a single checkout');
update public.money_webhook_events set status='processed' where event_id='evt_s13_plan_pi';
select is(pg_temp.event('s13','capture',jsonb_build_object('attempt_id',(select id from public.money_checkout_attempts where obligation_id=pg_temp.obl(13)),'payment_id','pi_single_13','amount',10700,'currency','usd')),
 'processed','A single checkout is captured as before');
select is((select business_key from public.money_journals where obligation_id=pg_temp.obl(13) and kind='capture'),'capture:pi_single_13','A single capture keeps its journal key');
select is((select lines from public.money_journals where obligation_id=pg_temp.obl(1) and kind='earnings'),(select lines from public.money_journals where obligation_id=pg_temp.obl(13) and kind='earnings'),
 'A plan capture and a single capture of the same terms record the same earnings lines');
select is((select lines from public.money_journals where obligation_id=pg_temp.obl(1) and kind='capture'),(select lines from public.money_journals where obligation_id=pg_temp.obl(13) and kind='capture'),
 'And the same capture lines');
select throws_ok($$update public.money_checkout_attempts set plan_checkout_id=null where obligation_id=pg_temp.obl(1)$$,'P0001','A plan attempt stays in its plan checkout','An attempt cannot be moved out of its plan');
select throws_ok($$insert into public.money_checkout_attempts(obligation_id,snapshot_id,customer_id,mode,amount,currency,business_key,stripe_idempotency_key,expires_at,attempt_number,stripe_payment_id)
 select obligation_id,snapshot_id,customer_id,mode,amount,currency,'synthetic-dup','synthetic-dup',expires_at,99,'pi_single_13' from public.money_checkout_attempts where obligation_id=pg_temp.obl(13)$$,
 '23505',null,'Outside a plan one payment still belongs to one attempt');

-- DEC-2026-089 d: refunds stay per service against the shared payment.
select is(private.money_refund_blocker(pg_temp.obl(1),'pi_plan_a',10000,700,0),null,'The first service can be refunded in full');
insert into public.money_refund_authorizations(obligation_id,payment_id,service,tax,tip,business_key,created_by,approved_by,policy_evidence,reason)
 values(pg_temp.obl(1),'pi_plan_a',10000,700,0,'synthetic-plan-refund-1','a1460000-0000-4000-8000-000000000003','a1460000-0000-4000-8000-000000000004','CFG-006','Synthetic refund');
select is(private.money_refund_blocker(pg_temp.obl(2),'pi_plan_a',10000,700,0),null,'A refund on one service does not use up another service''s refundable amount');
select is(private.money_refund_blocker(pg_temp.obl(1),'pi_plan_a',1,0,0),'refund_exceeds_components','A service cannot be refunded past its own total');
select is(private.money_refund_blocker(pg_temp.obl(3),'pi_plan_a',1,0,0),'not_found','The removed service has nothing to refund');
select is(pg_temp.event('a_refund','refund',jsonb_build_object('authorization_id',(select id from public.money_refund_authorizations where business_key='synthetic-plan-refund-1'),
 'amount',10700,'currency','usd','payment_id','pi_plan_a','refund_id','re_plan_a_1')),'processed','The refund settles on its own service');
select is((select refunded_service+refunded_tax from public.money_obligations where id=pg_temp.obl(1)),10700::bigint,'The refunded service records its refund');
select is((select refunded_service+refunded_tax from public.money_obligations where id=pg_temp.obl(2)),0::bigint,'The other service is untouched');
select is(pg_temp.issues(1),'[]'::jsonb,'The refunded service reconciles');
select is(pg_temp.issues(2),'[]'::jsonb,'The other service reconciles');

-- A dispute on the plan's one charge fails closed and holds both payouts.
select throws_ok($$select private.money_payable(pg_temp.obl(2))$$,'P0001','48 hours after homeowner confirmation required','Before a dispute only the usual completion rule holds the payout');
select is(pg_temp.event('a_dispute','dispute',jsonb_build_object('dispute_id','dp_plan_a','payment_id','pi_plan_a','amount',21400,'currency','usd','state','open')),
 'failed','A dispute on a plan payment is not split automatically');
select is((select count(*) from public.money_disputes where payment_id='pi_plan_a'),0::bigint,'No dispute is pinned on one service');
select throws_ok($$select private.money_payable(pg_temp.obl(2))$$,'P0001','Unreconciled provider event hold','The unresolved dispute holds the payout of every service in the plan');
select ok(private.money_unprocessed_events(pg_temp.obl(1))>0,'Finance sees the unprocessed dispute on each service');

-- Expiry and retry.
insert into plan_fixture select 'b',(pg_temp.prepare(4)->>'id')::uuid;
select is(pg_temp.event('b_single_expiry','checkout_expired',jsonb_build_object('attempt_id',(select id from public.money_checkout_attempts where obligation_id=pg_temp.obl(4)),'session_id','cs_plan_b')),
 'failed','One service of a plan cannot expire on its own');
select is(pg_temp.event('b_expired','plan_checkout_expired',jsonb_build_object('plan_checkout_id',(select id from plan_fixture where key='b'),'session_id','cs_plan_b')),
 'processed','An expired session expires the plan checkout');
select is((select count(*) from public.money_checkout_attempts where plan_checkout_id=(select id from plan_fixture where key='b') and status='expired'),2::bigint,'Both attempts expire with it');
select is(pg_temp.event('b_late','plan_capture',jsonb_build_object('plan_checkout_id',(select id from plan_fixture where key='b'),'payment_id','pi_plan_b_late','amount',21400,'currency','usd')),
 'failed','A capture on an expired plan checkout needs review');
select is(pg_temp.captured(4)+pg_temp.captured(5),0::bigint,'Nothing is recorded for it');
update public.money_webhook_events set status='processed' where event_id in ('evt_b_late','evt_b_single_expiry');
insert into plan_fixture select 'b2',(pg_temp.prepare(5)->>'id')::uuid;
select isnt((select id from plan_fixture where key='b2'),(select id from plan_fixture where key='b'),'After expiry a new plan checkout is prepared');
select is((select attempt_number from public.money_plan_checkouts where id=(select id from plan_fixture where key='b2')),2,'It is the second attempt');
select lives_ok($$select public.money_flag_plan_checkout((select id from plan_fixture where key='b2'),'SESSION_WINDOW_CLOSED')$$,'An uncertain plan checkout is flagged');
select is((select status from public.money_plan_checkouts where id=(select id from plan_fixture where key='b2')),'reconcile','It waits for reconciliation');
select is((select count(*) from public.money_obligations where id in (pg_temp.obl(4),pg_temp.obl(5)) and reconciliation_open),2::bigint,'Both services are held for reconciliation');
select is(pg_temp.prepare(4)->>'status','reconcile','No new checkout is prepared while one is unresolved');
select is(pg_temp.view(4)->>'payable','false','The homeowner is not offered a payment meanwhile');

-- A service already paid on its own is left out of the charge.
select lives_ok($$select pg_temp.single(6)$$,'One service of a plan is paid on its own first');
select is(pg_temp.event('c6','capture',jsonb_build_object('attempt_id',(select id from public.money_checkout_attempts where obligation_id=pg_temp.obl(6)),'payment_id','pi_single_6','amount',10700,'currency','usd')),'processed','Its single capture is processed');
select is(pg_temp.states(6),'paid,ready,ready','The plan shows it paid');
select is((pg_temp.prepare(6)->>'amount')::bigint,21400::bigint,'The plan payment covers only the unpaid services');

-- A separate checkout already open on one service blocks the plan payment, whole.
select lives_ok($$select pg_temp.single(9)$$,'A single checkout is opened on one service');
select throws_ok($$select pg_temp.prepare(10)$$,'55000','A separate checkout is already open for a service in this plan','The plan payment waits for it');
select is(pg_temp.states(9),'separate_checkout,ready','The homeowner sees the separate payment in progress');
select is(pg_temp.view(9)->>'payable','false','And is not offered the plan payment meanwhile');
select is((select count(*) from public.money_checkout_attempts where obligation_id=pg_temp.obl(10)),0::bigint,'The refusal leaves no attempt on the other service');
select is((select count(*) from public.money_plan_checkouts where submission_id=(select submission_id from public.service_request_submission_items where service_request_id=pg_temp.req(9))),0::bigint,'And no plan checkout');

-- Fewer than two unpaid services: the single checkout applies.
-- Fixture state written as owner maintenance (TRACE-131); the cancellation command is proven elsewhere.
set local mercurius.owner_maintenance = 'on';
update public.service_requests set status='cancelled',quote_status=null where id=pg_temp.req(12);
set local mercurius.owner_maintenance = 'off';
select throws_ok($$select pg_temp.prepare(11)$$,'55000','A plan payment needs at least two unpaid services','One remaining service uses the single checkout');
select is(pg_temp.view(11)->>'payable','false','The homeowner view agrees');
select lives_ok($$select pg_temp.single(11)$$,'The remaining service has its single checkout');

-- The dashboard's list of plans that can be paid now.
create function pg_temp.to_pay(who integer default 1) returns jsonb language plpgsql as $$
declare previous text:=current_setting('request.jwt.claims',true); result jsonb;
begin
 perform pg_temp.as_user(who); result:=public.homeowner_plans_to_pay();
 perform set_config('request.jwt.claims',coalesce(previous,''),true); return result;
end $$;
select ok(has_function_privilege('authenticated','public.homeowner_plans_to_pay()','EXECUTE') and not has_function_privilege('anon','public.homeowner_plans_to_pay()','EXECUTE'),'Only a signed-in homeowner lists plans to pay');
select is(jsonb_array_length(pg_temp.to_pay()),1,'Only the plan that can be paid now is listed');
select is((pg_temp.to_pay()->0->>'total')::bigint,21400::bigint,'With the amount of its one payment');
select is((pg_temp.to_pay()->0->>'request_id')::uuid,pg_temp.req(7),'And a service to open it from');
select is(pg_temp.to_pay(2),'[]'::jsonb,'Another homeowner has none');
update private.money_feature_gates set enabled=false where name='plan_checkout';
select is(pg_temp.to_pay(),'[]'::jsonb,'Nothing is listed while the gate is closed');

select * from finish();
rollback;
