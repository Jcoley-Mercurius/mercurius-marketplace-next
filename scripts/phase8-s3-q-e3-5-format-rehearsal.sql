-- TRACE-170, Phase 8 S3, Q-E3-5: format rehearsal for E-3 (governance/PHASE-8-S3-Q-E3-5-REHEARSAL-DRAFT.md).
--
-- One SELECT of fixed synthetic constants. It names no table, view, function or schema, so it reads no
-- stored data. Every value is invented: reserved example hosts (RFC 2606), a documentation address
-- (RFC 5737) and the synthetic Supabase references of scripts/phase8-s3-e3-fixtures.mjs. The counts are
-- arbitrary and say nothing about any database.
--
-- It returns what scripts/phase8-s3-e3-url-origins.sql returns, in shape only: the same five text columns
-- in the same order (field, directive, kind, value, count), origin rows with count '-', the 44 label rows
-- (11 labels x 4 fields), and the same ordering. Its expected CLI output is
-- scripts/phase8-s3-q-e3-5-expected.csv; the hosted run is compared with that file byte for byte and
-- passed through scripts/phase8-s3-e3-check.mjs with the synthetic reference.
select field, directive, kind, value, count
from (values
  ('contractor_gallery.image_url'::text, 'img-src'::text, 'origin'::text, 'https://abcdefghijklmnopqrst.storage.supabase.co'::text, '-'::text),
  ('contractor_gallery.image_url', 'img-src', 'origin', 'https://photos.example.com', '-'),
  ('contractor_gallery.image_url', 'img-src', 'rejected', 'blank', '0'),
  ('contractor_gallery.image_url', 'img-src', 'rejected', 'control_char', '0'),
  ('contractor_gallery.image_url', 'img-src', 'rejected', 'scheme_relative', '0'),
  ('contractor_gallery.image_url', 'img-src', 'rejected', 'relative', '0'),
  ('contractor_gallery.image_url', 'img-src', 'rejected', 'scheme_data', '1'),
  ('contractor_gallery.image_url', 'img-src', 'rejected', 'scheme_blob', '0'),
  ('contractor_gallery.image_url', 'img-src', 'rejected', 'scheme_other', '0'),
  ('contractor_gallery.image_url', 'img-src', 'rejected', 'nonstandard_slashes', '0'),
  ('contractor_gallery.image_url', 'img-src', 'rejected', 'userinfo', '0'),
  ('contractor_gallery.image_url', 'img-src', 'rejected', 'host_invalid', '3'),
  ('contractor_gallery.image_url', 'img-src', 'rejected', 'port_invalid', '0'),
  ('contractors.logo_url', 'img-src', 'origin', 'http://img.example.org:8080', '-'),
  ('contractors.logo_url', 'img-src', 'origin', 'https://198.51.100.7', '-'),
  ('contractors.logo_url', 'img-src', 'origin', 'https://abcdefghijklmnopqrst.supabase.co', '-'),
  ('contractors.logo_url', 'img-src', 'origin', 'https://mnopqrstuvwxyzabcdef.supabase.co', '-'),
  ('contractors.logo_url', 'img-src', 'rejected', 'blank', '2'),
  ('contractors.logo_url', 'img-src', 'rejected', 'control_char', '0'),
  ('contractors.logo_url', 'img-src', 'rejected', 'scheme_relative', '0'),
  ('contractors.logo_url', 'img-src', 'rejected', 'relative', '12'),
  ('contractors.logo_url', 'img-src', 'rejected', 'scheme_data', '0'),
  ('contractors.logo_url', 'img-src', 'rejected', 'scheme_blob', '0'),
  ('contractors.logo_url', 'img-src', 'rejected', 'scheme_other', '1'),
  ('contractors.logo_url', 'img-src', 'rejected', 'nonstandard_slashes', '0'),
  ('contractors.logo_url', 'img-src', 'rejected', 'userinfo', '0'),
  ('contractors.logo_url', 'img-src', 'rejected', 'host_invalid', '0'),
  ('contractors.logo_url', 'img-src', 'rejected', 'port_invalid', '0'),
  ('contractors.video_url', 'media-src', 'origin', 'https://media.example.com', '-'),
  ('contractors.video_url', 'media-src', 'origin', 'https://player.vimeo.com', '-'),
  ('contractors.video_url', 'media-src', 'rejected', 'blank', '4'),
  ('contractors.video_url', 'media-src', 'rejected', 'control_char', '0'),
  ('contractors.video_url', 'media-src', 'rejected', 'scheme_relative', '0'),
  ('contractors.video_url', 'media-src', 'rejected', 'relative', '0'),
  ('contractors.video_url', 'media-src', 'rejected', 'scheme_data', '1'),
  ('contractors.video_url', 'media-src', 'rejected', 'scheme_blob', '1'),
  ('contractors.video_url', 'media-src', 'rejected', 'scheme_other', '0'),
  ('contractors.video_url', 'media-src', 'rejected', 'nonstandard_slashes', '0'),
  ('contractors.video_url', 'media-src', 'rejected', 'userinfo', '0'),
  ('contractors.video_url', 'media-src', 'rejected', 'host_invalid', '0'),
  ('contractors.video_url', 'media-src', 'rejected', 'port_invalid', '0'),
  ('job_photos.photo_url', 'img-src', 'origin', 'http://abcdefghijklmnopqrst.supabase.co:54321', '-'),
  ('job_photos.photo_url', 'img-src', 'rejected', 'blank', '0'),
  ('job_photos.photo_url', 'img-src', 'rejected', 'control_char', '0'),
  ('job_photos.photo_url', 'img-src', 'rejected', 'scheme_relative', '0'),
  ('job_photos.photo_url', 'img-src', 'rejected', 'relative', '1024'),
  ('job_photos.photo_url', 'img-src', 'rejected', 'scheme_data', '0'),
  ('job_photos.photo_url', 'img-src', 'rejected', 'scheme_blob', '0'),
  ('job_photos.photo_url', 'img-src', 'rejected', 'scheme_other', '0'),
  ('job_photos.photo_url', 'img-src', 'rejected', 'nonstandard_slashes', '0'),
  ('job_photos.photo_url', 'img-src', 'rejected', 'userinfo', '0'),
  ('job_photos.photo_url', 'img-src', 'rejected', 'host_invalid', '0'),
  ('job_photos.photo_url', 'img-src', 'rejected', 'port_invalid', '0')
) as r(field, directive, kind, value, count)
order by field collate "C", kind collate "C", value collate "C";
