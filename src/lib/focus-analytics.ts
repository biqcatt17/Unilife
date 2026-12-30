import type { FocusSession } from "@/types";

export interface FocusSummary {
  totalMinutes: number;
  activeDays: number;
  averageMinutes: number;
  streak: number;
  bestDay: { date: string; minutes: number } | null;
  recentSessions: FocusSession[];
}

function dayKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function buildFocusSummary(sessions: FocusSession[], today = new Date()): FocusSummary {
  const ordered = [...sessions].sort((a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime());
  const recentSessions = ordered.filter((session) => {
    const completedAt = new Date(session.completedAt);
    const cutoff = new Date(today);
    cutoff.setDate(cutoff.getDate() - 29);
    return completedAt >= cutoff;
  });

  const totalsByDate = new Map<string, number>();
  for (const session of ordered) {
    const key = dayKey(new Date(session.completedAt));
    totalsByDate.set(key, (totalsByDate.get(key) ?? 0) + session.minutes);
  }

  const activeDays = totalsByDate.size;
  const totalMinutes = ordered.reduce((sum, session) => sum + session.minutes, 0);
  const averageMinutes = ordered.length > 0 ? Number((totalMinutes / ordered.length).toFixed(2)) : 0;

  let streak = 0;
  const seen = new Set([...totalsByDate.keys()].sort((a, b) => a.localeCompare(b)));
  const cursor = new Date(today);
  while (true) {
    const key = dayKey(cursor);
    if (!seen.has(key)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const bestDay = [...totalsByDate.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;

  return {
    totalMinutes,
    activeDays,
    averageMinutes,
    streak,
    bestDay: bestDay ? { date: bestDay[0], minutes: bestDay[1] } : null,
    recentSessions,
  };
}
