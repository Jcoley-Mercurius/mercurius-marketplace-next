-- TRACE-190 (DEC-2026-099): test-recipient mode for the homeowner emails.
--
-- The email switch is all-or-nothing: once on, every homeowner with a qualifying event is emailed.
-- This adds a list of test addresses to the same settings row. While the list is not empty, an
-- email is sent only when the account's confirmed address is on it; every other email is closed as
-- "Not sent: test mode is on and this address is not on the test list" and is never sent later, so
-- emptying the list starts normal sending from that moment without releasing a backlog.
--
-- The list is empty by default, which is today's behavior. It is set by the owner in the database,
-- like the switch itself. The check is in one place, the claim, which every send goes through
-- (the event trigger, the daily run and the admin button). Queueing, wording and the "still
-- true?" checks are unchanged. The operator page read gains the number of listed addresses,
-- not the addresses.
alter table private.homeowner_email_settings
  add column test_recipients text[] not null default '{}';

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

create or replace function public.admin_homeowner_emails() returns jsonb
language plpgsql stable security definer set search_path to '' as $function$
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Admin authorization required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'enabled', private.homeowner_email_gate(),
    'instant', private.homeowner_email_instant(),
    'test_recipients', coalesce((select cardinality(s.test_recipients) from private.homeowner_email_settings s), 0),
    'waiting', (select count(*) from private.homeowner_email_notices n where private.homeowner_email_claimable(n)),
    'counts', coalesce((select jsonb_object_agg(state, total) from
      (select state, count(*) total from private.homeowner_email_notices group by state) c), '{}'::jsonb),
    'needs_attention', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'state', n.state,
        'attempts', n.attempts, 'created_at', n.created_at, 'last_error', n.last_error) order by n.created_at)
      from private.homeowner_email_notices n
      where (n.state in ('failed', 'unknown') or (n.state = 'sending' and n.claimed_at < now() - interval '15 minutes'))
        and not private.homeowner_email_claimable(n)), '[]'::jsonb),
    'delivery', coalesce((select jsonb_object_agg(label, total) from
      (select coalesce(delivery_state, 'not_checked') label, count(*) total
         from private.homeowner_email_notices where state = 'sent' group by 1) d), '{}'::jsonb),
    'checkable', (select count(*) from public.homeowner_email_delivery_due(50)),
    'undelivered', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind,
        'delivery_state', n.delivery_state, 'sent_at', n.sent_at, 'checked_at', n.delivery_checked_at) order by n.sent_at desc)
      from (select * from private.homeowner_email_notices
             where state = 'sent' and delivery_state in ('bounced', 'complained', 'failed', 'suppressed')
             order by sent_at desc limit 50) n), '[]'::jsonb));
end $function$;
revoke all on function public.admin_homeowner_emails() from public, anon;
grant execute on function public.admin_homeowner_emails() to authenticated;
