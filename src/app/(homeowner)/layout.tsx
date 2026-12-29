"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Menu } from "lucide-react";
import { authLinkClass } from "@/components/auth/AuthenticationShell";
import { PortalAccessChecking, PortalAccessStopped } from "@/components/auth/PortalAccessState";
import { HomeownerSidebar } from "@/components/homeowner/HomeownerSidebar";
import { HomeownerAccessProvider } from "@/components/homeowner/HomeownerAccessProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { defaultPathForRoles, fetchRoles } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";

type AccessState = "checking" | "allowed" | "denied" | "error";

export default function HomeownerPortalLayout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accessState, setAccessState] = useState<AccessState>("checking");
  const { user, loading } = useAuth();
  const router = useRouter();

  const verifyHomeownerAccess = useCallback(async () => {
    if (!user) return;
    setAccessState("checking");

    try {
      const roles = await fetchRoles(user.id);
      if (roles.includes("homeowner")) {
        setAccessState("allowed");
        return;
      }

      setAccessState("denied");
      if (roles.includes("admin") || roles.includes("vendor")) {
        router.replace(defaultPathForRoles(roles));
      }
    } catch {
      // TRACE-220: the lookup's own error text is not shown.
      setAccessState("error");
    }
  }, [router, user]);

  useEffect(() => {
    if (loading) return;
    const timer = window.setTimeout(() => {
      if (!user) {
        const destination = `${window.location.pathname}${window.location.search}`;
        router.replace(`/login?redirect=${encodeURIComponent(destination)}`);
        return;
      }
      void verifyHomeownerAccess();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loading, router, user, verifyHomeownerAccess]);

  if (loading || !user || accessState === "checking") {
    return <PortalAccessChecking />;
  }

  if (accessState === "error") {
    return (
      <PortalAccessStopped
        title="We couldn’t verify your access."
        description="We can’t confirm the account’s access right now. Try again, or contact Mercurius."
      >
        <Button variant="commitment" size="lg" className="w-full" onClick={() => void verifyHomeownerAccess()}>
          Try again <ArrowRight aria-hidden="true" />
        </Button>
        <Link href="/contact" className={cn(authLinkClass, "self-start")}>Contact Mercurius</Link>
      </PortalAccessStopped>
    );
  }

  if (accessState === "denied") {
    return (
      <PortalAccessStopped
        title="Homeowner access required"
        description="This account does not currently have a homeowner role."
      >
        <Link href="/" className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "w-full")}>
          Return to main site <ArrowRight aria-hidden="true" />
        </Link>
      </PortalAccessStopped>
    );
  }

  return (
    <HomeownerAccessProvider>
    <div className="flex min-h-screen bg-muted/40">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <Suspense fallback={<SidebarLoading />}>
          <HomeownerSidebar />
        </Suspense>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center border-b border-border bg-background px-4 sm:px-6">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger className="lg:hidden" render={<Button variant="ghost" size="icon" />} aria-label="Open homeowner menu"><Menu className="h-5 w-5" /></SheetTrigger>
            <SheetContent side="left" className="w-72 p-0"><SheetTitle className="sr-only">Homeowner navigation</SheetTitle><SheetDescription className="sr-only">Navigate your Mercurius homeowner account.</SheetDescription>
              <Suspense fallback={<SidebarLoading />}>
                <HomeownerSidebar onNavigate={() => setMenuOpen(false)} />
              </Suspense>
            </SheetContent>
          </Sheet>
          <div className="ml-3 lg:ml-0">
            <p className="text-sm font-medium">Homeowner Portal</p>
            <p className="text-xs text-muted-foreground">
              Manage your Mercurius services
            </p>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1">
          <Suspense fallback={<PortalContentLoading />}>
            {children}
          </Suspense>
        </main>
      </div>
    </div>
    </HomeownerAccessProvider>
  );
}

function PortalContentLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-accent" />
      <span className="sr-only">Loading homeowner portal</span>
    </div>
  );
}

function SidebarLoading() {
  return <div className="h-full border-r border-border-strong bg-warm-white" />;
}
