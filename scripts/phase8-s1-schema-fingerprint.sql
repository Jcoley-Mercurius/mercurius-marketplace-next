-- TRACE-170 (Phase 8 slice S1): read-only schema fingerprint for the grants/RLS drift check (A-2, D-5).
-- Record: governance/PHASE-8-S1-READ-ONLY-READBACK.md §3 R3. SELECT only, one statement.
-- One row per object: (kind, object, fingerprint). Object names, role names and flags are printed;
-- every definition is reduced to an md5. It never returns a row's content, a trigger's arguments or
-- WHEN condition, a function body, a policy expression or a setting value except inside an md5.
-- Text is ordered with COLLATE "C" so hosted and local collations give the same result.
--
-- Scope: schemas public and private; owner, policies and grants on storage.objects and
-- storage.buckets; triggers on auth tables that call public/private functions. Objects that belong
-- to an extension are excluded, matched in pg_depend by catalog class and object id (deptype 'e').
--
-- Components:
--   relation: kind|owner=|rls=|force=|cols=|cons=|idx=|pol=|grants=|trg=|view=
--   function: kind|owner=|secdef=|def=|exec=
--   type:     kind|owner=|def=
--   schema:   owner=|eff=|acl=
--   auth_trigger: owner of the function=|enabled=|def=
-- grants, column grants, exec and schema acl list anon, authenticated, service_role and PUBLIC,
-- without the grantor; a trailing `*` marks WITH GRANT OPTION. Schema eff= is each client role's
-- effective USAGE and CREATE (role membership included); acl= is the schema's own USAGE and CREATE
-- grants with their grant options. trg= covers each trigger's full definition
-- (timing, events, UPDATE OF columns, row/statement level, WHEN, transition tables, deferrability,
-- function and arguments, via pg_get_triggerdef) and its enabled state, as one md5.
--
-- Compare: run it on a clean local replay of the baseline commit and on hosted, each to its own CSV:
--   diff <(sort baseline.csv) <(sort hosted.csv)
-- The ALL row is one md5 over every other row except migrations, for a quick equality check.
-- Synthetic mutation check (local only): scripts/phase8-s1-fingerprint-mutation-check.mjs.
-- Usage (only under the owner's S1 authorization):
--   npx supabase db query --linked -o csv -f scripts/phase8-s1-schema-fingerprint.sql > <git-ignored file>
with
app_ns as (select oid, nspname, nspowner, nspacl from pg_namespace where nspname in ('public', 'private')),
roles as (select unnest(array['anon', 'authenticated', 'service_role']) as r),
ext as (select classid, objid from pg_depend where deptype = 'e'),
rels as (
  select c.oid, n.nspname || '.' || c.relname as name, c.relkind, c.relowner, c.relrowsecurity, c.relforcerowsecurity, c.relacl, c.reloptions, false as managed
  from pg_class c join app_ns n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p', 'v', 'm', 'S', 'f')
    and not exists (select 1 from ext where ext.classid = 'pg_class'::regclass and ext.objid = c.oid)
  union all
  select c.oid, 'storage.' || c.relname, c.relkind, c.relowner, c.relrowsecurity, c.relforcerowsecurity, c.relacl, null, true
  from pg_class c where c.oid in ('storage.objects'::regclass, 'storage.buckets'::regclass)
),
-- Grantee label: PUBLIC or the role name, plus `*` when the grant carries WITH GRANT OPTION.
acl as (
  select x.oid, string_agg(g.who || ':' || g.privilege_type || case when g.is_grantable then '*' else '' end, ','
    order by g.who collate "C", g.privilege_type collate "C") as g
  from rels x cross join lateral (
    select case when a.grantee = 0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end as who, a.privilege_type, a.is_grantable
    from aclexplode(coalesce(x.relacl, acldefault((case when x.relkind = 'S' then 's' else 'r' end)::"char", x.relowner))) a
  ) g
  where g.who = 'PUBLIC' or g.who in (select r from roles)
  group by x.oid
),
col_acl as (
  select a.attrelid, a.attname, string_agg(g.who || ':' || g.privilege_type || case when g.is_grantable then '*' else '' end, '+'
    order by g.who collate "C", g.privilege_type collate "C") as g
  from pg_attribute a cross join lateral (
    select case when e.grantee = 0 then 'PUBLIC' else pg_get_userbyid(e.grantee) end as who, e.privilege_type, e.is_grantable
    from aclexplode(a.attacl) e
  ) g
  where a.attacl is not null and a.attnum > 0 and not a.attisdropped and (g.who = 'PUBLIC' or g.who in (select r from roles))
  group by a.attrelid, a.attname
),
rel_rows as (
  select x.name,
    x.relkind::text || '|owner=' || pg_get_userbyid(x.relowner) || '|rls=' || x.relrowsecurity::text || '|force=' || x.relforcerowsecurity::text
    || '|cols=' || coalesce((select md5(string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text || ':'
          || a.attidentity::text || a.attgenerated::text || ':' || coalesce(pg_get_expr(d.adbin, d.adrelid), '') || ':' || coalesce(ca.g, ''),
          ',' order by a.attname collate "C"))
        from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
        left join col_acl ca on ca.attrelid = a.attrelid and ca.attname = a.attname
        where a.attrelid = x.oid and a.attnum > 0 and not a.attisdropped and not x.managed), '-')
    || '|cons=' || coalesce((select md5(string_agg(c.conname || ':' || pg_get_constraintdef(c.oid), ',' order by c.conname collate "C"))
        from pg_constraint c where c.conrelid = x.oid and not x.managed), '-')
    || '|idx=' || coalesce((select md5(string_agg(pg_get_indexdef(i.indexrelid), ',' order by pg_get_indexdef(i.indexrelid) collate "C"))
        from pg_index i where i.indrelid = x.oid and not x.managed), '-')
    || '|pol=' || coalesce((select count(*)::text || ':' || md5(string_agg(p.polname || ':' || p.polcmd::text || ':' || p.polpermissive::text || ':'
          || coalesce((select string_agg(case when r = 0 then 'PUBLIC' else pg_get_userbyid(r) end, '+' order by case when r = 0 then 'PUBLIC' else pg_get_userbyid(r) end collate "C") from unnest(p.polroles) r), '') || ':'
          || coalesce(pg_get_expr(p.polqual, p.polrelid), '') || ':' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), ''),
          E'\n' order by p.polname collate "C"))
        from pg_policy p where p.polrelid = x.oid having count(*) > 0), '0')
    || '|grants=' || coalesce((select md5(g) from acl where acl.oid = x.oid), '-')
    || '|trg=' || coalesce((select count(*)::text || ':' || md5(string_agg(t.tgname || ':' || t.tgenabled::text || ':' || pg_get_triggerdef(t.oid, false),
          E'\n' order by t.tgname collate "C"))
        from pg_trigger t where t.tgrelid = x.oid and not t.tgisinternal and not x.managed having count(*) > 0), '0')
    || '|view=' || coalesce(case when x.relkind in ('v', 'm') then md5(pg_get_viewdef(x.oid)) || ':' || coalesce(array_to_string(x.reloptions, '+'), '') end, '-')
    as fp
  from rels x
),
fns as (
  select p.oid, n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as name, p.prokind, p.prosecdef, p.proacl, p.proowner
  from pg_proc p join app_ns n on n.oid = p.pronamespace
  where not exists (select 1 from ext where ext.classid = 'pg_proc'::regclass and ext.objid = p.oid)
),
fn_rows as (
  select f.name,
    f.prokind::text || '|owner=' || pg_get_userbyid(f.proowner) || '|secdef=' || f.prosecdef::text
    || '|def=' || case when f.prokind = 'a' then 'aggregate' else md5(pg_get_functiondef(f.oid)) end
    || '|exec=' || coalesce((select string_agg(g.who || case when g.is_grantable then '*' else '' end, '+' order by g.who collate "C")
        from (select case when a.grantee = 0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end as who, a.is_grantable
              from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) a where a.privilege_type = 'EXECUTE') g
        where g.who = 'PUBLIC' or g.who in (select r from roles)), 'none') as fp
  from fns f
),
type_rows as (
  select n.nspname || '.' || t.typname as name,
    t.typtype::text || '|owner=' || pg_get_userbyid(t.typowner) || '|def=' || case t.typtype
      when 'e' then md5(coalesce((select string_agg(e.enumlabel, ',' order by e.enumsortorder) from pg_enum e where e.enumtypid = t.oid), ''))
      when 'd' then md5(format_type(t.typbasetype, t.typtypmod) || ':' || t.typnotnull::text || ':' || coalesce((select string_agg(pg_get_constraintdef(c.oid), ',' order by c.conname collate "C") from pg_constraint c where c.contypid = t.oid), ''))
      when 'c' then md5(coalesce((select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod), ',' order by a.attnum) from pg_attribute a where a.attrelid = t.typrelid and a.attnum > 0 and not a.attisdropped), ''))
      else '-' end as fp
  from pg_type t join app_ns n on n.oid = t.typnamespace
  where t.typtype in ('e', 'd', 'c')
    and not exists (select 1 from ext where ext.classid = 'pg_type'::regclass and ext.objid = t.oid)
    and (t.typtype <> 'c' or (select relkind from pg_class where oid = t.typrelid) = 'c')
),
auth_trg as (
  select n.nspname || '.' || c.relname || '.' || t.tgname as name,
    'owner=' || pg_get_userbyid(p.proowner) || '|enabled=' || t.tgenabled::text || '|def=' || md5(pg_get_triggerdef(t.oid, false)) as fp
  from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
  join pg_proc p on p.oid = t.tgfoid
  where n.nspname = 'auth' and not t.tgisinternal and p.pronamespace in (select oid from app_ns)
),
schema_rows as (
  select n.nspname as name,
    'owner=' || pg_get_userbyid(n.nspowner)
    || '|eff=' || (select string_agg(r || ':' || has_schema_privilege(r, n.oid, 'usage')::text || ':' || has_schema_privilege(r, n.oid, 'create')::text, ',' order by r collate "C") from roles)
    || '|acl=' || coalesce((select string_agg(g.who || ':' || g.privilege_type || case when g.is_grantable then '*' else '' end, ','
          order by g.who collate "C", g.privilege_type collate "C")
        from (select case when a.grantee = 0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end as who, a.privilege_type, a.is_grantable
              from aclexplode(coalesce(n.nspacl, acldefault('n', n.nspowner))) a) g
        where g.who = 'PUBLIC' or g.who in (select r from roles)), 'none') as fp
  from app_ns n
),
pub_rows as (
  select 'supabase_realtime' as name,
    coalesce(md5(string_agg(schemaname || '.' || tablename, ',' order by schemaname, tablename collate "C")), '-') as fp
  from pg_publication_tables where pubname = 'supabase_realtime'
),
mig_rows as (
  select 'supabase_migrations.schema_migrations' as name,
    count(*)::text || '|' || coalesce(max(version), '-') || '|' || coalesce(md5(string_agg(version, ',' order by version collate "C")), '-') as fp
  from supabase_migrations.schema_migrations
),
all_rows as (
  select 'relation' as kind, name as object, fp as fingerprint from rel_rows
  union all select 'function', name, fp from fn_rows
  union all select 'type', name, fp from type_rows
  union all select 'auth_trigger', name, fp from auth_trg
  union all select 'schema', name, fp from schema_rows
  union all select 'publication', name, fp from pub_rows
  union all select 'migrations', name, fp from mig_rows
)
select kind, object, fingerprint from all_rows
-- Type names in signatures and definitions follow the session search_path: both sides must match here.
union all select 'session', 'search_path | server major', current_setting('search_path') || ' | ' || (current_setting('server_version_num')::int / 10000)::text
union all
-- Migrations are excluded from ALL so a local stack that does not record them can still match.
select 'ALL', count(*)::text || ' objects (migrations excluded)',
  md5(string_agg(kind || '|' || object || '|' || fingerprint, E'\n' order by kind collate "C", object collate "C"))
from all_rows where kind <> 'migrations'
order by 1, 2;
