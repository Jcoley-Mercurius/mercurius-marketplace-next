import type { ComponentProps, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, CircleAlert, Eye, EyeOff } from "lucide-react";
import { EntryPhoto } from "@/components/auth/EntryPhoto";
import { Input } from "@/components/ui/input";
import type { EntryAudience } from "@/lib/auth/entryPhotos";
import { cn } from "@/lib/utils";

// TRACE-219: the MDS AuthenticationShell (blueprint §5). Two variants share one header:
// the entry variant (sign-in and registration: form beside an editorial panel from 1024 px)
// and the task variant (one bounded, image-free column for secure tasks and results).
// Presentation only: every form, handler, link target and redirect stays in its page.

/** Links that sit in running text or under a form; 44 px tall to tap. */
export const authLinkClass =
  "inline-flex min-h-11 items-center font-medium text-commitment underline-offset-4 hover:underline";

function AuthHeader() {
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
        <Link href="/" className="flex min-h-11 items-center gap-2.5">
          <Image
            src="/mercurius-logo.png"
            alt=""
            width={40}
            height={40}
            className="h-10 w-10 object-contain dark:invert"
            priority
          />
          <span className="text-lg font-semibold text-foreground">Mercurius</span>
        </Link>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to home
        </Link>
      </div>
    </header>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="surface-pure-white flex min-h-screen flex-col bg-background text-foreground">
      <AuthHeader />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
    </div>
  );
}

/** Entry variant. The form comes first in the document; the panel is beside it from 1024 px. */
export function AuthEntryShell({ audience, panelHeading, panelLead, children }: {
  audience: EntryAudience;
  panelHeading: string;
  panelLead: string;
  children: ReactNode;
}) {
  return (
    <Frame>
      <div className="mx-auto grid w-full max-w-6xl lg:grid-cols-2 lg:py-10">
        <section className="px-4 py-8 sm:px-8 sm:py-12 lg:order-2 lg:border-l lg:border-border lg:px-14 lg:py-10">
          <div className="mx-auto w-full max-w-md lg:mx-0">{children}</div>
        </section>
        <aside className="hidden px-8 py-10 lg:order-1 lg:block lg:pr-14" aria-label={audience === "vendor" ? "Mercurius for vendors" : "Mercurius for homeowners"}>
          <span aria-hidden="true" className="block h-0.5 w-6 rounded-full bg-coral" />
          <p className="mt-4 max-w-md font-heading text-4xl font-semibold leading-tight tracking-tight text-foreground">{panelHeading}</p>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">{panelLead}</p>
          <EntryPhoto audience={audience} />
        </aside>
      </div>
    </Frame>
  );
}

/** Task variant: one bounded column, no photography. */
export function AuthTaskShell({ children }: { children: ReactNode }) {
  return (
    <Frame>
      <div className="mx-auto w-full max-w-md px-4 py-8 sm:px-8 sm:py-16">{children}</div>
    </Frame>
  );
}

export function AuthEyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-xs font-semibold text-commitment">
      <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-coral" />
      {children}
    </p>
  );
}

export function AuthHeading({ className, ...props }: ComponentProps<"h1">) {
  return (
    <h1
      className={cn("mt-3 font-heading text-3xl font-semibold tracking-tight text-foreground outline-none sm:text-4xl", className)}
      {...props}
    />
  );
}

export function AuthLead({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("mt-2 text-sm text-muted-foreground", className)} {...props} />;
}

/** The icon chip above a task heading. The heading and text carry the meaning. */
export function AuthStatusIcon({ tone = "neutral", children }: { tone?: "neutral" | "danger"; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "mb-5 flex size-10 items-center justify-center rounded-lg [&_svg]:size-5",
        tone === "danger" ? "bg-status-danger-bg text-status-danger" : "bg-accent-soft text-commitment",
      )}
    >
      {children}
    </span>
  );
}

/** Persistent form-level feedback. Announced when it appears; says what to do next. */
export function AuthFeedback({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <div
      id={id}
      role="alert"
      className="mt-5 flex items-start gap-2 rounded-lg border border-status-danger/30 bg-status-danger-bg p-3 text-sm text-status-danger"
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function AuthFieldError({ id, announce = false, children }: { id: string; announce?: boolean; children: ReactNode }) {
  return <p id={id} role={announce ? "alert" : undefined} className="text-xs text-status-danger">{children}</p>;
}

/** Password input with the show/hide control. Paste, autofill and password managers work as on any input. */
export function AuthPasswordInput({ visible, onToggle, subject = "password", className, ...props }: Omit<ComponentProps<typeof Input>, "type"> & {
  visible: boolean;
  onToggle: () => void;
  /** Names the field in the control's label when a form has more than one. */
  subject?: string;
}) {
  return (
    <div className="relative">
      <Input type={visible ? "text" : "password"} className={cn("h-12 bg-background pr-12", className)} {...props} />
      <button
        type="button"
        onClick={onToggle}
        className="absolute right-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-focus-ring"
        aria-label={`${visible ? "Hide" : "Show"} ${subject}`}
        aria-pressed={visible}
      >
        {visible ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
      </button>
    </div>
  );
}
