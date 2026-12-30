import { describe, it, expect } from "vitest";
import { buildPremiumUpsellSummary } from "@/lib/premium-upsell";

describe("buildPremiumUpsellSummary", () => {
  it("shows the urgent workload message when there are overdue tasks", () => {
    const summary = buildPremiumUpsellSummary({
      overdueTasks: 3,
      studyHours: 6,
      focusScore: 62,
      attendanceRate: 74,
      avgGrade: 76,
    });

    expect(summary.headline).toContain("overdue");
    expect(summary.benefits.some((benefit) => benefit.includes("Weekly Insights"))).toBe(true);
  });

  it("shows a positive momentum message when the student is tracking well", () => {
    const summary = buildPremiumUpsellSummary({
      overdueTasks: 0,
      studyHours: 17,
      focusScore: 88,
      attendanceRate: 94,
      avgGrade: 83,
    });

    expect(summary.headline).toContain("momentum");
    expect(summary.benefits.some((benefit) => benefit.includes("Focus score"))).toBe(true);
  });
});
