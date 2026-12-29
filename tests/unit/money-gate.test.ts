import { describe, expect, it } from "vitest";
import { eventMatchesMode, moneyGate, sessionMatchesMode, type MoneyGateNames, type MoneyUse } from "../../supabase/functions/_shared/moneyGate";

// Synthetic values only: assembled so that no string here has the shape of a real key.
const TEST_KEY = "sk_test_" + "synthetic", LIVE_KEY = "sk_live_" + "synthetic";
const open = (env: Partial<Record<MoneyGateNames, string>>, use: MoneyUse = "new_payment") => moneyGate(name => env[name], use);

describe("#379 one gate for every function that can reach the card processor", () => {
  it("is closed when nothing is set, whatever key is present", () => {
    for (const key of [undefined, "", TEST_KEY, LIVE_KEY]) for (const use of ["new_payment", "existing_payment"] as const) {
      expect(open({ STRIPE_SECRET_KEY: key }, use)).toEqual({ open: false, code: "MONEY_NOT_ACTIVATED" });
      expect(open({ STRIPE_SECRET_KEY: key, MERCURIUS_LIVE_CHECKOUT: "enabled" }, use)).toEqual({ open: false, code: "MONEY_NOT_ACTIVATED" });
    }
  });
  it("accepts only the exact mode names", () => {
    for (const mode of ["", " ", "LIVE", "Test", "live ", "true", "1", "production"]) expect(open({ MERCURIUS_MONEY_MODE: mode, STRIPE_SECRET_KEY: LIVE_KEY, MERCURIUS_LIVE_CHECKOUT: "enabled" }).open).toBe(false);
  });
  it("test mode works as before and needs no second switch", () => {
    expect(open({ MERCURIUS_MONEY_MODE: "test", STRIPE_SECRET_KEY: ` ${TEST_KEY}\n` })).toEqual({ open: true, mode: "test", key: TEST_KEY });
  });
  it("refuses every mismatch of mode and key", () => {
    const wrong = { test: [undefined, "", LIVE_KEY, "sk_test_", "pk_test_" + "x", "rk_test_" + "x", "synthetic"], live: [undefined, "", TEST_KEY, "sk_live_", "pk_live_" + "x", "rk_live_" + "x", "synthetic"] };
    for (const mode of ["test", "live"] as const) for (const key of wrong[mode]) for (const use of ["new_payment", "existing_payment"] as const) {
      expect(open({ MERCURIUS_MONEY_MODE: mode, STRIPE_SECRET_KEY: key, MERCURIUS_LIVE_CHECKOUT: "enabled" }, use)).toEqual({ open: false, code: "PROVIDER_KEY_MISMATCH" });
    }
  });
  it("live mode alone serves payments already taken but starts no new one", () => {
    const live = { MERCURIUS_MONEY_MODE: "live", STRIPE_SECRET_KEY: LIVE_KEY };
    expect(open(live, "existing_payment")).toEqual({ open: true, mode: "live", key: LIVE_KEY });
    for (const value of [undefined, "", "true", "Enabled", "enabled "]) expect(open({ ...live, MERCURIUS_LIVE_CHECKOUT: value })).toEqual({ open: false, code: "LIVE_CHECKOUT_OFF" });
    expect(open({ ...live, MERCURIUS_LIVE_CHECKOUT: "enabled" })).toEqual({ open: true, mode: "live", key: LIVE_KEY });
  });
  it("matches events and saved sessions to the mode", () => {
    expect([eventMatchesMode(false, "test"), eventMatchesMode(true, "live")]).toEqual([true, true]);
    expect([eventMatchesMode(true, "test"), eventMatchesMode(false, "live"), eventMatchesMode(undefined, "test"), eventMatchesMode("true", "live")]).toEqual([false, false, false, false]);
    expect([sessionMatchesMode(null, "live"), sessionMatchesMode("cs_test_a", "test"), sessionMatchesMode("cs_live_a", "live")]).toEqual([true, true, true]);
    expect([sessionMatchesMode("cs_test_a", "live"), sessionMatchesMode("cs_live_a", "test")]).toEqual([false, false]);
  });
});
