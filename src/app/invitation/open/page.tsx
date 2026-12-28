"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CircleAlert, LoaderCircle, LockKeyhole } from "lucide-react";
import {
  AuthEyebrow,
  AuthFeedback,
  AuthHeading,
  AuthLead,
  AuthStatusIcon,
  AuthTaskShell,
} from "@/components/auth/AuthenticationShell";
import { Button, buttonVariants } from "@/components/ui/button";
import { parseInvitationOpenRequest, type InvitationOpenRequest } from "@/lib/invitationOpenLink";
import { cn } from "@/lib/utils";

const inlineLink = "font-medium text-commitment underline underline-offset-4";

// DEC-2026-029 follow-up: the landing page for the link in a provider invitation email.
// Loading it spends nothing, so a mail scanner that opens the link cannot use it up; the
// Continue button asks the server for a fresh sign-in and moves on to the password step.
export default function InvitationOpenPage() {
  const [open, setOpen] = useState<InvitationOpenRequest | null>(null);
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState(false);
  const inFlight = useRef(false);
  const unavailableHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const timer = window.setTimeout(() => {
      setOpen(
        parseInvitationOpenRequest({
          invitation: params.get("invitation") ?? undefined,
          kind: params.get("kind") ?? undefined,
          key: params.get("key") ?? undefined,
        }),
      );
      setChecked(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // A refused link replaces the Continue step; move focus to what replaced it.
  useEffect(() => {
    if (invalid) unavailableHeading.current?.focus();
  }, [invalid]);

  async function continueToPassword() {
    if (!open || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/invitations/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invitation: open.attempt,
          kind: open.source === "existing_provider" ? "existing_provider" : undefined,
          key: open.key,
        }),
      });
      const result = (await response.json().catch(() => ({}))) as { redirect?: unknown; error?: unknown };
      if (response.ok && typeof result.redirect === "string" && result.redirect.startsWith("/set-password?")) {
        window.location.assign(result.redirect);
        return;
      }
      if (response.status === 410) setInvalid(true);
      else setError(typeof result.error === "string" ? result.error : "Please try again in a few minutes.");
    } catch {
      setError("We couldn't reach Mercurius. Check your connection and try again.");
    }
    inFlight.current = false;
    setPending(false);
  }

  if (!checked) {
    return (
      <AuthTaskShell>
        <section role="status" aria-labelledby="invitation-open-title">
          <AuthStatusIcon><LoaderCircle className="animate-spin motion-reduce:animate-none" /></AuthStatusIcon>
          <AuthEyebrow>Provider account</AuthEyebrow>
          <AuthHeading id="invitation-open-title">Checking your invitation.</AuthHeading>
          <AuthLead>Please wait while we check your link.</AuthLead>
        </section>
      </AuthTaskShell>
    );
  }

  // TRACE-219: an incomplete link and one the server refuses read the same.
  if (!open || invalid) {
    return (
      <AuthTaskShell>
        <section aria-labelledby="invitation-open-title">
          <AuthStatusIcon tone="danger"><CircleAlert /></AuthStatusIcon>
          <AuthEyebrow>Provider account</AuthEyebrow>
          <AuthHeading id="invitation-open-title" ref={unavailableHeading} tabIndex={-1}>This invitation link is unavailable.</AuthHeading>
          <AuthLead role="alert">The link may be incomplete, expired or already used. Contact Mercurius for help with the invitation.</AuthLead>
          <Link href="/contact" className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "mt-6 w-full")}>
            Contact Mercurius <ArrowRight aria-hidden="true" />
          </Link>
          <p className="mt-4 text-xs text-muted-foreground">
            You can also email{" "}
            <a className={inlineLink} href="mailto:hello@mercuriusmarketplace.com">hello@mercuriusmarketplace.com</a>{" "}
            or call <a className={inlineLink} href="tel:+12393393895">239-339-3895</a>.
          </p>
        </section>
      </AuthTaskShell>
    );
  }

  const existing = open.source === "existing_provider";
  return (
    <AuthTaskShell>
      <section aria-labelledby="invitation-open-title">
        <AuthStatusIcon><LockKeyhole /></AuthStatusIcon>
        <AuthEyebrow>Provider account</AuthEyebrow>
        <AuthHeading id="invitation-open-title">
          {existing ? "Confirm access to your business profile." : "Set up your provider account."}
        </AuthHeading>
        <AuthLead>
          {existing
            ? "Continue to choose a password. Then you can confirm that you manage this business and set up its existing Mercurius profile. Managing your business profile is separate from compliance review."
            : "Continue to choose a password. Then you can accept your invitation and continue onboarding with Mercurius."}
        </AuthLead>
        <AuthLead>This link works until your invitation expires.</AuthLead>
        {error && <AuthFeedback>{error}</AuthFeedback>}
        <Button
          variant="commitment"
          size="lg"
          className="mt-6 w-full"
          loading={pending}
          disabled={pending}
          onClick={() => void continueToPassword()}
        >
          {pending ? "Opening your invitation…" : <>Continue <ArrowRight aria-hidden="true" /></>}
        </Button>
        <p className="mt-4 text-xs text-muted-foreground">
          Need help? <Link href="/contact" className={cn(inlineLink, "inline-flex min-h-11 items-center")}>Contact Mercurius</Link>.
        </p>
      </section>
    </AuthTaskShell>
  );
}
