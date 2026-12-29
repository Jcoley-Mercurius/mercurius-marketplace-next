"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import {
  AuthEntryShell,
  AuthEyebrow,
  AuthFeedback,
  AuthFieldError,
  AuthHeading,
  AuthLead,
  AuthPasswordInput,
  AuthStatusIcon,
  AuthTaskShell,
  authLinkClass,
} from "@/components/auth/AuthenticationShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestContinuationPath } from "@/lib/auth/continuation";
import { cn } from "@/lib/utils";
import { EARLY_ACCESS_EMAIL_KEY, isExistingAccountSignUpError } from "@/lib/earlyAccessExperience";

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { signUp } = useAuth();
  const [continuation, setContinuation] = useState<"/request" | null>(null);
  const [sent, setSent] = useState(false);
  // TRACE-220: feedback stays in the form. The password rule is the one this page already
  // enforced; it now shows beside the field instead of in a toast.
  const [feedback, setFeedback] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const sentHeading = useRef<HTMLHeadingElement>(null);
  const loginPath = continuation ? `/login?redirect=${encodeURIComponent(continuation)}` : "/login";

  useEffect(() => {
    // Read after mount so the server and client render the same link.
    const params = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setContinuation(requestContinuationPath(params.get("redirect")));
    // TRACE-103: the address just joined in this tab, passed without putting it in a URL.
    if (params.get("from") === "early-access") {
      try {
        const joined = window.sessionStorage.getItem(EARLY_ACCESS_EMAIL_KEY);
        if (joined) setEmail(joined);
      } catch { /* The field stays empty. */ }
    }
  }, []);

  useEffect(() => { if (sent) sentHeading.current?.focus(); }, [sent]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback("");
    setPasswordError(false);
    if (password.length < 8) {
      setPasswordError(true);
      setFeedback("Check the highlighted field.");
      return;
    }

    setIsLoading(true);
    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      const { error } = await signUp(email.trim(), password, fullName);
      // TRACE-103: new and existing addresses get the same answer, so this public step
      // never reveals whether an account exists. Other errors (such as a weak password) show.
      if (error && !isExistingAccountSignUpError(error as { code?: unknown; message?: unknown })) {
        if ((error as { code?: unknown }).code === "weak_password") {
          setPasswordError(true);
          setFeedback("Choose a stronger password, then try again.");
        } else {
          setFeedback("We couldn’t create your account. Check your details and try again.");
        }
        return;
      }
      try { window.sessionStorage.removeItem(EARLY_ACCESS_EMAIL_KEY); } catch { /* Nothing to clear. */ }
      setSent(true);
    } catch {
      setFeedback("We couldn’t create your account. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  // The result is a secure-task view: one bounded column, no photograph.
  if (sent) {
    return (
      <AuthTaskShell>
        <section aria-labelledby="register-sent-heading" role="status">
          <AuthStatusIcon><Mail /></AuthStatusIcon>
          <AuthEyebrow>Homeowner account</AuthEyebrow>
          <AuthHeading id="register-sent-heading" ref={sentHeading} tabIndex={-1}>Check your email.</AuthHeading>
          <AuthLead>If this email address can be used for a new account, look for a verification link. Open it to verify your email, then sign in to see your early-access status.</AuthLead>
          <AuthLead>Your account isn’t active until the email is verified.</AuthLead>
          <Link href={loginPath} className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "mt-6 w-full")}>
            Go to sign in <ArrowRight aria-hidden="true" />
          </Link>
          <p className="mt-4 text-xs text-muted-foreground">Didn’t receive an email? Check your spam folder, or sign in if you already have an account.</p>
        </section>
      </AuthTaskShell>
    );
  }

  return (
    <AuthEntryShell
      audience="homeowner"
      panelHeading="A better way to care for your home."
      panelLead="Discover local services and prepare your account."
    >
      <AuthEyebrow>Homeowner account</AuthEyebrow>
      <AuthHeading>Create your homeowner account.</AuthHeading>
      <AuthLead>Keep your account ready and see your early-access status. Booking opens by invitation.</AuthLead>
      <AuthLead>Creating an account doesn’t book a service or guarantee an invitation.</AuthLead>
      {feedback && <AuthFeedback id="register-feedback">{feedback}</AuthFeedback>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" aria-describedby={feedback ? "register-feedback" : undefined}>
        <div className="grid gap-4 min-[360px]:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="firstName">First name</Label>
            <Input id="firstName" autoComplete="given-name" placeholder="First name" required disabled={isLoading} className="h-12 bg-background" value={firstName} onChange={(event) => setFirstName(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName">Last name</Label>
            <Input id="lastName" autoComplete="family-name" placeholder="Last name" required disabled={isLoading} className="h-12 bg-background" value={lastName} onChange={(event) => setLastName(event.target.value)} />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email address</Label>
          <Input id="email" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" required disabled={isLoading} className="h-12 bg-background" value={email} onChange={(event) => setEmail(event.target.value)} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <AuthPasswordInput
            id="password"
            autoComplete="new-password"
            placeholder="Create a password"
            required
            disabled={isLoading}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              // The message above points at this field, so it goes when the field is corrected.
              if (passwordError) { setPasswordError(false); setFeedback(""); }
            }}
            aria-invalid={passwordError || undefined}
            aria-describedby="password-help"
            visible={showPassword}
            onToggle={() => setShowPassword((visible) => !visible)}
          />
          {passwordError
            ? <AuthFieldError id="password-help">Use at least 8 characters.</AuthFieldError>
            : <p id="password-help" className="text-xs text-muted-foreground">Use at least 8 characters.</p>}
        </div>

        <Button type="submit" variant="commitment" size="lg" className="w-full" loading={isLoading}>
          {isLoading ? "Creating account…" : <>Create homeowner account <ArrowRight aria-hidden="true" /></>}
        </Button>

        <p className="text-xs text-muted-foreground">
          By creating an account, you agree to our <Link href="/terms" className="font-medium text-commitment underline underline-offset-4">Terms of Service</Link>{" "}
          and <Link href="/privacy" className="font-medium text-commitment underline underline-offset-4">Privacy Policy</Link>.
        </p>
      </form>

      <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
        Already have an account?
        <Link href={loginPath} className={authLinkClass}>Sign in</Link>
      </p>
      <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
        Not ready for an account?
        <Link href="/early-access" className={authLinkClass}>Join early access without one</Link>
      </p>
    </AuthEntryShell>
  );
}
