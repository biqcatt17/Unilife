export type FirstValueState = {
  hasFocusSessions: boolean;
  hasStudyLogs: boolean;
  hasTasks: boolean;
};

export function getFirstValueAction(state: FirstValueState) {
  if (!state.hasFocusSessions && !state.hasStudyLogs && !state.hasTasks) {
    return {
      headline: "Start your first focus session",
      description: "Your first 25 minutes create the momentum that makes the rest of the week feel easier.",
      route: "/focus",
      cta: "Start focus",
    };
  }

  if (state.hasFocusSessions || state.hasStudyLogs) {
    return {
      headline: "Review your plan",
      description: "Keep the streak alive by protecting the next study block before the next deadline hits.",
      route: "/planner",
      cta: "Review plan",
    };
  }

  return {
    headline: "Capture the next task",
    description: "A clear next step makes the rest of the day feel lighter and more doable.",
    route: "/tasks",
    cta: "Add task",
  };
}
