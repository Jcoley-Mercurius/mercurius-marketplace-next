-- TRACE-192 / DEC-2026-101: homeowner email "your choice is needed".
--
-- When a homeowner's preferred provider can't take a request and another eligible provider could,
-- the matcher stops, records a 'consent_needed' run and writes the in-app notice "Provider choice
-- needed" (N-REQ-04, M2, DEC-2026-078). Nothing moves until the homeowner allows other providers
-- or cancels, and they were told only inside the app. This adds one email for the same event and
-- under the same rule: once per change into that state, to the request's homeowner, never for a
-- plan visit.
--
--   consent_needed run recorded in private.matching_runs -> one row in
--   private.homeowner_email_notices, same transaction -> the dispatcher claims, sends and records it
--
-- Not a reminder (DEC-2026-010, DEC-2026-078): one email per event, never repeated while the
-- choice stays open. Nothing is queued while the email switch is off. Queueing can never block or
-- undo the matcher: any failure in it is swallowed.
--
-- Additive. The matcher, its in-app notice and the consent command are not changed. One existing
-- function is replaced: public.homeowner_email_claim(uuid) learns the kind; everything else in it
-- is as before.

-- 1. The outbox learns the kind.
alter table private.homeowner_email_notices
  drop constraint homeowner_email_notices_kind_check,
  add constraint homeowner_email_notices_kind_check
    check (kind in ('plan_ready', 'completion_confirm', 'provider_confirmed', 'quote_ready', 'service_cancelled', 'provider_withdrew', 'no_provider', 'provider_choice')),
  add constraint homeowner_email_notices_provider_choice_request
    check (kind <> 'provider_choice' or (request_id is not null and event_at is not null));

-- 2. Queue the email when the matcher records that the homeowner's choice is needed.
create function private.homeowner_email_queue_provider_choice() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare homeowner uuid;
begin
  begin
    if private.homeowner_email_gate() then
      select r.customer_id into homeowner from public.service_requests r where r.id = new.request_id;
      if homeowner is not null then
        insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, event_at)
        values ('provider_choice', 'provider_choice:' || new.id, homeowner, new.request_id, now())
        on conflict (event_key) do nothing;
      end if;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_provider_choice() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_provider_choice
  after insert on private.matching_runs
  for each row
  when (new.outcome = 'consent_needed' and not new.plan_visit)
  execute function private.homeowner_email_queue_provider_choice();

-- 3. The claim refuses an email that is no longer true.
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
