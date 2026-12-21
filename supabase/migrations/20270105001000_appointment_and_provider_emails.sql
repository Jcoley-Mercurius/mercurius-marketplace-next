-- TRACE-194 / DEC-2026-103: three more emails, one to the homeowner and two to the provider.
--
--   appointment_set          an operator records or changes the appointment (N-APT-01) -> homeowner
--   provider_work_confirmed  the homeowner confirms the work is complete (N-FUL-03)    -> provider
--   provider_job_cancelled   a job with an assigned provider is cancelled (N-CXL-01)   -> provider
--
--   the recorded event -> one row in private.homeowner_email_notices, same transaction -> the
--   dispatcher (TRACE-179) claims, sends and records it
--
-- Each is one email for one recorded event, alongside the in-app notice that already exists. None
-- is a reminder (DEC-2026-010, DEC-2026-078). The homeowner email follows the email switch; the two
-- provider emails also need the provider switch (TRACE-193), which stays off as shipped. Test mode
-- (TRACE-190) applies to all three. Queueing can never block or undo the business change: any
-- failure in it is swallowed.
--
-- Additive. No business function is changed: not the appointment command, the status transition,
-- the confirmation record or any money function. One existing function is replaced:
-- public.homeowner_email_claim(uuid) learns the three kinds; everything else in it is as before.

-- 1. The outbox learns the kinds. An appointment email speaks for one recorded operation, as the
--    provider-withdrew email does.
alter table private.homeowner_email_notices
  drop constraint homeowner_email_notices_kind_check,
  add constraint homeowner_email_notices_kind_check
    check (kind in ('plan_ready', 'completion_confirm', 'provider_confirmed', 'quote_ready', 'service_cancelled', 'provider_withdrew', 'no_provider', 'provider_choice', 'provider_offer', 'appointment_set', 'provider_work_confirmed', 'provider_job_cancelled')),
  drop constraint homeowner_email_notices_withdrawal_target,
  add constraint homeowner_email_notices_operation_target
    check ((kind in ('provider_withdrew', 'appointment_set')) = (operation_id is not null)),
  add constraint homeowner_email_notices_trace194_request
    check (kind not in ('appointment_set', 'provider_work_confirmed', 'provider_job_cancelled')
      or (request_id is not null and event_at is not null));

-- 2. An appointment was recorded or changed. One email per recorded operation; an operation that
--    keeps the appointment as it was ('kept') sends nothing.
create function private.homeowner_email_queue_appointment() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare homeowner uuid;
begin
  begin
    if private.homeowner_email_gate() and new.policy_assessment->>'outcome' in ('recorded', 'changed') then
      select r.customer_id into homeowner from public.service_requests r where r.id = new.job_id;
      if homeowner is not null then
        insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, operation_id, event_at)
        values ('appointment_set', 'appointment_set:' || new.id, homeowner, new.job_id, new.id, now())
        on conflict (event_key) do nothing;
      end if;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_appointment() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_appointment
  after insert on public.job_operations
  for each row
  when (new.kind = 'appointment')
  execute function private.homeowner_email_queue_appointment();

-- 3. The homeowner confirmed the work. One email per confirmation, to the assigned provider's own
--    account; a provider with no account gets none, as with the in-app notice.
create function private.provider_email_queue_work_confirmed() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare provider_user uuid;
begin
  begin
    if private.provider_email_gate() and new.contractor_id is not null and new.homeowner_confirmed_at is not null then
      select c.user_id into provider_user from public.contractors c where c.id = new.contractor_id;
      if provider_user is not null then
        insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, event_at)
        values ('provider_work_confirmed',
          'provider_work_confirmed:' || new.id || ':' || to_char(new.homeowner_confirmed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISSUS'),
          provider_user, new.id, new.homeowner_confirmed_at)
        on conflict (event_key) do nothing;
      end if;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.provider_email_queue_work_confirmed() from public, anon, authenticated, service_role;

create trigger provider_email_queue_work_confirmed
  after update of status on public.service_requests
  for each row
  when (new.status = 'homeowner_confirmed' and old.status is distinct from new.status)
  execute function private.provider_email_queue_work_confirmed();

-- 4. A job a provider had accepted was cancelled. One email per cancellation. A provider who
--    withdrew is no longer on the request, so is not emailed. A provider who only held an offer
--    they had not accepted (the request is still 'matched') is not emailed either: their offer
--    email already says offers can close, and the in-app notice still tells them.
create function private.provider_email_queue_job_cancelled() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare provider_user uuid;
begin
  begin
    if private.provider_email_gate() then
      select c.user_id into provider_user from public.contractors c where c.id = new.contractor_id;
      if provider_user is not null then
        insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, event_at)
        values ('provider_job_cancelled',
          'provider_job_cancelled:' || new.id || ':' || to_char(now() at time zone 'UTC', 'YYYYMMDD"T"HH24MISSUS'),
          provider_user, new.id, now())
        on conflict (event_key) do nothing;
      end if;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.provider_email_queue_job_cancelled() from public, anon, authenticated, service_role;

create trigger provider_email_queue_job_cancelled
  after update of status on public.service_requests
  for each row
  when (new.status = 'cancelled' and old.status not in ('cancelled', 'pending', 'matched', 'quoted') and new.contractor_id is not null)
  execute function private.provider_email_queue_job_cancelled();

-- 5. The claim refuses an email that is no longer true.
create or replace function public.homeowner_email_claim(p_notice uuid) returns jsonb
language plpgsql security definer set search_path to '' as $function$
declare n private.homeowner_email_notices; recipient text; claim uuid; stale text; testers text[];
begin
  if not private.homeowner_email_gate() then return jsonb_build_object('claimed', false, 'state', 'disabled'); end if;
  select * into n from private.homeowner_email_notices where id = p_notice for update;
  if not found then raise exception 'Email notice not found' using errcode = 'P0002'; end if;
  if not private.homeowner_email_claimable(n) then return jsonb_build_object('claimed', false, 'state', n.state); end if;

  -- The email says the plan is ready. If it no longer is, do not send it.
  if n.kind = 'plan_ready' and not coalesce((private.money_plan_payment_state(n.submission_id)->>'payable')::boolean, false) then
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
  elsif n.kind in ('provider_offer', 'provider_work_confirmed', 'provider_job_cancelled')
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
