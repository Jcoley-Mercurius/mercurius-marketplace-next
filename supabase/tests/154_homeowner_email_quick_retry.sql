begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- TRACE-184 / DEC-2026-095: when an email may be tried again (20261227001000).
-- Synthetic fixture only.
insert into auth.users(id,raw_user_meta_data) values ('a1540000-0000-4000-8000-000000000001','{}');
update private.homeowner_email_settings set enabled=true;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('a1541000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.offered() returns integer[] language sql as
 $$ select coalesce(array_agg(n order by n),'{}') from generate_series(1,12) n where pg_temp.id(n) in (select public.homeowner_email_pending(50)) $$;
-- 1 pending; 2 failed just now; 3 unknown 10 s ago; 4 unknown 31 s ago; 5 unknown 16 min ago;
-- 6 sending 31 s ago; 7 sending 14 min ago; 8 sending 16 min ago; 9 unknown 31 s ago, three attempts;
-- 10 unknown 31 s ago, first tried 24 hours ago; 11 sent; 12 skipped.
insert into private.homeowner_email_notices(id,kind,event_key,user_id,state,attempts,claimed_at,first_claimed_at,claim_id)
 select pg_temp.id(n),'plan_ready','synthetic-154:'||n,'a1540000-0000-4000-8000-000000000001',st,att,now()-ago,now()-coalesce(first,ago),
  case when st='sending' then gen_random_uuid() end
 from (values
  (1,'pending',0,null::interval,null::interval),
  (2,'failed',1,interval '1 second',null),
  (3,'unknown',1,interval '10 seconds',null),
  (4,'unknown',1,interval '31 seconds',null),
  (5,'unknown',1,interval '16 minutes',null),
  (6,'sending',1,interval '31 seconds',null),
  (7,'sending',1,interval '14 minutes',null),
  (8,'sending',1,interval '16 minutes',null),
  (9,'unknown',3,interval '31 seconds',null),
  (10,'unknown',2,interval '31 seconds',interval '24 hours'),
  (11,'sent',1,interval '31 seconds',null),
  (12,'skipped',0,null,null)
 ) v(n,st,att,ago,first);

select is(pg_temp.offered(),array[1,2,4,5,8],'Offered: pending, refused, unknown after 30 seconds, and a claim left open for 15 minutes');
select ok(not (3 = any(pg_temp.offered())),'An unknown result is not retried within 30 seconds');
select ok(not (6 = any(pg_temp.offered())) and not (7 = any(pg_temp.offered())),'A claim still open is not taken over before 15 minutes');
select ok(not (9 = any(pg_temp.offered())),'There is no fourth attempt');
select ok(not (10 = any(pg_temp.offered())),'Nothing is tried later than 23 hours after the first attempt');

-- The rule holds up to the third attempt and not after it.
-- These rows have no plan behind them, so the claim rule is read directly.
select is(private.homeowner_email_claimable(n),true,'The 31-second unknown email is claimable') from private.homeowner_email_notices n where id=pg_temp.id(4);
update private.homeowner_email_notices set attempts=2 where id=pg_temp.id(4);
select is(private.homeowner_email_claimable(n),true,'and still is before its third attempt') from private.homeowner_email_notices n where id=pg_temp.id(4);
update private.homeowner_email_notices set attempts=3 where id=pg_temp.id(4);
select is(private.homeowner_email_claimable(n),false,'and is not after it') from private.homeowner_email_notices n where id=pg_temp.id(4);

-- Privileges are as before.
select ok(not has_function_privilege('service_role','private.homeowner_email_claimable(private.homeowner_email_notices)','EXECUTE')
 and not has_function_privilege('authenticated','private.homeowner_email_claimable(private.homeowner_email_notices)','EXECUTE')
 and not has_function_privilege('anon','private.homeowner_email_claimable(private.homeowner_email_notices)','EXECUTE'),'No role calls the rule directly');

select * from finish();
rollback;
