"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/button";
import { analyticsConfigured, browserPrivacySignal, installAnalytics, setAnalyticsConsent, syncAnalyticsIdentity, trackAnalyticsPage } from "@/lib/analytics/client";
import { CONSENT_EVENT, PREFERENCES_EVENT, readAnalyticsConsent, type AnalyticsConsent } from "@/lib/analytics/policy";

export function AnalyticsConsent() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [choice, setChoice] = useState<AnalyticsConsent | null>(null);
  const [editing, setEditing] = useState(false);
  const [signal, setSignal] = useState(false);
  useEffect(() => {
    const refresh = () => { setChoice(readAnalyticsConsent(document.cookie)); setSignal(browserPrivacySignal()); };
    const open = () => setEditing(true);
    refresh();
    installAnalytics();
    window.addEventListener(CONSENT_EVENT, refresh);
    window.addEventListener(PREFERENCES_EVENT, open);
    return () => { window.removeEventListener(CONSENT_EVENT, refresh); window.removeEventListener(PREFERENCES_EVENT, open); };
  }, []);
  useEffect(() => { syncAnalyticsIdentity(user?.id ?? null); }, [user?.id, choice]);
  useEffect(() => { trackAnalyticsPage(); }, [pathname, choice]);

  if (!analyticsConfigured() || !choice || (!editing && (choice !== "unset" || signal))) return null;
  const decide = (value: "granted" | "denied") => { setAnalyticsConsent(value); setEditing(false); };
  // Layout only: a page with its own action publishes where it is (consentLayout.ts) and the prompt keeps clear of it.
  return <section aria-label="Usage analytics preferences" data-analytics-private className="fixed inset-x-3 bottom-[calc(0.75rem+var(--page-bottom-action-height,0px))] z-50 mx-auto max-h-[calc(100dvh-1.5rem-var(--page-bottom-action-height,0px))] max-w-2xl overflow-y-auto rounded-xl border border-border-strong bg-card p-4 text-foreground shadow-xl sm:p-5 lg:[[data-page-side-action]_&]:right-auto lg:[[data-page-side-action]_&]:left-6 lg:[[data-page-side-action]_&]:mx-0 lg:[[data-page-side-action]_&]:w-[min(28rem,calc(100vw-3rem))]">
    <h2 className="text-lg font-semibold">Help us improve Mercurius</h2>
    <p className="mt-2 text-sm leading-6 text-muted-foreground">With your permission, PostHog measures visits and clicks and records masked interactions on public pages. Form inputs, text and images are hidden in replays. Your choice does not affect booking or signing in. <Link href="/privacy#usage-analytics" className="text-sage-dark underline">About usage analytics</Link></p>
    {signal && <p className="mt-2 text-sm">Your browser’s privacy signal is on, so optional tracking stays off.</p>}
    <div className="mt-4 flex flex-wrap gap-3">
      <Button type="button" variant="outline" onClick={() => decide("denied")}>Decline analytics</Button>
      <Button type="button" variant="outline" disabled={signal} onClick={() => decide("granted")}>Allow analytics</Button>
      {editing && <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Close preferences</Button>}
    </div>
  </section>;
}

const noStore = () => () => undefined;

export function AnalyticsPreferencesButton() {
  // False in the server's HTML and true once this button has hydrated. A click before that does
  // nothing. The panel's listener (AnalyticsConsent, above) is registered in the same root-layout
  // commit, so "hydrated" also means "the panel will open"; that stops holding if the two are ever
  // split across a boundary that hydrates later. The analytics browser lane waits for this.
  const ready = useSyncExternalStore(noStore, () => true, () => false);
  if (!analyticsConfigured()) return null;
  return <button type="button" data-analytics-preferences-ready={ready} className="min-h-11 text-sm text-muted-foreground underline-offset-4 hover:underline" onClick={() => window.dispatchEvent(new Event(PREFERENCES_EVENT))}>Analytics preferences</button>;
}
