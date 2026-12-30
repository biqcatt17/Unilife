"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Calculator, CheckCircle2, Crown, RotateCcw, Sparkles, Target } from "lucide-react";
import toast from "react-hot-toast";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { isPlusActive } from "@/lib/subscription";
import { getUserCourses } from "@/lib/firestore";
import { PlanBlockSkeleton } from "@/components/ui/Skeleton";
import { Course } from "@/types";

type GradeGoalResult = { courseName: string; completedPoints: number; earnedPoints: number; currentPercent: number | null; requiredPoints: number; requiredPercent: number; possible: boolean; alreadyReached: boolean };
type StudyBlock = { id?: string; date: string; weekday: string; startTime: string; endTime: string; taskId: string; taskTitle: string; courseName: string; reason: string; status?: "planned" | "completed" | "skipped" };

const inputClass = "mt-1.5 w-full rounded-xl border border-[#ddd6c8] px-3 py-2.5 text-sm outline-none focus:border-[#a87524]";

export default function PlannerPage() {
  const { user, profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState("");
  const [targetPercent, setTargetPercent] = useState("80");
  const [remainingPoints, setRemainingPoints] = useState("100");
  const [goal, setGoal] = useState<GradeGoalResult | null>(null);
  const [plan, setPlan] = useState<StudyBlock[]>([]);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const isPremium = isPlusActive(profile?.subscription, profile?.premiumGrant);

  const token = async () => {
    if (!user) throw new Error("Please sign in to continue");
    return user.getIdToken();
  };

  useEffect(() => {
    if (!user || !isPremium) return;
    let active = true;
    void Promise.all([
      getUserCourses(user.uid, profile?.classId),
      token().then((value) => fetch("/api/study-plan", { headers: { Authorization: `Bearer ${value}` } }).then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load saved plan");
        return data as StudyBlock[];
      })),
    ]).then(([loadedCourses, saved]) => {
      if (!active) return;
      setCourses(loadedCourses);
      setCourseId((current) => loadedCourses.some((course) => course.id === current) ? current : loadedCourses[0]?.id ?? "");
      setPlan(saved);
    }).catch((error) => {
      if (active) toast.error(error instanceof Error ? error.message : "Could not load your planner");
    });
    return () => { active = false; };
  }, [user, isPremium, profile?.classId]);

  const calculateGoal = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!courseId) return toast.error("Add and select a course first");
    try {
      const response = await fetch("/api/premium-planner", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}` },
        body: JSON.stringify({ courseId, targetPercent: Number(targetPercent), remainingPoints: Number(remainingPoints) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not calculate target");
      setGoal(data);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not calculate target"); }
  };

  const generatePlan = async () => {
    setLoadingPlan(true);
    try {
      const response = await fetch("/api/premium-planner", { headers: { Authorization: `Bearer ${await token()}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not generate your study plan");
      setPlan(data.plan);
      if (!data.plan.length) toast("Add incomplete tasks with due dates to create a plan.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not generate your study plan"); }
    finally { setLoadingPlan(false); }
  };

  const savePlan = async () => {
    if (!plan.length) return;
    setSavingPlan(true);
    try {
      const blocks = plan.map(({ id: _id, status: _status, ...block }) => block);
      const response = await fetch("/api/study-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}` },
        body: JSON.stringify({ blocks }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save your study plan");
      setPlan(data.blocks);
      toast.success("Study plan saved");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save your study plan"); }
    finally { setSavingPlan(false); }
  };

  const updateBlock = async (block: StudyBlock, action: "complete" | "skip" | "move") => {
    if (!block.id) return toast("Save your plan before changing a block.");
    try {
      const response = await fetch(`/api/study-plan/${block.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}` },
        body: JSON.stringify({ action }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update study block");
      setPlan((items) => items.map((item) => item.id === block.id ? data : item));
      toast.success(action === "complete" ? "Study block completed" : action === "move" ? "Block moved to tomorrow" : "Study block skipped");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update study block"); }
  };

  if (!isPremium) return <DashboardLayout><main className="mx-auto max-w-2xl px-4 py-16 text-center"><Crown className="mx-auto text-[#a87524]" size={40} /><h1 className="mt-4 text-3xl font-bold text-slate-900">Academic Planner is a Plus feature</h1><p className="mt-3 text-slate-500">Calculate the grade you need and receive a study plan built around your timetable.</p><Link href="/premium" className="mt-6 inline-flex rounded-xl bg-[#a87524] px-5 py-3 text-sm font-semibold text-white">Upgrade to UniLife Plus</Link></main></DashboardLayout>;

  const hasUnsavedPlan = plan.some((block) => !block.id);

  return <DashboardLayout><main className="mx-auto max-w-5xl px-4 py-8 sm:px-6"><div className="rounded-3xl border border-[#ead7a9] bg-[#fff9ea] p-7"><div className="flex items-center gap-3"><div className="rounded-2xl bg-[#a87524] p-3 text-white"><Sparkles size={22} /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8b5e1b]">UniLife Plus</p><h1 className="text-3xl font-bold text-[#30343b]">Academic Planner</h1></div></div><p className="mt-4 text-sm text-slate-600">Set a grade target, then make space for the work that matters most this week.</p></div><div className="mt-6 grid gap-6 lg:grid-cols-2"><section className="rounded-3xl border border-[#ede6d8] bg-white p-6 shadow-sm"><div className="flex items-center gap-2"><Calculator className="text-[#a87524]" size={20} /><h2 className="text-xl font-bold text-slate-900">Grade goal calculator</h2></div><p className="mt-1 text-sm text-slate-500">Uses your recorded points; enter the total points still available.</p><form onSubmit={calculateGoal} className="mt-5 space-y-4"><label className="block text-sm font-medium text-slate-700">Course<select value={courseId} onChange={(event) => setCourseId(event.target.value)} className={inputClass}>{courses.length ? courses.map((course) => <option key={course.id} value={course.id}>{course.code} — {course.name}</option>) : <option value="">No courses available</option>}</select></label><div className="grid grid-cols-2 gap-3"><label className="block text-sm font-medium text-slate-700">Target grade (%)<input value={targetPercent} onChange={(event) => setTargetPercent(event.target.value)} type="number" min="1" max="100" className={inputClass} /></label><label className="block text-sm font-medium text-slate-700">Remaining points<input value={remainingPoints} onChange={(event) => setRemainingPoints(event.target.value)} type="number" min="1" className={inputClass} /></label></div><button className="flex items-center gap-2 rounded-xl bg-[#a87524] px-4 py-2.5 text-sm font-semibold text-white"><Target size={16} />Calculate required score</button></form>{goal && (
              <div className="mt-5 rounded-2xl border border-[#eadfc1] bg-[#fffdf8] p-4">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8b5e1b]">{goal.courseName}</p>
                <p className="mt-2 text-sm text-slate-600">Current result: {goal.currentPercent === null ? "No grades recorded yet" : `${goal.currentPercent.toFixed(1)}%`}</p>
                <p className="mt-2 text-lg font-bold text-[#8b5e1b]">
                  {goal.alreadyReached
                    ? "Your target is already secured. Keep it up!"
                    : goal.possible
                    ? `You need ${goal.requiredPercent.toFixed(1)}% of the remaining points.`
                    : "This target is not reachable with the points remaining — consider a lower target."}
                </p>
                <p className="mt-1 text-xs text-slate-500">Recorded: {goal.earnedPoints.toFixed(1)} / {goal.completedPoints.toFixed(1)} points · Needed: {goal.requiredPoints.toFixed(1)} points</p>
                {goal.possible && !goal.alreadyReached && (
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-[#b98a2e] to-[#d9c28c]" style={{ width: `${Math.min(goal.requiredPercent, 100)}%` }} />
                  </div>
                )}
              </div>
            )}</section><section className="rounded-3xl border border-[#ede6d8] bg-white p-6 shadow-sm"><div className="flex items-center gap-2"><CalendarClock className="text-[#a87524]" size={20} /><h2 className="text-xl font-bold text-slate-900">Smart study plan</h2></div><p className="mt-1 text-sm text-slate-500">Creates 90-minute blocks around your scheduled classes and upcoming tasks.</p><div className="mt-5 flex flex-wrap gap-2"><button onClick={generatePlan} disabled={loadingPlan} className="rounded-xl bg-[#30343b] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{loadingPlan ? "Building plan…" : "Generate next 7 days"}</button>{hasUnsavedPlan && <button onClick={savePlan} disabled={savingPlan} className="rounded-xl bg-[#a87524] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{savingPlan ? "Saving…" : "Save plan"}</button>}</div><div className="mt-5 space-y-3">{loadingPlan ? (
              <><PlanBlockSkeleton /><PlanBlockSkeleton /><PlanBlockSkeleton /></>
            ) : plan.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#e8dfd1] px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-500">No plan yet</p>
                <p className="mt-1 text-xs text-slate-400">Add tasks with due dates, then generate a plan — blocks appear here and can be completed, postponed, or skipped.</p>
              </div>
            ) : plan.map((block) => <div key={block.id ?? `${block.date}-${block.taskId}`} className={`rounded-2xl border border-[#eee7dc] p-4 ${block.status === "completed" ? "opacity-60" : ""}`}><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold text-[#a87524]">{block.weekday}, {block.date} · {block.startTime}–{block.endTime}</p><p className="mt-1 text-sm font-semibold text-slate-800">{block.taskTitle}</p><p className="mt-1 text-xs text-slate-500">{block.courseName} · {block.reason}</p></div><span className="rounded-full bg-[#f8f1df] px-2 py-1 text-[10px] font-bold uppercase text-[#8b5e1b]">{block.status ?? "Draft"}</span></div>{block.id && block.status === "planned" && <div className="mt-3 flex flex-wrap gap-2 border-t border-[#f4eee3] pt-3"><Link href={`/focus?taskId=${block.taskId}`} className="rounded-lg bg-[#f8f1df] px-2.5 py-1.5 text-xs font-semibold text-[#8b5e1b]">Start Focus</Link><button onClick={() => updateBlock(block, "complete")} className="inline-flex items-center gap-1 rounded-lg border border-green-200 px-2.5 py-1.5 text-xs font-semibold text-green-700"><CheckCircle2 size={13} />Complete</button><button onClick={() => updateBlock(block, "move")} className="inline-flex items-center gap-1 rounded-lg border border-[#e8dfd1] px-2.5 py-1.5 text-xs font-semibold text-slate-600"><RotateCcw size={13} />Tomorrow</button><button onClick={() => updateBlock(block, "skip")} className="rounded-lg px-2.5 py-1.5 text-xs text-slate-400 hover:text-red-500">Skip</button></div>}</div>)}</div></section></div></main></DashboardLayout>;
}
