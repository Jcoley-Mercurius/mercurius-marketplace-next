"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Mail, Pencil, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { AUTH_INVITATION_LINK_HOURS, INVITATION_DEFAULT_EXPIRY_DAYS, defaultInvitationExpiryLocal } from "@/lib/invitationLinkLifetime";
import { announceRecipientCorrected, normalizeRecipient, recipientEmailError } from "@/lib/recipientCorrection";

// TRACE-066 operator surface over the TRACE-053/063 invitation commands. Every
// decision is the server's: this panel reads state back and reports it. Preparing,
// dispatching, reconciling or closing an invitation grants no role, links no
// account and activates no provider. A definite Auth refusal closes an attempt as
// failed (TRACE-063 forward fix).

type Attempt = {
  attempt_id: string;
  status: string;
  expires_at: string;
  created_at: string;
  expired: boolean;
  live: boolean;
  dispatch_state: string | null;
  auth_user_id: string | null;
  // The address the dispatch used and when, and whether its email carried the
  // whole-invitation link (TRACE-107) rather than the 24-hour Auth link.
  dispatch_recipient?: string | null;
  dispatched_at?: string | null;
  open_link?: boolean;
  refusal_code: string | null;
  refused_account_id: string | null;
  accepted: boolean;
};

type RecipientCorrection = {
  previous_email: string | null;
  corrected_email: string;
  reason: string;
  actor_email: string | null;
  superseded_attempt_id: string | null;
  created_at: string;
};

type PriorAttempt = {
  attempt_id: string;
  status: string;
  expires_at: string;
  created_at: string;
};

type Overview = {
  contractor_id: string;
  onboarding_status: string;
  onboarding_revision: number;
  application_version_id: string;
  version_current: boolean;
  recipient_email: string | null;
  recipient_valid: boolean;
  // TRACE-163: the address as submitted, and operator corrections to this version.
  submitted_email?: string | null;
  recipient_corrections?: RecipientCorrection[];
  account_linked: boolean;
  recipient_account_id: string | null;
  attempt: Attempt | null;
  prior_attempts: PriorAttempt[];
};

type Action = "prepare" | "send" | "reconcile" | "refuse" | "close" | "correct";

const attemptLabel: Record<string, string> = {
  prepared: "Prepared, not sent",
  submitted: "Dispatch reserved",
  unknown: "Provider result unknown",
  delivered: "Recorded as delivered",
  accepted: "Accepted by recipient",
  failed: "Failed",
  expired: "Expired",
  revoked: "Revoked",
};

const dispatchLabel: Record<string, string> = {
  started: "Reserved before the Auth call",
  unknown: "Unknown — reconcile before any further dispatch",
  provider_accepted: "Auth accepted the invitation (delivery not asserted)",
  failed: "Refused by Auth — nothing sent",
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function invocationError(error: unknown, data: unknown) {
  if (isRecord(data) && typeof data.error === "string") return data.error;
  if (!error) return null;
  if (isRecord(error) && error.context instanceof Response) {
    try {
      const body = (await error.context.clone().json()) as unknown;
      if (isRecord(body) && typeof body.error === "string") return body.error;
    } catch {
      // Fall through to the SDK error message.
    }
  }
  return error instanceof Error
    ? error.message
    : "The invitation function returned an error.";
}

// Supabase rejects with a PostgrestError, a plain object rather than an Error, so the
// server's own wording only survives if it is read off the object.
function messageOf(value: unknown, fallback: string) {
  if (value instanceof Error) return value.message;
  if (isRecord(value) && typeof value.message === "string" && value.message.trim()) {
    return value.message;
  }
  return fallback;
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "Not recorded";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "Not recorded"
    : parsed.toLocaleString();
}

export function VendorInvitation({
  contractorId,
  businessName,
  disabled = false,
}: {
  contractorId: string;
  businessName: string;
  disabled?: boolean;
}) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loadError, setLoadError] = useState("");
  const [pending, setPending] = useState<Action | null>(null);
  // Operator-entered expiry, defaulting to 7 days (DEC-2026-029).
  const [expiry, setExpiry] = useState(() => defaultInvitationExpiryLocal());
  const [authUserId, setAuthUserId] = useState("");
  // One nonce per opened provider, so retrying the same expiry replays the same
  // preparation instead of racing a second attempt.
  const [nonce] = useState(() => crypto.randomUUID());
  // TRACE-163: the recipient editor. A fresh nonce per opening, so a retry of the same
  // correction replays it instead of recording a second one.
  const [editingRecipient, setEditingRecipient] = useState(false);
  const [correctedRecipient, setCorrectedRecipient] = useState("");
  const [correctionNonce, setCorrectionNonce] = useState(() => crypto.randomUUID());

  const read = useCallback(async () => {
    const { data, error } = await createClient().rpc(
      "vendor_invitation_overview",
      { p_contractor: contractorId },
    );
    if (error) throw error;
    return data as unknown as Overview;
  }, [contractorId]);

  const refresh = useCallback(async () => {
    setLoadError("");
    try {
      setOverview(await read());
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Invitation status could not be loaded.",
      );
    }
  }, [read]);

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const expiryIso = useMemo(() => {
    if (!expiry) return null;
    const parsed = new Date(expiry);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }, [expiry]);
  const expiryError = !expiry
    ? ""
    : !expiryIso
      ? "Enter a valid date and time."
      : new Date(expiryIso) <= new Date()
        ? "Enter an expiry in the future."
        : "";
  const businessKey = expiryIso
    ? `invitation:${nonce}:${expiryIso}`
    : null;

  // Run one command, then take the server's word for what happened.
  const run = useCallback(
    async (
      action: Action,
      body: Record<string, unknown>,
      confirmed: (next: Overview) => boolean,
      success: { title: string; description: string },
    ) => {
      setPending(action);
      try {
        const { data, error } = await createClient().functions.invoke(
          "vendor-invite",
          { body: { action, ...body } },
        );
        const failure = await invocationError(error, data);
        if (failure) throw new Error(failure);
        const next = await read();
        setOverview(next);
        if (!confirmed(next)) {
          throw new Error(
            "The server did not confirm this invitation change. Review the current state before retrying.",
          );
        }
        toast.success(success.title, { description: success.description });
      } catch (error) {
        toast.error("Invitation action could not be completed", {
          description:
            error instanceof Error ? error.message : "Please try again.",
        });
        void refresh();
        throw error;
      } finally {
        setPending(null);
      }
    },
    [read, refresh],
  );

  const prepare = async () => {
    if (!expiryIso || !businessKey) return;
    await run(
      "prepare",
      {
        contractor_id: contractorId,
        business_key: businessKey,
        expires_at: expiryIso,
      },
      (next) => next.attempt?.status === "prepared",
      {
        title: "Invitation prepared",
        description:
          "No email was sent. Dispatch is a separate reviewed action.",
      },
    );
  };

  const send = async (attemptId: string) => {
    await run(
      "send",
      { attempt_id: attemptId },
      (next) => next.attempt?.dispatch_state === "provider_accepted",
      {
        title: "Auth accepted the invitation",
        description:
          "Mailbox delivery is not asserted and no provider was activated.",
      },
    );
  };

  const reconcile = async (attemptId: string) => {
    await run(
      "reconcile",
      { attempt_id: attemptId, auth_user_id: authUserId.trim() },
      (next) => next.attempt?.dispatch_state === "provider_accepted",
      {
        title: "Invitation reconciled",
        description:
          "The Auth identity was verified against the recorded recipient.",
      },
    );
    setAuthUserId("");
  };

  const refuse = async (attemptId: string) => {
    await run(
      "refuse",
      { attempt_id: attemptId, auth_user_id: authUserId.trim() },
      (next) =>
        next.attempt?.attempt_id === attemptId &&
        next.attempt.dispatch_state === "failed",
      {
        title: "Auth refusal recorded",
        description:
          "The attempt is closed as failed. Nothing was sent and no account was linked.",
      },
    );
    setAuthUserId("");
  };

  const close = (attemptId: string, status: "revoked" | "expired") =>
    async (reason: string) => {
      await run(
        "close",
        { attempt_id: attemptId, status, reason },
        (next) => next.attempt?.status === status,
        {
          title: status === "revoked" ? "Invitation revoked" : "Invitation expired",
          description: "The closure and its reason were recorded.",
        },
      );
    };

  const openRecipientEditor = () => {
    setCorrectedRecipient("");
    setCorrectionNonce(crypto.randomUUID());
    setEditingRecipient(true);
  };

  // TRACE-163: the database checks the admin role, the address, the live invitation and
  // the account link, records the correction and supersedes any live invitation. This
  // panel only reports what the readback shows.
  const correctRecipient = async (reason: string) => {
    if (!overview) return;
    const next = normalizeRecipient(correctedRecipient);
    setPending("correct");
    try {
      const { error } = await createClient().rpc("vendor_correct_recipient", {
        p_contractor: contractorId,
        p_expected_recipient: overview.recipient_email ?? "",
        p_recipient: next,
        p_reason: reason,
        p_key: `recipient-correction:${correctionNonce}:${next}`,
      });
      if (error) throw new Error(messageOf(error, "The recipient could not be corrected."));
      const readback = await read();
      setOverview(readback);
      if (readback.recipient_email !== next || readback.attempt?.live) {
        throw new Error(
          "The server did not confirm the corrected recipient. Review the current state before retrying.",
        );
      }
      setEditingRecipient(false);
      setCorrectedRecipient("");
      announceRecipientCorrected(contractorId);
      toast.success("Recipient corrected", {
        description:
          "No email was sent. Prepare a new invitation for the corrected address.",
      });
    } catch (error) {
      void refresh();
      throw error;
    } finally {
      setPending(null);
    }
  };

  if (loadError) {
    return (
      <div className="space-y-2">
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
        <Button size="sm" variant="outline" onClick={() => void refresh()}>
          <RefreshCw />
          Try again
        </Button>
      </div>
    );
  }

  if (!overview) {
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading invitation status...
      </p>
    );
  }

  const attempt = overview.attempt;
  const busy = disabled || pending !== null;
  // Blocking facts the server also enforces; showing them avoids an action that
  // can only fail, without becoming a second copy of the server's rules.
  const blocked = overview.account_linked
    ? "This provider already has an account. New-account invitations are blocked; existing-account linking is a separate reviewed path."
    : overview.recipient_account_id
      ? "The recipient already accepted an invitation and holds an account, so a new invitation cannot be sent to it. Bind or link that account in the Provider account panel."
      : !overview.recipient_valid
      ? "The reviewed application snapshot has no usable recipient address, so no invitation can be prepared."
      : !overview.version_current
        ? "A newer application revision exists. Rebind onboarding to the current version before inviting."
        : overview.onboarding_status === "suspended" ||
            overview.onboarding_status === "rejected"
          ? "Invitations are not permitted while onboarding is " +
            overview.onboarding_status +
            "."
          : "";
  // TRACE-163. The server refuses a correction for these same facts; showing them
  // avoids a request that can only fail.
  const corrections = overview.recipient_corrections ?? [];
  const corrected =
    overview.submitted_email !== undefined &&
    overview.submitted_email !== overview.recipient_email;
  const correctable =
    !overview.account_linked &&
    overview.version_current &&
    overview.onboarding_status !== "rejected";
  const correctionBlocked =
    attempt?.live &&
    (attempt.status === "unknown" ||
      attempt.dispatch_state === "started" ||
      attempt.dispatch_state === "unknown")
      ? "The current dispatch result is not reconciled. Reconcile it before correcting the recipient."
      : "";
  const correctionError = recipientEmailError(
    correctedRecipient,
    overview.recipient_email,
  );
  const correctionReady =
    Boolean(normalizeRecipient(correctedRecipient)) && !correctionError;

  return (
    <div className="space-y-4">
      {/* The account binding itself is reported by the TRACE-067 account panel;
          repeating it here would be a second, divergible copy of one fact. Its
          consequence for invitations is still stated in `blocked` below. */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <dl className="grid min-w-0 flex-1 gap-2 text-xs text-muted-foreground sm:grid-cols-2">
            <Fact label="Recipient" value={overview.recipient_email ?? "Not recorded"} />
            {corrected && (
              <Fact label="Submitted by applicant" value={overview.submitted_email ?? "Not recorded"} />
            )}
          </dl>
          {correctable && !editingRecipient && (
            <Button
              size="sm"
              variant="outline"
              disabled={busy || Boolean(correctionBlocked)}
              onClick={openRecipientEditor}
            >
              <Pencil />
              Edit recipient
            </Button>
          )}
        </div>
        {correctable && correctionBlocked && (
          <p className="text-xs leading-5 text-muted-foreground">{correctionBlocked}</p>
        )}
        {editingRecipient && correctable && (
          <div className="space-y-3 rounded-lg border border-border p-3">
            <FormField
              label="Corrected email"
              required
              help="The address the invitation and account linking will use. The applicant's submitted address stays on record."
              error={correctionError || undefined}
            >
              {(control) => (
                <Input
                  {...control}
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={254}
                  value={correctedRecipient}
                  disabled={busy}
                  onChange={(event) => setCorrectedRecipient(event.target.value)}
                />
              )}
            </FormField>
            <div className="flex flex-col gap-3 sm:flex-row">
              <ConfirmAction
                disabled={busy || !correctionReady}
                confirmationTone="commitment"
                requireReason
                reasonLabel="Reason for change"
                reasonHelp="For example, how the applicant confirmed the correct address."
                triggerLabel="Save recipient"
                title="Correct the invitation recipient?"
                entity={
                  (overview.recipient_email ?? "No recipient") +
                  " → " +
                  normalizeRecipient(correctedRecipient)
                }
                consequence={
                  (attempt?.live
                    ? "Revokes the live invitation, which was prepared for the old address. "
                    : "") +
                  "Records the corrected address with your reason; the submitted address stays on record. Invitations and account linking then use the corrected address. No email is sent, and onboarding, the checklist, activation and marketing are unchanged."
                }
                confirmLabel="Save recipient"
                // The server's refusal (stale screen, linked account, unreconciled
                // dispatch) is the operator's next step, so show its own words.
                describeError={(error) =>
                  error instanceof Error ? error.message : undefined
                }
                onConfirm={correctRecipient}
              />
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => setEditingRecipient(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
        {corrections.length > 0 && (
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">
              Recipient corrections ({corrections.length})
            </summary>
            <ul className="mt-2 space-y-2">
              {corrections.map((correction) => (
                <li key={correction.created_at + correction.corrected_email} className="break-words">
                  {(correction.previous_email ?? "No address") + " → " + correction.corrected_email}
                  {" · "}
                  {formatDateTime(correction.created_at)}
                  {" · "}
                  {correction.actor_email ?? "Operator not recorded"}
                  <span className="block">Reason: {correction.reason}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {attempt ? (
        <div className="space-y-3 rounded-lg border border-border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Mail className="h-4 w-4 text-accent" />
            <Badge variant="secondary">
              {attemptLabel[attempt.status] ?? attempt.status}
            </Badge>
            {attempt.expired && attempt.live && (
              <Badge variant="outline">Past expiry</Badge>
            )}
            {attempt.accepted && <Badge variant="outline">Recipient receipt</Badge>}
          </div>
          <dl className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
            <Fact label="Prepared" value={formatDateTime(attempt.created_at)} />
            <Fact label="Expires" value={formatDateTime(attempt.expires_at)} />
            <Fact
              label="Dispatch"
              value={
                attempt.dispatch_state
                  ? dispatchLabel[attempt.dispatch_state] ??
                    attempt.dispatch_state
                  : "Not dispatched"
              }
            />
            <Fact
              label="Auth identity"
              value={attempt.auth_user_id ?? "Not recorded"}
            />
            {attempt.dispatch_recipient && (
              <Fact label="Sent to" value={attempt.dispatch_recipient} />
            )}
            {attempt.dispatch_state === "provider_accepted" && (
              <Fact label="Email link" value={emailLinkValidity(attempt)} />
            )}
            {attempt.refused_account_id && (
              <Fact
                label="Existing account"
                value={attempt.refused_account_id}
              />
            )}
          </dl>

          {attempt.dispatch_state === "failed" &&
            attempt.refusal_code === "email_exists" && (
              <p className="text-xs leading-5 text-muted-foreground">
                Auth refused this invitation because the recipient address
                already holds a confirmed account. Nothing was sent and the
                attempt is closed. Link that account by account ID in the
                Provider account panel; a new invitation to this address would
                be refused again.
              </p>
            )}

          {attempt.live && (
            <div className="flex flex-col gap-3">
              {attempt.status === "prepared" && (
                <ConfirmAction
                  disabled={busy}
                  confirmationTone="commitment"
                  triggerLabel="Send invitation"
                  title="Send this invitation?"
                  entity={businessName + " · " + (overview.recipient_email ?? "")}
                  consequence="Reserves the attempt and asks Auth to invite the reviewed recipient. It is never retried automatically, asserts no mailbox delivery, and grants no vendor access."
                  confirmLabel="Send"
                  onConfirm={() => send(attempt.attempt_id)}
                />
              )}

              {attempt.dispatch_state === "unknown" && (
                <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
                  <p className="text-xs leading-5">
                    The provider result is unknown. Enter the exact Auth user ID
                    for the recipient address. Reconcile if Auth invited that
                    account for this dispatch; record a refusal if the account
                    already existed, confirmed, before it. It cannot be closed
                    simply to release another send.
                  </p>
                  <FormField
                    label="Auth user ID"
                    required
                    help="Read from the Auth provider. The database verifies it against the recorded recipient and the dispatch time."
                    error={
                      authUserId && !uuidPattern.test(authUserId.trim())
                        ? "Enter the exact Auth user ID."
                        : undefined
                    }
                  >
                    {(control) => (
                      <Input
                        {...control}
                        value={authUserId}
                        disabled={busy}
                        onChange={(event) => setAuthUserId(event.target.value)}
                      />
                    )}
                  </FormField>
                  <ConfirmAction
                    disabled={busy || !uuidPattern.test(authUserId.trim())}
                    confirmationTone="commitment"
                    triggerLabel="Reconcile result"
                    title="Reconcile this invitation?"
                    entity={businessName}
                    consequence="Records the verified Auth identity as the provider receipt. The database rejects an identity that does not match the recorded recipient."
                    confirmLabel="Reconcile"
                    onConfirm={() => reconcile(attempt.attempt_id)}
                  />
                  <ConfirmAction
                    disabled={busy || !uuidPattern.test(authUserId.trim())}
                    confirmationTone="commitment"
                    triggerLabel="Record Auth refusal"
                    title="Record this invitation as refused by Auth?"
                    entity={businessName}
                    consequence="Closes the attempt as failed. The database accepts only an account that held the recipient address, confirmed, before this dispatch and was not invited after it. Links no account and grants no vendor access."
                    confirmLabel="Record refusal"
                    onConfirm={() => refuse(attempt.attempt_id)}
                  />
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row">
                <ConfirmAction
                  disabled={busy}
                  requireReason
                  triggerLabel="Revoke invitation"
                  title="Revoke this invitation?"
                  entity={businessName}
                  consequence="Closes the attempt with your reason. The recipient can no longer accept it. Reconciled results only."
                  confirmLabel="Revoke"
                  onConfirm={close(attempt.attempt_id, "revoked")}
                />
                {attempt.expired && (
                  <ConfirmAction
                    disabled={busy}
                    requireReason
                    triggerLabel="Record expiry"
                    title="Record this invitation as expired?"
                    entity={businessName}
                    consequence="Closes the attempt with your reason once its operator-entered expiry has passed."
                    confirmLabel="Record expiry"
                    onConfirm={close(attempt.attempt_id, "expired")}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm leading-6 text-muted-foreground">
          No invitation has been prepared for this provider.
        </p>
      )}

      {blocked ? (
        <p className="text-sm leading-6 text-muted-foreground">{blocked}</p>
      ) : (
        !attempt?.live && (
          <div className="space-y-3 border-t border-border pt-4">
            <FormField
              label="Invitation expiry"
              required
              help={`Defaults to ${INVITATION_DEFAULT_EXPIRY_DAYS} days from now. The invitation email's link works until this expiry; a sent invitation shows its own link's validity.`}
              error={expiryError || undefined}
            >
              {(control) => (
                <Input
                  {...control}
                  type="datetime-local"
                  value={expiry}
                  disabled={busy}
                  onChange={(event) => setExpiry(event.target.value)}
                />
              )}
            </FormField>
            <p className="text-xs leading-5 text-muted-foreground">
              Preparing records the attempt only. No email, account, vendor
              access or public listing is created.
            </p>
            <ConfirmAction
              disabled={busy || !expiryIso || Boolean(expiryError)}
              confirmationTone="commitment"
              triggerLabel="Prepare invitation"
              title="Prepare this invitation?"
              entity={
                businessName +
                (expiryIso ? " · expires " + formatDateTime(expiryIso) : "")
              }
              consequence="Records one invitation attempt against the reviewed application snapshot, using the expiry you entered. Nothing is sent and no vendor access is granted."
              confirmLabel="Prepare"
              onConfirm={prepare}
            />
          </div>
        )
      )}

      {overview.prior_attempts.length > 0 && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">
            Earlier attempts ({overview.prior_attempts.length})
          </summary>
          <ul className="mt-2 space-y-1">
            {overview.prior_attempts.map((prior) => (
              <li key={prior.attempt_id}>
                {attemptLabel[prior.status] ?? prior.status} ·{" "}
                {formatDateTime(prior.created_at)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

// DEC-2026-029 / TRACE-107. An email sent with a stored invitation key links to
// /invitation/open, valid until the invitation expires. One sent without a key (by a
// vendor-invite that predates TRACE-107) carries the Auth link, which lapses 24 hours
// after dispatch.
function emailLinkValidity(attempt: Attempt) {
  if (attempt.open_link) {
    return "Valid until the invitation expires (" + formatDateTime(attempt.expires_at) + ")";
  }
  if (!attempt.dispatched_at) return `Auth link, valid ${AUTH_INVITATION_LINK_HOURS} hours after sending`;
  const lapses = new Date(
    new Date(attempt.dispatched_at).getTime() + AUTH_INVITATION_LINK_HOURS * 3_600_000,
  );
  const earlier = lapses.getTime() < new Date(attempt.expires_at).getTime();
  return (
    `Auth link, valid ${AUTH_INVITATION_LINK_HOURS} hours: ` +
    (lapses.getTime() <= Date.now() ? "lapsed " : "lapses ") +
    formatDateTime(lapses.toISOString()) +
    (earlier ? ", before the invitation expires" : "")
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt>{label}</dt>
      <dd className="mt-0.5 break-words font-medium text-foreground">{value}</dd>
    </div>
  );
}
