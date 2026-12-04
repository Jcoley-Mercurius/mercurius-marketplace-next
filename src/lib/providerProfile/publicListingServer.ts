import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getAnonymousSupabaseEnvironment } from "@/lib/env/server";
import type { ListingRead } from "@/lib/providerProfile/metadata";
import { validProviderId } from "@/lib/providerProfile/model";

const TIMEOUT_MS = 4000;
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);

/**
 * TRACE-156: the public listing row for one provider, read on the server for page metadata.
 * It is the browser's own listing read (r0_public_providers with the anonymous key): no cookie,
 * no session and no service role, so it can see only what any visitor sees. A provider the
 * listing does not return is "missing"; a failed or slow read is "unavailable".
 */
export async function readPublicListing(providerId: string): Promise<ListingRead> {
  const id = validProviderId(providerId);
  if (!id) return { status: "missing" };
  try {
    const env = getAnonymousSupabaseEnvironment();
    const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const { data, error } = await supabase
      .rpc("r0_public_providers", { p_contractor: id })
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS))
      .maybeSingle();
    if (error) return { status: "unavailable" };
    const row = data as Record<string, unknown> | null;
    const name = text(row?.name);
    if (!row || row.id !== id || !name) return { status: "missing" };
    return { status: "ready", listing: { id, name, logo_url: text(row.logo_url), bio: text(row.bio), tagline: text(row.tagline) } };
  } catch {
    return { status: "unavailable" };
  }
}
