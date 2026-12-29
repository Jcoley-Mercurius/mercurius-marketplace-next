-- #379 (L-06), TRACE-223: a payment attempt and a saved card customer belong to one processor mode.
-- Additive. It opens nothing: the Edge switch still decides whether any payment can run.

-- Every row that exists before this migration was made while only test keys were accepted. New rows start
-- without a mode and are claimed before the processor is contacted.
alter table public.money_checkout_attempts add column provider_mode text default 'test' check (provider_mode in ('test','live'));
alter table public.money_checkout_attempts alter column provider_mode drop default;
alter table public.money_plan_checkouts add column provider_mode text default 'test' check (provider_mode in ('test','live'));
alter table public.money_plan_checkouts alter column provider_mode drop default;

-- The first mode to claim an attempt keeps it. A different mode is refused, including when an uncertain
-- processor answer left the attempt without a session.
create function public.money_claim_checkout_mode(p_attempt uuid, p_mode text) returns void
language plpgsql security definer set search_path='' as $$
declare v_mode text;
begin
  if p_mode is null or p_mode not in ('test','live') then raise exception 'Unknown processor mode'; end if;
  update public.money_checkout_attempts set provider_mode=p_mode where id=p_attempt and provider_mode is null;
  select provider_mode into v_mode from public.money_checkout_attempts where id=p_attempt;
  if v_mode is distinct from p_mode then raise exception 'Checkout belongs to another processor mode'; end if;
end $$;
create function public.money_claim_plan_checkout_mode(p_plan uuid, p_mode text) returns void
language plpgsql security definer set search_path='' as $$
declare v_mode text;
begin
  if p_mode is null or p_mode not in ('test','live') then raise exception 'Unknown processor mode'; end if;
  update public.money_plan_checkouts set provider_mode=p_mode where id=p_plan and provider_mode is null;
  select provider_mode into v_mode from public.money_plan_checkouts where id=p_plan;
  if v_mode is distinct from p_mode then raise exception 'Checkout belongs to another processor mode'; end if;
  -- The plan and its attempts belong to one mode. An attempt another mode already claimed refuses the whole
  -- claim; the error undoes the plan's claim above.
  perform 1 from public.money_checkout_attempts where plan_checkout_id=p_plan order by id for update;
  if exists(select 1 from public.money_checkout_attempts where plan_checkout_id=p_plan and provider_mode<>p_mode) then
    raise exception 'Checkout belongs to another processor mode';
  end if;
  update public.money_checkout_attempts set provider_mode=p_mode where plan_checkout_id=p_plan and provider_mode is null;
end $$;
revoke all on function public.money_claim_checkout_mode(uuid,text), public.money_claim_plan_checkout_mode(uuid,text) from public, anon, authenticated;
grant execute on function public.money_claim_checkout_mode(uuid,text), public.money_claim_plan_checkout_mode(uuid,text) to service_role;

-- The processor's customer for saved cards, one per person and mode. Reached by the server only.
-- profiles.stripe_customer_id is no longer read; it stays in place, unused. Its values are deliberately not
-- copied: the account holder can write that column, so a copy would make an unchecked value trusted. Nor is
-- a customer matched by email. Everyone starts with a new customer; cards saved under an earlier one are not shown
-- and are added again. Restoring an earlier customer needs a separate reviewed step.
create table private.money_card_customers (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_mode text not null check (provider_mode in ('test','live')),
  stripe_customer_id text not null unique check (stripe_customer_id like 'cus_%'),
  created_at timestamptz not null default now(),
  primary key (user_id, provider_mode)
);
alter table private.money_card_customers enable row level security;
revoke all on private.money_card_customers from public, anon, authenticated, service_role;
comment on table private.money_card_customers is 'Processor customer per person and mode for saved cards. Reached only through two server commands; no policy by design.';

create function public.money_card_customer(p_user uuid, p_mode text) returns text
language sql stable security definer set search_path='' as $$
  select stripe_customer_id from private.money_card_customers where user_id=p_user and provider_mode=p_mode
$$;
-- The first customer recorded for a person and mode is kept; the answer is the one to use.
create function public.money_save_card_customer(p_user uuid, p_mode text, p_customer text) returns text
language plpgsql security definer set search_path='' as $$
begin
  insert into private.money_card_customers(user_id,provider_mode,stripe_customer_id) values(p_user,p_mode,p_customer)
    on conflict (user_id,provider_mode) do nothing;
  return public.money_card_customer(p_user,p_mode);
end $$;
revoke all on function public.money_card_customer(uuid,text), public.money_save_card_customer(uuid,text,text) from public, anon, authenticated;
grant execute on function public.money_card_customer(uuid,text), public.money_save_card_customer(uuid,text,text) to service_role;
