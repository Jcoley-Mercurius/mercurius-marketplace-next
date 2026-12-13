-- Phase 8 S1, finding R3-1: reproducible offline check of the CRLF explanation (TRACE-170).
-- SELECT only. Run it on a local stack that replays the baseline migrations (R1); never on hosted.
-- It reads no hosted data: the hosted md5s below were copied from R3's recorded output.
--
-- R3's fingerprint reduces each function to md5(pg_get_functiondef(oid)). pg_get_functiondef rebuilds
-- the header (CREATE OR REPLACE FUNCTION ... AS $function$) with LF line ends and copies the stored
-- body (prosrc) verbatim. So a body that was created from a CRLF source keeps its CRs, and only the
-- body. This check rebuilds each local definition with the body's LFs turned into CRLFs and compares
-- the md5s:
--   lf_eq_baseline       local definition as stored equals R3's baseline md5 (stack is the baseline);
--   lf_eq_hosted         local definition as stored equals R3's hosted md5;
--   body_crlf_eq_hosted  local definition, body LF -> CRLF, equals R3's hosted md5;
--   all_crlf_eq_hosted   local definition, every LF -> CRLF (header too), equals R3's hosted md5;
--   body_lines           number of LFs in the local body (0 means CRLF cannot change it).
-- Expected for each of the 11 R3-1 functions: t, f, t, f, >0.
-- Expected for the control public.pricing_server_now(): t, t, t, f, 0. It is defined in the same
-- migration as resolve_package_tier_price, its R3 md5 is equal on both sides, and its one-line body
-- has no LF, so the body transform cannot change it.
-- Output columns: role | function | result, where result is
--   lf_eq_baseline|lf_eq_hosted|body_crlf_eq_hosted|all_crlf_eq_hosted|body_lines.
-- Output: function names, booleans and counts only. No body, definition or md5 is printed.
--
-- Usage (local only):
--   PGOPTIONS='-c default_transaction_read_only=on' psql "<local db url>" -AtX -f scripts/phase8-s1-r3-1-crlf-check.sql
with r3(sig, baseline_md5, hosted_md5, role) as (values
  ('public.find_eligible_packages(uuid, text, text, text, uuid)', 'd50ec4ef6843324b63f825a67b1283fa', 'bb961b3b81a625c14db5a2660a44d1bf', 'R3-1'),
  ('public.find_public_eligible_providers(text, text, text)', '87f4baa3874bced6aa1d925ce0aa156c', '44b6401447cb0395603bbdbf37946b3b', 'R3-1'),
  ('public.offer_next_for_request(uuid)', 'e8786e9c23b5153b428d8e2586b388b4', 'b4b7d7daf0f4c7a2acbea2eaaa7f672d', 'R3-1'),
  ('public.start_request_matching(uuid)', 'c56690aa252fe6f1cc1b70e86e9589fd', '1e4b2c0f57d614d6bb6d1e4e1bdfb820', 'R3-1'),
  ('public.get_completed_job_counts(uuid[])', 'ca2f58c2fd5c9761c5a82ef9f51eab08', '6fce67527241745ede8928bec73a57bd', 'R3-1'),
  ('public.get_vendor_operational_metrics(uuid)', '6f24260ee9b2a739706516bf06961857', '0b5715fc057845f5a4997f88774701ac', 'R3-1'),
  ('public.get_vendor_earnings_metrics(uuid)', 'fdebf889535ba814f43947ef00c49567', '1faecd11a1491c3c81790911e94ca062', 'R3-1'),
  ('public.stamp_invoice_released_at()', '6d9c60d4599ee8bf4fe64972f453aee4', 'b50a2000f31b2d5047a3e5416ced708f', 'R3-1'),
  ('public.refresh_custom_package_price_review_from_package()', '0053ff4c5724f6c0f28802c3c8cf1965', '907cf35a15958d6e663732b18b1f7868', 'R3-1'),
  ('public.refresh_custom_package_price_review_from_tier()', '98a9c15f41cc6ea4c9bbff6d537a099d', '653d42476e605b8e917bd29ff4b31375', 'R3-1'),
  ('public.resolve_package_tier_price(uuid, uuid)', 'fee293389041f9cab1eabbf7baa55ab9', 'b6d098ce6b1e0155af434198bf2eaa09', 'R3-1'),
  ('public.pricing_server_now()', '988a0cdd129fc6a80e3b4b5d2379b8c8', '988a0cdd129fc6a80e3b4b5d2379b8c8', 'control')
),
d as (
  select r3.*, p.oid, pg_get_functiondef(p.oid) as def, p.prosrc
  from r3 left join pg_proc p on p.oid = to_regprocedure(r3.sig)
)
select role, sig as function,
  case when oid is null then 'MISSING' else
    (md5(def) = baseline_md5)::text
    || '|' || (md5(def) = hosted_md5)::text
    || '|' || (md5(replace(def, prosrc, replace(prosrc, E'\n', E'\r\n'))) = hosted_md5)::text
    || '|' || (md5(replace(def, E'\n', E'\r\n')) = hosted_md5)::text
    || '|' || (length(prosrc) - length(replace(prosrc, E'\n', '')))::text
    || case when position(prosrc in def) = 0 then '|BODY NOT FOUND' else '' end
    || case when position(E'\r' in def) > 0 then '|LOCAL HAS CR' else '' end
  end as result
from d
order by role desc, sig collate "C";
