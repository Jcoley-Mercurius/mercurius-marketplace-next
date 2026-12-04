-- TRACE-163 / DEC-2026-075: an operator correction of the reviewed invitation recipient.
--
-- Until now the recipient was always the email in the application snapshot bound to
-- onboarding (TRACE-063). A misspelled address could not be fixed: editing the
-- application row records a new application version, and rebinding to it reopens
-- review and leaves every accepted checklist item on the superseded version.
--
-- A correction is recorded against the bound application version instead, in an
-- append-only table. The snapshot, and so the submitted address, is never changed. One
-- resolver, private.vendor_reviewed_recipient, returns the newest correction for that
-- version or else the snapshot address; every command and readback that derived the
-- recipient from the snapshot now asks it. A later application version starts from its
-- own submitted address.
--
-- Correcting closes the provider's live invitation as revoked, so a new one is prepared
-- for the corrected address. It sends nothing, links no account, grants no role, and
-- changes no onboarding status or revision, compliance evidence, provider activation or
-- marketing flag. It is refused while an account is linked, while a dispatch result is
-- unreconciled, on a rejected onboarding and on a superseded application version.

create table public.vendor_recipient_corrections (
  sequence bigint generated always as identity primary key,
  business_key text not null unique check(length(btrim(business_key))>0),
  contractor_id uuid not null references public.vendor_onboarding(contractor_id),
  application_version_id uuid not null references public.vendor_application_versions(id),
  onboarding_revision integer not null,
  -- The address as the applicant submitted it, normalized; it may be missing or invalid.
  submitted_email text,
  -- The recipient this correction replaced: the submitted address or an earlier correction.
  previous_email text,
  corrected_email text not null check(
    corrected_email=lower(btrim(corrected_email))
    and length(corrected_email)<=254
    and corrected_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  -- The live invitation this correction closed as revoked, if there was one.
  superseded_attempt_id uuid references public.vendor_invitation_attempts(id),
  reason text not null check(length(btrim(reason))>0),
  actor uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check(previous_email is distinct from corrected_email)
);
create index vendor_recipient_corrections_version
  on public.vendor_recipient_corrections(contractor_id,application_version_id,sequence desc);
alter table public.vendor_recipient_corrections enable row level security;
revoke all on public.vendor_recipient_corrections from public,anon,authenticated,service_role;
create trigger immutable_evidence before update or delete on public.vendor_recipient_corrections
 for each row execute function public.money_immutable();

-- The recipient for a provider at an application version: the newest correction
-- recorded for that version, otherwise the snapshot address. Normalized, not validated;
-- callers apply their own validity rules exactly as they did to the snapshot address.
create function private.vendor_reviewed_recipient(p_contractor uuid,p_version uuid)
returns text language sql stable set search_path='' as $$
 select coalesce(
  (select r.corrected_email from public.vendor_recipient_corrections r
    where r.contractor_id=p_contractor and r.application_version_id=p_version
    order by r.sequence desc limit 1),
  (select lower(btrim(v.application->>'email')) from public.vendor_application_versions v
    where v.id=p_version))
$$;

-- Unchanged from 20260912002000 except that the recipient comes from the resolver.
-- Account linking, invitation binding, binding while suspended, binding on acceptance
-- and the activation role grant all read the recipient here.
create or replace function private.vendor_account_link_recipient(p_contractor uuid)
returns text language plpgsql set search_path='' as $$
declare o public.vendor_onboarding; v public.vendor_application_versions; recipient text;
begin
 select * into strict o from public.vendor_onboarding where contractor_id=p_contractor;
 select * into strict v from public.vendor_application_versions where id=o.application_version_id;
 if exists(select 1 from public.vendor_application_versions newer
     where newer.application_id=v.application_id and newer.revision>v.revision)
   or not exists(select 1 from public.vendor_applications app where app.id=v.application_id
     and app.contractor_id=p_contractor and app.status not in ('rejected','abandoned')) then
   raise exception 'Current application version required';
 end if;
 recipient:=private.vendor_reviewed_recipient(p_contractor,o.application_version_id);
 if recipient is null or recipient !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
   raise exception 'Application recipient required';
 end if;
 return recipient;
end $$;

-- Exact replays return the original result; any other reuse of the key is a conflict.
create function private.vendor_recipient_correction_replay(p_key text,p_contractor uuid,p_recipient text,p_reason text,p_actor uuid)
returns jsonb language plpgsql set search_path='' as $$
declare prior public.vendor_recipient_corrections;
begin
 select * into prior from public.vendor_recipient_corrections where business_key=p_key;
 if not found then return null; end if;
 if prior.contractor_id<>p_contractor or prior.corrected_email<>p_recipient
   or prior.reason<>btrim(coalesce(p_reason,'')) or prior.actor<>p_actor then
   raise exception 'Recipient correction idempotency conflict';
 end if;
 return jsonb_build_object('contractor_id',prior.contractor_id,'previous_email',prior.previous_email,
   'corrected_email',prior.corrected_email,'superseded_attempt_id',prior.superseded_attempt_id,
   'recorded',false);
end $$;

create function public.vendor_correct_recipient(p_contractor uuid,p_expected_recipient text,p_recipient text,p_reason text,p_key text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid; replay jsonb; o public.vendor_onboarding; c public.contractors;
 v public.vendor_application_versions; a public.vendor_invitation_attempts;
 d public.vendor_invitation_dispatches; corrected text; current_recipient text; superseded uuid;
begin
 actor:=public.vendor_require_operator();
 corrected:=lower(btrim(coalesce(p_recipient,'')));
 replay:=private.vendor_recipient_correction_replay(p_key,p_contractor,corrected,p_reason,actor);
 if replay is not null then return replay; end if;
 -- The onboarding row is the lock every invitation and linking command takes first.
 select * into o from public.vendor_onboarding where contractor_id=p_contractor for update;
 if not found then raise exception 'Onboarding record not found'; end if;
 replay:=private.vendor_recipient_correction_replay(p_key,p_contractor,corrected,p_reason,actor);
 if replay is not null then return replay; end if;

 if length(btrim(coalesce(p_reason,'')))=0 or length(btrim(coalesce(p_key,'')))=0 then
   raise exception 'Reason and idempotency key required';
 end if;
 if length(corrected)>254 or corrected !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
   raise exception 'Valid recipient email required';
 end if;
 if o.status='rejected' then raise exception 'Recipient correction not permitted'; end if;
 -- A linked account was proven against the current recipient, and activation proves it
 -- again; changing the recipient underneath it would strand that binding.
 select * into strict c from public.contractors where id=p_contractor;
 if c.user_id is not null then
   raise exception 'Recipient cannot change while an account is linked';
 end if;
 select * into strict v from public.vendor_application_versions where id=o.application_version_id;
 if exists(select 1 from public.vendor_application_versions newer
     where newer.application_id=v.application_id and newer.revision>v.revision)
   or not exists(select 1 from public.vendor_applications app where app.id=v.application_id
     and app.contractor_id=p_contractor and app.status not in ('rejected','abandoned')) then
   raise exception 'Current application version required';
 end if;
 current_recipient:=nullif(private.vendor_reviewed_recipient(p_contractor,o.application_version_id),'');
 -- The operator corrects the address they were shown, not one changed since.
 if current_recipient is distinct from nullif(lower(btrim(coalesce(p_expected_recipient,''))),'') then
   raise exception 'Recipient changed; reload before correcting';
 end if;
 if current_recipient=corrected then
   raise exception 'Corrected recipient must differ from the current recipient';
 end if;

 -- At most one attempt is live (public.vendor_one_live_invitation).
 select * into a from public.vendor_invitation_attempts
  where contractor_id=p_contractor and status in ('prepared','submitted','unknown','delivered')
  for update;
 if found then
   select * into d from public.vendor_invitation_dispatches where attempt_id=a.id;
   -- Auth may have invited the old address; that result is reconciled first.
   if a.status='unknown' or d.state in ('started','unknown') then
     raise exception 'Reconcile invitation before correcting the recipient';
   end if;
   insert into public.vendor_invitation_events(attempt_id,previous_status,status,evidence,actor)
     values(a.id,a.status,'revoked','Superseded by recipient correction: '||btrim(p_reason),actor);
   update public.vendor_invitation_attempts set status='revoked' where id=a.id;
   superseded:=a.id;
 end if;

 insert into public.vendor_recipient_corrections(business_key,contractor_id,application_version_id,
   onboarding_revision,submitted_email,previous_email,corrected_email,superseded_attempt_id,reason,actor)
 values(p_key,p_contractor,o.application_version_id,o.revision,
   nullif(lower(btrim(v.application->>'email')),''),current_recipient,corrected,superseded,btrim(p_reason),actor);
 return jsonb_build_object('contractor_id',p_contractor,'previous_email',current_recipient,
   'corrected_email',corrected,'superseded_attempt_id',superseded,'recorded',true);
end $$;

-- Unchanged from 20260912005000 except that the recipient comes from the resolver.
create or replace function public.vendor_prepare_invitation(p_contractor uuid,p_key text,p_expires timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; v public.vendor_onboarding; a public.vendor_invitation_attempts;
begin
  actor:=public.vendor_require_operator();
  select * into strict v from public.vendor_onboarding where contractor_id=p_contractor for update;
  if v.status in ('suspended','rejected') then raise exception 'Invitation not permitted'; end if;
  select * into a from public.vendor_invitation_attempts where business_key=p_key;
  if found then
    if a.contractor_id<>p_contractor or a.application_version_id<>v.application_version_id or a.expires_at<>p_expires then raise exception 'Invitation idempotency conflict'; end if;
    return a.id;
  end if;
  if p_expires is null or p_expires<=now() then raise exception 'Provider-configured invitation expiry required'; end if;
  if private.vendor_invitation_recipient_account(p_contractor,
      private.vendor_reviewed_recipient(p_contractor,v.application_version_id)) is not null then
    raise exception 'Recipient already holds an account; link it by account ID';
  end if;
  insert into public.vendor_invitation_attempts(contractor_id,application_version_id,business_key,expires_at,created_by)
    values(p_contractor,v.application_version_id,p_key,p_expires,actor) returning * into a;
  return a.id;
end $$;

-- Unchanged from 20260912005000 except that the recipient comes from the resolver. The
-- dispatch records the address it used, and reconciliation, acceptance and the
-- invitation link all check against that dispatch recipient.
create or replace function public.vendor_claim_invitation(p_attempt uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid; a public.vendor_invitation_attempts; o public.vendor_onboarding;
 v public.vendor_application_versions; recipient text;
begin
 actor:=public.vendor_require_operator();
 select onboarding.* into strict o from public.vendor_onboarding onboarding
 join public.vendor_invitation_attempts attempt on attempt.contractor_id=onboarding.contractor_id
 where attempt.id=p_attempt for update of onboarding;
 select * into strict a from public.vendor_invitation_attempts where id=p_attempt for update;
 if exists(select 1 from public.vendor_invitation_dispatches where attempt_id=a.id) then
   return jsonb_build_object('claimed',false,'status',a.status);
 end if;
 select * into strict v from public.vendor_application_versions where id=a.application_version_id;
 if a.status<>'prepared' or a.expires_at<=now() or o.status in ('suspended','rejected')
   or o.application_version_id<>a.application_version_id
   or exists(select 1 from public.vendor_application_versions newer where newer.application_id=v.application_id and newer.revision>v.revision)
   or not exists(select 1 from public.vendor_applications app where app.id=v.application_id
     and app.contractor_id=a.contractor_id and app.status not in ('rejected','abandoned')) then
   raise exception 'Current invitation and application required';
 end if;
 if exists(select 1 from public.contractors where id=a.contractor_id and user_id is not null) then
   raise exception 'Existing account requires reviewed account linking';
 end if;
 recipient:=private.vendor_reviewed_recipient(a.contractor_id,a.application_version_id);
 if recipient is null or recipient !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
   raise exception 'Application recipient required';
 end if;
 if private.vendor_invitation_recipient_account(a.contractor_id,recipient) is not null then
   raise exception 'Recipient already holds an account; link it by account ID';
 end if;
 insert into public.vendor_invitation_dispatches(attempt_id,recipient_email,started_by) values(a.id,recipient,actor);
 insert into public.vendor_invitation_events(attempt_id,previous_status,status,evidence,actor)
   values(a.id,'prepared','submitted','Auth dispatch reserved; delivery not yet confirmed',actor);
 update public.vendor_invitation_attempts set status='submitted' where id=a.id;
 return jsonb_build_object('claimed',true,'recipient_email',recipient,'expires_at',a.expires_at);
end $$;

-- Unchanged from 20260912006000 except for the recipient resolver, the submitted
-- address, the correction history and, per attempt, whether its email carried the
-- invitation link (TRACE-107). Still read-only.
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
    -- TRACE-107: a stored key means the email linked to /invitation/open, valid until
    -- the invitation expires; without one the email carried the 24-hour Auth link.
    'open_link',exists(select 1 from private.provider_invitation_open_keys k
      where k.source='application' and k.attempt_id=a.id),
    -- TRACE-063 refusal: Auth refused the recipient address; nothing was sent.
    'refusal_code',d.refusal_code,'refused_account_id',d.refused_account_id,
    'accepted',exists(select 1 from public.vendor_invitation_acceptances where attempt_id=a.id)) end,
  'prior_attempts',(select coalesce(jsonb_agg(jsonb_build_object(
      'attempt_id',x.id,'status',x.status,'expires_at',x.expires_at,'created_at',x.created_at)
      order by x.created_at desc),'[]'::jsonb)
    from public.vendor_invitation_attempts x
    where x.contractor_id=p_contractor and x.id is distinct from a.id));
end $$;

-- Unchanged from 20260912005000 except for the recipient resolver and the submitted
-- address. Still facts only; it writes nothing and permits nothing.
create or replace function public.vendor_account_link_overview(p_contractor uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare o public.vendor_onboarding; c public.contractors; v public.vendor_application_versions;
 live public.vendor_account_link_decisions; recipient text;
 receipt public.vendor_invitation_acceptances; receipt_user auth.users;
begin
 perform public.vendor_require_operator();
 select * into o from public.vendor_onboarding where contractor_id=p_contractor;
 if not found then raise exception 'Onboarding record not found'; end if;
 select * into strict c from public.contractors where id=p_contractor;
 select * into strict v from public.vendor_application_versions where id=o.application_version_id;
 recipient:=private.vendor_reviewed_recipient(p_contractor,o.application_version_id);
 select * into live from public.vendor_account_link_decisions
  where contractor_id=p_contractor order by sequence desc limit 1;
 select r.* into receipt from public.vendor_invitation_acceptances r
  join public.vendor_invitation_attempts a on a.id=r.attempt_id
  where a.contractor_id=p_contractor order by r.accepted_at desc,r.attempt_id desc limit 1;
 select * into receipt_user from auth.users where id=receipt.auth_user_id;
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
  'linked',c.user_id is not null,
  'linked_user_id',c.user_id,
  'linked_email',(select lower(btrim(u.email)) from auth.users u where u.id=c.user_id),
  'link_reviewed',coalesce(c.user_id is not null and live.action='link' and live.auth_user_id=c.user_id,false),
  -- How the live reviewed binding was established; null when there is none.
  'link_source',case when c.user_id is not null and live.action='link' and live.auth_user_id=c.user_id
    then case when live.invitation_attempt_id is null then 'stated_identity' else 'accepted_invitation' end end,
  'invitation_live',exists(select 1 from public.vendor_invitation_attempts
    where contractor_id=p_contractor and status in ('prepared','submitted','unknown','delivered')),
  -- The newest acceptance receipt and the facts a binding would be checked against.
  'accepted_invitation',case when receipt.attempt_id is null then null else jsonb_build_object(
    'attempt_id',receipt.attempt_id,
    'auth_user_id',receipt.auth_user_id,
    'accepted_at',receipt.accepted_at,
    'account_email',lower(btrim(receipt_user.email)),
    'account_confirmed',receipt_user.email_confirmed_at is not null,
    'for_current_version',receipt.application_version_id=o.application_version_id,
    'bound',coalesce(c.user_id is not null and live.action='link' and live.invitation_attempt_id=receipt.attempt_id
      and live.auth_user_id=c.user_id,false)) end,
  'vendor_role_held',c.user_id is not null and exists(select 1 from public.user_roles r
    where r.user_id=c.user_id and r.role='vendor'),
  'vendor_role_from_activation',c.user_id is not null
    and private.vendor_activation_role_owned(p_contractor,c.user_id),
  'decisions',(select coalesce(jsonb_agg(jsonb_build_object(
      'action',d.action,'auth_user_id',d.auth_user_id,'recipient_email',d.recipient_email,
      'invitation_attempt_id',d.invitation_attempt_id,
      'onboarding_revision',d.onboarding_revision,'reason',d.reason,'created_at',d.created_at)
      order by d.sequence desc),'[]'::jsonb)
    from public.vendor_account_link_decisions d where d.contractor_id=p_contractor),
  'role_decisions',(select coalesce(jsonb_agg(jsonb_build_object(
      'action',d.action,'outcome',d.outcome,'auth_user_id',d.auth_user_id,
      'onboarding_revision',d.onboarding_revision,'created_at',d.created_at)
      order by d.id desc),'[]'::jsonb)
    from public.vendor_role_decisions d where d.contractor_id=p_contractor));
end $$;

revoke all on function private.vendor_reviewed_recipient(uuid,uuid),
 private.vendor_account_link_recipient(uuid),
 private.vendor_recipient_correction_replay(text,uuid,text,text,uuid),
 public.vendor_correct_recipient(uuid,text,text,text,text),
 public.vendor_prepare_invitation(uuid,text,timestamptz),
 public.vendor_claim_invitation(uuid),
 public.vendor_invitation_overview(uuid),
 public.vendor_account_link_overview(uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.vendor_correct_recipient(uuid,text,text,text,text),
 public.vendor_prepare_invitation(uuid,text,timestamptz),
 public.vendor_claim_invitation(uuid),
 public.vendor_invitation_overview(uuid),
 public.vendor_account_link_overview(uuid)
 to authenticated;
