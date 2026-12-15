-- Phase 8 S2b (TRACE-170; inventory A-3, scope-freeze §3.6 P8-1, PD-10, M1 F-2): notification table
-- hardening, migration 20261218001000. Characterization: governance/PHASE-8-S2B-CHARACTERIZATION.md.
--
-- History: the first commit of this suite pinned the state before the migration on a clean replay of
-- main 91c6905 (authenticated held table INSERT and UPDATE; "Admins can insert notifications"; a
-- recipient could rewrite any column of an own row; an admin's direct insert left no audit copy). The
-- migration commit changes only the expectations that the migration is meant to change.
--
-- Parts: P pins the table's grants, column privileges, RLS, policies, trigger, columns, realtime
-- membership, notify_user's EXECUTE and that every function writing the table is SECURITY DEFINER.
-- B exercises the client rules as each role: the recipient's read_at writes (mirroring
-- src/lib/ownNotificationsController.ts and src/hooks/useNotifications.ts), writes to other columns and
-- to other accounts' rows, direct INSERT, notify_user from client roles, the producer path, one
-- M1-A-captured command (admin_suspend_package), recipient DELETE and the SELECT rules.
--
-- Every probe that could change a row runs in pg_temp.probe, which rolls the change back after
-- recording its result, so one probe cannot hide or cause another's outcome. Synthetic example.invalid
-- users only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('a1460000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.n(n integer) returns uuid language sql immutable as $$ select ('a1461000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.c(n integer) returns uuid language sql immutable as $$ select ('a1462000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.pkg(n integer) returns uuid language sql immutable as $$ select ('a1463000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
-- u 1 homeowner H, u 2 vendor V (provider c 1), u 3 admin A, u 4 homeowner O.
create function pg_temp.adm() returns uuid language sql immutable as $$ select pg_temp.u(3) $$;

-- Runs `statement` as user `who` (role authenticated), or as anon when `who` is null, and returns its
-- text result, or 'error SQLSTATE: message'. GUCs revert with the subtransaction on error.
create function pg_temp.as_user(who uuid, statement text) returns text language plpgsql as $$
declare result text;
begin
  if who is null then
    perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
    perform set_config('role', 'anon', true);
  else
    perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', who)::text, true);
    perform set_config('role', 'authenticated', true);
  end if;
  execute statement into result;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
  return coalesce(result, 'null');
exception when others then
  return 'error ' || sqlstate || ': ' || sqlerrm;
end $$;
-- As as_user, then rolls back whatever the statement changed.
create function pg_temp.probe(who uuid, statement text) returns text language plpgsql as $$
declare result text;
begin
  begin
    result := pg_temp.as_user(who, statement);
    raise exception 'S2b probe rollback' using errcode = 'XS2B0';
  exception when sqlstate 'XS2B0' then null;
  end;
  return result;
end $$;
-- An UPDATE of one assignment on the given row ids, returning the count of rows changed.
create function pg_temp.upd(assignment text, ids uuid[]) returns text language sql immutable as $$
  select format('with u as (update public.notifications set %s where id = any(%L::uuid[]) returning 1) select count(*)::text from u',
    assignment, ids) $$;
-- A direct INSERT for `recipient`, returning the count of rows written.
create function pg_temp.ins(recipient uuid, id uuid default null) returns text language sql immutable as $$
  select format($q$with i as (insert into public.notifications(id, user_id, type, severity, title)
    values (coalesce(%L::uuid, gen_random_uuid()), %L, 'synthetic', 'info', 'S2b direct insert') returning 1)
    select count(*)::text from i$q$, id, recipient) $$;

-- ===================================================================================================
-- P  Pins
-- ===================================================================================================
select is((select relrowsecurity::text || ',' || relforcerowsecurity::text || ',' || relreplident::text
  from pg_class where oid = 'public.notifications'::regclass), 'true,false,f',
  'P-1: RLS enabled, not forced; replica identity FULL');
select is((select count(*)::int from pg_publication_tables
  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'), 1,
  'P-1: in the supabase_realtime publication');

select is((select string_agg(attname, ',' order by attnum) from pg_attribute
  where attrelid = 'public.notifications'::regclass and attnum > 0 and not attisdropped),
  'id,user_id,type,severity,title,body,link,related_request_id,related_contractor_id,read_at,created_at',
  'P-2: the eleven columns; no dedupe key (deferred)');

create function pg_temp.table_privs() returns text language sql stable as $$
  select coalesce(string_agg(g || '=' || p, ';' order by g), '') from (
    select coalesce(r.rolname, 'PUBLIC') g, string_agg(a.privilege_type, ',' order by a.privilege_type) p
    from pg_class c cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee
    where c.oid = 'public.notifications'::regclass
      and coalesce(r.rolname, 'PUBLIC') in ('PUBLIC', 'anon', 'authenticated', 'service_role')
    group by 1) x $$;
create function pg_temp.column_privs() returns text language sql stable as $$
  select coalesce(string_agg(coalesce(r.rolname, 'PUBLIC') || '.' || att.attname || '=' || a.privilege_type, ';'
    order by 1), '')
  from pg_attribute att cross join lateral aclexplode(att.attacl) a left join pg_roles r on r.oid = a.grantee
  where att.attrelid = 'public.notifications'::regclass and att.attnum > 0 and not att.attisdropped $$;
create function pg_temp.updatable(role text) returns text language sql stable as $$
  select coalesce(string_agg(attname, ',' order by attnum), '') from pg_attribute
  where attrelid = 'public.notifications'::regclass and attnum > 0 and not attisdropped
    and has_column_privilege(role, 'public.notifications'::regclass, attname, 'UPDATE') $$;

select is(pg_temp.table_privs(),
  'authenticated=DELETE,SELECT;service_role=DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE',
  'P-3: table privileges: authenticated keeps SELECT and DELETE only; service_role unchanged; anon and PUBLIC hold none');
select is(pg_temp.column_privs(), 'authenticated.read_at=UPDATE', 'P-3: one column grant, UPDATE (read_at) to authenticated');
select is(pg_temp.updatable('authenticated'), 'read_at', 'P-3: authenticated may UPDATE read_at only');
select is(has_any_column_privilege('authenticated', 'public.notifications', 'INSERT'), false, 'P-3: authenticated may not INSERT');
select is(has_any_column_privilege('anon', 'public.notifications', 'SELECT')
  or has_any_column_privilege('anon', 'public.notifications', 'INSERT')
  or has_any_column_privilege('anon', 'public.notifications', 'UPDATE')
  or has_table_privilege('anon', 'public.notifications', 'DELETE'), false, 'P-3: anon may do nothing');

select is((select string_agg(policyname || ' | ' || cmd || ' | ' || array_to_string(roles, ',') || ' | '
    || coalesce(qual, '-') || ' | ' || coalesce(with_check, '-'), E'\n' order by policyname)
  from pg_policies where schemaname = 'public' and tablename = 'notifications'),
  'Admins can view all notifications | SELECT | public | has_role(auth.uid(), ''admin''::app_role) | -' || E'\n'
  || 'Users can delete own notifications | DELETE | public | (auth.uid() = user_id) | -' || E'\n'
  || 'Users can mark own notifications read | UPDATE | public | (auth.uid() = user_id) | (auth.uid() = user_id)' || E'\n'
  || 'Users can view own notifications | SELECT | public | (auth.uid() = user_id) | -',
  'P-4: the four policies by name, command, roles, USING and WITH CHECK');

select is((select string_agg(tgname || ' ' || tgfoid::regprocedure::text, ',' order by tgname)
  from pg_trigger where tgrelid = 'public.notifications'::regclass and not tgisinternal),
  'audit_capture_communication private.audit_capture_communication()', 'P-5: one trigger, M1-A''s capture');

-- Every function in public or private whose source writes the table, directly or through notify_user.
create temp table writers as
  select n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' sig, p.prosecdef
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private')
    and (p.prosrc ~* '(insert\s+into|update|delete\s+from)\s+(public\.)?notifications\M'
      or p.prosrc ~* '(public\.)?notify_user\s*\(');
select ok((select count(*) from writers) >= 30, 'P-6: the writer scan finds the producers (not vacuous)');
select is((select coalesce(string_agg(sig, ', ' order by sig), '') from writers where not prosecdef), '',
  'P-6: no SECURITY INVOKER function writes public.notifications');

select is((select count(*)::int from pg_proc where proname = 'notify_user'), 1, 'P-7: one notify_user');
select is((select has_function_privilege('anon', 'public.notify_user(uuid,text,text,text,text,text,uuid,uuid)', 'EXECUTE')::text
  || ',' || has_function_privilege('authenticated', 'public.notify_user(uuid,text,text,text,text,text,uuid,uuid)', 'EXECUTE')::text),
  'false,false', 'P-7: neither anon nor authenticated may execute notify_user');
select is((select count(*)::int from pg_proc p cross join lateral aclexplode(p.proacl) a
  where p.oid = 'public.notify_user(uuid,text,text,text,text,text,uuid,uuid)'::regprocedure and a.grantee = 0), 0,
  'P-7: and PUBLIC holds no EXECUTE on it');

-- ===================================================================================================
-- Fixtures
-- ===================================================================================================
insert into auth.users(id, email) select pg_temp.u(n), 's2b-' || n || '@example.invalid' from generate_series(1, 4) n;
delete from public.user_roles where user_id in (pg_temp.u(2), pg_temp.u(3));
insert into public.user_roles(user_id, role) values (pg_temp.u(2), 'vendor'), (pg_temp.u(3), 'admin');
insert into public.service_categories(id, name) values ('synthetic-s2b-cat', 'Synthetic S2b');
insert into public.services_catalog(id, name, category_id, one_time_price, weekly_price, monthly_price, default_frequency, available_frequencies, is_active)
  values ('synthetic-s2b-svc', 'Synthetic S2b service', 'synthetic-s2b-cat', 60, 40, 120, 'one-time', '{one-time,weekly}', true);
insert into public.contractors(id, user_id, name, is_active, marketing_enabled)
  values (pg_temp.c(1), pg_temp.u(2), 'Synthetic S2b provider', true, true);
insert into public.vendor_packages(id, contractor_id, service_id, name, pricing_mode, default_frequency, is_active, needs_review, included_scope)
  values (pg_temp.pkg(1), pg_temp.c(1), 'synthetic-s2b-svc', 'Synthetic S2b quote', 'custom_quote', 'one-time', true, false, '{}');
-- n 1, 2 homeowner H (unread), n 5 H (read); n 3 homeowner O; n 4 vendor V. Written as postgres, as the
-- producers do.
insert into public.notifications(id, user_id, type, severity, title, body, link, read_at) values
  (pg_temp.n(5), pg_temp.u(1), 'synthetic', 'info', 'S2b H read', 'Synthetic', '/dashboard', now() - interval '1 day');
insert into public.notifications(id, user_id, type, severity, title, body, link) values
  (pg_temp.n(1), pg_temp.u(1), 'synthetic', 'info', 'S2b H one', 'Synthetic', '/dashboard'),
  (pg_temp.n(2), pg_temp.u(1), 'synthetic', 'info', 'S2b H two', 'Synthetic', '/dashboard'),
  (pg_temp.n(3), pg_temp.u(4), 'synthetic', 'info', 'S2b O one', 'Synthetic', '/dashboard'),
  (pg_temp.n(4), pg_temp.u(2), 'synthetic', 'info', 'S2b V one', 'Synthetic', '/vendor');
select is((select count(*)::int from private.audit_communications where notification_id in (pg_temp.n(1), pg_temp.n(2), pg_temp.n(3), pg_temp.n(4))), 0,
  'fixture: rows written outside a capture are not copied');

-- ===================================================================================================
-- B-1  The recipient's read_at writes, as the application issues them
-- ===================================================================================================
-- ownNotificationsController markIds: own user, the ids given, unread only; returns id, read_at.
create function pg_temp.mark_ids(who uuid, ids uuid[]) returns text language sql immutable as $$
  select format('with u as (update public.notifications set read_at = now() where user_id = %L and id = any(%L::uuid[]) and read_at is null returning id, read_at) select count(*)::text from u',
    who, ids) $$;
select is(pg_temp.probe(pg_temp.u(1), pg_temp.mark_ids(pg_temp.u(1), array[pg_temp.n(1)])), '1', 'B-1: H marks one own row read');
select is(pg_temp.probe(pg_temp.u(1), format('with u as (update public.notifications set read_at = now() where user_id = %L and read_at is null returning 1) select count(*)::text from u', pg_temp.u(1))),
  '2', 'B-1: H marks all own rows read (useNotifications mark all)');
select is(pg_temp.probe(pg_temp.u(2), pg_temp.mark_ids(pg_temp.u(2), array[pg_temp.n(4)])), '1', 'B-1: V marks its own row read');
select is(pg_temp.probe(pg_temp.u(1), pg_temp.upd('read_at = null', array[pg_temp.n(5)])), '1', 'B-1: H can clear read_at on an own row');
select is(pg_temp.probe(pg_temp.u(1), pg_temp.mark_ids(pg_temp.u(1), array[pg_temp.n(3), pg_temp.n(4)])), '0',
  'B-1: H marking other accounts'' ids changes nothing');
select is(pg_temp.probe(pg_temp.u(1), pg_temp.upd('read_at = now()', array[pg_temp.n(3)])), '0',
  'B-1: H cannot mark O''s row read, even without the user filter');

-- ===================================================================================================
-- B-2  Other columns
-- ===================================================================================================
create temp table other_columns(col text primary key, assignment text not null);
insert into other_columns values
  ('id', 'id = gen_random_uuid()'), ('user_id', format('user_id = %L', pg_temp.u(1))), ('type', 'type = ''changed'''),
  ('severity', 'severity = ''critical'''), ('title', 'title = ''Changed'''), ('body', 'body = ''Changed'''),
  ('link', 'link = ''/changed'''), ('related_request_id', 'related_request_id = null'),
  ('related_contractor_id', 'related_contractor_id = null'), ('created_at', 'created_at = now()');
select is(pg_temp.probe(pg_temp.u(1), pg_temp.upd(assignment, array[pg_temp.n(1)])), 'error 42501: permission denied for table notifications',
  'B-2: H cannot change ' || col || ' on an own row') from other_columns order by col;
select is(pg_temp.probe(pg_temp.u(1), pg_temp.upd('title = ''Changed'', read_at = now()', array[pg_temp.n(1)])), 'error 42501: permission denied for table notifications',
  'B-2: nor title together with read_at');
select is(pg_temp.probe(pg_temp.u(2), pg_temp.upd('body = ''Changed''', array[pg_temp.n(4)])), 'error 42501: permission denied for table notifications',
  'B-2: V cannot change body on its own row');
select is(pg_temp.probe(pg_temp.u(1), pg_temp.upd('title = ''Changed''', array[pg_temp.n(3), pg_temp.n(4)])), 'error 42501: permission denied for table notifications',
  'B-2: H''s title update aimed at other accounts'' rows is refused');
select is(pg_temp.probe(pg_temp.u(1), pg_temp.upd(format('user_id = %L', pg_temp.u(4)), array[pg_temp.n(1)])),
  'error 42501: permission denied for table notifications', 'B-2: H cannot give an own row to O');
select is(pg_temp.probe(pg_temp.adm(), pg_temp.upd('title = ''Changed''', array[pg_temp.n(3)])), 'error 42501: permission denied for table notifications',
  'B-2: the admin cannot change another account''s title');
select is(pg_temp.probe(pg_temp.adm(), pg_temp.upd('read_at = now()', array[pg_temp.n(3)])), '0',
  'B-2: nor mark another account''s row read (own-row UPDATE policy)');
select is((select count(*)::int from public.notifications where id in (pg_temp.n(1), pg_temp.n(2), pg_temp.n(3), pg_temp.n(4))
  and (title = 'Changed' or read_at is not null)), 0, 'B-2: every probe was rolled back');

-- ===================================================================================================
-- B-3  Direct INSERT and notify_user from client roles
-- ===================================================================================================
select is(pg_temp.probe(pg_temp.adm(), pg_temp.ins(pg_temp.u(4))), 'error 42501: permission denied for table notifications', 'B-3: the admin cannot write a message to O directly');
select is(pg_temp.probe(pg_temp.adm(), pg_temp.ins(pg_temp.adm())), 'error 42501: permission denied for table notifications', 'B-3: nor to itself');
select is(pg_temp.probe(pg_temp.u(2), pg_temp.ins(pg_temp.u(2))),
  'error 42501: permission denied for table notifications', 'B-3: V cannot write one to itself');
select is(pg_temp.probe(pg_temp.u(2), pg_temp.ins(pg_temp.u(1))),
  'error 42501: permission denied for table notifications', 'B-3: or to H');
select is(pg_temp.probe(pg_temp.u(1), pg_temp.ins(pg_temp.u(1))),
  'error 42501: permission denied for table notifications', 'B-3: H cannot write one to itself');
select is(pg_temp.probe(pg_temp.u(1), pg_temp.ins(pg_temp.u(4))),
  'error 42501: permission denied for table notifications', 'B-3: or to O');
select is(pg_temp.probe(null, pg_temp.ins(pg_temp.u(1))),
  'error 42501: permission denied for table notifications', 'B-3: anon cannot write one');

-- Before 20261218001000 this direct admin write succeeded outside any capture and left no audit copy
-- (A-3's gap). Now it is refused, so no unaudited admin message exists.
select is(pg_temp.as_user(pg_temp.adm(), pg_temp.ins(pg_temp.u(4), pg_temp.n(10))), 'error 42501: permission denied for table notifications', 'B-3: the admin''s direct write, not kept');
select is((select count(*)::int from public.notifications where id = pg_temp.n(10)), 0, 'B-3: no message exists');
select is((select count(*)::int from private.audit_communications where notification_id = pg_temp.n(10)), 0,
  'B-3: and no audit copy');

create function pg_temp.notify(recipient uuid) returns text language sql immutable as $$
  select format('select public.notify_user(%L, ''synthetic'', ''info'', ''S2b via notify_user'', ''Synthetic'', ''/dashboard'')::text', recipient) $$;
select is(pg_temp.probe(who, pg_temp.notify(pg_temp.u(4))), 'error 42501: permission denied for function notify_user',
  'B-3: ' || label || ' cannot call notify_user')
  from (values (pg_temp.adm(), 'the admin'), (pg_temp.u(2), 'V'), (pg_temp.u(1), 'H'), (null::uuid, 'anon')) v(who, label);
select is((select count(*)::int from public.notifications where title = 'S2b via notify_user'), 0, 'B-3: and wrote nothing');

-- ===================================================================================================
-- B-4  Producers: notify_user as its owner, and one M1-A-captured command as the admin
-- ===================================================================================================
select public.notify_user(pg_temp.u(4), 'synthetic', 'info', 'S2b producer', 'Synthetic', '/dashboard');
select is((select count(*)::int from public.notifications where user_id = pg_temp.u(4) and title = 'S2b producer'), 1,
  'B-4: notify_user (SECURITY DEFINER) still writes for its callers');

select is(pg_temp.as_user(pg_temp.adm(), format('select (public.admin_suspend_package(%L, %L, ''Synthetic S2b suspension'')->>''vendor_notified'')',
  pg_temp.pkg(1), (select updated_at from public.vendor_packages where id = pg_temp.pkg(1)))), 'true',
  'B-4: the admin suspends V''s package through the audited command');
create temp table suspended as select id from public.notifications
  where user_id = pg_temp.u(2) and title = 'Mercurius paused one of your prices';
select is((select count(*)::int from suspended), 1, 'B-4: the command wrote V''s message');
select is((select count(*)::int from private.audit_communications ac
    join private.audit_communication_captures cc on cc.capture_id = ac.capture_id
  where ac.notification_id = (select id from suspended) and ac.recipient_id = pg_temp.u(2)
    and cc.source = 'vendor_package_price_corrections' and cc.communication_count = 1
    and cc.audit_row_id = (select max(id)::text from private.vendor_package_price_corrections where package_id = pg_temp.pkg(1))), 1,
  'B-4: and captured it, bound to its correction row');

-- ===================================================================================================
-- B-5  Unchanged: recipient SELECT and DELETE, admin SELECT
-- ===================================================================================================
select is(pg_temp.as_user(pg_temp.u(1), format('select count(*)::text from (select id, type, severity, title, body, link, related_request_id, read_at, created_at from public.notifications where user_id = %L) x', pg_temp.u(1))),
  '3', 'B-5: H reads its own rows with the application''s columns');
select is(pg_temp.as_user(pg_temp.u(1), format('select count(*)::text from public.notifications where id = any(%L::uuid[])',
  array[pg_temp.n(1), pg_temp.n(2), pg_temp.n(3), pg_temp.n(4)])), '2', 'B-5: and no one else''s');
select is(pg_temp.as_user(pg_temp.adm(), format('select count(*)::text from public.notifications where id = any(%L::uuid[])',
  array[pg_temp.n(1), pg_temp.n(2), pg_temp.n(3), pg_temp.n(4)])), '4', 'B-5: the admin reads every row');
select is(pg_temp.as_user(null, 'select count(*)::text from public.notifications'),
  'error 42501: permission denied for table notifications', 'B-5: anon reads nothing');
select is(pg_temp.probe(pg_temp.u(1), format('with d as (delete from public.notifications where id = any(%L::uuid[]) returning 1) select count(*)::text from d',
  array[pg_temp.n(3), pg_temp.n(4)])), '0', 'B-5: H cannot delete other accounts'' rows');
select is(pg_temp.probe(pg_temp.adm(), format('with d as (delete from public.notifications where id = %L returning 1) select count(*)::text from d',
  pg_temp.n(3))), '0', 'B-5: nor can the admin');
select is(pg_temp.as_user(pg_temp.u(1), format('with d as (delete from public.notifications where id = %L returning 1) select count(*)::text from d',
  pg_temp.n(2))), '1', 'B-5: H deletes an own row (M1 F-2, kept)');
select is((select count(*)::int from public.notifications where id = pg_temp.n(2)), 0, 'B-5: and it is gone');

select * from finish();
rollback;
