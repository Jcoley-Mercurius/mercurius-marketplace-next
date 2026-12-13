-- Phase 8 S1, follow-up read R3-F for finding R3-2 (TRACE-170). One SELECT statement; it writes nothing.
-- Proposed for hosted only after Codex review and the owner's separate authorization. Locally it may be
-- dry-run on the R1 baseline stack.
--
-- What it reads, for storage.buckets and storage.objects only:
--   direct grants (pg_class.relacl, the owner's default ACL when it is NULL) to PUBLIC, anon,
--   authenticated and service_role: each privilege, with `*` when it carries WITH GRANT OPTION;
--   the canonical ACL hash: md5 over the same list, built exactly as R3's grants= component
--   (scripts/phase8-s1-schema-fingerprint.sql), compared in SQL with R3's two recorded values;
--   which grantees hold any grant option; whether relacl is explicit or the owner's default.
-- It reads only pg_class for these two tables: never a row of storage.objects or storage.buckets,
-- storage.migrations, a role setting or anything else.
-- Effective privileges through role membership are not read: only direct ACL entries.
--
-- Output: kind | object | value, 14 rows in this order of keys (kind, object), collate "C":
--   acl_hash, acl_source, grant_option: storage.buckets, storage.objects (6 rows);
--   grants: storage.buckets and storage.objects, each with PUBLIC, anon, authenticated, service_role (8 rows).
-- Values: role names, privilege names, `none`, fixed labels and md5s only.
--
-- R3 values the hash is compared with (from the recorded R3 run, 2026-12-12 ET):
--   R3 hosted:   041cf8e8f22f867a6977a74526c67d7f (both tables)
--   R3 baseline: 5f2f532e0401b04a7aedca2cae39f0b8 (both tables; local R1 replay)
-- Any hash other than R3 hosted, including a return to the R3 baseline, is labelled CHANGED: it is a
-- separate new observation, never a confirmation of R3.
--
-- Usage (hosted, only under the owner's authorization of R3-F):
--   npx supabase db query --linked -o csv -f scripts/phase8-s1-r3f-storage-grants.sql > <git-ignored file>
-- Local dry run:
--   PGOPTIONS='-c default_transaction_read_only=on' psql "<local db url>" -AtX -f scripts/phase8-s1-r3f-storage-grants.sql
with
grantees(who) as (values ('PUBLIC'), ('anon'), ('authenticated'), ('service_role')),
acl_src as (
  select c.oid, 'storage.' || c.relname as tbl, c.relacl, c.relowner
  from pg_class c where c.oid in ('storage.buckets'::regclass, 'storage.objects'::regclass)
),
entries as (
  select s.tbl, case when a.grantee = 0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end as who,
    a.privilege_type, a.is_grantable
  from acl_src s cross join lateral aclexplode(coalesce(s.relacl, acldefault('r', s.relowner))) a
),
picked as (select e.* from entries e join grantees g on g.who = e.who),
canon as (
  select s.tbl,
    md5(string_agg(p.who || ':' || p.privilege_type || case when p.is_grantable then '*' else '' end, ','
      order by p.who collate "C", p.privilege_type collate "C")) as h
  from acl_src s left join picked p on p.tbl = s.tbl
  group by s.tbl

)
select kind, object, value from (
select 'grants' as kind, s.tbl || ' ' || g.who as object,
  coalesce((select string_agg(p.privilege_type || case when p.is_grantable then '*' else '' end, ','
    order by p.privilege_type collate "C") from picked p where p.tbl = s.tbl and p.who = g.who), 'none') as value
from acl_src s cross join grantees g
union all
select 'grant_option', s.tbl, coalesce((select string_agg(d.who, ',' order by d.who collate "C")
  from (select distinct p.who from picked p where p.tbl = s.tbl and p.is_grantable) d), 'none')
from acl_src s
union all
select 'acl_source', s.tbl, case when s.relacl is null then 'owner default (relacl null)' else 'explicit relacl' end
from acl_src s
union all
select 'acl_hash', c.tbl, coalesce(c.h, '-') || '|' || case c.h
  when '041cf8e8f22f867a6977a74526c67d7f' then 'equal to R3 hosted'
  when '5f2f532e0401b04a7aedca2cae39f0b8' then 'CHANGED from R3 hosted: equal to R3 baseline'
  else 'CHANGED from R3 hosted: equal to neither R3 value' end
from canon c
) r
order by kind collate "C", object collate "C";
