"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import {
  AuthEntryShell,
  AuthEyebrow,
  AuthFeedback,
  AuthHeading,
  AuthLead,
  AuthPasswordInput,
  authLinkClass,
} from "@/components/auth/AuthenticationShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  fetchRoles,
  postLoginPathForRoles,
} from "@/lib/auth/roles";
import { requestContinuationPath } from "@/lib/auth/continuation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  // TRACE-220: one persistent message in the form. It never repeats the auth provider's
  // own wording, so it says nothing about whether an account exists or is verified.
  const [feedback, setFeedback] = useState("");
  const { signIn } = useAuth();
  const router = useRouter();
  const [continuation, setContinuation] = useState<"/request" | null>(null);

  useEffect(() => {
    // Read after mount so the server and client render the same link.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setContinuation(requestContinuationPath(new URLSearchParams(window.location.search).get("redirect")));
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback("");

    if (!email.trim() || !password) {
      setFeedback("Enter your email and password.");
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await signIn(email.trim(), password);

      if (error) {
        setFeedback("Unable to sign in. Check your email and password and try again.");
        return;
      }

      const searchParams = new URLSearchParams(window.location.search);
      const requestedDestination = searchParams.get("redirect");
      const supabase = createClient();
      const { data: userResult, error: userError } =
        await supabase.auth.getUser();
      if (userError || !userResult.user) {
        throw userError ?? new Error("Unable to verify your account.");
      }

      const roles = await fetchRoles(userResult.user.id);
      const destination = postLoginPathForRoles(
        roles,
        requestedDestination,
      );

      router.replace(destination);
      router.refresh();
    } catch {
      setFeedback("We couldn’t finish signing you in. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthEntryShell
      audience="homeowner"
      panelHeading="Home care, in one place."
      panelLead="Explore services and keep your home-service details organized."
    >
      <AuthEyebrow>Homeowner account</AuthEyebrow>
      <AuthHeading>Welcome back.</AuthHeading>
      <AuthLead>Sign in to manage your Mercurius account.</AuthLead>
      {feedback && <AuthFeedback id="login-feedback">{feedback}</AuthFeedback>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" aria-describedby={feedback ? "login-feedback" : undefined}>
        <div className="space-y-2">
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={isLoading}
            className="h-12 bg-background"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="password">Password</Label>
            <Link href="/forgot-password" className={`${authLinkClass} text-xs`}>
              Forgot password?
            </Link>
          </div>
          <AuthPasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            disabled={isLoading}
            visible={showPassword}
            onToggle={() => setShowPassword((visible) => !visible)}
          />
        </div>

        <Button type="submit" variant="commitment" size="lg" className="w-full" loading={isLoading}>
          {isLoading ? "Signing in…" : <>Sign in <ArrowRight aria-hidden="true" /></>}
        </Button>
      </form>

      <p className="mt-4 flex flex-wrap items-center gap-x-1.5 border-b border-border text-sm text-muted-foreground">
        New to Mercurius?
        <Link
          href={continuation ? `/register?redirect=${encodeURIComponent(continuation)}` : "/register"}
          className={authLinkClass}
        >
          Create an account
        </Link>
      </p>
      <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
        Are you a service provider?
        <Link href="/login/vendor" className={authLinkClass}>Vendor sign in</Link>
      </p>
    </AuthEntryShell>
  );
}
