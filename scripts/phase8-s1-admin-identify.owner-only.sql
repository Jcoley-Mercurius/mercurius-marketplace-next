-- TRACE-170 (Phase 8 slice S1), AG-1. OWNER-ONLY. Record: governance/PHASE-8-S1-READ-ONLY-READBACK.md §3 R2b.
--
-- This returns admin account identities and per-account details (email, sign-in providers, dates,
-- MFA, alert-recipient flag, other roles). It exists so the owner can review each admin account and
-- decide AG-1. It is NOT run by an agent, and its output is NOT pasted into chat, the repository, a
-- PR, an issue, a log or a screenshot.
--
-- How the owner runs it: Supabase dashboard -> project -> SQL Editor -> paste this file -> Run.
-- Read the result on screen, then close the tab without saving the query or exporting the result.
--
-- snapshot_label and admin_count use the same expressions as the security readback's A1 row: the
-- owner checks that both reads show the same label and count before deciding. With no admin account
-- this returns one row with snapshot_label 'none', admin_count 0 and no account columns, so the two
-- reads still agree.
-- Ordinals (#1, #2, ...) are labels within THIS snapshot only (creation time, then id). They are not
-- stable account names. Any later account change (an admin added, removed or replaced, even with the
-- count unchanged) changes the label. Before any later account action, the owner runs this file again
-- privately, identifies the account afresh, and gives a separate authorization for that action.
-- SELECT only. It reads no password, token, MFA secret or metadata JSON.
with admins as (
  select u.* from auth.users u
  where u.id in (select ur.user_id from public.user_roles ur where ur.role = 'admin')
),
snapshot as (
  select coalesce(left(md5('phase8-s1-admins|' || string_agg(a.id::text, ',' order by a.id::text collate "C")), 12), 'none') as label,
    count(*) as admin_count
  from admins a
),
listed as (
  select
    row_number() over (order by a.created_at, a.id) as admin_ordinal,
    a.email,
    (select string_agg(distinct i.provider, '+' order by i.provider) from auth.identities i where i.user_id = a.id) as providers,
    a.created_at,
    a.last_sign_in_at,
    a.email_confirmed_at is not null as email_confirmed,
    (select count(*) from auth.mfa_factors f where f.user_id = a.id and f.status = 'verified') as verified_mfa_factors,
    (select string_agg(distinct f.factor_type::text, '+' order by f.factor_type::text) from auth.mfa_factors f where f.user_id = a.id and f.status = 'verified') as mfa_types,
    a.id in (select r.user_id from private.operations_alert_recipient r where r.role = 'project_owner') as alert_recipient,
    coalesce(a.banned_until > now(), false) as banned,
    a.deleted_at is not null as deleted,
    a.is_sso_user as sso,
    a.is_anonymous as anonymous,
    (select string_agg(ur.role::text, '+' order by ur.role::text) from public.user_roles ur where ur.user_id = a.id and ur.role <> 'admin') as other_roles,
    exists(select 1 from public.contractors c where c.user_id = a.id) as contractor_linked
  from admins a
)
select s.label as snapshot_label, s.admin_count, l.*
from snapshot s left join listed l on true
order by l.admin_ordinal;
