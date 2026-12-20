-- TRACE-189 (DEC-2026-098): fewer emails for a plan.
--
-- A homeowner who books several one-time services together gets one "plan ready" email when every
-- provider has confirmed and every price is confirmed (TRACE-178, -179). Before this migration they
-- also got one "provider confirmed" email per service on the way there: up to six emails for a
-- five-service plan. The provider-confirmed email is now not queued for a service that the
-- plan-ready email will cover.
--
-- It is left out only when all of these hold at the moment the provider is confirmed:
--   1. the plan_checkout gate is open (while it is closed no plan-ready email exists, so nothing
--      changes: every service keeps its own email);
--   2. the service is one-time (a recurring service is never part of plan checkout);
--   3. it was booked in one submission with at least one other one-time service not cancelled;
--   4. the plan-ready notice for that submission has not been written yet (a provider confirmed
--      after it, such as a replacement, is news the plan email did not carry).
--
-- Only the queueing function changes. The trigger, the claim, every other email, the in-app
-- notices and every command are untouched. Additive: a function replaced in place.
create or replace function private.homeowner_email_queue_provider_confirmed() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  begin
    if private.homeowner_email_gate() and new.customer_id is not null and new.contractor_id is not null
       and not (
         private.money_gate('plan_checkout')
         and coalesce(new.frequency, 'one-time') = 'one-time'
         and exists (
           select 1
             from public.service_request_submission_items mine
            where mine.service_request_id = new.id
              and not exists (select 1 from private.plan_ready_notices p where p.submission_id = mine.submission_id)
              and exists (
                select 1
                  from public.service_request_submission_items other
                  join public.service_requests r on r.id = other.service_request_id
                 where other.submission_id = mine.submission_id
                   and other.service_request_id <> new.id
                   and r.status::text <> 'cancelled'
                   and coalesce(r.frequency, 'one-time') = 'one-time')))
    then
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
