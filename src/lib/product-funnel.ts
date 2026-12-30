export const PRODUCT_FUNNEL_STEPS = [
  { key: "user_login_success", label: "Login" },
  { key: "onboarding_completed", label: "Onboarding" },
  { key: "focus_session_started", label: "Focus started" },
  { key: "focus_session_completed", label: "Focus completed" },
  { key: "study_session_logged", label: "Study logged" },
] as const;

export type FunnelEvent = {
  event: string;
  timestamp: string;
  payload?: Record<string, unknown>;
};

export function summarizeProductFunnel(events: FunnelEvent[]) {
  const steps = PRODUCT_FUNNEL_STEPS.map((step, index) => {
    const count = events.filter(event => event.event === step.key).length;
    const previousCount = index === 0 ? count : events.filter(event => event.event === PRODUCT_FUNNEL_STEPS[index - 1].key).length;
    const conversion = previousCount > 0 ? Math.round((count / previousCount) * 100) : 100;

    return {
      ...step,
      count,
      conversion,
      previousCount,
    };
  });

  return {
    steps,
    totalEvents: events.length,
  };
}
