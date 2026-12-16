import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// next.config.ts exports a function of the Next.js phase (TRACE-170, Phase 8 S3a), so each
// case calls it with the production build phase.
const config = async () => (await import("../next.config.ts")).default("phase-production-build");

describe("opt-in build worker limit", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllEnvs());

  it("preserves the default configuration when unset", async () => {
    vi.stubEnv("MERCURIUS_BUILD_WORKERS", "");
    const resolved = await config();
    expect(resolved.experimental).toEqual({ agentUpgrade: "security" });
    expect(Object.keys(resolved).sort()).toEqual(["experimental", "headers", "poweredByHeader"]);
  });

  it.each(["1", "16"])("accepts %s workers", async (workers) => {
    vi.stubEnv("MERCURIUS_BUILD_WORKERS", workers);
    expect((await config()).experimental.cpus).toBe(Number(workers));
  });

  it.each(["0", "17", "2.5"])("rejects invalid worker count %s", async (workers) => {
    vi.stubEnv("MERCURIUS_BUILD_WORKERS", workers);
    await expect(import("../next.config.ts")).rejects.toThrow("MERCURIUS_BUILD_WORKERS must be an integer from 1 to 16.");
  });
});
