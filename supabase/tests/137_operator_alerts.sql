-- Phase 7 O2 (TRACE-162): operator alerts for the project owner. Migration 20261207001000.
-- Design: governance/PHASE-7-OPERATOR-ALERTS-O2-DESIGN.md §6 (groups C, A, A-N, S, W, W-S, K, K-R, N,
-- R, D, T, Z). Record: governance/PHASE-7-OPERATOR-ALERTS-O2.md. Owner decisions DEC-2026-071 and
-- DEC-2026-072 (E-1..E-7, W-1..W-5). Multi-session cases (lock waits, commit and rollback orders,
-- overlapping producers after expiry) are scripts/operator-alerts-concurrency.mjs.
--
-- Method (as SQL 131): one transaction, so now() is fixed; "the clock passes" means recorded times
-- moved back as owner in replica mode (append-only guards would refuse a time change). SLA items are
-- staged in the real queue sources and observed by the real detector; webhook rows are staged in
-- public.money_webhook_events directly, except SF-11, which goes through money_receive_event and
-- money_process_event as SQL 128 does. Synthetic example.invalid users and evt_o2_* events only. Any
-- recipient committed by a concurrency run is removed inside this transaction. Ends in rollback.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ------------------------------------------------------------------------------------------------
-- Users: 1 admin R (the recipient, no money authority), 2 admin B (scans; never the recipient),
-- 3 homeowner, 4 provider, 5 admin C (the later recipient), 6 admin F (money authority, for replay),
-- 7 and 8 the same email in two cases (an ambiguous match).
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('f7a20000-0000-4000-8000-000000000001','o2-admin-r@example.invalid',now(),'{"full_name":"O2 recipient"}'),
 ('f7a20000-0000-4000-8000-000000000002','o2-admin-b@example.invalid',now(),'{"full_name":"O2 admin B"}'),
 ('f7a20000-0000-4000-8000-000000000003','o2-home@example.invalid',now(),'{"full_name":"O2 homeowner"}'),
 ('f7a20000-0000-4000-8000-000000000004','o2-provider@example.invalid',now(),'{"full_name":"O2 provider"}'),
 ('f7a20000-0000-4000-8000-000000000005','o2-admin-c@example.invalid',now(),'{"full_name":"O2 admin C"}'),
 ('f7a20000-0000-4000-8000-000000000006','o2-admin-f@example.invalid',now(),'{"full_name":"O2 finance admin"}'),
 ('f7a20000-0000-4000-8000-000000000007','o2-twice@example.invalid',now(),'{}'),
 ('f7a20000-0000-4000-8000-000000000008','O2-TWICE@example.invalid',now(),'{}');
delete from public.user_roles where user_id = 'f7a20000-0000-4000-8000-000000000004';
insert into public.user_roles(user_id,role) values
 ('f7a20000-0000-4000-8000-000000000001','admin'),('f7a20000-0000-4000-8000-000000000002','admin'),
 ('f7a20000-0000-4000-8000-000000000003','homeowner'),('f7a20000-0000-4000-8000-000000000004','vendor'),
 ('f7a20000-0000-4000-8000-000000000005','admin'),('f7a20000-0000-4000-8000-000000000006','admin'),
 ('f7a20000-0000-4000-8000-000000000007','admin'),('f7a20000-0000-4000-8000-000000000008','admin')
 on conflict do nothing;
insert into public.money_authorities(user_id,granted_by,reason) values
 ('f7a20000-0000-4000-8000-000000000006','f7a20000-0000-4000-8000-000000000002','Synthetic finance holder');
-- Unset state for group A (a concurrency run may have committed a recipient; history is append-only
-- and is read per user below).
delete from private.operations_alert_recipient;
select set_config('t.acks0', (select count(*) from private.operations_alert_acknowledgements)::text, true);

create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('f7a20000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.r(n int) returns uuid language sql immutable as $$ select ('f7a22000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.t(n int) returns uuid language sql immutable as $$ select ('f7a26000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.key(n int) returns uuid language sql immutable as $$ select ('f7a2a000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
-- A version-7 run key issued at `issued`, distinguished by n (as SQL 131).
create function pg_temp.k(issued timestamptz, n int) returns uuid language sql immutable as $$
  select (lpad(to_hex(floor(extract(epoch from issued) * 1000)::bigint), 12, '0') || '7000' || '8' || lpad(to_hex(n), 15, '0'))::uuid $$;
-- Run p_sql as user n (0 = anon) and return its jsonb; claims and role are restored.
create function pg_temp.call(n int, p_sql text) returns jsonb language plpgsql as $$
declare result jsonb; prior text := current_setting('request.jwt.claims', true);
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
  perform set_config('request.jwt.claims', coalesce(prior, ''), true);
  return result;
end $$;
create function pg_temp.err(n int, p_sql text) returns text language plpgsql as $$
begin
  perform pg_temp.call(n, p_sql);
  return 'ok';
exception when others then return sqlstate || ': ' || sqlerrm;
end $$;
create function pg_temp.owner_err(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok';
exception when others then return sqlstate || ': ' || sqlerrm;
end $$;
create function pg_temp.svc(p_sql text) returns jsonb language plpgsql as $$
declare result jsonb;
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  set local role service_role;
  execute p_sql into result;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  return result;
end $$;
create function pg_temp.backdate(p_sql text) returns void language plpgsql as $$
begin
  set local session_replication_role = replica;
  execute p_sql;
  set local session_replication_role = origin;
end $$;
-- Runs p_sql (returning jsonb) in a subtransaction that is then rolled back; returns its value.
create function pg_temp.isolated(p_sql text) returns jsonb language plpgsql as $$
declare result jsonb;
begin
  begin
    execute p_sql into result;
    raise exception 'undo' using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
  end;
  return result;
end $$;
-- The same, after a setup statement run in that subtransaction.
create function pg_temp.isolated_after(p_setup text, p_sql text) returns jsonb language plpgsql as $$
declare result jsonb;
begin
  begin
    execute p_setup;
    execute p_sql into result;
    raise exception 'undo' using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
  end;
  return result;
end $$;
create function pg_temp.scan(n int, key uuid) returns jsonb language sql as $$
  select pg_temp.call(n, format('select public.admin_detect_sla_breaches(%L, 200)', key)) $$;
create function pg_temp.rule(res jsonb, rule text) returns jsonb language sql as $$
  select e from jsonb_array_elements(res->'rules') e where e->>'rule' = rule $$;
create function pg_temp.status(n int) returns jsonb language sql as $$ select pg_temp.call(n, 'select public.admin_operations_alert_status()') $$;
create function pg_temp.list(n int, st text default 'open', lim int default 200) returns jsonb language sql as $$
  select pg_temp.call(n, format('select public.admin_operations_alerts(%L, null, %s)', st, lim)) $$;
-- Every listed id in one state, following the keyset across pages of 200.
create function pg_temp.ids(n int, st text default 'open') returns bigint[] language plpgsql as $$
declare page jsonb; before bigint; acc bigint[] := '{}';
begin
  loop
    page := pg_temp.call(n, format('select public.admin_operations_alerts(%L, %L, 200)', st, before));
    acc := acc || array(select (i->>'id')::bigint from jsonb_array_elements(page->'items') i);
    before := (page->>'next_before_id')::bigint;
    exit when before is null;
  end loop;
  return array(select x from unnest(acc) x order by x);
end $$;
create function pg_temp.ack(n int, alert bigint, key uuid) returns jsonb language sql as $$
  select pg_temp.call(n, format('select public.admin_acknowledge_operations_alert(%L, %L)', alert, key)) $$;
create function pg_temp.ack_err(n int, alert bigint, key uuid) returns text language sql as $$
  select pg_temp.err(n, format('select public.admin_acknowledge_operations_alert(%L, %L)', alert, key)) $$;
create function pg_temp.check(n int, lim int default 200) returns jsonb language sql as $$
  select pg_temp.call(n, format('select public.admin_check_webhook_alerts(%s)', coalesce(lim::text, 'null'))) $$;
create function pg_temp.check_err(n int) returns text language sql as $$ select pg_temp.err(n, 'select public.admin_check_webhook_alerts(200)') $$;
create function pg_temp.alert_id(p_rule text, p_ref text, p_episode text default null, p_gen int default 1) returns bigint language sql as $$
  select id from private.operations_alerts where rule_id = p_rule and subject_ref = p_ref and (p_episode is null or episode = p_episode) and generation = p_gen $$;
create function pg_temp.n_alerts(p_ref_like text) returns int language sql as $$
  select count(*)::int from private.operations_alerts where subject_ref like p_ref_like $$;
create function pg_temp.n_acks() returns int language sql as $$ select count(*)::int from private.operations_alert_acknowledgements $$;
-- Alerts within 90 days of creation, stated independently of the predicate under test (committed
-- alerts of a concurrency run may be expired).
create function pg_temp.live_ids() returns bigint[] language sql as $$
  select coalesce(array_agg(id order by id), '{}') from private.operations_alerts where created_at >= now() - interval '90 days' $$;
create function pg_temp.live_open() returns int language sql as $$
  select count(*)::int from private.operations_alerts a where a.created_at >= now() - interval '90 days'
    and not exists(select 1 from private.operations_alert_acknowledgements k where k.alert_id = a.id) $$;
create function pg_temp.expire_alert(p_id bigint) returns void language sql as $$
  select pg_temp.backdate(format('update private.operations_alerts set created_at = now() - interval ''91 days'' where id = %s', p_id)) $$;
-- Row counts of every public and private table, outbound HTTP requests and cron jobs.
create function pg_temp.counts() returns jsonb language plpgsql as $$
declare t record; c bigint; acc jsonb := '{}';
begin
  for t in select ns.nspname, cl.relname from pg_class cl join pg_namespace ns on ns.oid = cl.relnamespace
            where ns.nspname in ('public','private') and cl.relkind in ('r','p') loop
    execute format('select count(*) from %I.%I', t.nspname, t.relname) into c;
    acc := acc || jsonb_build_object(t.nspname || '.' || t.relname, c);
  end loop;
  if to_regclass('net.http_request_queue') is not null then execute 'select count(*) from net.http_request_queue' into c; acc := acc || jsonb_build_object('net.http_request_queue', c); end if;
  if to_regclass('cron.job') is not null then execute 'select count(*) from cron.job' into c; acc := acc || jsonb_build_object('cron.job', c); end if;
  return acc;
end $$;
create function pg_temp.changed(before jsonb) returns text[] language sql as $$
  select coalesce(array_agg(a.key order by a.key), '{}') from jsonb_each(pg_temp.counts()) a where a.value is distinct from before->a.key $$;
create function pg_temp.content_md5(rel text) returns text language plpgsql as $$
declare h text;
begin execute format('select coalesce(md5(string_agg(x::text, ''|'' order by x::text)), '''') from %s x', rel) into h; return h; end $$;
-- The O2 functions (by name) and their bodies.
create function pg_temp.o2_functions() returns setof oid language sql as $$
  select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where (n.nspname = 'private' and p.proname like 'operations\_alert%')
     or (n.nspname = 'public' and p.proname in ('admin_operations_alert_status','admin_operations_alerts','admin_acknowledge_operations_alert','admin_check_webhook_alerts')) $$;

-- ================================================================================================
-- C  Contract
select is((select array_agg(c.relname::text order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'private' and c.relname like 'operations\_alert%' and c.relkind = 'r' and c.relrowsecurity
    and not has_table_privilege('authenticated', c.oid, 'select') and not has_table_privilege('authenticated', c.oid, 'insert')
    and not has_table_privilege('authenticated', c.oid, 'update') and not has_table_privilege('authenticated', c.oid, 'delete')
    and not has_table_privilege('service_role', c.oid, 'select') and not has_table_privilege('service_role', c.oid, 'insert')
    and not has_table_privilege('anon', c.oid, 'select')),
  array['operations_alert_acknowledgements','operations_alert_recipient','operations_alert_recipient_history','operations_alert_retention','operations_alerts'],
  'C-1: the five tables have RLS on and no client privilege');
select is((select count(*)::int from pg_policies where schemaname = 'private' and tablename like 'operations\_alert%'), 0, 'C-1: and no policies');
select is((select count(*)::int from pg_publication_tables where tablename like 'operations\_alert%'), 0, 'C-1: not in any publication (realtime)');
select is((select array_agg(p.oid::regprocedure::text || ' ' || p.provolatile::text || ' ' || p.prosecdef::text || ' ' || pg_get_userbyid(p.proowner) order by p.oid::regprocedure::text)
    from pg_proc p where p.oid in (select pg_temp.o2_functions()) and p.pronamespace = 'public'::regnamespace
      and p.proconfig = array['search_path=""'] and has_function_privilege('authenticated', p.oid, 'execute')
      and not has_function_privilege('anon', p.oid, 'execute') and not has_function_privilege('service_role', p.oid, 'execute')
      and not exists(select 1 from aclexplode(p.proacl) a where a.grantee = 0)),
  array['admin_acknowledge_operations_alert(bigint,uuid) v true postgres', 'admin_check_webhook_alerts(integer) v true postgres',
        'admin_operations_alert_status() s true postgres', 'admin_operations_alerts(text,bigint,integer) s true postgres'],
  'C-2: the four client functions: security definer, search_path empty, volatility, owner, execute for authenticated only');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
    and p.proname in ('admin_operations_alert_status','admin_operations_alerts','admin_acknowledge_operations_alert','admin_check_webhook_alerts')), 4,
  'C-2: no overloads');
select is((select array_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text) from pg_proc p where p.oid in (select pg_temp.o2_functions())
    and p.pronamespace = 'private'::regnamespace and p.proconfig = array['search_path=""']
    and not has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
    and not has_function_privilege('service_role', p.oid, 'execute') and not exists(select 1 from aclexplode(p.proacl) a where a.grantee = 0)),
  array['private.operations_alert_cutoff()','private.operations_alert_from_sla_observation()','private.operations_alert_guard()',
    'private.operations_alert_live(timestamp with time zone)','private.operations_alert_lock_recipient()',
    'private.operations_alert_produce(text,text,text,text,text,text,uuid,timestamp with time zone,text,integer,timestamp with time zone,text,bigint,uuid)',
    'private.operations_alert_send_test(uuid)','private.operations_alert_set_recipient(text)'],
  'C-3: the eight private functions: search_path empty, no client execute');
select is((select array_agg(t.tgrelid::regclass::text || ' ' || t.tgname order by t.tgrelid::regclass::text) from pg_trigger t
    where not t.tgisinternal and t.tgfoid = 'private.operations_alert_from_sla_observation()'::regprocedure),
  array['private.operations_sla_observations operations_alerts_from_sla_observation'], 'C-4: the producer trigger exists only on the observation ledger');
select ok((select pg_get_triggerdef(t.oid) like '%AFTER INSERT ON private.operations_sla_observations FOR EACH ROW WHEN ((new.rule_id = ANY (ARRAY[''T-5''::text, ''T-8''::text])))%'
    from pg_trigger t where t.tgname = 'operations_alerts_from_sla_observation'), 'C-4: AFTER INSERT, per row, T-5 and T-8 only');
select is((select array_agg(t.tgrelid::regclass::text order by t.tgrelid::regclass::text) from pg_trigger t where not t.tgisinternal and t.tgfoid = 'private.operations_alert_guard()'::regprocedure),
  array['private.operations_alert_acknowledgements','private.operations_alert_recipient_history','private.operations_alerts'], 'C-5: the guard is on the three append-only tables');
select is((select retention from private.operations_alert_retention), interval '90 days', 'E-1: retention is 90 days, set by the migration');
select ok((select decision_ref like 'E-1, E-2:%DEC-2026-072%from alert creation' from private.operations_alert_retention), 'E-1/E-2: the retention row names the decision');
-- C-9: only the webhook check reads a money table. C-10: no email or UUID literal in any O2 body.
create temp table o2fn as select p.proname::text as name, pg_get_functiondef(p.oid) as def from pg_proc p where p.oid in (select pg_temp.o2_functions());
select is((select count(*)::int from o2fn), 12, 'C: twelve O2 functions');
select is((select array_agg(name) from o2fn where def like '%money\_%'),
  array['admin_check_webhook_alerts'], 'C-9: no O2 function other than admin_check_webhook_alerts names a money table');
select is((select count(*)::int from o2fn where def like '%@%' or def ~* '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'), 0,
  'C-10: no O2 function body contains an email or a UUID literal');
select is((select count(*)::int from o2fn where def ~* '(payload|last_error|read_at|seen_at)'), 0, 'C-11: no O2 function reads a payload or error, or writes a read marker');
-- Preconditions of the record's equivalence arguments (§4.3.1). M4: the producer's `on conflict` is
-- unreachable only while every alert insert goes through the producer's episode lock or is a TEST
-- row, and the producer is called only by the SLA trigger (T-5/T-8) and the webhook check (WH-*).
-- M13: FOR KEY SHARE and FOR SHARE block the same tenure-ending statements only while every column of
-- public.user_roles is a key column and has_role reads only that row.
select is((select array_agg(n.nspname || '.' || p.proname order by n.nspname, p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname not like 'pg\_temp%' and p.prosrc ~* 'insert\s+into\s+private\.operations_alerts\M'),
  array['private.operations_alert_produce','private.operations_alert_send_test'],
  'M4 precondition: only the producer and the test alert insert alerts');
select is((select array_agg(n.nspname || '.' || p.proname order by n.nspname, p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname not like 'pg\_temp%' and p.prosrc ~* 'operations_alert_produce\s*\('),
  array['private.operations_alert_from_sla_observation','public.admin_check_webhook_alerts'],
  'M4 precondition: the producer''s only callers are the SLA trigger and the webhook check');
select is((select array_agg(a.attname::text order by a.attnum) from pg_attribute a where a.attrelid = 'public.user_roles'::regclass and a.attnum > 0 and not a.attisdropped),
  array['id','user_id','role'], 'M13 precondition: public.user_roles has exactly the columns id, user_id and role');
select is((select array_agg(k.cols order by k.cols) from (select (select string_agg(a.attname, ',' order by a.attname) from pg_attribute a
      where a.attrelid = i.indrelid and a.attnum = any(i.indkey)) as cols
    from pg_index i where i.indrelid = 'public.user_roles'::regclass and i.indisunique and i.indpred is null and i.indexprs is null) k),
  array['id','role,user_id'], 'M13 precondition: every column is in a plain (non-partial, non-expression) unique index: the primary key and (user_id, role)');
select is(md5(pg_get_functiondef('public.has_role(uuid,public.app_role)'::regprocedure)), '187a79a40c4f51499677e49b6aa4e456',
  'M13 precondition: has_role is unchanged (it reads only user_roles.user_id and role)');

-- ================================================================================================
-- Fixtures: T-5 (r1..r3 completion notices 80 h old; r4 46 h old, not yet due) and T-8 (t1 general,
-- t2 dispute, t3 dispute appeal, all overdue; t4 due in an hour).
insert into public.coverage_areas(zip_code,city,is_active,has_waitlist) values ('00137','O2 area',true,false);
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('f7a21000-0000-4000-8000-000000000001',pg_temp.u(4),'O2 provider',true,true);
select pg_temp.backdate($b$
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,city,state,zip_code,description,status,matching_status,pricing_mode,
  vendor_completed_at,confirmation_sent_at)
 select ('f7a22000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid, 'f7a20000-0000-4000-8000-000000000003', 'f7a21000-0000-4000-8000-000000000001',
   'O2 completed work '||n, n||' Probe St', 'Fort Myers', 'FL', '00137', 'O2 completion', 'vendor_completed', 'matched', 'fixed',
   now() - interval '5 days', case n when 4 then now() - interval '46 hours' else now() - interval '80 hours' - n * interval '1 minute' end
 from generate_series(1,4) n;
insert into public.support_tickets(id,user_id,ticket_number,subject,description,issue_type,status,priority,response_due_at,created_at)
 select ('f7a26000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid, 'f7a20000-0000-4000-8000-000000000003', 'O2-'||n, 'O2 ticket '||n, 'Synthetic question',
   case n when 2 then 'dispute' when 3 then 'dispute_appeal' else 'general' end, 'open', 'standard',
   case n when 4 then now() + interval '1 hour' else now() - n * interval '1 hour' end, now() - interval '2 days'
 from generate_series(1,4) n;
$b$);
-- Committed T-5/T-8 queue items left by other scripts (the 7.5F detector script commits a 5,008-item
-- T-5 queue) are taken out of the readers' input for this transaction only, in replica mode so no
-- trigger fires; the detector's 200-item cap would otherwise skip the staged items.
select pg_temp.backdate($b$
update public.service_requests set status = 'homeowner_confirmed' where status = 'vendor_completed' and id::text not like 'f7a22000-%';
update public.support_tickets set status = 'resolved' where status in ('open', 'in-progress') and id::text not like 'f7a26000-%';
$b$);
create function pg_temp.mine_t5() returns text[] language sql as $$ select array(select pg_temp.r(n)::text from generate_series(1,3) n) $$;
create function pg_temp.mine_t8() returns text[] language sql as $$ select array(select pg_temp.t(n)::text from generate_series(1,3) n) $$;

-- ================================================================================================
-- S-9 / S-10  Behavioral regression (R-1 condition): one key, the same state, the trigger disabled
-- and then enabled, each in a rolled-back subtransaction. Run keys, start and finish times and rule
-- read times normalized away. Only the alert table differs.
create function pg_temp.s9(enabled boolean) returns jsonb language plpgsql as $$
declare result jsonb; key uuid := pg_temp.k(now(), 9);
begin
  begin
    if not enabled then execute 'alter table private.operations_sla_observations disable trigger operations_alerts_from_sla_observation'; end if;
    result := pg_temp.scan(2, key);
    result := jsonb_build_object(
      'run', (result - 'started_at' - 'finished_at') || jsonb_build_object('rules', (select jsonb_agg(e - 'observed_at') from jsonb_array_elements(result->'rules') e)),
      'observations', (select jsonb_agg(jsonb_build_object('rule', o.rule_id, 'kind', o.item_kind, 'subject', o.subject_id, 'subject_kind', o.subject_kind,
          'request', o.request_id, 'due', o.due_at, 'evaluated', o.evaluated_at) order by o.rule_id, o.subject_id, o.due_at)
        from private.operations_sla_observations o where o.run_id = key),
      'alerts', (select count(*) from private.operations_alerts a where a.run_id = key));
    raise exception 'undo' using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
  end;
  return result;
end $$;
select set_config('t.s9_off', pg_temp.s9(false)::text, true);
select set_config('t.s9_on', pg_temp.s9(true)::text, true);
select is(current_setting('t.s9_on')::jsonb - 'alerts', current_setting('t.s9_off')::jsonb - 'alerts',
  'S-9: with and without the trigger, the detector answer and its observation rows are identical');
select is((current_setting('t.s9_off')::jsonb->>'alerts')::int, 0, 'S-9: without the trigger: no alert');
select is((current_setting('t.s9_on')::jsonb->>'alerts')::int,
  (select count(*)::int from jsonb_array_elements(current_setting('t.s9_on')::jsonb->'observations') o where o->>'rule' in ('T-5','T-8')),
  'S-9: with it: exactly one alert per T-5/T-8 observation, nothing else differs');
select ok((current_setting('t.s9_on')::jsonb->'observations') @> (select jsonb_agg(jsonb_build_object('subject', s)) from unnest(pg_temp.mine_t5() || pg_temp.mine_t8()) s),
  'S-9: the staged T-5 and T-8 items are in that run');
select is(md5(pg_get_functiondef('public.admin_detect_sla_breaches(uuid,integer)'::regprocedure)), '8556973a4224090772e873997320367a',
  'S-10: the detector''s definition is unchanged (F208-1 body)');

-- ================================================================================================
-- S-1, S-2, S-7  First scan, with no recipient configured: alerts are still written.
select is(pg_temp.status(1), '{"recipient_configured":false,"is_recipient":false}'::jsonb, 'A: unset recipient: status says so to an admin');
select set_config('t.n_before', pg_temp.counts()::text, true);
-- For SQL 131's narrowed exclusion (record §3 D-1): the alert rows that exist before the scan, by content.
select set_config('t.n_alerts_before', (select count(*) from private.operations_alerts)::text, true);
select set_config('t.n_alerts_md5', (select coalesce(md5(string_agg(a::text, '|' order by a.id)), '') from private.operations_alerts a)::text, true);
select set_config('t.n_alerts_max', (select coalesce(max(id), 0) from private.operations_alerts)::text, true);
select set_config('t.k1', pg_temp.k(now(), 1)::text, true);
create temp table res(label text primary key, v jsonb);
insert into res values ('k1', pg_temp.scan(2, current_setting('t.k1')::uuid));
select is((select v->>'outcome' from res where label = 'k1'), 'complete', 'S-1: the first scan completes');
select is(pg_temp.changed(current_setting('t.n_before')::jsonb),
  array['private.operations_alerts','private.operations_sla_detector_run_results','private.operations_sla_detector_runs','private.operations_sla_observations'],
  'N: a scan changes only the 7.5F ledger and the alert table (no notice, message, email ledger, job, money row, HTTP request or cron job)');
select is((select count(*)::int from private.operations_alerts) - current_setting('t.n_alerts_before')::int,
  (pg_temp.rule((select v from res where label = 'k1'), 'T-5')->>'inserted')::int + (pg_temp.rule((select v from res where label = 'k1'), 'T-8')->>'inserted')::int,
  'N: the scan''s only alert writes are one per inserted T-5/T-8 observation (no other alert anywhere)');
select is((select coalesce(md5(string_agg(a::text, '|' order by a.id)), '') from private.operations_alerts a where a.id <= current_setting('t.n_alerts_max')::bigint),
  current_setting('t.n_alerts_md5'), 'N: every alert that existed before the scan is unchanged, by content');
select is((select count(*)::int from private.operations_alerts a where a.run_id = current_setting('t.k1')::uuid and a.rule_id = 'T-5'),
  (pg_temp.rule((select v from res where label = 'k1'), 'T-5')->>'inserted')::int, 'S-1: one T-5 alert per inserted T-5 observation');
select is((select count(*)::int from private.operations_alerts a where a.run_id = current_setting('t.k1')::uuid and a.rule_id = 'T-8'),
  (pg_temp.rule((select v from res where label = 'k1'), 'T-8')->>'inserted')::int, 'S-2: one T-8 alert per inserted T-8 observation');
select is((select array_agg(a.subject_ref order by a.subject_ref) from private.operations_alerts a where a.subject_ref = any(pg_temp.mine_t5())),
  pg_temp.mine_t5(), 'S-1: each overdue staged completion has its alert; the not-yet-due one has none');
select is((select count(*)::int from private.operations_alerts where subject_ref = pg_temp.r(4)::text), 0, 'S-1: no alert for an item not yet due');
select is((select array_agg(a.subject_ref || ' ' || a.subject_kind order by a.subject_ref) from private.operations_alerts a where a.subject_ref = any(pg_temp.mine_t8())),
  array[pg_temp.t(1)||' general', pg_temp.t(2)||' dispute', pg_temp.t(3)||' dispute_appeal'], 'S-2: T-8 alerts carry the ticket kind, a dispute and a dispute appeal included (P-1)');
-- Key and provenance equal the observation's.
select is((select count(*)::int from private.operations_alerts a join private.operations_sla_observations o on o.id = a.observation_id
    where a.run_id = current_setting('t.k1')::uuid and (a.rule_id, a.item_kind, a.subject_ref, a.due_at, a.run_id, a.request_id, a.queue)
      is not distinct from (o.rule_id, o.item_kind, o.subject_id::text, o.due_at, o.run_id, o.request_id, o.queue)
      and a.subject_kind is not distinct from o.subject_kind
      and a.episode = to_char(o.due_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') and a.generation = 1 and a.source = 'sla_observation'
      and a.event_status is null and a.attempt_count is null and a.event_received_at is null and a.recipient_role = 'project_owner'),
  (select count(*)::int from private.operations_alerts a where a.run_id = current_setting('t.k1')::uuid), 'S-1: each alert''s key and provenance equal its observation''s');
create temp table purged(observation_id bigint);
-- Over the rows written in this transaction (observed or created at or after its start).
create function pg_temp.invariant() returns boolean language sql as $$
  select not exists(select 1 from private.operations_sla_observations o where o.rule_id in ('T-5','T-8') and o.observed_at >= now()
      and not exists(select 1 from private.operations_alerts a where a.rule_id = o.rule_id and a.item_kind = o.item_kind
        and a.subject_ref = o.subject_id::text and a.due_at = o.due_at))
    and not exists(select 1 from private.operations_alerts a where a.source = 'sla_observation' and a.created_at >= now()
      and not exists(select 1 from private.operations_sla_observations o where o.id = a.observation_id)
      and a.observation_id not in (select coalesce(p.observation_id, -1) from pg_temp.purged p)) $$;
select ok(pg_temp.invariant(), 'S-7: every T-5/T-8 observation has its alert, and every SLA alert its observation');
select is(pg_temp.n_acks(), current_setting('t.acks0')::int, 'A: no acknowledgement is written while no recipient is set');

-- S-3  A later scan and replays create no alert.
select set_config('t.n_alerts', (select count(*) from private.operations_alerts)::text, true);
insert into res values ('k2', pg_temp.scan(2, pg_temp.k(now(), 2)));
select is((pg_temp.rule((select v from res where label = 'k2'), 'T-5')->>'inserted')::int, 0, 'S-3: a second scan inserts no T-5 observation');
select is((select count(*)::int from private.operations_alerts), current_setting('t.n_alerts')::int, 'S-3: and creates no alert');
select is(pg_temp.scan(2, current_setting('t.k1')::uuid)->>'state', 'visible', 'S-3: a visible replay of the first key');
select is((select count(*)::int from private.operations_alerts), current_setting('t.n_alerts')::int, 'S-3: creates no alert');
select pg_temp.backdate(format($b$update private.operations_sla_detector_run_results set finished_at = now() - interval '91 days' where run_id = %L$b$, pg_temp.k(now(), 2)));
select is(pg_temp.scan(2, pg_temp.k(now(), 2)), jsonb_build_object('run_key', pg_temp.k(now(), 2), 'state', 'expired', 'replayed', true), 'S-3: an expired replay');
select is((select count(*)::int from private.operations_alerts), current_setting('t.n_alerts')::int, 'S-3: creates no alert');
select pg_temp.backdate(format($b$update private.operations_sla_detector_run_results set finished_at = now() where run_id = %L$b$, pg_temp.k(now(), 2)));

-- S-4  T-3, T-4 and T-10 observations create no alert (FD-B, FD-G). Inserted directly as owner under a
-- synthetic run: the trigger's WHEN is the only filter.
insert into private.operations_sla_detector_runs(id,actor,applied_limit,rule_set,evaluated_at,started_at)
  values (pg_temp.k(now(), 4), pg_temp.u(2), 200, 'synthetic S-4', now(), clock_timestamp());
insert into private.operations_sla_observations(run_id,rule_id,queue,item_kind,subject_id,request_id,due_at,evaluated_at,observed_at) values
 (pg_temp.k(now(), 4),'T-3','quote','proposal_missing',pg_temp.r(31),pg_temp.r(31),now() - interval '1 hour',now(),clock_timestamp()),
 (pg_temp.k(now(), 4),'T-3','quote','proposal_review',pg_temp.r(32),pg_temp.r(32),now() - interval '1 hour',now(),clock_timestamp()),
 (pg_temp.k(now(), 4),'T-3','quote','quote_decision',pg_temp.r(33),pg_temp.r(33),now() - interval '1 hour',now(),clock_timestamp()),
 (pg_temp.k(now(), 4),'T-4','quote','payment_failed',pg_temp.r(34),pg_temp.r(34),now() - interval '1 hour',now(),clock_timestamp()),
 (pg_temp.k(now(), 4),'T-10','offer_terms','unanswered',pg_temp.r(35),pg_temp.r(35),now() - interval '1 hour',now(),clock_timestamp());
insert into private.operations_sla_detector_run_results(run_id,outcome,rules,finished_at) values (pg_temp.k(now(), 4),'complete','[]',clock_timestamp());
select is((select count(*)::int from private.operations_alerts), current_setting('t.n_alerts')::int, 'S-4: T-3, T-4 and T-10 observations create no alert');

-- S-5  A new T-5 due_at (a new completion notice) is a new episode and a new alert; a T-8 ticket whose
-- target is unchanged (status changed, still overdue) is the same episode and alerts nothing.
select pg_temp.backdate(format($b$update public.service_requests set confirmation_sent_at = now() - interval '75 hours' where id = %L;
  update public.support_tickets set status = 'in-progress' where id = %L$b$, pg_temp.r(1), pg_temp.t(1)));
insert into res values ('k5', pg_temp.scan(2, pg_temp.k(now(), 5)));
select is((select array_agg(a.generation || ' ' || (a.due_at = now() - interval '3 hours') order by a.due_at) from private.operations_alerts a where a.subject_ref = pg_temp.r(1)::text),
  array['1 false', '1 true'], 'S-5: a new completion notice is a new episode: a second alert, generation 1 of its own episode');
select is((select count(*)::int from private.operations_alerts where subject_ref = pg_temp.t(1)::text), 1, 'S-5: the same ticket target: no new alert');
select ok(pg_temp.invariant(), 'S-7: the invariant still holds');

-- S-6 / S-6b  Atomic per rule: an alert insert failing for the second of three new T-5 subjects rolls
-- back every T-5 observation and alert of that run; T-5 is recorded as an error, the run is partial,
-- T-8 completes with its alert. After the fault is removed, the next scan records all three with
-- their alerts.
select pg_temp.backdate($b$
insert into public.service_requests(id,customer_id,contractor_id,service_type,address,city,state,zip_code,description,status,matching_status,pricing_mode,
  vendor_completed_at,confirmation_sent_at)
 select ('f7a22000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid, 'f7a20000-0000-4000-8000-000000000003', 'f7a21000-0000-4000-8000-000000000001',
   'O2 completed work '||n, n||' Probe St', 'Fort Myers', 'FL', '00137', 'O2 completion', 'vendor_completed', 'matched', 'fixed',
   now() - interval '5 days', now() - interval '90 hours' - n * interval '1 minute'
 from generate_series(61,63) n;
insert into public.support_tickets(id,user_id,ticket_number,subject,description,issue_type,status,priority,response_due_at,created_at)
 values ('f7a26000-0000-4000-8000-000000000061', 'f7a20000-0000-4000-8000-000000000003', 'O2-61', 'O2 ticket 61', 'Synthetic question', 'general', 'open', 'standard',
   now() - interval '30 minutes', now() - interval '1 day');
$b$);
select is(pg_temp.owner_err(format('alter table private.operations_alerts add constraint o2_s6_fault check (subject_ref <> %L) not valid', pg_temp.r(62))), 'ok', 'S-6 setup: a fault for the second of three new T-5 subjects');
insert into res values ('k6', pg_temp.scan(2, pg_temp.k(now(), 6)));
select is((select v->>'outcome' from res where label = 'k6'), 'partial', 'S-6: the run is partial');
select is(pg_temp.rule((select v from res where label = 'k6'), 'T-5') - 'observed_at',
  '{"rule":"T-5","status":"error","sqlstate":"23514","listed":null,"already_recorded":null,"inserted":null,"conflicted":null,"over_limit":null}'::jsonb,
  'S-6: T-5 is recorded as an error with the alert insert''s SQLSTATE');
select is((select count(*)::int from private.operations_sla_observations where run_id = pg_temp.k(now(), 6) and rule_id = 'T-5'), 0, 'S-6: no T-5 observation from that run');
select is((select count(*)::int from private.operations_alerts where subject_ref in (pg_temp.r(61)::text, pg_temp.r(62)::text, pg_temp.r(63)::text)), 0,
  'S-6: and no T-5 alert, not even for the subjects before the fault');
select is(pg_temp.rule((select v from res where label = 'k6'), 'T-8')->>'status', 'ok', 'S-6: T-8 completes');
select is((select count(*)::int from private.operations_alerts where subject_ref = pg_temp.t(61)::text and run_id = pg_temp.k(now(), 6)), 1, 'S-6: with its alert');
select is(pg_temp.owner_err('alter table private.operations_alerts drop constraint o2_s6_fault'), 'ok', 'S-6b setup: the fault is removed');
insert into res values ('k7', pg_temp.scan(2, pg_temp.k(now(), 7)));
select is((select v->>'outcome' from res where label = 'k7'), 'complete', 'S-6b: after the fault is removed the next scan completes');
select is((select count(*)::int from private.operations_sla_observations where run_id = pg_temp.k(now(), 7) and subject_id in (pg_temp.r(61), pg_temp.r(62), pg_temp.r(63))), 3,
  'S-6b: all three T-5 observations are recorded');
select is((select count(*)::int from private.operations_alerts where run_id = pg_temp.k(now(), 7) and subject_ref in (pg_temp.r(61)::text, pg_temp.r(62)::text, pg_temp.r(63)::text)), 3,
  'S-6b: with their three alerts');
select ok(pg_temp.invariant(), 'S-7: the invariant holds after the partial run and the recovery');

-- ================================================================================================
-- A  Addressing. Unset: every recipient-only path refuses every admin; nothing is written.
select is(pg_temp.err(1, 'select public.admin_operations_alerts()'), '42501: Only the alert recipient can read alerts', 'A: unset: the list refuses an admin');
select is(pg_temp.ack_err(1, pg_temp.alert_id('T-8', pg_temp.t(2)::text), pg_temp.key(1)), '42501: Only the alert recipient can acknowledge alerts', 'A: unset: acknowledgement refuses an admin');
select is(pg_temp.check_err(1), '42501: Only the alert recipient can check webhook alerts', 'A: unset: the webhook check refuses an admin');
select is(pg_temp.n_acks(), current_setting('t.acks0')::int, 'A: nothing was written');
-- Set by email, as the database owner. Refusals write nothing.
select set_config('t.hist0', (select count(*) from private.operations_alert_recipient_history)::text, true);
select is(pg_temp.owner_err($$select private.operations_alert_set_recipient('nobody@example.invalid')$$), '22023: The email must match exactly one account', 'A: no match: 22023');
select is(pg_temp.owner_err($$select private.operations_alert_set_recipient('o2-twice@example.invalid')$$), '22023: The email must match exactly one account', 'A: two case-insensitive matches: 22023');
select is(pg_temp.owner_err($$select private.operations_alert_set_recipient('O2-HOME@example.invalid')$$), '42501: The alert recipient must hold the admin role', 'A: a non-admin match: 42501');
select is(pg_temp.owner_err($$select private.operations_alert_set_recipient(null)$$), '22023: A sign-in email is required', 'A: no email: 22023');
select is(pg_temp.owner_err($$select private.operations_alert_set_recipient('  ')$$), '22023: A sign-in email is required', 'A: a blank email: 22023');
select is((select count(*)::int from private.operations_alert_recipient) || '/' || (select count(*) from private.operations_alert_recipient_history),
  '0/' || current_setting('t.hist0'), 'A: nothing written by a refusal');
select is(pg_temp.err(1, $$select to_jsonb(private.operations_alert_set_recipient('o2-admin-r@example.invalid'))$$) like '42501: permission denied%', true,
  'A: an admin cannot call the recipient setting');
select is(pg_temp.svc($$select to_jsonb(1)$$), '1'::jsonb, 'A: (service_role session works)');
select is(has_function_privilege('service_role', 'private.operations_alert_set_recipient(text)', 'execute'), false, 'A: service_role cannot call the recipient setting');
select is(private.operations_alert_set_recipient(' O2-Admin-R@example.invalid '), true, 'A: the owner sets the recipient by a run-time email (case and spaces ignored); only true is returned');
select is((select user_id from private.operations_alert_recipient), pg_temp.u(1), 'A: the singleton names the account');
select is((select count(*)::int from private.operations_alert_recipient_history h join private.operations_alert_recipient r on r.set_at = h.set_at and r.user_id = h.user_id
    where h.user_id = pg_temp.u(1) and h.set_by_db_role = 'postgres' and h.decision_ref = 'CFG-010; DEC-2026-071 FD-A'), 1, 'A: one history row, at the singleton''s set_at');
select is(private.operations_alert_set_recipient('o2-admin-r@example.invalid'), true, 'A: setting the same account again succeeds');
select is((select count(*)::int from private.operations_alert_recipient_history where user_id = pg_temp.u(1)), 1, 'A: and writes nothing');
-- Readback after setting.
select is(pg_temp.status(1), jsonb_build_object('recipient_configured', true, 'is_recipient', true, 'open_count', pg_temp.live_open()),
  'A: the recipient''s status carries the open count');
select is(pg_temp.status(2), '{"recipient_configured":true,"is_recipient":false}'::jsonb, 'A-N: another admin: configured, not the recipient');
select is((select array_agg(k order by k) from jsonb_object_keys(pg_temp.status(2)) k), array['is_recipient','recipient_configured'],
  'A-N: and exactly those two keys: no open_count key at all');
select is(pg_temp.err(3, 'select public.admin_operations_alert_status()'), '42501: Only admins can read the alert status', 'A: a homeowner is refused the status');
select is(pg_temp.err(4, 'select public.admin_operations_alerts()'), '42501: Only admins can read alerts', 'A: a provider is refused the list');
select is(pg_temp.err(0, 'select public.admin_operations_alert_status()') like '42501: permission denied%', true, 'A: anon has no execute');
select is(pg_temp.err(1, 'select to_jsonb(count(*)) from private.operations_alerts') like '42501: %', true, 'A: not even the recipient can select a table directly');
select is(pg_temp.ids(1, 'all'), pg_temp.live_ids(), 'A: the recipient lists every live alert');
select is(pg_temp.err(2, 'select public.admin_operations_alerts()'), '42501: Only the alert recipient can read alerts', 'A-N: another admin cannot list');
select is(pg_temp.err(2, $$select public.admin_operations_alerts('all')$$), '42501: Only the alert recipient can read alerts', 'A-N: in any state');
-- The recipient without the admin role sees nothing (rolled back).
select is(pg_temp.isolated_after(format('delete from public.user_roles where user_id = %L and role = ''admin''', pg_temp.u(1)),
    $$select to_jsonb(pg_temp.err(1, 'select public.admin_operations_alert_status()'))$$),
  '"42501: Only admins can read the alert status"'::jsonb, 'A: a recipient whose admin role is removed sees nothing');

-- Webhook baseline: events committed by a concurrency run are alerted here, so later counts are exact
-- deltas over this check's listed count.
select set_config('t.wh0', (pg_temp.check(1, 500)->>'listed'), true);
select is((pg_temp.check(1, 500) - 'evaluated_at' - 'excluded'), jsonb_build_object('listed', current_setting('t.wh0')::int, 'created', 0,
  'already_alerted', current_setting('t.wh0')::int, 'over_limit', 0), 'W: baseline: every qualifying committed event is alerted');
select set_config('t.excluded0', (select count(*) from public.money_webhook_events e where e.status = 'dead_letter' and exists(select 1 from public.money_event_exclusions x where x.event_id = e.event_id))::text, true);

-- A-N  Another admin: acknowledgement and the webhook check refuse and write nothing.
insert into public.money_webhook_events(event_id,event_type,payload,status,attempt_count,received_at) values
 ('evt_o2_an','checkout_expired','{}','failed',2, now() - interval '6 hours');
select set_config('t.an', pg_temp.counts()::text, true);
select is(pg_temp.ack_err(2, pg_temp.alert_id('T-8', pg_temp.t(2)::text), pg_temp.key(2)), '42501: Only the alert recipient can acknowledge alerts', 'A-N: another admin cannot acknowledge');
select is(pg_temp.check_err(2), '42501: Only the alert recipient can check webhook alerts', 'A-N: another admin cannot run the webhook check (W-4)');
select is(pg_temp.check_err(6), '42501: Only the alert recipient can check webhook alerts', 'A-N: not even an admin with money authority');
select is(pg_temp.err(3, 'select public.admin_check_webhook_alerts()'), '42501: Only admins can check webhook alerts', 'A-N: a homeowner cannot');
select is(pg_temp.changed(current_setting('t.an')::jsonb), '{}'::text[], 'A-N: nothing written by any refusal (the qualifying event got no alert)');
select is(pg_temp.n_alerts('evt\_o2\_%'), 0, 'A-N: no webhook alert exists yet');

-- ================================================================================================
-- W  Webhook check, as the recipient (no money authority). W-1: failed with >= 2 attempts.
select is((select count(*)::int from public.money_authorities where user_id = pg_temp.u(1)), 0, 'W: the recipient holds no money authority');
insert into public.money_webhook_events(event_id,event_type,payload,status,attempt_count,received_at) values
 ('evt_o2_f1','checkout_expired','{}','failed',1, now() - interval '5 hours'),
 ('evt_o2_f2','checkout_expired','{}','failed',2, now() - interval '4 hours'),
 ('evt_o2_d5','charge.refunded','{}','dead_letter',5, now() - interval '3 hours'),
 ('evt_o2_x5','checkout_expired','{}','dead_letter',5, now() - interval '2 hours'),
 ('evt_o2_ok','checkout_expired','{}','processed',1, now() - interval '2 hours'),
 ('evt_o2_rc','checkout_expired','{}','received',0, now() - interval '2 hours'),
 ('evt_o2_pr','checkout_expired','{}','processing',1, now() - interval '2 hours');
insert into public.money_event_exclusions(event_id,actor,approver,reason,evidence) values ('evt_o2_x5', pg_temp.u(6), pg_temp.u(2), 'Synthetic review', 'Synthetic evidence');
select set_config('t.w_before', pg_temp.counts()::text, true);
select set_config('t.excluded0', (current_setting('t.excluded0')::int + 1)::text, true);
insert into res values ('w1', pg_temp.check(1));
select is((select v - 'evaluated_at' from res where label = 'w1'),
  jsonb_build_object('listed', current_setting('t.wh0')::int + 3, 'created', 3, 'already_alerted', current_setting('t.wh0')::int, 'over_limit', 0, 'excluded', current_setting('t.excluded0')::int),
  'W: the first check lists and alerts exactly evt_o2_an, evt_o2_f2 and evt_o2_d5; the excluded dead letter is counted apart');
select is(pg_temp.changed(current_setting('t.w_before')::jsonb), array['private.operations_alerts'], 'N: the check writes only alerts');
select is((select array_agg(subject_ref || ' ' || rule_id || ' ' || episode order by subject_ref) from private.operations_alerts where subject_ref like 'evt\_o2\_%'),
  array['evt_o2_an WH-REPEATED repeated', 'evt_o2_d5 WH-DEAD-LETTER attempt:5', 'evt_o2_f2 WH-REPEATED repeated'],
  'W: failed/1 none; failed/2 WH-REPEATED; dead_letter/5 WH-DEAD-LETTER; excluded, processed, received and processing none');
select ok((select (v->>'evaluated_at')::timestamptz between now() and clock_timestamp() from res where label = 'w1'), 'W: evaluated_at is the check''s time');
-- W-S  The stored snapshot equals the row at the check.
select is((select jsonb_build_object('kind', a.subject_kind, 'status', a.event_status, 'attempts', a.attempt_count, 'received', a.event_received_at)
    from private.operations_alerts a where a.subject_ref = 'evt_o2_f2'),
  (select jsonb_build_object('kind', e.event_type, 'status', e.status, 'attempts', e.attempt_count, 'received', e.received_at) from public.money_webhook_events e where e.event_id = 'evt_o2_f2'),
  'W-S: the alert stores event type, status, attempt count and received time as at the check');
-- A third failure is the same WH-REPEATED episode; a second check finds what the first wrote.
update public.money_webhook_events set attempt_count = 3 where event_id = 'evt_o2_f2';
insert into res values ('w2', pg_temp.check(1));
select is((select v - 'evaluated_at' from res where label = 'w2'),
  jsonb_build_object('listed', current_setting('t.wh0')::int + 3, 'created', 0, 'already_alerted', current_setting('t.wh0')::int + 3, 'over_limit', 0, 'excluded', current_setting('t.excluded0')::int),
  'W: a second check creates nothing and reports the first check''s alerts; failed/3 is no new alert');
-- SF-11 as SQL 128 stages it: five real failures, then a check: exactly one WH-DEAD-LETTER.
select pg_temp.svc($s$select to_jsonb(public.money_receive_event('evt_o2_sf11','checkout_expired',
  jsonb_build_object('attempt_id','f7a23200-0000-4000-8000-0000000000ff','session_id','cs_o2_sf11')))$s$);
select is(pg_temp.svc($s$select jsonb_agg(public.money_process_event('evt_o2_sf11')) from generate_series(1,5)$s$), '["failed","failed","failed","failed","failed"]'::jsonb,
  'W: SF-11 staged: five failed attempts');
select is((select status || '/' || attempt_count from public.money_webhook_events where event_id = 'evt_o2_sf11'), 'dead_letter/5', 'W: SF-11 dead-lettered at the fifth');
insert into res values ('w3', pg_temp.check(1));
select is((select array_agg(rule_id || ' ' || episode || ' ' || event_status || ' ' || attempt_count) from private.operations_alerts where subject_ref = 'evt_o2_sf11'),
  array['WH-DEAD-LETTER attempt:5 dead_letter 5'], 'W: SF-11 yields exactly one WH-DEAD-LETTER alert (current state only)');
select is((select (v->>'created')::int from res where label = 'w3'), 1, 'W: created 1');
-- Replayed by a finance holder and dead-lettered again at attempt 6: a new episode, a new alert.
select is(pg_temp.svc(format($s$select to_jsonb(public.money_replay_event('evt_o2_sf11', %L, 'Synthetic replay'))$s$, pg_temp.u(6))), '"failed"'::jsonb,
  'W: SF-11 replayed by a finance holder: the attempt fails again');
select is((select status || '/' || attempt_count from public.money_webhook_events where event_id = 'evt_o2_sf11'), 'dead_letter/6', 'W: and dead-letters again at 6');
insert into res values ('w4', pg_temp.check(1));
select is((select array_agg(episode order by episode) from private.operations_alerts where subject_ref = 'evt_o2_sf11'), array['attempt:5','attempt:6'],
  'W: the re-dead-letter at a higher count is a new alert');
-- The limit, with F-3: episodes already alerted never consume it. Normalized to 1..500.
insert into public.money_webhook_events(event_id,event_type,payload,status,attempt_count,received_at)
 select 'evt_o2_l'||n, 'checkout_expired', '{}', 'failed', 2, now() - interval '1 hour' + n * interval '1 minute' from generate_series(1,3) n;
insert into res values ('l1', pg_temp.check(1, 1));
select is((select v - 'evaluated_at' from res where label = 'l1'),
  jsonb_build_object('listed', current_setting('t.wh0')::int + 7, 'created', 1, 'already_alerted', current_setting('t.wh0')::int + 4, 'over_limit', 2, 'excluded', current_setting('t.excluded0')::int),
  'W: limit 1: one alert, oldest first; alerted episodes are not counted against the limit');
select is((select array_agg(subject_ref order by subject_ref) from private.operations_alerts where subject_ref like 'evt\_o2\_l%'), array['evt_o2_l1'], 'W: the oldest of the three');
insert into res values ('l0', pg_temp.check(1, 0));
select is((select (v->>'created')::int || '/' || (v->>'over_limit')::int from res where label = 'l0'), '1/1', 'W: limit 0 is normalized to 1');
insert into res values ('ln', pg_temp.check(1, null));
select is((select (v->>'created')::int || '/' || (v->>'over_limit')::int from res where label = 'ln'), '1/0', 'W: no limit is the default (200)');
-- W-S after the event changes: the list still shows the at-check snapshot and no current status.
update public.money_webhook_events set status = 'processed', attempt_count = 4, processed_at = now() where event_id = 'evt_o2_f2';
select is((select i->'at_check' from jsonb_array_elements(pg_temp.list(1, 'all')->'items') i where i->>'subject_ref' = 'evt_o2_f2'),
  jsonb_build_object('event_type', 'checkout_expired', 'status', 'failed', 'attempt_count', 2, 'received_at', (select event_received_at from private.operations_alerts where subject_ref = 'evt_o2_f2'),
    'checked_at', (select created_at from private.operations_alerts where subject_ref = 'evt_o2_f2')),
  'W-S: after the event is processed, the list still returns the at-check snapshot');
select is((select array_agg(k order by k) from jsonb_array_elements(pg_temp.list(1, 'all')->'items') i, jsonb_object_keys(i) k where i->>'subject_ref' = 'evt_o2_f2'),
  array['acknowledgement','at_check','created_at','due_at','expires_at','generation','id','kind','queue','request_id','rule','source','subject_kind','subject_ref'],
  'W-S: no current-status key in a webhook item');
select is((select (i->'subject_kind') from jsonb_array_elements(pg_temp.list(1, 'all')->'items') i where i->>'subject_ref' = 'evt_o2_f2'), 'null'::jsonb,
  'W-S: the event type is given only inside at_check');

-- ================================================================================================
-- K  Acknowledgement (R-8, C-6). Reading records nothing.
select set_config('t.k_a', pg_temp.alert_id('T-8', pg_temp.t(2)::text)::text, true);
select set_config('t.k_b', pg_temp.alert_id('T-8', pg_temp.t(3)::text)::text, true);
select set_config('t.k_c', pg_temp.alert_id('WH-REPEATED', 'evt_o2_an')::text, true);
select set_config('t.read0', pg_temp.counts()::text, true);
select pg_temp.status(1), pg_temp.list(1), pg_temp.list(1, 'all'), pg_temp.status(2) from generate_series(1,3);
select is(pg_temp.changed(current_setting('t.read0')::jsonb), '{}'::text[], 'K: status and list called three times write nothing (no read marker)');
select set_config('t.k0', pg_temp.counts()::text, true);
insert into res values ('ack1', pg_temp.ack(1, current_setting('t.k_a')::bigint, pg_temp.key(10)));
select is((select v - 'acknowledged_at' from res where label = 'ack1'),
  jsonb_build_object('alert_id', current_setting('t.k_a')::bigint, 'state', 'acknowledged', 'by_you', true, 'replayed', false, 'already_acknowledged', false),
  'K: the first acknowledgement');
select is(pg_temp.changed(current_setting('t.k0')::jsonb), array['private.operations_alert_acknowledgements'], 'N: an acknowledgement writes only its own row');
select is((select actor || ' ' || (acknowledged_at = (select (v->>'acknowledged_at')::timestamptz from res where label = 'ack1')) from private.operations_alert_acknowledgements
    where alert_id = current_setting('t.k_a')::bigint), pg_temp.u(1) || ' true', 'K: who and when (database clock) are recorded');
select ok((select acknowledged_at between now() and clock_timestamp() from private.operations_alert_acknowledgements where alert_id = current_setting('t.k_a')::bigint),
  'K: acknowledged_at is taken during the call');
select is(pg_temp.ack(1, current_setting('t.k_a')::bigint, pg_temp.key(10)), (select v || '{"replayed":true}'::jsonb from res where label = 'ack1'),
  'K: the same key again: the stored acknowledgement, replayed');
select is(pg_temp.ack(1, current_setting('t.k_a')::bigint, pg_temp.key(11)), (select v || '{"replayed":true,"already_acknowledged":true}'::jsonb from res where label = 'ack1'),
  'K: a different key: the existing acknowledgement, already_acknowledged');
select is((select count(*)::int from private.operations_alert_acknowledgements where alert_id = current_setting('t.k_a')::bigint), 1, 'K: still one row');
select is(pg_temp.ack_err(1, current_setting('t.k_b')::bigint, pg_temp.key(10)), '22023: Acknowledgement key already used for another alert', 'K: a key used on A presented for B: 22023');
select is((select count(*)::int from private.operations_alert_acknowledgements where alert_id = current_setting('t.k_b')::bigint), 0, 'K: B is not acknowledged');
select is(pg_temp.ack(1, current_setting('t.k_b')::bigint, pg_temp.key(12))->>'replayed', 'false', 'K: B acknowledged with its own key');
select is(pg_temp.ack_err(1, current_setting('t.k_b')::bigint, pg_temp.key(10)), '22023: Acknowledgement key already used for another alert', 'K: A''s key for B: 22023 even when B is already acknowledged');
select is(pg_temp.ack_err(1, 999999999, pg_temp.key(13)), 'P0002: No such alert is shown', 'K: an unknown alert: P0002');
select is(pg_temp.ack_err(1, null, pg_temp.key(13)), '22023: An alert and an acknowledgement key are required', 'K: no alert id: 22023');
select is(pg_temp.ack_err(1, current_setting('t.k_c')::bigint, null), '22023: An alert and an acknowledgement key are required', 'K: no key: 22023');
select is(pg_temp.ack_err(3, current_setting('t.k_c')::bigint, pg_temp.key(14)), '42501: Only admins can acknowledge alerts', 'K: a homeowner: 42501');
select is((select count(*)::int from private.operations_alert_acknowledgements where ack_key in (pg_temp.key(11), pg_temp.key(13), pg_temp.key(14))), 0, 'K: no refused call wrote a row');
select is((select jsonb_build_object('acknowledged', (i->'acknowledgement') - 'acknowledged_at') from jsonb_array_elements(pg_temp.list(1, 'acknowledged')->'items') i where (i->>'id')::bigint = current_setting('t.k_a')::bigint),
  '{"acknowledged":{"by_you":true}}'::jsonb, 'K: the list shows the acknowledgement as yours');
select is(current_setting('t.k_a')::bigint = any(pg_temp.ids(1, 'open')), false, 'K: an acknowledged alert is no longer open');
select is((pg_temp.status(1)->>'open_count')::int, pg_temp.live_open(), 'K: open_count excludes acknowledged alerts');
select is(pg_temp.owner_err(format('update private.operations_alert_acknowledgements set actor = %L where alert_id = %s', pg_temp.u(2), current_setting('t.k_a'))),
  '55000: Operator alert records are append-only', 'C-5: an acknowledgement cannot be changed');
select is(pg_temp.owner_err(format('delete from private.operations_alert_acknowledgements where alert_id = %s', current_setting('t.k_a'))),
  '55000: Operator alert records are not deleted in this release; a reviewed purge is required', 'C-5: or deleted (un-acknowledged)');
select is(pg_temp.owner_err(format('update private.operations_alerts set event_status = null where id = %s', current_setting('t.k_c'))),
  '55000: Operator alert records are append-only', 'C-5: an alert cannot be changed');
select is(pg_temp.owner_err(format('delete from private.operations_alerts where id = %s', current_setting('t.k_c'))),
  '55000: Operator alert records are not deleted in this release; a reviewed purge is required', 'C-5: or deleted');
select is(pg_temp.owner_err('delete from private.operations_alert_recipient_history'),
  '55000: Operator alert records are not deleted in this release; a reviewed purge is required', 'C-5: recipient history cannot be deleted');
select is(pg_temp.owner_err('update private.operations_alert_recipient_history set set_by_db_role = ''x'''), '55000: Operator alert records are append-only', 'C-5: or changed');
-- C-6  Row shapes.
select is(pg_temp.owner_err($$insert into private.operations_alerts(rule_id,source,queue,item_kind,subject_ref,due_at,observation_id,run_id,episode,attempt_count)
  values ('T-5','sla_observation','fulfillment','confirmation_overdue','x',now(),1,gen_random_uuid(),'e',2)$$) like '23514:%operations_alerts_sla_shape%', true, 'C-6: an SLA row with a webhook column is refused');
select is(pg_temp.owner_err($$insert into private.operations_alerts(rule_id,source,queue,item_kind,subject_ref,subject_kind,event_status,attempt_count,episode)
  values ('WH-REPEATED','webhook_check','finance','webhook_repeated_failure','evt_x','checkout_expired','failed',2,'repeated')$$) like '23514:%operations_alerts_webhook_shape%', true,
  'C-6: a webhook row missing a snapshot column (received time) is refused');
select is(pg_temp.owner_err($$insert into private.operations_alerts(rule_id,source,queue,item_kind,subject_ref,subject_kind,event_status,attempt_count,event_received_at,episode)
  values ('WH-REPEATED','webhook_check','finance','webhook_repeated_failure','evt_x','checkout_expired','failed',1,now(),'repeated')$$) like '23514:%operations_alerts_webhook_shape%', true,
  'C-6: WH-REPEATED at one attempt is refused by the table too');
select is(pg_temp.owner_err($$insert into private.operations_alerts(rule_id,source,queue,item_kind,subject_ref,episode,request_id)
  values ('TEST','test','none','test_alert','hq-6','e',gen_random_uuid())$$) like '23514:%operations_alerts_test_shape%', true, 'C-6: a TEST row with an optional column is refused');
select is(pg_temp.owner_err($$insert into private.operations_alerts(rule_id,source,queue,item_kind,subject_ref,episode)
  values ('T-10','sla_observation','offer_terms','unanswered','x','e')$$) like '23514:%operations_alerts_kind_check%', true, 'C-6: no T-10 alert can exist');

-- ================================================================================================
-- K-R  Recipient change (C-2, Codex condition 3). The old recipient's acknowledgement is refused; old
-- alerts move to the new recipient; old acknowledgements keep their actor.
select set_config('t.hist_c', (select count(*) from private.operations_alert_recipient_history)::text, true);
select is(private.operations_alert_set_recipient('o2-admin-c@example.invalid'), true, 'K-R: the owner changes the recipient');
select is((select count(*)::int from private.operations_alert_recipient_history), current_setting('t.hist_c')::int + 1, 'K-R: one more history row');
select is((select h.set_at = r.set_at and h.set_at > (select max(acknowledged_at) from private.operations_alert_acknowledgements)
    from private.operations_alert_recipient r, private.operations_alert_recipient_history h where h.user_id = pg_temp.u(5)), true,
  'K-R: the change time equals the singleton''s and follows every earlier acknowledgement');
select is(pg_temp.ack_err(1, current_setting('t.k_c')::bigint, pg_temp.key(20)), '42501: Only the alert recipient can acknowledge alerts', 'K-R: the old recipient is refused');
select is((select count(*)::int from private.operations_alert_acknowledgements where ack_key = pg_temp.key(20)), 0, 'K-R: and nothing is written');
select is(pg_temp.status(1), '{"recipient_configured":true,"is_recipient":false}'::jsonb, 'K-R: the old recipient now gets the non-recipient status');
select is(pg_temp.ids(5, 'all'), pg_temp.live_ids(), 'K-R: the new recipient lists every live alert, old ones included');
select is((select (i->'acknowledgement'->>'by_you')::boolean from jsonb_array_elements(pg_temp.list(5, 'acknowledged')->'items') i where (i->>'id')::bigint = current_setting('t.k_a')::bigint),
  false, 'K-R: an old acknowledgement is shown as another account''s');
select is((select actor from private.operations_alert_acknowledgements where alert_id = current_setting('t.k_a')::bigint), pg_temp.u(1), 'K-R: and keeps its actor');
select is(pg_temp.ack(5, current_setting('t.k_c')::bigint, pg_temp.key(21))->>'by_you', 'true', 'K-R: the new recipient acknowledges');
-- Tenure invariant: each acknowledgement lies within its actor's tenure in the recipient history.
create function pg_temp.tenure_ok() returns boolean language sql as $$
  select not exists(select 1 from private.operations_alert_acknowledgements k where not exists(
    select 1 from private.operations_alert_recipient_history h
     where h.user_id = k.actor and h.set_at <= k.acknowledged_at
       and not exists(select 1 from private.operations_alert_recipient_history h2 where h2.set_at > h.set_at and h2.set_at <= k.acknowledged_at))) $$;
select ok(pg_temp.tenure_ok(), 'K-R: every acknowledgement lies within its actor''s tenure');

-- ================================================================================================
-- R  Readback and logical expiry (E-1..E-3), as the recipient C.
select is((select array_agg((i->>'id')::bigint) from jsonb_array_elements(pg_temp.list(5, 'all')->'items') i),
  (select (array_agg(x order by x desc))[1:200] from unnest(pg_temp.live_ids()) x), 'R-1: newest first, at most 200 per page');
select is((select jsonb_array_length(v->'items') || ' ' || ((v->>'next_before_id')::bigint = (select (array_agg(x order by x desc))[2] from unnest(pg_temp.live_ids()) x))
    from (select pg_temp.call(5, $$select public.admin_operations_alerts('all', null, 2)$$) v) x), '2 true', 'R-1: a page of 2 with its keyset');
select is((select array_agg((i->>'id')::bigint) from jsonb_array_elements(pg_temp.call(5, format($$select public.admin_operations_alerts('all', %s, 2)$$,
    (select (array_agg(x order by x desc))[2] from unnest(pg_temp.live_ids()) x)))->'items') i),
  (select (array_agg(x order by x desc))[3:4] from unnest(pg_temp.live_ids()) x), 'R-1: the next page follows it');
select is(pg_temp.err(5, $$select public.admin_operations_alerts('read')$$), '22023: Unknown alert state', 'R-1: an unknown state is refused');
select is(pg_temp.ids(5, 'open') || pg_temp.ids(5, 'acknowledged') <@ pg_temp.ids(5, 'all') and cardinality(pg_temp.ids(5, 'open')) + cardinality(pg_temp.ids(5, 'acknowledged')) = cardinality(pg_temp.ids(5, 'all')),
  true, 'R-1: open and acknowledged partition all');
select is((select count(*)::int from jsonb_array_elements(pg_temp.list(5, 'all')->'items') i, jsonb_object_keys(i) k
    where k not in ('acknowledgement','at_check','created_at','due_at','expires_at','generation','id','kind','queue','request_id','rule','source','subject_kind','subject_ref')), 0,
  'R-2: items carry content fields only (no payload, error, amount, name or email key)');
select is((select count(*)::int from jsonb_array_elements(pg_temp.list(5, 'all')->'items') i
    where (i->>'expires_at')::timestamptz <> (i->>'created_at')::timestamptz + interval '90 days'), 0, 'R-2: expires_at is 90 days after creation (logical expiry)');
-- R-4  Past the cutoff: absent from every list state and from open_count, P0002 on acknowledgement and
-- on the retry of an earlier acknowledgement.
select set_config('t.x_open', pg_temp.alert_id('T-5', pg_temp.r(2)::text)::text, true);
select set_config('t.x_ack', current_setting('t.k_b'), true);
select set_config('t.open_before', (pg_temp.status(5)->>'open_count'), true);
select pg_temp.expire_alert(current_setting('t.x_open')::bigint);
select pg_temp.expire_alert(current_setting('t.x_ack')::bigint);
select is(current_setting('t.x_open')::bigint = any(pg_temp.ids(5, 'open') || pg_temp.ids(5, 'all')) or current_setting('t.x_ack')::bigint = any(pg_temp.ids(5, 'acknowledged') || pg_temp.ids(5, 'all')),
  false, 'R-4: expired alerts are absent from the list in every state');
select is((pg_temp.status(5)->>'open_count')::int, current_setting('t.open_before')::int - 1, 'R-4: and from open_count (an unacknowledged alert expires too, E-2)');
select is(pg_temp.ack_err(5, current_setting('t.x_open')::bigint, pg_temp.key(30)), 'P0002: No such alert is shown', 'R-4: an expired alert cannot be acknowledged');
select is(pg_temp.ack_err(1, current_setting('t.x_ack')::bigint, pg_temp.key(12)), '42501: Only the alert recipient can acknowledge alerts', 'R-4: (the old recipient is refused first)');
select is(pg_temp.ack_err(5, current_setting('t.x_ack')::bigint, pg_temp.key(12)), 'P0002: No such alert is shown', 'R-4: the retry of an expired, acknowledged alert''s key: P0002');
select is(pg_temp.ack_err(5, current_setting('t.x_open')::bigint, pg_temp.key(12)), '22023: Acknowledgement key already used for another alert', 'R-4: that key stays bound to its alert after expiry');
select is((select count(*)::int from private.operations_alerts where id in (current_setting('t.x_open')::bigint, current_setting('t.x_ack')::bigint)), 2,
  'R-4: expiry hides; the rows stay stored (no physical deletion)');
-- The retry of the new recipient's own acknowledgement after expiry.
select pg_temp.expire_alert(current_setting('t.k_c')::bigint);
select is(pg_temp.ack_err(5, current_setting('t.k_c')::bigint, pg_temp.key(21)), 'P0002: No such alert is shown', 'R-4: the retry of an acknowledgement made before expiry: P0002');
-- R-5  One fixture straddling the cutoff: listed ids, open_count and acknowledgeable ids are one set.
select private.operations_alert_send_test(pg_temp.key(50)), private.operations_alert_send_test(pg_temp.key(51)), private.operations_alert_send_test(pg_temp.key(52));
select pg_temp.backdate(format($b$update private.operations_alerts set created_at = now() - interval '7776000 seconds' + d
  from (values (%L, interval '-1 microsecond'), (%L, interval '0'), (%L, interval '1 microsecond')) v(e, d) where episode = v.e$b$, pg_temp.key(50), pg_temp.key(51), pg_temp.key(52)));
create function pg_temp.ackable(n int) returns bigint[] language sql as $$
  select coalesce(array_agg(a.id order by a.id), '{}') from private.operations_alerts a
  where not exists(select 1 from private.operations_alert_acknowledgements k where k.alert_id = a.id)
    and pg_temp.isolated(format('select to_jsonb(pg_temp.ack_err(%s, %s, gen_random_uuid()))', n, a.id)) = '"ok"' $$;
select is(pg_temp.ids(5, 'open'), pg_temp.ackable(5), 'R-5: the open list and the acknowledgeable set are the same ids');
select is((pg_temp.status(5)->>'open_count')::int, cardinality(pg_temp.ids(5, 'open')), 'R-5: and open_count is their number');
select is((select array_agg(episode order by episode) from private.operations_alerts a where a.rule_id = 'TEST' and a.episode like 'f7a2a000-%' and a.id = any(pg_temp.ids(5, 'open'))),
  array[pg_temp.key(51)::text, pg_temp.key(52)::text], 'R-5: at the cutoff exactly: live; 1 µs before it: expired');
-- R-3  Undecided retention (null row): every alert is live on every path (rolled back).
select is(pg_temp.isolated_after('update private.operations_alert_retention set retention = null',
    $$select jsonb_build_object('listed', cardinality(pg_temp.ids(5, 'all')), 'open', (pg_temp.status(5)->>'open_count')::int,
      'ackable', cardinality(pg_temp.ackable(5)))$$),
  (select jsonb_build_object('listed', count(*), 'open', count(*) filter (where k.alert_id is null), 'ackable', count(*) filter (where k.alert_id is null))
     from private.operations_alerts a left join private.operations_alert_acknowledgements k on k.alert_id = a.id),
  'R-3: undecided retention (null row): every stored alert, expired ones included, is listed, counted and acknowledgeable');

-- ================================================================================================
-- D  Deduplication after expiry (E-4 a) and after physical deletion (E-6 a), webhook producer.
select set_config('t.d_an', pg_temp.alert_id('WH-REPEATED', 'evt_o2_an')::text, true);
select is(current_setting('t.d_an')::bigint, current_setting('t.k_c')::bigint, 'D: (evt_o2_an''s alert is the one expired above)');
insert into res values ('d1', pg_temp.check(5));
select is((select generation from private.operations_alerts where subject_ref = 'evt_o2_an' order by generation desc limit 1), 2::smallint,
  'D: only an expired alert: the next check re-alerts as generation 2');
insert into res values ('d2', pg_temp.check(5));
select is((select count(*)::int from private.operations_alerts where subject_ref = 'evt_o2_an'), 2, 'D: once: a further check finds the live generation 2');
select is((select (v->>'created')::int from res where label = 'd2'), 0, 'D: created 0');
-- A live alert: the producer writes nothing (evt_o2_d5 is live).
select is((select count(*)::int from private.operations_alerts where subject_ref = 'evt_o2_d5'), 1, 'D: a live alert blocks its episode');
-- Physical deletion, simulated as the owner with the guard off (acknowledgement first, then every
-- generation): the deleted key no longer exists, so the next check creates generation 1 again.
select pg_temp.backdate($b$delete from private.operations_alert_acknowledgements where alert_id in (select id from private.operations_alerts where subject_ref = 'evt_o2_an');
  delete from private.operations_alerts where subject_ref = 'evt_o2_an'$b$);
insert into res values ('d3', pg_temp.check(5));
select is((select array_agg(generation) from private.operations_alerts where subject_ref = 'evt_o2_an'), array[1::smallint], 'D: after deletion, generation 1 again (no tombstone)');
-- Deletion of an older generation only: the next generation follows the remaining one.
select pg_temp.expire_alert(pg_temp.alert_id('WH-DEAD-LETTER', 'evt_o2_d5', 'attempt:5'));
insert into res values ('d4', pg_temp.check(5));
select pg_temp.backdate($b$delete from private.operations_alerts where subject_ref = 'evt_o2_d5' and generation = 1$b$);
select pg_temp.expire_alert(pg_temp.alert_id('WH-DEAD-LETTER', 'evt_o2_d5', 'attempt:5', 2));
insert into res values ('d5', pg_temp.check(5));
select is((select array_agg(generation order by generation) from private.operations_alerts where subject_ref = 'evt_o2_d5'), array[2::smallint, 3::smallint],
  'D: with generation 1 deleted and 2 expired, the re-alert is generation 3');

-- S-8  SLA re-alerting is limited (E-4): it happens only when the observation is newly inserted again,
-- i.e. after the 7.5F purge and a re-observation. No FK links the two, so either can go first.
-- (a) An expired SLA alert whose observation is still stored never re-alerts on its own.
select set_config('t.s8', pg_temp.r(3)::text, true);
select pg_temp.expire_alert(pg_temp.alert_id('T-5', pg_temp.r(3)::text));
insert into res values ('k8', pg_temp.scan(2, pg_temp.k(now(), 8)));
select is((select count(*)::int from private.operations_alerts where subject_ref = pg_temp.r(3)::text), 1, 'S-8: an expired SLA alert with its observation stored: no re-alert');
-- (b) The observation expires and is purged by the 7.5F purge (no FK blocks it); a later scan
-- re-observes it; the alert is expired too: generation 2.
select pg_temp.backdate(format($b$update private.operations_sla_observations set due_at = now() - interval '92 days', evaluated_at = now() - interval '91 days', observed_at = now() - interval '91 days'
  where rule_id = 'T-5' and subject_id = %L$b$, pg_temp.r(3)));
select is((pg_temp.call(2, 'select public.admin_purge_sla_records(1000)')->'deleted_logical'->>'observations')::int >= 1, true, 'S-8: the 7.5F purge deletes the expired observation');
insert into purged select observation_id from private.operations_alerts where subject_ref = pg_temp.r(3)::text;
select is((select count(*)::int from private.operations_sla_observations where rule_id = 'T-5' and subject_id = pg_temp.r(3)), 0, 'S-8: the observation is gone');
select is((select count(*)::int from private.operations_alerts where subject_ref = pg_temp.r(3)::text), 1, 'S-8: its alert remains stored (expiry is logical)');
insert into res values ('k9', pg_temp.scan(2, pg_temp.k(now(), 10)));
select is((select array_agg(generation order by generation) from private.operations_alerts where subject_ref = pg_temp.r(3)::text), array[1::smallint, 2::smallint],
  'S-8: re-observed after the purge: generation 2');
-- (c) The observation purged and re-observed while its alert is still live (t2's, acknowledged): no new alert.
select pg_temp.backdate(format($b$update private.operations_sla_observations set due_at = now() - interval '92 days', evaluated_at = now() - interval '91 days', observed_at = now() - interval '91 days'
  where rule_id = 'T-8' and subject_id = %L$b$, pg_temp.t(2)));
insert into purged select observation_id from private.operations_alerts where subject_ref = pg_temp.t(2)::text;
select is((pg_temp.call(2, 'select public.admin_purge_sla_records(1000)')->'deleted_logical'->>'observations')::int >= 1, true, 'S-8: the T-8 observation is purged');
insert into res values ('k11', pg_temp.scan(2, pg_temp.k(now(), 11)));
select is((select count(*)::int from private.operations_sla_observations where rule_id = 'T-8' and subject_id = pg_temp.t(2) and run_id = pg_temp.k(now(), 11)), 1, 'S-8: re-observed');
select is((select count(*)::int from private.operations_alerts where subject_ref = pg_temp.t(2)::text), 1, 'S-8: its alert was still live: no new alert');
select ok(pg_temp.invariant(), 'S-7: the invariant, allowing for purged observations');

-- ================================================================================================
-- T  HQ-6 test alert (W-5, C-4): database owner only, keyed.
select is((select bool_or(has_function_privilege(r, 'private.operations_alert_send_test(uuid)', 'execute')) from unnest(array['authenticated','anon','service_role']) r),
  false, 'T: no client role can execute the test alert');
select is(pg_temp.owner_err('select private.operations_alert_send_test(null)'), '22023: A test key is required', 'T: a null key is refused');
select set_config('t.t0', pg_temp.counts()::text, true);
select is(private.operations_alert_send_test(pg_temp.key(60)), '{"created":true,"replayed":false,"live":true}'::jsonb, 'T: the first call creates the test alert');
select is(private.operations_alert_send_test(pg_temp.key(60)), '{"created":false,"replayed":true,"live":true}'::jsonb, 'T: the same key again: replayed');
select is((select count(*)::int from private.operations_alerts where rule_id = 'TEST' and episode = pg_temp.key(60)::text), 1, 'T: still one row');
select is(private.operations_alert_send_test(pg_temp.key(61))->>'created', 'true', 'T: a different key is a second test alert');
select is(pg_temp.changed(current_setting('t.t0')::jsonb), array['private.operations_alerts'], 'T: it writes nothing outside the alert table');
select is((select jsonb_build_object('rule', i->>'rule', 'source', i->>'source', 'subject_ref', i->>'subject_ref', 'at_check', i->'at_check')
    from jsonb_array_elements(pg_temp.list(5)->'items') i where (i->>'id')::bigint = pg_temp.alert_id('TEST', 'hq-6', pg_temp.key(60)::text)),
  '{"rule":"TEST","source":"test","subject_ref":"hq-6","at_check":null}'::jsonb, 'T: it lists like any alert');
select is(pg_temp.ack(5, pg_temp.alert_id('TEST', 'hq-6', pg_temp.key(60)::text), pg_temp.key(62))->>'state', 'acknowledged', 'T: and is acknowledged like any alert');
select pg_temp.expire_alert(pg_temp.alert_id('TEST', 'hq-6', pg_temp.key(61)::text));
select is(private.operations_alert_send_test(pg_temp.key(61)), '{"created":false,"replayed":true,"live":false}'::jsonb, 'T: a replay of an expired test key reports it not live and writes nothing');

-- ================================================================================================
-- N  No business state, no communication, no client grant beyond authenticated.
select is((select count(*)::int from pg_proc p where p.oid in (select pg_temp.o2_functions())
    and (has_function_privilege('service_role', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))), 0, 'N: no service_role or anon execute');

-- ================================================================================================
-- Z  Unchanged surfaces. The fingerprint list is copied from scripts/promotion-money-fingerprint.sql.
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
select is((select array_agg(p.oid::regprocedure::text || '=' || md5(pg_get_functiondef(p.oid)) order by p.oid::regprocedure::text)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where (n.nspname, p.proname) in (('public','admin_detect_sla_breaches'),('public','money_process_event'),('public','money_process_payment_event'),
    ('public','money_replay_event'),('public','money_exclude_event'),('public','money_receive_event'),('public','money_finance_reconciliation'),
    ('public','admin_operations_summary'),('public','admin_quote_queue'),('public','admin_fulfillment_queue'),('public','admin_support_queue'),
    ('public','admin_offer_terms_queue'),('public','run_lifecycle_batch'),('public','admin_purge_sla_records'),('public','admin_sla_observations'))),
  array['admin_detect_sla_breaches(uuid,integer)=8556973a4224090772e873997320367a','admin_fulfillment_queue()=d3e94c1f6a6963be9c52184a3615f786',
    'admin_offer_terms_queue()=6d3fa5f539f35cbb599222e387db4f5a','admin_operations_summary()=5d98e8493d8ccbf6bbd561f3db003710',
    'admin_purge_sla_records(integer)=94218deabea843502cd99dcd3aa2aea7','admin_quote_queue()=b56a6dc01644b2c1817da38729da5c08',
    'admin_sla_observations(text,bigint,integer)=6e1a427cd4542ced29b60821bbf41f96','admin_support_queue(boolean)=c426ab1ab2dd1c79db02168e6e3fb752',
    'money_exclude_event(text,uuid,uuid,text,text)=35fd21d1e0b0a68183ba9c4a23789ac9','money_finance_reconciliation()=970355af439541043ecb22f526f1f38b',
    'money_process_event(text)=a8ee1625f97740f9adfa0719dc9041f1','money_process_payment_event(text)=bd646edcd981068174acf300c5915f6c',
    'money_receive_event(text,text,jsonb)=697f6804858922691a57a8e260662a7b','money_replay_event(text,uuid,text)=be1d24d1a5a0d66769497bd4536683ce',
    'run_lifecycle_batch(uuid,uuid)=82818770ffd0ba38d53a2066df181877'],
  'Z: the webhook and money functions, the queue readers, the overview summary, the detector, the purge and the batch are unchanged');
-- Triggers, policies and ACLs on every public.money_* table, as one value (O2-M would add a trigger here).
-- TRACE-172 b (20261220001000) changed money_process_event above and this value: one trigger
-- (plan_attempt_guard) and one table with no policy and no API grant (money_plan_checkouts). The
-- revisit is docs/agent/PLAN-CHECKOUT-LOCK-ORDER.md.
-- TRACE-178 (20261222001000) changed this value again: one trigger on money_obligations
-- (plan_ready_queue_obligation), which only queues a plan-ready check while the plan_checkout gate
-- is open and writes to no money table. No policy or grant changed.
-- TRACE-185 (20261228001000) changed this value again: one trigger on money_checkout_attempts
-- (plan_ready_queue_attempt), which does the same and nothing else when a service's own checkout
-- stops being open. No policy or grant changed.
select is(md5(coalesce((select string_agg(tgrelid::regclass || ' ' || tgname || ' ' || pg_get_triggerdef(t.oid), E'\n' order by tgrelid::regclass::text, tgname) from pg_trigger t join pg_class c on c.oid = t.tgrelid
    where not t.tgisinternal and c.relnamespace = 'public'::regnamespace and c.relname like 'money\_%'), '') || '|' ||
  coalesce((select string_agg(polrelid::regclass || ' ' || polname, E'\n' order by polrelid::regclass::text, polname) from pg_policy p join pg_class c on c.oid = p.polrelid
    where c.relnamespace = 'public'::regnamespace and c.relname like 'money\_%'), '') || '|' ||
  coalesce((select string_agg(relname || ' ' || coalesce(relacl::text, ''), E'\n' order by relname) from pg_class
    where relnamespace = 'public'::regnamespace and relname like 'money\_%' and relkind = 'r'), '')),
  'd406a7054b16e358668bb289f82bc37b', 'Z: no trigger, policy or grant is added to any money table');
select is((select count(*)::int from pg_trigger t join pg_class c on c.oid = t.tgrelid where not t.tgisinternal and c.relnamespace = 'private'::regnamespace
    and c.relname like 'operations\_sla\_%' and t.tgfoid <> 'private.operations_sla_guard()'::regprocedure), 1,
  'Z: the only trigger added to a 7.5F table is the alert producer');

select * from finish();
rollback;
