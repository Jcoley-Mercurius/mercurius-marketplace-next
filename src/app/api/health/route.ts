// TRACE-162 (Phase 7 O3a, DEC-2026-074): application liveness for the external uptime monitor.
//
// A 200 here means only that this deployment answered an HTTP request. It does not check, and
// says nothing about, the database, authentication, email, payments or webhooks. It reads no
// request data, environment value, version or dependency status, needs no authentication, and is
// never cached. The proxy matches only /admin and /vendor, so it does not run for this route.

export const dynamic = "force-dynamic";

export function GET() {
  return new Response('{"status":"ok"}', {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
