-- TRACE-193 / DEC-2026-102: the first email to a provider ("you have a new job offer").
--
-- A provider learns of an exclusive offer only from the in-app notice N-REQ-01 and has four hours
-- to answer it (CFG-009). MPS section 10 lists the provider offer among the events that need a
-- channel. This adds one email for the same event: one per offer row, to the offered provider's
-- own account, through the existing outbox and dispatcher (TRACE-179).
--
--   offer row inserted in public.job_match_attempts -> one row in private.homeowner_email_notices,
--   same transaction -> the dispatcher claims, sends and records it
--
-- Its own switch, off as shipped: private.homeowner_email_settings.provider_enabled. A provider
-- email is queued and sent only while both that switch and the email switch are on, so switching
-- the homeowner emails on does not start provider emails. Test mode (TRACE-190) applies to it.
--
-- Not a reminder (DEC-2026-010): one email per offer, no expiry reminder, and none for the offers
-- of a recurring service's later visits. Queueing can never block
-- or undo the matcher: any failure in it is swallowed.
--
-- Additive. The matcher, the offer and its in-app notice are not changed. Two existing functions
-- are replaced: public.homeowner_email_claim(uuid) learns the kind, and
-- public.admin_homeowner_emails() reports the provider switch; everything else in them is as before.

-- 1. The provider switch. Off.
alter table private.homeowner_email_settings
  add column provider_enabled boolean not null default false;

create function private.provider_email_gate() returns boolean
language sql stable security definer set search_path to '' as $function$
  select private.homeowner_email_gate()
    and coalesce((select s.provider_enabled from private.homeowner_email_settings s), false)
$function$;
revoke all on function private.provider_email_gate() from public, anon, authenticated, service_role;

-- 2. The outbox learns the kind and the offer it speaks for.
alter table private.homeowner_email_notices
  add column offer_id uuid references public.job_match_attempts(id) on delete cascade,
  drop constraint homeowner_email_notices_kind_check,
  add constraint homeowner_email_notices_kind_check
    check (kind in ('plan_ready', 'completion_confirm', 'provider_confirmed', 'quote_ready', 'service_cancelled', 'provider_withdrew', 'no_provider', 'provider_choice', 'provider_offer')),
  add constraint homeowner_email_notices_provider_offer_offer
    check (kind <> 'provider_offer' or (request_id is not null and offer_id is not null and event_at is not null));

-- 3. Queue the email when an offer is made. The recipient is the offered provider's own account,
-- read from the offer's provider; a provider with no account gets none, as with the in-app notice.
-- Not for a visit of a recurring service (DEC-2026-102, owner): the provider is emailed for the
-- offer of the recurring service itself, and each later visit's offer reaches them in the app only.
create function private.provider_email_queue_offer() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare provider_user uuid;
begin
  begin
    if private.provider_email_gate()
       and exists (select 1 from public.service_requests r
                    where r.id = new.service_request_id and r.recurrence_parent_id is null) then
      select c.user_id into provider_user from public.contractors c where c.id = new.contractor_id;
      if provider_user is not null then
        insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, offer_id, event_at)
        values ('provider_offer', 'provider_offer:' || new.id, provider_user, new.service_request_id, new.id, now())
        on conflict (event_key) do nothing;
      end if;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.provider_email_queue_offer() from public, anon, authenticated, service_role;

create trigger provider_email_queue_offer
  after insert on public.job_match_attempts
  for each row
  when (new.outcome = 'pending')
  execute function private.provider_email_queue_offer();

-- 4. The claim refuses an email that is no longer true.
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
  elsif n.kind = 'provider_offer' and not private.provider_email_gate() then
    stale := 'Not sent: provider emails are switched off';
  -- The email says an offer is waiting. If it was answered, expired or released, or the provider's
  -- account changed, do not send it.
  elsif n.kind = 'provider_offer' and not exists (
       select 1 from public.job_match_attempts a
         join public.contractors c on c.id = a.contractor_id
        where a.id = n.offer_id and a.service_request_id = n.request_id and a.outcome = 'pending'
          and (a.expires_at is null or a.expires_at > now()) and c.user_id = n.user_id) then
    stale := 'Not sent: the offer is no longer open';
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

-- 5. The operator view reports the provider switch. Unchanged otherwise.
create or replace function public.admin_homeowner_emails() returns jsonb
language plpgsql stable security definer set search_path to '' as $function$
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Admin authorization required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'enabled', private.homeowner_email_gate(),
    'instant', private.homeowner_email_instant(),
    'provider_enabled', private.provider_email_gate(),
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
