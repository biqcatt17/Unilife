import { describe, it, expect } from "vitest";
import { summarizeProductFunnel, PRODUCT_FUNNEL_STEPS } from "@/lib/product-funnel";

describe("summarizeProductFunnel", () => {
  it("calculates conversion rates across each activation step", () => {
    const events = [
      { event: "user_login_success", timestamp: "2026-11-12T10:00:00.000Z", payload: { route: "/dashboard" } },
      { event: "user_login_success", timestamp: "2026-11-12T10:05:00.000Z", payload: { route: "/dashboard" } },
      { event: "onboarding_completed", timestamp: "2026-11-12T10:10:00.000Z", payload: { route: "/focus" } },
      { event: "focus_session_started", timestamp: "2026-11-12T10:15:00.000Z", payload: { mode: "focus" } },
      { event: "focus_session_completed", timestamp: "2026-11-12T10:40:00.000Z", payload: { minutes: 25 } },
      { event: "study_session_logged", timestamp: "2026-11-12T10:45:00.000Z", payload: { hours: 0.42 } },
    ];

    const summary = summarizeProductFunnel(events);
    expect(summary.steps.length).toBe(PRODUCT_FUNNEL_STEPS.length);
    expect(summary.steps[0].count).toBe(2);
    expect(summary.steps[1].count).toBe(1);
    expect(summary.steps[2].count).toBe(1);
    expect(summary.steps[3].count).toBe(1);
    expect(summary.steps[4].count).toBe(1);
    expect(summary.steps[0].conversion).toBe(100);
    expect(summary.steps[1].conversion).toBe(50);
    expect(summary.steps[2].conversion).toBe(100);
    expect(summary.steps[3].conversion).toBe(100);
    expect(summary.steps[4].conversion).toBe(100);
  });
});
