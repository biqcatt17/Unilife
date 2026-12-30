import { describe, it, expect } from "vitest";
import { isPlusActive, isPlusLapsed, isPremiumGrantActive } from "@/lib/subscription";
import type { PremiumGrant, Subscription } from "@/types";

function sub(overrides: Partial<Subscription> = {}): Subscription {
  return {
    plan: "plus",
    status: "active",
    startedAt: new Date(Date.now() - 15 * 86400000).toISOString(),
    currentPeriodEnd: new Date(Date.now() + 15 * 86400000).toISOString(),
    ...overrides,
  } as Subscription;
}

function grant(expiresAt: string): PremiumGrant {
  return { expiresAt, grantedAt: "2026-01-01T00:00:00.000Z", grantedBy: "admin-uid" };
}

describe("isPlusActive", () => {
  it("is true for an active subscription", () => {
    expect(isPlusActive(sub())).toBe(true);
  });

  it("is true for cancelled-but-within-paid-period", () => {
    expect(isPlusActive(sub({ status: "cancelled" }))).toBe(true);
  });

  it("is false once the period has expired", () => {
    expect(isPlusActive(sub({
      currentPeriodEnd: new Date(Date.now() - 86400000).toISOString(),
    }))).toBe(false);
  });

  it("is false for cancelled after the period ended", () => {
    expect(isPlusActive(sub({
      status: "cancelled",
      currentPeriodEnd: new Date(Date.now() - 86400000).toISOString(),
    }))).toBe(false);
  });

  it("is false for a non-plus plan", () => {
    expect(isPlusActive(sub({ plan: "free" as Subscription["plan"] }))).toBe(false);
  });

  it("is false for missing or null subscription", () => {
    expect(isPlusActive(undefined)).toBe(false);
    expect(isPlusActive(null)).toBe(false);
  });

  it("is false for past_due or incomplete status", () => {
    expect(isPlusActive(sub({ status: "past_due" as Subscription["status"] }))).toBe(false);
  });

  it("is true when currentPeriodEnd is absent but status is active", () => {
    expect(isPlusActive(sub({ currentPeriodEnd: undefined as unknown as string }))).toBe(true);
  });

  it("is true for a manual grant even without a Stripe subscription", () => {
    expect(isPlusActive(undefined, grant("2099-12-31T23:59:59.999Z"))).toBe(true);
  });

  it("does not grant access after the manual grant expires", () => {
    expect(isPlusActive(undefined, grant("2000-01-01T00:00:00.000Z"))).toBe(false);
  });
});

describe("isPremiumGrantActive", () => {
  it("returns false for a missing or invalid grant", () => {
    expect(isPremiumGrantActive(undefined)).toBe(false);
    expect(isPremiumGrantActive(grant("not-a-date"))).toBe(false);
  });
});

describe("isPlusLapsed", () => {
  it("is false for an active subscription", () => {
    expect(isPlusLapsed(sub())).toBe(false);
  });

  it("is true for a cancelled subscription", () => {
    expect(isPlusLapsed(sub({ status: "cancelled" }))).toBe(true);
  });

  it("is true for an active subscription whose period has expired", () => {
    expect(isPlusLapsed(sub({
      currentPeriodEnd: new Date(Date.now() - 86400000).toISOString(),
    }))).toBe(true);
  });

  it("is false for a non-plus plan", () => {
    expect(isPlusLapsed(sub({ plan: "free" as Subscription["plan"] }))).toBe(false);
  });

  it("is false for missing or null subscription", () => {
    expect(isPlusLapsed(undefined)).toBe(false);
    expect(isPlusLapsed(null)).toBe(false);
  });
});
