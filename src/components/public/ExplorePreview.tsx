"use client";

import { useState } from "react";
import {
  Bell, BookOpen, CalendarDays, Check, CheckCircle2, ChevronRight,
  Coffee, NotebookPen, Sparkles, Target, LayoutDashboard, ListTodo,
  Timer, UsersRound,
} from "lucide-react";

const tabs = ["Overview", "Courses", "Tasks", "Study time", "Campus"] as const;
type Tab = (typeof tabs)[number];
const tabIcons = [LayoutDashboard, BookOpen, ListTodo, Timer, UsersRound];

const tasks = [
  { title: "Read chapter 4", course: "Introduction to Psychology", date: "Today", done: false, color: "#a77b38" },
  { title: "Submit research outline", course: "Academic Writing", date: "Tomorrow", done: false, color: "#718166" },
  { title: "Review lecture notes", course: "World History", date: "Friday", done: true, color: "#a87962" },
];

function TabButton({ label, active, onClick }: { label: Tab; active: boolean; onClick: () => void }) {
  return (
    <button type="button" role="tab" aria-selected={active} onClick={onClick}
      className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold transition ${active ? "bg-[#fffdf7] text-[#805b20] shadow-sm" : "text-[#777771] hover:bg-white/60 hover:text-[#45474b]"}`}>
      {label}
    </button>
  );
}

export default function ExplorePreview() {
  const [activeTab, setActiveTab] = useState<Tab>("Overview");

  return (
    <section className="overflow-hidden rounded-[26px] border border-[#e4dccd] bg-[#fffdf8] shadow-[0_24px_70px_rgba(65,56,39,0.10)]" aria-label="UniLife sample dashboard">
      <div className="flex min-h-[640px]">
        <aside className="hidden w-[210px] shrink-0 flex-col border-r border-[#eee9df] bg-[#faf8f1]/70 p-4 lg:flex">
          <div className="mb-8 flex items-center gap-2.5 px-2 pt-1">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f1e7d2] text-[#8b5e1b]"><BookOpen className="h-4 w-4" /></span>
            <span className="handwritten text-lg font-bold">UniLife</span>
          </div>
          <p className="px-3 pb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[#a19b8e]">Your space</p>
          <div className="space-y-1" role="tablist" aria-label="Explore sample dashboard">
            {tabs.map((tab, index) => {
              const Icon = tabIcons[index];
              return <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${activeTab === tab ? "bg-white text-[#805b20] shadow-sm" : "text-[#777771] hover:bg-white/60"}`}><Icon className="h-4 w-4" />{tab}</button>;
            })}
          </div>
          <div className="mt-auto rounded-xl border border-[#e9e1d2] bg-white p-3.5">
            <div className="flex items-center gap-2 text-[#a87524]"><Sparkles className="h-3.5 w-3.5" /><span className="text-[10px] font-bold uppercase tracking-wide">Sample workspace</span></div>
            <p className="mt-2 text-[11px] leading-5 text-[#85837d]">Explore with example content. Nothing here is saved.</p>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-3 border-b border-[#eee9df] px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <div><p className="text-[10px] font-semibold text-[#a19b8e]">SAMPLE DASHBOARD / {activeTab.toUpperCase()}</p><h2 className="mt-1 text-lg font-semibold">Good morning, Alex</h2></div>
            <div className="flex items-center justify-between gap-3 lg:justify-end">
              <span className="flex items-center gap-1.5 rounded-full bg-[#f5efe1] px-3 py-1.5 text-[10px] font-semibold text-[#80602f]"><Sparkles className="h-3 w-3" /> Preview only</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e8e1d4] bg-white text-[10px] font-bold text-[#856124]">A</span>
            </div>
          </div>

          <div className="border-b border-[#eee9df] bg-[#faf8f1]/80 px-3 py-2.5 lg:hidden">
            <div className="flex gap-1 overflow-x-auto" role="tablist" aria-label="Explore sample dashboard">
              {tabs.map(tab => <TabButton key={tab} label={tab} active={activeTab === tab} onClick={() => setActiveTab(tab)} />)}
            </div>
          </div>

          <div className="grid gap-6 p-4 sm:p-6 lg:p-7 xl:grid-cols-[1.5fr_0.8fr]">
            <div>
              {activeTab === "Overview" && <Overview />}
              {activeTab === "Courses" && <Courses />}
              {activeTab === "Tasks" && <Tasks />}
              {activeTab === "Study time" && <StudyTime />}
              {activeTab === "Campus" && <Campus />}
            </div>

            <aside className="space-y-4">
              {activeTab !== "Tasks" && <TasksSideCard />}
              <div className="rounded-2xl border border-[#eee9df] bg-[#faf8f1] p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a17a37]">A small reminder</p>
                <p className="handwritten mt-3 text-xl font-bold leading-snug">You can make progress without doing everything at once.</p>
                <div className="my-4 h-px bg-[#e8e1d4]" />
                <div className="flex items-start gap-3"><div className="rounded-xl bg-white p-2.5 text-[#a87524]"><Coffee className="h-4 w-4" /></div><p className="text-xs leading-5 text-[#777771]">Plan your work, take a break, and return when you’re ready.</p></div>
                <div className="mt-4 flex items-center gap-2 text-[10px] font-semibold text-[#8b6a30]"><CheckCircle2 className="h-3.5 w-3.5" /> Your pace, your plan</div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}

function Overview() {
  return (
    <div>
      <div className="mb-6 grid grid-cols-3 gap-2.5 sm:gap-3">
        <Metric icon={<BookOpen className="h-4 w-4" />} label="Courses" value="3" tint="bg-[#f5efe1] text-[#9a6b23]" />
        <Metric icon={<Check className="h-4 w-4" />} label="Open tasks" value="2" tint="bg-[#edf0e9] text-[#64745a]" />
        <Metric icon={<Target className="h-4 w-4" />} label="Study hours" value="6.5" tint="bg-[#f3e9e3] text-[#9b6c53]" />
      </div>
      <div className="mb-5 flex items-center justify-between">
        <div><p className="text-xs text-[#85837d]">A sample week</p><h3 className="mt-1 text-xl font-semibold">Monday, October 12</h3></div>
        <button type="button" disabled className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5ddcf] bg-white px-3 py-2 text-xs font-semibold text-[#67675f] opacity-80"><CalendarDays className="h-3.5 w-3.5" /> This week</button>
      </div>
      <div className="space-y-3">
        <ScheduleRow time="9:00 – 10:30" title="Introduction to Psychology" detail="Lecture · Hall B" color="#a77b38" />
        <ScheduleRow time="11:00 – 12:00" title="Academic Writing" detail="Seminar · Room 204" color="#718166" />
        <ScheduleRow time="2:00 – 3:00" title="Independent study" detail="Focus time · Library" color="#a87962" />
      </div>
    </div>
  );
}

function Metric({ icon, label, value, tint }: { icon: React.ReactNode; label: string; value: string; tint: string }) {
  return <div className="rounded-xl border border-[#eee9df] bg-white p-3 sm:p-4"><div className={`mb-2 flex h-8 w-8 items-center justify-center rounded-lg ${tint}`}>{icon}</div><p className="text-lg font-semibold sm:text-xl">{value}</p><p className="mt-0.5 truncate text-[10px] text-[#85837d] sm:text-xs">{label}</p></div>;
}

function TasksSideCard() {
  return <div className="rounded-2xl border border-[#eee9df] bg-white p-4.5 sm:p-5"><div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">Coming up</h3><span className="text-[10px] text-[#9a6b23]">Sample</span></div><div className="space-y-3">{tasks.slice(0, 2).map(task => <div key={task.title} className="flex items-start gap-2.5"><span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: task.color }} /><div className="min-w-0"><p className="truncate text-xs font-semibold">{task.title}</p><p className="mt-0.5 text-[10px] text-[#85837d]">{task.date} · {task.course}</p></div></div>)}</div></div>;
}

function ScheduleRow({ time, title, detail, color }: { time: string; title: string; detail: string; color: string }) {
  return (
    <div className="flex gap-3 rounded-xl border border-[#eee9df] bg-white p-3.5 sm:gap-4 sm:p-4">
      <span className="mt-0.5 w-[3px] shrink-0 rounded-full" style={{ background: color }} />
      <div className="min-w-0 flex-1"><p className="text-[11px] font-medium text-[#85837d]">{time}</p><p className="mt-1 truncate text-sm font-semibold">{title}</p><p className="mt-0.5 text-xs text-[#85837d]">{detail}</p></div>
      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#b8b1a5]" />
    </div>
  );
}

function Courses() {
  const courses = [
    ["PSY 101", "Introduction to Psychology", "Mon · Wed", "#a77b38"],
    ["ENG 112", "Academic Writing", "Tue · Thu", "#718166"],
    ["HIS 204", "World History", "Fri", "#a87962"],
  ];
  return <div><SectionHeading icon={<BookOpen className="h-4 w-4" />} eyebrow="Your learning, organized" title="Courses" description="Keep your class schedule and course details together." /><div className="mt-5 space-y-3">{courses.map(([code, name, days, color]) => <div key={code} className="flex items-center gap-3 rounded-xl border border-[#eee9df] bg-white p-4"><span className="h-10 w-1 rounded-full" style={{ background: color }} /><div className="min-w-0 flex-1"><p className="text-[10px] font-bold tracking-wide text-[#85837d]">{code}</p><p className="mt-0.5 truncate text-sm font-semibold">{name}</p><p className="mt-1 text-xs text-[#85837d]">{days}</p></div><ChevronRight className="h-4 w-4 text-[#b8b1a5]" /></div>)}</div></div>;
}

function Tasks() {
  return <div><SectionHeading icon={<Check className="h-4 w-4" />} eyebrow="A clear next step" title="Tasks" description="See what’s coming up and mark progress as you go." /><div className="mt-5 space-y-3">{tasks.map(task => <div key={task.title} className="flex items-center gap-3 rounded-xl border border-[#eee9df] bg-white p-4"><span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${task.done ? "border-[#8a9a7e] bg-[#8a9a7e] text-white" : "border-[#d9d1c3] text-transparent"}`}>{task.done && <Check className="h-3.5 w-3.5" />}</span><span className="h-8 w-1 shrink-0 rounded-full" style={{ background: task.color }} /><div className="min-w-0 flex-1"><p className={`truncate text-sm font-semibold ${task.done ? "text-[#8a8984] line-through" : ""}`}>{task.title}</p><p className="mt-1 truncate text-xs text-[#85837d]">{task.course}</p></div><span className="shrink-0 text-xs text-[#8a8984]">{task.date}</span></div>)}</div><p className="mt-4 text-xs text-[#85837d]">A sample list—your tasks stay yours when you create an account.</p></div>;
}

function StudyTime() {
  return <div><SectionHeading icon={<Target className="h-4 w-4" />} eyebrow="Find a steady rhythm" title="Study time" description="Set aside a focused block and track the effort you put in." /><div className="mt-6 rounded-2xl border border-[#eee9df] bg-white p-6 text-center sm:p-8"><div className="mx-auto flex h-36 w-36 items-center justify-center rounded-full border-[8px] border-[#efe7d6] bg-[#fffdf8]"><div><p className="text-4xl font-semibold tracking-tight">25:00</p><p className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#9b7a3f]">Focus session</p></div></div><p className="mt-5 text-sm font-semibold">One thing at a time.</p><p className="mt-1 text-xs text-[#85837d]">Start with a short session. Take a break when it ends.</p><button type="button" disabled className="mt-5 rounded-xl bg-[#a87524] px-5 py-2.5 text-sm font-semibold text-white opacity-75">Sample timer</button></div></div>;
}

function Campus() {
  return <div><SectionHeading icon={<Bell className="h-4 w-4" />} eyebrow="Stay in the loop" title="Campus life" description="Make room for the people and activities around your studies." /><div className="mt-5 space-y-3"><div className="rounded-xl border border-[#eee9df] bg-white p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-[#a17a37]">Wednesday · 4:00 PM</p><h4 className="mt-2 text-sm font-semibold">Student society meet-up</h4><p className="mt-1 text-xs text-[#85837d]">Student Centre · A chance to meet and unwind</p><button type="button" disabled className="mt-4 rounded-lg border border-[#e8e1d4] px-3 py-1.5 text-xs font-semibold text-[#7b6845] opacity-75">Sample event</button></div><div className="rounded-xl border border-[#eee9df] bg-white p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-[#718166]">A note to yourself</p><p className="mt-2 text-sm leading-6 text-[#686b70]">“Leave a little space in the week for something you enjoy.”</p><div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#85837d]"><NotebookPen className="h-3.5 w-3.5" /> Personal note · Sample</div></div></div></div>;
}

function SectionHeading({ icon, eyebrow, title, description }: { icon: React.ReactNode; eyebrow: string; title: string; description: string }) {
  return <div><div className="flex items-center gap-2 text-[#a87524]">{icon}<p className="text-[10px] font-bold uppercase tracking-[0.17em]">{eyebrow}</p></div><h3 className="mt-2 text-2xl font-semibold">{title}</h3><p className="mt-1 text-sm text-[#85837d]">{description}</p></div>;
}
