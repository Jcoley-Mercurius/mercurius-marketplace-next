begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- TRACE-182 / DEC-2026-093: the "please confirm your completed service" email (20261225001000).
-- Synthetic fixture only; addresses are example.invalid.
insert into auth.users(id,raw_user_meta_data) values
 ('a1520000-0000-4000-8000-000000000001','{}'),('a1520000-0000-4000-8000-000000000002','{}');
update auth.users set email='homeowner-one@example.invalid', email_confirmed_at=now() where id='a1520000-0000-4000-8000-000000000001';
insert into public.contractors(id,name,is_active,marketing_enabled) values('a1520000-0000-4000-8000-0000000000c1','Synthetic provider',true,true);
insert into public.coverage_areas(zip_code,city) values('00000','Synthetic') on conflict do nothing;
create function pg_temp.req(n integer) returns uuid language sql immutable as $$ select ('a1521000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,status,service_catalog_id,frequency,zip_code)
 select pg_temp.req(n),'a1520000-0000-4000-8000-000000000001','a1520000-0000-4000-8000-0000000000c1',
 'Synthetic service '||n,'Synthetic address','in_progress',(select id from public.services_catalog where is_active order by id limit 1),'one-time','00000'
 from generate_series(1,6) n;
create function pg_temp.finish_job(n integer, at timestamptz default now()) returns void language sql as $$
 update public.service_requests set status='vendor_completed', vendor_completed_at=at where id=pg_temp.req(n) $$;
create function pg_temp.mails(n integer) returns bigint language sql as $$
 select count(*) from private.homeowner_email_notices where request_id=pg_temp.req(n) $$;
create function pg_temp.mail_id(n integer) returns uuid language sql as $$
 select id from private.homeowner_email_notices where request_id=pg_temp.req(n) order by event_at desc limit 1 $$;
-- Rework: the start guard needs an accepted offer this fixture does not build, so it is set aside for the step.
create function pg_temp.rework(n integer) returns void language plpgsql as $$
begin
 alter table public.service_requests disable trigger guard_fulfillment_start;
 update public.service_requests set status='in_progress' where id=pg_temp.req(n);
 alter table public.service_requests enable trigger guard_fulfillment_start;
end $$;
create temp table mail_fixture(key text primary key,value jsonb);

select ok(not has_function_privilege('service_role','private.homeowner_email_queue_completion()','EXECUTE')
  and not has_function_privilege('authenticated','private.homeowner_email_queue_completion()','EXECUTE'),'No API role can call the queueing function');
select ok(has_function_privilege('service_role','public.homeowner_email_claim(uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.homeowner_email_claim(uuid)','EXECUTE')
  and not has_function_privilege('anon','public.homeowner_email_claim(uuid)','EXECUTE'),'Only the service role claims, as before');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id) values('completion_confirm','synthetic-152','a1520000-0000-4000-8000-000000000001')$$,
 '23514',null,'A completion email must name its request and its completion');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id) values('newsletter','synthetic-152n','a1520000-0000-4000-8000-000000000001')$$,
 '23514',null,'An unknown kind is still refused');

-- Switch closed (the default): the completion is recorded and no email is queued.
select is((select enabled from private.homeowner_email_settings),false,'Homeowner emails ship switched off');
select pg_temp.finish_job(1);
select is((select status from public.service_requests where id=pg_temp.req(1)),'vendor_completed','The completion is recorded');
select is(pg_temp.mails(1),0::bigint,'A closed switch queues no email');

-- Switch on: one email per completion.
update private.homeowner_email_settings set enabled=true;
select is(pg_temp.mails(1),0::bigint,'Turning the switch on queues nothing for an earlier completion');
select pg_temp.finish_job(2);
select is(pg_temp.mails(2),1::bigint,'Marking a service complete queues one email');
select results_eq($$select kind,user_id,state,attempts,event_at=(select vendor_completed_at from public.service_requests where id=pg_temp.req(2)) from private.homeowner_email_notices where request_id=pg_temp.req(2)$$,
 $$values ('completion_confirm'::text,'a1520000-0000-4000-8000-000000000001'::uuid,'pending'::text,0,true)$$,'It is pending, for the homeowner, tied to that completion');
update public.service_requests set address='Synthetic address changed' where id=pg_temp.req(2);
update public.service_requests set status='vendor_completed' where id=pg_temp.req(2);
select is(pg_temp.mails(2),1::bigint,'Other changes to a completed service queue nothing more');
select is((select count(*) from public.homeowner_email_pending() x where x=pg_temp.mail_id(2)),1::bigint,'The dispatcher is offered it');

-- Other statuses queue nothing.
update public.service_requests set status='scheduled' where id=pg_temp.req(3);
select is(pg_temp.mails(3),0::bigint,'A status other than marked-complete queues nothing');

-- Claim: sent to the account's confirmed address while the service still waits.
insert into mail_fixture select 'c2',public.homeowner_email_claim(pg_temp.mail_id(2));
select is((select value->>'claimed' from mail_fixture where key='c2'),'true','The email is claimed');
select is((select value->>'kind' from mail_fixture where key='c2'),'completion_confirm','as a completion email');
select is((select value->>'recipient' from mail_fixture where key='c2'),'homeowner-one@example.invalid','to the account''s confirmed address');
select lives_ok($$select public.homeowner_email_record(pg_temp.mail_id(2),(select (value->>'claim_id')::uuid from mail_fixture where key='c2'),'sent','msg_synthetic',null)$$,'and its result is recorded');
select is((select state from private.homeowner_email_notices where id=pg_temp.mail_id(2)),'sent','The row is sent');

-- Rework, then complete again: a new completion, a new email.
select pg_temp.rework(2);
select pg_temp.finish_job(2, now()+interval '1 hour');
select is(pg_temp.mails(2),2::bigint,'A service marked complete again after rework queues a second email');

-- Not sent when it is no longer true.
select pg_temp.finish_job(4);
-- Any status other than vendor_completed means the completion no longer waits; a direct move to
-- homeowner_confirmed needs the homeowner's session, so review stands in for it here.
update public.service_requests set status='pending_review' where id=pg_temp.req(4);
select is(public.homeowner_email_claim(pg_temp.mail_id(4))->>'state','skipped','An email for a service that left the waiting state is not sent');
select is((select last_error from private.homeowner_email_notices where id=pg_temp.mail_id(4)),'Not sent: the service no longer waits for confirmation','and says why');

select pg_temp.finish_job(5);
update public.service_requests set status='disputed' where id=pg_temp.req(5);
select is(public.homeowner_email_claim(pg_temp.mail_id(5))->>'state','skipped','nor for one that was disputed');

select pg_temp.finish_job(6, now()-interval '2 hours');
create temp table first_mail as select pg_temp.mail_id(6) id;
select pg_temp.rework(6);
select pg_temp.finish_job(6, now());
select is(public.homeowner_email_claim((select id from first_mail))->>'state','skipped','An email for an earlier completion is not sent once the service was completed again');
select is(public.homeowner_email_claim(pg_temp.mail_id(6))->>'claimed','true','while the email for the current completion is');

-- The plan-ready email is still refused without a ready plan (unchanged behaviour).
insert into private.homeowner_email_notices(kind,event_key,user_id) values('plan_ready','synthetic-152p','a1520000-0000-4000-8000-000000000001');
select is(public.homeowner_email_claim((select id from private.homeowner_email_notices where event_key='synthetic-152p'))->>'state','skipped','A plan-ready email with no ready plan is still skipped');

-- Queueing cannot block a completion.
select ok((select prosrc ~ 'exception when others then\s*null;' from pg_proc where oid='private.homeowner_email_queue_completion()'::regprocedure),
 'Queueing runs inside a block that swallows any failure');
select ok((select bool_and(a.attname not in ('email','recipient','subject','body','address','service_type')) from pg_attribute a
 where a.attrelid='private.homeowner_email_notices'::regclass and a.attnum>0 and not a.attisdropped),'The outbox still stores no address, subject, body or service');

select * from finish();
rollback;
