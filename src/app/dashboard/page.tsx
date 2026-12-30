"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { getEvents } from "@/lib/api";
import { isPlusActive, isPremiumGrantActive } from "@/lib/subscription";
import { getStudentDashboardSnapshot } from "@/lib/student-data";
import { buildPremiumUpsellSummary } from "@/lib/premium-upsell";
import { buildMomentumSummary } from "@/lib/momentum";
import { getFirstValueAction } from "@/lib/first-value-flow";
import { trackProductEvent } from "@/lib/product-analytics";
import { Announcement } from "@/types";
import {
  BookOpen, CheckSquare, TrendingUp, Calendar,
  Clock, ArrowRight, Flame, Star, X,
  MapPin, ChevronRight, AlertTriangle, Wallet, BookMarked, Bell, GraduationCap, Sparkles, Crown, Download,
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import NotificationBanner, { useDashboardNotifications } from "@/components/ui/NotificationBanner";
import { ShareReportButton } from "@/components/insights/ShareReport";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip,
} from "recharts";

// ─── Helpers ──────────────────────────────────────────────────
function pct(s: number, t: number) { return t > 0 ? (s / t) * 100 : 0; }

// ─── Weekly insights (Plus) ──────────────────────────────────
import { InsightsSkeleton } from "@/components/ui/Skeleton";

type InsightsData = {
  focusScore: number;
  study: { totalHours: number; activeDays: number };
  tasks: { overdue: number; completedThisWeek: number };
  attendanceRate: number | null;
  avgGrade: number | null;
  spending: { totalUSD: number; topCategory: string | null; topCategoryUSD: number | null };
  bestDay: { date: string; hours: number } | null;
  history?: { weekId: string; score: number }[];
  tips: string[];
};


function calcStreak(logs: { date: string }[]) {
  const dates = new Set(logs.map(l => l.date));
  let streak = 0;
  const d = new Date();
  while (true) {
    const key = d.toISOString().split("T")[0];
    if (!dates.has(key)) break;
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

function getWeekDays() {
  const today = new Date();
  const day   = today.getDay();
  const mon   = new Date(today);
  mon.setDate(today.getDate() - ((day + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    return {
      date:  d.toISOString().split("T")[0],
      label: d.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 1),
    };
  });
}

// day-of-week index → short label matching Course.days format
const DOW_TO_DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// ─── Progress ring ────────────────────────────────────────────
function Ring({ pct: p, size = 56, stroke = 5, color = "#3B82F6", trackColor = "#f1f5f9" }: {
  pct: number; size?: number; stroke?: number; color?: string; trackColor?: string;
}) {
  const r    = (size - stroke) / 2;
  const cx   = size / 2;
  const circ = 2 * Math.PI * r;
  const dash = (p / 100) * circ;
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={cx} cy={cx} r={r} fill="none" stroke={trackColor} strokeWidth={stroke} />
      <circle cx={cx} cy={cx} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
        style={{ transition: "stroke-dasharray 0.6s ease" }} />
    </svg>
  );
}

// ─── Stat card ────────────────────────────────────────────────
function StatCard({ href, icon: Icon, value, label, color, loading }: {
  href: string; icon: React.ElementType; value: string | number;
  label: string; color: { text: string; bg: string; accent: string }; loading: boolean;
}) {
  return (
    <Link href={href}
      className="group relative paper-card p-4 card-lift transition-all duration-200">
      <div className="flex items-center justify-between mb-3">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: color.bg }}>
          <Icon className="w-4 h-4" style={{ color: color.text }} />
        </div>
        <ChevronRight size={13} className="text-slate-300 group-hover:text-slate-400 group-hover:translate-x-0.5 transition-all" />
      </div>
      {loading ? (
        <div className="h-7 w-14 bg-slate-100 rounded animate-pulse mb-1" />
      ) : (
        <p className="text-[26px] font-bold leading-none mb-1 text-slate-900">{value}</p>
      )}
      <p className="text-[12px] text-slate-500 font-medium uppercase tracking-[0.14em]">{label}</p>
    </Link>
  );
}

// ─── Section card ─────────────────────────────────────────────
function Card({ title, href, linkLabel = "See all", icon: Icon, iconBg, iconColor, children, loading, skeleton }: {
  title: string; href: string; linkLabel?: string;
  icon: React.ElementType; iconBg: string; iconColor: string;
  children: React.ReactNode; loading: boolean;
  skeleton?: React.ReactNode;
}) {
  return (
    <div className="paper-card p-5 card-lift">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${iconBg}`}>
            <Icon className={`w-3.5 h-3.5 ${iconColor}`} />
          </div>
          <h2 className="handwritten text-slate-800 text-[1.5rem] leading-none tracking-wide">{title}</h2>
        </div>
        <Link href={href} className="flex items-center gap-0.5 text-[11px] font-medium hover:underline" style={{ color: "#8b5e1b" }}>
          {linkLabel} <ArrowRight size={11} />
        </Link>
      </div>
      {loading ? (skeleton ?? <div className="space-y-2.5">{[1,2,3].map(i => <div key={i} className="h-10 bg-slate-100 rounded-xl animate-pulse" />)}</div>) : children}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────
export default function DashboardPage() {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);

  const [courses,       setCourses]       = useState<any[]>([]);
  const [tasks,         setTasks]         = useState<any[]>([]);
  const [focusSessions, setFocusSessions] = useState<any[]>([]);
  const [attendance,    setAttendance]    = useState<any[]>([]);
  const [events,        setEvents]        = useState<any[]>([]);
  const [grades,        setGrades]        = useState<any[]>([]);
  const [studyLogs,     setStudyLogs]     = useState<any[]>([]);
  const [expenses,      setExpenses]      = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dismissedAnn,  setDismissedAnn]  = useState<string | null>(null);
  const [joinCode,      setJoinCode]      = useState("");
  const [joining,       setJoining]       = useState(false);
  const [insights,      setInsights]      = useState<InsightsData | null>(null);
  const [insightsError, setInsightsError] = useState<null | "premium" | "error">(null);
  const [nowTs,         setNowTs]         = useState<number | null>(null);
  const [soloMode,      setSoloMode]      = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("unilife_solo_mode") === "1";
  });
  const [showSeedNote,  setShowSeedNote]  = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const snapshot = await getStudentDashboardSnapshot(user.uid, profile?.classId);
        setCourses(snapshot.courses);
        setTasks(snapshot.tasks);
        setFocusSessions(snapshot.focusSessions);
        setAttendance(snapshot.attendance);
        setEvents(await getEvents());
        setGrades(snapshot.grades);
        setStudyLogs(snapshot.studyLogs);
        setExpenses(snapshot.expenses);
        setAnnouncements(snapshot.announcements);
      } catch (err) { console.error(err); }
      finally { setLoading(false); }
    })();
  }, [user, profile?.classId]);

  // ── Plus: weekly insights ───────────────────────────────
  useEffect(() => { setNowTs(Date.now()); }, []);
  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/premium-insights", { headers: { Authorization: `Bearer ${token}` } });
        if (res.status === 403) { setInsightsError("premium"); return; }
        if (!res.ok) { setInsightsError("error"); return; }
        setInsights(await res.json());
      } catch { setInsightsError("error"); }
    })();
  }, [user]);

  const weekDays      = getWeekDays();
  const today         = new Date().toISOString().split("T")[0];
  const todayDOW      = DOW_TO_DAY[new Date().getDay()];

  // ── Tasks ─────────────────────────────────────────────────
  const pendingTasks   = tasks.filter(t => t.status !== "completed");
  const overdueTasks   = pendingTasks.filter(t => t.dueDate < today);
  const upcomingTasks  = pendingTasks.filter(t => t.dueDate >= today).slice(0, 4);
  const completedCount = tasks.filter(t => t.status === "completed").length;
  const taskRate       = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;


  // ── Attendance ────────────────────────────────────────────
  const present        = attendance.filter(a => a.status === "present").length;
  const attendanceRate = attendance.length ? Math.round((present / attendance.length) * 100) : 0;

  // ── Events ────────────────────────────────────────────────
  const upcoming = events.filter(e => new Date(e.eventDate) >= new Date());

  // ── Grades ────────────────────────────────────────────────
  const allPcts  = grades.map(g => pct(g.score, g.total));
  const avgGrade = allPcts.length ? allPcts.reduce((s, p) => s + p, 0) / allPcts.length : null;

  // ── Study ─────────────────────────────────────────────────
  const weekStudyHours = weekDays.reduce((sum, d) =>
    sum + studyLogs.filter(l => l.date === d.date).reduce((s: number, l: any) => s + l.hours, 0), 0);
  const todayStudy  = studyLogs.filter(l => l.date === today).reduce((s: number, l: any) => s + l.hours, 0);
  const studyStreak = calcStreak(studyLogs);
  const weeklyStudyProgress = Math.min((weekStudyHours / 20) * 100, 100);
  const productivitySummary = tasks.length
    ? Math.round((completedCount / tasks.length) * 100)
    : 0;

  const premiumUpsell = buildPremiumUpsellSummary({
    overdueTasks: overdueTasks.length,
    studyHours: weekStudyHours,
    focusScore: insights?.focusScore ?? Math.min(100, Math.round((weekStudyHours / 20) * 100)),
    attendanceRate: attendanceRate || null,
    avgGrade: avgGrade ?? null,
  });

  const momentum = buildMomentumSummary({
    studyHours: weekStudyHours,
    targetHours: 20,
    overdueTasks: overdueTasks.length,
    focusScore: insights?.focusScore ?? Math.min(100, Math.round((weekStudyHours / 20) * 100)),
    activeDays: studyLogs.length ? new Set(studyLogs.map(l => l.date)).size : 0,
    completedTasks: completedCount,
  });

  const studyChartData = weekDays.map(d => ({
    day:   d.label,
    hours: parseFloat(studyLogs.filter(l => l.date === d.date).reduce((s: number, l: any) => s + l.hours, 0).toFixed(1)),
    today: d.date === today,
  }));

  // ── Today's classes ───────────────────────────────────────
  const todayClasses = courses
    .filter(c => c.days?.includes(todayDOW))
    .sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""));

  const selfMarkTodayClasses = todayClasses.filter(course => !course.isOfficial);
  const nextClass = todayClasses[0] ?? null;
  const todayTasks = tasks.filter(task => task.dueDate === today && task.status !== "completed");
  const unmarkedTodayCourses = selfMarkTodayClasses.filter(course =>
    !attendance.some(record => record.courseId === course.id && record.date === today)
  );
  const attendanceReminderCourses = unmarkedTodayCourses.slice(0, 2);

  // ── Finance ───────────────────────────────────────────────
  const thisMonth     = today.slice(0, 7); // "YYYY-MM"
  const monthExpenses = expenses.filter(e => e.expenseDate?.startsWith(thisMonth));
  const totalSpent    = monthExpenses.reduce((s: number, e: any) => s + (e.amountUSD ?? 0), 0);
  const budget        = profile?.monthlyBudgetUSD ?? 0;
  const budgetPct     = budget > 0 ? Math.min((totalSpent / budget) * 100, 100) : 0;
  const budgetColor   = budgetPct >= 90 ? "#b65342" : "#b98a2e";

  // ── Insight ───────────────────────────────────────────────
  useDashboardNotifications(tasks, events);

  // One-time explainer for the starter dataset added during onboarding.
  useEffect(() => {
    if (!loading && typeof window !== "undefined" && localStorage.getItem("unilife_seeded") === "1") {
      setShowSeedNote(true);
      localStorage.removeItem("unilife_seeded");
    }
  }, [loading]);

  const hour      = new Date().getHours();
  const greeting  = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = profile?.displayName?.split(" ")[0] || "Student";
  const dateStr   = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const firstValue = getFirstValueAction({
    hasFocusSessions: focusSessions.length > 0,
    hasStudyLogs: studyLogs.length > 0,
    hasTasks: tasks.length > 0,
  });

  useEffect(() => {
    if (!loading && firstValue.route === "/focus") {
      trackProductEvent("first_value_action_viewed", { route: firstValue.route, headline: firstValue.headline });
    }
  }, [loading, firstValue.route, firstValue.headline]);

  // ── Join class ────────────────────────────────────────────
  const handleJoinClass = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const token = await getAuth().currentUser?.getIdToken();
      const res = await fetch("/api/classes/join", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ code: joinCode.trim() }),
      });
      if (res.status === 404) { toast.error("Invalid join code — check with your class rep."); return; }
      if (!res.ok) { const d = await res.json(); toast.error(d.error || "Failed to join"); return; }
      toast.success("Joined! Refreshing your dashboard…");
      window.location.reload();
    } catch { toast.error("Something went wrong"); }
    finally { setJoining(false); }
  };

  // ── Plus: 30-day report export (CSV) ─────────────────────
  const exportReport = () => {
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 30);
    const cutoffKey = cutoff.toISOString().split("T")[0];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines: string[] = [];
    lines.push("UniLife Plus Report", `Generated,${esc(new Date().toLocaleString())}`, `Period,${cutoffKey} to ${today}`, "");

    lines.push("STUDY SESSIONS");
    lines.push("Date,Course,Hours,Note");
    studyLogs.filter(l => l.date >= cutoffKey).forEach(l => {
      const c = courses.find(x => x.id === l.courseId);
      lines.push([l.date, c ? `${c.code} ${c.name}` : "General", l.hours, l.note ?? ""].map(esc).join(","));
    });

    lines.push("");
    lines.push("TASKS");
    lines.push("Due,Title,Course,Priority,Status");
    tasks.filter(t => t.dueDate >= cutoffKey || t.status !== "completed").forEach(t => {
      const c = courses.find(x => x.id === t.courseId);
      lines.push([t.dueDate, t.title, c?.code ?? "", t.priority ?? "medium", t.status].map(esc).join(","));
    });

    lines.push("");
    lines.push("GRADES");
    lines.push("Date,Course,Title,Type,Score,Total,Percent");
    grades.forEach(g => {
      const c = courses.find(x => x.id === g.courseId);
      lines.push([g.date, c?.code ?? "", g.title, g.type, g.score, g.total, `${pct(g.score, g.total).toFixed(1)}%`].map(esc).join(","));
    });

    lines.push("");
    lines.push("EXPENSES");
    lines.push("Date,Category,Amount USD,Amount KHR,Note");
    expenses.filter(e => e.expenseDate >= cutoffKey).forEach(e => {
      lines.push([e.expenseDate, e.category, e.amountUSD.toFixed(2), e.amountKHR, e.note ?? ""].map(esc).join(","));
    });

    lines.push("");
    lines.push("ATTENDANCE");
    lines.push("Date,Course,Status");
    attendance.filter(a => a.date >= cutoffKey).forEach(a => {
      const c = courses.find(x => x.id === a.courseId);
      lines.push([a.date, c ? `${c.code} ${c.name}` : "", a.status].map(esc).join(","));
    });

    lines.push("");
    lines.push("SUMMARY");
    lines.push(["Study hours (30d)", studyLogs.filter(l => l.date >= cutoffKey).reduce((s, l) => s + l.hours, 0).toFixed(1)].map(esc).join(","));
    lines.push(["Tasks completed", String(completedCount)].map(esc).join(","));
    lines.push(["Overdue tasks", String(overdueTasks.length)].map(esc).join(","));
    lines.push(["Average grade", avgGrade !== null ? `${avgGrade.toFixed(1)}%` : "n/a"].map(esc).join(","));
    lines.push(["Attendance rate", `${attendanceRate}%`].map(esc).join(","));
    lines.push(["Spent this month", `$${totalSpent.toFixed(2)}`].map(esc).join(","));

    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `unilife-report-${today}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("Report downloaded");
  };

  const insight = (() => {
    if (overdueTasks.length > 0) return { text: `${overdueTasks.length} overdue task${overdueTasks.length > 1 ? "s" : ""} — take care of them first.` };
    if (studyStreak >= 7)                   return { text: `${studyStreak}-day study streak. Keep it going.` };
    if (attendanceRate < 70 && attendance.length > 3) return { text: "Attendance is below 70% — try to attend more classes." };
    if (pendingTasks.length > 5)            return { text: `${pendingTasks.length} tasks pending. Let's tackle some today.` };
    if (avgGrade !== null && avgGrade >= 80) return { text: `Grade average is ${avgGrade.toFixed(1)}% — great work.` };
    return { text: "Track grades, study sessions, and tasks to stay on top." };
  })();

  return (
    <DashboardLayout>
      <NotificationBanner />

      {/* ── Greeting ──────────────────────────────────────── */}
      <div className="flex items-start justify-between flex-wrap gap-4 mb-6">
        <div>
          <p className="text-[13px] text-slate-500 mb-1 uppercase tracking-[0.18em]">{greeting} · {dateStr}</p>
          <h1 className="text-[3rem] leading-none text-slate-900 handwritten">{firstName}</h1>
          <p className="text-[13px] text-slate-500 mt-1 max-w-md">{insight.text}</p>
        </div>
        {!loading && (
          <div className="flex items-center gap-2.5 self-start flex-wrap">
            <Link href="/beta" className="flex items-center gap-2 rounded-xl border border-[#e4e4dc] bg-white px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#8b5e1b] hover:bg-[#fffaf0]">
              Beta funnel
            </Link>
            {isPlusActive(profile?.subscription, profile?.premiumGrant) && (studyLogs.length > 0 || expenses.length > 0) && (
              <button onClick={exportReport}
                className="flex items-center gap-2 paper-card px-4 py-2.5 border border-[#e4e4dc] rounded-2xl hover:bg-[#fffaf0] transition-colors"
                title="Download a 30-day CSV report (Plus)">
                <Download size={14} className="text-[#a87524]" />
                <div className="text-left">
                  <p className="text-slate-900 font-bold text-[13px] leading-none">Report</p>
                  <p className="text-slate-400 text-[10px] mt-0.5">30-day CSV · Plus</p>
                </div>
              </button>
            )}
            <div className="flex items-center gap-2.5 paper-card px-4 py-2.5 border border-[#e4e4dc] rounded-2xl">
              <Clock size={14} className="text-slate-400" />
              <div>
                <p className="text-slate-900 font-bold text-base leading-none">{todayStudy.toFixed(1)}h</p>
                <p className="text-slate-400 text-[11px] mt-0.5">studied today</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── First-value card ─────────────────────────────── */}
      {!loading && firstValue.route === "/focus" && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-[#eadfc1] bg-[#fffaf0] p-4 paper-card">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#8b5e1b]">First win</p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">{firstValue.headline}</h2>
            <p className="mt-1 text-sm text-slate-600">{firstValue.description}</p>
          </div>
          <Link href={firstValue.route} className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#b98a2e] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-105">
            {firstValue.cta}
          </Link>
        </div>
      )}

      {/* ── Admin setup banner ────────────────────────────── */}
      {false && !loading && !profile?.classId && (
        <div className="mb-5 flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-slate-200 bg-[#f5f3ea] flex-wrap paper-card">
          <GraduationCap size={16} className="text-slate-500 shrink-0" />
          <p className="text-sm text-slate-600 flex-1">Class not set up yet. Create your class so students can join.</p>
          <a href="/admin" className="text-sm font-medium text-slate-900 hover:underline shrink-0">Go to Admin Panel →</a>
        </div>
      )}

      {/* ── No-class banner ───────────────────────────────── */}
      {!loading && !profile?.classId && !soloMode && (
        <div className="mb-5 flex items-center gap-4 px-4 py-3.5 rounded-2xl border border-[#e4e4dc] bg-[#fffdf8] flex-wrap paper-card">
          <GraduationCap size={16} className="text-slate-400 shrink-0" />
          <p className="text-sm text-slate-600 flex-1">You're not in a class yet. Enter your join code to get started.</p>
          <form onSubmit={handleJoinClass} className="flex gap-2 shrink-0">
            <input
              value={joinCode}
              onChange={e => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Join code"
              maxLength={8}
              className="paper-input w-28 px-3 py-1.5 text-sm font-mono uppercase tracking-widest"
            />
            <button type="submit" disabled={joining || !joinCode.trim()}
              className="paper-button px-3 py-1.5 text-white text-sm font-medium transition-all hover:brightness-110 disabled:opacity-50"
              style={{ background: "linear-gradient(135deg, #b98a2e, #8b5e1b)" }}>
              {joining ? "…" : "Join"}
            </button>
          </form>
          <button onClick={() => { setSoloMode(true); localStorage.setItem("unilife_solo_mode", "1"); }}
            className="text-slate-400 hover:text-slate-600 transition-colors shrink-0">
            <X size={15} />
          </button>
        </div>
      )}

      {/* ── Announcement banner ───────────────────────────── */}
      {!loading && (() => {
        const ann = announcements.find(a => a.pinned) ?? announcements[0];
        if (!ann || dismissedAnn === ann.id) return null;
        return (
          <div className="flex items-start gap-3 mb-5 px-4 py-3 rounded-2xl border border-[#eadfc1] bg-[#fffaf0] paper-card">
            <Bell size={15} className="text-[#a87524] shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#45474b]">{ann.title}</p>
              <p className="text-xs text-[#77766f] mt-0.5 line-clamp-2">{ann.body}</p>
            </div>
            <button onClick={() => setDismissedAnn(ann.id)} className="text-[#a19b8e] hover:text-[#8b5e1b] text-xs shrink-0 mt-0.5">✕</button>
          </div>
        );
      })()}

      {/* ── Starter data explainer (first login) ─────────── */}
      {showSeedNote && (
        <div className="mb-5 flex items-start gap-3 px-4 py-3 rounded-2xl border border-[#eadfc1] bg-[#fffaf0] paper-card">
          <Sparkles size={15} className="text-[#a87524] shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-[#45474b]">We added a sample week to get you started</p>
            <p className="text-xs text-[#77766f] mt-0.5">The courses, tasks, grades, and expenses below are examples — edit or delete them anytime, or just overwrite them with your real data.</p>
          </div>
          <button onClick={() => setShowSeedNote(false)} className="text-[#a19b8e] hover:text-[#8b5e1b] text-xs shrink-0 mt-0.5">✕</button>
        </div>
      )}

      {/* ── Overdue alert ─────────────────────────────────── */}
      {!loading && overdueTasks.length > 0 && (
        <Link href="/tasks"
          className="flex items-center gap-3 mb-5 px-4 py-3 rounded-2xl border border-red-200 bg-[#fff0ee] hover:bg-red-100 transition-colors paper-card">
          <div className="w-8 h-8 bg-red-100 rounded-xl flex items-center justify-center shrink-0">
            <AlertTriangle size={16} className="text-red-600" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-red-800">
              {overdueTasks.length} overdue task{overdueTasks.length > 1 ? "s" : ""}
            </p>
            <p className="text-xs text-red-500 mt-0.5 truncate">
              {overdueTasks.slice(0, 2).map(t => t.title).join(" · ")}
              {overdueTasks.length > 2 ? ` · +${overdueTasks.length - 2} more` : ""}
            </p>
          </div>
          <ChevronRight size={16} className="text-red-400 shrink-0" />
        </Link>
      )}

      {/* ── Plus expiring soon banner ─────────────────────── */}
      {!loading && nowTs !== null && (() => {
        const sub = profile?.subscription;
        if (!isPlusActive(sub) || isPremiumGrantActive(profile?.premiumGrant) || !sub?.currentPeriodEnd) return null;
        const daysLeft = Math.ceil((new Date(sub!.currentPeriodEnd).getTime() - nowTs) / 86400000);
        if (daysLeft < 0 || daysLeft > 3) return null;
        return (
          <Link href="/premium"
            className="flex items-center gap-3 mb-5 px-4 py-3 rounded-2xl border border-[#eadfc1] bg-[#fffaf0] hover:bg-[#fff5e2] transition-colors paper-card">
            <div className="w-8 h-8 bg-[#f5efe1] rounded-xl flex items-center justify-center shrink-0">
              <Crown size={15} className="text-[#a87524]" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-[#45474b]">UniLife Plus ends in {daysLeft === 0 ? "less than a day" : `${daysLeft} day${daysLeft === 1 ? "" : "s"}`}</p>
              <p className="text-xs text-[#77766f] mt-0.5">Renew to keep the smart planner, weekly insights, and Focus tools.</p>
            </div>
            <span className="text-xs font-semibold text-[#8b5e1b] shrink-0">Renew <ChevronRight size={12} className="inline" /></span>
          </Link>
        );
      })()}

      {!loading && !isPlusActive(profile?.subscription, profile?.premiumGrant) && (
        <div className="mb-6 rounded-3xl border border-[#eadfc1] bg-[linear-gradient(135deg,#fffaf0_0%,#f8f1df_100%)] p-4 md:p-5 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f5efe1] text-[#a87524]">
                <Crown size={18} />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#8b5e1b]">UniLife Plus</p>
                <h3 className="mt-1 text-xl font-bold text-slate-900">{premiumUpsell.headline}</h3>
                <p className="mt-1 text-sm text-slate-600">{premiumUpsell.subtitle}</p>
              </div>
            </div>
            <Link href="/premium" className="inline-flex items-center justify-center rounded-xl bg-[#a87524] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#8b5e1b]">
              Upgrade to Plus
            </Link>
          </div>
          <ul className="mt-4 grid gap-2 text-sm text-slate-600 md:grid-cols-3">
            {premiumUpsell.benefits.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2 rounded-2xl border border-[#eedeb7] bg-white/70 p-2.5">
                <Sparkles size={14} className="mt-0.5 shrink-0 text-[#a87524]" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!loading && (
        <div className="mb-6 rounded-3xl border border-[#e8e4da] bg-white p-4 md:p-5 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400">Momentum</p>
              <h3 className="mt-1 text-xl font-bold text-slate-900">{momentum.headline}</h3>
              <p className="mt-1 text-sm text-slate-600">{momentum.subtext}</p>
            </div>
            <Link href={momentum.actionHref} className="inline-flex items-center justify-center rounded-xl bg-[#f5efe1] px-4 py-2.5 text-sm font-semibold text-[#8b5e1b] transition hover:bg-[#efe3c5]">
              {momentum.actionLabel}
            </Link>
          </div>
          <div className="mt-4 rounded-2xl border border-[#efe5d0] bg-[#fffaf2] p-3">
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#8b5e1b]">Next best action</p>
            <p className="mt-1 text-sm font-medium text-slate-700">{momentum.nextAction}</p>
          </div>
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-slate-400">
              <span>Weekly progress</span>
              <span>{Math.round(momentum.progressPct)}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${momentum.status === "behind" ? "bg-gradient-to-r from-[#d97706] to-[#f59e0b]" : momentum.status === "ahead" ? "bg-gradient-to-r from-[#16a34a] to-[#22c55e]" : "bg-gradient-to-r from-[#a87524] to-[#d9c28c]"}`}
                style={{ width: `${Math.min(momentum.progressPct, 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {!loading && (
        <div className="mb-6 paper-card rounded-3xl p-4 md:p-5 border border-[#e8e4da] bg-[linear-gradient(135deg,#fffdf8_0%,#fffaf1_100%)]">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400">Today</p>
              <h2 className="text-[1.5rem] font-bold text-slate-800 leading-none mt-1">Your day</h2>
            </div>
            <div className="rounded-full border border-[#eadfc1] bg-[#fff9ee] px-2.5 py-1 text-[11px] font-semibold text-[#8b5e1b]">
              {todayClasses.length} class{todayClasses.length === 1 ? "" : "es"}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-[#E9E3D4] bg-white/85 p-3">
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400 mb-2">Next class</p>
              {nextClass ? (
                <>
                  <p className="text-[15px] font-bold text-slate-800 truncate">{nextClass.name}</p>
                  <p className="text-[12px] text-slate-500 mt-1">
                    {nextClass.startTime} – {nextClass.endTime}
                  </p>
                  {nextClass.room && <p className="text-[11px] text-slate-400 mt-1">{nextClass.room}</p>}
                </>
              ) : (
                <p className="text-sm text-slate-500">No class scheduled.</p>
              )}
            </div>

            <div className="rounded-2xl border border-[#E9E3D4] bg-white/85 p-3">
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400 mb-2">Attendance</p>
              {unmarkedTodayCourses.length > 0 ? (
                <>
                  <p className="text-[15px] font-bold text-amber-700">{unmarkedTodayCourses.length} left</p>
                  <p className="text-[12px] text-slate-500 mt-1 truncate">
                    {attendanceReminderCourses.map(c => c.code).join(" · ")}
                    {unmarkedTodayCourses.length > attendanceReminderCourses.length ? ` +${unmarkedTodayCourses.length - attendanceReminderCourses.length}` : ""}
                  </p>
                </>
              ) : (
                <>
                <p className="text-[15px] font-bold text-[#718166]">All set</p>
                  <p className="text-[12px] text-slate-500 mt-1">No self-mark classes left today.</p>
                </>
              )}
            </div>

            <div className="rounded-2xl border border-[#E9E3D4] bg-white/85 p-3">
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400 mb-2">Tasks</p>
              {todayTasks.length > 0 ? (
                <>
                  <p className="text-[15px] font-bold text-slate-800">{todayTasks.length} due</p>
                  <p className="text-[12px] text-slate-500 mt-1 truncate">{todayTasks[0].title}</p>
                </>
              ) : (
                <>
                  <p className="text-[15px] font-bold text-[#718166]">Clear</p>
                  <p className="text-[12px] text-slate-500 mt-1">No tasks due today.</p>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mt-4">
            <Link href="/attendance" className="inline-flex items-center gap-1.5 rounded-full bg-[#b98a2e] px-3 py-1.5 text-[12px] font-semibold text-white hover:brightness-110 transition-all">
              Log attendance <ChevronRight size={12} />
            </Link>
            <Link href="/timetable" className="inline-flex items-center gap-1.5 rounded-full border border-[#e8e4da] bg-white px-3 py-1.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 transition-all">
              Timetable
            </Link>
            <Link href="/tasks" className="inline-flex items-center gap-1.5 rounded-full border border-[#e8e4da] bg-white px-3 py-1.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 transition-all">
              Tasks
            </Link>
          </div>
        </div>
      )}

      {!loading && (
        <div className="mb-6 grid grid-cols-1 lg:grid-cols-[1.4fr_0.9fr] gap-4">
          <div className="paper-card rounded-3xl p-4 md:p-5 border border-[#e8e4da] bg-[linear-gradient(135deg,#faf7f1_0%,#f7f2ea_100%)]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#f5efe1] flex items-center justify-center">
                  <Flame size={15} className="text-[#a87524]" />
                </div>
                <h3 className="text-[1.05rem] font-bold text-slate-800">Study streak</h3>
              </div>
              <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full bg-[#f5efe1] text-[#8b5e1b]">
                {studyStreak} day{studyStreak === 1 ? "" : "s"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/90 border border-[#eee5d7] p-3">
                <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Today</p>
                <p className="mt-2 text-[26px] font-bold text-slate-800 leading-none">{todayStudy.toFixed(1)}h</p>
                <p className="text-[11px] text-slate-400 mt-1">study time</p>
              </div>
              <div className="rounded-2xl bg-white/90 border border-[#eee5d7] p-3">
                <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400">This week</p>
                <p className="mt-2 text-[26px] font-bold text-slate-800 leading-none">{weekStudyHours.toFixed(1)}h</p>
                <p className="text-[11px] text-slate-400 mt-1">target 20h</p>
              </div>
            </div>
          </div>

          <div className="paper-card rounded-3xl p-4 md:p-5 border border-[#e8e4da] bg-[linear-gradient(135deg,#fffdf8_0%,#fffaf3_100%)]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#edf0e9] flex items-center justify-center">
                  <TrendingUp size={15} className="text-[#718166]" />
                </div>
                <h3 className="text-[1.05rem] font-bold text-slate-800">Productivity</h3>
              </div>
              <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full bg-[#edf0e9] text-[#64745a]">
                {productivitySummary}%
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-[11px] text-slate-500 mb-1.5">
                  <span>Weekly goal</span>
                  <span>{Math.round(weeklyStudyProgress)}%</span>
                </div>
                <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-[#b98a2e] to-[#d9c28c]" style={{ width: `${weeklyStudyProgress}%` }} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white/90 border border-[#eee5d7] p-3">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Tasks</p>
                  <p className="mt-2 text-[24px] font-bold text-slate-800 leading-none">{completedCount}</p>
                  <p className="text-[11px] text-slate-400 mt-1">done</p>
                </div>
                <div className="rounded-2xl bg-white/90 border border-[#eee5d7] p-3">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Focus</p>
                  <p className="mt-2 text-[24px] font-bold text-slate-800 leading-none">{Math.round(todayStudy * 60)}</p>
                  <p className="text-[11px] text-slate-400 mt-1">mins</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Plus: Weekly insights ─────────────────────── */}
      {!loading && !insightsError && isPlusActive(profile?.subscription, profile?.premiumGrant) && !insights && (
        <InsightsSkeleton />
      )}
      {!loading && !insightsError && isPlusActive(profile?.subscription, profile?.premiumGrant) && insights && (
        <div className="mb-6 paper-card rounded-3xl p-4 md:p-5 border border-[#eadfc1] bg-[linear-gradient(135deg,#fffaf0_0%,#fdf4e0_100%)]">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#f5efe1] flex items-center justify-center">
                <Sparkles size={15} className="text-[#a87524]" />
              </div>
              <h3 className="text-[1.05rem] font-bold text-slate-800">Weekly Insights</h3>
              <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[#a87524] text-white">Plus</span>
            </div>
            <div className="flex items-center gap-3">
              {insights && (
                <ShareReportButton
                  data={insights}
                  firstName={firstName}
                  weekStart={new Date(Date.now() - 6 * 86400000).toISOString().split("T")[0]}
                  weekEnd={today}
                />
              )}
              <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full bg-[#f5efe1] text-[#8b5e1b]">
                Focus score {insights.focusScore}/100
              </span>
            </div>
          </div>
          {insights.history && insights.history.length >= 2 && (() => {
            const w = 120, h = 32;
            const scores = insights.history.map(h => h.score);
            const min = Math.min(...scores, 0), max = Math.max(...scores, 100);
            const points = scores.map((s, i) => {
              const x = insights.history!.length === 1 ? w / 2 : (i / (insights.history!.length - 1)) * (w - 4) + 2;
              const y = h - 2 - ((s - min) / (max - min || 1)) * (h - 4);
              return `${x},${y}`;
            }).join(" ");
            const prev = scores[scores.length - 2];
            const curr = scores[scores.length - 1];
            const delta = curr - prev;
            return (
              <div className="flex items-center gap-3 mt-1 mb-3">
                <svg width={w} height={h} className="shrink-0">
                  <polyline points={points} fill="none" stroke="#a87524" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                  {(() => { const last = points.split(" ").pop()!.split(",").map(Number); return <circle cx={last[0]} cy={last[1]} r="3" fill="#a87524" />; })()}
                </svg>
                <p className="text-[11px]" style={{ color: delta >= 0 ? "#16a34a" : "#dc2626" }}>
                  {delta >= 0 ? "↑" : "↓"} {Math.abs(delta)} pts vs last week
                </p>
              </div>
            );
          })()}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-white/90 border border-[#eee5d7] p-3">
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Study</p>
              <p className="mt-2 text-[22px] font-bold text-slate-800 leading-none">{insights.study.totalHours}h</p>
              <p className="text-[11px] text-slate-400 mt-1">{insights.study.activeDays}/7 days active</p>
            </div>
            <div className="rounded-2xl bg-white/90 border border-[#eee5d7] p-3">
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Tasks</p>
              <p className="mt-2 text-[22px] font-bold text-slate-800 leading-none">{insights.tasks.completedThisWeek}</p>
              <p className="text-[11px] text-slate-400 mt-1">{insights.tasks.overdue} overdue</p>
            </div>
            <div className="rounded-2xl bg-white/90 border border-[#eee5d7] p-3">
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Spent</p>
              <p className="mt-2 text-[22px] font-bold text-slate-800 leading-none">${insights.spending.totalUSD}</p>
              <p className="text-[11px] text-slate-400 mt-1">{insights.spending.topCategory ? `top: ${insights.spending.topCategory}` : "no expenses"}</p>
            </div>
            <div className="rounded-2xl bg-white/90 border border-[#eee5d7] p-3">
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Avg grade</p>
              <p className="mt-2 text-[22px] font-bold text-slate-800 leading-none">{insights.avgGrade !== null ? `${insights.avgGrade}%` : "—"}</p>
              <p className="text-[11px] text-slate-400 mt-1">{insights.attendanceRate !== null ? `${insights.attendanceRate}% attendance` : "attendance —"}</p>
            </div>
          </div>
          <ul className="mt-4 space-y-2">
            {insights.tips.slice(0, 3).map((tip) => (
              <li key={tip} className="flex gap-2 text-[13px] text-slate-600"><Sparkles size={13} className="mt-0.5 shrink-0 text-[#a87524]" />{tip}</li>
            ))}
          </ul>
        </div>
      )}

      {!loading && selfMarkTodayClasses.length > 0 && unmarkedTodayCourses.length > 0 && (
        <Link href="/attendance"
          className="flex items-center gap-3 mb-5 px-4 py-3 rounded-2xl border border-amber-200 bg-[#fffaf0] hover:bg-[#fff3d7] transition-colors paper-card">
          <div className="w-8 h-8 bg-amber-100 rounded-xl flex items-center justify-center shrink-0">
            <Bell size={16} className="text-amber-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-amber-800">
              Attendance reminder
            </p>
            <p className="text-xs text-amber-700 mt-0.5 truncate">
              {attendanceReminderCourses.map(course => course.code).join(" · ")}
              {unmarkedTodayCourses.length > attendanceReminderCourses.length ? ` · +${unmarkedTodayCourses.length - attendanceReminderCourses.length} more` : ""}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 text-amber-700 text-xs font-semibold">
            Log now <ChevronRight size={13} />
          </div>
        </Link>
      )}

      {/* ── Top stat row ──────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6 stagger">
        <StatCard href="/courses"    icon={BookOpen}    value={loading ? "—" : courses.length}        label="Courses"         loading={loading}
          color={{ text: "#8b5e1b", bg: "#f5efe1", accent: "linear-gradient(90deg,#b98a2e,#d9c28c)" }} />
        <StatCard href="/tasks"      icon={CheckSquare} value={loading ? "—" : pendingTasks.length}   label="Pending Tasks"   loading={loading}
          color={{ text: "#a87524", bg: "#f8f1e3", accent: "linear-gradient(90deg,#c69c48,#dfc78c)" }} />
        <StatCard href="/attendance" icon={TrendingUp}  value={loading ? "—" : `${attendanceRate}%`}  label="Attendance Rate" loading={loading}
          color={{ text: "#718166", bg: "#edf0e9", accent: "linear-gradient(90deg,#87947b,#c5cdb9)" }} />
        <StatCard href="/grades"     icon={Star}        value={loading ? "—" : (avgGrade !== null ? `${avgGrade.toFixed(0)}%` : "—")} label="Avg Grade" loading={loading}
          color={{ text: "#8a7650", bg: "#f2eee6", accent: "linear-gradient(90deg,#a7956f,#d1c5ab)" }} />
      </div>

      {/* ── Middle row: Today's Classes + Study Chart ─────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">

        {/* Today's Classes */}
        <Card title="Today's Classes" href="/timetable" linkLabel="Timetable"
          icon={BookMarked} iconBg="bg-[#f5efe1]" iconColor="text-[#9a6b23]" loading={loading}>
          {todayClasses.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <p className="text-sm font-medium text-slate-500">No classes today</p>
              <p className="text-xs text-slate-400 mt-0.5">Enjoy your free day</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {todayClasses.map((course: any) => (
                <li key={course.id} className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-50">
                  <div className="w-1.5 h-10 rounded-full shrink-0" style={{ background: "linear-gradient(180deg,#b98a2e,#d9c28c)" }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-slate-800 truncate">{course.name}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {course.startTime && course.endTime ? `${course.startTime} – ${course.endTime}` : "Time TBD"}
                      {course.room ? ` · ${course.room}` : ""}
                    </p>
                  </div>
                  {course.code && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#f5efe1] text-[#8b5e1b] shrink-0">
                      {course.code}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Study hours bar chart */}
        <Card title="Study Hours This Week" href="/study" linkLabel="Study Log"
          icon={Clock} iconBg="bg-[#f2eee6]" iconColor="text-[#8a7650]" loading={loading}>
          <div className="flex items-end justify-between mb-3">
            <div>
              <span className="text-[28px] font-bold text-[#8b5e1b] leading-none">{weekStudyHours.toFixed(1)}</span>
              <span className="text-xs text-slate-400 ml-1">hrs this week</span>
            </div>
            {studyStreak > 0 && (
              <div className="flex items-center gap-1.5 bg-orange-50 px-3 py-1.5 rounded-xl">
                <Flame size={13} className="text-orange-500" />
                <span className="text-sm font-bold text-orange-600">{studyStreak}d</span>
                <span className="text-[11px] text-orange-400">streak</span>
              </div>
            )}
          </div>
          <ResponsiveContainer width="100%" height={90}>
            <BarChart data={studyChartData} barSize={24} margin={{ top: 0, right: 0, left: -30, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" }}
                formatter={(v) => [`${v}h`, "Study"]}
              />
              <Bar dataKey="hours" radius={[4, 4, 0, 0]}
                  shape={(props: any) => {
                  const { x, y, width, height, today } = props;
                  return <rect x={x} y={y} width={width} height={height}
                    rx={4} fill={today ? "#b98a2e" : "#e0d2ad"} />;
                }} />
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-2 w-full bg-slate-100 rounded-full h-1.5">
            <div className="h-1.5 rounded-full bg-gradient-to-r from-[#b98a2e] to-[#d9c28c] transition-all duration-700"
              style={{ width: `${Math.min((weekStudyHours / 20) * 100, 100)}%` }} />
          </div>
          <p className="text-[11px] text-slate-400 mt-1 text-right">{weekStudyHours.toFixed(1)} / 20h goal</p>
        </Card>
      </div>

      {/* ── Bottom row ────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Upcoming Tasks */}
        <Card title="Upcoming Tasks" href="/tasks" icon={CheckSquare}
          iconBg="bg-[#edf0e9]" iconColor="text-[#718166]" loading={loading}>
          {upcomingTasks.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <p className="text-sm text-slate-500">No pending tasks</p>
              <Link href="/tasks" className="text-xs font-medium hover:underline mt-1" style={{ color: "#b98a2e" }}>Add a task</Link>
            </div>
          ) : (
            <ul className="space-y-1">
              {upcomingTasks.map((task: any) => {
                const dueToday = task.dueDate === today;
                const dueTmrw  = task.dueDate === (() => { const d = new Date(); d.setDate(d.getDate()+1); return d.toISOString().split("T")[0]; })();
                return (
                  <li key={task.id} className="flex items-start gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors">
                    <div className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${dueToday ? "bg-orange-400" : "bg-slate-300"}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-slate-800 truncate">{task.title}</p>
                      <p className={`text-[11px] mt-0.5 ${dueToday ? "text-orange-500 font-medium" : dueTmrw ? "text-amber-500" : "text-slate-400"}`}>
                        {dueToday ? "Due today" : dueTmrw ? "Due tomorrow" : `Due ${task.dueDate}`}
                      </p>
                    </div>
                    {task.priority === "high" && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-100 text-red-600 shrink-0">high</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {/* Progress bar */}
          {!loading && tasks.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-50">
              <div className="flex justify-between text-[11px] text-slate-400 mb-1.5">
                <span>Overall completion</span>
                <span>{completedCount}/{tasks.length} · {taskRate}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-1.5">
                <div className="h-1.5 rounded-full bg-gradient-to-r from-[#87947b] to-[#c5cdb9] transition-all"
                  style={{ width: `${taskRate}%` }} />
              </div>
            </div>
          )}
        </Card>

        {/* Finance widget */}
        <Card title="Finance This Month" href="/finance" linkLabel="Finance"
          icon={Wallet} iconBg="bg-[#f5efe1]" iconColor="text-[#9a6b23]" loading={loading}>
          {budget === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <p className="text-sm text-slate-500">No budget set</p>
              <Link href="/profile" className="text-xs font-medium hover:underline mt-1" style={{ color: "#b98a2e" }}>Set monthly budget</Link>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Donut-style ring */}
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <Ring pct={budgetPct} size={76} stroke={7} color={budgetColor} trackColor="#f1f5f9" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-[12px] font-bold text-slate-700">{Math.round(budgetPct)}%</span>
                  </div>
                </div>
                <div>
                  <p className="text-[28px] font-bold leading-none" style={{ color: budgetColor }}>
                    ${totalSpent.toFixed(0)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">of ${budget} budget</p>
                  <p className="text-xs font-medium mt-0.5" style={{ color: budgetColor }}>
                    ${Math.max(budget - totalSpent, 0).toFixed(0)} remaining
                  </p>
                </div>
              </div>
              <div className="space-y-1">
                <div className="w-full bg-slate-100 rounded-full h-2">
                  <div className="h-2 rounded-full transition-all duration-700"
                    style={{ width: `${budgetPct}%`, background: budgetColor }} />
                </div>
                <p className="text-[11px] text-slate-400">
                  {monthExpenses.length} expense{monthExpenses.length !== 1 ? "s" : ""} this month
                </p>
              </div>
              {budgetPct >= 80 && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-50">
                  <AlertTriangle size={13} className="text-red-500 shrink-0" />
                  <p className="text-[12px] text-red-600 font-medium">
                    {budgetPct >= 100 ? "Budget exceeded!" : "Approaching budget limit"}
                  </p>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Upcoming Events */}
        <Card title="Upcoming Events" href="/events" icon={Calendar}
          iconBg="bg-[#f2eee6]" iconColor="text-[#8a7650]" loading={loading}>
          {upcoming.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <p className="text-sm text-slate-500">No upcoming events</p>
              <Link href="/events" className="text-xs font-medium hover:underline mt-1" style={{ color: "#b98a2e" }}>Browse events</Link>
            </div>
          ) : (
            <ul className="space-y-2">
              {upcoming.slice(0, 3).map((event: any) => (
                <li key={event.id} className="flex gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors">
                  <div className="w-10 h-10 rounded-xl flex flex-col items-center justify-center shrink-0 text-white"
                    style={{ background: "linear-gradient(135deg,#7c3aed,#6366f1)" }}>
                    <span className="text-[8px] font-bold uppercase opacity-80">
                      {new Date(event.eventDate).toLocaleString("default", { month: "short" })}
                    </span>
                    <span className="text-[15px] font-bold leading-tight">
                      {new Date(event.eventDate).getDate()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0 self-center">
                    <p className="text-[13px] font-semibold text-slate-800 truncate">{event.title}</p>
                    {event.location && (
                      <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1 truncate">
                        <MapPin size={10} className="shrink-0" /> {event.location}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

    </DashboardLayout>
  );
}
