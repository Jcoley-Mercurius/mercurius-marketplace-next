import type { ReactNode } from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { AuthEyebrow, AuthHeading, AuthLead, AuthStatusIcon, AuthTaskShell } from "@/components/auth/AuthenticationShell";

// TRACE-220 (P4): what a portal layout shows before its chrome, while it checks the
// signed-in account's role and when that check does not let the person in. Presentation
// only; each layout keeps its own check, redirects and actions.

export function PortalAccessChecking() {
  return (
    <AuthTaskShell>
      <section role="status" aria-labelledby="portal-access-title">
        <AuthStatusIcon><LoaderCircle className="animate-spin motion-reduce:animate-none" /></AuthStatusIcon>
        <AuthEyebrow>Account access</AuthEyebrow>
        <AuthHeading id="portal-access-title">Checking your account access.</AuthHeading>
        <AuthLead>Please wait while we verify your access.</AuthLead>
      </section>
    </AuthTaskShell>
  );
}

export function PortalAccessStopped({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <AuthTaskShell>
      <section aria-labelledby="portal-access-title">
        <AuthStatusIcon tone="danger"><CircleAlert /></AuthStatusIcon>
        <AuthEyebrow>Account access</AuthEyebrow>
        <AuthHeading id="portal-access-title">{title}</AuthHeading>
        <AuthLead>{description}</AuthLead>
        <div className="mt-6 flex flex-col gap-3">{children}</div>
      </section>
    </AuthTaskShell>
  );
}
