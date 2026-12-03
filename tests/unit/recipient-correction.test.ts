import { describe, expect, it, vi } from "vitest";

import {
  RECIPIENT_CORRECTED_EVENT,
  announceRecipientCorrected,
  normalizeRecipient,
  recipientEmailError,
} from "@/lib/recipientCorrection";

// TRACE-163: the form mirrors public.vendor_correct_recipient's normalization and format
// rule; the database remains the decision.
describe("recipient correction form rules", () => {
  it("normalizes the way the database does", () => {
    expect(normalizeRecipient("  Fixed@Example.COM ")).toBe("fixed@example.com");
  });

  it("accepts a well-formed corrected address", () => {
    expect(recipientEmailError("fixed@example.com", "typo@exmaple.com")).toBe("");
  });

  it("says nothing while the field is empty", () => {
    expect(recipientEmailError("   ", "typo@exmaple.com")).toBe("");
  });

  it.each([
    "not-an-address",
    "two words@example.com",
    "missing-dot@example",
    "@example.com",
    "name@",
    `${"a".repeat(250)}@example.com`,
  ])("refuses %s", (value) => {
    expect(recipientEmailError(value, "typo@exmaple.com")).toBe(
      "Enter a valid email address, such as name@example.com.",
    );
  });

  it("refuses the current recipient after normalizing", () => {
    expect(recipientEmailError(" TYPO@exmaple.com", "typo@exmaple.com")).toBe(
      "This is already the recipient. Enter the corrected address.",
    );
  });

  it("allows any valid address when there is no current recipient", () => {
    expect(recipientEmailError("fixed@example.com", null)).toBe("");
  });

  it("announces the corrected provider to sibling panels", () => {
    // The unit environment is Node; an EventTarget stands in for window.
    const target = new EventTarget();
    vi.stubGlobal("window", target);
    const listener = vi.fn();
    target.addEventListener(RECIPIENT_CORRECTED_EVENT, listener);
    announceRecipientCorrected("provider-1");
    vi.unstubAllGlobals();
    expect(listener).toHaveBeenCalledTimes(1);
    expect((listener.mock.calls[0][0] as CustomEvent).detail).toEqual({ contractorId: "provider-1" });
  });
});
