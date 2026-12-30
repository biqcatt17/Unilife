"use client";

import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import {
  buildHabitCoachSummary,
  getDefaultHabits,
  getLastNDays,
  toDateKey,
  type Habit,
} from "@/lib/habit-coaching";
import { getUserHabits, saveUserHabits } from "@/lib/firestore";
import {
  Check,
  Flame,
  RefreshCcw,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";

export default function HabitCoachPage() {
  const { user } = useAuth();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const loadHabits = async () => {
      try {
        const saved = await getUserHabits(user.uid);
        setHabits(saved.length > 0 ? saved : getDefaultHabits());
      } catch {
        setHabits(getDefaultHabits());
      } finally {
        setLoading(false);
      }
    };

    loadHabits();
  }, [user]);

  useEffect(() => {
    if (!user || loading) return;
    saveUserHabits(user.uid, habits).catch(() => undefined);
  }, [habits, user, loading]);

  const todayKey = toDateKey(new Date());
  const summary = useMemo(() => buildHabitCoachSummary(habits), [habits]);
  const last7Days = useMemo(() => getLastNDays(new Date(), 7), []);

  const toggleHabit = (habitId: string) => {
    setHabits((current) =>
      current.map((habit) => {
        if (habit.id !== habitId) return habit;

        const exists = habit.completedDates.includes(todayKey);
        return {
          ...habit,
          completedDates: exists
            ? habit.completedDates.filter((date) => date !== todayKey)
            : [...habit.completedDates, todayKey],
        };
      }),
    );
  };

  const resetHabits = () => setHabits(getDefaultHabits());

  const dailyBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    habits.forEach((habit) => {
      habit.completedDates.forEach((date) => {
        map.set(date, (map.get(date) ?? 0) + 1);
      });
    });
    return map;
  }, [habits]);

  if (loading || habits.length === 0) {
    return (
      <DashboardLayout>
        <div className="flex min-h-[40vh] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#d8c29a] border-t-[#8b5e1b]" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-4 rounded-[28px] border border-[#eadfc7] bg-[#fffdf8] p-5 shadow-[0_12px_35px_rgba(65,56,39,0.06)] md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8b5e1b]">Habit coach</p>
            <h1 className="mt-2 text-3xl font-bold text-[#30343b]">Build a rhythm that lasts.</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6d6d68]">
              Keep the healthy routines small, visible, and realistic. Consistency beats intensity.
            </p>
          </div>

          <button
            type="button"
            onClick={resetHabits}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#e6ddca] bg-white px-4 py-2.5 text-sm font-semibold text-[#4d4a45] transition hover:bg-[#f8f3ea]"
          >
            <RefreshCcw className="h-4 w-4" />
            Reset habits
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-[#e8e1d3] bg-white p-4 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#f3e7bf] text-[#8b5e1b]">
              <Target className="h-5 w-5" />
            </div>
            <p className="text-[28px] font-bold text-[#30343b]">{summary.completedToday}/{summary.totalHabits}</p>
            <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#7a7b75]">Done today</p>
          </div>

          <div className="rounded-2xl border border-[#e8e1d3] bg-white p-4 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#fce7d5] text-[#b45309]">
              <Flame className="h-5 w-5" />
            </div>
            <p className="text-[28px] font-bold text-[#30343b]">{summary.streak}d</p>
            <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#7a7b75]">Current streak</p>
          </div>

          <div className="rounded-2xl border border-[#e8e1d3] bg-white p-4 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#dff7ea] text-[#16724b]">
              <TrendingUp className="h-5 w-5" />
            </div>
            <p className="text-[28px] font-bold text-[#30343b]">{summary.completionRate}%</p>
            <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#7a7b75]">Completion rate</p>
          </div>

          <div className="rounded-2xl border border-[#e8e1d3] bg-white p-4 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#efe6ff] text-[#6f4dcf]">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="text-lg font-bold text-[#30343b]">{summary.bestHabit}</p>
            <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#7a7b75]">Strongest habit</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          <section className="rounded-[28px] border border-[#e8e1d3] bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8b5e1b]">Today’s habits</p>
                <h2 className="mt-2 text-xl font-bold text-[#30343b]">Keep the momentum light and real.</h2>
              </div>
            </div>

            <div className="space-y-3">
              {habits.map((habit) => {
                const isDone = habit.completedDates.includes(todayKey);
                return (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() => toggleHabit(habit.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition ${
                      isDone
                        ? "border-[#d9f1e7] bg-[#f1fbf6]"
                        : "border-[#ebe4d8] bg-[#fffdfb] hover:border-[#dcc79a] hover:bg-[#fffaf0]"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl ${
                          isDone ? "bg-[#1a9d69] text-white" : "bg-[#f3efe7] text-[#7b6d57]"
                        }`}
                      >
                        {isDone ? <Check className="h-4 w-4" /> : <span className="h-2.5 w-2.5 rounded-full bg-current" />}
                      </div>

                      <div>
                        <p className="text-base font-semibold text-[#30343b]">{habit.title}</p>
                        <p className="mt-1 text-sm text-[#6d6d68]">{habit.description}</p>
                        <p className="mt-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#8b5e1b]">
                          {habit.goal}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                        isDone ? "bg-[#dff7ea] text-[#16724b]" : "bg-[#f4efe7] text-[#7c6d57]"
                      }`}
                    >
                      {isDone ? "Done" : "Mark done"}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <aside className="rounded-[28px] border border-[#e8e1d3] bg-[#fffdf8] p-5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8b5e1b]">Coach note</p>
            <p className="mt-3 text-base leading-7 text-[#4b4f54]">{summary.coachMessage}</p>

            <div className="mt-6 rounded-2xl border border-[#e9e0d1] bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7a7b75]">7-day rhythm</p>
              <div className="mt-4 space-y-3">
                {last7Days.map((day) => {
                  const count = dailyBreakdown.get(day.key) ?? 0;
                  return (
                    <div key={day.key} className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[#30343b]">{day.shortLabel}</p>
                        <p className="text-[10px] text-[#8c8a82]">{day.label}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="h-2.5 w-20 overflow-hidden rounded-full bg-[#f2ecdf]">
                          <div
                            className="h-full rounded-full bg-[#b98a2e]"
                            style={{ width: `${Math.min((count / Math.max(habits.length, 1)) * 100, 100)}%` }}
                          />
                        </div>
                        <span className="w-8 text-right text-xs font-semibold text-[#5b5d62]">{count}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </DashboardLayout>
  );
}
