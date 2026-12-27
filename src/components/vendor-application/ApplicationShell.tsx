"use client";

import { createContext, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { ArrowLeft } from "lucide-react";
import { AnalyticsPreferencesButton } from "@/components/analytics/AnalyticsConsent";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// TRACE-216: the focused shell of /vendors/apply. The route keeps the public-header marker, so
// the white-first surface rule (TRACE-213) applies, and keeps the support, legal and analytics
// preference links of the shared footer. The homeowner early-access action is intentionally
// absent on this route only (owner approval 2026-12-26); every other route renders the shared
// Header and Footer unchanged.

export const APPLICATION_CONTAINER = "mx-auto w-full max-w-[1238px] px-5 sm:px-6";

/** Asks before an in-page link discards unfinished entries. Null when there is nothing to lose. */
const LeaveGuardContext = createContext<((href: string) => boolean) | null>(null);

type GuardedLinkProps = Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & { href: string };

/**
 * A link that asks first while the application has unsaved entries. `onNavigate` runs only for
 * client-side navigation (Next.js Link); a new tab, the browser's Back button and typed
 * addresses are outside it. Refresh and close are covered by `beforeunload` in the shell.
 */
export function GuardedLink({ href, ...props }: GuardedLinkProps) {
  const intercept = useContext(LeaveGuardContext);
  return <Link href={href} {...props} onNavigate={(event) => { if (intercept?.(href)) event.preventDefault(); }} />;
}

export function ApplicationShell({ warnOnLeave, children }: { warnOnLeave: boolean; children: ReactNode }) {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const stayRef = useRef<HTMLButtonElement>(null);

  // Refresh, close and leaving the site: the browser shows its own wording, and may not show
  // any. Entries and files are held in memory only and cannot be restored afterwards.
  useEffect(() => {
    if (!warnOnLeave) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [warnOnLeave]);

  const intercept = warnOnLeave ? (href: string) => { setPendingHref(href); return true; } : null;

  return (
    <LeaveGuardContext.Provider value={intercept}>
      <div className="flex min-h-screen flex-col bg-background">
        <header data-public-header className="border-b border-border bg-background">
          <div className={cn(APPLICATION_CONTAINER, "flex min-h-[72px] items-center justify-between gap-4 py-2 lg:min-h-20")}>
            <GuardedLink href="/" aria-label="Mercurius Marketplace home" className="flex min-h-11 items-center gap-2.5 rounded-lg">
              <Image src="/mercurius-logo.png" alt="" width={56} height={56} priority className="size-11 object-contain dark:invert sm:size-12" />
              <span className="flex flex-col leading-none">
                <span className="text-xl font-semibold min-[360px]:text-[1.375rem] tracking-tight text-foreground sm:text-2xl">Mercurius</span>
                <span className="mt-1 text-[0.5625rem] font-semibold uppercase tracking-[0.24em] text-muted-foreground">Marketplace</span>
              </span>
            </GuardedLink>
            <nav aria-label="Application" className="flex items-center gap-1 sm:gap-4">
              <GuardedLink href="/contact" className="hidden min-h-11 items-center rounded-lg px-3 text-[0.9375rem] text-muted-foreground hover:text-foreground sm:inline-flex">Need help?</GuardedLink>
              <GuardedLink href="/vendors" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-[0.9375rem] font-semibold text-foreground hover:text-commitment sm:px-3">
                <ArrowLeft aria-hidden="true" className="size-4" />For Vendors
              </GuardedLink>
            </nav>
          </div>
        </header>

        {children}

        <footer className="mt-auto bg-warm-white pb-[var(--page-bottom-action-height,0px)]">
          <div className={APPLICATION_CONTAINER}>
            <div className="flex flex-col gap-x-6 gap-y-1 border-t border-border py-5 text-sm text-muted-foreground lg:flex-row lg:items-center lg:justify-between">
              <p className="py-1.5">Mercurius Marketplace · Provider application · Lee County, Florida</p>
              <nav aria-label="Support and legal" className="-mx-2 flex flex-wrap items-center gap-x-1">
                {[["Contact", "/contact"], ["Privacy policy", "/privacy"], ["Terms of service", "/terms"]].map(([name, href]) => (
                  <GuardedLink key={href} href={href} className="inline-flex min-h-11 items-center rounded-lg px-2 underline-offset-4 hover:text-foreground hover:underline">{name}</GuardedLink>
                ))}
                <span className="px-2 empty:hidden"><AnalyticsPreferencesButton /></span>
              </nav>
            </div>
          </div>
        </footer>
      </div>

      <AlertDialog.Root open={pendingHref !== null} onOpenChange={(open) => { if (!open) setPendingHref(null); }}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <AlertDialog.Popup initialFocus={stayRef} className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-y-auto rounded-xl border border-border bg-popover p-6 text-popover-foreground shadow-xl">
            <AlertDialog.Title className="text-xl font-semibold">Leave this application?</AlertDialog.Title>
            <AlertDialog.Description className="text-[0.9375rem] leading-relaxed text-muted-foreground">
              Your entries and selected files are kept on this page only. If you leave, they are cleared and cannot be restored.
            </AlertDialog.Description>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" className="h-12 px-5" onClick={() => { const href = pendingHref; setPendingHref(null); if (href) router.push(href); }}>Leave page</Button>
              <AlertDialog.Close render={<Button ref={stayRef} variant="commitment" className="h-12 px-5" />}>Stay on this page</AlertDialog.Close>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </LeaveGuardContext.Provider>
  );
}
