"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { createClient } from "@/lib/supabase/client";
import { SERVICE_EMAIL_GROUPS, type ServiceEmailAudience } from "@/lib/serviceEmailSettings";

// TRACE-197 / DEC-2026-106: a person's own choice about the service emails. One group per
// audience can be turned off; the rest are listed with the reason they stay on. The choice is
// stored by public.set_my_email_preferences and checked when an email is about to be sent.
type State = { status: "loading" } | { status: "error" } | { status: "ready"; on: boolean };

export function ServiceEmailSettings({ audience }: { audience: ServiceEmailAudience }) {
  const groups = SERVICE_EMAIL_GROUPS[audience];
  const [state, setState] = useState<State>({ status: "loading" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const read = useCallback(async () => {
    try {
      const { data, error } = await createClient().rpc("my_email_preferences");
      if (error) throw error;
      const value = (data as Record<string, unknown> | null)?.[groups.optional.key];
      if (typeof value !== "boolean") throw new Error("Settings not readable");
      setState({ status: "ready", on: value });
    } catch {
      setState({ status: "error" });
    }
  }, [groups.optional.key]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial read of the stored choice.
    void read();
  }, [read]);

  async function change(on: boolean) {
    // The switch is not disabled while saving: a disabled control drops keyboard focus.
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const args = groups.optional.key === "booking_updates" ? { p_booking_updates: on } : { p_job_updates: on };
      const { data, error } = await createClient().rpc("set_my_email_preferences", args);
      if (error) throw error;
      const confirmed = (data as Record<string, unknown> | null)?.[groups.optional.key];
      if (typeof confirmed !== "boolean") throw new Error("Setting not confirmed");
      setState({ status: "ready", on: confirmed });
      setMessage({ tone: "ok", text: confirmed ? groups.optional.savedOn : groups.optional.savedOff });
    } catch {
      setMessage({ tone: "error", text: "Your email setting wasn’t saved. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card id="service-emails" className="scroll-mt-24 shadow-sm">
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2 text-lg"><BellRing aria-hidden="true" className="size-5 text-accent" />{groups.title}</CardTitle>
        <CardDescription className="mt-1">{groups.intro}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5 pt-4">
        {state.status === "loading" && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 aria-hidden="true" className="size-4 animate-spin" />Loading your email settings…</p>}
        {state.status === "error" && (
          <div role="alert" className="space-y-2 text-sm">
            <p>Your email settings couldn’t be loaded.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => { setState({ status: "loading" }); void read(); }}><RefreshCw aria-hidden="true" />Try again</Button>
          </div>
        )}
        {state.status === "ready" && (
          <section aria-labelledby={`${audience}-optional-emails`}>
            <h3 id={`${audience}-optional-emails`} className="sr-only">{groups.optional.label}</h3>
            <Switch label={groups.optional.label} checked={state.on} aria-busy={busy}
              onChange={(event) => void change(event.target.checked)} />
            <p className="mt-1 text-sm text-muted-foreground">{groups.optional.detail}</p>
          </section>
        )}
        <p role="status" className={message ? (message.tone === "ok" ? "text-sm text-sage-dark" : "text-sm text-destructive") : "sr-only"}>{message?.text ?? ""}</p>
        <section aria-labelledby={`${audience}-fixed-emails`} className="rounded-lg border bg-muted/20 p-4">
          <h3 id={`${audience}-fixed-emails`} className="text-sm font-semibold">Always sent</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {groups.fixed.map((group) => (
              <li key={group.label}><span className="font-medium">{group.label}.</span> <span className="text-muted-foreground">{group.detail}</span></li>
            ))}
          </ul>
        </section>
      </CardContent>
    </Card>
  );
}
