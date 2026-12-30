"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import Sidebar from "./Sidebar";
import DeadlineNotifier from "./DeadlineNotifier";
import { useFCM } from "@/hooks/useFCM";
import { Menu, GraduationCap } from "lucide-react";

export default function DashboardLayout({
  children,
  noPadding = false,
}: {
  children: React.ReactNode;
  noPadding?: boolean;
}) {
  const { user, profile, loading } = useAuth();
  useFCM(user?.uid);
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const pageTitle = ({
    "/dashboard": "Dashboard",
    "/courses": "Courses",
    "/tasks": "Tasks",
    "/attendance": "Attendance",
    "/grades": "Grades",
    "/study": "Study log",
    "/notes": "Notes",
    "/focus": "Focus",
    "/habits": "Habit Coach",
    "/events": "Events",
    "/finance": "Finance",
    "/profile": "Profile",
    "/admin": "Admin panel",
    "/superadmin": "Super admin",
  } as Record<string, string>)[pathname] ?? "UniLife";

  useEffect(() => {
    if (!loading && !user) router.push("/auth/login");
  }, [user, loading, router]);

  // Close sidebar whenever the route changes (mobile nav tap)
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#faf8f1" }}>
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: "rgba(201,168,76,0.2)", borderTopColor: "#b98a2e" }} />
          <p className="text-sm text-[#85837d]">Loading your space…</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen flex notebook-shell" style={{ background: "#faf8f1" }}>

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 w-full">

        {/* Mobile top bar */}
        <header className="app-topbar lg:hidden sticky top-0 z-20 flex items-center gap-3 px-4 h-14 shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="w-9 h-9 flex items-center justify-center rounded-xl border border-[#e8e1d4] bg-[#fffdf7] text-[#5c5a54] transition-colors hover:bg-[#f5efe1]">
            <Menu size={18} />
          </button>
          <div className="flex items-center gap-2 flex-1">
            <div className="w-6 h-6 rounded-md flex items-center justify-center border"
              style={{ background: "rgba(201,168,76,0.12)", borderColor: "rgba(170, 138, 69, 0.18)" }}>
              <GraduationCap size={13} style={{ color: "#a6731d" }} />
            </div>
            <div className="min-w-0">
              <span className="block font-bold text-[14px] tracking-tight handwritten text-[#30343b] leading-none">UniLife</span>
              <span className="block mt-1 truncate text-[10px] text-[#85837d]">{pageTitle}</span>
            </div>
          </div>
          <DeadlineNotifier />
        </header>

        {/* Desktop top bar */}
        <header className="app-topbar hidden lg:flex items-center px-8 h-14 shrink-0 sticky top-0 z-20">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.17em] text-[#a87524]">UniLife</p>
            <p className="mt-0.5 text-sm font-semibold text-[#45474b]">{pageTitle}</p>
          </div>
          <div className="flex items-center gap-3 ml-auto">
            {profile?.displayName && <span className="text-xs text-[#77766f]">Hello, {profile.displayName.split(" ")[0]}</span>}
            <DeadlineNotifier />
          </div>
        </header>

        {/* Page content */}
        <main className={noPadding ? "flex-1 px-4 py-5 sm:px-6 lg:px-9 lg:py-8" : "flex-1 p-4 sm:p-6 lg:px-9 lg:py-8"}>
          <div key={pathname} className="page-fade h-full">
            {children}
          </div>
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-3 px-5 pb-5 text-xs text-slate-400 sm:px-8">
          <span>UniLife · Built for students, by students.</span>
          <nav aria-label="Legal" className="flex gap-4">
            <Link href="/terms" className="hover:text-[#8b5e1b]">Terms</Link>
            <Link href="/privacy" className="hover:text-[#8b5e1b]">Privacy</Link>
          </nav>
        </footer>
      </div>
    </div>
  );
}
