-- TRACE-184 / DEC-2026-095: a homeowner email that did not go out is tried again within a minute.
--
-- Until now a result of `unknown` (a timeout or a provider error: the email may have been
-- accepted) waited 15 minutes before it could be tried again. Nothing runs 15 minutes later
-- (DEC-2026-010: no other scheduler), so such an email waited for the next event, the daily run
-- or an operator. The run that saw the result now tries once more about 40 seconds later
-- (src/app/api/cron/homeowner-emails/route.ts); for that the database must offer the email again
-- by then.
--
--   * `unknown`: may be tried again 30 seconds after the attempt. That attempt has finished and
--     its result is recorded. Every attempt carries the same idempotency key, so the provider
--     answers a repeat with its first result instead of sending a second email.
--   * `sending` (a claim whose result never came back): unchanged, 15 minutes. That attempt may
--     still be in flight.
--   * `failed`, the limit of three attempts and the 23-hour window: unchanged.
--
-- One function is replaced. No table, trigger, grant or other function changes.
create or replace function private.homeowner_email_claimable(n private.homeowner_email_notices) returns boolean
language sql stable set search_path to '' as $function$
  select n.attempts < 3
    and (n.state in ('pending', 'failed')
      or (n.state = 'unknown' and n.claimed_at < now() - interval '30 seconds')
      or (n.state = 'sending' and n.claimed_at < now() - interval '15 minutes'))
    and (n.first_claimed_at is null or n.first_claimed_at > now() - interval '23 hours')
$function$;
revoke all on function private.homeowner_email_claimable(private.homeowner_email_notices) from public, anon, authenticated, service_role;
