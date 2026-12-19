begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- TRACE-185: a plan is announced when a separate checkout in its way closes (20261228001000).
-- Synthetic fixture only. The triggers are deferred to commit; `set constraints all immediate`
-- runs them here, at the point a command's transaction would end.
insert into auth.users(id,raw_user_meta_data) values
 ('a1550000-0000-4000-8000-000000000001','{}'),('a1550000-0000-4000-8000-000000000002','{}'),
 ('a1550000-0000-4000-8000-000000000003','{}'),('a1550000-0000-4000-8000-000000000004','{}');
insert into public.user_roles(user_id,role) values('a1550000-0000-4000-8000-000000000003','admin'),('a1550000-0000-4000-8000-000000000004','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('a1550000-0000-4000-8000-000000000003','a1550000-0000-4000-8000-000000000004','Synthetic'),
 ('a1550000-0000-4000-8000-000000000004','a1550000-0000-4000-8000-000000000003','Synthetic');
insert into public.contractors(id,name,is_active,marketing_enabled) values('a1550000-0000-4000-8000-0000000000c1','Synthetic plan provider',true,true);
insert into public.coverage_areas(zip_code,city) values('00000','Synthetic') on conflict do nothing;
insert into public.contractor_service_zips(contractor_id,zip_code) values('a1550000-0000-4000-8000-0000000000c1','00000');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review)
 values('a1550000-0000-4000-8000-0000000000a1','a1550000-0000-4000-8000-0000000000c1',(select id from public.services_catalog where is_active order by id limit 1),'Synthetic offering','fixed','one-time',true,false);
insert into public.package_tiers(id,package_id,frequency,price,name) values('a1550000-0000-4000-8000-0000000000b1','a1550000-0000-4000-8000-0000000000a1','one-time',100,'Synthetic tier');
create function pg_temp.req(n integer) returns uuid language sql immutable as $$ select ('a1551000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,status,service_catalog_id,frequency,zip_code,pricing_mode,package_id,package_tier_id)
 select pg_temp.req(n),'a1550000-0000-4000-8000-000000000001','a1550000-0000-4000-8000-0000000000c1',
 'Synthetic service '||n,'Synthetic plan address','scheduled',(select service_id from public.vendor_packages where id='a1550000-0000-4000-8000-0000000000a1'),'one-time','00000','fixed',
 'a1550000-0000-4000-8000-0000000000a1','a1550000-0000-4000-8000-0000000000b1' from generate_series(1,13) n;
update public.service_requests r set pricing_inputs = jsonb_build_object('version','pricing-v2','package_id',p.id,'lineage_id',p.lineage_id,
    'revision_number',p.revision_number,'package_revision',private.package_revision_hash(p.id),'frequency',r.frequency,
    'answers',coalesce(r.package_question_answers,'{}'::jsonb),'priced_at',now())
  || private.price_selection(private.package_content(p.id),r.frequency,r.package_tier_id::text,r.package_question_answers,'[]'::jsonb),
  total_amount=coalesce(r.total_amount,t.price)
 from public.vendor_packages p, public.package_tiers t where p.id=r.package_id and t.id=r.package_tier_id and r.id in (select pg_temp.req(n) from generate_series(1,13) n);
insert into private.r0_lee_zips values ('00000') on conflict do nothing;
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
 select 'a1550000-0000-4000-8000-000000000001','00000',service_id,'a1550000-0000-4000-8000-000000000001'
 from public.vendor_packages where id='a1550000-0000-4000-8000-0000000000a1';

-- Plans: A = 1,2; B = 4,5; C = 6,7. The other requests are in no plan.
create function pg_temp.plan(label text,variadic members integer[]) returns void language plpgsql as $$
declare sub uuid;
begin
 insert into public.service_request_submissions(customer_id,submission_key,payload_hash,result)
  values('a1550000-0000-4000-8000-000000000001','synthetic-closed-key-'||label,'\x00','{}') returning id into sub;
 insert into public.service_request_submission_items(submission_id,selection_index,service_request_id)
  select sub,ordinality-1,pg_temp.req(member) from unnest(members) with ordinality as x(member,ordinality);
end $$;
select pg_temp.plan('a',1,2); select pg_temp.plan('b',4,5); select pg_temp.plan('c',6,7);

create function pg_temp.publish(n integer) returns uuid language plpgsql as $$
declare previous text:=current_setting('request.jwt.claims',true); terms jsonb;
begin
 terms:=jsonb_build_object('service',10000,'addons',0,'discount',0,'adjustment',0,'subtotal',10000,'tax',700,'tip',0,'deposit',0,'total',10700,'currency','usd',
  'source_version',private.money_source(pg_temp.req(n))->>'version','policy_version','CFG-005','tax_evidence','synthetic-tax-decision','reason','Synthetic reviewed source','expires_at',now()+interval '1 day');
 perform set_config('request.jwt.claims','{"role":"authenticated","sub":"a1550000-0000-4000-8000-000000000004"}',true);
 perform public.money_approve_review('a1550000-0000-4000-8000-000000000003',jsonb_build_object('operation','snapshot','request',pg_temp.req(n),'terms',terms),'Synthetic second review');
 perform set_config('request.jwt.claims',coalesce(previous,''),true);
 return public.money_publish_snapshot(pg_temp.req(n),terms,'a1550000-0000-4000-8000-000000000003','a1550000-0000-4000-8000-000000000004');
end $$;

create function pg_temp.sub(n integer) returns uuid language sql as $$ select submission_id from public.service_request_submission_items where service_request_id=pg_temp.req(n) $$;
create function pg_temp.settle() returns void language plpgsql as $$ begin set constraints all immediate; set constraints all deferred; end $$;
create function pg_temp.notices() returns bigint language sql as $$
 select count(*) from public.notifications where user_id='a1550000-0000-4000-8000-000000000001' and title='Your plan is ready' $$;
create function pg_temp.payable(n integer) returns boolean language sql as $$ select (private.money_plan_payment_state(pg_temp.sub(n))->>'payable')::boolean $$;
create function pg_temp.state(n integer) returns text language sql as
 $$ select x->>'state' from jsonb_array_elements(private.money_plan_payment_state(pg_temp.sub(n))->'services') x where x->>'request_id'=pg_temp.req(n)::text $$;
-- A service's own checkout, opened directly: the commands that open one are covered by SQL 144.
create function pg_temp.open_checkout(n integer) returns uuid language sql as $$
 insert into public.money_checkout_attempts(obligation_id,snapshot_id,customer_id,mode,amount,currency,business_key,stripe_idempotency_key,status,expires_at)
 select o.id,o.current_snapshot_id,'a1550000-0000-4000-8000-000000000001','full',10700,'usd','synthetic-155-'||n,'synthetic-155-key-'||n,'session_created',now()+interval '1 hour'
 from public.money_obligations o where o.service_request_id=pg_temp.req(n) returning id $$;
create temp table attempt(n integer primary key, id uuid);

-- Shape.
select is((select count(*) from pg_trigger where tgname='plan_ready_queue_attempt' and tgrelid='public.money_checkout_attempts'::regclass and tgenabled='O' and not tgdeferrable),1::bigint,
 'One ordinary trigger on checkout attempts');
select ok((select prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid='private.plan_ready_queue_attempt()'::regprocedure),'Its function is security definer with an empty search path');
select ok(not has_function_privilege('authenticated','private.plan_ready_queue_attempt()','EXECUTE') and not has_function_privilege('anon','private.plan_ready_queue_attempt()','EXECUTE')
 and not has_function_privilege('service_role','private.plan_ready_queue_attempt()','EXECUTE'),'No client role calls it');

-- Gate closed: nothing is queued.
select pg_temp.publish(n) from unnest(array[4,5]) n;
insert into attempt select 4,pg_temp.open_checkout(4);
update public.money_checkout_attempts set status='expired' where id=(select id from attempt where n=4);
select is((select count(*) from private.plan_ready_checks),0::bigint,'With the gate closed a closing checkout queues no check');
select pg_temp.settle();
select is(pg_temp.notices(),0::bigint,'and sends no notice');

update private.money_feature_gates set enabled=true where name='plan_checkout';

-- The case: every service has confirmed terms, but one has its own checkout open.
select pg_temp.publish(1);
insert into attempt select 1,pg_temp.open_checkout(1);
select pg_temp.publish(2);
select pg_temp.settle();
select is(pg_temp.state(1),'separate_checkout','A service with its own checkout open holds the plan');
select is(pg_temp.payable(1),false,'so the plan is not payable');
select is(pg_temp.notices(),0::bigint,'and no notice is sent');

-- Still open in another open state: nothing to look at.
update public.money_checkout_attempts set status='reconcile' where id=(select id from attempt where n=1);
select is((select count(*) from private.plan_ready_checks),0::bigint,'Moving between open states queues no check');
select pg_temp.settle();
select is(pg_temp.notices(),0::bigint,'and sends no notice');

-- It closes.
update public.money_checkout_attempts set status='expired' where id=(select id from attempt where n=1);
select is((select count(*) from private.plan_ready_checks),1::bigint,'A closing checkout queues one check for its plan');
select is(pg_temp.notices(),0::bigint,'Nothing is written before the transaction ends');
select pg_temp.settle();
select is((select count(*) from private.plan_ready_checks),0::bigint,'The check runs and leaves the queue');
select is(pg_temp.payable(1),true,'The plan is payable');
select is(pg_temp.notices(),1::bigint,'and the homeowner is told once');
select is((select count(*) from private.plan_ready_notices where submission_id=pg_temp.sub(1)),1::bigint,'with one ledger row for the plan');

-- A second checkout opening and closing on an announced plan says nothing more.
insert into attempt select 2,pg_temp.open_checkout(2);
update public.money_checkout_attempts set status='expired' where id=(select id from attempt where n=2);
select pg_temp.settle();
select is(pg_temp.notices(),1::bigint,'A plan is announced once');

-- A checkout closing on a plan that still waits for a service announces nothing.
select pg_temp.publish(6);
insert into attempt select 6,pg_temp.open_checkout(6);
update public.money_checkout_attempts set status='expired' where id=(select id from attempt where n=6);
select pg_temp.settle();
select is(pg_temp.payable(6),false,'A plan with a service still waiting is not payable');
select is(pg_temp.notices(),1::bigint,'and a closing checkout there sends nothing');

-- A request in no plan.
select pg_temp.publish(11);
insert into attempt select 11,pg_temp.open_checkout(11);
update public.money_checkout_attempts set status='expired' where id=(select id from attempt where n=11);
select is((select count(*) from private.plan_ready_checks),0::bigint,'A service outside any plan queues no check');

-- The plan's own attempts are not this trigger's business.
select ok((select pg_get_triggerdef(oid) ~ 'plan_checkout_id IS NULL' from pg_trigger where tgname='plan_ready_queue_attempt'),'Attempts that belong to a plan checkout are left out');

select * from finish();
rollback;
