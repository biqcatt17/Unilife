export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { toErrorResponse, verifyAuth, requirePlus } from "@/lib/api-auth";
import { isDateOnly } from "@/lib/request-validation";
import { getStudentDashboardSnapshot } from "@/lib/student-data";

type StudyLogRecord = { date: string; hours: number };
type TaskRecord = { title: string; dueDate: string; status: string; priority?: "high" | "medium" | "low" };
type AttendanceRecord = { date: string; status: "present" | "absent" | "late" };
type GradeRecord = { courseId: string; score: number; total: number; createdAt: string };
type ExpenseRecord = { amountUSD: number; category: string; expenseDate: string };

// Narrow guards: skip malformed documents instead of trusting casts.
function asStudyLog(data: Record<string, unknown>): StudyLogRecord | null {
  return isDateOnly(data.date) && typeof data.hours === "number" && Number.isFinite(data.hours)
    ? { date: data.date, hours: data.hours } : null;
}
function asTask(data: Record<string, unknown>): TaskRecord | null {
  return typeof data.title === "string" && isDateOnly(data.dueDate) && typeof data.status === "string"
    ? { title: data.title, dueDate: data.dueDate, status: data.status, priority: data.priority as TaskRecord["priority"] }
    : null;
}
function asAttendance(data: Record<string, unknown>): AttendanceRecord | null {
  const status = data.status;
  return isDateOnly(data.date) && (status === "present" || status === "absent" || status === "late")
    ? { date: data.date, status } : null;
}
function asGrade(data: Record<string, unknown>): GradeRecord | null {
  return typeof data.courseId === "string" && typeof data.score === "number" && Number.isFinite(data.score)
    && typeof data.total === "number" && Number.isFinite(data.total) && data.total > 0
    && typeof data.createdAt === "string"
    ? { courseId: data.courseId, score: data.score, total: data.total, createdAt: data.createdAt } : null;
}
function asExpense(data: Record<string, unknown>): ExpenseRecord | null {
  return typeof data.amountUSD === "number" && Number.isFinite(data.amountUSD)
    && typeof data.category === "string" && isDateOnly(data.expenseDate)
    ? { amountUSD: data.amountUSD, category: data.category, expenseDate: data.expenseDate } : null;
}

function dateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** ISO-8601 week identifier (weeks start Monday; week 1 contains the first Thursday). */
function isoWeekId(d: Date) {
  d.setHours(0, 0, 0, 0);
  const dayNum = (d.getDay() + 6) % 7; // Mon=0 … Sun=6
  const thursday = new Date(d);
  thursday.setDate(d.getDate() - dayNum + 3);
  const isoYear = thursday.getFullYear();
  const jan1 = new Date(isoYear, 0, 1);
  const week = Math.floor((thursday.getTime() - jan1.getTime()) / 86400000);
  return `${isoYear}-W${String(Math.floor(week / 7) + 1).padStart(2, "0")}`;
}

// ── Pure analytics ──────────────────────────────────────────

function computeInsights(records: {
  studyLogs: StudyLogRecord[];
  tasks: TaskRecord[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  expenses: ExpenseRecord[];
  startKey: string;
  endKey: string;
  weekAgo: Date;
}) {
  const { studyLogs, tasks, attendance, grades, expenses, startKey, endKey, weekAgo } = records;

  // ── Study ────────────────────────────────────────────────
  const totalHours = studyLogs.reduce((sum, log) => sum + (log.hours || 0), 0);
  const activeDays = new Set(studyLogs.map((log) => log.date)).size;
  const dailyHours = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(weekAgo);
    day.setDate(weekAgo.getDate() + i);
    const key = dateKey(day);
    return {
      date: key,
      hours: parseFloat(studyLogs.filter((log) => log.date === key).reduce((sum, log) => sum + (log.hours || 0), 0).toFixed(1)),
    };
  });

  // ── Tasks ────────────────────────────────────────────────
  const overdue = tasks.filter((task) => task.status !== "completed" && task.dueDate < endKey);
  const completedThisWeek = tasks.filter((task) => task.status === "completed" && task.dueDate >= startKey && task.dueDate <= endKey);

  // ── Attendance ───────────────────────────────────────────
  const presentCount = attendance.filter((record) => record.status === "present").length;
  const attendanceRate = attendance.length ? Math.round((presentCount / attendance.length) * 100) : null;

  // ── Grades (weighted average across all recorded assessments) ──
  const gradePcts = grades.map((grade) => (grade.total > 0 ? (grade.score / grade.total) * 100 : 0));
  const avgGrade = gradePcts.length ? gradePcts.reduce((sum, pct) => sum + pct, 0) / gradePcts.length : null;

  // ── Spending ─────────────────────────────────────────────
  const totalSpent = expenses.reduce((sum, expense) => sum + (expense.amountUSD || 0), 0);
  const byCategory = new Map<string, number>();
  for (const expense of expenses) {
    byCategory.set(expense.category, (byCategory.get(expense.category) ?? 0) + (expense.amountUSD || 0));
  }
  const topCategory = [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;

  // ── Focus score (0–100): study consistency, task follow-through, attendance ──
  const studyScore = Math.min((totalHours / 20) * 100, 100);           // 20h weekly goal
  const consistencyScore = (activeDays / 7) * 100;                      // days logged
  const taskScore = tasks.length
    ? Math.min((completedThisWeek.length / Math.max(overdue.length + completedThisWeek.length, 1)) * 100, 100)
    : 50;
  const attendanceScore = attendanceRate ?? 70;
  const focusScore = Math.round(studyScore * 0.35 + consistencyScore * 0.25 + taskScore * 0.2 + attendanceScore * 0.2);

  const bestDay = [...dailyHours].sort((a, b) => b.hours - a.hours)[0];

  return {
    focusScore,
    study: { totalHours: parseFloat(totalHours.toFixed(1)), activeDays, dailyHours },
    tasks: { overdue: overdue.length, completedThisWeek: completedThisWeek.length },
    attendanceRate,
    avgGrade,
    spending: { totalSpent, topCategory },
    bestDay,
  };
}

function buildTips(metrics: {
  overdueCount: number;
  activeDays: number;
  totalHours: number;
  attendanceRate: number | null;
  avgGrade: number | null;
  topCategory: [string, number] | null;
  totalSpent: number;
}): string[] {
  const tips: string[] = [];
  if (metrics.overdueCount > 0) tips.push(`You have ${metrics.overdueCount} overdue task${metrics.overdueCount > 1 ? "s" : ""}. Clear the oldest one first — it is the cheapest win this week.`);
  if (metrics.activeDays <= 2) tips.push("You studied on fewer than 3 days. Two 45-minute sessions on empty days would lift your consistency the most.");
  else if (metrics.totalHours < 10) tips.push("Study time is below 10h. Adding one focused hour per day closes the gap to your 20h goal.");
  if (metrics.attendanceRate !== null && metrics.attendanceRate < 80) tips.push(`Attendance is ${metrics.attendanceRate}%. Skipping classes costs more review time later than attending costs now.`);
  if (metrics.avgGrade !== null && metrics.avgGrade < 70) tips.push(`Grade average is ${metrics.avgGrade.toFixed(0)}%. Prioritize assessments in your lowest-scoring course this week.`);
  if (metrics.topCategory && metrics.totalSpent > 50) tips.push(`Biggest spend this week was ${metrics.topCategory[0]} ($${metrics.topCategory[1].toFixed(0)}). A small cap there keeps the month on budget.`);
  if (tips.length === 0) tips.push("Strong week across the board. Bank the streak and plan next week's deadlines before Monday.");
  return tips;
}

// ── Firestore I/O ───────────────────────────────────────────

async function loadFocusHistory(uid: string): Promise<{ weekId: string; score: number }[]> {
  try {
    const histSnap = await adminDb.collection("users").doc(uid)
      .collection("focusScores").orderBy("weekId", "desc").limit(8).get();
    return histSnap.docs.map(d => ({ weekId: d.data().weekId as string, score: d.data().score as number })).reverse();
  } catch (err) {
    // History is optional; log so missing-index or permission issues are diagnosable.
    console.warn("Failed to read focus score history", err);
    return [];
  }
}

async function persistFocusScore(uid: string, weekId: string, score: number, weekEnd: string) {
  try {
    await adminDb.collection("users").doc(uid)
      .collection("focusScores").doc(weekId).set({
        weekId,
        score,
        weekEnd,
        updatedAt: new Date().toISOString(),
      }, { merge: true });
  } catch (err) {
    // Snapshot failure must not break insights, but should be visible in logs.
    console.warn("Failed to persist focus score snapshot", err);
  }
}

// ── Route handler ───────────────────────────────────────────

export async function GET(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    await requirePlus(uid);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 6);
    const startKey = dateKey(weekAgo);
    const endKey = dateKey(today);

    const snapshot = await getStudentDashboardSnapshot(uid);

    const studyLogs = snapshot.studyLogs
      .map((log) => ({ date: log.date, hours: log.hours }))
      .filter((log) => log.date >= startKey && log.date <= endKey);
    const tasks = snapshot.tasks
      .map((task) => ({ title: task.title, dueDate: task.dueDate, status: task.status, priority: task.priority }))
      .filter((task) => task.dueDate >= startKey || task.status !== "completed");
    const attendance = snapshot.attendance
      .map((record) => ({ date: record.date, status: record.status }))
      .filter((record) => record.date >= startKey && record.date <= endKey);
    const grades = snapshot.grades
      .map((grade) => ({ courseId: grade.courseId, score: grade.score, total: grade.total, createdAt: grade.createdAt }))
      .filter((grade) => typeof grade.createdAt === "string");
    const expenses = snapshot.expenses
      .map((expense) => ({ amountUSD: expense.amountUSD, category: expense.category, expenseDate: expense.expenseDate }))
      .filter((expense) => expense.expenseDate >= startKey && expense.expenseDate <= endKey);

    const insights = computeInsights({ studyLogs, tasks, attendance, grades, expenses, startKey, endKey, weekAgo });

    const tips = buildTips({
      overdueCount: insights.tasks.overdue,
      activeDays: insights.study.activeDays,
      totalHours: insights.study.totalHours,
      attendanceRate: insights.attendanceRate,
      avgGrade: insights.avgGrade,
      topCategory: insights.spending.topCategory,
      totalSpent: insights.spending.totalSpent,
    });

    // Persist weekly score snapshot (one per ISO week) for trend history.
    await persistFocusScore(uid, isoWeekId(new Date()), insights.focusScore, endKey);

    // Read trend history (last 8 weekly snapshots)
    const history = await loadFocusHistory(uid);

    return NextResponse.json({
      weekStart: startKey,
      weekEnd: endKey,
      focusScore: insights.focusScore,
      study: insights.study,
      tasks: insights.tasks,
      attendanceRate: insights.attendanceRate,
      avgGrade: insights.avgGrade !== null ? parseFloat(insights.avgGrade.toFixed(1)) : null,
      spending: {
        totalUSD: parseFloat(insights.spending.totalSpent.toFixed(2)),
        topCategory: insights.spending.topCategory?.[0] ?? null,
        topCategoryUSD: insights.spending.topCategory ? parseFloat(insights.spending.topCategory[1].toFixed(2)) : null,
      },
      bestDay: insights.bestDay?.hours ? insights.bestDay : null,
      history,
      tips,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
