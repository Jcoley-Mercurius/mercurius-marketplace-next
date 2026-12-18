-- TRACE-181 / DEC-2026-092: send a homeowner email when its event is recorded, not at the next
-- daily run.
--
-- The hosting plan allows the scheduled run (TRACE-180) once a day at most. The owner wants the
-- email within minutes. So when a row enters the outbox, the database asks the site to run the
-- dispatcher: one HTTPS GET to the same route the schedule calls, with the same bearer secret.
-- pg_net sends the request after the transaction commits, so the row is there to claim.
--
--   plan announced -> outbox row -> (commit) -> GET <url> -> claim -> Resend -> record
--
-- Off by default, three times: nothing is queued while the email switch is off; no request is made
-- until an operator stores the address and secret below; and the route sends nothing unless its own
-- server switch is on. The request carries no homeowner data. If it cannot be made, the plan is
-- unaffected and the row waits for the daily run or an operator.
--
-- Additive. One existing function is replaced: public.admin_homeowner_emails() gains one key.

-- 1. Where to ask, and the secret to present. One row; empty until an operator fills it.
create table private.homeowner_email_dispatch (
  singleton boolean primary key default true check (singleton),
  url text check (url is null or url ~ '^https://[^[:space:]]+$'),
  secret text check (secret is null or length(secret) >= 16),
  updated_at timestamptz not null default now(),
  constraint homeowner_email_dispatch_both check ((url is null) = (secret is null))
);
alter table private.homeowner_email_dispatch enable row level security;
revoke all on table private.homeowner_email_dispatch from public, anon, authenticated, service_role;
insert into private.homeowner_email_dispatch default values;

create function private.homeowner_email_instant() returns boolean
language sql stable security definer set search_path to '' as $function$
  select to_regproc('net.http_get') is not null
    and coalesce((select d.url is not null from private.homeowner_email_dispatch d), false)
$function$;
revoke all on function private.homeowner_email_instant() from public, anon, authenticated, service_role;

-- 2. Ask for a run when an email is queued. Never raises: a failure here must not undo the plan
-- change that queued the email.
create function private.homeowner_email_kick() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare target text; token text;
begin
  if not private.homeowner_email_gate() then return null; end if;
  select d.url, d.secret into target, token from private.homeowner_email_dispatch d;
  if target is null or token is null then return null; end if;
  begin
    perform net.http_get(
      url := target,
      headers := jsonb_build_object('Authorization', 'Bearer ' || token),
      timeout_milliseconds := 30000);
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_kick() from public, anon, authenticated, service_role;

create trigger homeowner_email_kick
  after insert on private.homeowner_email_notices
  for each row execute function private.homeowner_email_kick();

-- 3. The operator view says whether sending on the event is set up. Unchanged otherwise.
create or replace function public.admin_homeowner_emails() returns jsonb
language plpgsql stable security definer set search_path to '' as $function$
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Admin authorization required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'enabled', private.homeowner_email_gate(),
    'instant', private.homeowner_email_instant(),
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
