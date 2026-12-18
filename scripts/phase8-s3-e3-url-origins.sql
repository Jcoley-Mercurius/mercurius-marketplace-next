-- Phase 8 S3, evidence E-3 (TRACE-170): distinct URL origins of stored image URLs and of direct
-- provider video URLs. One SELECT statement; it writes nothing.
-- Proposed for hosted only after Codex review and the owner's separate, dated authorization
-- (governance/PHASE-8-S3-E3-AUTHORIZATION-DRAFT.md). Locally it runs only against synthetic data.
--
-- Fields read (repository source at main bd1849b; S3 record §3 and S3b F-1):
--   contractors.logo_url          img-src    <img> in ProviderCover, SpotlightProviders, ServicePlanning,
--                                            HomeownerJobDetailDialog, vendor profile, admin vendor
--   contractor_gallery.image_url  img-src    <img> in ProfileMediaGallery, ProviderCover, GalleryManager,
--                                            PhotoServiceAssignment, VendorProfilePanels
--   job_photos.photo_url          img-src    <img src={photo.photo_url}> in admin disputes
--   contractors.video_url         media-src  only values the app does NOT embed: ProviderVideo in
--                                            src/components/provider-profile/ProfileBusinessFacts.tsx embeds a
--                                            match of either regex below and plays anything else in <video src>
-- Every row is read, whatever its vendor, job or publication state (a superset of what any page shows).
-- Not read: storage paths turned into signed URLs at render time (service_requests.photo_proof_urls,
-- dispute photo_path, vendor_applications.document_urls): their origin is the Supabase URL already in the
-- policy. profiles.avatar_url: no source renders it.
--
-- Output: field | directive | kind | value | count, ordered by field, kind, value (collate "C").
--   kind = origin:   value is scheme://host[:port] (lower case, default port dropped); count is '-'.
--                    One row per distinct origin and field. No per-origin count.
--   kind = rejected: value is one of the 11 fixed labels below; count is the number of values with that
--                    reason. Every field has all 11 rows, zero included (44 rows), so the shape is fixed.
-- Never output: a path, query string, fragment, user name or password, row id, or any raw value.
-- A value is an origin only if every check passes; anything else is counted under a label, never shown.
--
-- Labels, in the order they are tested (first match wins):
--   blank               empty after stripping leading and trailing C0 controls and spaces (browser rule)
--   control_char        a tab, newline or other control character remains inside
--   scheme_relative     starts with two slashes or backslashes: resolves to https://<host> (hides an origin)
--   relative            no scheme: resolves against the page, so loads from the site's own origin
--   scheme_data         data: URL
--   scheme_blob         blob: URL
--   scheme_other        any scheme but http, https, data, blob (for example javascript:, ftp:)
--   nonstandard_slashes http(s): not followed by exactly two slashes and an authority (hides an origin)
--   userinfo            the authority holds '@' (credentials); the host is not shown (hides an origin)
--   host_invalid        host not plain ASCII DNS name or dotted-quad IPv4: IDN, percent-encoding, IPv6,
--                       underscore, trailing dot, numeric forms browsers rewrite (hides an origin)
--   port_invalid        port empty, zero, leading zero, non-numeric or over 65535 (hides an origin)
--
-- Usage (hosted, only under the owner's authorization of E-3):
--   npx supabase db query --linked -o csv -f scripts/phase8-s3-e3-url-origins.sql > <git-ignored file>
--   node scripts/phase8-s3-e3-check.mjs --project-ref <linked ref> < <git-ignored file>
-- Synthetic check (throwaway container, no project data):
--   node scripts/phase8-s3-e3-synthetic-check.mjs
with
src(field, directive, raw) as (
  select 'contractor_gallery.image_url'::text, 'img-src'::text, g.image_url
  from public.contractor_gallery g where g.image_url is not null
  union all
  select 'contractors.logo_url', 'img-src', c.logo_url
  from public.contractors c where c.logo_url is not null
  union all
  -- The app's classification, applied to the raw value as the app does (JavaScript, case-sensitive,
  -- unanchored): /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]+)/ and /vimeo\.com\/(\d+)/.
  -- [\w-] is written out as ASCII [0-9A-Za-z_-] and \d as [0-9], as JavaScript reads them without the u flag.
  select 'contractors.video_url', 'media-src', c.video_url
  from public.contractors c
  where c.video_url is not null
    and c.video_url !~ '(youtube\.com/(watch\?v=|embed/)|youtu\.be/)[0-9A-Za-z_-]'
    and c.video_url !~ 'vimeo\.com/[0-9]'
  union all
  select 'job_photos.photo_url', 'img-src', j.photo_url
  from public.job_photos j where j.photo_url is not null
),
trimmed as (
  select field, directive, regexp_replace(raw, '^[\x01-\x20]+|[\x01-\x20]+$', '', 'g') as v
  from src
),
schemed as (
  select field, directive, v, lower(substring(v from '^([A-Za-z][A-Za-z0-9+.-]*):')) as scheme
  from trimmed
),
authority as (
  select field, directive, v, scheme,
    case when scheme in ('http', 'https') and substr(v, length(scheme) + 2) ~ '^//[^/\\]'
      then substring(substr(v, length(scheme) + 2) from '^//([^/?#\\]*)') end as auth
  from schemed
),
hostport as (
  select field, directive, v, scheme, auth,
    case when auth is not null then split_part(auth, ':', 1) end as host,
    case when strpos(auth, ':') > 0 then substr(auth, strpos(auth, ':') + 1) end as port
  from authority
),
checked as (
  select field, directive, v, scheme, auth, host, port,
    coalesce(
      host ~ '^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$'
      and length(host) <= 253
      and (lower(host) !~ '(^|\.)(0x[0-9a-f]*|[0-9]+)$'
        or host ~ '^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])$'),
      false) as host_ok,
    case when port ~ '^[1-9][0-9]{0,4}$' then port::integer <= 65535 else false end as port_ok
  from hostport
),
classified as (
  select field, directive,
    case
      when v = '' then 'blank'
      when v ~ '[\x01-\x1f\x7f]' then 'control_char'
      when scheme is null and v ~ '^[/\\]{2}' then 'scheme_relative'
      when scheme is null then 'relative'
      when scheme = 'data' then 'scheme_data'
      when scheme = 'blob' then 'scheme_blob'
      when scheme not in ('http', 'https') then 'scheme_other'
      when auth is null then 'nonstandard_slashes'
      when strpos(auth, '@') > 0 then 'userinfo'
      when not host_ok then 'host_invalid'
      when port is not null and not port_ok then 'port_invalid'
    end as reason,
    scheme || '://' || lower(host)
      || case when port is null or (scheme = 'https' and port = '443') or (scheme = 'http' and port = '80')
           then '' else ':' || port end as origin
  from checked
),
fields(field, directive) as (values
  ('contractor_gallery.image_url', 'img-src'), ('contractors.logo_url', 'img-src'),
  ('contractors.video_url', 'media-src'), ('job_photos.photo_url', 'img-src')
),
labels(reason) as (values
  ('blank'), ('control_char'), ('scheme_relative'), ('relative'), ('scheme_data'), ('scheme_blob'),
  ('scheme_other'), ('nonstandard_slashes'), ('userinfo'), ('host_invalid'), ('port_invalid')
)
select field, directive, kind, value, count from (
  select c.field, c.directive, 'origin' as kind, c.origin as value, '-' as count
  from classified c where c.reason is null
  group by c.field, c.directive, c.origin
  union all
  select f.field, f.directive, 'rejected', l.reason, count(c.reason)::text
  from fields f cross join labels l
  left join classified c on c.field = f.field and c.reason = l.reason
  group by f.field, f.directive, l.reason
) r
order by field collate "C", kind collate "C", value collate "C";
