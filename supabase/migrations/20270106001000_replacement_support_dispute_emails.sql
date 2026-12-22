-- TRACE-195 / DEC-2026-104: three more emails for events that already write an in-app notice.
--
--   replacement_proposed    an operator proposes a replacement provider and time (N-CXL-04) -> homeowner
--   support_reply           Mercurius replies on a support request (N-SUP-03)             -> the requester
--   provider_support_reply  the same, when the requester is a provider                      -> the requester
--   dispute_update          an operator updates or decides a dispute (N-FUL-10)            -> homeowner
--
--   the recorded event -> one row in private.homeowner_email_notices, same transaction -> the
--   dispatcher (TRACE-179) claims, sends and records it
--
-- Each is one email for one recorded event. None is a reminder (DEC-2026-010, DEC-2026-078). None
-- carries the operator's words, a provider name, a time or an amount. The provider's support reply
-- also needs the provider switch (TRACE-193). Test mode (TRACE-190) applies to all. Queueing can
-- never block or undo the business change: any failure in it is swallowed.
--
-- Additive. No business function is changed: not the replacement, support or dispute commands, and
-- no money function. One existing function is replaced: public.homeowner_email_claim(uuid) learns
-- the kinds; everything else in it is as before.

-- 1. The outbox learns the kinds and what each row speaks for.
alter table private.homeowner_email_notices
  add column proposal_id uuid references public.job_replacement_proposals(id) on delete cascade,
  add column message_id uuid references public.support_ticket_messages(id) on delete cascade,
  add column dispute_id uuid references public.disputes(id) on delete cascade,
  drop constraint homeowner_email_notices_kind_check,
  add constraint homeowner_email_notices_kind_check
    check (kind in ('plan_ready', 'completion_confirm', 'provider_confirmed', 'quote_ready', 'service_cancelled', 'provider_withdrew', 'no_provider', 'provider_choice', 'provider_offer', 'appointment_set', 'provider_work_confirmed', 'provider_job_cancelled', 'replacement_proposed', 'support_reply', 'provider_support_reply', 'dispute_update')),
  add constraint homeowner_email_notices_proposal_target
    check ((kind = 'replacement_proposed') = (proposal_id is not null)),
  add constraint homeowner_email_notices_message_target
    check ((kind in ('support_reply', 'provider_support_reply')) = (message_id is not null)),
  add constraint homeowner_email_notices_dispute_target
    check ((kind = 'dispute_update') = (dispute_id is not null)),
  add constraint homeowner_email_notices_trace195_event
    check (kind not in ('replacement_proposed', 'support_reply', 'provider_support_reply', 'dispute_update')
      or event_at is not null),
  add constraint homeowner_email_notices_trace195_request
    check (kind not in ('replacement_proposed', 'dispute_update') or request_id is not null);

-- 2. A replacement provider and time were proposed. One email per proposal.
create function private.homeowner_email_queue_replacement() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare homeowner uuid;
begin
  begin
    if private.homeowner_email_gate() then
      select r.customer_id into homeowner from public.service_requests r where r.id = new.job_id;
      if homeowner is not null then
        insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, proposal_id, event_at)
        values ('replacement_proposed', 'replacement_proposed:' || new.id, homeowner, new.job_id, new.id, now())
        on conflict (event_key) do nothing;
      end if;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_replacement() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_replacement
  after insert on public.job_replacement_proposals
  for each row
  execute function private.homeowner_email_queue_replacement();

-- 3. Mercurius replied on a support request. One email per reply the requester can see, to the
--    recipient the in-app notice uses (private.support_notice_recipient): the person who opened the
--    request themselves, or nobody. A requester who is a provider and not a homeowner gets the
--    provider email, which also needs the provider switch.
create function private.homeowner_email_queue_support_reply() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare t public.support_tickets; recipient uuid; provider boolean;
begin
  begin
    if private.homeowner_email_gate() then
      select * into t from public.support_tickets where id = new.ticket_id;
      recipient := private.support_notice_recipient(t);
      if recipient is not null then
        provider := not coalesce(public.has_role(recipient, 'homeowner'), false);
        if not provider or private.provider_email_gate() then
          insert into private.homeowner_email_notices(kind, event_key, user_id, message_id, event_at)
          values (case when provider then 'provider_support_reply' else 'support_reply' end,
            'support_reply:' || new.id, recipient, new.id, clock_timestamp())
          on conflict (event_key) do nothing;
        end if;
      end if;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_support_reply() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_support_reply
  after insert on public.support_ticket_messages
  for each row
  when (new.author_role = 'operations' and new.visibility = 'participant')
  execute function private.homeowner_email_queue_support_reply();

-- 4. A dispute was updated or decided. One email per recorded change of its status, to the
--    homeowner. The provider is not emailed, as they are not notified in the app (DEC-2026-054).
create function private.homeowner_email_queue_dispute_update() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  begin
    if private.homeowner_email_gate() and new.homeowner_id is not null then
      insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, dispute_id, event_at)
      values ('dispute_update',
        'dispute_update:' || new.id || ':' || to_char(clock_timestamp() at time zone 'UTC', 'YYYYMMDD"T"HH24MISSUS'),
        new.homeowner_id, new.job_id, new.id, clock_timestamp())
      on conflict (event_key) do nothing;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_dispute_update() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_dispute_update
  after update of status on public.disputes
  for each row
  when (new.status is distinct from old.status and new.status <> 'open')
  execute function private.homeowner_email_queue_dispute_update();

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
  elsif n.kind in ('provider_offer', 'provider_work_confirmed', 'provider_job_cancelled', 'provider_support_reply')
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
