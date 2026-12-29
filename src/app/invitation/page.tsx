"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CircleAlert, CircleCheck, LoaderCircle, LockKeyhole } from "lucide-react";
import {
  AuthEyebrow,
  AuthHeading,
  AuthLead,
  AuthStatusIcon,
  AuthTaskShell,
  authLinkClass,
} from "@/components/auth/AuthenticationShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";

const inlineLink = "font-medium text-commitment underline underline-offset-4";
const primaryLink = cn(buttonVariants({ variant: "commitment", size: "lg" }), "mt-6 w-full");

export default function InvitationPage() {
  const { user, loading } = useAuth();
  const [attempt, setAttempt] = useState<string | null>(null);
  // TRACE-105: access to an existing business profile, not an application invitation.
  const [existing, setExisting] = useState(false);
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const stateHeading = useRef<HTMLHeadingElement>(null);
  const returning = useRef(false);
  // The accepted and refused results replace the Accept step, and "Try again" brings that
  // step back; each change removes the pressed button, so move focus to the new heading.
  useEffect(() => {
    if (accepted || error || returning.current) stateHeading.current?.focus();
    returning.current = false;
  }, [accepted, error]);
  function tryAgain() {
    returning.current = true;
    setError("");
  }
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("attempt");
    const timer = window.setTimeout(() => {
      setExisting(params.get("kind") === "existing_provider");
      setAttempt(
        id &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            id,
          )
          ? id
          : null,
      );
      setChecked(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  async function accept() {
    if (!attempt || !user || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      const result = await createClient().functions.invoke("vendor-invite", {
        body: existing
          ? { action: "accept", source: "existing_provider", attempt_id: attempt }
          : { action: "accept", attempt_id: attempt },
      });
      if (result.error || result.data?.status !== "accepted") throw new Error();
      setAccepted(true);
    } catch {
      setError(
        existing
          ? "Your access could not be confirmed. Check that you signed in with the email address that received this invitation. If the invitation expired, contact Mercurius at hello@mercuriusmarketplace.com for a new one."
          : "Your invitation could not be accepted. Check that you signed in with the invited email address. If the link expired or your application changed, contact Mercurius for review.",
      );
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }
  if (loading || !checked) {
    return (
      <AuthTaskShell>
        <section role="status" aria-labelledby="invitation-title">
          <AuthStatusIcon><LoaderCircle className="animate-spin motion-reduce:animate-none" /></AuthStatusIcon>
          <AuthEyebrow>Provider account</AuthEyebrow>
          <AuthHeading id="invitation-title">Checking your invitation.</AuthHeading>
          <AuthLead>Please wait while we check your link.</AuthLead>
        </section>
      </AuthTaskShell>
    );
  }

  if (!attempt) {
    return (
      <AuthTaskShell>
        <section aria-labelledby="invitation-title">
          <AuthStatusIcon tone="danger"><CircleAlert /></AuthStatusIcon>
          <AuthEyebrow>Provider account</AuthEyebrow>
          <AuthHeading id="invitation-title">This invitation link is unavailable.</AuthHeading>
          <AuthLead role="alert">The link may be incomplete, expired or already used. Contact Mercurius for help with the invitation.</AuthLead>
          <Link href="/contact" className={primaryLink}>Contact Mercurius <ArrowRight aria-hidden="true" /></Link>
        </section>
      </AuthTaskShell>
    );
  }

  if (accepted) {
    return (
      <AuthTaskShell>
        <section role="status" aria-labelledby="invitation-title">
          <AuthStatusIcon><CircleCheck /></AuthStatusIcon>
          <AuthEyebrow>Provider account</AuthEyebrow>
          <AuthHeading id="invitation-title" ref={stateHeading} tabIndex={-1}>Invitation accepted.</AuthHeading>
          <AuthLead>
            {existing
              ? "Your acceptance has been recorded. Mercurius will confirm the connection to your business profile, then you can sign in to set it up. Profile setup is separate from compliance approval and does not list your business or make it eligible for work."
              : "Your acceptance has been recorded. Provider access and activation still require a separate onboarding review."}
          </AuthLead>
          <Link href="/" className={primaryLink}>Return to Mercurius <ArrowRight aria-hidden="true" /></Link>
        </section>
      </AuthTaskShell>
    );
  }

  if (!user) {
    return (
      <AuthTaskShell>
        <section aria-labelledby="invitation-title">
          <AuthStatusIcon><LockKeyhole /></AuthStatusIcon>
          <AuthEyebrow>Provider account</AuthEyebrow>
          <AuthHeading id="invitation-title">Sign in to continue.</AuthHeading>
          <AuthLead>Sign in with the email address that received this invitation.</AuthLead>
          <Link
            href={`/login/vendor?redirect=${encodeURIComponent(`/invitation?attempt=${attempt}${existing ? "&kind=existing_provider" : ""}`)}`}
            className={primaryLink}
          >
            Continue to sign in <ArrowRight aria-hidden="true" />
          </Link>
        </section>
      </AuthTaskShell>
    );
  }

  // The refusal says the same thing whatever the reason, as before: the server's answer
  // is not shown. The person can try again or contact Mercurius.
  if (error) {
    return (
      <AuthTaskShell>
        <section aria-labelledby="invitation-title">
          <AuthStatusIcon tone="danger"><CircleAlert /></AuthStatusIcon>
          <AuthEyebrow>Provider account</AuthEyebrow>
          <AuthHeading id="invitation-title" ref={stateHeading} tabIndex={-1}>We couldn’t confirm this invitation.</AuthHeading>
          <AuthLead role="alert">{error}</AuthLead>
          <Link href="/contact" className={primaryLink}>Contact Mercurius <ArrowRight aria-hidden="true" /></Link>
          <p className="mt-2 text-sm">
            <button type="button" className={authLinkClass} onClick={tryAgain}>Try again</button>
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            You can also email{" "}
            <a className={inlineLink} href="mailto:hello@mercuriusmarketplace.com">hello@mercuriusmarketplace.com</a>.
          </p>
        </section>
      </AuthTaskShell>
    );
  }

  return (
    <AuthTaskShell>
      <section aria-labelledby="invitation-title">
        <AuthStatusIcon><LockKeyhole /></AuthStatusIcon>
        <AuthEyebrow>Provider account</AuthEyebrow>
        <AuthHeading id="invitation-title" ref={stateHeading} tabIndex={-1}>
          {existing ? "Confirm your business access." : "Accept your provider invitation."}
        </AuthHeading>
        <AuthLead>
          {existing
            ? "Accept to confirm that you manage this business and want access to its existing Mercurius profile. This records your acceptance; it does not approve your business, list it publicly or make it eligible for work."
            : "Accept this invitation to continue onboarding with Mercurius. This records your acceptance; it does not approve your application or activate your provider account."}
        </AuthLead>
        <Button
          variant="commitment"
          size="lg"
          className="mt-6 w-full"
          loading={pending}
          disabled={pending}
          onClick={() => void accept()}
        >
          {pending ? "Recording acceptance…" : <>Accept invitation <ArrowRight aria-hidden="true" /></>}
        </Button>
      </section>
    </AuthTaskShell>
  );
}
