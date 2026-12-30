export type HabitKind = "daily" | "focus" | "review";

export interface Habit {
  id: string;
  title: string;
  description: string;
  goal: string;
  kind: HabitKind;
  completedDates: string[];
}

export interface HabitCoachSummary {
  totalHabits: number;
  completedToday: number;
  completionRate: number;
  streak: number;
  bestHabit: string;
  coachMessage: string;
}

export const DEFAULT_HABIT_TEMPLATES: Omit<Habit, "completedDates">[] = [
  {
    id: "focus-sprint",
    title: "Focus sprint",
    description: "Complete one deep-work block without checking your phone.",
    goal: "1 focused session",
    kind: "focus",
  },
  {
    id: "review-notes",
    title: "Review notes",
    description: "Spend ten minutes revising a class topic or lecture summary.",
    goal: "10 minutes of review",
    kind: "review",
  },
  {
    id: "one-priority-task",
    title: "Finish one task",
    description: "Clear one meaningful task before the day is done.",
    goal: "1 priority task",
    kind: "daily",
  },
  {
    id: "study-check-in",
    title: "Study check-in",
    description: "Log your progress and reflect on what felt productive.",
    goal: "1 progress update",
    kind: "daily",
  },
];

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getDefaultHabits(): Habit[] {
  return DEFAULT_HABIT_TEMPLATES.map((habit) => ({
    ...habit,
    completedDates: [],
  }));
}

export function calculateHabitStreak(habits: Habit[], referenceDate: Date = new Date()): number {
  if (habits.length === 0) return 0;

  let streak = 0;
  const cursor = new Date(referenceDate);

  while (true) {
    const key = toDateKey(cursor);
    const completed = habits.some((habit) => habit.completedDates.includes(key));

    if (!completed) break;

    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

export function getLastNDays(referenceDate: Date = new Date(), count = 7) {
  const dates: { key: string; label: string; shortLabel: string }[] = [];

  for (let index = count - 1; index >= 0; index -= 1) {
    const date = new Date(referenceDate);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - index);

    const key = toDateKey(date);
    dates.push({
      key,
      label: date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
      shortLabel: date.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 3),
    });
  }

  return dates;
}

export function buildHabitCoachSummary(
  habits: Habit[],
  referenceDate: Date = new Date(),
): HabitCoachSummary {
  const todayKey = toDateKey(referenceDate);
  const totalHabits = habits.length;
  const completedToday = habits.filter((habit) => habit.completedDates.includes(todayKey)).length;
  const completionRate = totalHabits === 0 ? 0 : Math.round((completedToday / totalHabits) * 100);
  const streak = calculateHabitStreak(habits, referenceDate);

  const bestHabit =
    habits.length === 0
      ? "No habits yet"
      : [...habits].sort((a, b) => b.completedDates.length - a.completedDates.length)[0].title;

  let coachMessage = "Your routine is still flexible. One small win today will build momentum.";

  if (totalHabits === 0) {
    coachMessage = "Add a few habits to start building your rhythm and momentum.";
  } else if (completedToday === totalHabits) {
    coachMessage = `Excellent — ${bestHabit} is leading your streak and you finished every habit today.`;
  } else if (streak >= 3) {
    coachMessage = `${bestHabit} is your strongest habit right now. Keep the streak alive with one more small win.`;
  } else if (completedToday > 0) {
    coachMessage = `${bestHabit} is showing momentum. Pick one easy win to keep your routine alive.`;
  }

  return {
    totalHabits,
    completedToday,
    completionRate,
    streak,
    bestHabit,
    coachMessage,
  };
}
