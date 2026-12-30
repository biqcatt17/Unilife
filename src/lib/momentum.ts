export type MomentumStatus = "ahead" | "on-track" | "behind";

export type MomentumSummary = {
  status: MomentumStatus;
  headline: string;
  subtext: string;
  actionLabel: string;
  actionHref: string;
  nextAction: string;
  progressPct: number;
};

export function buildMomentumSummary({
  studyHours,
  targetHours = 20,
  overdueTasks = 0,
  focusScore = 0,
  activeDays = 0,
  completedTasks = 0,
}: {
  studyHours: number;
  targetHours?: number;
  overdueTasks?: number;
  focusScore?: number;
  activeDays?: number;
  completedTasks?: number;
}): MomentumSummary {
  const progressPct = Math.min((studyHours / Math.max(targetHours, 1)) * 100, 100);

  if (overdueTasks > 0 || focusScore < 60 || activeDays < 3 || progressPct < 45) {
    return {
      status: "behind",
      headline: "You’re behind your rhythm this week.",
      subtext: "A short focus block today will create the momentum you need before deadlines stack up.",
      actionLabel: "Start a focus session",
      actionHref: "/focus",
      nextAction: "Start a focus session and clear the most urgent task first.",
      progressPct,
    };
  }

  if (progressPct >= 80 || focusScore >= 80 || completedTasks >= 5) {
    return {
      status: "ahead",
      headline: "You’re ahead of pace.",
      subtext: "Keep the streak alive with one quick plan review and a clear next study block.",
      actionLabel: "Review your plan",
      actionHref: "/planner",
      nextAction: "Review your plan and protect the streak with the next study block.",
      progressPct,
    };
  }

  return {
    status: "on-track",
    headline: "You’re on track.",
    subtext: "A small extra push today will keep your week steady and consistent.",
    actionLabel: "Keep the plan moving",
    actionHref: "/planner",
    nextAction: "Keep the plan moving with one small study block before the next deadline.",
    progressPct,
  };
}
