// TRACE-072 wording for the vendor's compliance renewal warning, in one place so the page-level
// notice and the Vendor Overview "Needs attention" item say the same thing and offer the same
// actions (TRACE-166). The server (vendor_own_evidence_renewal) decides what is expiring or
// lapsed; nothing here changes a state.

import { kindLabel, renewalTiming, type RenewalState } from "./evidenceRenewal";
import { formatEasternDate } from "./vendorCompliance";

export type RenewalNoticeItem = { kind: string; expires_at: string; state: RenewalState; exception?: boolean; follow_up_due?: string | null };

export type RenewalNotice = { evaluated_at: string; notice_days: number; items: RenewalNoticeItem[] };

export type RenewalSummary = {
  lapsed: boolean;
  /** Owner decision 2026-09-13: only lapsed payout onboarding holds payouts. */
  payoutHeld: boolean;
  /** TRACE-073: license and insurance renewals can be uploaded in the portal. */
  uploadable: boolean;
  title: string;
  lines: { key: string; kind: string; label: string; text: string }[];
  body: string;
  upload: { label: string; href: string } | null;
  contact: { label: string; href: string };
};

/** `null` when there is nothing to warn about. */
export function summarizeRenewalNotice(notice: RenewalNotice | null): RenewalSummary | null {
  if (!notice || notice.items.length === 0) return null;
  const lapsed = notice.items.some((item) => item.state === "lapsed");
  const payoutHeld = notice.items.some((item) => item.state === "lapsed" && item.kind === "bank_authorization");
  const uploadable = notice.items.some((item) => item.kind === "license" || item.kind === "insurance");
  // An exception has no document to renew, so the request is for the document itself.
  const pending = notice.items.some((item) => item.exception);
  const uploadText = pending ? "Upload your documents" : "Upload your renewed documents";
  return {
    lapsed, payoutHeld, uploadable,
    title: lapsed ? "Compliance documents have lapsed" : "Compliance documents need renewal",
    lines: notice.items.map((item) => ({
      key: `${item.kind}:${item.expires_at}`,
      kind: item.kind,
      label: kindLabel(item.kind),
      text: item.exception
        ? item.state === "lapsed"
          ? `Exception ended after ${formatEasternDate(item.follow_up_due ?? null)}; no verified document is on file`
          : `Exception: document pending, ends after ${formatEasternDate(item.follow_up_due ?? null)}`
        : `${renewalTiming(item.state, item.expires_at, notice.evaluated_at)} (${formatEasternDate(item.expires_at)})`,
    })),
    body: lapsed
      ? `While required evidence has lapsed, Mercurius cannot send you new job requests.${payoutHeld ? " Payouts are held until your payout onboarding is renewed." : ""} ${uploadable ? `${uploadText} for review.` : "Send your renewed documents to Mercurius."}`
      : `${uploadable ? uploadText : "Send your renewed documents to Mercurius"} before ${pending ? "the dates shown" : "they expire"} to keep receiving new job requests.`,
    upload: uploadable ? { label: pending ? "Upload documents" : "Upload renewed documents", href: "/vendor/compliance" } : null,
    contact: { label: "Contact Mercurius", href: "/contact" },
  };
}
