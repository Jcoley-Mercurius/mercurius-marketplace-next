"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import {
  AuthEyebrow,
  AuthFeedback,
  AuthHeading,
  AuthLead,
  AuthStatusIcon,
  AuthTaskShell,
  authLinkClass,
} from "@/components/auth/AuthenticationShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type ResetAudience = "homeowner" | "vendor";

// TRACE-105: vendors reach this page from the vendor sign-in and from expired
// provider links, so the page names the portal they will return to.
const audienceCopy = {
  homeowner: {
    eyebrow: "Homeowner account",
    lead: "Enter the email you use for your account.",
    signIn: "/login",
    back: "Back to homeowner sign in",
    placeholder: "you@example.com",
  },
  vendor: {
    eyebrow: "Vendor portal",
    lead: "Enter the email you use for your vendor account.",
    signIn: "/login/vendor",
    back: "Back to vendor sign in",
    placeholder: "you@yourbusiness.com",
  },
} as const;

export function ForgotPasswordForm({ audience }: { audience: ResetAudience }) {
  const copy = audienceCopy[audience];
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  // TRACE-220: one persistent message in the form, never the auth provider's own wording.
  const [feedback, setFeedback] = useState("");
  const sentHeading = useRef<HTMLHeadingElement>(null);
  const { resetPassword } = useAuth();

  useEffect(() => {
    if (sent) sentHeading.current?.focus();
  }, [sent]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback("");
    const normalizedEmail = email.trim();

    if (!normalizedEmail) {
      setFeedback("Enter your email address.");
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await resetPassword(normalizedEmail);

      if (error) {
        setFeedback("We couldn’t send your request. Please wait a few minutes and try again.");
        return;
      }

      setEmail(normalizedEmail);
      setSent(true);
    } catch {
      setFeedback("We couldn’t send your request. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  // The result says the same thing for every address and does not repeat the one entered.
  if (sent) {
    return (
      <AuthTaskShell>
        <section aria-labelledby="reset-sent-heading" role="status">
          <AuthStatusIcon><Mail /></AuthStatusIcon>
          <AuthEyebrow>Account access</AuthEyebrow>
          <AuthHeading id="reset-sent-heading" ref={sentHeading} tabIndex={-1}>Check your email.</AuthHeading>
          <AuthLead>If your reset request is eligible, look for an email with instructions. Didn’t receive it? Check spam or return to sign in.</AuthLead>
          <Link href={copy.signIn} className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "mt-6 w-full")}>
            Back to sign in <ArrowRight aria-hidden="true" />
          </Link>
        </section>
      </AuthTaskShell>
    );
  }

  return (
    <AuthTaskShell>
      <AuthStatusIcon><LockKeyhole /></AuthStatusIcon>
      <AuthEyebrow>{copy.eyebrow}</AuthEyebrow>
      <AuthHeading>Reset your password.</AuthHeading>
      <AuthLead>{copy.lead}</AuthLead>
      {feedback && <AuthFeedback id="reset-feedback">{feedback}</AuthFeedback>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" aria-describedby={feedback ? "reset-feedback" : undefined}>
        <div className="space-y-2">
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={copy.placeholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={isLoading}
            className="h-12 bg-background"
          />
        </div>
        <Button type="submit" variant="commitment" size="lg" className="w-full" loading={isLoading}>
          {isLoading ? "Sending…" : <>Send reset link <ArrowRight aria-hidden="true" /></>}
        </Button>
      </form>

      <p className="mt-2 text-sm">
        <Link href={copy.signIn} className={authLinkClass}>{copy.back}</Link>
      </p>
    </AuthTaskShell>
  );
}
