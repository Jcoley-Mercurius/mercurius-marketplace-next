begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
-- #379 (L-06): processor events that arrive late, twice or in the wrong order. SQL 020 covers a repeated capture,
-- a replayed refund and an out-of-order dispute; this adds expiry against payment, and a refund before its record.
-- The fixture is SQL 043's. Rolled back. Synthetic data only; nothing reaches Stripe.
insert into auth.users(id,email,email_confirmed_at) values
 ('a7710000-0000-4000-8000-000000000001','order-homeowner@example.invalid',now()),
 ('a7710000-0000-4000-8000-000000000002','order-operator-a@example.invalid',now()),
 ('a7710000-0000-4000-8000-000000000003','order-operator-b@example.invalid',now()),
 ('a7710000-0000-4000-8000-000000000004','order-plain-admin@example.invalid',now()),
 ('a7710000-0000-4000-8000-000000000005','order-operator-c@example.invalid',now());
insert into public.user_roles(user_id,role) values
 ('a7710000-0000-4000-8000-000000000002','admin'),('a7710000-0000-4000-8000-000000000003','admin'),
 ('a7710000-0000-4000-8000-000000000004','admin'),('a7710000-0000-4000-8000-000000000005','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('a7710000-0000-4000-8000-000000000002','a7710000-0000-4000-8000-000000000003','Synthetic test'),
 ('a7710000-0000-4000-8000-000000000003','a7710000-0000-4000-8000-000000000002','Synthetic test'),
 ('a7710000-0000-4000-8000-000000000005','a7710000-0000-4000-8000-000000000002','Synthetic test');
insert into public.contractors(id,name,is_active,marketing_enabled) values
 ('a7720000-0000-4000-8000-000000000001','Synthetic order payee',true,false);
insert into public.vendor_applications(id,business_name,first_name,last_name,email,phone,contractor_id)
 values('a7730000-0000-4000-8000-000000000001','Synthetic order payee','Test','Commands','order-payee@example.invalid','synthetic','a7720000-0000-4000-8000-000000000001');
insert into public.vendor_onboarding(contractor_id,application_version_id,revision,status)
 values('a7720000-0000-4000-8000-000000000001',
   (select id from public.vendor_application_versions where application_id='a7730000-0000-4000-8000-000000000001'),3,'active');
insert into public.vendor_compliance_evidence(contractor_id,application_version_id,kind,requirement_version,evidence_ref,accepted_at,expires_at,reviewed_by)
 select o.contractor_id,o.application_version_id,k,k||'-v1','Synthetic '||k,now()-interval '30 days',now()+interval '1 year','a7710000-0000-4000-8000-000000000002'
 from public.vendor_onboarding o
 cross join unnest(array['identity','agreement','coverage','license','insurance','bank_authorization','profile_pricing','availability','test_notification']) k
 where o.contractor_id='a7720000-0000-4000-8000-000000000001';

create temp table f(key text primary key,id uuid);
grant select,insert on f to authenticated;
create function pg_temp.id(label text) returns uuid language sql as $$ select id from f where key=label $$;
create function pg_temp.terms() returns jsonb language sql as $$ select jsonb_build_object(
 'service',10000,'addons',0,'discount',0,'adjustment',0,'subtotal',10000,'tax',700,'tip',1000,'deposit',3000,'total',11700,'currency','usd',
 'source_version','synthetic-offering-v1','policy_version','CFG-005','tax_evidence','synthetic-tax-decision','reason','Synthetic reviewed quote','expires_at',now()+interval '1 day') $$;
create function pg_temp.as_user(p_user text) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',p_user)::text,true) $$;
create function pg_temp.kernel_approve(command jsonb) returns void language plpgsql as $$
declare previous text;
begin
  previous:=current_setting('request.jwt.claims',true);
  perform pg_temp.as_user('a7710000-0000-4000-8000-000000000003');
  perform public.money_approve_review('a7710000-0000-4000-8000-000000000002',command,'Synthetic second-person review');
  perform set_config('request.jwt.claims',coalesce(previous,''),true);
end $$;
create function pg_temp.new_order(label text,confirmed_hours integer) returns void language plpgsql as $$
declare request uuid:=gen_random_uuid(); snapshot uuid; attempt public.money_checkout_attempts; previous text;
begin
  previous:=current_setting('request.jwt.claims',true);
  insert into public.service_requests(id,customer_id,contractor_id,service_type,address)
    values(request,'a7710000-0000-4000-8000-000000000001','a7720000-0000-4000-8000-000000000001','house-cleaning','Synthetic address');
  perform pg_temp.kernel_approve(jsonb_build_object('operation','snapshot','request',request,'terms',pg_temp.terms()));
  snapshot:=private.money_publish_snapshot(request,pg_temp.terms(),'a7710000-0000-4000-8000-000000000002','a7710000-0000-4000-8000-000000000003');
  perform pg_temp.as_user('a7710000-0000-4000-8000-000000000001');
  attempt:=private.money_prepare_checkout(snapshot,'full');
  insert into f values(label||'-attempt',attempt.id),(label,attempt.obligation_id);
  perform public.money_receive_event('evt_ord_'||label,'capture',jsonb_build_object('attempt_id',attempt.id,'payment_id','pi_ord_'||label,'amount',attempt.amount,'currency','usd'));
  if public.money_process_event('evt_ord_'||label)<>'processed' then raise exception 'Fixture capture failed'; end if;
  if confirmed_hours is not null then
    update public.service_requests set status='completed',homeowner_confirmed_at=now()-make_interval(hours=>confirmed_hours) where id=request;
    insert into public.money_lifecycle_confirmations(request_id,homeowner_id,contractor_id,confirmed_at)
      values(request,'a7710000-0000-4000-8000-000000000001','a7720000-0000-4000-8000-000000000001',now()-make_interval(hours=>confirmed_hours));
  end if;
  perform set_config('request.jwt.claims',coalesce(previous,''),true);
end $$;
create function pg_temp.payable_ok(label text) returns boolean language plpgsql as $$
begin
  perform public.money_payable(pg_temp.id(label));
  return true;
exception when others then return false;
end $$;
create function pg_temp.ops() returns jsonb language sql as $$ select public.money_finance_operations() $$;
create function pg_temp.request_of(p_request uuid) returns jsonb language sql as $$
 select v from jsonb_array_elements(public.money_finance_operations()->'requests') v where v->>'request_id'=p_request::text $$;
grant usage on schema private to authenticated;
grant execute on function private.money_prepare_checkout(uuid,text) to authenticated;
grant execute on function pg_temp.id(text) to authenticated;


create function pg_temp.event(p_id text,p_type text,p_payload jsonb) returns text language plpgsql as $$
begin perform public.money_receive_event(p_id,p_type,p_payload); return public.money_process_event(p_id); end $$;
create function pg_temp.captured(label text) returns bigint language sql as $$ select captured::bigint from public.money_obligations where id=pg_temp.id(label) $$;
create function pg_temp.journals(label text) returns integer language sql as $$ select count(*)::integer from public.money_journals where obligation_id=pg_temp.id(label) $$;
select pg_temp.new_order('paid',null);
select is(pg_temp.captured('paid'),11700::bigint,'E1 fixture: paid once');
create temp table before_event as select pg_temp.journals('paid') n;

-- An expiry that arrives after the payment.
select is(pg_temp.event('evt_ord_late_expiry','checkout_expired',jsonb_build_object('attempt_id',pg_temp.id('paid-attempt'),'session_id','cs_test_late')),'failed','E2 an expiry after the payment is refused and kept for review');
select is((select status from public.money_checkout_attempts where id=pg_temp.id('paid-attempt')),'captured','E3 the payment stands');
select is(pg_temp.captured('paid'),11700::bigint,'E4 and so does its amount');

-- The same payment, delivered again under the same and under a new event id.
select is(pg_temp.event('evt_ord_paid','capture',jsonb_build_object('attempt_id',pg_temp.id('paid-attempt'),'payment_id','pi_ord_paid','amount',11700,'currency','usd')),'processed','E5 a repeated event replays');
select pg_temp.event('evt_ord_paid_again','capture',jsonb_build_object('attempt_id',pg_temp.id('paid-attempt'),'payment_id','pi_ord_paid','amount',11700,'currency','usd'));
select is(pg_temp.captured('paid'),11700::bigint,'E6 a second event for the same payment captures nothing more');
select is(pg_temp.journals('paid'),(select n from before_event),'E7 and posts nothing more');

-- A refund event with no authorized refund behind it.
select is(pg_temp.event('evt_ord_refund_first','refund',jsonb_build_object('refund_id',gen_random_uuid(),'provider_reference','re_ord_1','payment_id','pi_ord_paid','amount',500,'currency','usd','status','succeeded')),'failed','E8 a refund event with no authorized refund is refused and kept for review');
select is(pg_temp.journals('paid'),(select n from before_event),'E9 and moves nothing in the ledger');
select is((select count(*)::integer from public.money_webhook_events where event_id in ('evt_ord_late_expiry','evt_ord_refund_first') and status='failed'),2,'E10 both refused events stay visible to finance');
-- Codex review of #379: an attempt belongs to the first mode that claims it, with or without a session.
create function pg_temp.claim_fixture() returns void language plpgsql as $$
declare request uuid:=gen_random_uuid(); snapshot uuid; attempt public.money_checkout_attempts;
begin
  insert into public.service_requests(id,customer_id,contractor_id,service_type,address)
    values(request,'a7710000-0000-4000-8000-000000000001','a7720000-0000-4000-8000-000000000001','house-cleaning','Synthetic address');
  perform pg_temp.kernel_approve(jsonb_build_object('operation','snapshot','request',request,'terms',pg_temp.terms()));
  snapshot:=private.money_publish_snapshot(request,pg_temp.terms(),'a7710000-0000-4000-8000-000000000002','a7710000-0000-4000-8000-000000000003');
  perform pg_temp.as_user('a7710000-0000-4000-8000-000000000001');
  attempt:=private.money_prepare_checkout(snapshot,'full');
  insert into f values('claim',attempt.id);
end $$;
select pg_temp.claim_fixture();
select is((select provider_mode from public.money_checkout_attempts where id=pg_temp.id('claim')),null,'A new attempt starts without a mode');
select lives_ok($$ select public.money_claim_checkout_mode(pg_temp.id('claim'),'test') $$,'The first mode claims the attempt');
select lives_ok($$ select public.money_claim_checkout_mode(pg_temp.id('claim'),'test') $$,'A retry in the same mode is accepted');
select is((select stripe_session_id from public.money_checkout_attempts where id=pg_temp.id('claim')),null,'No session was ever recorded for it');
select throws_ok($$ select public.money_claim_checkout_mode(pg_temp.id('claim'),'live') $$,'P0001','Checkout belongs to another processor mode','The other mode is refused even without a session');
select is((select provider_mode from public.money_checkout_attempts where id=pg_temp.id('claim')),'test','The refusal changes nothing');
select throws_ok($$ select public.money_claim_checkout_mode(gen_random_uuid(),'test') $$,'P0001','Checkout belongs to another processor mode','An unknown attempt is refused');
select throws_ok($$ select public.money_claim_checkout_mode(pg_temp.id('claim'),null) $$,'P0001','Unknown processor mode','A missing mode is refused');
select throws_ok($$ select public.money_claim_plan_checkout_mode(gen_random_uuid(),'live') $$,'P0001','Checkout belongs to another processor mode','An unknown plan checkout is refused');
-- Codex release review: a plan never goes to one mode while an attempt inside it belongs to the other.
insert into public.service_request_submissions(id,customer_id,submission_key,payload_hash,result)
  values('a7740000-0000-4000-8000-000000000001','a7710000-0000-4000-8000-000000000001','synthetic-mode-plan-key','\x00','{}');
insert into public.money_plan_checkouts(id,submission_id,customer_id,attempt_number,amount,currency,business_key,stripe_idempotency_key,expires_at)
  values('a7750000-0000-4000-8000-000000000001','a7740000-0000-4000-8000-000000000001','a7710000-0000-4000-8000-000000000001',1,11700,'usd','synthetic-mode-plan','synthetic-mode-plan-key',now()+interval '1 day');
update public.money_checkout_attempts set plan_checkout_id='a7750000-0000-4000-8000-000000000001' where id=pg_temp.id('claim');
select throws_ok($$ select public.money_claim_plan_checkout_mode('a7750000-0000-4000-8000-000000000001','live') $$,'P0001','Checkout belongs to another processor mode','A plan holding a test attempt is refused in live mode');
select is((select provider_mode from public.money_plan_checkouts where id='a7750000-0000-4000-8000-000000000001'),null,'The refusal leaves the plan unclaimed');
select is((select provider_mode from public.money_checkout_attempts where id=pg_temp.id('claim')),'test','and its attempt unchanged');
select lives_ok($$ select public.money_claim_plan_checkout_mode('a7750000-0000-4000-8000-000000000001','test') $$,'The mode its attempt belongs to can claim the plan');
select is((select provider_mode from public.money_plan_checkouts where id='a7750000-0000-4000-8000-000000000001'),'test','and the plan then belongs to that mode');
select ok(not has_function_privilege(r,f,'EXECUTE'),r||' cannot call '||f) from unnest(array['anon','authenticated']) r,
  unnest(array['public.money_claim_checkout_mode(uuid,text)','public.money_claim_plan_checkout_mode(uuid,text)','public.money_card_customer(uuid,text)','public.money_save_card_customer(uuid,text,text)']) f;
select ok(not has_table_privilege(r,'private.money_card_customers',p),r||' has no direct '||p||' on saved-card customers')
  from unnest(array['anon','authenticated','service_role']) r, unnest(array['SELECT','INSERT','UPDATE','DELETE']) p;
select ok((select relrowsecurity from pg_class where oid='private.money_card_customers'::regclass),'Saved-card customers have row security on');
select is(public.money_card_customer('a7710000-0000-4000-8000-000000000001','test'),null,'No customer is recorded at first');
select is(public.money_save_card_customer('a7710000-0000-4000-8000-000000000001','test','cus_synthetic_test'),'cus_synthetic_test','The server records a customer for one mode');
select is(public.money_card_customer('a7710000-0000-4000-8000-000000000001','live'),null,'It is not the live customer');
select is(public.money_save_card_customer('a7710000-0000-4000-8000-000000000001','live','cus_synthetic_live'),'cus_synthetic_live','Live mode keeps its own');
select is(public.money_save_card_customer('a7710000-0000-4000-8000-000000000001','live','cus_synthetic_second'),'cus_synthetic_live','A second request at the same time gets the first customer back');
select throws_ok($$ select public.money_save_card_customer('a7710000-0000-4000-8000-000000000002','live','cus_synthetic_live') $$,'23505',null,'One processor customer belongs to one person');
select * from finish();
rollback;
