-- Phase 7 M1-A (TRACE-162, closeout checklist item 6; M1 defect D-1): audit communication capture.
-- Migration 20261215001000. Plan: governance/PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md revision 3, §3;
-- record: governance/PHASE-7-AUDIT-COMPLETENESS-M1A.md. Owner: K-8 (M1-A only) and Q-6 option A.
--
-- Parts: C0 the stored pre-migration definitions; T-A1 one capture per path, with literal expected
-- counts written from the fixtures; T-A13 every message record_job_operation causes (its loop, the
-- cancellation notices and the matcher's offer or M2 notice), replay, rollback, caught exceptions and
-- fault injection; T-A2..T-A8 helper behaviour (no capture, replay and stale, integrity, rollback, caught
-- exceptions, nesting, later commands); T-A10 permitted writers W-1..W-10 and no-reader checks N-1..N-7;
-- T-A11 participant-visible output, old against new on equivalent fixtures; T-A12 pins. T-A9 (two
-- connections) and concurrent recipient and account changes are scripts/m1a-audit-capture-concurrency.mjs.
--
-- Every expected count below is a literal written from the fixture ("homeowner + withdrawn provider +
-- admin + offered provider = 4"). It is never read from the capture or notification tables; the
-- notification delta is measured separately and both must equal the literal. Synthetic example.invalid
-- users only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ===================================================================================================
-- C0  The eight commands as they were before 20261215001000, md5-checked against the baselines in plan
-- §1.2, then created under pg_temp names for T-A11.
-- ===================================================================================================
create temp table old_defs(name text primary key, baseline text not null, def text not null);
insert into old_defs values ('admin_decide_dispute', '36185343d3fae7666cc58c63866b183c', $old$CREATE OR REPLACE FUNCTION public.admin_decide_dispute(_dispute_id uuid, _request_key uuid, _expected_status dispute_status, _expected_version integer, _status dispute_status, _notes text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.disputes; prior public.dispute_decisions; why text := btrim(coalesce(_notes, ''));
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
  perform set_config('mercurius.dispute_key', _request_key::text, true);
  perform public.admin_resolve_dispute(_dispute_id, _status, why);
  perform set_config('mercurius.dispute_key', '', true);
  select * into d from public.disputes where id = _dispute_id;
  return jsonb_build_object('dispute_id', d.id, 'status', d.status, 'resolution_version', d.resolution_version, 'replayed', false);
end $function$
$old$);
insert into old_defs values ('admin_propose_replacement', '2ba42d0f2fb6f2d218df8a59ccfcb38b', $old$CREATE OR REPLACE FUNCTION public.admin_propose_replacement(_job_id uuid, _proposal_key uuid, _starts_at timestamp with time zone, _local_start timestamp without time zone, _expected jsonb, _reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.service_requests; prior public.job_replacement_proposals; current_proposal public.job_replacement_proposals;
  attempt public.job_match_attempts; withdrawal public.job_operations; proposal public.job_replacement_proposals;
  terms jsonb; agreed jsonb; deadline timestamptz; label text; provider text;
  keys text[] := array['pricing_mode', 'quote_only', 'frequency', 'promotion_id', 'resolved_price', 'total_amount',
    'current_quote_id', 'quote_amount', 'quote_status'];
  k text;
begin
  if auth.uid() is null or not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if _job_id is null or _proposal_key is null or _starts_at is null or _local_start is null or nullif(btrim(_reason), '') is null then
    raise exception 'Appointment, Eastern time, proposal key and reason required' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(_job_id::text, 0));
  select * into r from public.service_requests where id = _job_id for update;
  if r.id is null then raise exception 'Service not found' using errcode = '22023'; end if;
  select * into prior from public.job_replacement_proposals where job_id = r.id and proposal_key = _proposal_key;
  if prior.id is not null then
    if prior.actor_id <> auth.uid() or prior.starts_at <> _starts_at or prior.reason <> btrim(_reason) then
      raise exception 'Proposal key reused with different intent' using errcode = '22023';
    end if;
    return to_jsonb(prior) || jsonb_build_object('replayed', true);
  end if;

  attempt := private.replacement_attempt(r);
  if r.recurrence_parent_id is not null or r.status not in ('matched', 'quoted') or attempt.id is null
     or not private.provider_withdrawal_open(r) then
    raise exception 'A replacement can be proposed only after a replacement provider accepts the offer' using errcode = '22023';
  end if;
  current_proposal := private.current_replacement_proposal(r);
  if _expected is distinct from jsonb_build_object('contractor_id', r.contractor_id, 'proposal_id', current_proposal.id) then
    raise exception 'The replacement changed since you loaded it' using errcode = '40001';
  end if;
  if date_trunc('minute', _starts_at) <> _starts_at or (_starts_at at time zone 'America/New_York') <> _local_start then
    raise exception 'The appointment does not match the Eastern Time entered' using errcode = '22023';
  end if;
  if _starts_at <= now() then raise exception 'Choose a future appointment time' using errcode = '22023'; end if;

  withdrawal := private.latest_withdrawal(r.id);
  agreed := withdrawal.before_value->'terms';
  if agreed is null then
    raise exception 'The terms agreed before the withdrawal weren''t recorded. Record no replacement, or open a finance exception.'
      using errcode = '22023';
  end if;
  terms := private.request_agreed_terms(r);
  foreach k in array keys loop
    if terms->k is distinct from agreed->k then
      raise exception 'The replacement''s price or terms differ from what the homeowner agreed. A replacement works for the agreed amount (DEC-2026-053 E6); otherwise record no replacement.'
        using errcode = '22023';
    end if;
  end loop;

  deadline := (withdrawal.before_value->>'scheduled_start_at')::timestamptz - interval '24 hours';
  insert into public.job_replacement_proposals(job_id, proposal_key, withdrawal_operation_id, match_attempt_id, contractor_id,
    starts_at, local_start, original_start, search_deadline, after_search_deadline, terms, actor_id, reason)
  values (r.id, _proposal_key, withdrawal.id, attempt.id, r.contractor_id, _starts_at, _local_start,
    (withdrawal.before_value->>'scheduled_start_at')::timestamptz, deadline, coalesce(now() >= deadline, false), terms,
    auth.uid(), btrim(_reason))
  returning * into proposal;
  perform public.log_job_event(r.id, 'status_changed', auth.uid(), jsonb_build_object('action', 'replacement_proposed',
    'proposal_id', proposal.id, 'contractor_id', r.contractor_id, 'starts_at', _starts_at, 'reason', btrim(_reason)));
  select name into provider from public.contractors where id = r.contractor_id;
  label := to_char(_local_start, 'Dy, Mon FMDD, YYYY, FMHH12:MI AM') || ' '
    || case when _local_start - (_starts_at at time zone 'UTC') = interval '-4 hours' then 'EDT' else 'EST' end;
  perform public.notify_user(r.customer_id, 'job_status', 'warning', 'Accept your replacement provider',
    coalesce(provider, 'A replacement provider') || ' can do this service on ' || label
      || ' (Eastern Time). Accept or decline both in your service details. Nothing is scheduled until you accept.',
    '/dashboard', r.id, r.contractor_id);
  return to_jsonb(proposal) || jsonb_build_object('replayed', false);
end $function$
$old$);
insert into old_defs values ('admin_record_waiver_adjustment', '8bd20a56a9fd6e4e380c4146aaa24f9c', $old$CREATE OR REPLACE FUNCTION public.admin_record_waiver_adjustment(_operation_id uuid, _adjustment_key uuid, _reason text, _expected jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare op public.job_operations; r public.service_requests; prior public.job_operation_adjustments;
  created public.job_operation_adjustments; refusal text; revised jsonb;
begin
  if auth.uid() is null or not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if _operation_id is null or _adjustment_key is null or nullif(btrim(_reason), '') is null then
    raise exception 'Record, adjustment key and reason required' using errcode = '22023';
  end if;
  select * into op from public.job_operations where id = _operation_id;
  if op.id is null then raise exception 'Record not found' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(op.job_id::text, 0));
  select * into r from public.service_requests where id = op.job_id for update;
  perform 1 from public.money_obligations where service_request_id = r.id for share;
  select * into prior from public.job_operation_adjustments where job_id = r.id and adjustment_key = _adjustment_key;
  if prior.id is not null then
    if prior.operation_id <> op.id or prior.actor_id <> auth.uid() or prior.reason <> btrim(_reason) then
      raise exception 'Adjustment key reused with different intent' using errcode = '22023';
    end if;
    return to_jsonb(prior) - 'before_value' || jsonb_build_object('replayed', true);
  end if;
  refusal := private.waiver_refusal(op, r);
  if refusal is not null then raise exception '%', refusal using errcode = '22023'; end if;
  if _expected is distinct from private.waiver_expected(op) then
    raise exception 'Refunds changed since you loaded this. Review the current amounts and try again.' using errcode = '40001';
  end if;
  revised := case when op.kind = 'customer_cancel' then jsonb_build_object('refund_percent', 100, 'basis', 'exception_accepted_later')
    else jsonb_build_object('fee', 0, 'basis', 'exception_accepted_later') end;
  insert into public.job_operation_adjustments(operation_id, job_id, adjustment_key, kind, actor_id, reason, before_value, revised)
    values (op.id, r.id, _adjustment_key, 'waiver', auth.uid(), btrim(_reason),
      jsonb_build_object('assessment', op.policy_assessment,
        'refund', case when op.kind = 'customer_cancel' then private.job_cancellation_state(r.id, true) end),
      revised)
    returning * into created;
  perform public.log_job_event(r.id, 'status_changed', auth.uid(), jsonb_build_object('action', 'waiver_adjustment',
    'operation_id', op.id, 'adjustment_id', created.id, 'reason', btrim(_reason)));
  perform public.notify_user(r.customer_id, 'job_status', 'info', 'Exception accepted',
    case when op.kind = 'customer_cancel'
      then 'Mercurius accepted an exception for this cancellation, so the full amount is owed back. Any additional refund is reviewed separately before it is sent. The reason is shown with the service.'
      else 'Mercurius accepted an exception, so the rescheduling fee no longer applies. The reason is shown with the service.' end,
    '/notifications', r.id, r.contractor_id);
  return to_jsonb(created) - 'before_value' || jsonb_build_object('replayed', false);
end $function$
$old$);
insert into old_defs values ('admin_suspend_package', '0fd6b6619278c0b02ac00c99d34854ea', $old$CREATE OR REPLACE FUNCTION public.admin_suspend_package(p_package uuid, p_expected_updated_at timestamp with time zone, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := public.vendor_require_operator();
  pkg public.vendor_packages;
  reason text := btrim(coalesce(p_reason, ''));
  vendor_user uuid;
begin
  if length(reason) = 0 then raise exception 'Enter the reason. The vendor will see it.' using errcode = '22023'; end if;
  if length(reason) > 500 then raise exception 'Reason too long' using errcode = '22023'; end if;
  select * into pkg from public.vendor_packages where id = p_package for update;
  if not found then raise exception 'Package not found' using errcode = 'P0002'; end if;
  if p_expected_updated_at is null or pkg.updated_at <> p_expected_updated_at then
    raise exception 'Package changed since it was read; reload before suspending' using errcode = '40001';
  end if;
  if not pkg.is_active then raise exception 'This package is already paused' using errcode = '55000'; end if;
  update public.vendor_packages set is_active = false where id = pkg.id returning * into pkg;
  insert into private.vendor_package_price_corrections(package_id, contractor_id, package_name, changes, reason, actor)
    values (pkg.id, pkg.contractor_id, pkg.name, jsonb_build_array(jsonb_build_object('kind', 'suspended')), reason, actor);
  select c.user_id into vendor_user from public.contractors c where c.id = pkg.contractor_id;
  if vendor_user is not null then
    insert into public.notifications(user_id, type, severity, title, body, link, related_contractor_id)
      values (vendor_user, 'pricing', 'warning', 'Mercurius paused one of your prices',
        -- DEC-2026-077: the reason stays in the vendor's price history (vendor_my_package_price_corrections).
        pkg.name || ': the reason is under Price changes by Mercurius in Pricing & Packages.',
        '/vendor/packages', pkg.contractor_id);
  end if;
  return jsonb_build_object('package_id', pkg.id, 'updated_at', pkg.updated_at, 'vendor_notified', vendor_user is not null);
end $function$
$old$);
insert into old_defs values ('admin_transition_job_status_expected', 'e267de2d0dfdd6de54fdafff9536544d', $old$CREATE OR REPLACE FUNCTION public.admin_transition_job_status_expected(p_job uuid, p_expected_updated_at timestamp with time zone, p_key uuid, p_to_status request_status, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := private.require_admin();
  reason text := btrim(coalesce(p_reason, ''));
  payload jsonb := jsonb_build_object('to_status', p_to_status, 'reason', reason,
    'expected_updated_at', private.version_text(p_expected_updated_at));
  r public.service_requests;
  prior jsonb;
  outcome public.request_status;
  result jsonb;
begin
  if p_key is null or p_expected_updated_at is null then raise exception 'Request key and version required' using errcode = '22023'; end if;
  if length(reason) = 0 then raise exception 'Enter the reason for the status change' using errcode = '22023'; end if;
  -- A1-F01: request advisory lock first, then the row (the lifecycle lock order).
  perform pg_advisory_xact_lock(hashtextextended(p_job::text, 0));
  select * into r from public.service_requests where id = p_job for update;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  prior := private.admin_request_action_replay(p_key, p_job, actor, 'status_change', payload);
  if prior is not null then return prior; end if;
  if r.updated_at <> p_expected_updated_at then
    raise exception 'This request changed since you opened it; review the current state' using errcode = '40001';
  end if;
  outcome := public.transition_job_status(p_job, p_to_status, reason, '{}'::jsonb);
  select jsonb_build_object('request_id', p_job, 'from_status', r.status, 'status', outcome, 'updated_at', s.updated_at, 'replayed', false)
    into result from public.service_requests s where s.id = p_job;
  insert into private.admin_request_actions(request_key, request_id, actor, action, payload, result, reason)
    values (p_key, p_job, actor, 'status_change', payload, result, reason);
  return result;
end $function$
$old$);
insert into old_defs values ('create_job_offer', 'f899c8d57b423e255ce9ea31434dc961', $old$CREATE OR REPLACE FUNCTION public.create_job_offer(_request_id uuid, _contractor_id uuid, _package_id uuid DEFAULT NULL::uuid, _package_tier_id uuid DEFAULT NULL::uuid, _force boolean DEFAULT false, _reason text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
DECLARE before_state jsonb; result uuid;
BEGIN
  IF NOT COALESCE(public.has_role(auth.uid(),'admin'),false) AND COALESCE(auth.role(),'') <> 'service_role' THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE='42501';
  END IF;
  IF NULLIF(btrim(_reason),'') IS NULL THEN RAISE EXCEPTION 'Assignment reason required' USING ERRCODE='22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(_request_id::text,0));
  SELECT jsonb_build_object('contractor_id',contractor_id,'status',status,'matching_status',matching_status)
    INTO before_state FROM public.service_requests WHERE id=_request_id FOR UPDATE;
  result := private.create_job_offer_internal(_request_id,_contractor_id,_package_id,_package_tier_id,_force);
  PERFORM public.log_job_event(_request_id,'status_changed',auth.uid(),jsonb_build_object(
    'action','admin_offer_override','before',before_state,'contractor_id',_contractor_id,'offer_id',result,'reason',btrim(_reason)));
  RETURN result;
END;
$function$
$old$);
insert into old_defs values ('moderate_job_review', '10e643ee8f40d0da87d491cedb1072ed', $old$CREATE OR REPLACE FUNCTION public.moderate_job_review(_review_id uuid, _state text, _reason text, _criterion text DEFAULT NULL::text, _expected_version integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v public.reviews; crit text := nullif(btrim(_criterion), ''); body text;
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if _state not in ('published', 'held_for_moderation', 'rejected') or nullif(btrim(_reason), '') is null then
    raise exception 'Moderation state and reason required' using errcode = '22023';
  end if;
  select * into v from public.reviews where id = _review_id for update;
  if v.id is null then raise exception 'Invalid or duplicate moderation' using errcode = '22023'; end if;
  if _expected_version is not null and _expected_version <> v.moderation_version then
    raise exception 'Another moderation decision was recorded. Refresh to see it.' using errcode = '40001';
  end if;
  if v.moderation_state = _state then raise exception 'Invalid or duplicate moderation' using errcode = '22023'; end if;
  if v.visibility = 'internal_only' then
    raise exception 'Legacy private feedback is not public, is not moderated and cannot be published without author consent' using errcode = '42501';
  end if;
  if not ((v.moderation_state = 'published' and _state in ('held_for_moderation', 'rejected'))
       or (v.moderation_state = 'held_for_moderation' and _state in ('published', 'rejected'))
       or (v.moderation_state = 'rejected' and _state = 'published')
       or (v.moderation_state = 'appealed' and _state in ('published', 'rejected'))) then
    raise exception 'A % review cannot move to %', replace(v.moderation_state, '_', ' '), replace(_state, '_', ' ') using errcode = '22023';
  end if;
  -- DEC-2026-010: only the approved criteria hide a review; never a low rating alone.
  if _state <> 'published' and private.review_criterion_label(crit) is null then
    raise exception 'Choose the moderation criterion: spam, personal information, threats or abuse, or unrelated to the service' using errcode = '22023';
  end if;
  if _state = 'published' then crit := null; end if;
  insert into public.review_history(review_id, actor_id, action, before_value, reason, from_state, to_state, criterion, revision, moderation_version)
    values (v.id, auth.uid(), _state, to_jsonb(v), btrim(_reason), v.moderation_state, _state, crit, v.revision, v.moderation_version + 1);
  update public.reviews set moderation_state = _state, moderation_criterion = crit, moderation_version = v.moderation_version + 1,
    moderated_at = now() where id = v.id;
  body := case when _state = 'published' then 'Your review is public again. The reason is in your review''s history.'
    else 'Your review is not public: ' || private.review_criterion_label(crit) || '. The reason is in your review''s history. You can correct it or appeal from the service.' end;
  perform public.notify_user(v.customer_id, 'job_status', 'info', 'Review moderation updated', body, '/dashboard', v.service_request_id, v.contractor_id);
  return jsonb_build_object('outcome', 'moderated', 'moderation_state', _state, 'moderation_version', v.moderation_version + 1);
end $function$
$old$);
insert into old_defs values ('record_job_operation', 'eb77ad30050ba480a15c38bd84f1b4f4', $old$CREATE OR REPLACE FUNCTION public.record_job_operation(_job_id uuid, _operation_key uuid, _kind text, _reason text, _scheduled_at timestamp with time zone DEFAULT NULL::timestamp with time zone, _waived boolean DEFAULT false, _expected jsonb DEFAULT NULL::jsonb, _initiator text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare r public.service_requests; prior public.job_operations; is_admin boolean; is_owner boolean; is_vendor boolean;
  refusal jsonb; assessment jsonb; payment jsonb; op_id uuid; next_offer uuid; recipient uuid; visit boolean;
  initiator text; inside boolean;
begin
  if auth.uid() is null then raise exception 'Authenticated actor required' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(_job_id::text, 0));
  select * into r from public.service_requests where id = _job_id for update;
  is_admin := coalesce(public.has_role(auth.uid(), 'admin'), false);
  is_owner := coalesce(r.customer_id = auth.uid(), false);
  is_vendor := exists(select 1 from public.contractors where id = r.contractor_id and user_id = auth.uid());
  if r.id is null or not (is_admin or is_owner or is_vendor) then
    raise exception 'Not a participant in this service' using errcode = '42501';
  end if;
  if _waived is null or _operation_key is null or nullif(btrim(_reason), '') is null then
    raise exception 'Operation key and reason required' using errcode = '22023';
  end if;
  if _kind = 'appointment' then raise exception 'Record appointments with admin_record_appointment' using errcode = '22023'; end if;
  if _kind = 'reschedule_request' then
    initiator := private.reschedule_initiator(is_admin, is_owner, is_vendor, _initiator);
  end if;
  -- A retry of a recorded operation returns it, whatever has happened since.
  select * into prior from public.job_operations where job_id = r.id and operation_key = _operation_key;
  if prior.id is not null then
    if (prior.policy_assessment->>'waived')::boolean is distinct from _waived or prior.actor_id <> auth.uid()
      or prior.kind <> _kind or prior.reason <> btrim(_reason)
      or (prior.policy_assessment->>'new_start')::timestamptz is distinct from _scheduled_at
      or (_kind = 'reschedule_request' and coalesce(prior.policy_assessment->>'initiator', 'homeowner') is distinct from initiator) then
      raise exception 'Operation key reused with different intent' using errcode = '22023';
    end if;
    return prior.policy_assessment || jsonb_build_object('operation_id', prior.id);
  end if;
  if _expected is not null and _expected is distinct from private.job_operation_expected(r) then
    raise exception 'This service changed since you opened it. Review the current details and try again.' using errcode = '40001';
  end if;
  refusal := private.job_operation_refusal(r, _kind, _waived, is_admin, is_owner, is_vendor);
  if refusal is not null then raise exception '%', refusal->>'message' using errcode = refusal->>'errcode'; end if;
  if _kind = 'reschedule_request' then
    if initiator = 'invalid' then raise exception 'You can ask for a different time only for yourself' using errcode = '42501'; end if;
    if initiator is null then
      raise exception 'Say whether the homeowner or the provider asked for the new time' using errcode = '22023';
    end if;
    if initiator = 'provider' and r.contractor_id is null then
      raise exception 'No provider is assigned to ask for a different time' using errcode = '22023';
    end if;
    if _scheduled_at is null or _scheduled_at <= now() then
      raise exception 'Proposed future appointment required' using errcode = '22023';
    end if;
  end if;
  -- Lock order: request, then obligation (as checkout and payout do). The capture webhook takes only
  -- the obligation, so a capture in flight finishes first and is recorded below.
  perform 1 from public.money_obligations where service_request_id = r.id for share;
  payment := private.job_payment_state(r.id);
  visit := r.recurrence_parent_id is not null;
  assessment := private.job_operation_assessment(r, _kind, _waived, _scheduled_at, initiator)
    || jsonb_build_object('payment_at_operation', jsonb_build_object('captured', payment->'captured',
      'open_checkout', jsonb_array_length(payment->'open_attempts') > 0));
  insert into public.job_operations(job_id, operation_key, actor_id, kind, reason, before_value, policy_assessment)
    values (r.id, _operation_key, auth.uid(), _kind, btrim(_reason),
      jsonb_build_object('status', r.status, 'contractor_id', r.contractor_id, 'scheduled_start_at', r.scheduled_start_at,
        'matching_status', r.matching_status, 'commercial', payment, 'terms', private.request_agreed_terms(r)),
      assessment) returning id into op_id;
  if _kind = 'customer_cancel' then
    perform set_config('mercurius.cancel_evidence', r.id::text || ':operation:' || op_id::text, true);
    perform public.transition_job_status(r.id, 'cancelled', btrim(_reason),
      jsonb_build_object('operation_key', _operation_key, 'operation_id', op_id, 'policy_assessment', assessment));
  elsif _kind = 'provider_cancel' or (_kind = 'no_show' and is_admin) then
    inside := coalesce((assessment->>'inside_search_deadline')::boolean, false);
    update public.job_match_attempts set outcome = 'withdrawn', withdrawn_at = now(), reason = btrim(_reason)
      where service_request_id = r.id and outcome = 'pending';
    -- A plan visit is not offered to other providers (DEC-2026-049 item 8; E7), and a withdrawal within
    -- 24 hours of the appointment goes to operations without an automatic offer (E5).
    update public.service_requests set contractor_id = null, status = 'pending',
      matching_status = case when visit or inside then 'exhausted' else 'awaiting_match' end,
      assigned_at = null, match_expires_at = null where id = r.id;
    if not (visit or inside) then next_offer := private.offer_next_for_request_internal(r.id); end if;
  end if;
  if _kind <> 'customer_cancel' then
    update public.service_requests set needs_admin_review = true where id = r.id;
    insert into public.support_tickets(user_id, subject, description, issue_type, job_id, next_action)
      values (r.customer_id, 'Service operation: ' || replace(_kind, '_', ' '), btrim(_reason), 'schedule_exception', r.id::text,
        case when _kind in ('provider_cancel', 'no_show') and visit then
            'Plan visits are not given to replacement providers (DEC-2026-049 item 8). Record no replacement to refund in full, or arrange an explicit recommitment by the plan provider (operations re-offer on the plan''s terms)'
          when _kind in ('provider_cancel', 'no_show') and inside then
            'Withdrawal within 24 hours of the appointment: decide now. Propose a replacement the homeowner accepts, or record no replacement (full refund)'
          when _kind in ('provider_cancel', 'no_show') then 'Find an acceptable replacement; the homeowner accepts the provider and time. Assess full refund if none is available'
          when _kind = 'reschedule_request' and initiator = 'provider' then
            'The homeowner answers the provider''s proposed time. If they decline and the provider can''t keep the appointment, record the provider''s withdrawal (CFG-007)'
          else 'Review evidence, policy and proposed next step' end);
  end if;
  perform public.log_job_event(r.id, 'status_changed', auth.uid(), jsonb_build_object('action', _kind,
    'operation_key', _operation_key, 'operation_id', op_id, 'reason', btrim(_reason), 'assessment', assessment));
  for recipient in select r.customer_id union select user_id from public.contractors where id = r.contractor_id
      union select user_id from public.user_roles where role = 'admin' loop
    if recipient is not null then
      perform public.notify_user(recipient, 'job_status', 'info', 'Service update',
        case when recipient = r.customer_id
          then replace(_kind, '_', ' ') || ' recorded. The reason is shown with the service.'
          -- The job's provider reads a reschedule request's reason in job_schedule history. A
          -- cancellation's or withdrawal's reason is not on any reader the provider can open (and a
          -- withdrawn provider loses the service), so their row promises nothing.
          when recipient = (select c.user_id from public.contractors c where c.id = r.contractor_id)
          then replace(_kind, '_', ' ') || ' recorded.'
            || case when _kind = 'reschedule_request' then ' The reason is in the service''s schedule history.' else '' end
          else replace(_kind, '_', ' ') || ': ' || btrim(_reason) end,
        '/notifications', r.id, r.contractor_id);
    end if;
  end loop;
  return assessment || jsonb_build_object('operation_id', op_id);
end $function$
$old$);
select is((select string_agg(name || '=' || (md5(def) = baseline)::text, ',' order by name) from old_defs),
  'admin_decide_dispute=true,admin_propose_replacement=true,admin_record_waiver_adjustment=true,admin_suspend_package=true,'
  || 'admin_transition_job_status_expected=true,create_job_offer=true,moderate_job_review=true,record_job_operation=true',
  'C0: each stored pre-migration definition has its baseline md5');
select is((select count(*)::int from old_defs d join pg_proc p on p.proname = d.name and p.pronamespace = 'public'::regnamespace
    where md5(pg_get_functiondef(p.oid)) = d.baseline), 0, 'C0: and none of the eight live definitions still has it');
do $$
declare d record;
begin
  for d in select * from old_defs loop
    execute replace(d.def, 'CREATE OR REPLACE FUNCTION public.' || d.name || '(', 'CREATE FUNCTION pg_temp.old_' || d.name || '(');
  end loop;
end $$;

-- ===================================================================================================
-- Fixtures. One admin (u 3) so the recipient count is a literal. A "world" w is one homeowner, one ZIP,
-- providers A (user), B (user), N (no user, legacy eligibility; M1 plan F-13), F (user, a fixed offering
-- that the off offer_terms gate blocks), and one request. Worlds w and w + 50 are equivalent (same
-- states and texts, distinct IDs) for T-A11.
-- ===================================================================================================
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('a1530000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.c(n integer) returns uuid language sql immutable as $$ select ('a1531000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.r(n integer) returns uuid language sql immutable as $$ select ('a1532000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.k(n integer) returns uuid language sql immutable as $$ select ('a1534000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.pkg(n integer) returns uuid language sql immutable as $$ select ('a1539000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.adm() returns uuid language sql immutable as $$ select pg_temp.u(3) $$;
create function pg_temp.at(hours numeric) returns timestamptz language sql stable as
  $$ select date_trunc('minute', now() + make_interval(mins => (hours * 60)::int)) $$;

insert into auth.users(id, email) values (pg_temp.adm(), 'm1a-admin@example.invalid');
delete from public.user_roles where role = 'admin';
insert into public.user_roles(user_id, role) values (pg_temp.adm(), 'admin');
select is((select array_agg(user_id) from public.user_roles where role = 'admin'), array[pg_temp.adm()], 'fixture: exactly one admin, u 3');
insert into public.service_categories(id, name) values ('synthetic-m1a-cat', 'Synthetic M1-A');
insert into public.services_catalog(id, name, category_id, one_time_price, weekly_price, monthly_price, default_frequency, available_frequencies, is_active)
  values ('synthetic-m1a-svc', 'Synthetic M1-A service', 'synthetic-m1a-cat', 60, 40, 120, 'one-time', '{one-time,weekly}', true);

-- Runs `statement` as user `who` (role authenticated) and returns its text result.
create function pg_temp.call(who uuid, statement text) returns text language plpgsql as $$
declare result text;
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', who)::text, true);
  perform set_config('role', 'authenticated', true);
  execute statement into result;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
  return result;
exception when others then
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
  raise;
end $$;
create function pg_temp.err(statement text) returns text language plpgsql as $$
begin
  execute statement; return 'ok';
exception when others then return sqlstate;
end $$;
create function pg_temp.try(statement text) returns text language plpgsql as $$
declare result text;
begin
  execute statement into result; return result;
exception when others then return 'error ' || sqlstate || ' ' || sqlerrm;
end $$;
create function pg_temp.errm(statement text) returns text language plpgsql as $$
begin
  execute statement; return 'ok';
exception when others then return sqlstate || ' ' || sqlerrm;
end $$;

create function pg_temp.world(w integer, members text, hours numeric default 100, mode text default 'accepted') returns void
language plpgsql as $$
declare zip text := '0' || (1500 + w)::text;
begin
  insert into auth.users(id, email) select pg_temp.u(n), 'm1a-' || n || '@example.invalid' from unnest(array[1000 + w, 2000 + w, 3000 + w, 5000 + w]) n;
  delete from public.user_roles where user_id in (pg_temp.u(2000 + w), pg_temp.u(3000 + w), pg_temp.u(5000 + w));
  insert into public.user_roles(user_id, role) select pg_temp.u(n), 'vendor' from unnest(array[2000 + w, 3000 + w, 5000 + w]) n;
  insert into public.coverage_areas(zip_code, city, is_active, has_waitlist) values (zip, 'Synthetic M1-A', true, false);
  insert into public.contractors(id, user_id, name, is_active, marketing_enabled)
    select pg_temp.c(n * 1000 + w), case n when 1 then pg_temp.u(2000 + w) when 2 then pg_temp.u(3000 + w) when 5 then pg_temp.u(5000 + w) end,
      'Synthetic M1-A provider ' || l, true, true
    from (values (1, 'A'), (2, 'B'), (3, 'N'), (5, 'F')) v(n, l) where n = 1 or position(l in members) > 0;
  insert into public.contractor_service_zips(contractor_id, zip_code) select c.id, zip from public.contractors c
    where c.id in (pg_temp.c(1000 + w), pg_temp.c(2000 + w), pg_temp.c(3000 + w), pg_temp.c(5000 + w));
  insert into public.vendor_packages(id, contractor_id, service_id, name, pricing_mode, default_frequency, is_active, needs_review, included_scope)
    select pg_temp.pkg(n * 1000 + w), pg_temp.c(n * 1000 + w), 'synthetic-m1a-svc', 'Synthetic M1-A quote', 'custom_quote', 'one-time', true, false, '{}'
    from unnest(array[1, 2, 3]) n where exists (select 1 from public.contractors where id = pg_temp.c(n * 1000 + w));
  insert into public.vendor_packages(id, contractor_id, service_id, name, pricing_mode, default_frequency, is_active, needs_review, included_scope)
    values (pg_temp.pkg(1100 + w), pg_temp.c(1000 + w), 'synthetic-m1a-svc', 'Synthetic M1-A weekly quote', 'custom_quote', 'weekly', true, false, '{}');
  if position('F' in members) > 0 then
    insert into public.vendor_packages(id, contractor_id, service_id, name, pricing_mode, default_frequency, is_active, needs_review, included_scope)
      values (pg_temp.pkg(5000 + w), pg_temp.c(5000 + w), 'synthetic-m1a-svc', 'Synthetic M1-A fixed', 'fixed', 'one-time', true, false, '{Mowing}');
    insert into public.package_tiers(package_id, name, price, frequency, sort_order, rule_conditions)
      values (pg_temp.pkg(5000 + w), 'One time', 70, 'one-time', 0, '[]');
  end if;
  if mode = 'plan' then
    -- A weekly plan with A (r 100 + w) and its visit r w, offered to and accepted by A (SQL 134 r30/r11).
    insert into public.service_requests(id, customer_id, contractor_id, service_type, address, service_catalog_id, status, matching_status,
      frequency, zip_code, scheduled_start_at)
      values (pg_temp.r(100 + w), pg_temp.u(1000 + w), pg_temp.c(1000 + w), 'Synthetic M1-A plan', 'Synthetic address', 'synthetic-m1a-svc',
        'scheduled', 'matched', 'weekly', zip, pg_temp.at(hours));
    insert into public.service_requests(id, customer_id, service_type, address, service_catalog_id, frequency, zip_code,
      preferred_contractor_id, recurrence_parent_id, occurrence_key)
      values (pg_temp.r(w), pg_temp.u(1000 + w), 'Synthetic M1-A service', 'Synthetic address', 'synthetic-m1a-svc', 'weekly', zip,
        pg_temp.c(1000 + w), pg_temp.r(100 + w), pg_temp.k(9000 + w));
    perform private.create_job_offer_internal(pg_temp.r(w), pg_temp.c(1000 + w), pg_temp.pkg(1100 + w), null, false);
    perform pg_temp.call(pg_temp.u(2000 + w), format('select public.vendor_accept_job(%L)::text', pg_temp.r(w)));
    update public.service_requests set scheduled_start_at = pg_temp.at(hours) where id = pg_temp.r(w);
    return;
  end if;
  insert into public.service_requests(id, customer_id, service_type, address, service_catalog_id, frequency, zip_code, preferred_contractor_id)
    values (pg_temp.r(w), pg_temp.u(1000 + w), 'Synthetic M1-A service', 'Synthetic address', 'synthetic-m1a-svc', 'one-time', zip,
      case when position('P' in members) > 0 then pg_temp.c(1000 + w) end);
  if mode = 'accepted' then
    perform private.create_job_offer_internal(pg_temp.r(w), pg_temp.c(1000 + w), pg_temp.pkg(1000 + w), null, false);
    perform pg_temp.call(pg_temp.u(2000 + w), format('select public.vendor_accept_job(%L)::text', pg_temp.r(w)));
    update public.service_requests set scheduled_start_at = pg_temp.at(hours) where id = pg_temp.r(w);
  elsif mode = 'offeredN' then
    perform private.create_job_offer_internal(pg_temp.r(w), pg_temp.c(3000 + w), pg_temp.pkg(3000 + w), null, false);
    update public.service_requests set scheduled_start_at = pg_temp.at(hours) where id = pg_temp.r(w);
  end if;
end $$;

-- Labels for fixture accounts, independent of the world.
create function pg_temp.who(id uuid) returns text language sql immutable as $$
  select case when id is null then '-' when id = pg_temp.adm() then 'admin' else
    case (right(id::text, 12)::bigint / 1000) when 1 then 'H' when 2 then 'A' when 3 then 'B' when 5 then 'F' else 'other' end end $$;

create function pg_temp.cw(id uuid) returns text language sql immutable as $$
  select case when id is null then '-' else
    case (right(id::text, 12)::bigint / 1000) when 1 then 'cA' when 2 then 'cB' when 3 then 'cN' when 5 then 'cF' else 'other' end end $$;

-- The notifications written since the last mark().
create temp table seen(id uuid primary key);
create function pg_temp.mark() returns void language sql as $$
  delete from seen; insert into seen select id from public.notifications $$;
create function pg_temp.fresh() returns setof public.notifications language sql stable as $$
  select n.* from public.notifications n where not exists (select 1 from seen s where s.id = n.id) $$;
create function pg_temp.sessions() returns bigint language sql stable as $$ select count(*) from private.audit_capture_sessions $$;
create function pg_temp.comms() returns bigint language sql stable as $$ select count(*) from private.audit_communications $$;
create function pg_temp.captures() returns bigint language sql stable as $$ select count(*) from private.audit_communication_captures $$;

-- One capture, compared with the notification delta measured since the last mark():
-- notes=<delta>|cap=<count>/<min>/<max>|same=<captured IDs = new notification IDs>|copied=<metadata equal>|<recipient:title,...>
create function pg_temp.summary(p_source text, p_row text) returns text language sql stable as $$
  with c as (select * from private.audit_communication_captures where source = p_source and audit_row_id = p_row),
  m as (select m.* from private.audit_communications m join c using (capture_id))
  select concat_ws('|',
    'notes=' || (select count(*) from pg_temp.fresh()),
    'cap=' || coalesce((select communication_count || '/' || expected_min || '/' || expected_max from c), 'none'),
    'same=' || ((select coalesce(array_agg(id order by id), '{}') from pg_temp.fresh())
      = (select coalesce(array_agg(notification_id order by notification_id), '{}') from m))::text,
    'copied=' || (not exists (select 1 from m join public.notifications x on x.id = m.notification_id
      where (x.user_id, x.type, x.severity, x.title, x.link) is distinct from (m.recipient_id, m.type, m.severity, m.title, m.link)))::text,
    coalesce((select string_agg(pg_temp.who(recipient_id) || ':' || title, ',' order by pg_temp.who(recipient_id) collate "C", title collate "C") from m), '')) $$;

-- P-04 (record_job_operation) as `who` on world w; the summary plus the matcher's new runs and offers.
create temp table ops(key integer primary key, w integer, result jsonb);
create function pg_temp.p04(who uuid, w integer, p_key integer, kind text, starts timestamptz default null, old boolean default false)
returns text language plpgsql as $$
declare runs0 bigint; offers0 bigint; res jsonb;
begin
  perform pg_temp.mark();
  runs0 := (select count(*) from private.matching_runs where request_id = pg_temp.r(w));
  offers0 := (select count(*) from public.job_match_attempts where service_request_id = pg_temp.r(w));
  -- A failed command is reported as a value, so a mutation fails the named check instead of the file.
  begin
    res := pg_temp.call(who, format('select %s(%L, %L, %L, %L, %L)::text', case when old then 'pg_temp.old_record_job_operation' else 'public.record_job_operation' end,
      pg_temp.r(w), pg_temp.k(p_key), kind, 'Synthetic M1-A operation', starts))::jsonb;
  exception when others then
    return 'error ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into ops values (p_key, w, res) on conflict (key) do update set result = excluded.result;
  return pg_temp.summary('job_operations', res->>'operation_id')
    || '|runs=' || coalesce((select string_agg(outcome || coalesce('/' || exhaustion_kind, ''), ',' order by created_at, id)
      from (select * from private.matching_runs where request_id = pg_temp.r(w) order by created_at, id offset runs0) x), '')
    || '|offers=' || ((select count(*) from public.job_match_attempts where service_request_id = pg_temp.r(w)) - offers0);
end $$;

-- What participants can see of world w, with the world's IDs replaced by labels and every other ID by "ID".
create function pg_temp.norm(t text, w integer) returns text language sql immutable as $$
  -- Generated ids (uuids, and the bigint correction id) are placeholders; world ids keep their names.
  select regexp_replace(regexp_replace(
    replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(t,
      pg_temp.r(w)::text, 'R'), pg_temp.r(100 + w)::text, 'RP'), pg_temp.u(1000 + w)::text, 'H'), pg_temp.u(2000 + w)::text, 'A'),
      pg_temp.u(3000 + w)::text, 'B'), pg_temp.u(5000 + w)::text, 'F'), pg_temp.c(1000 + w)::text, 'cA'), pg_temp.c(2000 + w)::text, 'cB'),
      pg_temp.c(3000 + w)::text, 'cN'), pg_temp.c(5000 + w)::text, 'cF'), pg_temp.pkg(1000 + w)::text, 'pA'), pg_temp.pkg(2000 + w)::text, 'pB'),
      pg_temp.pkg(3000 + w)::text, 'pN'),
    '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', 'ID', 'g'), '"id": [0-9]+', '"id": N', 'g') $$;
create function pg_temp.reader(who uuid, fn text, job uuid) returns text language plpgsql as $$
begin
  return pg_temp.call(who, format('select public.%I(%L)::text', fn, job));
exception when others then return 'refused ' || sqlstate;
end $$;
create function pg_temp.view(w integer) returns text language sql as $$
  select pg_temp.norm(concat_ws(E'\n',
    'notifications: ' || coalesce((select string_agg(line, ' ; ' order by line collate "C") from (
      select pg_temp.norm(concat_ws('~', pg_temp.who(n.user_id), n.type, n.severity, n.title, n.body, n.link,
        n.related_request_id::text, n.related_contractor_id::text, (n.read_at is null)::text), w) as line
      from public.notifications n where n.related_request_id in (pg_temp.r(w), pg_temp.r(100 + w))
        or n.related_contractor_id in (pg_temp.c(1000 + w), pg_temp.c(2000 + w), pg_temp.c(3000 + w), pg_temp.c(5000 + w))) x), ''),
    'events: ' || coalesce((select string_agg(line, ' ; ' order by line collate "C") from (
      select pg_temp.norm(concat_ws('~', e.event_type::text, pg_temp.who(e.actor_id), e.metadata::text), w) as line
      from public.job_events e where e.job_id = pg_temp.r(w)) x), ''),
    'request: ' || (select concat_ws('~', s.status::text, s.matching_status, s.contractor_id::text, s.needs_admin_review::text,
        s.match_attempt_count::text, s.pricing_mode, s.quote_only::text, s.base_amount::text, s.resolved_price::text, s.total_amount::text,
        s.disputed::text, s.dispute_resolution, (s.scheduled_start_at - now())::text, (s.match_expires_at - now())::text)
      from public.service_requests s where s.id = pg_temp.r(w)),
    'offers: ' || coalesce((select string_agg(concat_ws('~', a.contractor_id::text, a.package_id::text, a.outcome, a.offer_path, a.base_price::text,
        a.effective_price::text, a.rank_order::text, a.attempt_number::text, a.reason, (a.expires_at - now())::text), ' ; ' order by a.attempt_number)
      from public.job_match_attempts a where a.service_request_id = pg_temp.r(w)), ''),
    'terms: ' || (select count(*) from public.job_offer_terms t where t.request_id = pg_temp.r(w)),
    'runs: ' || coalesce((select string_agg(concat_ws('~', m.outcome, m.exhaustion_kind, m.previous_matching_status, m.plan_visit::text,
        m.eligible_providers::text, m.previously_offered::text, m.gate_blocked::text, m.other_blocked::text, m.offerable_providers::text,
        pg_temp.who(m.actor_id)), ' ; ' order by m.created_at) from private.matching_runs m where m.request_id = pg_temp.r(w)), ''),
    'tickets: ' || coalesce((select string_agg(line, ' ; ' order by line collate "C") from (
      select concat_ws('~', pg_temp.who(t.user_id), t.subject, t.description, t.issue_type, t.status, t.next_action) as line
      from public.support_tickets t where t.job_id = pg_temp.r(w)::text) x), ''),
    'fulfillment H: ' || pg_temp.reader(pg_temp.u(1000 + w), 'job_fulfillment', pg_temp.r(w)),
    'schedule H: ' || pg_temp.reader(pg_temp.u(1000 + w), 'job_schedule', pg_temp.r(w)),
    'dispute H: ' || pg_temp.reader(pg_temp.u(1000 + w), 'dispute_detail', pg_temp.r(w)),
    'dispute A: ' || pg_temp.reader(pg_temp.u(2000 + w), 'dispute_detail', pg_temp.r(w)),
    'reviews: ' || coalesce((select string_agg(concat_ws('~', v.moderation_state, v.moderation_criterion, v.moderation_version::text), ' ; ')
      from public.reviews v where v.service_request_id = pg_temp.r(w)), ''),
    'packages: ' || coalesce((select string_agg(concat_ws('~', p.name, p.is_active::text), ' ; ' order by p.name, p.default_frequency)
      from public.vendor_packages p where p.contractor_id in (pg_temp.c(1000 + w), pg_temp.c(2000 + w), pg_temp.c(3000 + w), pg_temp.c(5000 + w))), ''),
    'corrections A: ' || pg_temp.call(pg_temp.u(2000 + w), 'select public.vendor_my_package_price_corrections()::text')
  ), w) $$;
create function pg_temp.same(w_new integer, w_old integer) returns boolean language sql as $$ select pg_temp.view(w_new) = pg_temp.view(w_old) $$;

-- ===================================================================================================
-- T-A13  P-04 record_job_operation: every message the command causes (plan §3.5.1). R = the loop's
-- distinct recipients: homeowner H, the provider's user before the withdrawal, and the one admin.
-- Each new-definition case runs on world w; its old-definition twin runs on world w + 50 (T-A11).
-- ===================================================================================================
select pg_temp.world(1, 'B');   select pg_temp.world(51, 'B');
select pg_temp.world(2, 'B');   select pg_temp.world(52, 'B');
select pg_temp.world(3, 'N');   select pg_temp.world(53, 'N');
select pg_temp.world(4, 'PB');  select pg_temp.world(54, 'PB');
select pg_temp.world(5, '');    select pg_temp.world(55, '');
select pg_temp.world(6, 'F');   select pg_temp.world(56, 'F');
select pg_temp.world(7, 'B', 10); select pg_temp.world(57, 'B', 10);
select pg_temp.world(8, 'B', 100, 'plan'); select pg_temp.world(58, 'B', 100, 'plan');
select pg_temp.world(9, 'B');   select pg_temp.world(59, 'B');
select pg_temp.world(10, 'N', 100, 'offeredN'); select pg_temp.world(60, 'N', 100, 'offeredN');
select pg_temp.world(11, 'B');  select pg_temp.world(61, 'B');
select is((select string_agg(pg_temp.cw(contractor_id) || '/' || status::text || '/' || matching_status, ',' order by id) from public.service_requests
    where id in (pg_temp.r(1), pg_temp.r(5), pg_temp.r(8), pg_temp.r(10))),
  'cA/scheduled/matched,cA/scheduled/matched,cA/scheduled/matched,cN/matched/offered',
  'fixture: worlds 1, 5 and 8 (a plan visit) are scheduled with A; world 10 is offered to N, which has no user');

-- W-1  A withdraws; B (with a user) is offered: H + A + admin + B = 4.
select is(pg_temp.p04(pg_temp.u(2001), 1, 11, 'provider_cancel'),
  'notes=4|cap=4/4/4|same=true|copied=true|A:Service update,B:New job offer — respond within four hours,H:Service update,admin:Service update|runs=offered|offers=1',
  'W-1 withdrawal → replacement offer: R + 1 = 4; the offered provider''s message is in the P-04 capture');
select is((select offer_id from private.matching_runs where request_id = pg_temp.r(1) order by created_at desc limit 1),
  (select id from public.job_match_attempts where service_request_id = pg_temp.r(1) and outcome = 'pending'), 'W-1: the run names the returned offer');
-- W-1a  The same, recorded by the admin as a no-show: 4.
select is(pg_temp.p04(pg_temp.adm(), 2, 21, 'no_show'),
  'notes=4|cap=4/4/4|same=true|copied=true|A:Service update,B:New job offer — respond within four hours,H:Service update,admin:Service update|runs=offered|offers=1',
  'W-1a admin no-show → replacement offer: R + 1 = 4');
-- W-2  The replacement is N, which has no user: H + A + admin = 3; no offer message.
select is(pg_temp.p04(pg_temp.u(2003), 3, 31, 'provider_cancel'),
  'notes=3|cap=3/3/3|same=true|copied=true|A:Service update,H:Service update,admin:Service update|runs=offered|offers=1',
  'W-2 replacement offer to a provider with no user: R = 3, no offer message');
select is((select pg_temp.who(c.user_id) || '/' || (c.id = pg_temp.c(3003))::text from public.job_match_attempts a join public.contractors c on c.id = a.contractor_id
    where a.service_request_id = pg_temp.r(3) and a.outcome = 'pending'), '-/true', 'W-2: the pending offer is N''s');
-- W-3  A was the homeowner's preferred provider; another exists, no fallback consent: 4.
select is(pg_temp.p04(pg_temp.u(2004), 4, 41, 'provider_cancel'),
  'notes=4|cap=4/4/4|same=true|copied=true|A:Service update,H:Provider choice needed,H:Service update,admin:Service update|runs=consent_needed|offers=0',
  'W-3 withdrawal → consent needed: R + 1 = 4 ("Provider choice needed" to the homeowner)');
select is((select matching_status from public.service_requests where id = pg_temp.r(4)), 'awaiting_consent', 'W-3: awaiting consent');
-- W-4  No other provider (offers_exhausted); and only a gate-blocked fixed offering (gate_blocked): 4 each.
select is(pg_temp.p04(pg_temp.u(2005), 5, 51, 'provider_cancel'),
  'notes=4|cap=4/4/4|same=true|copied=true|A:Service update,H:Not available yet in your area,H:Service update,admin:Service update|runs=exhausted/offers_exhausted|offers=0',
  'W-4 withdrawal → exhausted (offers_exhausted): R + 1 = 4');
select is((select enabled from private.money_feature_gates where name = 'offer_terms'), false, 'W-4 fixture: the offer_terms gate is off');
select is(pg_temp.p04(pg_temp.u(2006), 6, 61, 'provider_cancel'),
  'notes=4|cap=4/4/4|same=true|copied=true|A:Service update,H:Not available yet in your area,H:Service update,admin:Service update|runs=exhausted/gate_blocked|offers=0',
  'W-4 withdrawal → exhausted (gate_blocked): R + 1 = 4');
-- W-5  No additional matching message: inside 24 hours; and a plan visit. R = 3, no run, no offer.
select is(pg_temp.p04(pg_temp.u(2007), 7, 71, 'provider_cancel'),
  'notes=3|cap=3/3/3|same=true|copied=true|A:Service update,H:Service update,admin:Service update|runs=|offers=0',
  'W-5 withdrawal inside 24 hours: R = 3; the matcher is not called');
select is(pg_temp.p04(pg_temp.u(2008), 8, 81, 'provider_cancel'),
  'notes=3|cap=3/3/3|same=true|copied=true|A:Service update,H:Service update,admin:Service update|runs=|offers=0',
  'W-5 plan-visit withdrawal: R = 3; the matcher is not called');
select is((select string_agg(matching_status, ',' order by id) from public.service_requests where id in (pg_temp.r(7), pg_temp.r(8))),
  'exhausted,exhausted', 'W-5: both set exhausted by the command, as before');
-- W-6  A homeowner cancellation with a provider user: R 3 + "Job cancelled" to H and A = 5; offered to N
-- (no user): R 2 (H, admin) + "Job cancelled" to H = 3.
select is(pg_temp.p04(pg_temp.u(1009), 9, 91, 'customer_cancel'),
  'notes=5|cap=5/5/5|same=true|copied=true|A:Job cancelled,A:Service update,H:Job cancelled,H:Service update,admin:Service update|runs=|offers=0',
  'W-6 customer_cancel with a provider user: R + 2 = 5; both cancellation notices are captured');
select is(pg_temp.p04(pg_temp.u(1010), 10, 101, 'customer_cancel'),
  'notes=3|cap=3/3/3|same=true|copied=true|H:Job cancelled,H:Service update,admin:Service update|runs=|offers=0',
  'W-6 customer_cancel, provider without a user: R + 1 = 3');
-- W-7  A provider's reschedule request: R = 3.
select is(pg_temp.p04(pg_temp.u(2011), 11, 111, 'reschedule_request', pg_temp.at(200)),
  'notes=3|cap=3/3/3|same=true|copied=true|A:Service update,H:Service update,admin:Service update|runs=|offers=0',
  'W-7 reschedule_request by the provider: R = 3');

-- W-8  Replay. A provider who withdrew is no longer a participant, so its retry is refused (42501) before
-- the replay check, as before M1-A. The admin stays a participant: admin no-shows that end in an offer
-- (W-1a), consent needed and exhaustion are replayed with the same key and return the recorded operation.
select pg_temp.world(18, 'PB'); select pg_temp.world(19, '');
select is(pg_temp.p04(pg_temp.adm(), 18, 181, 'no_show'),
  'notes=4|cap=4/4/4|same=true|copied=true|A:Service update,H:Provider choice needed,H:Service update,admin:Service update|runs=consent_needed|offers=0',
  'W-8 fixture: admin no-show → consent needed, 4');
select is(pg_temp.p04(pg_temp.adm(), 19, 191, 'no_show'),
  'notes=4|cap=4/4/4|same=true|copied=true|A:Service update,H:Not available yet in your area,H:Service update,admin:Service update|runs=exhausted/offers_exhausted|offers=0',
  'W-8 fixture: admin no-show → exhausted, 4');
create temp table w8(n bigint[]);
create function pg_temp.totals() returns bigint[] language sql stable as $$
  select array[pg_temp.sessions(), pg_temp.comms(), pg_temp.captures(), (select count(*) from private.matching_runs),
    (select count(*) from public.job_match_attempts), (select count(*) from public.notifications), (select count(*) from public.job_operations),
    (select count(*) from public.support_tickets), (select count(*) from public.job_events)] $$;
insert into w8 select pg_temp.totals();
create function pg_temp.replay(who uuid, w integer, p_key integer, kind text) returns text language sql as $$
  select pg_temp.call(who, format('select public.record_job_operation(%L, %L, %L, ''Synthetic M1-A operation'')::text', pg_temp.r(w), pg_temp.k(p_key), kind)) $$;
select is(pg_temp.replay(pg_temp.adm(), 2, 21, 'no_show')::jsonb, (select result from ops where key = 21), 'W-8 replay of W-1a (offer) returns the recorded operation');
select is(pg_temp.replay(pg_temp.adm(), 18, 181, 'no_show')::jsonb, (select result from ops where key = 181), 'W-8 replay of consent needed returns the recorded operation');
select is(pg_temp.replay(pg_temp.adm(), 19, 191, 'no_show')::jsonb, (select result from ops where key = 191), 'W-8 replay of exhaustion returns the recorded operation');
select is(pg_temp.replay(pg_temp.u(1009), 9, 91, 'customer_cancel')::jsonb, (select result from ops where key = 91), 'W-8 replay of W-6 returns the recorded operation');
select is(pg_temp.err(format('select pg_temp.replay(%L, 1, 11, ''provider_cancel'')', pg_temp.u(2001))), '42501', 'W-8 the withdrawn provider''s retry of W-1 is refused, as before');
select is(pg_temp.err(format('select pg_temp.replay(%L, 4, 41, ''provider_cancel'')', pg_temp.u(2004))), '42501', 'W-8 and of W-3');
select is(pg_temp.err(format('select pg_temp.replay(%L, 5, 51, ''provider_cancel'')', pg_temp.u(2005))), '42501', 'W-8 and of W-4');
select is(pg_temp.totals(), (select n from w8),
  'W-8: no new session, communication, capture, run, offer, notification, operation, ticket or event');

-- W-9  Rollback: a fault on the closed-capture insert (as SQL 120's test_claim_fault) undoes W-1 and W-4 entirely.
create function pg_temp.fault() returns trigger language plpgsql as $$
begin raise exception 'synthetic M1-A fault' using errcode = 'P0001'; end $$;
create function pg_temp.state(w integer) returns text language sql as $$
  select concat_ws('|', (select s::text from public.service_requests s where s.id = pg_temp.r(w)),
    (select count(*) from public.job_operations where job_id = pg_temp.r(w)),
    (select count(*) from public.job_match_attempts where service_request_id = pg_temp.r(w)),
    (select string_agg(outcome, ',' order by attempt_number) from public.job_match_attempts where service_request_id = pg_temp.r(w)),
    (select count(*) from private.matching_runs where request_id = pg_temp.r(w)),
    (select count(*) from public.notifications), pg_temp.sessions(), pg_temp.comms(), pg_temp.captures(),
    (select count(*) from public.support_tickets where job_id = pg_temp.r(w)::text), (select count(*) from public.job_events where job_id = pg_temp.r(w))) $$;
select pg_temp.world(12, 'B'); select pg_temp.world(13, '');
create temp table w9(w integer primary key, before text);
insert into w9 select w, pg_temp.state(w) from unnest(array[12, 13]) w;
create trigger m1a_fault before insert on private.audit_communication_captures for each row execute function pg_temp.fault();
select is(pg_temp.err(format('select pg_temp.call(%L, %L)', pg_temp.u(2012),
    format('select public.record_job_operation(%L, %L, ''provider_cancel'', ''Synthetic M1-A operation'')::text', pg_temp.r(12), pg_temp.k(121)))),
  'P0001', 'W-9 W-1 with a fault on the closed-capture insert fails');
select is(pg_temp.err(format('select pg_temp.call(%L, %L)', pg_temp.u(2013),
    format('select public.record_job_operation(%L, %L, ''provider_cancel'', ''Synthetic M1-A operation'')::text', pg_temp.r(13), pg_temp.k(131)))),
  'P0001', 'W-9 W-4 with the fault fails');
drop trigger m1a_fault on private.audit_communication_captures;
select is((select string_agg((pg_temp.state(w) = before)::text, ',' order by w) from w9), 'true,true',
  'W-9: nothing remains: no operation, offer, run, notification, ticket, event, session, communication or capture; the request row is as before');

-- W-10  A caught exception around W-1: the caller's subtransaction undoes it all; the outer transaction commits.
select pg_temp.world(14, 'B');
insert into w9 values (14, pg_temp.state(14));
create function pg_temp.w10() returns text language plpgsql as $$
begin
  begin
    perform pg_temp.call(pg_temp.u(2014), format('select public.record_job_operation(%L, %L, ''provider_cancel'', ''Synthetic M1-A operation'')::text',
      pg_temp.r(14), pg_temp.k(141)));
    raise exception 'synthetic M1-A caller failure' using errcode = 'P0001';
  exception when sqlstate 'P0001' then null;
  end;
  return coalesce(current_setting('mercurius.audit_capture', true), '');
end $$;
select is(pg_temp.w10(), '', 'W-10: after the caught exception the capture pointer is empty');
select is(pg_temp.state(14), (select before from w9 where w = 14), 'W-10: nothing remains');
select lives_ok('set constraints all immediate', 'W-10: the outer transaction can commit (every capture so far is closed)');
set constraints all deferred;

-- X-1  An extra message: a test trigger on job_operations sends one more. end must refuse (count above expected).
select pg_temp.world(15, 'B');
create function pg_temp.extra() returns trigger language plpgsql as $$
begin
  perform public.notify_user((select customer_id from public.service_requests where id = new.job_id), 'job_status', 'info', 'Synthetic extra', 'x', '/dashboard');
  return null;
end $$;
create trigger m1a_extra after insert on public.job_operations for each row execute function pg_temp.extra();
select is(pg_temp.errm(format('select pg_temp.call(%L, %L)', pg_temp.u(2015),
    format('select public.record_job_operation(%L, %L, ''provider_cancel'', ''Synthetic M1-A operation'')::text', pg_temp.r(15), pg_temp.k(151)))),
  '55000 audit capture message count outside expected range', 'X-1: an extra message makes end fail; the expected count is not taken from the captured rows');
drop trigger m1a_extra on public.job_operations;

-- X-2  A missing message: record_matching_run replaced (in a subtransaction undone afterwards) by a copy that skips the notice.
select pg_temp.world(16, '');
create function pg_temp.x2() returns text language plpgsql as $$
declare result text;
begin
  begin
    execute regexp_replace(pg_get_functiondef('private.record_matching_run(public.service_requests,text,text,uuid,integer[])'::regprocedure),
      'if p_outcome in \(''consent_needed'', ''exhausted''\) and not plan_visit', 'if false and not plan_visit');
    result := pg_temp.errm(format('select pg_temp.call(%L, %L)', pg_temp.u(2016),
      format('select public.record_job_operation(%L, %L, ''provider_cancel'', ''Synthetic M1-A operation'')::text', pg_temp.r(16), pg_temp.k(161))));
    raise exception 'undo' using errcode = 'P0001', detail = result;
  exception when sqlstate 'P0001' then
    get stacked diagnostics result = pg_exception_detail;
  end;
  return result;
end $$;
select is(pg_temp.x2(), '55000 audit capture message count outside expected range',
  'X-2: a matcher that skips its notice makes end fail (count below expected)');
select is(md5(pg_get_functiondef('private.record_matching_run(public.service_requests,text,text,uuid,integer[])'::regprocedure)),
  'c3c01c91f79bc52ee69aeec49ec2329d', 'X-2: record_matching_run is restored');

-- X-3  An inconsistent matcher record: a second run written during W-1.
select pg_temp.world(17, 'B');
create function pg_temp.second_run() returns trigger language plpgsql as $$
begin
  if pg_trigger_depth() = 1 then
    insert into private.matching_runs(request_id, outcome, exhaustion_kind, plan_visit, matching_version, ranking_version,
      eligible_providers, previously_offered, gate_blocked, other_blocked, offerable_providers)
    values (new.request_id, 'exhausted', 'no_eligible_providers', false, 'matching-v1', 'balanced-v2', 0, 0, 0, 0, 0);
  end if;
  return null;
end $$;
create trigger m1a_second_run after insert on private.matching_runs for each row execute function pg_temp.second_run();
select is(pg_temp.errm(format('select pg_temp.call(%L, %L)', pg_temp.u(2017),
    format('select public.record_job_operation(%L, %L, ''provider_cancel'', ''Synthetic M1-A operation'')::text', pg_temp.r(17), pg_temp.k(171)))),
  '55000 matcher wrote more than one run', 'X-3: two new runs make the expectation helper refuse');
drop trigger m1a_second_run on private.matching_runs;

-- ===================================================================================================
-- T-A11 for P-04  The old definition on the twin world w + 50, then the participant views and the
-- returned values compared after normalizing IDs (plan §3.12): the same decision, old against new.
-- ===================================================================================================
create temp table rets(key integer primary key, w integer, ret text);
create function pg_temp.p04_old(name text, w integer, p_key integer, kind text, actor text, starts timestamptz default null) returns text
language plpgsql as $$
declare who_new uuid := case actor when 'A' then pg_temp.u(2000 + w) when 'H' then pg_temp.u(1000 + w) else pg_temp.adm() end;
  who_old uuid := case actor when 'A' then pg_temp.u(2050 + w) when 'H' then pg_temp.u(1050 + w) else pg_temp.adm() end;
  s text;
begin
  s := pg_temp.p04(who_old, w + 50, p_key + 5000, kind, starts, true);
  return concat_ws('|', split_part(s, '|', 1), split_part(s, '|', 2),
    'view=' || pg_temp.same(w, w + 50)::text,
    'return=' || (pg_temp.norm((select result::text from ops where key = p_key), w)
      = pg_temp.norm((select result::text from ops where key = p_key + 5000), w + 50))::text);
end $$;
select is(pg_temp.p04_old('W-1', 1, 11, 'provider_cancel', 'A'), 'notes=4|cap=none|view=true|return=true', 'T-A11 W-1: old and new write the same participant output; the old writes no capture');
select is(pg_temp.p04_old('W-1a', 2, 21, 'no_show', 'admin'), 'notes=4|cap=none|view=true|return=true', 'T-A11 W-1a');
select is(pg_temp.p04_old('W-2', 3, 31, 'provider_cancel', 'A'), 'notes=3|cap=none|view=true|return=true', 'T-A11 W-2');
select is(pg_temp.p04_old('W-3', 4, 41, 'provider_cancel', 'A'), 'notes=4|cap=none|view=true|return=true', 'T-A11 W-3');
select is(pg_temp.p04_old('W-4', 5, 51, 'provider_cancel', 'A'), 'notes=4|cap=none|view=true|return=true', 'T-A11 W-4 offers_exhausted');
select is(pg_temp.p04_old('W-4', 6, 61, 'provider_cancel', 'A'), 'notes=4|cap=none|view=true|return=true', 'T-A11 W-4 gate_blocked');
select is(pg_temp.p04_old('W-5', 7, 71, 'provider_cancel', 'A'), 'notes=3|cap=none|view=true|return=true', 'T-A11 W-5 inside 24 hours');
select is(pg_temp.p04_old('W-5', 8, 81, 'provider_cancel', 'A'), 'notes=3|cap=none|view=true|return=true', 'T-A11 W-5 plan visit');
select is(pg_temp.p04_old('W-6', 9, 91, 'customer_cancel', 'H'), 'notes=5|cap=none|view=true|return=true', 'T-A11 W-6 with a provider user');
select is(pg_temp.p04_old('W-6', 10, 101, 'customer_cancel', 'H'), 'notes=3|cap=none|view=true|return=true', 'T-A11 W-6 without');
select is(pg_temp.p04_old('W-7', 11, 111, 'reschedule_request', 'A', pg_temp.at(200)), 'notes=3|cap=none|view=true|return=true', 'T-A11 W-7');
select ok(pg_temp.view(1) like '%New job offer%' and pg_temp.view(4) like '%Provider choice needed%' and pg_temp.view(9) like '%Job cancelled%',
  'T-A11: the views include the matcher''s offer, the M2 notice and the cancellation notices they compare');

-- ===================================================================================================
-- T-A1 / T-A3 / T-A11  The other seven paths. Each runs the new definition on world w and the old one on
-- world w + 50, then compares the participant views and returned values.
-- ===================================================================================================
-- The audit row of the most recently closed capture.
create function pg_temp.last_row() returns text language sql stable as $$
  select audit_row_id from private.audit_communication_captures order by closed_at desc, capture_id limit 1 $$;
create function pg_temp.fn(name text, old boolean) returns text language sql immutable as $$
  select case when old then 'pg_temp.old_' else 'public.' end || name $$;
create function pg_temp.ret_equal(new_key integer, old_key integer) returns boolean language sql as $$
  select pg_temp.norm((select ret from rets where key = new_key), (select w from rets where key = new_key))
       = pg_temp.norm((select ret from rets where key = old_key), (select w from rets where key = old_key)) $$;
create function pg_temp.run(p_key integer, w integer, who uuid, statement text) returns text language plpgsql as $$
declare ret text;
begin
  perform pg_temp.mark();
  ret := pg_temp.call(who, statement);
  -- A replay keeps the first result on record and returns its own.
  insert into rets values (p_key, w, ret) on conflict (key) do nothing;
  return ret;
end $$;

-- P-01 admin_transition_job_status_expected: every target an admin can reach, in one chain, with the
-- exact count of transition_job_status's notice branch for it. Bounds in code are 0..2 (A-8).
select pg_temp.world(20, ''); select pg_temp.world(70, '');
select pg_temp.world(21, 'N', 100, 'bare'); select pg_temp.world(71, 'N', 100, 'bare');
create function pg_temp.p01(w integer, p_key integer, target text, old boolean default false) returns text language plpgsql as $$
declare stamp timestamptz := (select updated_at from public.service_requests where id = pg_temp.r(w));
begin
  perform set_config('t.stamp' || p_key, stamp::text, true);
  perform pg_temp.run(p_key, w, pg_temp.adm(), format('select %s(%L, %L, %L, %L, %L)::text', pg_temp.fn('admin_transition_job_status_expected', old),
    pg_temp.r(w), stamp, pg_temp.k(p_key), target, 'Synthetic M1-A correction'));
  return pg_temp.summary('admin_request_actions', pg_temp.k(p_key)::text);
end $$;
-- Fixture steps between targets, applied to both worlds as the owner: completion photos, a dispute, its
-- resolution, the homeowner's confirmation and review.
create function pg_temp.p01_prep(w integer, step text) returns void language plpgsql as $$
declare path text := pg_temp.u(2000 + w)::text || '/' || pg_temp.r(w)::text || '/m1a-proof.jpg';
begin
  if step = 'photos' then
    insert into storage.objects(bucket_id, name, owner) values ('job-photos', path, pg_temp.u(2000 + w));
    update public.service_requests set photo_proof_urls = array[path] where id = pg_temp.r(w);
  elsif step = 'dispute' then
    insert into public.disputes(id, job_id, homeowner_id, vendor_id, reason, status)
      values (pg_temp.k(8000 + w), pg_temp.r(w), pg_temp.u(1000 + w), pg_temp.c(1000 + w), 'Synthetic M1-A dispute', 'open');
  elsif step = 'dispute resolved' then
    update public.disputes set status = 'resolved', resolution_notes = 'Synthetic M1-A resolution', resolved_at = now() where id = pg_temp.k(8000 + w);
  elsif step = 'review' then
    update public.service_requests set homeowner_confirmed_at = now() where id = pg_temp.r(w);
    insert into public.reviews(id, service_request_id, customer_id, contractor_id, rating, comment, visibility, moderation_state)
      values (pg_temp.k(7000 + w), pg_temp.r(w), pg_temp.u(1000 + w), pg_temp.c(1000 + w), 5, 'Synthetic M1-A review', 'eligible_for_google', 'published');
  end if;
end $$;
select is(pg_temp.p01(20, 201, 'pending'), 'notes=0|cap=0/0/2|same=true|copied=true|', 'P-01 scheduled → pending: 0, "none sent" recorded');
select is(pg_temp.p01(20, 202, 'matched'), 'notes=0|cap=0/0/2|same=true|copied=true|', 'P-01 pending → matched: 0');
select is(pg_temp.p01(20, 203, 'scheduled'), 'notes=1|cap=1/0/2|same=true|copied=true|H:Your job is scheduled', 'P-01 matched → scheduled: 1');
-- Start-payment rules (CS-5) are outside M1-A and transition_job_status is drift-pinned unchanged, so
-- the start guard is set aside for this one step only, for both worlds alike.
alter table public.service_requests disable trigger guard_fulfillment_start;
select is(pg_temp.p01(20, 204, 'in_progress'), 'notes=1|cap=1/0/2|same=true|copied=true|H:Your pro has started work', 'P-01 scheduled → in_progress: 1');
alter table public.service_requests enable trigger guard_fulfillment_start;
select pg_temp.p01_prep(20, 'photos');
select is(pg_temp.p01(20, 205, 'vendor_completed'), 'notes=1|cap=1/0/2|same=true|copied=true|H:Your job is finished — please confirm',
  'P-01 in_progress → vendor_completed: 1');
select pg_temp.p01_prep(20, 'dispute');
select is(pg_temp.p01(20, 206, 'disputed'), 'notes=0|cap=0/0/2|same=true|copied=true|', 'P-01 vendor_completed → disputed: 0');
select pg_temp.p01_prep(20, 'dispute resolved');
select is(pg_temp.p01(20, 207, 'resolved'), 'notes=0|cap=0/0/2|same=true|copied=true|', 'P-01 disputed → resolved: 0');
select is(pg_temp.p01(20, 208, 'completed'), 'notes=2|cap=2/0/2|same=true|copied=true|A:Job completed,H:Job complete',
  'P-01 resolved → completed with a provider user: 2');
select is(pg_temp.p01(20, 209, 'review_requested'), 'notes=0|cap=0/0/2|same=true|copied=true|', 'P-01 completed → review_requested: 0');
select pg_temp.p01_prep(20, 'review');
select is(pg_temp.p01(20, 210, 'reviewed'), 'notes=0|cap=0/0/2|same=true|copied=true|', 'P-01 review_requested → reviewed: 0');
select is(pg_temp.p01(20, 211, 'closed'), 'notes=0|cap=0/0/2|same=true|copied=true|', 'P-01 reviewed → closed: 0');
update public.service_requests set contractor_id = pg_temp.c(3000 + w), status = 'resolved' from (values (21), (71)) v(w) where id = pg_temp.r(w);
select is(pg_temp.p01(21, 212, 'completed'), 'notes=1|cap=1/0/2|same=true|copied=true|H:Job complete', 'P-01 resolved → completed, provider without a user: 1');
-- T-A3: a replay with the same key returns the recorded result and writes no session.
select set_config('t.sessions', pg_temp.sessions()::text, true);
select is(pg_temp.call(pg_temp.adm(), format('select public.admin_transition_job_status_expected(%L, %L, %L, ''pending'', ''Synthetic M1-A correction'')::text',
    pg_temp.r(20), current_setting('t.stamp201'), pg_temp.k(201)))::jsonb->>'replayed', 'true', 'T-A3 P-01 replay returns the recorded action');
select is(pg_temp.sessions()::text, current_setting('t.sessions'), 'T-A3 P-01 replay opens no capture');
-- T-A11: the same chain with the old definition.
select pg_temp.p01(70, 251, 'pending', true); select pg_temp.p01(70, 252, 'matched', true); select pg_temp.p01(70, 253, 'scheduled', true);
alter table public.service_requests disable trigger guard_fulfillment_start; select pg_temp.p01(70, 254, 'in_progress', true); alter table public.service_requests enable trigger guard_fulfillment_start; select pg_temp.p01_prep(70, 'photos'); select pg_temp.p01(70, 255, 'vendor_completed', true);
select pg_temp.p01_prep(70, 'dispute'); select pg_temp.p01(70, 256, 'disputed', true); select pg_temp.p01_prep(70, 'dispute resolved');
select pg_temp.p01(70, 257, 'resolved', true); select pg_temp.p01(70, 258, 'completed', true); select pg_temp.p01(70, 259, 'review_requested', true);
select pg_temp.p01_prep(70, 'review'); select pg_temp.p01(70, 260, 'reviewed', true); select pg_temp.p01(70, 261, 'closed', true);
select pg_temp.p01(71, 262, 'completed', true);
select ok(pg_temp.same(20, 70) and pg_temp.same(21, 71), 'T-A11 P-01: participant views equal, old against new, over the whole chain');
select is((select count(*) from generate_series(201, 212) g where not pg_temp.ret_equal(g, g + 50))::int, 0, 'T-A11 P-01: every returned value equal');

-- P-03 create_job_offer, and admin_assign_contractor delegating to it.
select pg_temp.world(22, 'BN', 100, 'bare'); select pg_temp.world(72, 'BN', 100, 'bare');
create function pg_temp.p03(w integer, p_key integer, contractor integer, force boolean, old boolean default false) returns text language plpgsql as $$
declare offer uuid;
begin
  offer := pg_temp.run(p_key, w, pg_temp.adm(), format('select %s(%L, %L, %L, null, %L, ''Synthetic M1-A assignment'')::text',
    pg_temp.fn('create_job_offer', old), pg_temp.r(w), pg_temp.c(contractor * 1000 + w), pg_temp.pkg(contractor * 1000 + w), force))::uuid;
  if old then return 'old'; end if;
  return pg_temp.summary('job_events', pg_temp.last_row()) || '|row=' || (select (e.metadata->>'action') || '/' || (e.metadata->>'offer_id' = offer::text)::text
    from public.job_events e where e.id::text = pg_temp.last_row());
end $$;
select is(pg_temp.p03(22, 301, 2, false), 'notes=1|cap=1/1/1|same=true|copied=true|B:New job offer — respond within four hours|row=admin_offer_override/true',
  'P-03 offer to B (with a user): 1, bound to the override event naming the offer');
select is(pg_temp.p03(22, 302, 2, false), 'notes=0|cap=0/0/0|same=true|copied=true||row=admin_offer_override/true',
  'T-A3 P-03 repeated: the existing pending offer is returned, nothing is sent, and "none sent" is recorded on the new override event');
select is(pg_temp.p03(22, 303, 3, true), 'notes=0|cap=0/0/0|same=true|copied=true||row=admin_offer_override/true',
  'P-03 forced offer to N (no user): 0');
select pg_temp.mark();
select is(pg_temp.call(pg_temp.adm(), format('select public.admin_assign_contractor(%L, %L, ''Synthetic M1-A assignment'')::text', pg_temp.r(22), pg_temp.c(1022))), '',
  'P-03 admin_assign_contractor delegates (forced offer to A)');
select is(pg_temp.summary('job_events', pg_temp.last_row()), 'notes=1|cap=1/1/1|same=true|copied=true|A:New job offer — respond within four hours',
  'P-03 the delegated offer to A (with a user): 1');
select pg_temp.p03(72, 351, 2, false, true); select pg_temp.p03(72, 352, 2, false, true); select pg_temp.p03(72, 353, 3, true, true);
select pg_temp.p03(72, 354, 1, true, true);
select ok(pg_temp.same(22, 72), 'T-A11 P-03: participant views equal, old against new');
select ok(pg_temp.ret_equal(301, 351) and pg_temp.ret_equal(303, 353) and (select ret from rets where key = 301) = (select ret from rets where key = 302),
  'T-A11 P-03: returned offers correspond, and the repeated call returned the existing offer');

-- P-05 admin_record_waiver_adjustment: a homeowner reschedule 30 h out (fee), then the waiver.
select pg_temp.world(23, '', 30); select pg_temp.world(73, '', 30);
select is(pg_temp.p04(pg_temp.u(1023), 23, 401, 'reschedule_request', pg_temp.at(60)),
  'notes=3|cap=3/3/3|same=true|copied=true|A:Service update,H:Service update,admin:Service update|runs=|offers=0', 'P-05 fixture: the homeowner reschedule (P-04, R = 3)');
select pg_temp.p04(pg_temp.u(1073), 73, 451, 'reschedule_request', pg_temp.at(60), true);
create function pg_temp.p05(w integer, op_key integer, p_key integer, old boolean default false) returns text language plpgsql as $$
declare op public.job_operations := (select o from public.job_operations o where o.job_id = pg_temp.r(w) and o.operation_key = pg_temp.k(op_key));
begin
  perform pg_temp.run(p_key, w, pg_temp.adm(), format('select %s(%L, %L, ''Synthetic M1-A waiver'', %L)::text',
    pg_temp.fn('admin_record_waiver_adjustment', old), op.id, pg_temp.k(p_key), private.waiver_expected(op)));
  return pg_temp.summary('job_operation_adjustments', (select ret from rets where key = p_key)::jsonb->>'id');
end $$;
select is(pg_temp.p05(23, 401, 402), 'notes=1|cap=1/1/1|same=true|copied=true|H:Exception accepted', 'P-05 waiver: 1');
select set_config('t.sessions', pg_temp.sessions()::text, true);
select is(pg_temp.p05(23, 401, 402), 'notes=0|cap=1/1/1|same=false|copied=true|H:Exception accepted', 'T-A3 P-05 replay: nothing new is sent (so the fresh set differs) and the capture is the original');
select is(pg_temp.sessions()::text, current_setting('t.sessions'), 'T-A3 P-05 replay opens no capture');
select pg_temp.p05(73, 451, 452, true);
select ok(pg_temp.same(23, 73) and pg_temp.ret_equal(402, 452), 'T-A11 P-05: participant views and returns equal, old against new');

-- P-07 admin_decide_dispute: vendor_contacted, then resolved (with transition_job_status to resolved).
select pg_temp.world(24, ''); select pg_temp.world(74, '');
select pg_temp.p01_prep(w, 'dispute') from unnest(array[24, 74]) w;
update public.service_requests set status = 'disputed', disputed = true where id in (pg_temp.r(24), pg_temp.r(74));
create function pg_temp.p07(w integer, p_key integer, from_status text, to_status text, old boolean default false) returns text language plpgsql as $$
begin
  perform pg_temp.run(p_key, w, pg_temp.adm(), format('select %s(%L, %L, %L, 0, %L, ''Synthetic M1-A decision'')::text',
    pg_temp.fn('admin_decide_dispute', old), pg_temp.k(8000 + w), pg_temp.k(p_key), from_status, to_status));
  return pg_temp.summary('dispute_decisions', (select id::text from public.dispute_decisions where request_key = pg_temp.k(p_key)));
end $$;
select is(pg_temp.p07(24, 501, 'open', 'vendor_contacted'), 'notes=1|cap=1/1/1|same=true|copied=true|H:Dispute updated', 'P-07 vendor_contacted: 1');
select is(pg_temp.p07(24, 502, 'vendor_contacted', 'resolved'), 'notes=1|cap=1/1/1|same=true|copied=true|H:Dispute resolved',
  'P-07 resolved: 1 (the transition to resolved sends none)');
select is((select status::text from public.service_requests where id = pg_temp.r(24)), 'resolved', 'P-07 the request moved to resolved');
select set_config('t.sessions', pg_temp.sessions()::text, true);
select is(pg_temp.p07(24, 502, 'vendor_contacted', 'resolved'), 'notes=0|cap=1/1/1|same=false|copied=true|H:Dispute resolved', 'T-A3 P-07 replay: nothing new is sent; the capture is the original');
select is(pg_temp.sessions()::text, current_setting('t.sessions'), 'T-A3 P-07 replay opens no capture');
select pg_temp.p07(74, 551, 'open', 'vendor_contacted', true); select pg_temp.p07(74, 552, 'vendor_contacted', 'resolved', true);
select ok(pg_temp.same(24, 74) and pg_temp.ret_equal(501, 551) and pg_temp.ret_equal(502, 552),
  'T-A11 P-07: dispute_detail for homeowner and provider, notices, events and returns equal, old against new');

-- P-08 moderate_job_review: hide, a stale attempt, publish again.
select pg_temp.world(25, ''); select pg_temp.world(75, '');
update public.service_requests set status = 'completed' where id in (pg_temp.r(25), pg_temp.r(75));
select pg_temp.p01_prep(w, 'review') from unnest(array[25, 75]) w;
create function pg_temp.p08(w integer, p_key integer, state text, criterion text, version integer, old boolean default false) returns text language plpgsql as $$
begin
  perform pg_temp.run(p_key, w, pg_temp.adm(), format('select %s(%L, %L, ''Synthetic M1-A moderation'', %L, %L)::text',
    pg_temp.fn('moderate_job_review', old), pg_temp.k(7000 + w), state, criterion, version));
  return pg_temp.summary('review_history', (select id::text from public.review_history where review_id = pg_temp.k(7000 + w) order by moderation_version desc limit 1));
end $$;
select is(pg_temp.p08(25, 601, 'rejected', 'spam', 0), 'notes=1|cap=1/1/1|same=true|copied=true|H:Review moderation updated', 'P-08 hide: 1');
select set_config('t.totals', pg_temp.totals()::text, true);
select is(pg_temp.err(format('select pg_temp.p08(25, 602, ''published'', null, 0)')), '40001', 'T-A3 P-08 a stale moderation is refused');
select is(pg_temp.totals()::text, current_setting('t.totals'), 'T-A3 P-08 and writes nothing');
select is(pg_temp.p08(25, 603, 'published', null, 1), 'notes=1|cap=1/1/1|same=true|copied=true|H:Review moderation updated', 'P-08 publish again: 1');
select pg_temp.p08(75, 651, 'rejected', 'spam', 0, true); select pg_temp.p08(75, 653, 'published', null, 1, true);
select ok(pg_temp.same(25, 75) and pg_temp.ret_equal(601, 651) and pg_temp.ret_equal(603, 653), 'T-A11 P-08: participant views and returns equal, old against new');

-- P-13 admin_suspend_package: A's package (A has a user): 1; N's (no user): 0; a stale attempt.
select pg_temp.world(26, 'N', 100, 'bare'); select pg_temp.world(76, 'N', 100, 'bare');
create function pg_temp.p13(w integer, p_key integer, package uuid, old boolean default false, stamp timestamptz default null) returns text language plpgsql as $$
begin
  perform pg_temp.run(p_key, w, pg_temp.adm(), format('select %s(%L, %L, ''Synthetic M1-A suspension'')::text',
    pg_temp.fn('admin_suspend_package', old), package, coalesce(stamp, (select updated_at from public.vendor_packages where id = package))));
  return pg_temp.summary('vendor_package_price_corrections', (select max(id)::text from private.vendor_package_price_corrections where package_id = package));
end $$;
select is(pg_temp.p13(26, 701, pg_temp.pkg(1026)), 'notes=1|cap=1/1/1|same=true|copied=true|A:Mercurius paused one of your prices', 'P-13 A''s package: 1');
select is(pg_temp.p13(26, 702, pg_temp.pkg(3026)), 'notes=0|cap=0/0/0|same=true|copied=true|', 'P-13 N''s package (no user): 0, "none sent" recorded');
select set_config('t.totals', pg_temp.totals()::text || pg_temp.captures()::text, true);
select is(pg_temp.err(format('select pg_temp.p13(26, 703, %L, false, now() - interval ''1 day'')', pg_temp.pkg(1126))), '40001', 'T-A3 P-13 a stale suspension is refused');
select is(pg_temp.totals()::text || pg_temp.captures()::text, current_setting('t.totals'), 'T-A3 P-13 and writes nothing');
select pg_temp.p13(76, 751, pg_temp.pkg(1076), true); select pg_temp.p13(76, 752, pg_temp.pkg(3076), true);
select ok(pg_temp.same(26, 76) and pg_temp.ret_equal(701, 751) and pg_temp.ret_equal(702, 752), 'T-A11 P-13: participant views and returns equal, old against new');

-- P-23 admin_propose_replacement: A withdraws, B is offered and accepts, operations propose B.
select pg_temp.world(27, 'B'); select pg_temp.world(77, 'B');
select is(pg_temp.p04(pg_temp.u(2027), 27, 801, 'provider_cancel'),
  'notes=4|cap=4/4/4|same=true|copied=true|A:Service update,B:New job offer — respond within four hours,H:Service update,admin:Service update|runs=offered|offers=1',
  'P-23 fixture: A withdraws, B is offered (P-04, 4)');
select pg_temp.p04(pg_temp.u(2077), 77, 851, 'provider_cancel', null, true);
select pg_temp.call(pg_temp.u(3000 + w), format('select public.vendor_accept_job(%L)::text', pg_temp.r(w))) from unnest(array[27, 77]) w;
create function pg_temp.p23(w integer, p_key integer, old boolean default false) returns text language plpgsql as $$
begin
  perform pg_temp.run(p_key, w, pg_temp.adm(), format('select %s(%L, %L, %L, %L, %L, ''Synthetic M1-A proposal'')::text',
    pg_temp.fn('admin_propose_replacement', old), pg_temp.r(w), pg_temp.k(p_key), pg_temp.at(120), pg_temp.at(120) at time zone 'America/New_York',
    pg_temp.call(pg_temp.adm(), format('select public.job_schedule(%L)::text', pg_temp.r(w)))::jsonb->'replacement'->'admin_expected'));
  return pg_temp.summary('job_replacement_proposals', (select ret from rets where key = p_key)::jsonb->>'id');
end $$;
select is(pg_temp.p23(27, 802), 'notes=1|cap=1/1/1|same=true|copied=true|H:Accept your replacement provider', 'P-23 proposal: 1');
select set_config('t.sessions', pg_temp.sessions()::text, true);
select is(pg_temp.p23(27, 802), 'notes=0|cap=1/1/1|same=false|copied=true|H:Accept your replacement provider', 'T-A3 P-23 replay: nothing new is sent; the capture is the original');
select is(pg_temp.sessions()::text, current_setting('t.sessions'), 'T-A3 P-23 replay opens no capture');
select pg_temp.p23(77, 852, true);
-- The proposals' own ids, sequence numbers and the ids of the rows they name are generated; the rest must agree.
select ok(pg_temp.same(27, 77) and pg_temp.norm(((select ret from rets where key = 802)::jsonb - 'seq')::text, 27)
    = pg_temp.norm(((select ret from rets where key = 852)::jsonb - 'seq')::text, 77),
  'T-A11 P-23: participant views and returns equal, old against new');

-- ===================================================================================================
-- Direct helpers for T-A2, T-A4..T-A8, called as the owner. Each case runs inside pg_temp.err/errm, so its
-- subtransaction (rows, queued commit events and transaction-local settings) is rolled back afterwards.
-- ===================================================================================================
-- notify_user returns nothing, and now() is fixed within the transaction, so the new row is found by difference.
create function pg_temp.note(who uuid) returns uuid language plpgsql as $$
declare before uuid[] := array(select id from public.notifications where user_id = who); id uuid;
begin
  perform public.notify_user(who, 'system', 'info', 'Synthetic M1-A note', 'Synthetic M1-A body', null, null, null);
  select n.id into strict id from public.notifications n where n.user_id = who and not (n.id = any(before));
  return id;
end $$;
create function pg_temp.ptr() returns text language sql stable as $$ select coalesce(current_setting('mercurius.audit_capture', true), '') $$;
-- A row of each source that no capture has bound yet (fixtures and old-definition twins wrote unbound rows).
create function pg_temp.free(p_source text) returns text language sql stable as $$
  select x.id from (
    select e.id::text from public.job_events e where p_source = 'job_events'
    union all select o.id::text from public.job_operations o where p_source = 'job_operations') x(id)
  where not exists (select 1 from private.audit_communication_captures c where c.source = p_source and c.audit_row_id = x.id)
  order by x.id limit 1 $$;
create function pg_temp.bound(p_source text) returns text language sql stable as $$
  select audit_row_id from private.audit_communication_captures where source = p_source order by audit_row_id limit 1 $$;
create function pg_temp.records() returns text language sql stable as $$
  select concat_ws('|', pg_temp.sessions(), pg_temp.comms(), pg_temp.captures(), (select count(*) from public.notifications), 'ptr=' || pg_temp.ptr()) $$;
select is(pg_temp.ptr(), '', 'Between commands nothing is open and the pointer is empty');

-- T-A2  No capture: a message written with nothing open creates no capture row, and the trigger writes nothing.
select set_config('t.records', pg_temp.records(), true);
select ok(pg_temp.note(pg_temp.u(1020)) is not null, 'T-A2 a message is written with nothing open');
select is(pg_temp.sessions() || '|' || pg_temp.comms() || '|' || pg_temp.captures(), split_part(current_setting('t.records'), '|', 1) || '|'
  || split_part(current_setting('t.records'), '|', 2) || '|' || split_part(current_setting('t.records'), '|', 3), 'T-A2 and no session, communication or capture row exists for it');
select pg_temp.world(30, '');
update public.service_requests set status = 'vendor_completed', vendor_completed_at = now() where id = pg_temp.r(30);
select pg_temp.mark(); select set_config('t.records', pg_temp.sessions() || '|' || pg_temp.comms() || '|' || pg_temp.captures(), true);
select is(pg_temp.err(format('select pg_temp.call(%L, %L)', pg_temp.u(1030),
  format('select public.homeowner_raise_dispute(%L, ''Synthetic M1-A dispute'')::text', pg_temp.r(30)))), 'ok', 'T-A2 homeowner_raise_dispute runs');
select ok((select count(*) from pg_temp.fresh()) > 0, 'T-A2 homeowner_raise_dispute writes its messages');
select is(pg_temp.sessions() || '|' || pg_temp.comms() || '|' || pg_temp.captures(), current_setting('t.records'), 'T-A2 and they are not captured');

-- The P-04 matcher helper on a plan visit. P-04 never runs the matcher for a visit (W-5), so its plan_visit
-- condition is checked directly: the matcher is run on an unassigned plan visit whose provider was already
-- offered, its run is an exhaustion with plan_visit set, record_matching_run sends no notice, and the helper
-- expects none.
select pg_temp.world(31, '', 100, 'plan');
update public.service_requests set contractor_id = null, matching_status = 'awaiting_match', status = 'pending' where id = pg_temp.r(31);
select set_config('t.runs', coalesce((select array_agg(id order by id) from private.matching_runs where request_id = pg_temp.r(31)), '{}')::text, true);
select pg_temp.mark();
select private.offer_next_for_request_internal(pg_temp.r(31));
select is((select string_agg(outcome || '/' || plan_visit::text, ',') from private.matching_runs where request_id = pg_temp.r(31)
    and not (id = any(current_setting('t.runs')::uuid[]))) || '|notes=' || (select count(*) from pg_temp.fresh())
    || '|expected=' || private.audit_expected_matcher_messages(pg_temp.r(31), current_setting('t.runs')::uuid[], null),
  'exhausted/true|notes=0|expected=0', 'P-04 helper: a plan-visit exhaustion run sends no notice, and the helper expects none');

-- T-A4  Integrity.
create function pg_temp.ta4(c text) returns void language plpgsql as $$
declare a uuid; b uuid; -- b is a child capture, or a message id in 'copy mismatch'
begin
  if c = 'open, zero messages' then
    perform private.audit_capture_begin('job_events');
    set constraints private.audit_capture_require_closed immediate;
  elsif c = 'open, one message' then
    perform private.audit_capture_begin('job_events'); perform pg_temp.note(pg_temp.u(1020));
    set constraints private.audit_capture_require_closed immediate;
  elsif c = 'out of order' then
    a := private.audit_capture_begin('job_events'); b := private.audit_capture_begin('job_operations');
    perform private.audit_capture_end(a, 'job_events', pg_temp.free('job_events'), 0, 0);
  elsif c = 'wrong source' then
    a := private.audit_capture_begin('job_events');
    perform private.audit_capture_end(a, 'job_operations', pg_temp.free('job_operations'), 0, 0);
  elsif c = 'missing row' then
    a := private.audit_capture_begin('job_events');
    perform private.audit_capture_end(a, 'job_events', gen_random_uuid()::text, 0, 0);
  elsif c = 'malformed row' then
    a := private.audit_capture_begin('vendor_package_price_corrections');
    perform private.audit_capture_end(a, 'vendor_package_price_corrections', 'not-a-number', 0, 0);
  elsif c = 'above bounds' then
    a := private.audit_capture_begin('job_events'); perform pg_temp.note(pg_temp.u(1020));
    perform private.audit_capture_end(a, 'job_events', pg_temp.free('job_events'), 0, 0);
  elsif c = 'below bounds' then
    a := private.audit_capture_begin('job_events'); perform pg_temp.note(pg_temp.u(1020));
    perform private.audit_capture_end(a, 'job_events', pg_temp.free('job_events'), 2, 2);
  elsif c = 'copy mismatch' then
    a := private.audit_capture_begin('job_events');
    b := pg_temp.note(pg_temp.u(1020)); -- (b holds the message id here)
    update public.notifications set title = 'Synthetic M1-A changed' where id = b;
    perform private.audit_capture_end(a, 'job_events', pg_temp.free('job_events'), 1, 1);
  elsif c = 'replica' then
    a := private.audit_capture_begin('job_events');
    set local session_replication_role = replica;
    perform private.audit_capture_end(a, 'job_events', pg_temp.free('job_events'), 0, 0);
  elsif c = 'trigger disabled' then
    a := private.audit_capture_begin('job_events');
    alter table public.notifications disable trigger audit_capture_communication;
    perform private.audit_capture_end(a, 'job_events', pg_temp.free('job_events'), 0, 0);
  elsif c = 'bound twice' then
    a := private.audit_capture_begin('job_events');
    perform private.audit_capture_end(a, 'job_events', pg_temp.bound('job_events'), 0, 0);
  elsif c = 'closed twice' then
    a := private.audit_capture_begin('job_events');
    perform private.audit_capture_end(a, 'job_events', pg_temp.free('job_events'), 0, 0);
    perform private.audit_capture_end(a, 'job_events', pg_temp.free('job_events'), 0, 0);
  elsif c = 'foreign capture' then
    perform private.audit_capture_end((select capture_id from private.audit_communication_captures limit 1), 'job_events', pg_temp.free('job_events'), 0, 0);
  elsif c = 'forged pointer, message' then
    perform set_config('mercurius.audit_capture', gen_random_uuid()::text, true); perform pg_temp.note(pg_temp.u(1020));
  elsif c = 'forged pointer, begin' then
    perform set_config('mercurius.audit_capture', gen_random_uuid()::text, true); perform private.audit_capture_begin('job_events');
  elsif c = 'pointer cleared while open' then
    a := private.audit_capture_begin('job_events');
    perform set_config('mercurius.audit_capture', '', true); perform pg_temp.note(pg_temp.u(1020));
  elsif c = 'unknown source' then perform private.audit_capture_begin('notifications');
  elsif c = 'null arguments' then
    a := private.audit_capture_begin('job_events'); perform private.audit_capture_end(a, 'job_events', null, 0, 0);
  elsif c = 'inverted bounds' then
    a := private.audit_capture_begin('job_events'); perform private.audit_capture_end(a, 'job_events', pg_temp.free('job_events'), 2, 1);
  elsif c = 'negative bounds' then
    a := private.audit_capture_begin('job_events'); perform private.audit_capture_end(a, 'job_events', pg_temp.free('job_events'), -1, 0);
  end if;
end $$;
select set_config('t.records', pg_temp.records(), true);
select is(pg_temp.errm(format('select pg_temp.ta4(%L)', c)), e, 'T-A4 ' || c) from (values
  ('open, zero messages', '55000 audit capture opened and not finalized'),
  ('open, one message', '55000 audit capture opened and not finalized'),
  ('out of order', '55000 out-of-order close of an audit capture'),
  ('wrong source', '55000 audit capture is not open in this transaction'),
  ('missing row', '55000 audited action row not found'),
  ('malformed row', '55000 audited action row not found'),
  ('above bounds', '55000 audit capture message count outside expected range'),
  ('below bounds', '55000 audit capture message count outside expected range'),
  ('copy mismatch', '55000 captured message does not match its notification'),
  ('replica', '55000 audit capture is not live'),
  ('trigger disabled', '55000 audit capture is not live'),
  ('closed twice', '55000 audit capture is not open in this transaction'),
  ('foreign capture', '55000 audit capture is not open in this transaction'),
  ('forged pointer, message', '55000 message attributed to an unknown, closed or foreign audit capture'),
  ('forged pointer, begin', '55000 audit capture state is inconsistent'),
  ('pointer cleared while open', '55000 message attributed to an unknown, closed or foreign audit capture'),
  ('unknown source', '22023 audit capture source is not recognised'),
  ('null arguments', '22023 audit capture arguments are required'),
  ('inverted bounds', '22023 audit capture expected bounds are invalid'),
  ('negative bounds', '22023 audit capture expected bounds are invalid')) v(c, e);
select is(pg_temp.err('select pg_temp.ta4(''bound twice'')'), '23505', 'T-A4 binding an audit row a second time raises 23505');
select is(pg_temp.records(), current_setting('t.records'), 'T-A4 the failed cases leave no session, communication, capture or message, and the pointer is empty');

-- T-A5  Rollback: a fault on the closed-capture insert after P-01 wrote its message. Nothing remains.
select pg_temp.world(28, '');
select pg_temp.p01(28, 901, 'pending'); select pg_temp.p01(28, 902, 'matched');
create function pg_temp.ta5_state() returns text language sql as $$
  select concat_ws('|', (select s::text from public.service_requests s where s.id = pg_temp.r(28)),
    (select count(*) from private.admin_request_actions), (select count(*) from public.job_events where job_id = pg_temp.r(28)), pg_temp.records()) $$;
select set_config('t.ta5', pg_temp.ta5_state(), true);
create trigger m1a_fault before insert on private.audit_communication_captures for each row execute function pg_temp.fault();
select is(pg_temp.errm(format('select pg_temp.call(%L, %L)', pg_temp.adm(), format('select public.admin_transition_job_status_expected(%L, %L, %L, ''scheduled'', ''Synthetic M1-A correction'')::text',
  pg_temp.r(28), (select updated_at from public.service_requests where id = pg_temp.r(28)), pg_temp.k(903)))), 'P0001 synthetic M1-A fault',
  'T-A5 P-01 matched → scheduled fails on the closed-capture insert, after its message');
drop trigger m1a_fault on private.audit_communication_captures;
select is(pg_temp.ta5_state(), current_setting('t.ta5'), 'T-A5 nothing remains: request, action, events, sessions, communications, captures and messages as before');

-- T-A6  Caught exceptions. (a) A caller catches a command that failed after its message.
create function pg_temp.ta6_outer() returns text language plpgsql as $$
begin
  begin
    perform pg_temp.call(pg_temp.adm(), format('select public.admin_transition_job_status_expected(%L, %L, %L, ''scheduled'', ''Synthetic M1-A correction'')::text',
      pg_temp.r(28), (select updated_at from public.service_requests where id = pg_temp.r(28)), pg_temp.k(904)));
  exception when others then
    return 'caught ' || sqlstate;
  end;
  return 'not caught';
end $$;
create trigger m1a_fault before insert on private.audit_communication_captures for each row execute function pg_temp.fault();
select is(pg_temp.ta6_outer(), 'caught P0001', 'T-A6 the caller catches the failure');
drop trigger m1a_fault on private.audit_communication_captures;
select is(pg_temp.ta5_state(), current_setting('t.ta5'), 'T-A6 nothing of the caught command remains, and the pointer is empty');
set constraints all immediate;
select pass('T-A6 the commit-time check then passes (set constraints all immediate)');
set constraints all deferred;
-- (b) An exception caught inside the begin..end span: the rolled-back message is not counted.
create function pg_temp.ta6_inner() returns text language plpgsql as $$
declare a uuid; n integer; row text := pg_temp.free('job_events');
begin
  a := private.audit_capture_begin('job_events');
  begin
    perform pg_temp.note(pg_temp.u(1020));
    raise exception 'synthetic M1-A inner fault';
  exception when others then null;
  end;
  perform pg_temp.note(pg_temp.u(2020));
  n := private.audit_capture_end(a, 'job_events', row, 1, 1);
  return n || '|' || (select string_agg(pg_temp.who(recipient_id), ',') from private.audit_communications where capture_id = a) || '|ptr=' || pg_temp.ptr();
end $$;
select is(pg_temp.try('select pg_temp.ta6_inner()'), '1|A|ptr=', 'T-A6 a message rolled back inside the span is not counted; end counts the surviving one');

-- T-A7  Nesting.
create function pg_temp.ta7() returns text language plpgsql as $$
declare a uuid; b uuid; out text;
begin
  a := private.audit_capture_begin('job_events');
  b := private.audit_capture_begin('job_operations');
  out := 'depth=' || (select depth || '/' || (parent_id = a)::text from private.audit_capture_sessions where capture_id = b);
  perform pg_temp.note(pg_temp.u(1020));
  out := out || '|b=' || private.audit_capture_end(b, 'job_operations', pg_temp.free('job_operations'), 1, 1) || '|ptr=a:' || (pg_temp.ptr() = a::text)::text;
  perform pg_temp.note(pg_temp.u(2020)); perform pg_temp.note(pg_temp.u(2020));
  out := out || '|a=' || private.audit_capture_end(a, 'job_events', pg_temp.free('job_events'), 2, 2) || '|ptr=' || pg_temp.ptr();
  return out || '|' || (select string_agg(pg_temp.who(m.recipient_id) || '>' || s.source, ',' order by s.depth, m.recipient_id)
    from private.audit_communications m join private.audit_capture_sessions s using (capture_id) where s.capture_id in (a, b));
end $$;
select is(pg_temp.try('select pg_temp.ta7()'), 'depth=1/true|b=1|ptr=a:true|a=2|ptr=|A>job_events,A>job_events,H>job_operations',
  'T-A7 a child capture takes the messages written while it is innermost; ending it restores the parent');
create function pg_temp.ta7_bad(c text) returns void language plpgsql as $$
declare a uuid; b uuid;
begin
  a := private.audit_capture_begin('job_events'); b := private.audit_capture_begin('job_operations');
  if c = 'parent first' then perform private.audit_capture_end(a, 'job_events', pg_temp.free('job_events'), 0, 0);
  else
    perform private.audit_capture_end(b, 'job_operations', pg_temp.free('job_operations'), 0, 0);
    perform private.audit_capture_end(a, 'job_events', pg_temp.free('job_events'), 0, 0);
    perform private.audit_capture_begin('job_events');
    set constraints private.audit_capture_require_closed immediate;
  end if;
end $$;
select is(pg_temp.errm('select pg_temp.ta7_bad(''parent first'')'), '55000 out-of-order close of an audit capture', 'T-A7 ending the parent before the child raises');
select is(pg_temp.errm('select pg_temp.ta7_bad(''child left open'')'), '55000 audit capture opened and not finalized', 'T-A7 a capture left open fails the commit check');

-- T-A8  Later commands in the same transaction: P-13 twice, with a message between them.
select pg_temp.world(29, 'N', 100, 'bare');
select pg_temp.mark();
select pg_temp.call(pg_temp.adm(), format('select public.admin_suspend_package(%L, %L, ''Synthetic M1-A suspension'')::text', pg_temp.pkg(1029),
  (select updated_at from public.vendor_packages where id = pg_temp.pkg(1029))));
select set_config('t.first', (select capture_id::text from private.audit_communication_captures where source = 'vendor_package_price_corrections'
  and audit_row_id = (select max(id)::text from private.vendor_package_price_corrections where package_id = pg_temp.pkg(1029))), true);
select is(pg_temp.ptr(), '', 'T-A8 after the first command nothing is open');
select set_config('t.between', pg_temp.note(pg_temp.u(2029))::text, true);
select pg_temp.call(pg_temp.adm(), format('select public.admin_suspend_package(%L, %L, ''Synthetic M1-A suspension'')::text', pg_temp.pkg(3029),
  (select updated_at from public.vendor_packages where id = pg_temp.pkg(3029))));
select is((select string_agg(c.communication_count::text, ',' order by c.communication_count desc) from private.audit_communication_captures c
    join private.vendor_package_price_corrections v on v.id::text = c.audit_row_id and c.source = 'vendor_package_price_corrections'
    where v.package_id in (pg_temp.pkg(1029), pg_temp.pkg(3029))) || '|' || (select count(distinct capture_id) from private.audit_capture_sessions s
    where s.capture_id in (select capture_id from private.audit_communication_captures c join private.vendor_package_price_corrections v
      on v.id::text = c.audit_row_id and c.source = 'vendor_package_price_corrections' where v.package_id in (pg_temp.pkg(1029), pg_temp.pkg(3029)))),
  '1,0|2', 'T-A8 two commands in one transaction get separate captures (1 and 0 messages)');
select ok(not exists (select 1 from private.audit_communications where notification_id::text = current_setting('t.between')),
  'T-A8 the message written between them is not captured');
select is(pg_temp.errm(format('select set_config(''mercurius.audit_capture'', %L, true), pg_temp.note(%L)', current_setting('t.first'), pg_temp.u(2029))),
  '55000 message attributed to an unknown, closed or foreign audit capture', 'T-A8 a pointer forced back to the first, closed capture is refused');

-- ===================================================================================================
-- T-A10  Permitted writers W-1..W-10 (exact sets, comments stripped, pg_temp excluded) and no client
-- reader N-1..N-7 (plan §3.6).
-- ===================================================================================================
create function pg_temp.src(t text) returns text language sql immutable as $$
  select regexp_replace(regexp_replace(t, '/\*.*?\*/', '', 'g'), '--[^\n]*', '', 'g') $$;
create function pg_temp.refs(pattern text) returns text language sql stable as $$
  select coalesce(string_agg(n.nspname || '.' || p.proname, ',' order by n.nspname || '.' || p.proname collate "C"), '')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname !~ '^pg_' and n.nspname <> 'information_schema' and p.prokind in ('f', 'p') and pg_temp.src(p.prosrc) ~* pattern $$;
create function pg_temp.eight() returns text language sql immutable as $$
  select 'public.admin_decide_dispute,public.admin_propose_replacement,public.admin_record_waiver_adjustment,public.admin_suspend_package,'
    || 'public.admin_transition_job_status_expected,public.create_job_offer,public.moderate_job_review,public.record_job_operation' $$;
select is(pg_temp.refs('insert\s+into\s+private\.audit_capture_sessions\M'), 'private.audit_capture_begin', 'W-1 who inserts sessions');
select is(pg_temp.refs('insert\s+into\s+private\.audit_communications\M'), 'private.audit_capture_communication', 'W-2 who inserts communications');
select is(pg_temp.refs('insert\s+into\s+private\.audit_communication_captures\M'), 'private.audit_capture_end', 'W-3 who inserts captures');
select is(pg_temp.refs('(update|delete\s+from|truncate)\s+(table\s+)?private\.audit_(capture_sessions|communications|communication_captures)\M'), '',
  'W-4 nothing updates, deletes or truncates them');
select is(pg_temp.refs('private\.audit_(capture_sessions|communications|communication_captures)\M'),
  'private.audit_capture_begin,private.audit_capture_communication,private.audit_capture_end,private.audit_capture_innermost,private.audit_capture_require_closed',
  'W-5 every function that references the three tables');
select is(pg_temp.refs('audit_capture_begin\s*\('), pg_temp.eight(), 'W-6 the callers of audit_capture_begin are the eight commands');
select is(pg_temp.refs('audit_capture_end\s*\('), pg_temp.eight(), 'W-6 the callers of audit_capture_end are the eight commands');
select is(pg_temp.refs('audit_capture_innermost\s*\('), 'private.audit_capture_begin,private.audit_capture_communication,private.audit_capture_end',
  'W-7 the callers of audit_capture_innermost');
select is(pg_temp.refs('audit_matcher_runs\s*\('), 'public.record_job_operation', 'W-8 the caller of audit_matcher_runs');
select is(pg_temp.refs('audit_expected_matcher_messages\s*\('), 'public.record_job_operation', 'W-8 the caller of audit_expected_matcher_messages');
select is(pg_temp.refs('private\.matching_runs\M'), 'private.audit_expected_matcher_messages,private.audit_matcher_runs,private.record_matching_run',
  'W-9 the readers and writer of private.matching_runs');
select is((select string_agg(c.relnamespace::regnamespace || '.' || c.relname || ':' || t.tgname || ':' || p.proname || ':' || t.tgenabled::text
      || case when t.tgconstraint <> 0 then ':deferred=' || t.tginitdeferred::text else '' end, ',' order by c.relname collate "C", t.tgname collate "C")
    from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid
    where not t.tgisinternal and (p.proname in ('audit_capture_communication', 'audit_capture_require_closed')
      or (p.proname = 'refuse_history_change' and c.relname in ('audit_capture_sessions', 'audit_communications', 'audit_communication_captures')))),
  'private.audit_capture_sessions:audit_capture_require_closed:audit_capture_require_closed:O:deferred=true,'
  || 'private.audit_capture_sessions:audit_sessions_append_only:refuse_history_change:O,'
  || 'private.audit_capture_sessions:audit_sessions_no_truncate:refuse_history_change:O,'
  || 'private.audit_communication_captures:audit_communication_captures_append_only:refuse_history_change:O,'
  || 'private.audit_communication_captures:audit_communication_captures_no_truncate:refuse_history_change:O,'
  || 'private.audit_communications:audit_communications_append_only:refuse_history_change:O,'
  || 'private.audit_communications:audit_communications_no_truncate:refuse_history_change:O,'
  || 'public.notifications:audit_capture_communication:audit_capture_communication:O',
  'W-10 the M1-A triggers, exactly');

-- N-1  The tables: owner-only grants, RLS on, no policies, and a direct read refused to every client role.
select is((select string_agg(relname || '=' || relacl::text || '/' || relrowsecurity::text, ',' order by relname) from pg_class
    where relnamespace = 'private'::regnamespace and relname in ('audit_capture_sessions', 'audit_communications', 'audit_communication_captures')),
  'audit_capture_sessions={postgres=arwdDxtm/postgres}/true,audit_communication_captures={postgres=arwdDxtm/postgres}/true,audit_communications={postgres=arwdDxtm/postgres}/true',
  'N-1 owner-only grants and RLS on');
select is((select count(*)::int from pg_policies where schemaname = 'private' and tablename in ('audit_capture_sessions', 'audit_communications', 'audit_communication_captures')),
  0, 'N-1 no policies');
create function pg_temp.as_role(r text, statement text) returns text language plpgsql as $$
begin
  execute format('set local role %I', r); execute statement; reset role; return 'ok';
exception when others then reset role; return sqlstate;
end $$;
select is(string_agg(x, ',' order by x), '42501,42501,42501,42501,42501,42501,42501,42501,42501,42501,42501,42501,42501,42501,42501', 'N-1 a direct SELECT is refused to anon, service_role, and homeowner, provider and admin sessions')
from (select pg_temp.as_role(r, format('select count(*) from private.%I', t)) x
    from unnest(array['anon', 'service_role']) r, unnest(array['audit_capture_sessions', 'audit_communications', 'audit_communication_captures']) t
  union all select pg_temp.err(format('select pg_temp.call(%L, %L)', who, format('select count(*)::text from private.%I', t)))
    from unnest(array[pg_temp.u(1020), pg_temp.u(2020), pg_temp.adm()]) who, unnest(array['audit_capture_sessions', 'audit_communications', 'audit_communication_captures']) t) q;
-- N-2  The seven functions: owner-only execute, refused to every client role.
select is((select string_agg(p.proname || '=' || coalesce(p.proacl::text, 'null'), ',' order by p.proname) from pg_proc p
    where p.pronamespace = 'private'::regnamespace and (p.proname like 'audit\_capture\_%' or p.proname in ('audit_matcher_runs', 'audit_expected_matcher_messages'))),
  'audit_capture_begin={postgres=X/postgres},audit_capture_communication={postgres=X/postgres},audit_capture_end={postgres=X/postgres},'
  || 'audit_capture_innermost={postgres=X/postgres},audit_capture_require_closed={postgres=X/postgres},audit_expected_matcher_messages={postgres=X/postgres},'
  || 'audit_matcher_runs={postgres=X/postgres}', 'N-2 the seven functions are executable by the owner only');
select is(string_agg(x, ',' order by x), '42501,42501,42501,42501,42501,42501,42501,42501,42501,42501,42501,42501', 'N-2 a direct call is refused to anon, authenticated and service_role')
from (select pg_temp.as_role(r, s) x from unnest(array['anon', 'authenticated', 'service_role']) r,
  unnest(array['select private.audit_capture_begin(''job_events'')', 'select private.audit_capture_innermost()',
    format('select private.audit_matcher_runs(%L)', pg_temp.r(20)), format('select private.audit_expected_matcher_messages(%L, null, null)', pg_temp.r(20))]) s) q;
-- N-3..N-5
select is((select count(*)::int from pg_depend d join pg_rewrite w on w.oid = d.objid
    where d.classid = 'pg_rewrite'::regclass and d.refobjid in ('private.audit_capture_sessions'::regclass, 'private.audit_communications'::regclass,
      'private.audit_communication_captures'::regclass)), 0, 'N-3 no view or materialized view reads the three tables');
select is((select count(*)::int from pg_publication_tables where schemaname = 'private' and tablename like 'audit\_c%')
  + (select count(*)::int from pg_publication where puballtables), 0, 'N-4 no publication carries the three tables, and none is FOR ALL TABLES');
select ok(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'),
  'N-4 public.notifications stays in supabase_realtime (unchanged)');
select is((select count(*)::int from pg_constraint k join pg_class c on c.oid = k.conrelid where k.contype = 'f'
    and k.confrelid in ('private.audit_capture_sessions'::regclass, 'private.audit_communications'::regclass, 'private.audit_communication_captures'::regclass)
    and c.relnamespace <> 'private'::regnamespace), 0, 'N-5 no foreign key from outside private to the three tables');
-- N-6  Return types unchanged old against new (returned values: T-A11), and the M1-A errors are fixed texts.
select is((select string_agg(p.proname || '=' || (pg_get_function_result(p.oid) = pg_get_function_result(o.oid))::text, ',' order by p.proname)
    from pg_proc p join pg_proc o on o.proname = 'old_' || p.proname and o.pronamespace = pg_my_temp_schema()
    where p.pronamespace = 'public'::regnamespace and 'public.' || p.proname = any(string_to_array(pg_temp.eight(), ','))),
  'admin_decide_dispute=true,admin_propose_replacement=true,admin_record_waiver_adjustment=true,admin_suspend_package=true,'
  || 'admin_transition_job_status_expected=true,create_job_offer=true,moderate_job_review=true,record_job_operation=true',
  'N-6 the eight commands return the same type as before');
select is((select string_agg(distinct m[1], E'\n' order by m[1]) from pg_proc p, regexp_matches(p.prosrc, 'raise exception ''([^'']*)''', 'g') m
    where p.pronamespace = 'private'::regnamespace and (p.proname like 'audit\_capture\_%' or p.proname in ('audit_matcher_runs', 'audit_expected_matcher_messages'))),
  E'audit capture arguments are required\naudit capture expected bounds are invalid\naudit capture is not live\naudit capture is not open in this transaction\n'
  || E'audit capture message count outside expected range\naudit capture opened and not finalized\naudit capture source is not recognised\n'
  || E'audit capture state is inconsistent\naudited action row not found\ncaptured message does not match its notification\n'
  || E'finalized audit capture count does not match its messages\nmatcher record is inconsistent with its result\nmatcher wrote more than one run\n'
  || E'message attributed to an unknown, closed or foreign audit capture\nout-of-order close of an audit capture',
  'N-6 every M1-A error is one of the fixed texts, none with a placeholder for an id, recipient or count');
select is((select count(*)::int from pg_proc p where p.pronamespace = 'private'::regnamespace
    and (p.proname like 'audit\_capture\_%' or p.proname in ('audit_matcher_runs', 'audit_expected_matcher_messages'))
    and p.prosrc ~ 'raise exception ''[^'']*%'), 0, 'N-6 no M1-A error formats a value into its text');
-- N-7  The reader check: no client-executable function outside the eight commands touches the records.
select is((select coalesce(string_agg(n.nspname || '.' || p.proname, ',' order by n.nspname || '.' || p.proname collate "C"), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname !~ '^pg_' and n.nspname <> 'information_schema' and p.prokind in ('f', 'p')
      and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
      and pg_temp.src(p.prosrc) ~* ('private\.audit_(capture_sessions|communications|communication_captures)\M'
        || '|audit_capture_(begin|end|innermost|communication|require_closed)\s*\(|audit_matcher_runs\s*\(|audit_expected_matcher_messages\s*\(')
      and not (n.nspname || '.' || p.proname = any(string_to_array(pg_temp.eight(), ',')))), '',
  'N-7 no other function executable by anon or authenticated reads the records or calls the helpers');
-- Append-only, the owner included. Pending commit-check events would make TRUNCATE fail earlier (55006),
-- so they are run now; this also shows every capture opened so far in this test was closed.
set constraints all immediate;
select is(string_agg(t || ':' || x, ',' order by t, x), 'audit_capture_sessions:42501,audit_capture_sessions:42501,audit_capture_sessions:42501,'
  || 'audit_communication_captures:42501,audit_communication_captures:42501,audit_communication_captures:42501,'
  || 'audit_communications:42501,audit_communications:42501,audit_communications:42501', 'T-A10 UPDATE, DELETE and TRUNCATE are refused, as the owner too')
from (select t, pg_temp.err(format(s, t)) x from unnest(array['audit_capture_sessions', 'audit_communications', 'audit_communication_captures']) t,
  unnest(array['update private.%I set capture_id = capture_id', 'delete from private.%I', 'truncate private.%I cascade']) s) q;
set constraints all deferred;

-- ===================================================================================================
-- T-A12  Pins: the eight restated commands (grants unchanged), the money fingerprint and matcher pin
-- (unchanged), and the drift guards of plan §3.9.
-- ===================================================================================================
select is((select string_agg(p.proname || '=' || md5(pg_get_functiondef(p.oid)) || '|' || coalesce(p.proacl::text, 'null'), E'\n' order by p.proname)
    from pg_proc p where p.pronamespace = 'public'::regnamespace and 'public.' || p.proname = any(string_to_array(pg_temp.eight(), ','))),
  -- admin_decide_dispute: M1-B (20261216001000) adds its dispute money context; SQL 144 C0 keeps the M1-A text (dbc768aa…).
  -- The M1-B isolation guard (20261217001000) adds one READ COMMITTED check; SQL 145 keeps the M1-B text (c6670054…).
  E'admin_decide_dispute=1c34dbd5d68f92c5b7a9696240dbb31c|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}\n'
  || E'admin_propose_replacement=907bc61049d80dcf734f365f492be2e2|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}\n'
  || E'admin_record_waiver_adjustment=97317874c10d7448090d6ce8a0adb03d|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}\n'
  || E'admin_suspend_package=a6718123b84331f60d8710ab448ffc40|{postgres=X/postgres,authenticated=X/postgres}\n'
  || E'admin_transition_job_status_expected=e10ad7149baeb019d98719727eaf996b|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}\n'
  || E'create_job_offer=02457bf8916e80f63813207f2b58a907|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}\n'
  || E'moderate_job_review=e2e5cd005a8985026d38fd1a558ab003|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}\n'
  || E'record_job_operation=615ad581c95a9454b5647d857ab63e27|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}',
  'T-A12 the eight restated commands match the reviewed migration; grants unchanged');
select is((select string_agg(p.oid::regprocedure::text || '=' || md5(pg_get_functiondef(p.oid)), E'\n' order by p.oid::regprocedure::text collate "C") from pg_proc p
    where p.oid in ('private.transition_job_status(uuid,public.request_status,text,jsonb)'::regprocedure,
      'private.record_matching_run(public.service_requests,text,text,uuid,integer[])'::regprocedure,
      'public.notify_user(uuid,text,text,text,text,text,uuid,uuid)'::regprocedure)),
  E'notify_user(uuid,text,text,text,text,text,uuid,uuid)=8101eef844260743fbd04626dc87e356\n'
  || E'private.record_matching_run(service_requests,text,text,uuid,integer[])=c3c01c91f79bc52ee69aeec49ec2329d\n'
  || E'private.transition_job_status(uuid,request_status,text,jsonb)=6c9921807a8d099244c63113d9060fd4',
  'T-A12 drift guards: transition_job_status, record_matching_run and notify_user are unchanged (P-01 and P-04 bounds depend on them)');
select is((select count(*)::text || '|' || md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname, pg_get_function_identity_arguments(p.oid)))
  from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname in ('offer_next_for_request_internal', 'create_job_offer_internal',
    'find_eligible_packages_core', 'find_eligible_packages_with_answers', 'find_eligible_packages_without_onboarding', 'vendor_matching_eligible',
    'one_time_offer_basis', 'fallback_permitted', 'replacement_search_closed', 'matching_version', 'ranking_version')),
  '11|4d495843117f4e713bd914acb55d589c', 'T-A12 the matcher definition pin (11 functions) is unchanged');
-- Copied from scripts/promotion-money-fingerprint.sql (as SQL 142 H): M1-A restates no money function.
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
  '61|eb3f9702d45f9f22e61f6a7da17349c4', 'T-A12 the promotion-money fingerprint is unchanged (61 functions)');

select * from finish();
rollback;
