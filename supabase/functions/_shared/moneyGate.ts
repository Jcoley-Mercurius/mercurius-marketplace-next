/**
 * #379: the one place that decides whether an Edge function may use the card processor.
 *
 * Two switches, both off unless set to the exact value:
 * - MERCURIUS_MONEY_MODE ("test" or "live") lets payments already taken be served: events and refunds.
 * - MERCURIUS_LIVE_CHECKOUT ("enabled") is also needed, in live mode only, to start a new card payment.
 * Closing the second stops new payments while refunds and processor events keep working.
 *
 * The secret key must be of the same kind as the mode. Nothing here contacts the processor, and no
 * refusal repeats a configured value.
 */
export type MoneyMode = "test" | "live";
export type MoneyUse = "new_payment" | "existing_payment";
export type MoneyGateNames = "MERCURIUS_MONEY_MODE" | "MERCURIUS_LIVE_CHECKOUT" | "STRIPE_SECRET_KEY";
export type MoneyGate =
  | Readonly<{ open: true; mode: MoneyMode; key: string }>
  | Readonly<{ open: false; code: "MONEY_NOT_ACTIVATED" | "LIVE_CHECKOUT_OFF" | "PROVIDER_KEY_MISMATCH" }>;

const KEY_PREFIX: Record<MoneyMode, string> = { test: "sk_test_", live: "sk_live_" };

export function moneyGate(read: (name: MoneyGateNames) => string | undefined, use: MoneyUse): MoneyGate {
  const mode = read("MERCURIUS_MONEY_MODE");
  if (mode !== "test" && mode !== "live") return { open: false, code: "MONEY_NOT_ACTIVATED" };
  if (mode === "live" && use === "new_payment" && read("MERCURIUS_LIVE_CHECKOUT") !== "enabled") return { open: false, code: "LIVE_CHECKOUT_OFF" };
  const key = read("STRIPE_SECRET_KEY")?.trim() ?? "";
  if (!key.startsWith(KEY_PREFIX[mode]) || key.length === KEY_PREFIX[mode].length) return { open: false, code: "PROVIDER_KEY_MISMATCH" };
  return { open: true, mode, key };
}

/** An event or saved session from the other mode never touches this mode's records. */
export function eventMatchesMode(livemode: unknown, mode: MoneyMode): boolean {
  return typeof livemode === "boolean" && livemode === (mode === "live");
}
export function sessionMatchesMode(sessionId: string | null, mode: MoneyMode): boolean {
  return sessionId === null || sessionId.startsWith("cs_live_") === (mode === "live");
}
