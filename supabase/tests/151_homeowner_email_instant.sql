begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- TRACE-181 / DEC-2026-092: an email is asked for when it is queued (20261224001000).
-- Synthetic fixture only. Nothing leaves: the transaction is rolled back before pg_net can send.
insert into auth.users(id,raw_user_meta_data) values
 ('a1510000-0000-4000-8000-000000000001','{}'),('a1510000-0000-4000-8000-000000000003','{}');
insert into public.user_roles(user_id,role) values('a1510000-0000-4000-8000-000000000003','admin');
create function pg_temp.queue(label text) returns void language sql as $$
 insert into private.homeowner_email_notices(kind,event_key,user_id)
 values('plan_ready','synthetic-instant:'||label,'a1510000-0000-4000-8000-000000000001') $$;
create function pg_temp.asked() returns bigint language sql as $$
 select count(*) from net.http_request_queue where url like 'https://synthetic.example.invalid/%' $$;

select ok(to_regproc('net.http_get') is not null,'The database can make an HTTPS request');
select ok(not has_table_privilege('service_role','private.homeowner_email_dispatch','SELECT')
  and not has_table_privilege('authenticated','private.homeowner_email_dispatch','SELECT')
  and not has_table_privilege('anon','private.homeowner_email_dispatch','SELECT'),'No API role can read the address or the secret');
select ok((select relrowsecurity from pg_class where oid='private.homeowner_email_dispatch'::regclass),'Row security is on');
select ok(not has_function_privilege('service_role','private.homeowner_email_kick()','EXECUTE')
  and not has_function_privilege('authenticated','private.homeowner_email_instant()','EXECUTE'),'No API role can call the private functions');
select is((select count(*) from private.homeowner_email_dispatch where url is null and secret is null),1::bigint,'It starts empty');

select throws_ok($$update private.homeowner_email_dispatch set url='http://synthetic.example.invalid/run',secret='synthetic-secret-0123456789'$$,'23514',null,'The address must be https');
select throws_ok($$update private.homeowner_email_dispatch set url='https://synthetic.example.invalid/run',secret='short'$$,'23514',null,'The secret must be at least 16 characters');
select throws_ok($$update private.homeowner_email_dispatch set url='https://synthetic.example.invalid/run'$$,'23514',null,'An address without a secret is refused');
select throws_ok($$insert into private.homeowner_email_dispatch(singleton) values (false)$$,'23514',null,'There is one row only');

-- Switch on, nothing stored: queued, not asked for.
update private.homeowner_email_settings set enabled=true;
select pg_temp.queue('a');
select is(pg_temp.asked(),0::bigint,'With no address stored, no request is made');

-- Stored, switch off: not asked for.
update private.homeowner_email_dispatch set url='https://synthetic.example.invalid/api/cron/homeowner-emails',secret='synthetic-secret-0123456789';
update private.homeowner_email_settings set enabled=false;
select pg_temp.queue('b');
select is(pg_temp.asked(),0::bigint,'With the email switch off, no request is made');

-- Both: one request per queued email, to the stored address, with the bearer secret.
update private.homeowner_email_settings set enabled=true;
select pg_temp.queue('c');
select is(pg_temp.asked(),1::bigint,'A queued email asks for one run');
select is((select method::text from net.http_request_queue where url like 'https://synthetic.example.invalid/%'),'GET','It is a GET');
select is((select url from net.http_request_queue where url like 'https://synthetic.example.invalid/%'),
  'https://synthetic.example.invalid/api/cron/homeowner-emails','to the stored address');
select is((select headers->>'Authorization' from net.http_request_queue where url like 'https://synthetic.example.invalid/%'),
  'Bearer synthetic-secret-0123456789','with the bearer secret');
select ok((select body is null and (select count(*) from jsonb_object_keys(headers))=1 from net.http_request_queue where url like 'https://synthetic.example.invalid/%'),
  'It carries nothing else: no body and no other header');
insert into private.homeowner_email_notices(kind,event_key,user_id) values('plan_ready','synthetic-instant:c','a1510000-0000-4000-8000-000000000001') on conflict (event_key) do nothing;
select is(pg_temp.asked(),1::bigint,'A repeat of the same event asks for nothing more');

-- The operator view.
select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1510000-0000-4000-8000-000000000003"}',true);
set local role authenticated;
select is(public.admin_homeowner_emails()->>'instant','true','An admin sees that sending on the event is set up');
select ok((select public.admin_homeowner_emails()::text !~ 'synthetic-secret|synthetic\.example'),'The operator view holds neither the address nor the secret');
reset role;
update private.homeowner_email_dispatch set url=null,secret=null;
set local role authenticated;
select is(public.admin_homeowner_emails()->>'instant','false','and that it is not, when nothing is stored');
reset role;

-- A request that cannot be made must not undo the queued email. The test role does not own pg_net's
-- functions and cannot make the call fail, so this checks the guard is in the function, not its effect.
select ok((select prosrc ~ 'perform net\.http_get\([^;]*;\s*exception when others then\s*null;' from pg_proc where oid='private.homeowner_email_kick()'::regprocedure),
  'The request is made inside a block that swallows any failure');

select * from finish();
rollback;
