-- TRACE-170 (Phase 8 slice S1), AG-1. OWNER-ONLY. Record: governance/PHASE-8-S1-READ-ONLY-READBACK.md §3 R2b.
--
-- This returns admin account identities (email, sign-in providers, dates). It exists so the owner can
-- tell which admin ordinal is which account. It is NOT run by an agent, and its output is NOT pasted
-- into chat, the repository, a PR, an issue, a log or a screenshot.
--
-- How the owner runs it: Supabase dashboard -> project -> SQL Editor -> paste this file -> Run.
-- Read the result on screen, then close the tab without saving the query or exporting the result.
-- The ordinals (#1, #2, ...) use the same order as scripts/phase8-s1-security-readback.sql step A1
-- (creation time, then id), so the owner can state the decision by ordinal.
-- SELECT only. It reads no password, token, MFA secret or metadata JSON.
select
  row_number() over (order by u.created_at, u.id) as admin_ordinal,
  u.email,
  (select string_agg(distinct i.provider, '+' order by i.provider) from auth.identities i where i.user_id = u.id) as providers,
  u.created_at,
  u.last_sign_in_at,
  u.email_confirmed_at is not null as email_confirmed,
  (select count(*) from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified') as verified_mfa_factors
from auth.users u
where u.id in (select ur.user_id from public.user_roles ur where ur.role = 'admin')
order by admin_ordinal;
