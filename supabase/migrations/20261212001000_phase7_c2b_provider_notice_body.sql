-- Phase 7 C2b review correction (TRACE-162, DEC-2026-076 row 7): forward fix to 20261211001000.
--
-- Codex review of 6e13cea: the job's provider was told "The reason is shown with the service" for every
-- kind, but a provider can read only a reschedule request's reason (job_schedule history). A
-- cancellation's reason is not on any reader the provider can open, and a withdrawn provider loses the
-- service. The provider's row now points to a reason only for a reschedule request; otherwise it says
-- what was recorded. Homeowner and admin rows, the support ticket, events and access rules are unchanged.
--
-- record_job_operation is restated from 20261211001000 with only the provider branch of the notice body
-- changed. Signature, volatility, security, search_path and grants (preserved by CREATE OR REPLACE) are
-- unchanged. Not in the money fingerprint. Existing notification rows are unchanged.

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
end $function$;
