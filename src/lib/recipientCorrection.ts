// TRACE-163 / DEC-2026-075: an operator correction of a provider's reviewed invitation
// recipient. The database (public.vendor_correct_recipient) decides; these helpers only
// mirror its normalization and format rule so the form can explain a refusal before it
// is sent.

/** The address rule every invitation and linking command applies. */
export const RECIPIENT_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const RECIPIENT_EMAIL_MAX_LENGTH = 254;

/** Announced on window after a correction so sibling panels for the provider re-read. */
export const RECIPIENT_CORRECTED_EVENT = "mercurius:vendor-recipient-corrected";

export function normalizeRecipient(value: string): string {
  return value.trim().toLowerCase();
}

/** Why the entered address cannot be saved, or "" when it can. */
export function recipientEmailError(value: string, current: string | null): string {
  const next = normalizeRecipient(value);
  if (!next) return "";
  if (next.length > RECIPIENT_EMAIL_MAX_LENGTH || !RECIPIENT_EMAIL_PATTERN.test(next)) {
    return "Enter a valid email address, such as name@example.com.";
  }
  if (current && next === normalizeRecipient(current)) {
    return "This is already the recipient. Enter the corrected address.";
  }
  return "";
}

export function announceRecipientCorrected(contractorId: string): void {
  window.dispatchEvent(new CustomEvent(RECIPIENT_CORRECTED_EVENT, { detail: { contractorId } }));
}
