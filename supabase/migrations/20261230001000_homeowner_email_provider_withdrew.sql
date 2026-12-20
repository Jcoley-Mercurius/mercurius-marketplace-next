-- TRACE-188 / DEC-2026-097: homeowner email "your provider is no longer assigned".
--
-- A provider withdrawal (provider_cancel, or a no-show confirmed by operations; N-CXL-02) does not
-- cancel the request, so the cancellation email (TRACE-186) is not sent and the homeowner hears
-- nothing by email. The in-app notice is "Service update — provider cancel: <reason>".
--
--   withdrawal recorded in public.job_operations -> one row in private.homeowner_email_notices, same
--   transaction -> the dispatcher (TRACE-179, 180, 181, 184) claims, sends and records it
--
-- One email per recorded withdrawal. Not a reminder (DEC-2026-010, DEC-2026-078). Nothing is queued
-- while the email switch is off. Queueing can never block or undo the withdrawal: any failure in it
-- is swallowed.
--
-- Additive. No existing business function is changed. One existing function is replaced:
-- public.homeowner_email_claim(uuid) learns the kind; the five earlier kinds are handled as before.

-- 1. The outbox learns the kind, and which withdrawal a row is about.
alter table private.homeowner_email_notices
  drop constraint homeowner_email_notices_kind_check,
  add constraint homeowner_email_notices_kind_check
    check (kind in ('plan_ready', 'completion_confirm', 'provider_confirmed', 'quote_ready', 'service_cancelled', 'provider_withdrew')),
  add column operation_id uuid references public.job_operations(id) on delete cascade,
  add constraint homeowner_email_notices_withdrawal_target
    check ((kind = 'provider_withdrew') = (operation_id is not null)),
  add constraint homeowner_email_notices_withdrawal_request
    check (kind <> 'provider_withdrew' or (request_id is not null and event_at is not null));

-- 2. Queue the email when a withdrawal is recorded. The test is the one
--    private.provider_withdrawal_open applies: a provider's own cancellation, or a no-show recorded
--    by an operator; not a withdrawal before the homeowner accepted that provider's terms.
create function private.homeowner_email_queue_provider_withdrew() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare homeowner uuid;
begin
  begin
    if private.homeowner_email_gate()
       and (new.kind = 'provider_cancel' or (new.kind = 'no_show' and coalesce(public.has_role(new.actor_id, 'admin'), false)))
       and coalesce(new.before_value->>'matching_status', '') <> 'awaiting_terms' then
      select r.customer_id into homeowner from public.service_requests r where r.id = new.job_id;
      if homeowner is not null then
        insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, operation_id, event_at)
        values ('provider_withdrew', 'provider_withdrew:' || new.id, homeowner, new.job_id, new.id, now())
        on conflict (event_key) do nothing;
      end if;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_provider_withdrew() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_provider_withdrew
  after insert on public.job_operations
  for each row
  when (new.kind in ('provider_cancel', 'no_show'))
  execute function private.homeowner_email_queue_provider_withdrew();

-- 3. The claim refuses an email that is no longer true.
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
  -- The email says the provider is no longer assigned and Mercurius is arranging the next step. If
  -- that withdrawal is settled (a replacement was accepted, or no replacement was recorded), the
  -- request was cancelled, or a later withdrawal replaced it, do not send it.
  elsif n.kind = 'provider_withdrew' and not exists (
       select 1 from public.service_requests r
        where r.id = n.request_id and r.status <> 'cancelled' and r.customer_id = n.user_id
          and private.provider_withdrawal_open(r)
          and (private.latest_withdrawal(r.id)).id = n.operation_id) then
    stale := 'Not sent: the provider change is already settled';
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
