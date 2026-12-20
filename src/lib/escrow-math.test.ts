import { describe, expect, it } from "vitest";
import { usd, usdcFor } from "./escrow-math";

describe("escrow amounts", () => {
  it("converts XLM to USDC at the Reflector rate, rounding up to the cent", () => {
    expect(usdcFor(25, 0.1182)).toBe(2.96); // 2.955 → 2.96
    expect(usdcFor(10, 0.1)).toBe(1);
    expect(usdcFor(0.1, 0.01)).toBe(0.01); // never below one cent
  });
  it("formats dollars", () => {
    expect(usd(2.5)).toBe("$2.50");
  });
});
