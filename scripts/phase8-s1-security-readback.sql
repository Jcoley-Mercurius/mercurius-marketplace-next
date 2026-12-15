-- TRACE-170 (Phase 8 slice S1): read-only security readback. Record:
-- governance/PHASE-8-S1-READ-ONLY-READBACK.md (§3 R2 gives the expected values and stop conditions).
-- SELECT only, one statement, one result: (step, check, observed, expected).
--
-- What it never returns: an account id, an email address, a name, a row's content, an object path,
-- a trigger's arguments, a cron command, a secret, or a whole role/database/function setting array.
-- Admin accounts appear only as counts. Nothing here ties an attribute to one account: per-account
-- details (ordinal, address, providers, dates, MFA, recipient) are owner-only, in
-- scripts/phase8-s1-admin-identify.owner-only.sql. The admin snapshot label is a 12-hex prefix of an
-- md5 over the admin account ids; it lets the owner confirm that the owner-only read saw the same set
-- of accounts. The owner's address is compared as a SHA-256 of the lowercased DEFAULT_OWNER_EMAIL in
-- src/lib/ownerNotifications.ts; the address itself is not in this file. (OWNER_NOTIFICATION_EMAIL may
-- override that default in production; its value is not read.)
-- auth.mfa_factors is read for status only; its secret column is never selected.
-- Extension-owned functions are matched in pg_depend by catalog class and object id.
--
-- Usage (only under the owner's S1 authorization):
--   npx supabase db query --linked -o csv -f scripts/phase8-s1-security-readback.sql
-- Local check (any stack): psql ... -v ON_ERROR_STOP=1 -c 'begin read only' -f <this file> -c rollback
with
owner_hash as (select '6664171180922a9fdaf026197fde28d6174b7fed2065b977744473f31a843b0f'::text as h),
recipient as (
  select r.user_id from private.operations_alert_recipient r where r.role = 'project_owner'
),
admins as (
  select u.* from auth.users u
  where u.id in (select ur.user_id from public.user_roles ur where ur.role = 'admin')
),
-- Counts across all admin accounts; no attribute is attributed to an account.
admin_posture as (
  select
    'owner_address=' || count(*) filter (where encode(sha256(convert_to(lower(coalesce(a.email, '')), 'UTF8')), 'hex') = (select h from owner_hash))
    || '|verified_mfa=' || count(*) filter (where exists(select 1 from auth.mfa_factors f where f.user_id = a.id and f.status = 'verified'))
    || '|unconfirmed=' || count(*) filter (where a.email_confirmed_at is null)
    || '|banned=' || count(*) filter (where coalesce(a.banned_until > now(), false))
    || '|deleted=' || count(*) filter (where a.deleted_at is not null)
    || '|anonymous=' || count(*) filter (where a.is_anonymous)
    || '|sso=' || count(*) filter (where a.is_sso_user)
    || '|other_roles=' || count(*) filter (where exists(select 1 from public.user_roles ur where ur.user_id = a.id and ur.role <> 'admin'))
    || '|contractor_linked=' || count(*) filter (where exists(select 1 from public.contractors c where c.user_id = a.id))
    || '|never_signed_in=' || count(*) filter (where a.last_sign_in_at is null) as v
  from admins a
),
-- Same expressions as the owner-only script: equal label and count mean both reads saw the same admin
-- accounts. With no admin account the label is 'none' and the count 0 in both.
admin_snapshot as (
  select coalesce(left(md5('phase8-s1-admins|' || string_agg(a.id::text, ',' order by a.id::text collate "C")), 12), 'none') as label,
    count(*) as n from admins a
),
-- Database webhooks: triggers whose function is supabase_functions.http_request. Arguments hold the
-- URL and headers (possibly a key), so only the trigger, its table and one boolean are returned.
hook_triggers as (
  select t.tgrelid::regclass::text as tbl, t.tgname, encode(t.tgargs, 'escape') as args
  from pg_trigger t join pg_proc p on p.oid = t.tgfoid join pg_namespace n on n.oid = p.pronamespace
  where not t.tgisinternal and n.nspname = 'supabase_functions' and p.proname = 'http_request'
),
cron_jobs as (
  select (xpath('/row/v/text()', query_to_xml(
    'select coalesce(string_agg(jobname || '':'' || schedule || '':active='' || active::text'
    || ' || '':functions_v1='' || (position(''/functions/v1/'' in command) > 0)::text'
    || ' || '':literal_jwt='' || (command ~ ''eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+'')::text,'
    || ' '','' order by jobname collate "C"), ''none'') as v from cron.job', false, true, '')))[1]::text as v
  where to_regclass('cron.job') is not null
),
rmo as (select to_regprocedure('public.record_match_offer()') as oid),
bucket_counts as (
  select b.id, (select count(*) from storage.objects o where o.bucket_id = b.id) as objects from storage.buckets b
)
-- A-1: admin accounts (AG-1). Counts only; per-account details are owner-only.
select 'A1' as step, 'user_roles: distinct users per role' as check,
  (select string_agg(role || '=' || n, ',' order by role) from (
    select ur.role::text as role, count(distinct ur.user_id)::text as n from public.user_roles ur group by ur.role) s) as observed,
  'admin=2 (last read 2026-12-10, O2 §9.8); DEC-2026-025 model: one administrator (Josh)' as expected
union all select 'A1', 'admin accounts with no auth.users row',
  (select count(*)::text from public.user_roles ur where ur.role = 'admin' and not exists(select 1 from auth.users u where u.id = ur.user_id)), '0'
union all select 'A1', 'admin accounts: posture counts', (select v from admin_posture),
  'owner_address=1; banned, deleted, anonymous = 0; other values recorded for the owner-only AG-1 review'
union all select 'A1', 'admin snapshot label and admin count (compare with the owner-only read; do not record the label)',
  (select label || '|admins=' || n from admin_snapshot),
  'equal to the snapshot_label and admin_count the owner sees in R2b'
union all select 'A1', 'alert recipient rows | holding admin',
  (select count(*)::text from recipient) || '|' || (select count(*)::text from recipient r join public.user_roles ur on ur.user_id = r.user_id and ur.role = 'admin'),
  '1|1'
-- A-2: grant and RLS headline checks. Exact values are compared with the local baseline (record §3 R3).
union all select 'A2', 'public tables without RLS',
  coalesce((select string_agg(c.relname, ',' order by c.relname collate "C") from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity), 'none'), 'none'
union all select 'A2', 'public tables anon can read or write',
  coalesce((select string_agg(c.relname, ',' order by c.relname collate "C") from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
      and has_table_privilege('anon', c.oid, 'select,insert,update,delete')), 'none'), 'local baseline'
union all select 'A2', 'private schema: usage by anon | authenticated',
  has_schema_privilege('anon', 'private', 'usage')::text || '|' || has_schema_privilege('authenticated', 'private', 'usage')::text, 'false|false'
union all select 'A2', 'private relations anon or authenticated can read or write',
  coalesce((select string_agg(c.relname, ',' order by c.relname collate "C") from pg_class c
    where c.relnamespace = 'private'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
      and (has_table_privilege('anon', c.oid, 'select,insert,update,delete') or has_table_privilege('authenticated', c.oid, 'select,insert,update,delete'))), 'none'), 'none'
union all select 'A2', 'security definer functions (public, private) without a search_path setting',
  coalesce((select string_agg(n.nspname || '.' || p.proname, ',' order by n.nspname, p.proname collate "C") from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosecdef
      and not exists(select 1 from unnest(coalesce(p.proconfig, '{}')) c(cfg) where c.cfg like 'search\_path=%')
      and not exists(select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')), 'none'), 'local baseline'
union all select 'A2', 'public functions anon can execute (count | md5 of names)',
  (select count(*)::text || '|' || coalesce(md5(string_agg(p.oid::regprocedure::text, ',' order by p.oid::regprocedure::text collate "C")), '-')
    from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
      and not exists(select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')), 'local baseline'
union all select 'A2', 'public views without security_invoker',
  coalesce((select string_agg(c.relname, ',' order by c.relname collate "C") from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'v'
      and not coalesce(c.reloptions @> array['security_invoker=true'] or c.reloptions @> array['security_invoker=on'], false)), 'none'), 'local baseline'
union all select 'A2', 'realtime publication tables',
  coalesce((select string_agg(schemaname || '.' || tablename, ',' order by schemaname, tablename collate "C") from pg_publication_tables where pubname = 'supabase_realtime'), 'none'),
  'local baseline'
-- A-4: database paths to Edge functions (deployed state itself is R4, a Management API read).
-- The vendor-application-notify probes were retired after G3-09 undeployed it (2026-12-15 ET); the
-- webhook and cron booleans now test for /functions/v1/, which covers any Edge function.
union all select 'A4', 'database webhooks (table:trigger:calls /functions/v1/)',
  coalesce((select string_agg(tbl || ':' || tgname || ':' || (position('/functions/v1/' in args) > 0)::text, ',' order by tbl, tgname collate "C") from hook_triggers), 'none'), 'none'
union all select 'A4', 'functions (any schema) whose definition calls /functions/v1/ or net.http_',
  coalesce((select string_agg(n.nspname || '.' || p.proname, ',' order by n.nspname, p.proname collate "C") from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname not in ('pg_catalog', 'information_schema', 'net', 'supabase_functions', 'extensions', 'graphql', 'graphql_public', 'realtime', 'storage', 'auth', 'vault', 'cron', 'pgbouncer')
      and p.prokind in ('f', 'p') and (p.prosrc like '%/functions/v1/%' or p.prosrc like '%net.http\_%')), 'none'), 'local baseline'
union all select 'A4', 'cron jobs (name:schedule:active:booleans; no command text)',
  coalesce((select v from cron_jobs), 'cron not installed'), 'local baseline (expected none: scheduler not activated, PD-1)'
-- A-5: record_match_offer stays detached (P8-3).
union all select 'A5', 'public.record_match_offer() exists | security definer | md5',
  coalesce((select 'true|' || p.prosecdef::text || '|' || md5(pg_get_functiondef(p.oid)) from pg_proc p where p.oid = (select oid from rmo)), 'absent'),
  'local baseline (true|true|<md5 of the 20260729104728 definition>)'
union all select 'A5', 'triggers (any table) executing record_match_offer',
  coalesce((select string_agg(t.tgrelid::regclass::text || ':' || t.tgname || ':' || t.tgenabled::text, ',' order by t.tgname collate "C") from pg_trigger t
    where t.tgfoid = (select oid from rmo)), 'none'), 'none'
union all select 'A5', 'trg_record_match_offer present on any table',
  (select count(*)::text from pg_trigger t where t.tgname = 'trg_record_match_offer'), '0'
union all select 'A5', 'record_match_offer execute: anon | authenticated | public',
  coalesce((select has_function_privilege('anon', p.oid, 'execute')::text || '|' || has_function_privilege('authenticated', p.oid, 'execute')::text
    || '|' || coalesce(p.proacl::text like '%,=X/%' or p.proacl::text like '{=X/%' or p.proacl is null, false)::text
    from pg_proc p where p.oid = (select oid from rmo)), 'absent'), 'local baseline'
-- B-2: storage buckets. Settings and object counts only; no object name or path.
union all select 'B2', 'bucket ' || b.id || ' (public | size limit | MIME types | objects)',
  b.public::text || '|' || coalesce(b.file_size_limit::text, 'none') || '|' || coalesce(array_to_string(b.allowed_mime_types, '+'), 'none')
    || '|' || (select objects::text from bucket_counts bc where bc.id = b.id),
  case b.id
    when 'job-photos' then 'false|8388608|image/jpeg+image/png+image/webp|<count>'
    when 'vendor-documents' then 'false|10485760|application/pdf+image/jpeg+image/png+image/webp+image/heic+image/heif|<count>'
    when 'vendor-documents-quarantine' then 'false|10485760|application/pdf+image/jpeg+image/png+image/webp+image/heic+image/heif|<count>'
    when 'vendor-media' then 'false|10485760|image/jpeg+image/png+image/webp|<count>'
    when 'vendor-gallery' then 'true|none|none|<count>'
    when 'vendor-logos' then 'true|none|none|<count>'
    else 'NOT IN MIGRATIONS' end
from storage.buckets b
union all select 'B2', 'bucket ids', (select string_agg(id, ',' order by id collate "C") from storage.buckets),
  'job-photos,vendor-documents,vendor-documents-quarantine,vendor-gallery,vendor-logos,vendor-media'
union all select 'B2', 'objects in buckets not listed above', (select count(*)::text from storage.objects o where o.bucket_id not in (
    'job-photos', 'vendor-documents', 'vendor-documents-quarantine', 'vendor-gallery', 'vendor-logos', 'vendor-media')), '0'
union all select 'B2', 'storage.objects policies (count | md5)',
  (select count(*)::text || '|' || coalesce(md5(string_agg(pol.polname || ':' || pol.polcmd::text || ':' || pol.polpermissive::text || ':'
      || coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') || ':' || coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), ''),
      E'\n' order by pol.polname collate "C")), '-')
    from pg_policy pol where pol.polrelid = 'storage.objects'::regclass), 'local baseline'
-- Context for every comparison.
union all select 'Z', 'server major version', current_setting('server_version_num')::int / 10000 || '', '17 (supabase/config.toml)'
union all select 'Z', 'migrations recorded | latest',
  (select count(*)::text || '|' || max(version) from supabase_migrations.schema_migrations), 'R1 baseline (253|20261217001000 at main 2fdf8a8)';
