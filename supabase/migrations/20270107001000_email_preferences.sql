-- TRACE-196 / DEC-2026-105: each person's own email settings.
--
-- The emails fall into groups (owner-approved, DEC-2026-105). Two groups are optional, one per
-- audience, and each person can turn theirs off:
--   booking updates (homeowner): provider confirmed, appointment set or changed, provider withdrew,
--                                service cancelled, not available yet in your area
--   job updates (provider):      homeowner confirmed completion, accepted job cancelled
-- Every other email stays on for everyone: the ones that need an answer, a new job offer, and
-- support and dispute replies. A new kind is always-on until a decision puts it in a group.
--
-- The setting affects email only. In-app notices are unchanged. The operator switches stay above
-- it: a personal setting cannot turn on email that the switches keep off.
--
-- Additive: one table, three functions, and the claim restated with one more refusal.

-- 1. The stored choice. No row means the defaults: both groups on.
create table private.email_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  booking_updates boolean not null default true,
  job_updates boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table private.email_preferences enable row level security;
revoke all on table private.email_preferences from public, anon, authenticated, service_role;

-- 2. Which group a kind belongs to, and whether this person still wants it.
create function private.email_preference_allows(p_user uuid, p_kind text) returns boolean
language sql stable security definer set search_path to '' as $function$
  select case
    when p_kind in ('provider_confirmed', 'appointment_set', 'provider_withdrew', 'service_cancelled', 'no_provider')
      then coalesce((select p.booking_updates from private.email_preferences p where p.user_id = p_user), true)
    when p_kind in ('provider_work_confirmed', 'provider_job_cancelled')
      then coalesce((select p.job_updates from private.email_preferences p where p.user_id = p_user), true)
    else true
  end;
$function$;
revoke all on function private.email_preference_allows(uuid, text) from public, anon, authenticated, service_role;

-- 3. A signed-in person reads and changes their own settings, and nobody else's.
create function public.my_email_preferences() returns jsonb
language plpgsql stable security definer set search_path to '' as $function$
declare me uuid := auth.uid(); p private.email_preferences;
begin
  if me is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into p from private.email_preferences where user_id = me;
  return jsonb_build_object('booking_updates', coalesce(p.booking_updates, true),
                            'job_updates', coalesce(p.job_updates, true));
end $function$;
revoke all on function public.my_email_preferences() from public, anon;
grant execute on function public.my_email_preferences() to authenticated;

-- A null argument leaves that group as it is.
create function public.set_my_email_preferences(p_booking_updates boolean default null, p_job_updates boolean default null)
returns jsonb
language plpgsql security definer set search_path to '' as $function$
declare me uuid := auth.uid(); p private.email_preferences;
begin
  if me is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  insert into private.email_preferences as e (user_id, booking_updates, job_updates)
  values (me, coalesce(p_booking_updates, true), coalesce(p_job_updates, true))
  on conflict (user_id) do update
     set booking_updates = coalesce(p_booking_updates, e.booking_updates),
         job_updates = coalesce(p_job_updates, e.job_updates),
         updated_at = now()
  returning * into p;
  return jsonb_build_object('booking_updates', p.booking_updates, 'job_updates', p.job_updates);
end $function$;
revoke all on function public.set_my_email_preferences(boolean, boolean) from public, anon;
grant execute on function public.set_my_email_preferences(boolean, boolean) to authenticated;

-- 4. The claim, restated from 20270106001000 with the personal setting checked first.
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
