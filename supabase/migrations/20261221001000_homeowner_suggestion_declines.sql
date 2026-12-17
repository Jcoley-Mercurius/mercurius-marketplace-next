-- TRACE-173 (DEC-2026-087 item 4; owner approval "Booking redesign slice 1 and suggestion rules",
-- item 13): a suggestion the homeowner declines stays declined across requests for that service.
--
-- One row per homeowner, per service they were requesting, per service that was suggested with it.
-- It records a preference only: it never changes a price, an offer, matching, admission or what a
-- homeowner may request. The homeowner can still add the declined service themselves at any time.
-- The browser reaches the table only through the two functions below.

create table public.homeowner_suggestion_declines(
  customer_id uuid not null references auth.users(id) on delete cascade,
  service_id text not null references public.services_catalog(id),
  suggested_service_id text not null references public.services_catalog(id),
  declined_at timestamptz not null default now(),
  primary key (customer_id, service_id, suggested_service_id),
  check (service_id <> suggested_service_id)
);
comment on table public.homeowner_suggestion_declines is
  'DEC-2026-087: suggestions a homeowner declined, per service being requested. A preference only.';
alter table public.homeowner_suggestion_declines enable row level security;
revoke all on public.homeowner_suggestion_declines from public, anon, authenticated;
-- The service role keeps table access, as on every table outside the RPC-only boundary (SQL 001).
grant select, insert, update, delete on public.homeowner_suggestion_declines to service_role;

create function public.homeowner_declined_suggestions() returns jsonb
language plpgsql stable security definer set search_path to '' as $function$
declare actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Homeowner authorization required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('service_id', d.service_id, 'suggested_service_id', d.suggested_service_id)
      order by d.service_id, d.suggested_service_id)
    from public.homeowner_suggestion_declines d where d.customer_id = actor), '[]'::jsonb);
end $function$;
revoke all on function public.homeowner_declined_suggestions() from public, anon, authenticated, service_role;
grant execute on function public.homeowner_declined_suggestions() to authenticated;

create function public.homeowner_decline_suggestion(p_service text, p_suggested text) returns void
language plpgsql security definer set search_path to '' as $function$
declare actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Homeowner authorization required' using errcode = '42501'; end if;
  if p_service is null or p_suggested is null or p_service = p_suggested
    or not exists(select 1 from public.services_catalog where id = p_service)
    or not exists(select 1 from public.services_catalog where id = p_suggested) then
    raise exception 'Unknown service' using errcode = '22023';
  end if;
  -- Declining again is not an error, and the first date is kept.
  insert into public.homeowner_suggestion_declines(customer_id, service_id, suggested_service_id)
    values (actor, p_service, p_suggested) on conflict do nothing;
end $function$;
revoke all on function public.homeowner_decline_suggestion(text, text) from public, anon, authenticated, service_role;
grant execute on function public.homeowner_decline_suggestion(text, text) to authenticated;
