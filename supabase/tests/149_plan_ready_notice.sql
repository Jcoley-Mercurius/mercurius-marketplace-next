begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- TRACE-178 / DEC-2026-090: one in-app notice when a plan becomes payable (20261222001000).
-- Synthetic fixture only. The triggers are deferred to commit; `set constraints all immediate`
-- runs them here, at the point a command's transaction would end.
insert into auth.users(id,raw_user_meta_data) values
 ('a1490000-0000-4000-8000-000000000001','{}'),('a1490000-0000-4000-8000-000000000002','{}'),
 ('a1490000-0000-4000-8000-000000000003','{}'),('a1490000-0000-4000-8000-000000000004','{}');
insert into public.user_roles(user_id,role) values('a1490000-0000-4000-8000-000000000003','admin'),('a1490000-0000-4000-8000-000000000004','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('a1490000-0000-4000-8000-000000000003','a1490000-0000-4000-8000-000000000004','Synthetic'),
 ('a1490000-0000-4000-8000-000000000004','a1490000-0000-4000-8000-000000000003','Synthetic');
insert into public.contractors(id,name,is_active,marketing_enabled) values('a1490000-0000-4000-8000-0000000000c1','Synthetic plan provider',true,true);
insert into public.coverage_areas(zip_code,city) values('00000','Synthetic') on conflict do nothing;
insert into public.contractor_service_zips(contractor_id,zip_code) values('a1490000-0000-4000-8000-0000000000c1','00000');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review)
 values('a1490000-0000-4000-8000-0000000000a1','a1490000-0000-4000-8000-0000000000c1',(select id from public.services_catalog where is_active order by id limit 1),'Synthetic offering','fixed','one-time',true,false);
insert into public.package_tiers(id,package_id,frequency,price,name) values('a1490000-0000-4000-8000-0000000000b1','a1490000-0000-4000-8000-0000000000a1','one-time',100,'Synthetic tier');
create function pg_temp.req(n integer) returns uuid language sql immutable as $$ select ('a1491000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,status,service_catalog_id,frequency,zip_code,pricing_mode,package_id,package_tier_id)
 select pg_temp.req(n),'a1490000-0000-4000-8000-000000000001','a1490000-0000-4000-8000-0000000000c1',
 'Synthetic service '||n,'Synthetic plan address','scheduled',(select service_id from public.vendor_packages where id='a1490000-0000-4000-8000-0000000000a1'),'one-time','00000','fixed',
 'a1490000-0000-4000-8000-0000000000a1','a1490000-0000-4000-8000-0000000000b1' from generate_series(1,13) n;
update public.service_requests r set pricing_inputs = jsonb_build_object('version','pricing-v2','package_id',p.id,'lineage_id',p.lineage_id,
    'revision_number',p.revision_number,'package_revision',private.package_revision_hash(p.id),'frequency',r.frequency,
    'answers',coalesce(r.package_question_answers,'{}'::jsonb),'priced_at',now())
  || private.price_selection(private.package_content(p.id),r.frequency,r.package_tier_id::text,r.package_question_answers,'[]'::jsonb),
  total_amount=coalesce(r.total_amount,t.price)
 from public.vendor_packages p, public.package_tiers t where p.id=r.package_id and t.id=r.package_tier_id and r.id in (select pg_temp.req(n) from generate_series(1,13) n);
insert into private.r0_lee_zips values ('00000') on conflict do nothing;
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
 select 'a1490000-0000-4000-8000-000000000001','00000',service_id,'a1490000-0000-4000-8000-000000000001'
 from public.vendor_packages where id='a1490000-0000-4000-8000-0000000000a1';

-- Plans: A = 1,2,3; B = 4,5; C = 6,7,8; D = 9,10. Requests 11-13 are in no plan.
create function pg_temp.plan(label text,variadic members integer[]) returns void language plpgsql as $$
declare sub uuid;
begin
 insert into public.service_request_submissions(customer_id,submission_key,payload_hash,result)
  values('a1490000-0000-4000-8000-000000000001','synthetic-ready-key-'||label,'\x00','{}') returning id into sub;
 insert into public.service_request_submission_items(submission_id,selection_index,service_request_id)
  select sub,ordinality-1,pg_temp.req(member) from unnest(members) with ordinality as x(member,ordinality);
end $$;
select pg_temp.plan('a',1,2,3); select pg_temp.plan('b',4,5); select pg_temp.plan('c',6,7,8); select pg_temp.plan('d',9,10);

create function pg_temp.publish(n integer) returns uuid language plpgsql as $$
declare previous text:=current_setting('request.jwt.claims',true); terms jsonb;
begin
 terms:=jsonb_build_object('service',10000,'addons',0,'discount',0,'adjustment',0,'subtotal',10000,'tax',700,'tip',0,'deposit',0,'total',10700,'currency','usd',
  'source_version',private.money_source(pg_temp.req(n))->>'version','policy_version','CFG-005','tax_evidence','synthetic-tax-decision','reason','Synthetic reviewed source','expires_at',now()+interval '1 day');
 perform set_config('request.jwt.claims','{"role":"authenticated","sub":"a1490000-0000-4000-8000-000000000004"}',true);
 perform public.money_approve_review('a1490000-0000-4000-8000-000000000003',jsonb_build_object('operation','snapshot','request',pg_temp.req(n),'terms',terms),'Synthetic second review');
 perform set_config('request.jwt.claims',coalesce(previous,''),true);
 return public.money_publish_snapshot(pg_temp.req(n),terms,'a1490000-0000-4000-8000-000000000003','a1490000-0000-4000-8000-000000000004');
end $$;

create function pg_temp.sub(n integer) returns uuid language sql as $$ select submission_id from public.service_request_submission_items where service_request_id=pg_temp.req(n) $$;
create function pg_temp.settle() returns void language plpgsql as $$ begin set constraints all immediate; set constraints all deferred; end $$;
create function pg_temp.notices() returns bigint language sql as $$
 select count(*) from public.notifications where user_id='a1490000-0000-4000-8000-000000000001' and title='Your plan is ready' $$;
create function pg_temp.payable(n integer) returns boolean language sql as $$ select (private.money_plan_payment_state(pg_temp.sub(n))->>'payable')::boolean $$;

-- Shape and privileges.
select ok((select tgdeferrable and tginitdeferred from pg_trigger where tgname='plan_ready_run_check' and tgrelid='private.plan_ready_checks'::regclass),'The check runs at commit');
select is((select count(*) from pg_trigger where not tgisinternal and tgdeferrable and tgrelid in ('public.service_requests'::regclass,'public.money_obligations'::regclass)),0::bigint,
 'No deferred trigger sits on the request or obligation table');
select is((select count(*) from pg_trigger where tgname in ('plan_ready_queue_request','plan_ready_queue_obligation') and tgenabled='O'),2::bigint,'Both queueing triggers are present');
select ok((select bool_and(prosecdef and proconfig @> array['search_path=""']) from pg_proc where pronamespace='private'::regnamespace and proname like 'plan_ready%'),'The notice functions are security definer with an empty search path');
select is((select count(*) from pg_proc where pronamespace='private'::regnamespace and proname like 'plan_ready%'),5::bigint,'Five notice functions (the fifth is TRACE-185, SQL 155)');
select ok(not has_function_privilege('authenticated','private.plan_ready_notify(uuid)','EXECUTE') and not has_function_privilege('anon','private.plan_ready_notify(uuid)','EXECUTE')
 and not has_function_privilege('service_role','private.plan_ready_notify(uuid)','EXECUTE'),'No client role can raise the notice');
select ok((select bool_and(not has_table_privilege(r,t,'SELECT') and not has_table_privilege(r,t,'INSERT')) from unnest(array['anon','authenticated','service_role']) r,
 unnest(array['private.plan_ready_notices','private.plan_ready_checks']) t),'No client role reads or writes the ledger or the queue');
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('private.plan_ready_notices'::regclass,'private.plan_ready_checks'::regclass)),'Both tables have row security on');

-- Gate closed: a plan whose services all have confirmed terms announces nothing.
select is((select enabled from private.money_feature_gates where name='plan_checkout'),false,'The plan checkout gate ships closed');
select pg_temp.publish(n) from unnest(array[4,5]) n;
select is((select count(*) from private.plan_ready_checks),0::bigint,'A closed gate queues no check');
select pg_temp.settle();
select is(pg_temp.payable(4),false,'A plan is not payable while the gate is closed');
select is(pg_temp.notices(),0::bigint,'A closed gate sends no notice');
select is((select count(*) from private.plan_ready_notices),0::bigint,'and records none');
update private.money_feature_gates set enabled=true where name='plan_checkout';
select pg_temp.settle();
select is(pg_temp.notices(),0::bigint,'Opening the gate does not announce plans that were already complete');

-- A plan waits for every service (DEC-2026-089 b).
select pg_temp.publish(n) from unnest(array[1,2]) n;
select pg_temp.settle();
select is(pg_temp.payable(1),false,'Two of three services confirmed: not payable');
select is(pg_temp.notices(),0::bigint,'No notice while a service waits');
select pg_temp.publish(3);
select is(pg_temp.notices(),0::bigint,'Nothing is written before the command''s transaction ends');
select lives_ok($$alter table public.service_requests add column plan_ready_probe integer; alter table public.service_requests drop column plan_ready_probe;
 alter table public.money_obligations add column plan_ready_probe integer; alter table public.money_obligations drop column plan_ready_probe$$,
 'A pending check does not stop either table being altered in the same transaction');
select pg_temp.settle();
select is((select count(*) from private.plan_ready_checks),0::bigint,'A check that has run leaves the queue');
select is(pg_temp.payable(1),true,'All three confirmed: payable');
select is(pg_temp.notices(),1::bigint,'The last confirmation sends one notice');
select results_eq($$select type,severity,link,related_contractor_id is null,related_request_id=pg_temp.req(1),read_at is null from public.notifications
 where user_id='a1490000-0000-4000-8000-000000000001' and title='Your plan is ready'$$,
 $$values ('job_status'::text,'info'::text,'/dashboard'::text,true,true,true)$$,'The notice is an unread dashboard notice for the plan''s first ready service');
select is((select body from public.notifications where title='Your plan is ready' and related_request_id=pg_temp.req(1)),
 'Every provider in your plan has confirmed. Open your dashboard to review your plan.','The stored body is the standard sentence');
select ok((select body !~* '(synthetic|\$|[0-9])' from public.notifications where title='Your plan is ready' and related_request_id=pg_temp.req(1)),'The stored body names no service, provider or amount');
select results_eq($$select customer_id,request_id,notification_id=(select id from public.notifications where title='Your plan is ready' and related_request_id=pg_temp.req(1))
 from private.plan_ready_notices where submission_id=pg_temp.sub(1)$$,
 $$values ('a1490000-0000-4000-8000-000000000001'::uuid,pg_temp.req(1),true)$$,'The ledger ties the plan to its notice');

-- Once per plan.
set local mercurius.owner_maintenance = 'on';
update public.service_requests set status='matched',quote_status='submitted' where id=pg_temp.req(3);
select pg_temp.settle();
select is(pg_temp.payable(1),false,'A service that goes back to waiting makes the plan unpayable again');
update public.service_requests set status='scheduled',quote_status='accepted' where id=pg_temp.req(3);
select pg_temp.settle();
select is(pg_temp.payable(1),true,'and payable again once it is answered');
select is(pg_temp.notices(),1::bigint,'A plan is announced once, however often it becomes payable');
select lives_ok($$select private.plan_ready_notify(pg_temp.sub(1))$$,'Asking again is harmless');
set role service_role;
select lives_ok($$update public.service_requests set quote_status='accepted' where id=pg_temp.req(11)$$,'A role with no access to the private schema can still update a request');
reset role;
select is(pg_temp.notices(),1::bigint,'and still writes nothing');

-- Removing the service that blocks a plan (DEC-2026-089 a) completes it.
set local mercurius.owner_maintenance = 'off';
select pg_temp.publish(n) from unnest(array[6,7]) n;
select pg_temp.settle();
select is(pg_temp.notices(),1::bigint,'Plan C still waits for its third service');
set local mercurius.owner_maintenance = 'on';
update public.service_requests set status='cancelled' where id=pg_temp.req(8);
set local mercurius.owner_maintenance = 'off';
select pg_temp.settle();
select is(pg_temp.notices(),2::bigint,'Removing the waiting service announces the rest of the plan');
select is((select request_id from private.plan_ready_notices where submission_id=pg_temp.sub(6)),pg_temp.req(6),'The notice opens a service still in the plan');

-- One service left is not a plan payment; a service in no plan announces nothing.
select pg_temp.publish(9);
set local mercurius.owner_maintenance = 'on';
update public.service_requests set status='cancelled' where id=pg_temp.req(10);
set local mercurius.owner_maintenance = 'off';
select pg_temp.publish(13);
select pg_temp.settle();
select is(pg_temp.payable(9),false,'A plan with one service left is not a plan payment');
select is(pg_temp.notices(),2::bigint,'Neither it nor a service outside any plan is announced');

-- Plan B was complete before the gate opened; its next recorded change announces it.
set local mercurius.owner_maintenance = 'on';
update public.service_requests set quote_status='accepted' where id=pg_temp.req(5);
set local mercurius.owner_maintenance = 'off';
select pg_temp.settle();
select is(pg_temp.notices(),3::bigint,'A plan complete before activation is announced at its next recorded change');

-- Only the plan's owner is told.
select is((select count(*) from public.notifications where title='Your plan is ready' and user_id<>'a1490000-0000-4000-8000-000000000001'),0::bigint,'No one else receives the notice');
select is((select count(*) from private.plan_ready_notices),3::bigint,'One ledger row per announced plan');
select is((select count(*) from private.plan_ready_checks),0::bigint,'The queue is empty once every check has run');

select * from finish();
rollback;
