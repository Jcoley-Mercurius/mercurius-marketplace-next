-- Phase 7 C2a (TRACE-162): support acknowledgement and reply notice. Migration 20261208001000.
-- Plan: governance/PHASE-7-SUPPORT-NOTICES-C2A-PLAN.md (Part A, A-1..A-7, owner-approved 2026-11-30 ET).
-- Record: governance/PHASE-7-SUPPORT-NOTICES-C2A.md (scenario map).
--
-- private.support_notice_recipient(t) returns the ticket's user only when that user can open the ticket
-- (support_is_requester evaluated for the recipient) and holds the homeowner or vendor role.
-- open_support_ticket writes one acknowledgement to that recipient on the non-replay path;
-- post_support_message notifies only that recipient for an operator reply, and reports
-- participant_notification_created for this call's insertion only.
--
-- Real commands and readers throughout: open_support_ticket, post_support_message, add_support_note,
-- my_support_tickets, support_ticket_detail, admin_support_queue, admin_sla_new_run_key and
-- admin_detect_sla_breaches. Tickets that only another workflow produces (§3.1 rows 4–10) are inserted
-- as the owner with that producer's columns and the producer's caller as auth.uid(), so the real insert
-- triggers stamp and route them (the 7.5C/7.5D precondition method); section G first checks that each
-- live producer still inserts those columns with that user_id. "The clock passes" = recorded times
-- moved back as the owner with triggers off. Nothing is committed: the file ends in rollback.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ------------------------------------------------------------------------------------------------
-- Users: 1 admin X (admin only), 2 admin Y (admin only), 3 homeowner H, 4 vendor V (the provider on
-- H's job), 5 homeowner H2, 6 legacy homeowner L, 7 admin + homeowner, 8 admin + vendor,
-- 9 homeowner + vendor, 10 an account with no role. New accounts get the homeowner role by default,
-- so every role row is replaced explicitly.
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
  select ('c2a00000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid, 'c2a-'||n||'@example.invalid', now(), jsonb_build_object('full_name', 'C2A account '||n)
  from generate_series(1, 10) n;
delete from public.user_roles where user_id::text like 'c2a00000-%';
insert into public.user_roles(user_id,role) values
 ('c2a00000-0000-4000-8000-000000000001','admin'),('c2a00000-0000-4000-8000-000000000002','admin'),
 ('c2a00000-0000-4000-8000-000000000003','homeowner'),('c2a00000-0000-4000-8000-000000000004','vendor'),
 ('c2a00000-0000-4000-8000-000000000005','homeowner'),('c2a00000-0000-4000-8000-000000000006','homeowner'),
 ('c2a00000-0000-4000-8000-000000000007','admin'),('c2a00000-0000-4000-8000-000000000007','homeowner'),
 ('c2a00000-0000-4000-8000-000000000008','admin'),('c2a00000-0000-4000-8000-000000000008','vendor'),
 ('c2a00000-0000-4000-8000-000000000009','homeowner'),('c2a00000-0000-4000-8000-000000000009','vendor');
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('c2a01000-0000-4000-8000-000000000001','c2a00000-0000-4000-8000-000000000004','C2A provider',true,true);
-- A job far from today, so no ticket here is routed same_day by the clock.
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,city,state,zip_code,description,status,matching_status,pricing_mode,scheduled_start_at)
 values ('c2a02000-0000-4000-8000-000000000001','c2a00000-0000-4000-8000-000000000003','c2a01000-0000-4000-8000-000000000001',
   'C2A work','1 Probe St','Fort Myers','FL','00138','C2A job','scheduled','matched','fixed', now() + interval '20 days');

create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('c2a00000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$ select ('c2a09000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.job() returns uuid language sql immutable as $$ select 'c2a02000-0000-4000-8000-000000000001'::uuid $$;
create function pg_temp.contractor() returns uuid language sql immutable as $$ select 'c2a01000-0000-4000-8000-000000000001'::uuid $$;
-- The account number of a test user, or null.
create function pg_temp.n_of(id uuid) returns int language sql immutable as $$ select n from generate_series(1, 10) n where pg_temp.u(n) = id $$;
-- Run p_sql as user n (authenticated), or as anon when n = 0, and return its jsonb.
create function pg_temp.call(n int, p_sql text) returns jsonb language plpgsql as $$
declare result jsonb;
begin
  if n = 0 then
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    set local role anon;
  else
    perform set_config('request.jwt.claims', jsonb_build_object('role','authenticated','sub',pg_temp.u(n))::text, true);
    set local role authenticated;
  end if;
  execute p_sql into result;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  return result;
end $$;
-- The SQLSTATE a call fails with, or 'allowed'. The failed call's writes, role and claims roll back with it.
create function pg_temp.refused(n int, p_sql text) returns text language plpgsql as $$
begin
  perform pg_temp.call(n, p_sql);
  return 'allowed';
exception when others then
  return sqlstate;
end $$;
create function pg_temp.backdate(p_sql text) returns void language plpgsql as $$
begin
  set local session_replication_role = replica;
  execute p_sql;
  set local session_replication_role = origin;
end $$;

-- What a command wrote: every notification row that was not there at the last mark() (as SQL 135).
create temp table seen(id uuid primary key);
create function pg_temp.mark() returns void language sql as $$
  delete from seen; insert into seen select id from public.notifications $$;
create function pg_temp.fresh() returns setof public.notifications language sql stable as $$
  select n.* from public.notifications n where not exists (select 1 from seen s where s.id = n.id) $$;
create function pg_temp.recipients() returns uuid[] language sql stable as $$
  select coalesce(array_agg(user_id order by user_id), '{}') from pg_temp.fresh() $$;
create function pg_temp.sorted(ids uuid[]) returns uuid[] language sql immutable as $$
  select coalesce(array_agg(x order by x), '{}') from unnest(ids) x $$;
create function pg_temp.admins() returns uuid[] language sql stable as $$
  select array_agg(user_id order by user_id) from public.user_roles where role = 'admin' $$;
-- The new rows one account received, one line per row: type | severity | title | body | link | request | provider | read.
create function pg_temp.shape(who uuid) returns text language sql stable as $$
  select coalesce(string_agg(concat_ws(' | ', type, severity, title, coalesce(body, '-'), coalesce(link, '-'),
    coalesce(related_request_id::text, '-'), coalesce(related_contractor_id::text, '-'), coalesce(read_at::text, 'unread')), E'\n' order by title, id), '')
  from pg_temp.fresh() where user_id = who $$;
create function pg_temp.ack_line() returns text language sql immutable as $$
  select 'support | info | Support request received | Your support request has been saved. You can view its status and any replies in Support. | /support | - | - | unread' $$;
create function pg_temp.reply_line(name text) returns text language sql stable as $$
  select concat_ws(' | ', 'support', 'info', 'Mercurius replied on ' || t.ticket_number, t.subject, '/support', '-', '-', 'unread')
  from public.support_tickets t where t.id = current_setting('t.'||name)::uuid $$;

-- Tickets are named; their ids live in transaction settings, and each open's result in `opened`.
create function pg_temp.t(name text) returns uuid language sql as $$ select current_setting('t.'||name)::uuid $$;
create function pg_temp.ticket(name text) returns public.support_tickets language sql as $$ select * from public.support_tickets where id = pg_temp.t(name) $$;
create temp table opened(name text primary key, opener int, result jsonb, ack_to uuid[]);
create temp table pre_open(id uuid primary key);
create function pg_temp.open(name text, n int, key int, about uuid default null) returns jsonb language plpgsql as $$
declare result jsonb;
begin
  delete from pre_open; insert into pre_open select id from public.notifications;
  result := pg_temp.call(n, format('select public.open_support_ticket(%L, %L, %L, %L)', pg_temp.k(key), 'C2A '||name, 'Synthetic question '||name, about));
  perform set_config('t.'||name, result->>'ticket_id', true);
  insert into opened values (name, n, result, (select coalesce(array_agg(user_id order by user_id), '{}') from public.notifications x
    where x.title = 'Support request received' and not exists (select 1 from pre_open p where p.id = x.id)));
  return result;
end $$;
-- A ticket another workflow produces: the producer's columns, auth.uid() = the producer's caller
-- (0 = no caller, as before 6.10). The real stamp trigger sets opened_by = coalesce(opened_by, auth.uid()).
create function pg_temp.produced(name text, caller int, owner int, kind text, next_action text) returns uuid language plpgsql as $$
declare id uuid;
begin
  perform set_config('request.jwt.claims', case when caller = 0 then '' else jsonb_build_object('role','authenticated','sub',pg_temp.u(caller))::text end, true);
  insert into public.support_tickets(user_id, subject, description, issue_type, job_id, next_action)
    values (pg_temp.u(owner), 'C2A '||name, 'Synthetic '||kind, kind, case when kind = 'general' then null else pg_temp.job()::text end, next_action)
    returning support_tickets.id into id;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('t.'||name, id::text, true);
  return id;
end $$;
create function pg_temp.reply(name text, n int, key int) returns jsonb language sql as $$
  select pg_temp.call(n, format('select public.post_support_message(%L, %L, %L)', pg_temp.t(name), pg_temp.k(key), 'Synthetic reply '||key)) $$;
create function pg_temp.recipient(name text) returns uuid language sql as $$ select private.support_notice_recipient(pg_temp.ticket(name)) $$;
-- Real access, as account n: listed by my_support_tickets, opened by support_ticket_detail, and a role
-- that renders Support (homeowner or vendor).
create function pg_temp.lists(name text, n int) returns boolean language sql as $$
  select exists(select 1 from jsonb_array_elements(pg_temp.call(n, 'select public.my_support_tickets()')->'items') i where (i->>'ticket_id')::uuid = pg_temp.t(name)) $$;
create function pg_temp.opens(name text, n int) returns boolean language sql as $$
  select pg_temp.refused(n, format('select public.support_ticket_detail(%L)', pg_temp.t(name))) = 'allowed' $$;
create function pg_temp.role(n int) returns boolean language sql as $$
  select coalesce(public.has_role(pg_temp.u(n), 'homeowner'), false) or coalesce(public.has_role(pg_temp.u(n), 'vendor'), false) $$;
create function pg_temp.label(id uuid) returns text language sql immutable as $$ select coalesce(pg_temp.n_of(id)::text, 'none') $$;

-- ================================================================================================
-- A  Shape. The helper is read-only and not callable by clients; the replaced commands keep their
-- signatures, results and grants.
select is(to_regprocedure('private.support_notice_recipient(public.support_tickets)') is not null, true, 'A: private.support_notice_recipient(support_tickets) exists');
select is((select concat_ws('/', prosecdef, provolatile, prorettype::regtype, array_to_string(proconfig, ',')) from pg_proc where oid = 'private.support_notice_recipient(public.support_tickets)'::regprocedure),
  'f/s/uuid/search_path=""', 'A: the helper is stable, not security definer, returns uuid, with an empty search_path');
select is((select array_agg(r order by r) from unnest(array['anon','authenticated','service_role']) r
    where has_function_privilege(r, 'private.support_notice_recipient(public.support_tickets)', 'execute')), null, 'A: no client role can execute the helper');
select is((select array_agg(p.oid::regprocedure::text || ' -> ' || pg_get_function_result(p.oid) || ' ' || coalesce(p.proacl::text, '<default>') order by 1)
    from pg_proc p where p.oid in ('public.open_support_ticket(uuid,text,text,uuid)'::regprocedure, 'public.post_support_message(uuid,uuid,text)'::regprocedure)),
  array['open_support_ticket(uuid,text,text,uuid) -> jsonb {postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}',
        'post_support_message(uuid,uuid,text) -> jsonb {postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'],
  'A: the two commands keep their signatures, jsonb results and grants (authenticated, service_role; no anon)');
select is((select prosecdef from pg_proc where oid = 'public.open_support_ticket(uuid,text,text,uuid)'::regprocedure)
  and (select prosecdef from pg_proc where oid = 'public.post_support_message(uuid,uuid,text)'::regprocedure), true, 'A: both are still security definer');

-- ================================================================================================
-- B  Acknowledgement rows and recipients (A-1..A-4). One row to a requester who can open Support,
-- exact text and /support, no related ids; N-SUP-01 still one row per admin; nobody else.
select pg_temp.mark();
select is(pg_temp.open('h1', 3, 1)->>'replayed', 'false', 'B: the homeowner opens a request');
select is(pg_temp.recipients(), pg_temp.sorted(pg_temp.admins() || pg_temp.u(3)), 'B: one row per admin and one to the homeowner, nobody else');
select is(pg_temp.shape(pg_temp.u(3)), pg_temp.ack_line(), 'B: the acknowledgement: type, severity, title, body, /support, no related ids, unread');
select is((select count(*)::int from pg_temp.fresh() f where f.user_id = any(pg_temp.admins()) and f.title = 'Support request ' || (pg_temp.ticket('h1')).ticket_number
    and f.body = 'C2A h1' and f.link = '/admin/tickets' and f.related_request_id is null and f.related_contractor_id is null),
  cardinality(pg_temp.admins()), 'B: N-SUP-01 is unchanged: one "Support request <number>" row per admin, linking to Support Tickets');
select set_config('t.ack_h1', (select id::text from pg_temp.fresh() where user_id = pg_temp.u(3)), true);

select pg_temp.mark();
select is(pg_temp.open('v1', 4, 2, pg_temp.job())->>'replayed', 'false', 'B: the vendor opens a request about H''s job');
select is(pg_temp.recipients(), pg_temp.sorted(pg_temp.admins() || pg_temp.u(4)), 'B: the vendor is acknowledged; the job''s homeowner is not told');
select is(pg_temp.shape(pg_temp.u(4)), pg_temp.ack_line(), 'B: the vendor''s acknowledgement has no related request or provider, though the request names a job');
select is((select count(*)::int from pg_temp.fresh() f where f.user_id = any(pg_temp.admins()) and f.related_request_id = pg_temp.job() and f.related_contractor_id = pg_temp.contractor()),
  cardinality(pg_temp.admins()), 'B: the admin rows still carry the job and provider (N-SUP-01 unchanged)');

select pg_temp.mark();
select pg_temp.open('h_job', 3, 3, pg_temp.job());
select is(pg_temp.recipients(), pg_temp.sorted(pg_temp.admins() || pg_temp.u(3)), 'B: a homeowner''s request about a job: the job''s provider is not told');
select is(pg_temp.shape(pg_temp.u(3)), pg_temp.ack_line(), 'B: and the acknowledgement still has no related ids');

select pg_temp.mark();
select pg_temp.open('x1', 1, 4);
select is(pg_temp.recipients(), pg_temp.admins(), 'B (A-4): an admin-only opener gets no acknowledgement; the admins (it among them) get N-SUP-01');
select is((select count(*)::int from pg_temp.fresh() where title = 'Support request received'), 0, 'B (A-4): no acknowledgement row at all');

select pg_temp.mark();
select pg_temp.open('ah1', 7, 5);
select is(pg_temp.shape(pg_temp.u(7)), concat_ws(E'\n', pg_temp.ack_line(),
    concat_ws(' | ', 'support', 'info', 'Support request ' || (pg_temp.ticket('ah1')).ticket_number, 'C2A ah1', '/admin/tickets', '-', '-', 'unread')),
  'B: admin + homeowner: its acknowledgement and its own admin copy of N-SUP-01');
select pg_temp.mark();
select pg_temp.open('av1', 8, 6);
select is((select count(*)::int from pg_temp.fresh() where user_id = pg_temp.u(8) and title = 'Support request received'), 1, 'B: admin + vendor is acknowledged once');
select pg_temp.mark();
select pg_temp.open('hv1', 9, 7);
select is(pg_temp.shape(pg_temp.u(9)), pg_temp.ack_line(), 'B: homeowner + vendor gets exactly one acknowledgement, not one per role');
select pg_temp.mark();
select pg_temp.open('r1', 10, 8);
select is(pg_temp.recipients(), pg_temp.admins(), 'B: an account with neither role gets no acknowledgement');

-- ================================================================================================
-- C  Replay (only what the commands support). Same key and content: replayed, nothing written.
-- Same key, different content: 22023, nothing written. A different key is a second request with a
-- second acknowledgement (characterized; this is not deduplication).
select pg_temp.mark();
select is(pg_temp.call(3, format('select public.open_support_ticket(%L, %L, %L, null)', pg_temp.k(1), 'C2A h1', 'Synthetic question h1')),
  jsonb_build_object('ticket_id', pg_temp.t('h1'), 'ticket_number', (pg_temp.ticket('h1')).ticket_number, 'replayed', true), 'C: the same key and content replays the stored ticket');
select is(pg_temp.recipients(), '{}'::uuid[], 'C: the replay writes no acknowledgement and no admin row');
select is(pg_temp.refused(3, format('select public.open_support_ticket(%L, %L, %L, null)', pg_temp.k(1), 'C2A different', 'Different')), '22023',
  'C: the same key with different content is refused');
select is(pg_temp.recipients(), '{}'::uuid[], 'C: and writes no row');
select is((select count(*)::int from public.support_tickets where opened_by = pg_temp.u(3) and request_key = pg_temp.k(1)), 1, 'C: still one ticket for that key');
select pg_temp.mark();
select isnt(pg_temp.call(3, format('select public.open_support_ticket(%L, %L, %L, null)', pg_temp.k(9), 'C2A h1', 'Synthetic question h1'))->>'ticket_id',
  pg_temp.t('h1')::text, 'C: the same content under a new key is a second ticket');
select is(pg_temp.shape(pg_temp.u(3)), pg_temp.ack_line(), 'C: with a second acknowledgement (characterized, not deduplicated)');

-- Replies: the result gains participant_notification_created; message_id and replayed are unchanged.
select pg_temp.mark();
select set_config('t.r50', pg_temp.reply('h1', 1, 50)::text, true);
select is((select array_agg(k order by k) from jsonb_object_keys(current_setting('t.r50')::jsonb) k), array['message_id','participant_notification_created','replayed'],
  'C: a reply result has exactly message_id, replayed and participant_notification_created');
select is(current_setting('t.r50')::jsonb - 'message_id', '{"replayed": false, "participant_notification_created": true}'::jsonb, 'C: an operator reply that notified: true');
select is(pg_temp.recipients(), array[pg_temp.u(3)], 'C: one row, to the requester');
select is(pg_temp.shape(pg_temp.u(3)), pg_temp.reply_line('h1'), 'C: N-SUP-03''s stored row is unchanged');
select pg_temp.mark();
select is(pg_temp.reply('h1', 1, 50), jsonb_build_object('message_id', current_setting('t.r50')::jsonb->'message_id', 'replayed', true, 'participant_notification_created', false),
  'C: replaying the operator reply returns the same message, replayed, and false');
select is(pg_temp.recipients(), '{}'::uuid[], 'C: the replayed reply writes no second notice');
select is((select count(*)::int from public.support_ticket_messages where request_key = pg_temp.k(50)), 1, 'C: and no second message');
select pg_temp.mark();
select is(pg_temp.reply('h1', 3, 51) - 'message_id', '{"replayed": false, "participant_notification_created": false}'::jsonb,
  'C: a requester message: false (it notifies admins, not a participant)');
select is(pg_temp.recipients(), pg_temp.admins(), 'C: the requester message still notifies every admin ("Reply on")');
select is(pg_temp.reply('h1', 3, 51) - 'message_id', '{"replayed": true, "participant_notification_created": false}'::jsonb, 'C: its replay: replayed, false');
select is((select array_agg(k order by k) from jsonb_object_keys(pg_temp.call(1, format('select public.add_support_note(%L, %L, %L)', pg_temp.t('h1'), pg_temp.k(52), 'Synthetic note'))) k),
  array['message_id','replayed'], 'C: an internal note''s result is unchanged (no new key)');

-- ================================================================================================
-- D  Atomicity. A test-local trigger refuses one notice; the whole command rolls back with it.
create function public.c2a_test_refuse_notice() returns trigger language plpgsql as $$
begin
  if new.title like current_setting('t.refuse_title') then raise exception 'C2A test: notice refused'; end if;
  return new;
end $$;
create trigger c2a_test_refuse_notice before insert on public.notifications for each row execute function public.c2a_test_refuse_notice();
create function pg_temp.totals() returns text language sql as $$
  select concat_ws('/', (select count(*) from public.support_tickets), (select count(*) from public.support_ticket_events),
    (select count(*) from public.support_ticket_messages), (select count(*) from public.notifications)) $$;
select set_config('t.refuse_title', 'Support request received', true);
select set_config('t.totals', pg_temp.totals(), true);
select is(pg_temp.refused(3, format('select public.open_support_ticket(%L, %L, %L, null)', pg_temp.k(60), 'C2A atomic', 'Synthetic atomic')), 'P0001',
  'D: when the acknowledgement fails, open_support_ticket fails');
select is(pg_temp.totals(), current_setting('t.totals'), 'D: no ticket, event, message or admin row remains');
select is((select count(*)::int from public.support_tickets where request_key = pg_temp.k(60)), 0, 'D: the request key is unused');
select is(pg_temp.call(1, format('select public.open_support_ticket(%L, %L, %L, null)', pg_temp.k(61), 'C2A atomic admin', 'Synthetic'))->>'replayed', 'false',
  'D: control: an admin-only open (no acknowledgement) is not affected by the refusal');
select set_config('t.refuse_title', 'Mercurius replied on %', true);
select set_config('t.totals', pg_temp.totals(), true);
select set_config('t.h1_updated', (pg_temp.ticket('h1')).updated_at::text, true);
select is(pg_temp.refused(1, format('select public.post_support_message(%L, %L, %L)', pg_temp.t('h1'), pg_temp.k(62), 'Synthetic atomic reply')), 'P0001',
  'D: when the reply notice fails, post_support_message fails');
select is(pg_temp.totals(), current_setting('t.totals'), 'D: no message and no notice remain');
select is((pg_temp.ticket('h1')).updated_at::text, current_setting('t.h1_updated'), 'D: the ticket''s updated_at is unchanged');
select is((select count(*)::int from public.support_ticket_messages where request_key = pg_temp.k(62)), 0, 'D: the message key is unused');
drop trigger c2a_test_refuse_notice on public.notifications;
drop function public.c2a_test_refuse_notice();

-- ================================================================================================
-- E  Isolation. The recipient reads its acknowledgement under RLS; other non-admin accounts read 0;
-- anon has no access. (Admins' "view all notifications" policy is unchanged and pinned by SQL 130.)
select is(pg_temp.call(3, format('select to_jsonb(count(*)) from public.notifications where id = %L', current_setting('t.ack_h1')))::text, '1',
  'E: the homeowner reads its acknowledgement');
select is((select array_agg(pg_temp.call(n, format('select to_jsonb(count(*)) from public.notifications where id = %L', current_setting('t.ack_h1')))::text order by n)
    from unnest(array[4, 5, 6, 9, 10]) n), array['0','0','0','0','0'], 'E: the vendor, another homeowner, the legacy homeowner, homeowner + vendor and a roleless account read 0');
select is(pg_temp.refused(0, 'select to_jsonb(count(*)) from public.notifications'), '42501', 'E: anon has no access to notifications');
select is(pg_temp.call(4, format('select to_jsonb(count(*)) from public.notifications where user_id = %L', pg_temp.u(3)))::text, '0',
  'E: the vendor cannot read any of the homeowner''s rows');

-- ================================================================================================
-- F  T-8 unchanged. An acknowledgement is a notification, not a support message: no message row, no
-- first reply, and the queue and the detector treat an acknowledged ticket exactly like a control
-- ticket that got none.
select pg_temp.open('t8_ack', 3, 70);
select pg_temp.open('t8_ctrl', 10, 71);
select is((select array_agg(name || '=' || cardinality(ack_to) order by name) from opened where name in ('t8_ack','t8_ctrl')), array['t8_ack=1','t8_ctrl=0'],
  'F: one ticket acknowledged, the control not');
select is((select count(*)::int from public.support_ticket_messages where ticket_id in (pg_temp.t('t8_ack'), pg_temp.t('t8_ctrl'))), 0, 'F: no support message on either');
select is(private.support_first_response_at(pg_temp.t('t8_ack')), null, 'F: the acknowledged ticket has no first response');
select pg_temp.backdate(format($b$update public.support_tickets set created_at = now() - interval '3 hours', response_due_at = now() - interval '1 microsecond' where id in (%L, %L)$b$,
  pg_temp.t('t8_ack'), pg_temp.t('t8_ctrl')));
create function pg_temp.queue_view(name text) returns jsonb language sql as $$
  select jsonb_build_object('overdue', i->'overdue', 'first_response_at', i->'first_response_at', 'response_due_at', i->'response_due_at', 'messages', i->'messages', 'status', i->'status')
  from jsonb_array_elements(pg_temp.call(1, 'select public.admin_support_queue(false)')->'items') i where (i->>'ticket_id')::uuid = pg_temp.t(name) $$;
select is(pg_temp.queue_view('t8_ack'), pg_temp.queue_view('t8_ctrl'), 'F: the queue''s overdue, first reply, due time, messages and status match the control');
select is(pg_temp.queue_view('t8_ack')->>'overdue', 'true', 'F: both are awaiting a first reply past target');
select is(pg_temp.queue_view('t8_ack')->'first_response_at', 'null'::jsonb, 'F: with no first reply');
select is((pg_temp.call(1, format('select public.support_ticket_detail(%L)', pg_temp.t('t8_ack'))) - 'ticket_id' - 'ticket_number' - 'subject' - 'description' - 'requester' - 'opened_by' - 'history' - 'created_at' - 'updated_at')
    ->> 'first_response_at', null, 'F: the operator detail reports no first reply either');
select set_config('t.run', pg_temp.call(1, 'select to_jsonb(public.admin_sla_new_run_key())')#>>'{}', true);
select pg_temp.call(1, format('select public.admin_detect_sla_breaches(%L, 200)', current_setting('t.run')));
select is((select array_agg(pg_temp.label(t.user_id) || ':' || count_t8 order by t.user_id) from (
    select s.subject_id, count(*) as count_t8 from private.operations_sla_observations s where s.rule_id = 'T-8' and s.run_id = current_setting('t.run')::uuid
      and s.subject_id in (pg_temp.t('t8_ack'), pg_temp.t('t8_ctrl')) group by s.subject_id) o join public.support_tickets t on t.id = o.subject_id),
  array['3:1','10:1'], 'F: the detector records T-8 once for the acknowledged ticket, as for the control');

-- ================================================================================================
-- G  Ticket sources (plan §3.1) and the reply notice (A-5, 7.5D F-1). First, each live producer still
-- inserts the columns used below, with that user_id; then one operator reply per source.
create function pg_temp.insert_shape(fn regprocedure) returns text language sql as $$
  select regexp_replace(m[1] || ' <- ' || m[2], '\s+', '', 'g')
  from regexp_matches(pg_get_functiondef(fn), 'insert into public\.support_tickets\s*\(([^)]*)\)\s*values\s*\(\s*([^,]+),', 'i') m $$;
select is((select array_agg(p || ' ' || pg_temp.insert_shape(p::regprocedure) order by p) from unnest(array[
    'public.appeal_dispute_resolution(uuid,text)', 'public.appeal_job_review(uuid,text)', 'public.homeowner_raise_dispute(uuid,text)',
    'public.homeowner_request_plan_stop(uuid,uuid,text)', 'public.open_support_ticket(uuid,text,text,uuid)',
    'public.record_job_operation(uuid,uuid,text,text,timestamp with time zone,boolean,jsonb,text)',
    'public.respond_to_reschedule_request(uuid,uuid,uuid,boolean,jsonb,text)']) p),
  array['public.appeal_dispute_resolution(uuid,text) user_id,subject,description,issue_type,job_id,next_action<-auth.uid()',
        'public.appeal_job_review(uuid,text) user_id,subject,description,issue_type,job_id,next_action<-auth.uid()',
        'public.homeowner_raise_dispute(uuid,text) user_id,subject,description,issue_type,job_id,next_action<-auth.uid()',
        'public.homeowner_request_plan_stop(uuid,uuid,text) user_id,subject,description,issue_type,job_id,next_action<-r.customer_id',
        'public.open_support_ticket(uuid,text,text,uuid) user_id,subject,description,issue_type,job_id,opened_by,request_key<-auth.uid()',
        'public.record_job_operation(uuid,uuid,text,text,timestamp with time zone,boolean,jsonb,text) user_id,subject,description,issue_type,job_id,next_action<-r.customer_id',
        'public.respond_to_reschedule_request(uuid,uuid,uuid,boolean,jsonb,text) user_id,subject,description,issue_type,job_id,next_action<-r.customer_id'],
  'G: the seven live ticket producers insert these columns with this user_id (no producer sets opened_by but open_support_ticket)');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public','private') and p.prokind in ('f','p') and pg_get_functiondef(p.oid) ~* 'insert into public\.support_tickets'), 7, 'G: and there is no other producer');
select is((select array_agg(p order by p) from unnest(array['public.homeowner_raise_dispute(uuid,text)', 'public.appeal_job_review(uuid,text)',
    'public.homeowner_request_plan_stop(uuid,uuid,text)', 'public.respond_to_reschedule_request(uuid,uuid,uuid,boolean,jsonb,text)']) p
    where pg_get_functiondef(p::regprocedure) ~* 'customer_id is distinct from auth\.uid\(\)'), array['public.appeal_job_review(uuid,text)',
    'public.homeowner_raise_dispute(uuid,text)', 'public.homeowner_request_plan_stop(uuid,uuid,text)', 'public.respond_to_reschedule_request(uuid,uuid,uuid,boolean,jsonb,text)'],
  'G: the homeowner-only producers refuse any caller but the homeowner (so user_id = their caller)');
select is((select relacl::text from pg_class where oid = 'public.support_tickets'::regclass) || ' ' ||
    (select string_agg(polname || ':' || polcmd::text, ',') from pg_policy where polrelid = 'public.support_tickets'::regclass),
  '{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres,authenticated=r/postgres} Admins can view all tickets:r', 'G: no client can insert a ticket directly');

-- Rows 1–3 through open_support_ticket; rows 4–10 as their producers write them.
select pg_temp.open('row1', 3, 101);
select pg_temp.open('row2', 4, 102);
select pg_temp.open('row3', 1, 103);
select pg_temp.produced('row4', 0, 6, 'general', 'Review and respond to the customer');
select pg_temp.produced('row5', 3, 3, 'schedule_exception', 'Review service exception, replacement options and policy consequences');
select pg_temp.produced('row6', 4, 3, 'schedule_exception', 'Review service exception, replacement options and policy consequences');
select pg_temp.produced('row7', 1, 3, 'schedule_exception', 'Review service exception, replacement options and policy consequences');
select pg_temp.produced('row8', 3, 3, 'dispute', 'Review completion evidence and contact both parties');
select pg_temp.produced('row8b', 3, 3, 'dispute_appeal', 'Review the prior resolution and homeowner appeal');
select pg_temp.produced('row9', 3, 3, 'review_appeal', 'Review original content and moderation reason');
select pg_temp.produced('row10', 3, 3, 'plan_stop_request', 'Review each visit in place (preview), use Stop future visits, then handle each visit');
select is((select array_agg(r || ' ' || pg_temp.label(t.user_id) || '/' || pg_temp.label(t.opened_by) order by r) from unnest(array['row1','row2','row3','row4','row5','row6','row7','row8','row8b','row9','row10']) r
    join public.support_tickets t on t.id = pg_temp.t(r)),
  array['row1 3/3','row10 3/3','row2 4/4','row3 1/1','row4 6/none','row5 3/3','row6 3/4','row7 3/1','row8 3/3','row8b 3/3','row9 3/3'],
  'G: user_id/opened_by per row, as plan §3.1 states (row 4 predates opened_by)');
create temp table replies(name text primary key, result jsonb, notified uuid[], line text);
create function pg_temp.reply_row(name text, operator int, key int) returns void language plpgsql as $$
begin
  perform pg_temp.mark();
  insert into replies select name, pg_temp.reply(name, operator, key), null, null;
  update replies set notified = pg_temp.recipients(), line = pg_temp.shape(pg_temp.u(3)) || pg_temp.shape(pg_temp.u(4)) || pg_temp.shape(pg_temp.u(6))
    where replies.name = reply_row.name;
end $$;
select pg_temp.reply_row(r, case when r = 'row3' then 2 else 1 end, 110 + i::int) from unnest(array['row1','row2','row3','row4','row5','row6','row7','row8','row8b','row9','row10']) with ordinality x(r, i);
select is((select array_agg(name || ' -> ' || coalesce((select string_agg(pg_temp.label(x), ',') from unnest(notified) x), 'none') || ' ' || (result->>'participant_notification_created')
    order by name) from replies),
  array['row1 -> 3 true','row10 -> 3 true','row2 -> 4 true','row3 -> none false','row4 -> 6 true','row5 -> 3 true','row6 -> none false','row7 -> none false',
        'row8 -> 3 true','row8b -> 3 true','row9 -> 3 true'],
  'G: one operator reply per source: a notice exactly where §3.1 says, and the result reports it');
select is((select count(*)::int from replies where notified <> '{}' and line <> pg_temp.reply_line(name)), 0, 'G: every notice is N-SUP-03''s unchanged row (title, subject, /support, no related ids)');
select is((select array_agg(r || ' ' || (select count(*) from public.support_ticket_messages m where m.ticket_id = pg_temp.t(r) and m.author_role = 'operations' and m.visibility = 'participant')
    || ' ' || (private.support_first_response_at(pg_temp.t(r)) is not null) order by r) from unnest(array['row3','row6','row7']) r),
  array['row3 1 true','row6 1 true','row7 1 true'], 'G (R-2 unchanged): where nobody is notified, the reply is still recorded and still sets the first response');

-- ================================================================================================
-- H  Eligibility against real access (condition 1). For every ticket here and every account, the
-- helper names the account exactly when that account, signed in, lists the ticket through
-- my_support_tickets AND opens it through support_ticket_detail AND holds homeowner or vendor.
create temp table access as
  select o.name, n, pg_temp.lists(o.name, n) as lists, pg_temp.opens(o.name, n) as opens, pg_temp.role(n) as role, pg_temp.recipient(o.name) = pg_temp.u(n) as named
  from (select name from opened union select name from replies) o cross join generate_series(1, 10) n;
select is((select count(*)::int from access where coalesce(named, false) <> (lists and opens and role)), 0,
  'H: helper = (lists and opens and holds homeowner/vendor), for every ticket × every account');
select is((select count(*)::int from access), (select count(*)::int * 10 from (select name from opened union select name from replies) o), 'H: the matrix covers every ticket');
select is((select array_agg(name || ' ' || pg_temp.label(pg_temp.recipient(name)) || ' ' || coalesce(n::text, '-') || ':' || concat_ws('/', lists, opens, role) order by name)
    from (select distinct on (o.name) o.name, a.n, a.lists, a.opens, a.role from (values ('h1'),('v1'),('x1'),('ah1'),('av1'),('hv1'),('r1'),('row4')) o(name)
      left join access a on a.name = o.name and pg_temp.u(a.n) = (pg_temp.ticket(o.name)).user_id order by o.name) s),
  array['ah1 7 7:t/t/t','av1 8 8:t/t/t','h1 3 3:t/t/t','hv1 9 9:t/t/t','r1 none 10:t/t/f',
        'row4 6 6:t/t/t','v1 4 4:t/t/t','x1 none 1:t/t/f'],
  'H: by account kind (requester lists/opens/role): homeowner, vendor, legacy, admin + homeowner, admin + vendor and homeowner + vendor are named; admin-only and roleless are not');
select is((select array_agg(name || ' ' || pg_temp.label(pg_temp.recipient(name)) || ' ' || a.lists || '/' || a.opens order by name)
    from (values ('row6'),('row7')) v(name) join access a using (name) where a.n = 3),
  array['row6 none false/false','row7 none false/false'], 'H: provider- and operator-filed items: the homeowner neither lists nor opens them, and is not named');
select is((select count(*)::int from opened where name in (select name from access group by name having bool_or(coalesce(named, false)))
    and ack_to <> array[(pg_temp.ticket(name)).user_id]), 0, 'H: every opened ticket with a named recipient acknowledged exactly that recipient');
select is((select count(*)::int from opened where name not in (select name from access group by name having bool_or(coalesce(named, false))) and ack_to <> '{}'), 0,
  'H: and every opened ticket without one acknowledged nobody');

-- ================================================================================================
-- I  Eligibility is decided when a notice is created (condition 2). A later role change neither adds,
-- changes nor removes a stored notice; the next eligible event uses the roles at that time.
create temp table stored as select n.* from public.notifications n where n.user_id in (pg_temp.u(1), pg_temp.u(3));
delete from public.user_roles where user_id = pg_temp.u(3) and role = 'homeowner';
select is((select count(*)::int from public.notifications n where n.user_id = pg_temp.u(3)), (select count(*)::int from stored where user_id = pg_temp.u(3)),
  'I: removing the homeowner role removes no stored notice');
select is((select count(*)::int from stored s join public.notifications n using (id) where to_jsonb(s) <> to_jsonb(n)), 0, 'I: and changes none');
select pg_temp.mark();
select is(pg_temp.reply('h1', 1, 140) - 'message_id', '{"replayed": false, "participant_notification_created": false}'::jsonb,
  'I: the next operator reply finds no eligible recipient: false');
select is(pg_temp.recipients(), '{}'::uuid[], 'I: and writes no notice');
select is(pg_temp.lists('h1', 3) and pg_temp.opens('h1', 3), true, 'I: (the account still lists and opens the ticket; only the role changed)');
insert into public.user_roles(user_id, role) values (pg_temp.u(3), 'homeowner');
select pg_temp.mark();
select is(pg_temp.reply('h1', 1, 141)->>'participant_notification_created', 'true', 'I: with the role restored, the next reply notifies again');
select is(pg_temp.recipients(), array[pg_temp.u(3)], 'I: to the homeowner');
insert into public.user_roles(user_id, role) values (pg_temp.u(1), 'homeowner');
select is((select count(*)::int from public.notifications where user_id = pg_temp.u(1) and title = 'Support request received'), 0,
  'I: granting the admin-only opener a homeowner role adds no acknowledgement to its earlier request');
select pg_temp.mark();
select is(pg_temp.reply('x1', 2, 142)->>'participant_notification_created', 'true', 'I: the next operator reply on that request now notifies it');
select is(pg_temp.recipients(), array[pg_temp.u(1)], 'I: to that account only');
delete from public.user_roles where user_id = pg_temp.u(1) and role = 'homeowner';
select is((select count(*)::int from stored s join public.notifications n using (id) where to_jsonb(s) <> to_jsonb(n)), 0, 'I: no notice stored before the role changes changed');

-- ================================================================================================
-- J  Ticket access unchanged (SQL 129 R14b; plan §4.1 "Not changed").
select is(pg_temp.refused(3, format('select public.support_ticket_detail(%L)', pg_temp.t('row6'))), '42501', 'J: the homeowner cannot open the provider-filed item');
select is(pg_temp.refused(3, format('select public.support_ticket_detail(%L)', pg_temp.t('row7'))), '42501', 'J: nor the operator-filed item');
select is(pg_temp.refused(4, format('select public.support_ticket_detail(%L)', pg_temp.t('row6'))), '42501', 'J: nor can the provider who filed it');
select is(pg_temp.refused(3, format('select public.post_support_message(%L, %L, %L)', pg_temp.t('row6'), pg_temp.k(130), 'Can I reply?')), '42501', 'J: the homeowner cannot write on it');
select is(pg_temp.refused(5, format('select public.support_ticket_detail(%L)', pg_temp.t('h1'))), '42501', 'J: another homeowner cannot open H''s request');
select is((select count(*)::int from generate_series(3, 10) n where
    (select coalesce(array_agg((i->>'ticket_id')::uuid order by (i->>'ticket_id')), '{}') from jsonb_array_elements(pg_temp.call(n, 'select public.my_support_tickets()')->'items') i)
    is distinct from
    (select coalesce(array_agg(t.id order by t.id::text), '{}') from public.support_tickets t where t.user_id = pg_temp.u(n) and (t.opened_by is null or t.opened_by = pg_temp.u(n)))), 0,
  'J: my_support_tickets lists exactly the requester predicate''s tickets for every non-operator account here');

-- ================================================================================================
-- Z  Unchanged surfaces. The money fingerprint list is copied from scripts/promotion-money-fingerprint.sql.
select is((select count(*)::text || '|' || md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where (n.nspname, p.proname) in (
  ('private','promotion_economics'), ('private','promotion_discount'), ('private','promotion_usage'), ('private','promotion_evaluate'),
  ('private','promotion_request_context'), ('private','promotion_reserve'), ('private','promotion_finalize'), ('private','promotion_commit'),
  ('private','promotion_restore_after_refund'), ('private','promotion_release_on_cancel'), ('private','promotion_release_unpaid'),
  ('private','run_promotion_release_sweep'), ('private','promotion_has_completed_service'), ('private','promotion_redemption_problem'),
  ('private','promotion_request_locked'), ('private','money_gate'), ('private','money_split'), ('private','money_provider_proceeds'),
  ('private','money_source'), ('private','money_publish_snapshot'), ('private','money_payable'), ('private','money_payout_proceeds'),
  ('private','money_ach_payable'), ('private','money_ach_exceeds_proceeds'), ('private','money_prepare_ach'), ('private','money_refund_reversal'),
  ('private','money_obligation_reconciliation'), ('private','price_selection'), ('private','package_content'), ('private','package_revision_hash'),
  ('private','find_eligible_packages_core'),
  ('public','money_publish_snapshot'), ('public','money_check_journal'), ('public','money_process_payment_event'),
  ('public','money_resolve_chargeback_loss'), ('public','admin_restore_promotion'), ('public','submit_service_requests'),
  ('public','homeowner_choose_request_promotion'), ('public','create_service_occurrence'),
  ('public','admin_create_recurring_visit'),
  ('private','create_recurring_visit_core'), ('public','admin_create_cadence_visit'),
  ('private','recurring_visit_terms'), ('private','recurring_visit_source_check'), ('private','recurring_visit_payment_problem'),
  ('public','vendor_accept_job'), ('private','recurring_visit_offer_problem'), ('private','bound_offering_problem'),
  ('private','one_time_bound_problem'),
  ('private','create_job_offer_internal'), ('private','offer_terms_build'), ('private','one_time_offer_basis'),
  ('private','offer_terms_consent_hash'), ('private','offer_terms_problem'), ('private','offer_terms_current'),
  ('public','homeowner_respond_offer_terms'), ('public','homeowner_respond_replacement'),
  ('private','offer_terms_required_work'),
  ('private','money_standard_commission_bps'), ('private','money_promotional_commission_bps'),
  ('private','money_commission_effective_at'))),
  '61|eb3f9702d45f9f22e61f6a7da17349c4', 'Z: the promotion-money fingerprint is unchanged (61 functions)');
-- Plan §4.1 "Not changed", the helpers both commands call, and the other six ticket producers: md5 as on main 3e71bbd.
select is((select array_agg(p.oid::regprocedure::text || '=' || md5(pg_get_functiondef(p.oid)) order by p.oid::regprocedure::text)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where (n.nspname, p.proname) in (('private','support_is_requester'),('public','my_support_tickets'),('public','support_ticket_detail'),('public','admin_support_queue'),
    ('private','support_first_response_at'),('public','admin_detect_sla_breaches'),('public','notify_user'),('public','has_role'),('private','support_message_insert'),
    ('private','support_ticket_json'),('private','support_is_operator'),('public','add_support_note'),('public','admin_update_support_ticket'),
    ('private','support_response_deadline'),('private','route_support_ticket'),('private','support_ticket_stamp'),
    ('public','record_job_operation'),('public','respond_to_reschedule_request'),('public','homeowner_raise_dispute'),('public','appeal_dispute_resolution'),
    ('public','appeal_job_review'),('public','homeowner_request_plan_stop'))),
  (select array_agg(x order by x) from unnest(array[
    'add_support_note(uuid,uuid,text)=77acc674e56dc520832b4779590f1997',
    'admin_detect_sla_breaches(uuid,integer)=8556973a4224090772e873997320367a',
    'admin_support_queue(boolean)=c426ab1ab2dd1c79db02168e6e3fb752',
    'admin_update_support_ticket(uuid,uuid,integer,text,uuid,text,text,boolean)=7fa5b9619cc6c52fc5d4f3f6605cad4b',
    'has_role(uuid,app_role)=187a79a40c4f51499677e49b6aa4e456',
    'my_support_tickets()=1b3acf019ad028ffd7a1dff71ed6c54e',
    'notify_user(uuid,text,text,text,text,text,uuid,uuid)=8101eef844260743fbd04626dc87e356',
    'private.route_support_ticket()=759f5aa693b766edf6043a499bdaba37',
    'private.support_first_response_at(uuid)=377c87e6ea57a95e71c7b0a265266fca',
    'private.support_is_operator()=147b363c6f81734629182370a98db2e9',
    'private.support_is_requester(support_tickets)=c10bb9ae8a6311f59780926cf5cdd503',
    'private.support_message_insert(support_tickets,uuid,text,text,text)=1bb5d71f361e1350ceaddee8336092fd',
    'private.support_response_deadline(timestamp with time zone)=01497ca454556fd4ef012c2f1c493009',
    'private.support_ticket_json(support_tickets,boolean)=cc58b82d16779795d507819c1b92c104',
    'private.support_ticket_stamp()=d6740649cf6e78157ed490354075e450',
    'support_ticket_detail(uuid)=a504be3408eaf316f2718f2186ddf042',
    'appeal_dispute_resolution(uuid,text)=c6f1e3f80d10ad593c93f16ea980a497',
    'appeal_dispute_resolution(uuid,text,integer)=9ab13e9c3af9589a760c9a81a5361a72',
    'appeal_job_review(uuid,text)=91082861a9831bdeaffdd666f29840e5',
    'homeowner_raise_dispute(uuid,text)=8ec4c86ee201ab64b76d48d74721d64b',
    'homeowner_raise_dispute(uuid,text,text)=605ebe2f704eb616c7bc3078bb309e2b',
    'homeowner_request_plan_stop(uuid,uuid,text)=9962468e5146c5a99e8bc00aa13171cf',
    -- Phase 7 C2b (DEC-2026-076 row 7) restated record_job_operation (20261211001000, then the provider body in 20261212001000):
    -- party rows stop copying the reason; ticket behaviour unchanged. Phase 7 M1-A (20261215001000, TRACE-162) added the
    -- audit-capture lines only (SQL 143 compares its output with the previous definition).
    'record_job_operation(uuid,uuid,text,text,timestamp with time zone,boolean,jsonb,text)=615ad581c95a9454b5647d857ab63e27',
    'respond_to_reschedule_request(uuid,uuid,uuid,boolean,jsonb,text)=00e7b2f8bfccb7786ca85a903b933f07'
  ]) x),
  'Z: the readers, the requester predicate, the first-reply rule, the detector, notify_user, has_role, the message and ticket helpers and the other ticket producers are unchanged');
-- Phase 8 S2b (20261218001000, TRACE-170) dropped "Admins can insert notifications" and left authenticated
-- table-level SELECT and DELETE plus UPDATE (read_at); suite 146 pins the detail.
select is((select count(*)::int from pg_policy where polrelid = 'public.notifications'::regclass), 4, 'Z: notifications has its four policies (S2b dropped the admin INSERT policy)');
select is((select relacl::text from pg_class where oid = 'public.notifications'::regclass), '{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres,authenticated=rd/postgres}',
  'Z: notifications table grants as S2b left them');

select * from finish();
rollback;
