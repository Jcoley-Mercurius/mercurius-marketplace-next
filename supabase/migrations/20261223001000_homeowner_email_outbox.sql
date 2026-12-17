-- TRACE-179 / DEC-2026-090 item 2: the first homeowner service email ("your plan is ready").
--
-- MPS §10, MTS §5: one email per business event, recorded durably before any attempt, sent with a
-- stable idempotency key, retried within fixed limits, and reconcilable afterwards.
--
--   event (plan announced, TRACE-178) -> one row in private.homeowner_email_notices, same transaction
--   dispatcher (server, service role) -> claim -> Resend -> record
--
-- Off by default, twice: nothing is queued while private.homeowner_email_settings.enabled is false,
-- and the server sends nothing unless HOMEOWNER_EMAILS_ENABLED is exactly "true". No schedule runs
-- the dispatcher (DEC-2026-010); an operator starts it.
--
-- Additive only. No existing function, table, policy or grant is changed.

-- 1. The switch. One row; closed.
create table private.homeowner_email_settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  reason text not null,
  updated_at timestamptz not null default now()
);
alter table private.homeowner_email_settings enable row level security;
revoke all on table private.homeowner_email_settings from public, anon, authenticated, service_role;
insert into private.homeowner_email_settings(reason)
values ('Closed until the owner activates homeowner emails (DEC-2026-090).');

create function private.homeowner_email_gate() returns boolean
language sql stable security definer set search_path to '' as $function$
  select coalesce((select s.enabled from private.homeowner_email_settings s), false)
$function$;
revoke all on function private.homeowner_email_gate() from public, anon, authenticated, service_role;

-- 2. The outbox. One row per event; event_key makes it single. No address is stored: the
-- recipient is read from the account when an attempt is claimed.
create table private.homeowner_email_notices (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('plan_ready')),
  event_key text not null unique,
  user_id uuid not null,
  submission_id uuid references public.service_request_submissions(id) on delete cascade,
  state text not null default 'pending' check (state in ('pending', 'sending', 'sent', 'failed', 'unknown', 'skipped')),
  attempts integer not null default 0 check (attempts between 0 and 3),
  claim_id uuid,
  claimed_at timestamptz,
  first_claimed_at timestamptz,
  sent_at timestamptz,
  provider_message_id text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index homeowner_email_notices_open on private.homeowner_email_notices(created_at)
  where state in ('pending', 'sending', 'failed', 'unknown');
alter table private.homeowner_email_notices enable row level security;
revoke all on table private.homeowner_email_notices from public, anon, authenticated, service_role;

-- 3. Queue the email when a plan is announced. Same transaction as the in-app notice, so there
-- is an email row exactly when there is a notice and the switch is on.
create function private.homeowner_email_queue_plan_ready() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  if not private.homeowner_email_gate() then return null; end if;
  insert into private.homeowner_email_notices(kind, event_key, user_id, submission_id)
  values ('plan_ready', 'plan_ready:' || new.submission_id, new.customer_id, new.submission_id)
  on conflict (event_key) do nothing;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_plan_ready() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_plan_ready
  after insert on private.plan_ready_notices
  for each row execute function private.homeowner_email_queue_plan_ready();

-- 4. Retry rules, in one place.
--   * At most three attempts.
--   * `failed` (the provider refused; nothing was sent) may be tried again.
--   * `unknown` (timeout or server error; it may have been sent) and a claim left in `sending` may
--     be tried again after 15 minutes. Every attempt uses the same idempotency key, so the provider
--     replays its first answer instead of sending twice.
--   * The provider keeps a key for 24 hours. No attempt is made later than 23 hours after the
--     first one; what is still open then stays for an operator.
create function private.homeowner_email_claimable(n private.homeowner_email_notices) returns boolean
language sql stable set search_path to '' as $function$
  select n.attempts < 3
    and (n.state in ('pending', 'failed')
      or (n.state in ('unknown', 'sending') and n.claimed_at < now() - interval '15 minutes'))
    and (n.first_claimed_at is null or n.first_claimed_at > now() - interval '23 hours')
$function$;
revoke all on function private.homeowner_email_claimable(private.homeowner_email_notices) from public, anon, authenticated, service_role;

-- 5. Dispatcher commands (service role only).
create function public.homeowner_email_pending(p_limit integer default 20) returns setof uuid
language sql stable security definer set search_path to '' as $function$
  select n.id from private.homeowner_email_notices n
   where private.homeowner_email_gate() and private.homeowner_email_claimable(n)
   order by n.created_at, n.id
   limit least(greatest(coalesce(p_limit, 20), 1), 50)
$function$;

create function public.homeowner_email_claim(p_notice uuid) returns jsonb
language plpgsql security definer set search_path to '' as $function$
declare n private.homeowner_email_notices; recipient text; claim uuid;
begin
  if not private.homeowner_email_gate() then return jsonb_build_object('claimed', false, 'state', 'disabled'); end if;
  select * into n from private.homeowner_email_notices where id = p_notice for update;
  if not found then raise exception 'Email notice not found' using errcode = 'P0002'; end if;
  if not private.homeowner_email_claimable(n) then return jsonb_build_object('claimed', false, 'state', n.state); end if;

  -- The email says the plan is ready. If it no longer is, do not send it.
  if n.kind = 'plan_ready' and not coalesce((private.money_plan_payment_state(n.submission_id)->>'payable')::boolean, false) then
    update private.homeowner_email_notices
       set state = 'skipped', claim_id = null, last_error = 'Not sent: the plan is no longer ready', updated_at = now()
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

create function public.homeowner_email_record(
  p_notice uuid, p_claim uuid, p_outcome text, p_provider_id text default null, p_error text default null
) returns jsonb language plpgsql security definer set search_path to '' as $function$
declare n private.homeowner_email_notices;
begin
  if p_outcome not in ('sent', 'failed', 'unknown') then raise exception 'Unknown notification outcome'; end if;
  select * into n from private.homeowner_email_notices
   where id = p_notice and claim_id = p_claim and state = 'sending' for update;
  if not found then raise exception 'Notification claim is not current' using errcode = '40001'; end if;
  update private.homeowner_email_notices
     set state = p_outcome, claim_id = null,
         sent_at = case when p_outcome = 'sent' then now() end,
         provider_message_id = case when p_outcome = 'sent' then left(nullif(btrim(p_provider_id), ''), 200) end,
         last_error = case when p_outcome = 'sent' then null else private.r0_notification_redact(p_error) end,
         updated_at = now()
   where id = n.id;
  return jsonb_build_object('state', p_outcome, 'attempt', n.attempts);
end $function$;

revoke all on function public.homeowner_email_pending(integer), public.homeowner_email_claim(uuid),
  public.homeowner_email_record(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.homeowner_email_pending(integer), public.homeowner_email_claim(uuid),
  public.homeowner_email_record(uuid, uuid, text, text, text) to service_role;

-- 6. Operator view, for starting a run and for reconciliation. Counts and outcomes only: no
-- address, name, subject or body.
create function public.admin_homeowner_emails() returns jsonb
language plpgsql stable security definer set search_path to '' as $function$
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Admin authorization required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'enabled', private.homeowner_email_gate(),
    'waiting', (select count(*) from private.homeowner_email_notices n where private.homeowner_email_claimable(n)),
    'counts', coalesce((select jsonb_object_agg(state, total) from
      (select state, count(*) total from private.homeowner_email_notices group by state) c), '{}'::jsonb),
    'needs_attention', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'state', n.state,
        'attempts', n.attempts, 'created_at', n.created_at, 'last_error', n.last_error) order by n.created_at)
      from private.homeowner_email_notices n
      where (n.state in ('failed', 'unknown') or (n.state = 'sending' and n.claimed_at < now() - interval '15 minutes'))
        and not private.homeowner_email_claimable(n)), '[]'::jsonb));
end $function$;
revoke all on function public.admin_homeowner_emails() from public, anon;
grant execute on function public.admin_homeowner_emails() to authenticated;
