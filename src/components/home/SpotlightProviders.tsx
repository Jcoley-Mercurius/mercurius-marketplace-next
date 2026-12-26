"use client";
/* eslint-disable @next/next/no-img-element -- Provider logos are provider-managed public assets. */

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { providerInitials, SPOTLIGHT_LIMIT, spotlightRows, type SpotlightRow } from "@/lib/homePage/spotlight";
import { createClient } from "@/lib/supabase/client";

// TRACE-104, TRACE-215 (Homepage 2.0 B+): the businesses under "Explore provider profiles". The
// selection is the existing one, unchanged: active placements, newest first, at most four, and a
// placement shows only while its business is in the public listing. Two browser reads under the
// visitor's own access; no read per row. A row is the business's name, its own logo or its
// initials, and a link to its profile. The section's photo is rendered apart from these rows and
// is never a listed business.
type State = { mode: "loading" } | { mode: "error" } | { mode: "ready"; rows: SpotlightRow[] };

export function SpotlightProviders() {
  const [state, setState] = useState<State>({ mode: "loading" });

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const supabase = createClient();
        const placements = await supabase
          .from("featured_providers")
          .select("id, contractor_id, created_at")
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(SPOTLIGHT_LIMIT);
        if (placements.error) throw placements.error;
        if (Array.isArray(placements.data) && placements.data.length === 0) {
          if (active) setState({ mode: "ready", rows: [] });
          return;
        }
        const listings = await supabase.rpc("r0_public_providers");
        if (listings.error) throw listings.error;
        const rows = spotlightRows(placements.data, listings.data);
        if (!rows) throw new Error("Unexpected spotlight response");
        if (active) setState({ mode: "ready", rows });
      } catch (error) {
        console.error("Unable to load spotlight providers", error);
        if (active) setState({ mode: "error" });
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  return (
    <div data-spotlight={state.mode === "ready" ? (state.rows.length > 0 ? "ready" : "empty") : state.mode}>
      <h3 className="text-xl font-semibold text-foreground">Explore provider profiles</h3>
      <p className="mt-0.5 text-sm leading-6 text-muted-foreground">Approved providers selected by Mercurius</p>

      {state.mode === "loading" && (
        <div role="status" className="mt-4 border-t border-border">
          <span className="sr-only">Loading provider profiles</span>
          <div aria-hidden="true" className="grid sm:grid-cols-2 sm:gap-x-7">
            {[0, 1].map((index) => (
              <div key={index} className="flex items-center gap-4 border-b border-border py-4">
                <span className="size-[3.125rem] shrink-0 rounded-lg bg-secondary" />
                <span className="h-4 w-2/3 rounded bg-secondary" />
              </div>
            ))}
          </div>
        </div>
      )}

      {state.mode !== "loading" && (state.mode === "error" || state.rows.length === 0) && (
        <p className="mt-4 border-y border-border py-5 text-base leading-7 text-muted-foreground">
          {state.mode === "error"
            ? "Spotlight placements could not be confirmed right now. The provider directory remains the source of current public listings."
            : "Featured placements are currently being curated. Browse every provider currently available through Mercurius."}{" "}
          <Link href="/providers" className="inline-flex min-h-11 items-center font-semibold text-commitment underline underline-offset-4">Browse the provider directory</Link>
        </p>
      )}

      {state.mode === "ready" && state.rows.length > 0 && (
        <ul className="mt-4 grid border-t border-border sm:grid-cols-2 sm:gap-x-7">
          {state.rows.map((row) => (
            <li key={row.featureId} className="border-b border-border">
              <Link href={`/providers/${row.id}`} className="group flex min-h-11 items-start gap-4 rounded-lg py-4">
                <ProviderMark name={row.name} logoUrl={row.logoUrl} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[1.0625rem] font-semibold leading-6 text-foreground [overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-4">{row.name}</span>
                  <span className="mt-0.5 block text-sm leading-6 text-muted-foreground">View profile</span>
                </span>
                <ArrowUpRight aria-hidden="true" className="mt-1 size-5 shrink-0 text-commitment" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The business's own logo; its initials when it has none or the file does not load. */
function ProviderMark({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="flex size-[3.125rem] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border-strong bg-white text-sm font-bold text-commitment">
      {logoUrl && !failed
        ? <img src={logoUrl} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} className="size-full object-contain p-1" />
        : <span aria-hidden="true">{providerInitials(name)}</span>}
    </span>
  );
}
