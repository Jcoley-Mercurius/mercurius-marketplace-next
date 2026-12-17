-- Phase 8 S2b (TRACE-170; Phase 8 inventory A-3, scope-freeze §3.6 P8-1, PD-10; M1 F-2): notification
-- table hardening. Characterization: governance/PHASE-8-S2B-CHARACTERIZATION.md. Pins and behaviour:
-- supabase/tests/146_phase8_s2b_notification_hardening.sql.
--
-- Before: authenticated held table-level INSERT and UPDATE on public.notifications (Phase 2,
-- 20260903160000 line 7). With the policy "Admins can insert notifications", any admin could write any
-- message to any user through the API, outside every M1-A capture, so the write left no audit row,
-- actor or reason. The row-scoped UPDATE policy let a recipient rewrite every column of an own row.
--
-- After: clients cannot INSERT, and may UPDATE read_at only, on their own rows (the UPDATE policy is
-- unchanged). Admin-caused messages come only from the audited commands (Q-S2b-1: the direct path is
-- removed, not routed). Every producer is SECURITY DEFINER (suite 146 P-6) and keeps writing.
--
-- Not changed: recipient SELECT and DELETE (Q-S2-4), admin SELECT, service_role, anon (no privilege
-- before or after), RLS, replica identity and the realtime publication, the M1-A trigger, notify_user
-- and its EXECUTE grants, every producer. No dedupe key (deferred, Q-S2b-2).
--
-- Rollout: additive in effect. The deployed application writes only read_at, by UPDATE on own rows
-- (characterization §2.4), so it keeps working on this schema before and after the merge.

set lock_timeout = '2s';

-- 1. Column-scoped recipient UPDATE. A table-level REVOKE also removes column grants, so it runs first.
revoke update on table public.notifications from authenticated;
grant update (read_at) on table public.notifications to authenticated;

-- 2. No direct client INSERT.
revoke insert on table public.notifications from authenticated;
drop policy "Admins can insert notifications" on public.notifications;

reset lock_timeout;
