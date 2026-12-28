"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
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
import { createClient } from "@/lib/supabase/client";

export default function VendorLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  // TRACE-219: one persistent message in the form, never the auth provider's own wording.
  const [feedback, setFeedback] = useState("");
  const { signIn, signOut } = useAuth();
  const router = useRouter();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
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

      const supabase = createClient();
      const { data: userResult, error: userError } = await supabase.auth.getUser();
      if (userError || !userResult.user) {
        throw userError ?? new Error("Unable to verify your account.");
      }

      let roles: string[];
      try {
        roles = await fetchRoles(userResult.user.id);
      } catch {
        await signOut();
        setFeedback("We couldn’t verify vendor access. Please try again or contact Mercurius support.");
        return;
      }

      const requestedDestination = new URLSearchParams(
        window.location.search,
      ).get("redirect");
      const destination = postLoginPathForRoles(
        roles,
        requestedDestination,
      );

      if (!roles.includes("vendor")) {
        toast.info("This account does not have vendor access", {
          description: destination.startsWith("/admin")
            ? "We’ll take you to your admin portal instead."
            : destination.startsWith("/dashboard")
              ? "We’ll take you to your homeowner dashboard instead."
              : "We’ll continue to your requested page instead.",
        });
      }

      router.replace(destination);
      router.refresh();
    } catch {
      setFeedback("We couldn’t finish signing you in. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthEntryShell
      audience="vendor"
      panelHeading="Work that fits your business."
      panelLead="Manage your profile, opportunities and upcoming work in one place."
    >
      <AuthEyebrow>Vendor portal</AuthEyebrow>
      <AuthHeading>Vendor sign in.</AuthHeading>
      <AuthLead>Access your vendor portal and manage your business.</AuthLead>
      {feedback && <AuthFeedback id="vendor-login-feedback">{feedback}</AuthFeedback>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" aria-describedby={feedback ? "vendor-login-feedback" : undefined}>
        <div className="space-y-2">
          <Label htmlFor="vendor-email">Email address</Label>
          <Input id="vendor-email" type="email" inputMode="email" autoComplete="email" placeholder="you@yourbusiness.com" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={isLoading} className="h-12 bg-background" />
        </div>
        <div>
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="vendor-password">Password</Label>
            <Link href="/forgot-password?for=vendor" className={`${authLinkClass} text-xs`}>Forgot password?</Link>
          </div>
          <AuthPasswordInput
            id="vendor-password"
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

      <div className="mt-5 border-b border-border pb-1">
        <p className="text-sm font-semibold text-foreground">Not yet a vendor?</p>
        <p className="mt-1 text-sm text-muted-foreground">Vendor accounts are created after approval. Apply and our team will help you get set up.</p>
        <Link href="/vendors/apply" className={`${authLinkClass} gap-1 text-sm`}>Apply to become a vendor <ArrowRight aria-hidden="true" className="size-3.5" /></Link>
      </div>
      <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
        Looking for homeowner access?
        <Link href="/login" className={authLinkClass}>Homeowner sign in</Link>
      </p>
    </AuthEntryShell>
  );
}
