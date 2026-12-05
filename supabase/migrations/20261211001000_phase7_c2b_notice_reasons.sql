-- Phase 7 C2b (TRACE-162, DEC-2026-076): homeowner notice privacy.
--
-- Row 7: new notices to a homeowner or provider stop copying free-text reasons and notes into the
-- stored title and body. Existing rows are unchanged. Row 9: a dispute resolution is titled
-- "Dispute resolved"; other updates stay "Dispute updated". The reasons stay on the access-checked
-- detail readers; two readers gain a field so that every reason a homeowner lost from a notice is on a
-- detail page (the owner's answer of 2026-12-05 ET).
--
-- Each function is restated from pg_get_functiondef on a clean replay of main 453e98d (246
-- migrations). Only the lines marked in the record differ; signatures, volatility, security,
-- search_path and grants (preserved by CREATE OR REPLACE) are unchanged. No function in the money
-- fingerprint is restated: create_recurring_visit_core keeps its stored reason until PD-4.
-- Not changed here: operator-only rows (DEC-2026-068), vendor pricing notices (admin_publish_package_draft,
-- admin_suspend_package; DEC-2026-065 display), support subjects. See the C2b record.

-- admin_record_appointment: N-APT-01 to the homeowner and the provider. The reason stays in job_schedule history.
CREATE OR REPLACE FUNCTION public.admin_record_appointment(_job_id uuid, _operation_key uuid, _starts_at timestamp with time zone, _local_start timestamp without time zone, _expected_start timestamp with time zone DEFAULT NULL::timestamp with time zone, _reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare r public.service_requests; prior public.job_operations; open_request public.job_operations;
  outcome text; result jsonb; op_id uuid; label text; title text; recipient uuid; answer public.job_reschedule_responses;
begin
  if auth.uid() is null or not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if _job_id is null or _operation_key is null or _starts_at is null or _local_start is null
    or nullif(btrim(_reason), '') is null then
    raise exception 'Appointment, Eastern time, operation key and reason required' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(_job_id::text, 0));
  select * into r from public.service_requests where id = _job_id for update;
  if r.id is null then raise exception 'Service not found' using errcode = '22023'; end if;

  select * into prior from public.job_operations where job_id = r.id and operation_key = _operation_key;
  if prior.id is not null then
    if prior.kind <> 'appointment' or prior.actor_id <> auth.uid() or prior.reason <> btrim(_reason)
      or (prior.policy_assessment ->> 'new_start')::timestamptz is distinct from _starts_at
      or (prior.before_value ->> 'scheduled_start_at')::timestamptz is distinct from _expected_start then
      raise exception 'Operation key reused with different intent' using errcode = '22023';
    end if;
    return prior.policy_assessment || jsonb_build_object('operation_id', prior.id, 'replayed', true);
  end if;

  if r.status <> 'scheduled' or r.contractor_id is null then
    raise exception 'An appointment can be recorded only after a provider accepts and before work starts' using errcode = '22023';
  end if;
  if r.frequency is not null and r.frequency <> 'one-time' then
    raise exception 'Recurring visits are scheduled separately' using errcode = '22023';
  end if;
  if r.scheduled_start_at is distinct from _expected_start then
    raise exception 'The appointment changed since you loaded it' using errcode = '40001';
  end if;
  if date_trunc('minute', _starts_at) <> _starts_at
    or (_starts_at at time zone 'America/New_York') <> _local_start then
    raise exception 'The appointment does not match the Eastern Time entered' using errcode = '22023';
  end if;
  if _starts_at <= now() then raise exception 'Choose a future appointment time' using errcode = '22023'; end if;

  open_request := private.open_reschedule_request(r);
  if _starts_at = r.scheduled_start_at then
    if open_request.id is null then raise exception 'This appointment is already recorded' using errcode = '22023'; end if;
    outcome := 'kept';
  elsif r.scheduled_start_at is null then outcome := 'recorded';
  else outcome := 'changed';
  end if;
  -- DEC-2026-053 E3: a provider's proposed time is not an appointment until the homeowner accepts it.
  if outcome <> 'kept' and open_request.id is not null and open_request.policy_assessment->>'initiator' = 'provider' then
    select * into answer from public.job_reschedule_responses where request_operation_id = open_request.id;
    if not coalesce(answer.accepted, false) or (open_request.policy_assessment->>'new_start')::timestamptz <> _starts_at then
      raise exception 'The homeowner hasn''t accepted this time. Keep the current appointment, or ask the provider to propose a time the homeowner accepts.'
        using errcode = '22023';
    end if;
  end if;

  result := jsonb_build_object('policy', 'CFG-006/007', 'waived', false, 'money_action', 'none', 'requires_operations', false,
    'outcome', outcome, 'previous_start', r.scheduled_start_at, 'new_start', _starts_at, 'local_start', _local_start,
    'timezone', 'America/New_York', 'answers_request', open_request.id);
  insert into public.job_operations(job_id, operation_key, actor_id, kind, reason, before_value, policy_assessment)
    values (r.id, _operation_key, auth.uid(), 'appointment', btrim(_reason),
      jsonb_build_object('status', r.status, 'contractor_id', r.contractor_id, 'scheduled_start_at', r.scheduled_start_at), result)
    returning id into op_id;
  -- preferred_date/preferred_time stay the homeowner's request; the appointment is its own field.
  if outcome <> 'kept' then
    update public.service_requests set scheduled_start_at = _starts_at, timezone = 'America/New_York' where id = r.id;
  end if;
  perform public.log_job_event(r.id, 'status_changed', auth.uid(), jsonb_build_object('action', 'appointment',
    'outcome', outcome, 'operation_key', _operation_key, 'reason', btrim(_reason),
    'previous_start', r.scheduled_start_at, 'new_start', _starts_at));

  label := to_char(_local_start, 'Dy, Mon FMDD, YYYY, FMHH12:MI AM') || ' '
    || case when _local_start - (_starts_at at time zone 'UTC') = interval '-4 hours' then 'EDT' else 'EST' end;
  title := case outcome when 'recorded' then 'Appointment recorded' when 'changed' then 'Appointment changed'
    else 'Appointment unchanged' end;
  for recipient in select r.customer_id union select user_id from public.contractors where id = r.contractor_id loop
    if recipient is not null then
      perform public.notify_user(recipient, 'job_status', 'info', title, label || ' (Eastern Time). The reason is in the service''s schedule history.',
        '/notifications', r.id, r.contractor_id);
    end if;
  end loop;
  return result || jsonb_build_object('operation_id', op_id, 'replayed', false);
end;
$function$;

-- admin_record_waiver_adjustment: N-CXL-06 to the homeowner. The reason stays in job_cancellation_outcome (adjustment) and job_schedule (waiver_reason). The rest of the stored wording is unchanged (D-7 belongs to PD-4).
CREATE OR REPLACE FUNCTION public.admin_record_waiver_adjustment(_operation_id uuid, _adjustment_key uuid, _reason text, _expected jsonb)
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
end $function$;

-- admin_resolve_dispute: N-FUL-10 to the homeowner (row 9: "Dispute resolved" for a resolution). The notes stay in the dispute readback. The provider is still not notified (DEC-2026-054).
CREATE OR REPLACE FUNCTION public.admin_resolve_dispute(_dispute_id uuid, _status dispute_status, _notes text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
DECLARE d public.disputes;
BEGIN
  IF NOT COALESCE(public.has_role(auth.uid(),'admin'),false) THEN RAISE EXCEPTION 'Only admins can resolve disputes' USING ERRCODE='42501'; END IF;
  IF NULLIF(btrim(_notes),'') IS NULL THEN RAISE EXCEPTION 'Resolution reason required' USING ERRCODE='22023'; END IF;
  SELECT * INTO d FROM public.disputes WHERE id=_dispute_id;
  IF d.id IS NULL THEN RAISE EXCEPTION 'Dispute not found' USING ERRCODE='22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(d.job_id::text,0));
  SELECT * INTO d FROM public.disputes WHERE id=_dispute_id FOR UPDATE;
  IF d.status='resolved' OR d.status=_status OR _status='open' THEN RAISE EXCEPTION 'Invalid or duplicate dispute transition' USING ERRCODE='22023'; END IF;
  UPDATE public.disputes SET status=_status,resolution_notes=btrim(_notes),
    resolved_at=CASE WHEN _status='resolved' THEN now() ELSE resolved_at END,
    resolution_version=resolution_version+CASE WHEN _status='resolved' THEN 1 ELSE 0 END WHERE id=d.id;
  PERFORM public.log_job_event(d.job_id,'status_changed',auth.uid(),jsonb_build_object('action','dispute_updated',
    'dispute_id',d.id,'from',d.status,'to',_status,'previous_resolution',d.resolution_notes,'reason',btrim(_notes)));
  IF _status='resolved' AND EXISTS(SELECT 1 FROM public.service_requests WHERE id=d.job_id AND status='disputed') THEN
    PERFORM public.transition_job_status(d.job_id,'resolved',btrim(_notes),jsonb_build_object('dispute_id',d.id));
  END IF;
  IF _status='resolved' THEN UPDATE public.service_requests SET disputed=false WHERE id=d.job_id; END IF;
  UPDATE public.support_tickets SET status=CASE WHEN _status='resolved' THEN 'resolved' ELSE 'open' END,
    next_action=CASE WHEN _status='resolved' THEN 'Resolution sent; homeowner may appeal' ELSE 'Review evidence and respond' END WHERE id=d.ticket_id;
  IF _status='resolved' THEN
    UPDATE public.support_tickets SET status='resolved',next_action='Appeal resolution sent; homeowner may appeal the new decision'
      WHERE id IN (SELECT ticket_id FROM public.dispute_appeals WHERE dispute_id=d.id AND resolution_version=d.resolution_version);
  END IF;
  PERFORM public.notify_user(d.homeowner_id,'dispute','info',
    CASE WHEN _status='resolved' THEN 'Dispute resolved' ELSE 'Dispute updated' END,
    CASE WHEN _status='resolved' THEN 'Mercurius recorded a decision on your dispute. The decision and its notes are shown with the service.'
      ELSE 'Mercurius recorded an update to your dispute. Its notes are shown with the service.' END,
    '/dashboard',d.job_id,d.vendor_id);
END;
$function$;

-- admin_close_plan_stop_request: N-REC-03 to the homeowner. The resolution stays in the plan-stop readback.
CREATE OR REPLACE FUNCTION public.admin_close_plan_stop_request(_request_id uuid, _resolution text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare q public.recurring_plan_stop_requests; r public.service_requests;
begin
  if auth.uid() is null or not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if _request_id is null or nullif(btrim(_resolution), '') is null then
    raise exception 'Request and resolution required' using errcode = '22023';
  end if;
  select * into q from public.recurring_plan_stop_requests where id = _request_id;
  if q.id is null then raise exception 'Request not found' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(q.series_id::text, 0));
  select * into r from public.service_requests where id = q.series_id for update;
  select * into q from public.recurring_plan_stop_requests where id = _request_id;
  if q.closed_at is not null then
    if q.closed_by = auth.uid() and q.resolution = btrim(_resolution) then
      return jsonb_build_object('request_id', q.id, 'state', 'closed', 'replayed', true);
    end if;
    raise exception 'This request was already closed' using errcode = '22023';
  end if;
  if private.recurring_plan_state(q.series_id) = 'ended' then
    raise exception 'Future visits were already stopped; the request is complete' using errcode = '22023';
  end if;
  update public.recurring_plan_stop_requests set closed_by = auth.uid(), closed_at = now(), resolution = btrim(_resolution)
    where id = q.id;
  perform public.log_job_event(q.series_id, 'status_changed', auth.uid(), jsonb_build_object('action', 'plan_stop_request_closed',
    'request_id', q.id, 'resolution', btrim(_resolution)));
  perform public.notify_user(r.customer_id, 'job_status', 'info', 'Stop request closed',
    'Future visits were not stopped. The resolution is shown with your plan.', '/dashboard', r.id, r.contractor_id);
  return jsonb_build_object('request_id', q.id, 'state', 'closed', 'replayed', false);
end $function$;

-- record_job_operation: N-APT-02, N-FUL-07, N-CXL-01/02 to the homeowner and the provider. Operator rows in the same loop keep the reason (DEC-2026-068: operators see stored text). The reason stays in job_schedule, job_fulfillment and job_cancellation_outcome.
CREATE OR REPLACE FUNCTION public.record_job_operation(_job_id uuid, _operation_key uuid, _kind text, _reason text, _scheduled_at timestamp with time zone DEFAULT NULL::timestamp with time zone, _waived boolean DEFAULT false, _expected jsonb DEFAULT NULL::jsonb, _initiator text DEFAULT NULL::text)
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
            or recipient = (select c.user_id from public.contractors c where c.id = r.contractor_id)
          then replace(_kind, '_', ' ') || ' recorded. The reason is shown with the service.'
          else replace(_kind, '_', ' ') || ': ' || btrim(_reason) end,
        '/notifications', r.id, r.contractor_id);
    end if;
  end loop;
  return assessment || jsonb_build_object('operation_id', op_id);
end $function$;

-- moderate_job_review: N-FUL-12 to the homeowner. The reason stays in the service_review history.
CREATE OR REPLACE FUNCTION public.moderate_job_review(_review_id uuid, _state text, _reason text, _criterion text DEFAULT NULL::text, _expected_version integer DEFAULT NULL::integer)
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
end $function$;

-- job_cancellation_outcome: Reader: adds cancel_reason for the homeowner and operations (providers still get only the status). private.job_cancellation_state is unchanged.
CREATE OR REPLACE FUNCTION public.job_cancellation_outcome(_job_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.service_requests; is_admin boolean; is_owner boolean; is_vendor boolean; state jsonb;
begin
  if auth.uid() is null then raise exception 'Authenticated actor required' using errcode = '42501'; end if;
  select * into r from public.service_requests where id = _job_id;
  is_admin := coalesce(public.has_role(auth.uid(), 'admin'), false);
  is_owner := coalesce(r.customer_id = auth.uid(), false);
  is_vendor := exists(select 1 from public.contractors where id = r.contractor_id and user_id = auth.uid());
  if r.id is null or not (is_admin or is_owner or is_vendor) then
    raise exception 'Not a participant in this service' using errcode = '42501';
  end if;
  -- Providers see that a service ended, not the homeowner's money.
  if not (is_admin or is_owner) then
    return jsonb_build_object('job_id', r.id, 'status', r.status, 'cancelled', r.status = 'cancelled');
  end if;
  state := private.job_cancellation_state(r.id, true);
  -- Phase 7 C2b (DEC-2026-076): the reason recorded with the cancellation, for the homeowner and operations.
  return state || jsonb_build_object('cancel_reason', (select j.reason from public.job_operations j
    where j.job_id = r.id and j.id = (state ->> 'cancel_operation_id')::uuid));
end $function$;

-- job_schedule: Reader: adds waiver_reason to a reschedule request for the homeowner and operations.
CREATE OR REPLACE FUNCTION public.job_schedule(_job_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare r public.service_requests; vendor_user uuid; history jsonb; open_request jsonb; is_admin boolean; is_owner boolean;
  open_op public.job_operations; answer public.job_reschedule_responses;
begin
  if auth.uid() is null then raise exception 'Authenticated actor required' using errcode = '42501'; end if;
  select * into r from public.service_requests where id = _job_id;
  select user_id into vendor_user from public.contractors where id = r.contractor_id;
  is_admin := coalesce(public.has_role(auth.uid(), 'admin'), false);
  is_owner := coalesce(r.customer_id = auth.uid(), false);
  -- coalesce: a job without a provider has a null vendor_user, which must not skip the refusal.
  if r.id is null or not (is_admin or is_owner or coalesce(vendor_user = auth.uid(), false)) then
    raise exception 'Not a participant in this service' using errcode = '42501';
  end if;
  with ops as (
    select j.*, case when j.actor_id = r.customer_id then 'homeowner'
        when coalesce(public.has_role(j.actor_id, 'admin'), false) then 'operations'
        when j.actor_id = vendor_user then 'provider' else 'previous_provider' end as actor_role
      from public.job_operations j where j.job_id = r.id and j.kind in ('appointment', 'reschedule_request')
  ), entries as (
    select o.created_at as at, o.seq as seq, 0::bigint as sub, jsonb_build_object(
      'id', o.id, 'kind', o.kind,
      'outcome', case when o.kind = 'reschedule_request' then 'requested'
        else coalesce(o.policy_assessment ->> 'outcome',
          case when o.before_value -> 'scheduled_start_at' = 'null'::jsonb then 'recorded' else 'changed' end) end,
      'actor', o.actor_role, 'at', o.created_at, 'reason', o.reason,
      'previous_start', o.before_value -> 'scheduled_start_at',
      'new_start', case when o.kind = 'appointment' then o.policy_assessment -> 'new_start' end,
      'requested_start', case when o.kind = 'reschedule_request' then o.policy_assessment -> 'new_start' end,
      'initiator', case when o.kind = 'reschedule_request' then coalesce(o.policy_assessment ->> 'initiator', o.actor_role) end,
      'fee', case when o.kind = 'reschedule_request' then o.policy_assessment -> 'fee' end,
      'fee_waived_later', exists(select 1 from public.job_operation_adjustments x where x.operation_id = o.id),
      -- Phase 7 C2b (DEC-2026-076): the accepted exception's reason, for the homeowner and operations.
      'waiver_reason', case when is_admin or is_owner then (select x.reason from public.job_operation_adjustments x
        where x.operation_id = o.id and x.kind = 'waiver') end,
      'operation_key', case when o.actor_id = auth.uid() then o.operation_key end) as item
    from ops o
    union all
    select a.created_at, q.seq, 1 + a.seq, jsonb_build_object('id', a.id, 'kind', 'reschedule_response',
      'outcome', case when a.accepted then 'accepted' else 'declined' end, 'actor', 'homeowner', 'at', a.created_at,
      'reason', a.reason, 'previous_start', a.before_value -> 'scheduled_start_at', 'new_start', null,
      'requested_start', a.before_value -> 'requested_start',
      'operation_key', case when a.actor_id = auth.uid() then a.response_key end)
    from public.job_reschedule_responses a join public.job_operations q on q.id = a.request_operation_id where a.job_id = r.id
    union all
    select p.created_at, w.seq, 1 + 2 * p.seq, jsonb_build_object('id', p.id, 'kind', 'replacement_proposal', 'outcome', 'proposed',
      'actor', 'operations', 'at', p.created_at, 'reason', p.reason, 'previous_start', p.original_start, 'new_start', p.starts_at,
      'requested_start', null, 'provider_name', c.name,
      'operation_key', case when p.actor_id = auth.uid() then p.proposal_key end)
    from public.job_replacement_proposals p join public.contractors c on c.id = p.contractor_id
      join public.job_operations w on w.id = p.withdrawal_operation_id where p.job_id = r.id
    union all
    select x.created_at, w.seq, 2 + 2 * p.seq, jsonb_build_object('id', x.id, 'kind', 'replacement_response',
      'outcome', case when x.accepted then 'accepted' else 'declined' end, 'actor', 'homeowner', 'at', x.created_at,
      'reason', x.reason, 'previous_start', x.before_value -> 'scheduled_start_at',
      'new_start', case when x.accepted then p.starts_at end, 'requested_start', null, 'provider_name', c.name,
      'operation_key', case when x.actor_id = auth.uid() then x.response_key end)
    from public.job_replacement_responses x join public.job_replacement_proposals p on p.id = x.proposal_id
      join public.contractors c on c.id = p.contractor_id join public.job_operations w on w.id = p.withdrawal_operation_id
    where x.job_id = r.id
  )
  -- Entries in one transaction share a time; each answer sorts after the record it answers.
  select coalesce(jsonb_agg(e.item order by e.at, e.seq, e.sub), '[]'::jsonb) into history from entries e;

  open_op := private.open_reschedule_request(r);
  if open_op.id is not null then
    select * into answer from public.job_reschedule_responses where request_operation_id = open_op.id;
    open_request := jsonb_build_object('id', open_op.id,
      'actor', case when open_op.actor_id = r.customer_id then 'homeowner'
        when coalesce(public.has_role(open_op.actor_id, 'admin'), false) then 'operations'
        when open_op.actor_id = vendor_user then 'provider' else 'previous_provider' end,
      'at', open_op.created_at, 'reason', open_op.reason, 'requested_start', open_op.policy_assessment -> 'new_start',
      'initiator', coalesce(open_op.policy_assessment ->> 'initiator', 'homeowner'),
      'fee', open_op.policy_assessment -> 'fee',
      'fee_responsibility', open_op.policy_assessment -> 'fee_responsibility',
      'fee_waived_later', exists(select 1 from public.job_operation_adjustments x where x.operation_id = open_op.id),
      'requires_homeowner_acceptance', coalesce((open_op.policy_assessment ->> 'requires_homeowner_acceptance')::boolean, false),
      'answer', case when answer.id is not null then jsonb_build_object('accepted', answer.accepted, 'at', answer.created_at,
        'reason', answer.reason) end,
      'expected', jsonb_build_object('request_id', open_op.id, 'appointment', r.scheduled_start_at, 'contractor_id', r.contractor_id));
  end if;
  return jsonb_build_object('timezone', 'America/New_York', 'status', r.status, 'matching_status', r.matching_status,
    'has_provider', r.contractor_id is not null, 'recurring', coalesce(r.frequency, 'one-time') <> 'one-time',
    'appointment', r.scheduled_start_at, 'open_request', open_request, 'history', history,
    'replacement', private.job_replacement_state(r, is_admin));
end;
$function$;
