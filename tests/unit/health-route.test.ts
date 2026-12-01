import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as health from "@/app/api/health/route";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): /api/health is application liveness only. It answers
// GET with a fixed body and no caching, and touches no database, authentication, environment
// value, version or dependency.

describe("GET /api/health", () => {
  it("returns 200 with a fixed body that must not be cached", async () => {
    const response = health.GET();
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('{"status":"ok"}');
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toBe("application/json");
    expect([...response.headers.keys()].sort()).toEqual(["cache-control", "content-type"]);
  });

  it("is dynamic and exports no other method", () => {
    expect(health.dynamic).toBe("force-dynamic");
    expect(Object.keys(health).sort()).toEqual(["GET", "dynamic"]);
    expect(health.GET.length).toBe(0);
  });

  it("imports nothing: no database, auth, environment or dependency check", () => {
    const source = readFileSync(join(process.cwd(), "src/app/api/health/route.ts"), "utf8");
    expect(source).not.toMatch(/^\s*import\b/m);
    expect(source).not.toMatch(/process\.env|supabase|fetch\(|cookies\(|headers\(/i);
  });

  it("is outside the proxy matcher", () => {
    const proxy = readFileSync(join(process.cwd(), "src/proxy.ts"), "utf8");
    const matcher = /matcher:\s*(\[[^\]]*\])/.exec(proxy)?.[1];
    expect(JSON.parse(matcher ?? "null")).toEqual(["/admin/:path*", "/vendor/:path*"]);
  });
});
