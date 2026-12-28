-- #384 (F-1 of governance/PHASE-9-SOURCING-FIRST-OFFER.md): making or accepting a quote offer rewrites the
-- request's pricing_mode to 'custom_quote' and its package_id to the offered package. A request that chose
-- a deposit offering with no stated amount then stopped counting as a deposit job, so its deposit review
-- left the quote queue, and a quote could be sent, without anybody recording the review (DEC-2026-045 G2).
--
-- The offering the homeowner chose stays in pricing_inputs, and a published offering never changes mode.
-- It is read here as well, so the review stays until it is recorded, including for requests offered before
-- this migration. No row, grant or other function is changed.
create or replace function private.quote_deposit_required(r public.service_requests) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(r.pricing_mode = 'deposit_quote', false)
    or coalesce(nullif(r.pricing_inputs ->> 'deposit_cents', '')::bigint, 0) > 0
    or exists (select 1 from public.vendor_packages p
      where p.id::text in (r.package_id::text, r.pricing_inputs ->> 'package_id')
        and (p.pricing_mode = 'deposit_quote' or coalesce(p.deposit_amount, 0) > 0))
$$;
