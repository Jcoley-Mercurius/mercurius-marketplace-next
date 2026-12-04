-- TRACE-163 forward fix (owner instruction 2026-12-03 ET: "add the cutoff migration").
--
-- A stored TRACE-107 key does not by itself mean the email linked to /invitation/open.
-- The link is rendered by the hosted Auth Invite template, and production showed that
-- template was not the TRACE-107 one until the owner re-pasted it on 2026-12-03:
-- 11 keys stored from 2026-10-22 onward, 0 opens, and a keyed invitation dispatched
-- 16:07:29 UTC accepted with no open. The next keyed dispatch (key stored 17:14:32.40 UTC)
-- was opened through /invitation/open and accepted. Every keyed email before that one
-- carried the 24-hour Auth link.
--
-- The key's created_at is compared, because the key is stored between the claim and the
-- Auth invite, the moment closest to when the template is rendered. The cutoff is a
-- hosted fact; any instant after 16:07:29 and at or before 17:14:32 classifies every
-- hosted dispatch identically. Local stacks render the repository template, and their
-- keys are created after the cutoff.
--
-- Changes only what the readers report: r0_invitation_attention and
-- r0_provider_access_queue report link_lapsed for such an attempt again, and
-- vendor_invitation_overview reports open_link false for it. provider_invitation_open is
-- unchanged: a pre-cutoff key was never in an email, so it cannot be presented.

create function private.provider_invitation_open_link_since() returns timestamptz
language sql immutable set search_path = '' as $$ select timestamptz '2026-12-03 17:14:32+00' $$;

create function private.provider_invitation_open_link_sent(p_source text, p_attempt uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from private.provider_invitation_open_keys k
                  where k.source = p_source and k.attempt_id = p_attempt
                    and k.created_at >= private.provider_invitation_open_link_since())
$$;

revoke all on function private.provider_invitation_open_link_since(),
  private.provider_invitation_open_link_sent(text, uuid)
from public, anon, authenticated, service_role;

-- Unchanged from 20261014001000 except for the open-link check.
create or replace function public.r0_invitation_attention()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare rows jsonb;
begin
  perform public.vendor_require_operator();
  with latest as (
    select distinct on (a.contractor_id) a.*
      from public.vendor_invitation_attempts a
     order by a.contractor_id, a.created_at desc, a.id desc
  ), classified as (
    select l.id, l.contractor_id, l.status, l.expires_at, l.created_at, d.state as dispatch_state,
           c.name as business_name, v.application_id, o.status as onboarding_status,
           case
             when l.status = 'unknown'
               or (l.status = 'submitted' and d.state = 'started' and d.started_at < now() - interval '10 minutes')
               then 'uncertain'
             when l.status = 'failed' then 'refused'
             when l.status in ('prepared', 'submitted') and l.expires_at <= now() then 'expired_unaccepted'
             when l.status = 'submitted' and d.state = 'provider_accepted'
               and d.resolved_at < now() - private.provider_invitation_link_lifetime()
               and not private.provider_invitation_open_link_sent('application', l.id) then 'link_lapsed'
           end as reason
      from latest l
      join public.contractors c on c.id = l.contractor_id
      join public.vendor_onboarding o on o.contractor_id = l.contractor_id
      join public.vendor_application_versions v on v.id = l.application_version_id
      left join public.vendor_invitation_dispatches d on d.attempt_id = l.id
     where o.status <> 'rejected'
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'attempt_id', id, 'contractor_id', contractor_id, 'application_id', application_id,
      'business_name', business_name, 'attempt_status', status, 'dispatch_state', dispatch_state,
      'onboarding_status', onboarding_status, 'created_at', created_at, 'expires_at', expires_at,
      'reason', reason) order by created_at desc), '[]'::jsonb) into rows
  from classified where reason is not null;
  return jsonb_build_object('checked_at', now(), 'items', rows);
end $$;

-- Unchanged from 20261014001000 except for the open-link check.
create or replace function public.r0_provider_access_queue()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare rows jsonb;
begin
  perform public.vendor_require_operator();
  select coalesce(jsonb_agg(item order by item->>'name'), '[]'::jsonb) into rows from (
    select jsonb_build_object(
      'contractor_id', c.id, 'name', c.name, 'email', cur.email,
      'account_linked', c.user_id is not null,
      'bound_by_access', c.user_id is not null and b.action = 'bind' and b.auth_user_id = c.user_id,
      'attempt_id', a.id, 'mode', a.mode, 'status', a.status, 'expires_at', a.expires_at,
      'dispatch_state', d.state, 'dispatch_started_at', d.started_at,
      'accepted', r.attempt_id is not null,
      'attention', case
        when a.id is null then null
        when a.status = 'unknown' or d.state in ('started', 'unknown') then 'uncertain'
        when a.status = 'failed' then 'refused'
        when a.status = 'accepted' and not (c.user_id is not null and b.action = 'bind' and b.auth_user_id = c.user_id)
          then 'awaiting_binding'
        when a.status in ('prepared', 'submitted') and a.expires_at <= now() then 'expired'
        when a.status = 'submitted' and d.state = 'provider_accepted' and d.resolved_at < now() - private.provider_invitation_link_lifetime()
          and not private.provider_invitation_open_link_sent('existing_provider', a.id)
          then 'link_lapsed'
      end) as item
    from private.r0_provider_current_contacts cur
    join public.contractors c on c.id = cur.contractor_id
    left join lateral (select * from private.r0_provider_access_attempts x where x.contractor_id = c.id
      order by (x.status in ('prepared', 'submitted', 'unknown')) desc, x.created_at desc, x.id desc limit 1) a on true
    left join private.r0_provider_access_dispatches d on d.attempt_id = a.id
    left join private.r0_provider_access_acceptances r on r.attempt_id = a.id
    left join lateral (select * from private.r0_provider_access_bindings y where y.contractor_id = c.id
      order by y.sequence desc limit 1) b on true
  ) q;
  return jsonb_build_object('checked_at', now(), 'items', rows);
end $$;

-- Unchanged from 20261209001000 except for open_link.
create or replace function public.vendor_invitation_overview(p_contractor uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare o public.vendor_onboarding; c public.contractors; v public.vendor_application_versions;
 a public.vendor_invitation_attempts; d public.vendor_invitation_dispatches; recipient text;
begin
 perform public.vendor_require_operator();
 select * into o from public.vendor_onboarding where contractor_id=p_contractor;
 if not found then raise exception 'Onboarding record not found'; end if;
 select * into strict c from public.contractors where id=p_contractor;
 select * into strict v from public.vendor_application_versions where id=o.application_version_id;
 -- The address a dispatch would actually use: the bound snapshot's, or its correction.
 recipient:=private.vendor_reviewed_recipient(p_contractor,o.application_version_id);
 -- The current record is the live attempt when one exists, otherwise the newest
 -- closed one: an accepted or revoked attempt is evidence the operator must see,
 -- not history to bury. At most one attempt can be live.
 select * into a from public.vendor_invitation_attempts
  where contractor_id=p_contractor
  order by (status in ('prepared','submitted','unknown','delivered')) desc,created_at desc,id desc
  limit 1;
 select * into d from public.vendor_invitation_dispatches where attempt_id=a.id;
 return jsonb_build_object(
  'contractor_id',p_contractor,
  'onboarding_status',o.status,
  'onboarding_revision',o.revision,
  'application_id',v.application_id,
  'application_version_id',o.application_version_id,
  'version_current',not exists(select 1 from public.vendor_application_versions newer
    where newer.application_id=v.application_id and newer.revision>v.revision),
  'recipient_email',recipient,
  'recipient_valid',recipient is not null
    and recipient ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$',
  'submitted_email',nullif(lower(btrim(v.application->>'email')),''),
  'recipient_corrections',(select coalesce(jsonb_agg(jsonb_build_object(
      'previous_email',r.previous_email,'corrected_email',r.corrected_email,
      'reason',r.reason,'actor_email',(select u.email from auth.users u where u.id=r.actor),
      'superseded_attempt_id',r.superseded_attempt_id,'created_at',r.created_at)
      order by r.sequence desc),'[]'::jsonb)
    from public.vendor_recipient_corrections r
    where r.contractor_id=p_contractor and r.application_version_id=o.application_version_id),
  'account_linked',c.user_id is not null,
  -- TRACE-070: this recipient already accepted and holds an account, so a new
  -- invitation would be refused; the recovery is linking that account by ID.
  'recipient_account_id',private.vendor_invitation_recipient_account(p_contractor,recipient),
  'attempt',case when a.id is null then null else jsonb_build_object(
    'attempt_id',a.id,'status',a.status,'expires_at',a.expires_at,'created_at',a.created_at,
    'expired',a.expires_at<=now(),
    -- public.vendor_one_live_invitation permits one attempt in these statuses.
    'live',a.status in ('prepared','submitted','unknown','delivered'),
    'dispatch_state',d.state,'auth_user_id',d.auth_user_id,
    'dispatch_recipient',d.recipient_email,'dispatched_at',d.started_at,
    -- TRACE-107: true only when the email linked to /invitation/open, valid until the
    -- invitation expires (a key stored once the hosted template used it); otherwise the
    -- email carried the 24-hour Auth link.
    'open_link',private.provider_invitation_open_link_sent('application',a.id),
    -- TRACE-063 refusal: Auth refused the recipient address; nothing was sent.
    'refusal_code',d.refusal_code,'refused_account_id',d.refused_account_id,
    'accepted',exists(select 1 from public.vendor_invitation_acceptances where attempt_id=a.id)) end,
  'prior_attempts',(select coalesce(jsonb_agg(jsonb_build_object(
      'attempt_id',x.id,'status',x.status,'expires_at',x.expires_at,'created_at',x.created_at)
      order by x.created_at desc),'[]'::jsonb)
    from public.vendor_invitation_attempts x
    where x.contractor_id=p_contractor and x.id is distinct from a.id));
end $$;
