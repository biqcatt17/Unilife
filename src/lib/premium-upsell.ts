export type PremiumUpsellInput = {
  overdueTasks?: number;
  studyHours?: number;
  focusScore?: number;
  attendanceRate?: number | null;
  avgGrade?: number | null;
};

export type PremiumUpsellSummary = {
  headline: string;
  subtitle: string;
  benefits: string[];
};

export function buildPremiumUpsellSummary({
  overdueTasks = 0,
  studyHours = 0,
  focusScore = 0,
  attendanceRate = null,
  avgGrade = null,
}: PremiumUpsellInput): PremiumUpsellSummary {
  const overdueCopy = overdueTasks > 0 ? `You have ${overdueTasks} overdue task${overdueTasks === 1 ? "" : "s"} — unlock a calmer plan.` : null;

  if (overdueCopy) {
    return {
      headline: overdueCopy,
      subtitle: "Let UniLife Plus sort your week by urgency so the biggest deadlines stop stealing focus.",
      benefits: [
        `Resolve ${overdueTasks} overdue task${overdueTasks === 1 ? "" : "s"} faster with priority-ranked planning`,
        "Weekly Insights with a focus score and personalized tips",
        "Smart planner that ranks tasks by urgency and course load",
      ],
    };
  }

  if (focusScore >= 80) {
    return {
      headline: "Your momentum is strong — keep it going with Plus.",
      subtitle: "Turn your current streak into a more consistent study rhythm with live performance feedback.",
      benefits: [
        "Keep the momentum going with Focus score and weekly trend tracking",
        "Weekly Insights with a focus score and personalized tips",
        "Attendance and grade trends in one place",
      ],
    };
  }

  if (studyHours < 10) {
    return {
      headline: "Your week needs a stronger rhythm — unlock a calmer plan.",
      subtitle: "UniLife Plus helps you spot the gaps before deadlines and pressure pile up.",
      benefits: [
        "Weekly Insights with a focus score and personalized tips",
        "Smart planner that ranks tasks by urgency and course load",
        "Build a steadier study streak before the workload spikes",
      ],
    };
  }

  const benefitExtras: string[] = [];
  if (attendanceRate !== null && attendanceRate < 80) {
    benefitExtras.push(`Attendance is ${attendanceRate}% — catch risk early before it affects your week`);
  }
  if (avgGrade !== null && avgGrade < 70) {
    benefitExtras.push(`Grade average is ${avgGrade.toFixed(0)}% — use the plan to lift the weakest course`);
  }

  return {
    headline: "Stay ahead of your semester with UniLife Plus.",
    subtitle: "The clearest way to keep study time, deadlines, and consistency in view is with one premium dashboard.",
    benefits: [
      "Weekly Insights with a focus score and personalized tips",
      "Smart planner that ranks tasks by urgency and course load",
      ...benefitExtras,
    ].slice(0, 3),
  };
}
