"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Menu, Shield } from "lucide-react";
import { PortalAccessChecking, PortalAccessStopped } from "@/components/auth/PortalAccessState";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [access, setAccess] = useState<"checking" | "allowed" | "denied">("checking");
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    let active = true;
    async function verifyAdmin() {
      if (!user) {
        // Keep the deep path (and its filters) so sign-in returns to the same record.
        router.replace(`/login?redirect=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`);
        if (active) setAccess("denied");
        return;
      }
      const supabase = createClient();
      const { data, error } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
      if (active) setAccess(!error && Boolean(data) ? "allowed" : "denied");
    }
    void verifyAdmin();
    return () => { active = false; };
  }, [loading, router, user]);

  if (loading || access === "checking" || (!user && access === "denied")) {
    return <PortalAccessChecking />;
  }
  if (access === "denied") {
    return (
      <PortalAccessStopped title="Admin access required" description="This account does not have permission to use the Mercurius back office.">
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "w-full")}>Return to Dashboard <ArrowRight aria-hidden="true" /></Link>
      </PortalAccessStopped>
    );
  }

  return (
    <div className="flex min-h-screen bg-muted/40">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block"><AdminSidebar /></aside>
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger className="lg:hidden" render={<Button variant="ghost" size="icon" />} aria-label="Open admin menu"><Menu className="h-5 w-5" /></SheetTrigger>
            <SheetContent side="left" className="w-72 p-0"><SheetTitle className="sr-only">Admin navigation</SheetTitle><SheetDescription className="sr-only">Navigate your Mercurius admin account.</SheetDescription><AdminSidebar onNavigate={() => setMenuOpen(false)} /></SheetContent>
          </Sheet>
          <div className="ml-3 flex items-center gap-2 lg:ml-0"><Shield className="h-4 w-4 text-accent" /><div><p className="text-sm font-medium">Mercurius Admin</p><p className="text-xs text-muted-foreground">Platform operations</p></div></div>
        </header>
        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
