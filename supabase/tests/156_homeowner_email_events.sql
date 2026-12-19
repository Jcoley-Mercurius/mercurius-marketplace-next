begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- TRACE-186 / DEC-2026-096: the provider-confirmed, quote-ready and service-cancelled emails
-- (20261229001000). Synthetic fixture only; addresses are example.invalid.
insert into auth.users(id,raw_user_meta_data) values
 ('a1560000-0000-4000-8000-000000000001','{}'),('a1560000-0000-4000-8000-000000000002','{}');
update auth.users set email='homeowner-one@example.invalid', email_confirmed_at=now() where id='a1560000-0000-4000-8000-000000000001';
insert into public.contractors(id,name,is_active,marketing_enabled) values
 ('a1560000-0000-4000-8000-0000000000c1','Synthetic provider',true,true),
 ('a1560000-0000-4000-8000-0000000000c2','Synthetic provider two',true,true);
insert into public.coverage_areas(zip_code,city) values('00000','Synthetic') on conflict do nothing;
create function pg_temp.req(n integer) returns uuid language sql immutable as $$ select ('a1561000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.quote(n integer) returns uuid language sql immutable as $$ select ('a1562000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,status,service_catalog_id,frequency,zip_code)
 select pg_temp.req(n),'a1560000-0000-4000-8000-000000000001','a1560000-0000-4000-8000-0000000000c1',
 'Synthetic service '||n,'Synthetic address','pending',(select id from public.services_catalog where is_active order by id limit 1),'one-time','00000'
 from generate_series(1,14) n;
-- No provider yet on request 9.
update public.service_requests set contractor_id=null where id=pg_temp.req(9);

create function pg_temp.schedule(n integer) returns void language sql as $$
 update public.service_requests set status='scheduled' where id=pg_temp.req(n) $$;
-- The cancellation guard needs the cancellation command's evidence, which this fixture does not
-- build; it is set aside for the step. The queueing trigger under test stays on.
create function pg_temp.cancel(n integer) returns void language plpgsql as $$
begin
 alter table public.service_requests disable trigger guard_cancellation_evidence;
 update public.service_requests set status='cancelled' where id=pg_temp.req(n);
 alter table public.service_requests enable trigger guard_cancellation_evidence;
end $$;
create function pg_temp.send_quote(n integer, q integer, expires timestamptz default now()+interval '24 hours') returns void language plpgsql as $$
begin
 insert into public.request_quotes(id,request_id,revision,amount,sender_id,reason)
  values(pg_temp.quote(q),pg_temp.req(n),q,100,'a1560000-0000-4000-8000-000000000002','Synthetic quote');
 update public.service_requests set current_quote_id=pg_temp.quote(q), quote_status='submitted', quote_expires_at=expires where id=pg_temp.req(n);
end $$;
create function pg_temp.mails(n integer, k text) returns bigint language sql as $$
 select count(*) from private.homeowner_email_notices where request_id=pg_temp.req(n) and kind=k $$;
create function pg_temp.mail_id(n integer, k text) returns uuid language sql as $$
 select id from private.homeowner_email_notices where request_id=pg_temp.req(n) and kind=k order by created_at desc, event_key desc limit 1 $$;
create function pg_temp.claim(n integer, k text) returns jsonb language sql as $$ select public.homeowner_email_claim(pg_temp.mail_id(n,k)) $$;
create function pg_temp.why(n integer, k text) returns text language sql as $$
 select last_error from private.homeowner_email_notices where id=pg_temp.mail_id(n,k) $$;

-- Privileges and shape.
select ok(not has_function_privilege('service_role','private.homeowner_email_queue_provider_confirmed()','EXECUTE')
  and not has_function_privilege('service_role','private.homeowner_email_queue_quote_ready()','EXECUTE')
  and not has_function_privilege('service_role','private.homeowner_email_queue_cancelled()','EXECUTE')
  and not has_function_privilege('authenticated','private.homeowner_email_queue_provider_confirmed()','EXECUTE')
  and not has_function_privilege('authenticated','private.homeowner_email_queue_quote_ready()','EXECUTE')
  and not has_function_privilege('authenticated','private.homeowner_email_queue_cancelled()','EXECUTE'),'No API role can call the queueing functions');
select ok(has_function_privilege('service_role','public.homeowner_email_claim(uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.homeowner_email_claim(uuid)','EXECUTE')
  and not has_function_privilege('anon','public.homeowner_email_claim(uuid)','EXECUTE'),'Only the service role claims, as before');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id) values('provider_confirmed','synthetic-156a','a1560000-0000-4000-8000-000000000001')$$,
 '23514',null,'A provider-confirmed email must name its request');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,request_id,event_at) values('quote_ready','synthetic-156b','a1560000-0000-4000-8000-000000000001',pg_temp.req(1),now())$$,
 '23514',null,'A quote email must name its quote');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id) values('service_cancelled','synthetic-156c','a1560000-0000-4000-8000-000000000001')$$,
 '23514',null,'A cancellation email must name its request');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id) values('reminder','synthetic-156d','a1560000-0000-4000-8000-000000000001')$$,
 '23514',null,'An unknown kind is still refused');

-- Switch closed (the default): the changes are recorded and nothing is queued.
select is((select enabled from private.homeowner_email_settings),false,'Homeowner emails ship switched off');
select pg_temp.schedule(1);
select pg_temp.send_quote(1,1);
select pg_temp.cancel(1);
select is((select status::text from public.service_requests where id=pg_temp.req(1)),'cancelled','The changes are recorded');
select is((select count(*) from private.homeowner_email_notices where request_id=pg_temp.req(1)),0::bigint,'A closed switch queues no email');

update private.homeowner_email_settings set enabled=true;
select is((select count(*) from private.homeowner_email_notices where request_id=pg_temp.req(1)),0::bigint,'Turning the switch on queues nothing for earlier events');

-- Provider confirmed.
select pg_temp.schedule(2);
select is(pg_temp.mails(2,'provider_confirmed'),1::bigint,'A request scheduled with a provider queues one email');
select results_eq($$select user_id,state,attempts,quote_id is null from private.homeowner_email_notices where request_id=pg_temp.req(2)$$,
 $$values ('a1560000-0000-4000-8000-000000000001'::uuid,'pending'::text,0,true)$$,'It is pending, for the homeowner');
update public.service_requests set address='Synthetic address changed' where id=pg_temp.req(2);
update public.service_requests set status='scheduled' where id=pg_temp.req(2);
select is(pg_temp.mails(2,'provider_confirmed'),1::bigint,'Other changes to a scheduled request queue nothing more');
update public.service_requests set status='pending' where id=pg_temp.req(2);
select pg_temp.schedule(2);
select is(pg_temp.mails(2,'provider_confirmed'),1::bigint,'Returning to scheduled with the same provider queues nothing more');
update public.service_requests set status='pending', contractor_id='a1560000-0000-4000-8000-0000000000c2' where id=pg_temp.req(2);
select pg_temp.schedule(2);
select is(pg_temp.mails(2,'provider_confirmed'),2::bigint,'A different provider confirming is a new event');
update public.service_requests set status='disputed' where id=pg_temp.req(12);
select pg_temp.schedule(12);
select is(pg_temp.mails(12,'provider_confirmed'),0::bigint,'Only a request not yet scheduled can queue it: a write from a later status queues nothing');
update public.service_requests set status='pending' where id=pg_temp.req(12);
select pg_temp.schedule(9);
select is(pg_temp.mails(9,'provider_confirmed'),0::bigint,'A request scheduled with no provider queues nothing');
update public.service_requests set status='matched' where id=pg_temp.req(10);
select is((select count(*) from private.homeowner_email_notices where request_id=pg_temp.req(10)),0::bigint,'A status other than scheduled or cancelled queues nothing');
select is((select count(*) from public.homeowner_email_pending() x where x=pg_temp.mail_id(2,'provider_confirmed')),1::bigint,'The dispatcher is offered it');

create temp table mail_fixture(key text primary key,value jsonb);
insert into mail_fixture select 'p2',pg_temp.claim(2,'provider_confirmed');
select is((select value->>'claimed' from mail_fixture where key='p2'),'true','The provider-confirmed email is claimed');
select is((select value->>'kind' from mail_fixture where key='p2'),'provider_confirmed','as its kind');
select is((select value->>'recipient' from mail_fixture where key='p2'),'homeowner-one@example.invalid','to the account''s confirmed address');
select lives_ok($$select public.homeowner_email_record(pg_temp.mail_id(2,'provider_confirmed'),(select (value->>'claim_id')::uuid from mail_fixture where key='p2'),'sent','msg_synthetic',null)$$,'and its result is recorded');

select pg_temp.schedule(3);
select pg_temp.cancel(3);
select is(pg_temp.claim(3,'provider_confirmed')->>'state','skipped','A provider-confirmed email is not sent once the service was cancelled');
select is(pg_temp.why(3,'provider_confirmed'),'Not sent: the service is no longer newly confirmed','and says why');
select pg_temp.schedule(4);
update public.service_requests set status='pending', contractor_id=null where id=pg_temp.req(4);
select is(pg_temp.claim(4,'provider_confirmed')->>'state','skipped','nor once the provider is gone');

-- Quote ready.
select pg_temp.send_quote(5,7);
select is(pg_temp.mails(5,'quote_ready'),1::bigint,'A quote that needs an answer queues one email');
select is((select quote_id from private.homeowner_email_notices where id=pg_temp.mail_id(5,'quote_ready')),pg_temp.quote(7),'tied to that quote');
update public.service_requests set quote_status='submitted', quote_amount=120 where id=pg_temp.req(5);
select is(pg_temp.mails(5,'quote_ready'),1::bigint,'Other changes to the same quote queue nothing more');
select is(pg_temp.claim(5,'quote_ready')->>'claimed','true','The quote email is claimed while the quote waits');

select pg_temp.send_quote(6,2);
create temp table first_quote_mail as select pg_temp.mail_id(6,'quote_ready') id;
update public.request_quotes set status='superseded' where id=pg_temp.quote(2);
select pg_temp.send_quote(6,3);
select is(pg_temp.mails(6,'quote_ready'),2::bigint,'A revised quote is a new quote and queues its own email');
select is(public.homeowner_email_claim((select id from first_quote_mail))->>'state','skipped','The email for the replaced quote is not sent');
select is((select last_error from private.homeowner_email_notices where id=(select id from first_quote_mail)),'Not sent: the quote no longer waits for an answer','and says why');
select is((select public.homeowner_email_claim(id)->>'claimed' from private.homeowner_email_notices where quote_id=pg_temp.quote(3)),'true','while the email for the current quote is');

select pg_temp.send_quote(7,4);
update public.service_requests set quote_status='declined' where id=pg_temp.req(7);
select is(pg_temp.claim(7,'quote_ready')->>'state','skipped','A quote email is not sent once the quote was answered');
select pg_temp.send_quote(8,5, now()-interval '1 minute');
select is(pg_temp.claim(8,'quote_ready')->>'state','skipped','nor once the quote expired');
select pg_temp.send_quote(11,6);
select pg_temp.cancel(11);
select is(pg_temp.claim(11,'quote_ready')->>'state','skipped','nor once the request was cancelled');
update public.service_requests set quote_status='expired' where id=pg_temp.req(12);
select is(pg_temp.mails(12,'quote_ready'),0::bigint,'A quote status other than waiting queues nothing');

-- Service cancelled.
select is(pg_temp.mails(3,'service_cancelled'),1::bigint,'A cancellation queues one email');
update public.service_requests set address='Synthetic address changed' where id=pg_temp.req(3);
select is(pg_temp.mails(3,'service_cancelled'),1::bigint,'Other changes to a cancelled request queue nothing more');
select is(pg_temp.claim(3,'service_cancelled')->>'claimed','true','The cancellation email is claimed while the service is cancelled');
select pg_temp.cancel(13);
update public.service_requests set status='pending' where id=pg_temp.req(13);
select is(pg_temp.claim(13,'service_cancelled')->>'state','skipped','A cancellation email is not sent if the service is no longer cancelled');
select is(pg_temp.why(13,'service_cancelled'),'Not sent: the service is not cancelled','and says why');

-- No confirmed address: not sent.
update public.service_requests set customer_id='a1560000-0000-4000-8000-000000000002' where id=pg_temp.req(14);
select pg_temp.schedule(14);
select is(pg_temp.claim(14,'provider_confirmed')->>'state','skipped','An account with no confirmed address is not emailed');

-- Earlier kinds are unchanged.
insert into private.homeowner_email_notices(kind,event_key,user_id) values('plan_ready','synthetic-156p','a1560000-0000-4000-8000-000000000001');
select is(public.homeowner_email_claim((select id from private.homeowner_email_notices where event_key='synthetic-156p'))->>'state','skipped','A plan-ready email with no ready plan is still skipped');
select is((select count(*) from pg_trigger where tgrelid='public.service_requests'::regclass and tgname='homeowner_email_queue_completion' and tgenabled='O'),1::bigint,'The completion email trigger is still in place');

-- Queueing cannot block the business change.
select ok((select bool_and(prosrc ~ 'exception when others then\s*null;') from pg_proc where oid in (
  'private.homeowner_email_queue_provider_confirmed()'::regprocedure,'private.homeowner_email_queue_quote_ready()'::regprocedure,
  'private.homeowner_email_queue_cancelled()'::regprocedure)),'Queueing runs inside a block that swallows any failure');
select ok((select bool_and(a.attname not in ('email','recipient','subject','body','address','service_type','contractor_id','amount')) from pg_attribute a
 where a.attrelid='private.homeowner_email_notices'::regclass and a.attnum>0 and not a.attisdropped),'The outbox still stores no address, subject, body, service, provider or amount');

select * from finish();
rollback;
