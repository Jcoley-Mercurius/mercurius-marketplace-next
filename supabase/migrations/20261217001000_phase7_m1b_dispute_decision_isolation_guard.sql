-- Phase 7 M1-B isolation guard (TRACE-162; M1 defect D-2): public.admin_decide_dispute refuses any
-- transaction isolation other than READ COMMITTED.
-- Authority: Codex direction relayed by the owner on 2026-12-08 ET ("admin_decide_dispute must refuse
-- transactions whose isolation is not READ COMMITTED. The existing S1/S3 comparison does not establish
-- freshness under REPEATABLE READ or SERIALIZABLE."). Record: governance/PHASE-7-AUDIT-COMPLETENESS-M1B.md
-- §12. Forward fix of 20261216001000 (merged and on hosted); that migration is not edited.
--
-- Why. M1-B reads the money references (S1) after taking L1 request advisory lock -> L2 dispute ->
-- L3 request row -> L4 obligation FOR SHARE, and re-reads them (S3) after the decision. Under READ
-- COMMITTED each of those statements takes a new snapshot after the locks before it, so a writer that
-- committed while the decision waited is seen. Under REPEATABLE READ or SERIALIZABLE every statement
-- reads the transaction's first snapshot, which can predate the locks: a hold committed in between is
-- missed by S1, and S3 (same snapshot) agrees with S1. Record §7.8 called this a residual; it is now
-- refused. READ UNCOMMITTED (which PostgreSQL runs as READ COMMITTED) is refused as well, as in the SLA
-- detector and purge (20261203001000, 20261204001000) and the O2 commands (20261207001000).
--
-- What changes. One check, after the existing authorization and request-key checks and before the first
-- read or lock: 55000 "Deciding a dispute requires READ COMMITTED isolation". It runs before the replay
-- lookup, so a replay outside READ COMMITTED is refused too and writes nothing. Everything else is the
-- 20261216001000 text byte for byte (md5 c667005495e34c4f3069b7f6c6825a82; SQL 145 removes the four
-- guard lines from the live definition and checks that md5). Signature, grants, return value, the
-- other error codes and messages, M1-A capture, the M1-B context row, participant-visible writes and
-- every money rule are unchanged. No money function, table, grant or record is touched: the money
-- fingerprint, the matcher pin and public.money_payable stay at their SQL 144 pins.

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
  -- M1-B isolation guard (20261217001000): S1/S3 are fresh only when each statement takes a new snapshot after L1-L4.
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Deciding a dispute requires READ COMMITTED isolation' using errcode = '55000';
  end if;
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
