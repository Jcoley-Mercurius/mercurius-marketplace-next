-- TRACE-186 / DEC-2026-096: three more homeowner service emails.
--
--   provider_confirmed  a request enters 'scheduled' with a provider (N-REQ-03, N-QTE-10, N-CXL-06 paths)
--   quote_ready         a quote that needs the homeowner's answer is attached to a request (N-QTE-03)
--   service_cancelled   a request enters 'cancelled' (N-CXL-01, and N-CXL-02 with no replacement)
--
--   the change on public.service_requests -> one row in private.homeowner_email_notices, same
--   transaction -> the dispatcher (TRACE-179, 180, 181, 184) claims, sends and records it
--
-- Each is one email for one recorded event, alongside the in-app notice that already exists. None
-- is a reminder (DEC-2026-010, DEC-2026-078). Nothing is queued while the email switch is off.
-- Queueing can never block or undo the business change: any failure in it is swallowed.
--
-- Additive. No existing business function is changed. One existing function is replaced:
-- public.homeowner_email_claim(uuid) learns the three kinds; plan_ready and completion_confirm are
-- handled as before.

-- 1. The outbox learns the kinds, and which quote a quote email is about.
alter table private.homeowner_email_notices
  drop constraint homeowner_email_notices_kind_check,
  add constraint homeowner_email_notices_kind_check
    check (kind in ('plan_ready', 'completion_confirm', 'provider_confirmed', 'quote_ready', 'service_cancelled')),
  add column quote_id uuid references public.request_quotes(id) on delete cascade,
  add constraint homeowner_email_notices_event_target
    check (kind not in ('provider_confirmed', 'quote_ready', 'service_cancelled')
      or (request_id is not null and event_at is not null)),
  add constraint homeowner_email_notices_quote_target
    check ((kind = 'quote_ready') = (quote_id is not null));

-- 2. A provider confirmed: the request is scheduled with a provider. One email per request and
--    provider, so a later return to 'scheduled' with the same provider sends nothing more.
--    'scheduled' is reached only from the three statuses before it (job_transition_allowed); the
--    trigger names them, so no other write can queue this email.
create function private.homeowner_email_queue_provider_confirmed() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  begin
    if private.homeowner_email_gate() and new.customer_id is not null and new.contractor_id is not null then
      insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, event_at)
      values ('provider_confirmed', 'provider_confirmed:' || new.id || ':' || new.contractor_id,
        new.customer_id, new.id, now())
      on conflict (event_key) do nothing;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_provider_confirmed() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_provider_confirmed
  after update of status on public.service_requests
  for each row
  when (new.status = 'scheduled' and old.status in ('pending', 'matched', 'quoted'))
  execute function private.homeowner_email_queue_provider_confirmed();

-- 3. A quote needs the homeowner's answer. One email per quote; a revised quote is a new quote.
create function private.homeowner_email_queue_quote_ready() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  begin
    if private.homeowner_email_gate() and new.customer_id is not null then
      insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, quote_id, event_at)
      values ('quote_ready', 'quote_ready:' || new.id || ':' || new.current_quote_id,
        new.customer_id, new.id, new.current_quote_id, now())
      on conflict (event_key) do nothing;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_quote_ready() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_quote_ready
  after update of quote_status, current_quote_id on public.service_requests
  for each row
  when (new.quote_status = 'submitted' and new.current_quote_id is not null
    and (old.quote_status is distinct from new.quote_status or old.current_quote_id is distinct from new.current_quote_id))
  execute function private.homeowner_email_queue_quote_ready();

-- 4. A service was cancelled. One email per cancellation.
create function private.homeowner_email_queue_cancelled() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  begin
    if private.homeowner_email_gate() and new.customer_id is not null then
      insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, event_at)
      values ('service_cancelled',
        'service_cancelled:' || new.id || ':' || to_char(now() at time zone 'UTC', 'YYYYMMDD"T"HH24MISSUS'),
        new.customer_id, new.id, now())
      on conflict (event_key) do nothing;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_cancelled() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_cancelled
  after update of status on public.service_requests
  for each row
  when (new.status = 'cancelled' and old.status is distinct from new.status)
  execute function private.homeowner_email_queue_cancelled();

-- 5. The claim refuses an email that is no longer true.
create or replace function public.homeowner_email_claim(p_notice uuid) returns jsonb
language plpgsql security definer set search_path to '' as $function$
declare n private.homeowner_email_notices; recipient text; claim uuid; stale text;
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
