begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- TRACE-190 / DEC-2026-099: test-recipient mode (20270101001000). While the test list is not
-- empty, only an account whose confirmed address is on it is emailed; every other email is closed
-- as not sent and stays closed. Synthetic fixture only; addresses are example.invalid.
insert into auth.users(id,raw_user_meta_data) values
 ('a1600000-0000-4000-8000-000000000001','{}'),('a1600000-0000-4000-8000-000000000002','{}'),('a1600000-0000-4000-8000-000000000003','{}');
update auth.users set email='owner-test@example.invalid', email_confirmed_at=now() where id='a1600000-0000-4000-8000-000000000001';
update auth.users set email='real-homeowner@example.invalid', email_confirmed_at=now() where id='a1600000-0000-4000-8000-000000000002';
delete from public.user_roles where user_id='a1600000-0000-4000-8000-000000000003';
insert into public.user_roles(user_id,role) values ('a1600000-0000-4000-8000-000000000003','admin');
insert into public.contractors(id,name,is_active,marketing_enabled) values ('a1600000-0000-4000-8000-0000000000c1','Synthetic provider',true,true);
insert into public.coverage_areas(zip_code,city) values('00000','Synthetic') on conflict do nothing;
create function pg_temp.req(n integer) returns uuid language sql immutable as $$ select ('a1601000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
-- Odd requests belong to the test account (user 1), even ones to another homeowner (user 2).
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,status,service_catalog_id,frequency,zip_code)
 select pg_temp.req(n),('a1600000-0000-4000-8000-00000000000'||(2 - n % 2))::uuid,'a1600000-0000-4000-8000-0000000000c1',
 'Synthetic service '||n,'Synthetic address','pending',(select id from public.services_catalog where is_active order by id limit 1),'one-time','00000'
 from generate_series(1,8) n;
create function pg_temp.schedule(n integer) returns void language sql as $$
 update public.service_requests set status='scheduled' where id=pg_temp.req(n) $$;
create function pg_temp.mail_id(n integer) returns uuid language sql as $$
 select id from private.homeowner_email_notices where request_id=pg_temp.req(n) and kind='provider_confirmed' $$;
create function pg_temp.claim(n integer) returns jsonb language sql as $$ select public.homeowner_email_claim(pg_temp.mail_id(n)) $$;
create function pg_temp.row_state(n integer) returns text language sql as $$
 select state||coalesce(': '||last_error,'') from private.homeowner_email_notices where id=pg_temp.mail_id(n) $$;
create function pg_temp.admin_read() returns jsonb language plpgsql as $$
begin
 perform set_config('request.jwt.claims', json_build_object('sub','a1600000-0000-4000-8000-000000000003','role','authenticated')::text, true);
 return public.admin_homeowner_emails();
end $$;

-- 0. As shipped.
select is((select test_recipients from private.homeowner_email_settings),'{}'::text[],'The test list ships empty');
select is(has_table_privilege('authenticated','private.homeowner_email_settings','select'),false,'A signed-in user cannot read the settings');
select is(has_table_privilege('service_role','private.homeowner_email_settings','update'),false,'The service role cannot change the settings');

update private.homeowner_email_settings set enabled=true;

-- 1. Empty list: normal sending, as before.
select pg_temp.schedule(1); select pg_temp.schedule(2);
select is(pg_temp.claim(1)->>'recipient','owner-test@example.invalid','Empty list: the test account is emailed');
select is(pg_temp.claim(2)->>'recipient','real-homeowner@example.invalid','Empty list: every other homeowner is emailed too');
select is((pg_temp.admin_read()->>'test_recipients')::int,0,'Empty list: the operator page read reports no test addresses');

-- 2. Test mode: only a listed address is sent to. Matching ignores case and surrounding spaces.
update private.homeowner_email_settings set test_recipients=array['  Owner-Test@Example.INVALID ','second-tester@example.invalid'];
select pg_temp.schedule(3); select pg_temp.schedule(4);
select is(pg_temp.claim(3)->>'claimed','true','Test mode: an email for a listed address is claimed');
select is((select attempts from private.homeowner_email_notices where id=pg_temp.mail_id(3)),1,'Test mode: and counted as one attempt');
select is(pg_temp.claim(4)->>'state','skipped','Test mode: an email for any other homeowner is not claimed');
select is(pg_temp.claim(4)->>'recipient',null,'Test mode: and their address is not returned');
select is(pg_temp.row_state(4),'skipped: Not sent: test mode is on and this address is not on the test list','Test mode: it is closed with the reason');
select is((select attempts from private.homeowner_email_notices where id=pg_temp.mail_id(4)),0,'Test mode: with no attempt counted');
select is((pg_temp.admin_read()->>'test_recipients')::int,2,'Test mode: the operator page read reports how many addresses are listed');
select is(pg_temp.admin_read()::text like '%example.invalid%',false,'Test mode: and never the addresses themselves');
select is((pg_temp.admin_read()->>'waiting')::int,0,'Test mode: a closed email is not counted as waiting');

-- 3. The email is still queued for everyone, so the operator can see what would have gone out.
select pg_temp.schedule(6);
select is((select state from private.homeowner_email_notices where id=pg_temp.mail_id(6)),'pending','Test mode: an event for another homeowner is still queued');

-- 4. A stale email is refused for its own reason first, listed or not.
select pg_temp.schedule(5);
-- The cancellation guard needs the cancellation command's evidence, which this fixture does not build.
alter table public.service_requests disable trigger guard_cancellation_evidence;
update public.service_requests set status='cancelled' where id=pg_temp.req(5);
alter table public.service_requests enable trigger guard_cancellation_evidence;
select is(pg_temp.claim(5)->>'state','skipped','Test mode: an email that is no longer true is not sent even to a listed address');
select is(pg_temp.row_state(5),'skipped: Not sent: the service is no longer newly confirmed','Test mode: and says the real reason');

-- 5. Ending test mode starts normal sending from that moment; nothing closed earlier is released.
update private.homeowner_email_settings set test_recipients='{}';
select is(pg_temp.claim(4)->>'claimed','false','After test mode: the email closed during it is not sent');
select is(pg_temp.row_state(4),'skipped: Not sent: test mode is on and this address is not on the test list','After test mode: and keeps its reason');
select is(pg_temp.claim(6)->>'recipient','real-homeowner@example.invalid','After test mode: an email that was still waiting is sent normally');
select pg_temp.schedule(8);
select is(pg_temp.claim(8)->>'claimed','true','After test mode: a new event for any homeowner is emailed');

-- 6. The switch still wins.
update private.homeowner_email_settings set enabled=false, test_recipients=array['owner-test@example.invalid'];
select is(public.homeowner_email_claim(pg_temp.mail_id(1))->>'state','disabled','Switched off: nothing is claimed, test list or not');

select * from finish();
rollback;
