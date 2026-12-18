-- TRACE-182 / DEC-2026-093: the second homeowner service email, "please confirm your completed
-- service".
--
-- A provider is paid only after the homeowner confirms completion. The in-app notice N-FUL-02
-- ("Your job is finished — please confirm") tells a homeowner who opens the app; this email tells
-- one who does not. One email per completion: a job marked complete again after rework is a new
-- event and gets its own.
--
--   request enters vendor_completed -> one row in private.homeowner_email_notices, same transaction
--   -> the dispatcher (TRACE-179, 180, 181) claims, sends and records it
--
-- Nothing is queued while the email switch is off. Queueing can never block or undo the
-- completion: any failure in it is swallowed. No reminder is sent (DEC-2026-010, DEC-2026-078).
--
-- Additive. One existing function is replaced: public.homeowner_email_claim(uuid) learns the new
-- kind; its handling of plan_ready is unchanged.

-- 1. The outbox learns the kind, and which request and which completion a row is about.
alter table private.homeowner_email_notices
  drop constraint homeowner_email_notices_kind_check,
  add constraint homeowner_email_notices_kind_check check (kind in ('plan_ready', 'completion_confirm')),
  add column request_id uuid references public.service_requests(id) on delete cascade,
  add column event_at timestamptz,
  add constraint homeowner_email_notices_completion_target
    check (kind <> 'completion_confirm' or (request_id is not null and event_at is not null));

-- 2. Queue the email when a provider marks a service complete.
create function private.homeowner_email_queue_completion() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  begin
    if private.homeowner_email_gate() and new.customer_id is not null and new.vendor_completed_at is not null then
      insert into private.homeowner_email_notices(kind, event_key, user_id, request_id, event_at)
      values ('completion_confirm',
        'completion_confirm:' || new.id || ':' || to_char(new.vendor_completed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISSUS'),
        new.customer_id, new.id, new.vendor_completed_at)
      on conflict (event_key) do nothing;
    end if;
  exception when others then
    null;
  end;
  return null;
end $function$;
revoke all on function private.homeowner_email_queue_completion() from public, anon, authenticated, service_role;

create trigger homeowner_email_queue_completion
  after update of status on public.service_requests
  for each row
  when (new.status = 'vendor_completed' and old.status is distinct from new.status)
  execute function private.homeowner_email_queue_completion();

-- 3. The claim refuses an email that is no longer true.
create or replace function public.homeowner_email_claim(p_notice uuid) returns jsonb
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

  -- The email asks for a confirmation. If this completion no longer waits for one (confirmed,
  -- disputed, under review, reworked or marked complete again), do not send it.
  if n.kind = 'completion_confirm' and not exists (
       select 1 from public.service_requests r
        where r.id = n.request_id and r.status = 'vendor_completed'
          and r.vendor_completed_at = n.event_at and r.customer_id = n.user_id) then
    update private.homeowner_email_notices
       set state = 'skipped', claim_id = null, last_error = 'Not sent: the service no longer waits for confirmation', updated_at = now()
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
