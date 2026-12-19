begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- TRACE-183 / DEC-2026-094: Resend's last report for sent homeowner emails (20261226001000).
-- Synthetic fixture only.
insert into auth.users(id,raw_user_meta_data) values
 ('a1530000-0000-4000-8000-000000000001','{}'),('a1530000-0000-4000-8000-000000000003','{}');
insert into public.user_roles(user_id,role) values('a1530000-0000-4000-8000-000000000003','admin');
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('a1531000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
-- 1 sent now; 2 sent 8 days ago; 3 pending; 4 sent with no provider ID; 5 sent, delivered;
-- 6 sent, delayed, asked 5 minutes ago; 7 sent, in transit, asked 11 minutes ago; 8 sent, bounced.
insert into private.homeowner_email_notices(id,kind,event_key,user_id,state,sent_at,provider_message_id,delivery_state,delivery_checked_at)
 select pg_temp.id(n),'plan_ready','synthetic-153:'||n,'a1530000-0000-4000-8000-000000000001',st,sent,pid,ds,chk
 from (values
  (1,'sent',now()-interval '1 hour','synthetic-message-1',null,null),
  (2,'sent',now()-interval '8 days','synthetic-message-2',null,null),
  (3,'pending',null,null,null,null),
  (4,'sent',now()-interval '1 hour',null,null,null),
  (5,'sent',now()-interval '2 hours','synthetic-message-5','delivered',now()-interval '1 hour'),
  (6,'sent',now()-interval '3 hours','synthetic-message-6','delayed',now()-interval '5 minutes'),
  (7,'sent',now()-interval '4 hours','synthetic-message-7','in_transit',now()-interval '11 minutes'),
  (8,'sent',now()-interval '5 hours','synthetic-message-8','bounced',now()-interval '1 hour')
 ) v(n,st,sent,pid,ds,chk);

-- Privileges.
select ok((select bool_and(has_function_privilege('service_role',f,'EXECUTE') and not has_function_privilege('authenticated',f,'EXECUTE') and not has_function_privilege('anon',f,'EXECUTE'))
 from unnest(array['public.homeowner_email_delivery_due(integer)','public.homeowner_email_delivery_record(uuid,text)']) f),'Only the service role asks and records');
select throws_ok($$insert into private.homeowner_email_notices(kind,event_key,user_id,delivery_state) values('plan_ready','synthetic-153:x','a1530000-0000-4000-8000-000000000001','read')$$,
 '23514',null,'A label outside the list is refused by the table');

-- Which emails are due.
select is((select array_agg(notice_id order by notice_id) from public.homeowner_email_delivery_due()),array[pg_temp.id(1),pg_temp.id(7)],
 'Due: sent in the last 7 days with a provider ID, not settled, and not asked in the last 10 minutes');
select is((select notice_id from public.homeowner_email_delivery_due(1)),pg_temp.id(1),'The email that has waited longest for an answer comes first');
select is((select provider_message_id from public.homeowner_email_delivery_due() where notice_id=pg_temp.id(1)),'synthetic-message-1','with the ID to ask Resend about');
select is((select count(*) from public.homeowner_email_delivery_due(0)),1::bigint,'The limit is at least one');

-- Recording.
select throws_ok($$select public.homeowner_email_delivery_record(pg_temp.id(1),'read')$$,'22023','Unknown delivery state','An unknown label is refused');
select is(public.homeowner_email_delivery_record(pg_temp.id(3),'delivered'),false,'An email that was not sent takes no delivery label');
select is((select delivery_state from private.homeowner_email_notices where id=pg_temp.id(3)),null,'and stays without one');
select is(public.homeowner_email_delivery_record(pg_temp.id(1),null),true,'A lookup with no answer is recorded as asked');
select results_eq($$select delivery_state, delivery_checked_at is not null from private.homeowner_email_notices where id=pg_temp.id(1)$$,$$values (null::text,true)$$,'with the time and no label');
select is((select count(*) from public.homeowner_email_delivery_due() where notice_id=pg_temp.id(1)),0::bigint,'so it is not asked about again at once');
select is(public.homeowner_email_delivery_record(pg_temp.id(7),'delivered'),true,'An answer is stored');
select is((select delivery_state from private.homeowner_email_notices where id=pg_temp.id(7)),'delivered','as its label');
select is((select count(*) from public.homeowner_email_delivery_due()),0::bigint,'A settled email is not asked about again');
update private.homeowner_email_notices set delivery_checked_at=now()-interval '11 minutes' where id=pg_temp.id(6);
select is(public.homeowner_email_delivery_record(pg_temp.id(6),null),true,'A later lookup with no answer');
select is((select delivery_state from private.homeowner_email_notices where id=pg_temp.id(6)),'delayed','keeps the earlier label');
select results_eq($$select state,attempts,sent_at is not null from private.homeowner_email_notices where id=pg_temp.id(7)$$,$$values ('sent'::text,0,true)$$,'Recording a label changes nothing about the send');

-- The operator view.
select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1530000-0000-4000-8000-000000000003"}',true);
set local role authenticated;
select is(public.admin_homeowner_emails()->'delivery',jsonb_build_object('delivered',2,'bounced',1,'delayed',1,'not_checked',3),'An admin sees sent emails counted by last report');
select is(jsonb_array_length(public.admin_homeowner_emails()->'undelivered'),1,'and the one reported as not delivered');
select is(public.admin_homeowner_emails()->'undelivered'->0->>'delivery_state','bounced','with its label');
select is((public.admin_homeowner_emails()->>'checkable')::int,0,'and how many can be asked about now');
select ok((select public.admin_homeowner_emails()::text !~ 'synthetic-message'),'The operator view holds no provider ID');
select ok(public.admin_homeowner_emails() ?& array['enabled','instant','waiting','counts','needs_attention'],'The earlier keys are still there');
reset role;

select * from finish();
rollback;
