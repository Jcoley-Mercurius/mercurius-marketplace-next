-- Phase 7 M1-B (TRACE-162, closeout checklist item 6; M1 defect D-2): record the financial context of
-- each admin dispute decision.
-- Authority: owner instruction of 2026-12-07 ET ("I authorize local implementation of Phase 7 M1-B as one
-- separate PR for Codex money review. This does not waive finance review or authorize production
-- changes."). Plan: governance/PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md revision 3, §4. Record:
-- governance/PHASE-7-AUDIT-COMPLETENESS-M1B.md. Governs MPS §9 ("related financial event") and §6.5.
--
-- Additive. One private append-only table, one private read-only helper, and public.admin_decide_dispute
-- restated from its M1-A definition (20261215001000, md5 dbc768aa…) with context lines only. Its
-- signature, grants, return value, error codes, messages, M1-A capture and participant-visible writes are
-- unchanged. It takes the request row lock earlier (the disputes trigger already took that same row lock
-- inside admin_resolve_dispute) and one new share lock on the job's money obligation.
--
-- What is recorded. For every admin decision through this command (vendor_contacted, escalated, resolved;
-- homeowner appeals are out, plan B-1): the job's money obligation, if any; its payout holds with no
-- resolution; its refund authorizations with no refund and no release (the test private.money_payable
-- uses); every ACH payout item on it; and the copied lifecycle dispute/completion blocker before and after
-- the decision. The blocker is a copy of the first condition of public.money_payable. It is NOT payout
-- eligibility, a hold, a release, a journal entry or a payout decision, and must never be presented as one.
--
-- What does not change. No money function, rule or record: public.money_payable stays at md5
-- 93afc272a3e52fc285a0410f9a041fa0 and is never called here; the promotion-money fingerprint and the
-- matcher pin are unchanged. Nothing is written to any money_* table. No reader, view, grant, purge or
-- scheduler is added; participants see exactly what they saw before (SQL 144 T-B6).
--
-- Retention (DEC-2026-085, M1 Q-7 option A, record §8): CFG-011 "Financial and completed-service records:
-- 7 years", clocked from read_at, and kept at least as long as the dispute decision it names (the foreign
-- key already requires this row to go first). Decided separately: M1-A's DEC-2026-082 covers RC-1..RC-3
-- only. Nothing deletes rows; no purge or scheduler exists.

-- 1. Table (plan §4.1). Private, RLS on, no policies, no grants to API roles. Append-only. ----------------
create table private.dispute_decision_money_context (
  decision_id uuid primary key references public.dispute_decisions(id),
  dispute_id uuid not null,
  job_id uuid not null,
  -- The job's obligation when read (at most one per request: money_obligations_service_request_id_key).
  obligation_id uuid,
  -- money_holds on the obligation with no money_hold_resolutions row.
  open_hold_ids uuid[] not null,
  -- money_refund_authorizations with no money_refunds and no money_refund_releases row.
  pending_refund_authorization_ids uuid[] not null,
  -- Every money_ach_items row for the obligation.
  payout_item_ids uuid[] not null,
  -- The copied first condition of public.money_payable; not payout eligibility.
  copied_lifecycle_blocker_before boolean not null,
  copied_lifecycle_blocker_after boolean not null,
  copied_from text not null
    check (copied_from = 'public.money_payable lifecycle dispute/completion clause, md5 93afc272a3e52fc285a0410f9a041fa0'),
  context_version text not null check (context_version = 'dispute-money-context-v1'),
  read_at timestamptz not null default clock_timestamp(),
  check (array_position(open_hold_ids, null) is null and array_position(pending_refund_authorization_ids, null) is null
    and array_position(payout_item_ids, null) is null),
  check (obligation_id is not null or (cardinality(open_hold_ids) = 0 and cardinality(pending_refund_authorization_ids) = 0
    and cardinality(payout_item_ids) = 0))
);

comment on table private.dispute_decision_money_context is
  'M1-B financial context of an admin dispute decision. The copied_lifecycle_blocker_* columns copy the first condition of public.money_payable; they are not payout eligibility. Retention (DEC-2026-085, M1 Q-7 option A): CFG-011 financial and completed-service records, 7 years from read_at, and no shorter than the dispute decision it names. Append-only; no purge exists.';
comment on column private.dispute_decision_money_context.copied_lifecycle_blocker_before is
  'Copied lifecycle dispute/completion blocker before the decision (public.money_payable first clause). Not payout eligibility.';
comment on column private.dispute_decision_money_context.copied_lifecycle_blocker_after is
  'Copied lifecycle dispute/completion blocker after the decision (public.money_payable first clause). Not payout eligibility.';

alter table private.dispute_decision_money_context enable row level security;
revoke all on private.dispute_decision_money_context from public, anon, authenticated, service_role;

create trigger dispute_money_context_append_only before update or delete on private.dispute_decision_money_context
  for each row execute function private.refuse_history_change();
create trigger dispute_money_context_no_truncate before truncate on private.dispute_decision_money_context
  for each statement execute function private.refuse_history_change();

-- 2. Helper (plan §4.3). A read-only copy of the first condition of public.money_payable (md5 93afc272…):
--      r.disputed or r.status not in (<completed set>)
--      or exists(<a dispute on the job not resolved>)
--      or exists(<an appeal on a dispute of the job whose ticket is missing or not resolved>)
-- money_payable raises when that condition is true, so this returns (condition) is true: a null part never
-- makes it true there, and never makes it true here. It never calls public.money_payable, which locks rows
-- and writes completion evidence. SQL 144 pins money_payable and checks equivalence against it. -----------
create function private.dispute_lifecycle_blocker(p_job uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select (r.disputed or r.status not in ('homeowner_confirmed','completed','review_requested','reviewed','closed','resolved')
    or exists(select 1 from public.disputes where job_id=r.id and status<>'resolved')
    or exists(select 1 from public.dispute_appeals a join public.disputes d on d.id=a.dispute_id
      left join public.support_tickets t on t.id=a.ticket_id where d.job_id=r.id and (t.id is null or t.status<>'resolved'))) is true
  from public.service_requests r where r.id = p_job
$$;
revoke all on function private.dispute_lifecycle_blocker(uuid) from public, anon, authenticated, service_role;

-- 3. admin_decide_dispute (plan §4.2), restated from 20261215001000 with the M1-B lines only:
--   L1 request advisory lock and L2 disputes row (existing); replay and stale checks (existing, no context);
--   L3 the request row FOR UPDATE (the disputes trigger money_dispute_lock took it later, in the same order);
--   L4 the obligation FOR SHARE (blocks hold placement and release, refund authorization and completion,
--      which lock the obligation FOR UPDATE; obligation creation, two-person review execution, cancellation
--      refunds, late refund releases and payout preparation take L1 first);
--   S1 the references and the blocker, each a statement after the locks (READ COMMITTED: a fresh snapshot);
--   admin_resolve_dispute, unchanged, inside M1-A's capture;
--   S2 the blocker again, seeing this transaction's writes;
--   S3 the references again: they must equal S1, else 55000 (a lock-order mistake fails loudly);
--   the context row, keyed by the decision M1-A already found. --------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_decide_dispute(_dispute_id uuid, _request_key uuid, _expected_status dispute_status, _expected_version integer, _status dispute_status, _notes text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.disputes; prior public.dispute_decisions; why text := btrim(coalesce(_notes, ''));
  cap uuid; decision uuid;
  obl uuid; holds uuid[]; refunds uuid[]; items uuid[]; blocker_before boolean; blocker_after boolean;
begin
  if not private.support_is_operator() then raise exception 'Only operations can decide disputes' using errcode = '42501'; end if;
  if _request_key is null then raise exception 'Request key required' using errcode = '22023'; end if;
  select * into d from public.disputes where id = _dispute_id;
  if d.id is null then raise exception 'Dispute not found' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(d.job_id::text, 0));
  select * into d from public.disputes where id = _dispute_id for update;
  select * into prior from public.dispute_decisions where actor_id = auth.uid() and request_key = _request_key;
  if prior.id is not null then
    if (prior.dispute_id, prior.to_status, prior.notes) is distinct from (d.id, _status, why) then
      raise exception 'This request key was already used for a different decision' using errcode = '22023';
    end if;
    return jsonb_build_object('dispute_id', d.id, 'status', d.status, 'resolution_version', d.resolution_version, 'replayed', true);
  end if;
  if (d.status, d.resolution_version) is distinct from (_expected_status, _expected_version) then
    raise exception 'This dispute changed since you opened it. Reload and try again' using errcode = '40001';
  end if;
  -- M1-B (D-2): lock the job's money state in the lifecycle -> obligation order, then read it.
  perform 1 from public.service_requests where id = d.job_id for update;
  perform 1 from public.money_obligations where service_request_id = d.job_id for share;
  obl := (select o.id from public.money_obligations o where o.service_request_id = d.job_id);
  holds := array(select h.id from public.money_holds h where h.obligation_id = obl
    and not exists (select 1 from public.money_hold_resolutions x where x.hold_id = h.id) order by h.id);
  refunds := array(select a.id from public.money_refund_authorizations a where a.obligation_id = obl
    and not exists (select 1 from public.money_refunds f where f.authorization_id = a.id)
    and not exists (select 1 from public.money_refund_releases z where z.authorization_id = a.id) order by a.id);
  items := array(select i.id from public.money_ach_items i where i.obligation_id = obl order by i.id);
  blocker_before := private.dispute_lifecycle_blocker(d.job_id);
  -- M1-A (D-1): bind the homeowner's message to this decision. admin_resolve_dispute notifies the homeowner
  -- once; transition_job_status has no notice for 'resolved'.
  cap := private.audit_capture_begin('dispute_decisions');
  perform set_config('mercurius.dispute_key', _request_key::text, true);
  perform public.admin_resolve_dispute(_dispute_id, _status, why);
  perform set_config('mercurius.dispute_key', '', true);
  decision := (select x.id from public.dispute_decisions x where x.actor_id = auth.uid() and x.request_key = _request_key);
  perform private.audit_capture_end(cap, 'dispute_decisions', decision::text, 1, 1);
  -- M1-B (D-2): the blocker after the decision, and the references unchanged since they were read.
  blocker_after := private.dispute_lifecycle_blocker(d.job_id);
  if (select o.id from public.money_obligations o where o.service_request_id = d.job_id) is distinct from obl
    or array(select h.id from public.money_holds h where h.obligation_id = obl
      and not exists (select 1 from public.money_hold_resolutions x where x.hold_id = h.id) order by h.id) <> holds
    or array(select a.id from public.money_refund_authorizations a where a.obligation_id = obl
      and not exists (select 1 from public.money_refunds f where f.authorization_id = a.id)
      and not exists (select 1 from public.money_refund_releases z where z.authorization_id = a.id) order by a.id) <> refunds
    or array(select i.id from public.money_ach_items i where i.obligation_id = obl order by i.id) <> items then
    raise exception 'dispute money context changed during the decision' using errcode = '55000';
  end if;
  insert into private.dispute_decision_money_context(decision_id, dispute_id, job_id, obligation_id, open_hold_ids,
    pending_refund_authorization_ids, payout_item_ids, copied_lifecycle_blocker_before, copied_lifecycle_blocker_after,
    copied_from, context_version)
  values (decision, d.id, d.job_id, obl, holds, refunds, items, blocker_before, blocker_after,
    'public.money_payable lifecycle dispute/completion clause, md5 93afc272a3e52fc285a0410f9a041fa0', 'dispute-money-context-v1');
  select * into d from public.disputes where id = _dispute_id;
  return jsonb_build_object('dispute_id', d.id, 'status', d.status, 'resolution_version', d.resolution_version, 'replayed', false);
end $function$;
