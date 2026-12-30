import { describe, expect, it } from "vitest";
import { buildHabitCoachSummary, getDefaultHabits } from "@/lib/habit-coaching";
import { buildFocusSummary } from "@/lib/focus-analytics";

describe("getDefaultHabits", () => {
  it("returns a small set of student habits with clear goals", () => {
    const habits = getDefaultHabits();

    expect(habits.length).toBeGreaterThanOrEqual(3);
    expect(habits.every((habit) => habit.title.length > 0)).toBe(true);
    expect(habits.every((habit) => habit.goal.length > 0)).toBe(true);
  });
});

describe("buildHabitCoachSummary", () => {
  it("computes completion, streak, and the best-performing habit", () => {
    const today = new Date("2026-11-12T12:00:00Z");
    const habits = [
      {
        id: "focus",
        title: "Focus sprint",
        description: "Complete one deep work block.",
        goal: "1x focused study session",
        kind: "focus" as const,
        completedDates: ["2026-11-10", "2026-11-11", "2026-11-12"],
      },
      {
        id: "review",
        title: "Review notes",
        description: "Review class notes for 10 minutes.",
        goal: "10 minutes of review",
        kind: "review" as const,
        completedDates: ["2026-11-11", "2026-11-12"],
      },
      {
        id: "task",
        title: "Finish one task",
        description: "Complete a priority task before the day ends.",
        goal: "1 task completed",
        kind: "daily" as const,
        completedDates: ["2026-11-12"],
      },
    ];

    const summary = buildHabitCoachSummary(habits, today);

    expect(summary.totalHabits).toBe(3);
    expect(summary.completedToday).toBe(3);
    expect(summary.completionRate).toBe(100);
    expect(summary.streak).toBeGreaterThanOrEqual(2);
    expect(summary.bestHabit).toBe("Focus sprint");
    expect(summary.coachMessage.toLowerCase()).toContain("focus sprint");
  });
});

describe("buildFocusSummary", () => {
  it("aggregates recent focus sessions into a consistent student summary", () => {
    const today = new Date("2026-11-12T12:00:00Z");
    const sessions = [
      { id: "1", userId: "u1", minutes: 25, mode: "focus" as const, completedAt: "2026-11-10T09:00:00.000Z" },
      { id: "2", userId: "u1", minutes: 50, mode: "focus" as const, completedAt: "2026-11-11T10:00:00.000Z" },
      { id: "3", userId: "u1", minutes: 25, mode: "focus" as const, completedAt: "2026-11-12T09:00:00.000Z" },
    ];

    const summary = buildFocusSummary(sessions, today);

    expect(summary.totalMinutes).toBe(100);
    expect(summary.activeDays).toBe(3);
    expect(summary.averageMinutes).toBe(33.33);
    expect(summary.streak).toBeGreaterThanOrEqual(2);
    expect(summary.bestDay?.minutes).toBe(50);
  });
});
