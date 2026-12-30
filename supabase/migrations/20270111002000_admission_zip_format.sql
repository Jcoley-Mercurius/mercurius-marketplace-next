-- TRACE-101: the admission check reads the ZIP code in the same format as the submission command.
-- Restated from 20260928232242; one expression changes. Grants, revocations, the invitation rule,
-- checkout and every other function are unchanged.
create or replace function private.r0_trial_admitted_for_payload(p_homeowner uuid, p_payload jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare zip text; selections jsonb; selection jsonb;
begin
  -- Leave malformed-input diagnostics to the existing submission command.
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then return true; end if;
  zip := btrim(p_payload #>> '{location,zip_code}');
  selections := p_payload -> 'selections';
  if zip is null or zip !~ '^[0-9]{5}(-[0-9]{4})?$'
    or jsonb_typeof(selections) is distinct from 'array'
    or jsonb_array_length(selections) = 0 then return true; end if;
  zip := left(zip, 5);
  -- Unknown cells retain core diagnostics.
  if not exists (select 1 from public.coverage_areas
      where zip_code = zip) then return true; end if;
  if exists (select 1 from jsonb_array_elements(selections) item
      where jsonb_typeof(item) <> 'object'
        or not exists (select 1 from public.services_catalog s
          where s.id = item ->> 'service_id'))
    then return true; end if;
  for selection in select value from jsonb_array_elements(selections) loop
    if jsonb_typeof(selection) <> 'object' or selection ->> 'service_id' is null
      then return true; end if;
    -- An active cell always requires admission. An inactive cell also does once this
    -- homeowner has any grant or revocation for it: a replay can return before the core
    -- revalidates coverage or catalog state, so deactivation must not restore a revoked
    -- replay. An inactive cell without admission history keeps the core's waitlist or
    -- unavailable diagnostics, which cannot create a request.
    if (exists (select 1 from public.coverage_areas
          where zip_code = zip and is_active = true)
        and exists (select 1 from public.services_catalog
          where id = selection ->> 'service_id' and is_active = true))
      or exists (select 1 from private.r0_trial_admissions
          where homeowner_id = p_homeowner and zip_code = zip
            and service_id = selection ->> 'service_id') then
      if not private.r0_trial_admitted(p_homeowner, zip, selection ->> 'service_id')
        then return false; end if;
    end if;
  end loop;
  return true;
end $$;
