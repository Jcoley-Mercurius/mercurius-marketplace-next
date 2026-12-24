-- TRACE-202 / DEC-2026-107: six more emails for events that already write an in-app notice, or
-- (the dispute acknowledgement) that the product already records.
--
--   time_proposed                  a provider's proposed new time is recorded (N-APT-02)   -> homeowner
--   service_problem                a no-show, an unfinished job or the like is recorded
--                                  (N-FUL-07)                                               -> homeowner
--   dispute_received               the homeowner raises a dispute (N-FUL-09)               -> homeowner
--   provider_appointment_set       an operator records or changes the appointment
--                                  (N-APT-01)                                               -> provider
--   provider_time_answered         the homeowner answers the provider's proposed time
--                                  (N-APT-03)                                               -> provider
--   provider_replacement_answered  the homeowner accepts or declines a replacement
--                                  (N-CXL-05)                                               -> provider
--
--   the recorded event -> one row in private.homeowner_email_notices, same transaction -> the
--   dispatcher (TRACE-179) claims, sends and records it
--
-- Each is one email for one recorded event. None is a reminder (DEC-2026-010, DEC-2026-078). None
-- carries anyone's free text (G3-05), a name, a time or an amount. The three provider emails also
-- need the provider switch (TRACE-193) and follow the provider's "Job updates" setting; the
-- service-problem email follows the homeowner's "Booking updates" setting (TRACE-197). Test mode
-- (TRACE-190) applies to all. Queueing can never block or undo the business change: any failure in
-- it is swallowed.
--
-- Additive. No business function is changed: not the operation, appointment, reschedule,
-- replacement or dispute commands, and no money function. Two existing functions are replaced:
-- private.email_preference_allows learns which setting four of the kinds follow, and
-- public.homeowner_email_claim(uuid) learns the six kinds; everything else in them is as before.

-- 1. The outbox learns the kinds and what each row speaks for.
alter table private.homeowner_email_notices
  drop constraint homeowner_email_notices_kind_check,
  add constraint homeowner_email_notices_kind_check
    check (kind in ('plan_ready', 'completion_confirm', 'provider_confirmed', 'quote_ready', 'service_cancelled', 'provider_withdrew', 'no_provider', 'provider_choice', 'provider_offer', 'appointment_set', 'provider_work_confirmed', 'provider_job_cancelled', 'replacement_proposed', 'support_reply', 'provider_support_reply', 'dispute_update', 'time_proposed', 'service_problem', 'dispute_received', 'provider_appointment_set', 'provider_time_answered', 'provider_replacement_answered')),
  drop constraint homeowner_email_notices_operation_target,
  add constraint homeowner_email_notices_operation_target
    check ((kind in ('provider_withdrew', 'appointment_set', 'time_proposed', 'service_problem', 'provider_appointment_set', 'provider_time_answered')) = (operation_id is not null)),
  drop constraint homeowner_email_notices_proposal_target,
  add constraint homeowner_email_notices_proposal_target
    check ((kind in ('replacement_proposed', 'provider_replacement_answered')) = (proposal_id is not null)),
  drop constraint homeowner_email_notices_dispute_target,
  add constraint homeowner_email_notices_dispute_target
    check ((kind in ('dispute_update', 'dispute_received')) = (dispute_id is not null)),
  add constraint homeowner_email_notices_trace199_request
    check (kind not in ('time_proposed', 'service_problem', 'dispute_received', 'provider_appointment_set', 'provider_time_answered', 'provider_replacement_answered')
      or (request_id is not null and event_at is not null));

-- 2. A provider's proposed new time was recorded (by the provider, or by an operator for them).
--    It needs the homeowner's answer, so one email per recorded request. A homeowner's own request
--    for a new time needs no answer from them and sends nothing.
create function private.homeowner_email_queue_time_proposed() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare homeowner uuid;
begin
  begin
    if private.homeowner_email_gate() and new.policy_assessment->>'initiator' = 'provider' then
      select r.customer_id into homeowner from public.service_requests r where r.id = new.job_id;
      if homeowner is not null then
        insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, operation_id, event_at)
        values ('time_proposed', 'time_proposed:' || new.id, homeowner, new.job_id, new.id, now())
        on conflict (event_key) do nothing;
      end if;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_time_proposed() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_time_proposed
  after insert on public.job_operations
  for each row
  when (new.kind = 'reschedule_request')
  execute function private.homeowner_email_queue_time_proposed();

-- 3. A problem with a service was recorded: a no-show, an unfinished or partly finished job, or
--    the homeowner being unavailable. One email per recorded operation, whoever recorded it. A
--    no-show recorded by an operator is a provider withdrawal: the provider-withdrew email
--    (TRACE-188) speaks for it, so nothing is queued here.
create function private.homeowner_email_queue_service_problem() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare homeowner uuid;
begin
  begin
    if private.homeowner_email_gate()
       and not (new.kind = 'no_show' and coalesce(public.has_role(new.actor_id, 'admin'), false)) then
      select r.customer_id into homeowner from public.service_requests r where r.id = new.job_id;
      if homeowner is not null then
        insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, operation_id, event_at)
        values ('service_problem', 'service_problem:' || new.id, homeowner, new.job_id, new.id, now())
        on conflict (event_key) do nothing;
      end if;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_service_problem() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_service_problem
  after insert on public.job_operations
  for each row
  when (new.kind in ('no_show', 'partial_completion', 'customer_unavailable', 'unable_to_complete'))
  execute function private.homeowner_email_queue_service_problem();

-- 4. The homeowner raised a dispute. One acknowledgement per dispute, to the homeowner. The
--    provider is not emailed, as they are not notified in the app (DEC-2026-054).
create function private.homeowner_email_queue_dispute_received() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  begin
    if private.homeowner_email_gate() and new.homeowner_id is not null and new.job_id is not null then
      insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, dispute_id, event_at)
      values ('dispute_received', 'dispute_received:' || new.id, new.homeowner_id, new.job_id, new.id, clock_timestamp())
      on conflict (event_key) do nothing;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_dispute_received() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_dispute_received
  after insert on public.disputes
  for each row
  execute function private.homeowner_email_queue_dispute_received();

-- 5. An appointment was recorded or changed: the assigned provider's own account is told too. One
--    email per recorded operation; an operation that keeps the appointment sends nothing.
create function private.provider_email_queue_appointment() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare provider_user uuid;
begin
  begin
    if private.provider_email_gate() and new.policy_assessment->>'outcome' in ('recorded', 'changed') then
      select c.user_id into provider_user from public.service_requests r
        join public.contractors c on c.id = r.contractor_id where r.id = new.job_id;
      if provider_user is not null then
        insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, operation_id, event_at)
        values ('provider_appointment_set', 'provider_appointment_set:' || new.id, provider_user, new.job_id, new.id, now())
        on conflict (event_key) do nothing;
      end if;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.provider_email_queue_appointment() from public, anon, authenticated, service_role;

create trigger provider_email_queue_appointment
  after insert on public.job_operations
  for each row
  when (new.kind = 'appointment')
  execute function private.provider_email_queue_appointment();

-- 6. The homeowner answered the provider's proposed time. One email per answer, to the assigned
--    provider's own account. The row names the request operation that was answered.
create function private.provider_email_queue_time_answered() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare provider_user uuid;
begin
  begin
    if private.provider_email_gate() then
      select c.user_id into provider_user from public.service_requests r
        join public.contractors c on c.id = r.contractor_id where r.id = new.job_id;
      if provider_user is not null then
        insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, operation_id, event_at)
        values ('provider_time_answered', 'provider_time_answered:' || new.id, provider_user, new.job_id,
          new.request_operation_id, now())
        on conflict (event_key) do nothing;
      end if;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.provider_email_queue_time_answered() from public, anon, authenticated, service_role;

create trigger provider_email_queue_time_answered
  after insert on public.job_reschedule_responses
  for each row
  execute function private.provider_email_queue_time_answered();

-- 7. The homeowner accepted or declined a replacement. One email per answer, to the account of the
--    provider who had accepted the replacement job.
create function private.provider_email_queue_replacement_answered() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare provider_user uuid;
begin
  begin
    if private.provider_email_gate() then
      select c.user_id into provider_user from public.job_replacement_proposals p
        join public.contractors c on c.id = p.contractor_id where p.id = new.proposal_id;
      if provider_user is not null then
        insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, proposal_id, event_at)
        values ('provider_replacement_answered', 'provider_replacement_answered:' || new.id, provider_user, new.job_id,
          new.proposal_id, now())
        on conflict (event_key) do nothing;
      end if;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.provider_email_queue_replacement_answered() from public, anon, authenticated, service_role;

create trigger provider_email_queue_replacement_answered
  after insert on public.job_replacement_responses
  for each row
  execute function private.provider_email_queue_replacement_answered();

-- 8. Personal settings (TRACE-197): the service-problem email follows "Booking updates"; the three
--    provider emails follow "Job updates". The proposed-time and dispute-received emails are always
--    sent, like the other emails that need an answer or concern a dispute.
create or replace function private.email_preference_allows(p_user uuid, p_kind text) returns boolean
language sql stable security definer set search_path to '' as $function$
  select case
    when p_kind in ('provider_confirmed', 'appointment_set', 'provider_withdrew', 'service_cancelled', 'no_provider', 'service_problem')
      then coalesce((select p.booking_updates from private.email_preferences p where p.user_id = p_user), true)
    when p_kind in ('provider_work_confirmed', 'provider_job_cancelled', 'provider_appointment_set', 'provider_time_answered', 'provider_replacement_answered')
      then coalesce((select p.job_updates from private.email_preferences p where p.user_id = p_user), true)
    else true
  end;
$function$;
revoke all on function private.email_preference_allows(uuid, text) from public, anon, authenticated, service_role;

-- 9. The claim refuses an email that is no longer true.
create or replace function public.homeowner_email_claim(p_notice uuid) returns jsonb
language plpgsql security definer set search_path to '' as $function$
declare n private.homeowner_email_notices; recipient text; claim uuid; stale text; testers text[];
begin
  if not private.homeowner_email_gate() then return jsonb_build_object('claimed', false, 'state', 'disabled'); end if;
  select * into n from private.homeowner_email_notices where id = p_notice for update;
  if not found then raise exception 'Email notice not found' using errcode = 'P0002'; end if;
  if not private.homeowner_email_claimable(n) then return jsonb_build_object('claimed', false, 'state', n.state); end if;

  -- The recipient's own choice comes first: an optional email they have turned off is not sent,
  -- whatever else is true of it. Checked here, at send time, so a choice made after the email was
  -- queued still counts.
  if not private.email_preference_allows(n.user_id, n.kind) then
    stale := 'Not sent: the recipient turned these emails off';
  -- The email says the plan is ready. If it no longer is, do not send it.
  elsif n.kind = 'plan_ready' and not coalesce((private.money_plan_payment_state(n.submission_id)->>'payable')::boolean, false) then
    stale := 'Not sent: the plan is no longer ready';
  -- The email asks for a confirmation. If this completion no longer waits for one (confirmed,
  -- disputed, under review, reworked or marked complete again), do not send it.
  elsif n.kind = 'completion_confirm' and not exists (
       select 1 from public.service_requests r
        where r.id = n.request_id and r.status = 'vendor_completed'
          and r.vendor_completed_at = n.event_at and r.customer_id = n.user_id) then
    stale := 'Not sent: the service no longer waits for confirmation';
  -- The email says a provider confirmed. If the request is no longer scheduled with a provider
  -- (cancelled, the provider withdrew, or the work already moved on), do not send it.
  elsif n.kind = 'provider_confirmed' and not exists (
       select 1 from public.service_requests r
        where r.id = n.request_id and r.status = 'scheduled'
          and r.contractor_id is not null and r.customer_id = n.user_id) then
    stale := 'Not sent: the service is no longer newly confirmed';
  -- The email says a quote is ready to review. If that quote was answered, replaced or expired,
  -- or the request was cancelled, do not send it.
  elsif n.kind = 'quote_ready' and not exists (
       select 1 from public.service_requests r
        where r.id = n.request_id and r.quote_status = 'submitted' and r.current_quote_id = n.quote_id
          and (r.quote_expires_at is null or r.quote_expires_at > now())
          and r.status <> 'cancelled' and r.customer_id = n.user_id) then
    stale := 'Not sent: the quote no longer waits for an answer';
  -- The email says the service was cancelled. If it is not cancelled now, do not send it.
  elsif n.kind = 'service_cancelled' and not exists (
       select 1 from public.service_requests r
        where r.id = n.request_id and r.status = 'cancelled' and r.customer_id = n.user_id) then
    stale := 'Not sent: the service is not cancelled';
  -- The email says the provider is no longer assigned and Mercurius is arranging the next step. If
  -- that withdrawal is settled (a replacement was accepted, or no replacement was recorded), the
  -- request was cancelled, or a later withdrawal replaced it, do not send it.
  elsif n.kind = 'provider_withdrew' and not exists (
       select 1 from public.service_requests r
        where r.id = n.request_id and r.status <> 'cancelled' and r.customer_id = n.user_id
          and private.provider_withdrawal_open(r)
          and (private.latest_withdrawal(r.id)).id = n.operation_id) then
    stale := 'Not sent: the provider change is already settled';
  -- A request that ran out of providers because its provider withdrew: the provider-withdrew email
  -- (TRACE-188) is queued in the same transaction and speaks for it. What follows a withdrawal is
  -- decided per case (CFG-007), so "not available yet" is not sent on top of it.
  elsif n.kind = 'no_provider' and exists (
       select 1 from public.service_requests r
        where r.id = n.request_id and private.provider_withdrawal_open(r)) then
    stale := 'Not sent: the provider-withdrew email covers this request';
  -- The email says the request is not available yet in the area. If it was cancelled, offered again
  -- or matched since, do not send it.
  elsif n.kind = 'no_provider' and not exists (
       select 1 from public.service_requests r
        where r.id = n.request_id and r.status = 'pending'
          and r.matching_status in ('exhausted', 'sourcing') and r.customer_id = n.user_id) then
    stale := 'Not sent: the request is no longer unavailable';
  -- The email asks the homeowner to allow other providers or cancel. If the choice was made, the
  -- request was cancelled, or it was matched or offered since, do not send it.
  elsif n.kind = 'provider_choice' and not exists (
       select 1 from public.service_requests r
        where r.id = n.request_id and r.status = 'pending'
          and r.matching_status = 'awaiting_consent' and r.customer_id = n.user_id) then
    stale := 'Not sent: the provider choice is no longer needed';
  -- A provider email is sent only while the provider switch is on.
  elsif n.kind in ('provider_offer', 'provider_work_confirmed', 'provider_job_cancelled', 'provider_support_reply',
                    'provider_appointment_set', 'provider_time_answered', 'provider_replacement_answered')
        and not private.provider_email_gate() then
    stale := 'Not sent: provider emails are switched off';
  -- The email says an offer is waiting. If it was answered, expired or released, or the provider's
  -- account changed, do not send it.
  elsif n.kind = 'provider_offer' and not exists (
       select 1 from public.job_match_attempts a
         join public.contractors c on c.id = a.contractor_id
        where a.id = n.offer_id and a.service_request_id = n.request_id and a.outcome = 'pending'
          and (a.expires_at is null or a.expires_at > now()) and c.user_id = n.user_id) then
    stale := 'Not sent: the offer is no longer open';
  -- The email says an appointment was set. If the request is no longer scheduled, that appointment
  -- was changed again or has passed, do not send it.
  elsif n.kind = 'appointment_set' and not exists (
       select 1 from public.service_requests r
         join public.job_operations o on o.id = n.operation_id and o.job_id = r.id
        where r.id = n.request_id and r.status = 'scheduled' and r.customer_id = n.user_id
          and r.scheduled_start_at = (o.policy_assessment->>'new_start')::timestamptz
          and r.scheduled_start_at > now()) then
    stale := 'Not sent: the appointment has changed or passed';
  -- The email says the homeowner confirmed the work. If that confirmation no longer stands (the job
  -- is disputed, was reworked or confirmed again) or the provider's account changed, do not send it.
  elsif n.kind = 'provider_work_confirmed' and not exists (
       select 1 from public.service_requests r
         join public.contractors c on c.id = r.contractor_id
        where r.id = n.request_id and c.user_id = n.user_id and not coalesce(r.disputed, false)
          and r.status in ('homeowner_confirmed', 'completed', 'review_requested', 'reviewed', 'closed')
          and r.homeowner_confirmed_at = n.event_at) then
    stale := 'Not sent: the confirmation no longer stands';
  -- The email says a job assigned to the provider was cancelled. If it is not cancelled now, or it
  -- is no longer that provider's, do not send it.
  elsif n.kind = 'provider_job_cancelled' and not exists (
       select 1 from public.service_requests r
         join public.contractors c on c.id = r.contractor_id
        where r.id = n.request_id and r.status = 'cancelled' and c.user_id = n.user_id) then
    stale := 'Not sent: the job is not cancelled';
  -- The email asks the homeowner to accept or decline a replacement. If that proposal is no longer
  -- the one waiting for their answer (answered, replaced, withdrawn, cancelled or its time passed),
  -- do not send it. The test is the product's own replacement state.
  elsif n.kind = 'replacement_proposed' and not exists (
       select 1 from public.service_requests r
         join public.job_replacement_proposals p on p.id = n.proposal_id and p.job_id = r.id
        where r.id = n.request_id and r.customer_id = n.user_id and p.starts_at > now()
          and private.job_replacement_state(r, false)->>'state' = 'awaiting_homeowner'
          and private.job_replacement_state(r, false)->'proposal'->>'id' = p.id::text) then
    stale := 'Not sent: the replacement no longer waits for an answer';
  -- The email says Mercurius replied on a support request. If the requester has written since, a
  -- later reply speaks for it, or the reply can no longer be shown to them, do not send it.
  elsif n.kind in ('support_reply', 'provider_support_reply') and not exists (
       select 1 from public.support_ticket_messages m
         join public.support_tickets t on t.id = m.ticket_id
        where m.id = n.message_id and m.author_role = 'operations' and m.visibility = 'participant'
          and private.support_notice_recipient(t) = n.user_id
          and not exists (select 1 from public.support_ticket_messages back
                           where back.ticket_id = m.ticket_id and back.author_role = 'requester'
                             and back.created_at > n.event_at)
          and not exists (select 1 from private.homeowner_email_notices later
                            join public.support_ticket_messages lm on lm.id = later.message_id
                           where lm.ticket_id = m.ticket_id and later.id <> n.id
                             and later.event_at > n.event_at)) then
    stale := 'Not sent: the support request has moved on';
  -- The email says a dispute has an update. If a later update speaks for it, or the dispute is no
  -- longer that homeowner's, do not send it.
  elsif n.kind = 'dispute_update' and (
       not exists (select 1 from public.disputes d
                    where d.id = n.dispute_id and d.homeowner_id = n.user_id and d.status <> 'open')
       or exists (select 1 from private.homeowner_email_notices later
                   where later.kind = 'dispute_update' and later.dispute_id = n.dispute_id
                     and later.id <> n.id and later.event_at > n.event_at)) then
    stale := 'Not sent: a later dispute update replaced it';
  -- The email asks the homeowner to answer a time their provider proposed. If that request is no
  -- longer the open one (answered by an appointment, replaced, or closed by a cancellation or
  -- withdrawal), the homeowner already answered, or the proposed time has passed, do not send it.
  elsif n.kind = 'time_proposed' and not exists (
       select 1 from public.service_requests r
         join public.job_operations o on o.id = n.operation_id and o.job_id = r.id
        where r.id = n.request_id and r.customer_id = n.user_id
          and (private.open_reschedule_request(r)).id = o.id
          and (o.policy_assessment->>'new_start')::timestamptz > now()
          and not exists (select 1 from public.job_reschedule_responses a where a.request_operation_id = o.id)) then
    stale := 'Not sent: the proposed time no longer waits for an answer';
  -- The email says a problem was recorded and Mercurius is reviewing it. If the service was
  -- cancelled since, or a later recorded problem speaks for it, do not send it.
  elsif n.kind = 'service_problem' and (
       not exists (select 1 from public.service_requests r
                    where r.id = n.request_id and r.customer_id = n.user_id and r.status <> 'cancelled')
       or exists (select 1 from public.job_operations o
                    join public.job_operations later on later.job_id = o.job_id and later.seq > o.seq
                   where o.id = n.operation_id
                     and later.kind in ('no_show', 'partial_completion', 'customer_unavailable', 'unable_to_complete'))) then
    stale := 'Not sent: the service has moved on';
  -- The email says a dispute was received. If Mercurius has already updated or decided it, the
  -- update email speaks for it; if it is no longer that homeowner's, do not send it.
  elsif n.kind = 'dispute_received' and not exists (
       select 1 from public.disputes d
        where d.id = n.dispute_id and d.homeowner_id = n.user_id and d.status = 'open') then
    stale := 'Not sent: the dispute already has an update';
  -- The provider's appointment email: as the homeowner's, and only to the provider still assigned.
  elsif n.kind = 'provider_appointment_set' and not exists (
       select 1 from public.service_requests r
         join public.job_operations o on o.id = n.operation_id and o.job_id = r.id
         join public.contractors c on c.id = r.contractor_id
        where r.id = n.request_id and r.status = 'scheduled' and c.user_id = n.user_id
          and r.scheduled_start_at = (o.policy_assessment->>'new_start')::timestamptz
          and r.scheduled_start_at > now()) then
    stale := 'Not sent: the appointment has changed or passed';
  -- The email says the homeowner answered the provider's proposed time. If that request is closed
  -- (the appointment was recorded, which has its own email, or the job was cancelled or the
  -- provider withdrew) or the provider is no longer assigned, do not send it.
  elsif n.kind = 'provider_time_answered' and not exists (
       select 1 from public.service_requests r
         join public.contractors c on c.id = r.contractor_id
        where r.id = n.request_id and c.user_id = n.user_id
          and (private.open_reschedule_request(r)).id = n.operation_id) then
    stale := 'Not sent: the proposed time is already settled';
  -- The email says the homeowner answered a replacement the provider accepted. An acceptance must
  -- still stand (the job is scheduled with that provider); a decline stays true.
  elsif n.kind = 'provider_replacement_answered' and not exists (
       select 1 from public.job_replacement_proposals p
         join public.job_replacement_responses a on a.proposal_id = p.id
         join public.contractors c on c.id = p.contractor_id
         join public.service_requests r on r.id = p.job_id
        where p.id = n.proposal_id and r.id = n.request_id and c.user_id = n.user_id
          and (not a.accepted or (r.status = 'scheduled' and r.contractor_id = p.contractor_id))) then
    stale := 'Not sent: the replacement job has changed';
  end if;
  if stale is not null then
    update private.homeowner_email_notices
       set state = 'skipped', claim_id = null, last_error = stale, updated_at = now()
     where id = n.id;
    return jsonb_build_object('claimed', false, 'state', 'skipped');
  end if;

  select nullif(btrim(u.email), '') into recipient from auth.users u
   where u.id = n.user_id and u.email_confirmed_at is not null and u.deleted_at is null;
  if recipient is null then
    update private.homeowner_email_notices
       set state = 'skipped', claim_id = null, last_error = 'Not sent: no confirmed email on the account', updated_at = now()
     where id = n.id;
    return jsonb_build_object('claimed', false, 'state', 'skipped');
  end if;

  -- Test mode: while the test list is not empty, only an address on it is sent to. Every other
  -- email is closed as not sent, so that emptying the list later does not release a backlog.
  select s.test_recipients into testers from private.homeowner_email_settings s;
  if coalesce(cardinality(testers), 0) > 0
     and not exists (select 1 from unnest(testers) t where lower(btrim(t)) = lower(recipient)) then
    update private.homeowner_email_notices
       set state = 'skipped', claim_id = null, last_error = 'Not sent: test mode is on and this address is not on the test list', updated_at = now()
     where id = n.id;
    return jsonb_build_object('claimed', false, 'state', 'skipped');
  end if;

  claim := gen_random_uuid();
  update private.homeowner_email_notices
     set state = 'sending', claim_id = claim, claimed_at = now(), first_claimed_at = coalesce(first_claimed_at, now()),
         attempts = attempts + 1, updated_at = now()
   where id = n.id;
  return jsonb_build_object('claimed', true, 'claim_id', claim, 'attempt', n.attempts + 1,
    'notice_id', n.id, 'kind', n.kind, 'recipient', recipient);
end $function$;
revoke all on function public.homeowner_email_claim(uuid) from public, anon, authenticated;
grant execute on function public.homeowner_email_claim(uuid) to service_role;
