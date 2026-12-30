import { describe, it, expect } from "vitest";
import { buildMomentumSummary } from "@/lib/momentum";

describe("buildMomentumSummary", () => {
  it("returns a behind message when the student has missed study time and overdue tasks", () => {
    const summary = buildMomentumSummary({
      studyHours: 5,
      targetHours: 20,
      overdueTasks: 3,
      focusScore: 58,
      activeDays: 2,
      completedTasks: 1,
    });

    expect(summary.status).toBe("behind");
    expect(summary.headline).toContain("behind");
    expect(summary.actionLabel).toContain("focus");
    expect(summary.nextAction).toContain("focus");
  });

  it("returns an ahead message when the student is tracking well", () => {
    const summary = buildMomentumSummary({
      studyHours: 17,
      targetHours: 20,
      overdueTasks: 0,
      focusScore: 88,
      activeDays: 5,
      completedTasks: 6,
    });

    expect(summary.status).toBe("ahead");
    expect(summary.headline).toContain("ahead");
    expect(summary.actionLabel).toContain("plan");
    expect(summary.nextAction).toContain("plan");
  });
});
