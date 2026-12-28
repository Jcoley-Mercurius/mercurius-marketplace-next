"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleAlert, CircleCheck, LoaderCircle, LockKeyhole } from "lucide-react";
import {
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
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { fetchRoles, postLoginPathForRoles } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/client";

const PASSWORD_SET_BY_USER_KEY = "password_set_by_user";

type RecoveryResult = {
  sessionReady: boolean;
  errorMessage: string | null;
};

type PageState = "checking" | "ready" | "invalid" | "success";

// TRACE-219: what the form says. The rules are the ones this page already enforced
// (8 characters, both entries equal); the auth provider's own wording is not shown.
type FieldError = { field: "password" | "confirm"; message: string };

function saveFailureMessage(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  if (code === "weak_password") return "Choose a stronger password, then try again.";
  if (code === "same_password") return "Choose a password you haven’t used for this account.";
  return "We couldn’t set your password. Please try again, or request a new link.";
}

// Single-use link credentials this page verifies. `magiclink` is the fresh sign-in that
// /api/invitations/open mints for a provider invitation (DEC-2026-029 follow-up).
function linkType(type: string | null): "recovery" | "invite" | "magiclink" | null {
  return type === "recovery" || type === "invite" || type === "magiclink" ? type : null;
}

// React Strict Mode may initialize the page twice in development. Sharing an
// in-flight exchange prevents a one-time PKCE code from being consumed twice.
let pendingRecoveryExchange: Promise<RecoveryResult> | null = null;

export default function SetPasswordPage() {
  const router = useRouter();
  const [pageState, setPageState] = useState<PageState>("checking");
  const [accountEmail, setAccountEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [fieldError, setFieldError] = useState<FieldError | null>(null);
  const [feedback, setFeedback] = useState("");
  const [resetHref, setResetHref] = useState("/forgot-password");
  const [signInHref, setSignInHref] = useState("/login");
  const stateHeading = useRef<HTMLHeadingElement>(null);

  // Each state replaces the last; move focus to its heading so it is read out.
  useEffect(() => {
    if (pageState !== "checking") stateHeading.current?.focus();
  }, [pageState]);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    const url = new URL(window.location.href);
    // A provider invitation link sends an expired recipient to the vendor reset page.
    const providerLink = url.searchParams.has("invitation");
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
    const authError =
      url.searchParams.get("error_description") ??
      hashParams.get("error_description") ??
      url.searchParams.get("error") ??
      hashParams.get("error");

    const code = url.searchParams.get("code");
    const tokenHash = url.searchParams.get("token_hash");
    const type = url.searchParams.get("type");
    const accessToken = hashParams.get("access_token");
    const refreshToken = hashParams.get("refresh_token");
    // TRACE-105: a link credential decides the account. A session already in this
    // browser (another signed-in account) must not stand in for it.
    const hasLinkCredential = Boolean(
      code ||
        (tokenHash && linkType(type)) ||
        (accessToken && refreshToken),
    );

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active || !session || authError || hasLinkCredential) return;
      setAccountEmail(session.user.email ?? "");
      setPageState("ready");
    });

    async function initializeRecoverySession() {
      try {
        // Keep state changes asynchronous relative to effect setup.
        await Promise.resolve();
        if (active && providerLink) {
          setResetHref("/forgot-password?for=vendor");
          setSignInHref("/login/vendor");
        }
        if (authError) {
          if (!active) return;
          setPageState("invalid");
          clearRecoveryCredentials();
          return;
        }

        const { data: existing } = await supabase.auth.getSession();
        // Without a link credential, a signed-in account changes its own password.
        if (existing.session && !hasLinkCredential) {
          if (!active) return;
          setAccountEmail(existing.session.user.email ?? "");
          setPageState("ready");
          return;
        }
        const priorUserId = existing.session?.user.id ?? null;

        let exchange: Promise<RecoveryResult> | null = null;

        if (code) {
          exchange = runRecoveryExchange(async () => {
            const { data, error } =
              await supabase.auth.exchangeCodeForSession(code);
            return {
              sessionReady: Boolean(data.session),
              errorMessage: error?.message ?? null,
            };
          });
        } else if (tokenHash && linkType(type)) {
          const otpType = linkType(type)!;
          exchange = runRecoveryExchange(async () => {
            const { data, error } = await supabase.auth.verifyOtp({
              token_hash: tokenHash,
              type: otpType,
            });
            return {
              sessionReady: Boolean(data.session),
              errorMessage: error?.message ?? null,
            };
          });
        } else if (accessToken && refreshToken) {
          exchange = runRecoveryExchange(async () => {
            const { data, error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            return {
              sessionReady: Boolean(data.session),
              errorMessage: error?.message ?? null,
            };
          });
        }

        if (exchange) {
          const result = await exchange;
          clearRecoveryCredentials();
          if (!active) return;

          // Another Supabase client instance may have completed the exchange; either
          // way the session must now belong to a new sign-in, not the prior account.
          const { data: current } = await supabase.auth.getSession();
          if (!active) return;
          const linked = current.session;
          if (
            linked &&
            (result.sessionReady || linked.user.id !== priorUserId)
          ) {
            setAccountEmail(linked.user.email ?? "");
            setPageState("ready");
            return;
          }
          setPageState("invalid");
          return;
        }

        if (!active) return;
        setPageState("invalid");
      } catch {
        if (!active) return;
        setPageState("invalid");
      }
    }

    void initializeRecoverySession();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldError(null);
    setFeedback("");

    if (password.length < 8) {
      setFieldError({ field: "password", message: "Use at least 8 characters." });
      document.getElementById("password")?.focus();
      return;
    }

    if (password !== confirmPassword) {
      setFieldError({ field: "confirm", message: "Passwords do not match." });
      document.getElementById("confirm-password")?.focus();
      return;
    }

    setIsSaving(true);
    const supabase = createClient();

    try {
      const { data, error } = await supabase.auth.updateUser({
        password,
        data: { [PASSWORD_SET_BY_USER_KEY]: true },
      });

      if (error) {
        setFeedback(saveFailureMessage(error));
        return;
      }

      if (!data.user) {
        throw new Error("Your account could not be verified after the update.");
      }

      let destination = "/";
      try {
        const roles = await fetchRoles(data.user.id);
        const requestedDestination = new URLSearchParams(
          window.location.search,
        ).get("redirect");
        destination = postLoginPathForRoles(roles, requestedDestination);
      } catch (error) {
        console.warn("Password updated, but roles could not be loaded", error);
      }

      const params = new URLSearchParams(window.location.search);
      const invitation = params.get("invitation");
      if (invitation && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(invitation)) {
        // TRACE-105: existing-provider access is accepted through its own receipt.
        destination =
          params.get("kind") === "existing_provider"
            ? `/invitation?attempt=${invitation}&kind=existing_provider`
            : `/invitation?attempt=${invitation}`;
      }

      setPageState("success");

      window.setTimeout(() => {
        router.replace(destination);
        router.refresh();
      }, 900);
    } catch (error) {
      setFeedback(saveFailureMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  if (pageState === "checking") {
    return (
      <AuthTaskShell>
        <section role="status" aria-labelledby="set-password-heading">
          <AuthStatusIcon><LoaderCircle className="animate-spin motion-reduce:animate-none" /></AuthStatusIcon>
          <AuthEyebrow>Account access</AuthEyebrow>
          <AuthHeading id="set-password-heading">Checking your secure link.</AuthHeading>
          <AuthLead>Please wait while we check your link.</AuthLead>
        </section>
      </AuthTaskShell>
    );
  }

  if (pageState === "invalid") {
    return (
      <AuthTaskShell>
        <section role="status" aria-labelledby="set-password-heading">
          <AuthStatusIcon tone="danger"><CircleAlert /></AuthStatusIcon>
          <AuthEyebrow>Account access</AuthEyebrow>
          <AuthHeading id="set-password-heading" ref={stateHeading} tabIndex={-1}>This link is no longer valid.</AuthHeading>
          <AuthLead>The link may have expired or already been used. Request a new secure link to continue.</AuthLead>
          <Link href={resetHref} className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "mt-6 w-full")}>
            Request a new reset link <ArrowRight aria-hidden="true" />
          </Link>
          <p className="mt-2 text-sm">
            <Link href={signInHref} className={authLinkClass}>Back to sign in</Link>
          </p>
        </section>
      </AuthTaskShell>
    );
  }

  if (pageState === "success") {
    return (
      <AuthTaskShell>
        <section role="status" aria-labelledby="set-password-heading">
          <AuthStatusIcon><CircleCheck /></AuthStatusIcon>
          <AuthEyebrow>Account access</AuthEyebrow>
          <AuthHeading id="set-password-heading" ref={stateHeading} tabIndex={-1}>Password updated.</AuthHeading>
          <AuthLead>Your password has been updated. Continuing to the next step.</AuthLead>
        </section>
      </AuthTaskShell>
    );
  }

  const passwordInvalid = fieldError?.field === "password";
  const confirmInvalid = fieldError?.field === "confirm";

  return (
    <AuthTaskShell>
      <AuthStatusIcon><LockKeyhole /></AuthStatusIcon>
      <AuthEyebrow>Account access</AuthEyebrow>
      <AuthHeading ref={stateHeading} tabIndex={-1}>Set your password.</AuthHeading>
      <AuthLead>
        Choose a new password for the account confirmed by this link.
        {accountEmail && (
          <>
            {" "}This sets the password for{" "}
            <span className="font-medium text-foreground [overflow-wrap:anywhere]">{accountEmail}</span>.
          </>
        )}
      </AuthLead>
      {feedback && <AuthFeedback id="set-password-feedback">{feedback}</AuthFeedback>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" aria-describedby={feedback ? "set-password-feedback" : undefined}>
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <AuthPasswordInput
            id="password"
            autoComplete="new-password"
            placeholder="Enter a new password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setFieldError(null);
            }}
            required
            disabled={isSaving}
            aria-invalid={passwordInvalid || undefined}
            aria-describedby="password-help"
            visible={showPassword}
            onToggle={() => setShowPassword((visible) => !visible)}
            subject="new password"
          />
          {passwordInvalid
            ? <AuthFieldError id="password-help" announce>{fieldError.message}</AuthFieldError>
            : <p id="password-help" className="text-xs text-muted-foreground">Use at least 8 characters.</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirm-password">Confirm password</Label>
          <AuthPasswordInput
            id="confirm-password"
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              setFieldError(null);
            }}
            required
            disabled={isSaving}
            aria-invalid={confirmInvalid || undefined}
            aria-describedby={confirmInvalid ? "confirm-password-error" : undefined}
            visible={showConfirm}
            onToggle={() => setShowConfirm((visible) => !visible)}
            subject="confirm password"
          />
          {confirmInvalid && <AuthFieldError id="confirm-password-error" announce>{fieldError.message}</AuthFieldError>}
        </div>

        <Button type="submit" variant="commitment" size="lg" className="w-full" loading={isSaving}>
          {isSaving ? "Saving…" : <>Set password &amp; continue <ArrowRight aria-hidden="true" /></>}
        </Button>
      </form>
    </AuthTaskShell>
  );
}

function runRecoveryExchange(
  exchange: () => Promise<RecoveryResult>,
): Promise<RecoveryResult> {
  if (!pendingRecoveryExchange) {
    pendingRecoveryExchange = exchange().finally(() => {
      pendingRecoveryExchange = null;
    });
  }
  return pendingRecoveryExchange;
}

function clearRecoveryCredentials() {
  const url = new URL(window.location.href);
  const sensitiveParams = [
    "code",
    "token_hash",
    "type",
    "error",
    "error_code",
    "error_description",
  ];

  sensitiveParams.forEach((param) => url.searchParams.delete(param));
  url.hash = "";
  window.history.replaceState(
    window.history.state,
    "",
    `${url.pathname}${url.search}`,
  );
}
