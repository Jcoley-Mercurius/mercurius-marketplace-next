-- TRACE-183 / DEC-2026-094: what Resend last reported for each homeowner email.
--
-- The outbox records that Resend accepted an email, not what happened to it. The signed webhook
-- receiver that collects delivery reports (TRACE-155) is not armed and does not know this ledger.
-- Until it does, the dispatcher asks Resend for the last event of each recently sent email and
-- stores a short label here. It is a convenience readback, not delivery evidence: it is not
-- signed, it keeps only the latest label, and "delivered" means delivered to the recipient's mail
-- server.
--
-- Nothing here sends, retries or suppresses an email, and nothing here touches the TRACE-155
-- evidence tables or functions.
--
-- Additive. One existing function is replaced: public.admin_homeowner_emails() gains three keys.

alter table private.homeowner_email_notices
  add column delivery_state text
    check (delivery_state in ('in_transit', 'delayed', 'delivered', 'bounced', 'complained', 'failed', 'suppressed', 'other')),
  add column delivery_checked_at timestamptz;

-- Which sent emails to ask about: accepted in the last 7 days, no settled answer yet, and not
-- asked in the last 10 minutes. Oldest question first.
create function public.homeowner_email_delivery_due(p_limit integer default 20)
returns table (notice_id uuid, provider_message_id text)
language sql stable security definer set search_path to '' as $function$
  select n.id, n.provider_message_id
    from private.homeowner_email_notices n
   where n.state = 'sent' and n.provider_message_id is not null
     and n.sent_at > now() - interval '7 days'
     and (n.delivery_state is null or n.delivery_state in ('in_transit', 'delayed', 'other'))
     and (n.delivery_checked_at is null or n.delivery_checked_at < now() - interval '10 minutes')
   order by coalesce(n.delivery_checked_at, n.sent_at), n.id
   limit least(greatest(coalesce(p_limit, 20), 1), 50)
$function$;

-- Store one answer. A null state means "asked, nothing learned": only the time is kept.
create function public.homeowner_email_delivery_record(p_notice uuid, p_state text default null) returns boolean
language plpgsql security definer set search_path to '' as $function$
begin
  if p_state is not null and p_state not in
     ('in_transit', 'delayed', 'delivered', 'bounced', 'complained', 'failed', 'suppressed', 'other') then
    raise exception 'Unknown delivery state' using errcode = '22023';
  end if;
  update private.homeowner_email_notices
     set delivery_state = coalesce(p_state, delivery_state), delivery_checked_at = now()
   where id = p_notice and state = 'sent';
  return found;
end $function$;

revoke all on function public.homeowner_email_delivery_due(integer), public.homeowner_email_delivery_record(uuid, text)
  from public, anon, authenticated;
grant execute on function public.homeowner_email_delivery_due(integer), public.homeowner_email_delivery_record(uuid, text)
  to service_role;

-- The operator view: counts by last report, how many can still be asked about, and the emails
-- Resend reported as not delivered. Still no address, name, subject or body.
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
