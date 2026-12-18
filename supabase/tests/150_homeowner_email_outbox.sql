begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- TRACE-179 / DEC-2026-090 item 2: the homeowner email outbox (20261223001000).
-- Synthetic fixture only; addresses are example.invalid.
insert into auth.users(id,raw_user_meta_data) values
 ('a1500000-0000-4000-8000-000000000001','{}'),('a1500000-0000-4000-8000-000000000002','{}'),
 ('a1500000-0000-4000-8000-000000000003','{}'),('a1500000-0000-4000-8000-000000000004','{}');
insert into public.user_roles(user_id,role) values('a1500000-0000-4000-8000-000000000003','admin'),('a1500000-0000-4000-8000-000000000004','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('a1500000-0000-4000-8000-000000000003','a1500000-0000-4000-8000-000000000004','Synthetic'),
 ('a1500000-0000-4000-8000-000000000004','a1500000-0000-4000-8000-000000000003','Synthetic');
insert into public.contractors(id,name,is_active,marketing_enabled) values('a1500000-0000-4000-8000-0000000000c1','Synthetic plan provider',true,true);
insert into public.coverage_areas(zip_code,city) values('00000','Synthetic') on conflict do nothing;
insert into public.contractor_service_zips(contractor_id,zip_code) values('a1500000-0000-4000-8000-0000000000c1','00000');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review)
 values('a1500000-0000-4000-8000-0000000000a1','a1500000-0000-4000-8000-0000000000c1',(select id from public.services_catalog where is_active order by id limit 1),'Synthetic offering','fixed','one-time',true,false);
insert into public.package_tiers(id,package_id,frequency,price,name) values('a1500000-0000-4000-8000-0000000000b1','a1500000-0000-4000-8000-0000000000a1','one-time',100,'Synthetic tier');
create function pg_temp.req(n integer) returns uuid language sql immutable as $$ select ('a1501000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,status,service_catalog_id,frequency,zip_code,pricing_mode,package_id,package_tier_id)
 select pg_temp.req(n),'a1500000-0000-4000-8000-000000000001','a1500000-0000-4000-8000-0000000000c1',
 'Synthetic service '||n,'Synthetic plan address','scheduled',(select service_id from public.vendor_packages where id='a1500000-0000-4000-8000-0000000000a1'),'one-time','00000','fixed',
 'a1500000-0000-4000-8000-0000000000a1','a1500000-0000-4000-8000-0000000000b1' from generate_series(1,13) n;
update public.service_requests r set pricing_inputs = jsonb_build_object('version','pricing-v2','package_id',p.id,'lineage_id',p.lineage_id,
    'revision_number',p.revision_number,'package_revision',private.package_revision_hash(p.id),'frequency',r.frequency,
    'answers',coalesce(r.package_question_answers,'{}'::jsonb),'priced_at',now())
  || private.price_selection(private.package_content(p.id),r.frequency,r.package_tier_id::text,r.package_question_answers,'[]'::jsonb),
  total_amount=coalesce(r.total_amount,t.price)
 from public.vendor_packages p, public.package_tiers t where p.id=r.package_id and t.id=r.package_tier_id and r.id in (select pg_temp.req(n) from generate_series(1,13) n);
insert into private.r0_lee_zips values ('00000') on conflict do nothing;
insert into private.r0_trial_admissions(homeowner_id,zip_code,service_id,granted_by)
 select 'a1500000-0000-4000-8000-000000000001','00000',service_id,'a1500000-0000-4000-8000-000000000001'
 from public.vendor_packages where id='a1500000-0000-4000-8000-0000000000a1';

-- Plans: A = 1,2,3; B = 4,5; C = 6,7,8; D = 9,10. Requests 11-13 are in no plan.
create function pg_temp.plan(label text,variadic members integer[]) returns void language plpgsql as $$
declare sub uuid;
begin
 insert into public.service_request_submissions(customer_id,submission_key,payload_hash,result)
  values('a1500000-0000-4000-8000-000000000001','synthetic-email-key-'||label,'\x00','{}') returning id into sub;
 insert into public.service_request_submission_items(submission_id,selection_index,service_request_id)
  select sub,ordinality-1,pg_temp.req(member) from unnest(members) with ordinality as x(member,ordinality);
end $$;
select pg_temp.plan('a',1,2,3); select pg_temp.plan('b',4,5); select pg_temp.plan('c',6,7,8); select pg_temp.plan('d',9,10);

create function pg_temp.publish(n integer) returns uuid language plpgsql as $$
declare previous text:=current_setting('request.jwt.claims',true); terms jsonb;
begin
 terms:=jsonb_build_object('service',10000,'addons',0,'discount',0,'adjustment',0,'subtotal',10000,'tax',700,'tip',0,'deposit',0,'total',10700,'currency','usd',
  'source_version',private.money_source(pg_temp.req(n))->>'version','policy_version','CFG-005','tax_evidence','synthetic-tax-decision','reason','Synthetic reviewed source','expires_at',now()+interval '1 day');
 perform set_config('request.jwt.claims','{"role":"authenticated","sub":"a1500000-0000-4000-8000-000000000004"}',true);
 perform public.money_approve_review('a1500000-0000-4000-8000-000000000003',jsonb_build_object('operation','snapshot','request',pg_temp.req(n),'terms',terms),'Synthetic second review');
 perform set_config('request.jwt.claims',coalesce(previous,''),true);
 return public.money_publish_snapshot(pg_temp.req(n),terms,'a1500000-0000-4000-8000-000000000003','a1500000-0000-4000-8000-000000000004');
end $$;

create function pg_temp.sub(n integer) returns uuid language sql as $$ select submission_id from public.service_request_submission_items where service_request_id=pg_temp.req(n) $$;
create function pg_temp.settle() returns void language plpgsql as $$ begin set constraints all immediate; set constraints all deferred; end $$;
create function pg_temp.notices() returns bigint language sql as $$
 select count(*) from public.notifications where user_id='a1500000-0000-4000-8000-000000000001' and title='Your plan is ready' $$;
create function pg_temp.payable(n integer) returns boolean language sql as $$ select (private.money_plan_payment_state(pg_temp.sub(n))->>'payable')::boolean $$;


update auth.users set email='homeowner-one@example.invalid', email_confirmed_at=now() where id='a1500000-0000-4000-8000-000000000001';
create function pg_temp.mail() returns private.homeowner_email_notices language sql as $$ select * from private.homeowner_email_notices where submission_id=pg_temp.sub(1) $$;
create function pg_temp.mail_id(n integer) returns uuid language sql as $$ select id from private.homeowner_email_notices where submission_id=pg_temp.sub(n) $$;
create function pg_temp.complete(variadic members integer[]) returns void language plpgsql as $$
begin perform pg_temp.publish(m) from unnest(members) m; set constraints all immediate; set constraints all deferred; end $$;
create function pg_temp.as_admin() returns void language sql as $$ select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1500000-0000-4000-8000-000000000003"}',true) $$;
create temp table mail_fixture(key text primary key,value jsonb);

-- Privileges.
select ok((select bool_and(not has_table_privilege(r,t,'SELECT') and not has_table_privilege(r,t,'INSERT') and not has_table_privilege(r,t,'UPDATE'))
 from unnest(array['anon','authenticated','service_role']) r, unnest(array['private.homeowner_email_notices','private.homeowner_email_settings']) t),'No client role reads or writes the outbox or the switch');
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('private.homeowner_email_notices'::regclass,'private.homeowner_email_settings'::regclass)),'Both tables have row security on');
select ok((select bool_and(has_function_privilege('service_role',f,'EXECUTE') and not has_function_privilege('authenticated',f,'EXECUTE') and not has_function_privilege('anon',f,'EXECUTE'))
 from unnest(array['public.homeowner_email_pending(integer)','public.homeowner_email_claim(uuid)','public.homeowner_email_record(uuid,uuid,text,text,text)']) f),'Only the service role runs the dispatcher commands');
select ok(has_function_privilege('authenticated','public.admin_homeowner_emails()','EXECUTE') and not has_function_privilege('anon','public.admin_homeowner_emails()','EXECUTE'),'The operator view needs a signed-in account');
select ok((select bool_and(prosecdef and proconfig @> array['search_path=""']) from pg_proc where proname in
 ('homeowner_email_gate','homeowner_email_queue_plan_ready','homeowner_email_pending','homeowner_email_claim','homeowner_email_record','admin_homeowner_emails')),
 'Every function that reads or writes the outbox is security definer with an empty search path');
select is((select count(*) from information_schema.columns where table_schema='private' and table_name='homeowner_email_notices' and column_name ~ '(email|recipient|address|subject|body)'),0::bigint,
 'The outbox stores no address, subject or body');

-- Switch closed (the default): a plan is announced in the app, and no email is queued.
select is((select enabled from private.homeowner_email_settings),false,'Homeowner emails ship switched off');
update private.money_feature_gates set enabled=true where name='plan_checkout';
select pg_temp.complete(4,5);
select is((select count(*) from private.plan_ready_notices where submission_id=pg_temp.sub(4)),1::bigint,'The plan was announced in the app');
select is((select count(*) from private.homeowner_email_notices),0::bigint,'A closed switch queues no email');
select is((select count(*) from public.homeowner_email_pending()),0::bigint,'and lists nothing to send');
update private.homeowner_email_settings set enabled=true;
select is((select count(*) from private.homeowner_email_notices),0::bigint,'Turning the switch on does not queue emails for earlier events');

-- Switch on: one email per announced plan.
select pg_temp.complete(1,2,3);
select is((select count(*) from private.homeowner_email_notices where submission_id=pg_temp.sub(1)),1::bigint,'An announced plan queues one email');
select results_eq($$select kind,event_key,user_id,state,attempts from pg_temp.mail()$$,
 $$values ('plan_ready'::text,'plan_ready:'||pg_temp.sub(1),'a1500000-0000-4000-8000-000000000001'::uuid,'pending'::text,0)$$,'It is pending, keyed by the plan');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,submission_id) values('plan_ready','plan_ready:'||pg_temp.sub(1),'a1500000-0000-4000-8000-000000000001',pg_temp.sub(1))$$,
 '23505',null,'A second email for the same event is refused');
select is((select array_agg(x) from public.homeowner_email_pending() x),array[pg_temp.mail_id(1)],'The dispatcher is offered the pending email');

-- Claim.
select throws_ok($$select public.homeowner_email_claim('00000000-0000-4000-8000-000000000000')$$,'P0002','Email notice not found','An unknown notice is refused');
insert into mail_fixture select 'c1',public.homeowner_email_claim(pg_temp.mail_id(1));
select is((select value->>'claimed' from mail_fixture where key='c1'),'true','The email is claimed');
select is((select value->>'recipient' from mail_fixture where key='c1'),'homeowner-one@example.invalid','with the account''s confirmed address');
select is((select (value->>'attempt')::int from mail_fixture where key='c1'),1,'as attempt one');
select is((select value->>'notice_id' from mail_fixture where key='c1'),pg_temp.mail_id(1)::text,'naming the notice the key is built from');
select results_eq($$select state,attempts,first_claimed_at is not null from pg_temp.mail()$$,$$values ('sending'::text,1,true)$$,'The row is sending');
select is(public.homeowner_email_claim(pg_temp.mail_id(1))->>'claimed','false','A second dispatcher cannot claim it while it is being sent');
select is((select count(*) from public.homeowner_email_pending()),0::bigint,'and it is not offered again');

-- Record.
select throws_ok($$select public.homeowner_email_record(pg_temp.mail_id(1),gen_random_uuid(),'sent','msg_x',null)$$,'40001','Notification claim is not current','A result for another claim is refused');
select throws_ok($$select public.homeowner_email_record(pg_temp.mail_id(1),(select (value->>'claim_id')::uuid from mail_fixture where key='c1'),'delivered',null,null)$$,
 'P0001','Unknown notification outcome','An outcome outside the three is refused');
select lives_ok($$select public.homeowner_email_record(pg_temp.mail_id(1),(select (value->>'claim_id')::uuid from mail_fixture where key='c1'),'unknown',null,'timeout reaching homeowner-one@example.invalid')$$,'A timeout is recorded as unknown');
select results_eq($$select state,attempts,claim_id is null,sent_at is null from pg_temp.mail()$$,$$values ('unknown'::text,1,true,true)$$,'The row is unknown and released');
select ok((select last_error !~ 'example\.invalid' from pg_temp.mail()),'The stored error holds no address');

-- Retry rules.
select is((select count(*) from public.homeowner_email_pending()),0::bigint,'An unknown result is not retried at once');
update private.homeowner_email_notices set claimed_at=now()-interval '16 minutes' where id=pg_temp.mail_id(1);
select is((select count(*) from public.homeowner_email_pending()),1::bigint,'It is offered again after 15 minutes');
insert into mail_fixture select 'c2',public.homeowner_email_claim(pg_temp.mail_id(1));
select is((select (value->>'attempt')::int from mail_fixture where key='c2'),2,'The second attempt is counted');
select is((select value->>'notice_id' from mail_fixture where key='c2'),(select value->>'notice_id' from mail_fixture where key='c1'),'on the same notice, so the same idempotency key');
select lives_ok($$select public.homeowner_email_record(pg_temp.mail_id(1),(select (value->>'claim_id')::uuid from mail_fixture where key='c2'),'failed',null,'Resend returned 422')$$,'A refusal is recorded as failed');
select is((select count(*) from public.homeowner_email_pending()),1::bigint,'A refusal may be tried again');
insert into mail_fixture select 'c3',public.homeowner_email_claim(pg_temp.mail_id(1));
select lives_ok($$select public.homeowner_email_record(pg_temp.mail_id(1),(select (value->>'claim_id')::uuid from mail_fixture where key='c3'),'failed',null,'Resend returned 422')$$,'The third attempt is recorded');
select is((select attempts from pg_temp.mail()),3,'Three attempts were made');
select is((select count(*) from public.homeowner_email_pending()),0::bigint,'There is no fourth attempt');
select is(public.homeowner_email_claim(pg_temp.mail_id(1))->>'claimed','false','and a claim is refused');

-- Sent.
select pg_temp.complete(6,7,8);
insert into mail_fixture select 'c6',public.homeowner_email_claim(pg_temp.mail_id(6));
select lives_ok($$select public.homeowner_email_record(pg_temp.mail_id(6),(select (value->>'claim_id')::uuid from mail_fixture where key='c6'),'sent',' msg_abc ',null)$$,'A sent email is recorded');
select results_eq($$select state,provider_message_id,sent_at is not null,last_error is null from private.homeowner_email_notices where id=pg_temp.mail_id(6)$$,
 $$values ('sent'::text,'msg_abc'::text,true,true)$$,'with the provider''s message ID');
select is(public.homeowner_email_claim(pg_temp.mail_id(6))->>'state','sent','A sent email is never claimed again');

-- The 24-hour key window.
select pg_temp.complete(9,10);
insert into mail_fixture select 'c9',public.homeowner_email_claim(pg_temp.mail_id(9));
select public.homeowner_email_record(pg_temp.mail_id(9),(select (value->>'claim_id')::uuid from mail_fixture where key='c9'),'unknown',null,'timeout');
update private.homeowner_email_notices set claimed_at=now()-interval '23 hours 30 minutes',first_claimed_at=now()-interval '23 hours 30 minutes' where id=pg_temp.mail_id(9);
select is(public.homeowner_email_claim(pg_temp.mail_id(9))->>'claimed','false','No attempt is made once the provider may have dropped the key');

-- The email is not sent when it is no longer true, or has nowhere to go.
select pg_temp.plan('f',11,12);
select pg_temp.complete(11,12);
set local mercurius.owner_maintenance = 'on';
update public.service_requests set status='matched',quote_status='submitted' where id=pg_temp.req(12);
set local mercurius.owner_maintenance = 'off';
select is(public.homeowner_email_claim(pg_temp.mail_id(11))->>'state','skipped','A plan that stopped being ready is not announced by email');
select is((select attempts from private.homeowner_email_notices where id=pg_temp.mail_id(11)),0,'and no attempt is counted');
select is((select count(*) from public.homeowner_email_pending()),0::bigint,'A skipped email is not offered again');

-- Operator view.
select throws_ok($$select public.admin_homeowner_emails()$$,'42501','Admin authorization required','The operator view refuses a caller who is not an admin');
select pg_temp.as_admin();
select is(public.admin_homeowner_emails()->>'enabled','true','An admin sees the switch');
select is(public.admin_homeowner_emails()->'counts',jsonb_build_object('failed',1,'sent',1,'unknown',1,'skipped',1),'and the count in each state');
select is(jsonb_array_length(public.admin_homeowner_emails()->'needs_attention'),2,'The two emails that will not be retried need attention');
select ok((select public.admin_homeowner_emails()::text !~ 'example\.invalid'),'The operator view holds no address');
select set_config('request.jwt.claims','',true);

-- Switch off again: nothing is offered or claimed.
select pg_temp.plan('g',13);
update private.homeowner_email_settings set enabled=false;
select is((select count(*) from public.homeowner_email_pending()),0::bigint,'A closed switch offers nothing');
select is(public.homeowner_email_claim(pg_temp.mail_id(6))->>'state','disabled','and claims nothing');

select * from finish();
rollback;
