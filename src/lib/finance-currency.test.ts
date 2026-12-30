import { describe, expect, it } from "vitest";
import { convertLocalToUSD, getExpenseDisplayAmount } from "@/lib/finance-currency";

describe("finance currency conversion", () => {
  it("converts local amounts to USD while preserving sub-cent values", () => {
    expect(convertLocalToUSD(4100, 4100)).toBe(1);
    expect(convertLocalToUSD(1, 4100)).toBe(0.000244);
    expect(convertLocalToUSD(360, 36)).toBe(10);
  });

  it("keeps the recorded local amount when displaying its original currency", () => {
    expect(getExpenseDisplayAmount({
      amountUSD: 1,
      amountLocal: 4100,
      currencyCode: "KHR",
    }, "KHR", 4200)).toBe(4100);
  });

  it("converts old or different-currency expenses using the current rate", () => {
    expect(getExpenseDisplayAmount({ amountUSD: 2 }, "THB", 36)).toBe(72);
    expect(getExpenseDisplayAmount({
      amountUSD: 1,
      amountLocal: 4100,
      currencyCode: "KHR",
    }, "THB", 36)).toBe(36);
  });
});
