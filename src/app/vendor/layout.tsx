"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Menu } from "lucide-react";
import { PortalAccessChecking, PortalAccessStopped } from "@/components/auth/PortalAccessState";
import { useAuth } from "@/components/providers/AuthProvider";
import { VendorEvidenceRenewalNotice } from "@/components/vendor/VendorEvidenceRenewalNotice";
import { VendorRenewalProvider } from "@/components/vendor/VendorRenewalContext";
import { VendorSidebar } from "@/components/vendor/VendorSidebar";
import { VendorNavCountsProvider } from "@/components/vendor/VendorNavCounts";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export default function VendorLayout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [roleState, setRoleState] = useState<"checking" | "allowed" | "denied">("checking");
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    let active = true;

    async function verifyVendorAccess() {
      if (!user) {
        router.replace("/login/vendor");
        if (active) setRoleState("denied");
        return;
      }

      const supabase = createClient();
      const { data, error } = await supabase.rpc("has_role", {
        _user_id: user.id,
        _role: "vendor",
      });
      if (!active) return;
      setRoleState(!error && Boolean(data) ? "allowed" : "denied");
    }

    void verifyVendorAccess();
    return () => { active = false; };
  }, [loading, router, user]);

  if (loading || roleState === "checking" || (!user && roleState === "denied")) {
    return <PortalAccessChecking />;
  }

  if (roleState === "denied") {
    return (
      <PortalAccessStopped title="Vendor access required" description="This account is not linked to an approved vendor profile.">
        <Link href="/vendors/apply" className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "w-full")}>Apply as a Vendor <ArrowRight aria-hidden="true" /></Link>
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}>Homeowner Dashboard</Link>
      </PortalAccessStopped>
    );
  }

  return (
    <VendorNavCountsProvider>
    <div className="flex min-h-screen bg-muted/40">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block"><VendorSidebar /></aside>
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger className="lg:hidden" render={<Button variant="ghost" size="icon" />} aria-label="Open vendor menu"><Menu className="h-5 w-5" /></SheetTrigger>
            <SheetContent side="left" className="w-72 p-0"><SheetTitle className="sr-only">Vendor navigation</SheetTitle><SheetDescription className="sr-only">Navigate your Mercurius vendor account.</SheetDescription><VendorSidebar onNavigate={() => setMenuOpen(false)} /></SheetContent>
          </Sheet>
          <div className="ml-3 lg:ml-0"><p className="text-sm font-medium">Vendor Portal</p><p className="text-xs text-muted-foreground">Manage your Mercurius business</p></div>
        </header>
        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1"><VendorRenewalProvider><VendorEvidenceRenewalNotice />{children}</VendorRenewalProvider></main>
      </div>
    </div>
    </VendorNavCountsProvider>
  );
}
