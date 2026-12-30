"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { isPlusActive } from "@/lib/subscription";
import clsx from "clsx";
import {
  LayoutDashboard, BookOpen, CheckSquare,
  ClipboardList, Calendar, Wallet,
  LogOut, GraduationCap, Star, Clock, Zap, X, FileText, ShieldCheck, Crown, CalendarClock,
  ChevronDown, ChevronUp, Settings, Sparkles, Bot,
  type LucideIcon,
} from "lucide-react";

type NavItem = { href: string; label: string; icon: LucideIcon; plusLabel?: string; plusIcon?: LucideIcon };

const navGroups: { label: string; collapsible?: boolean; items: NavItem[] }[] = [
  {
    label: "Home",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Study",
    items: [
      { href: "/courses",    label: "Courses",  icon: BookOpen      },
      { href: "/tasks",      label: "Tasks",     icon: CheckSquare   },
      { href: "/attendance", label: "Attendance", icon: ClipboardList },
      { href: "/grades",     label: "Grades",    icon: Star          },
    ],
  },
  {
    label: "More",       // collapsed by default
    collapsible: true,
    items: [
      { href: "/study",      label: "Study Log", icon: Clock           },
      { href: "/notes",      label: "Notes",      icon: FileText        },
      { href: "/focus",      label: "Focus",      icon: Zap             },
      { href: "/habits",     label: "Habit Coach", icon: Sparkles        },
      { href: "/planner",    label: "Academic Planner", icon: CalendarClock },
      { href: "/connections", label: "Connect ChatGPT", icon: Bot },
      { href: "/events",     label: "Events",     icon: Calendar        },
    ],
  },
  {
    label: "Money & Membership",
    items: [
      { href: "/finance",    label: "Finance",       icon: Wallet          },
      { href: "/premium",    label: "UniLife Plus",   icon: Crown, plusLabel: "Manage Plan", plusIcon: Settings },
    ],
  },
];

// Subtle Islamic geometric SVG for the sidebar
function SidebarGeo() {
  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="geo-sidebar" x="0" y="0" width="56" height="56" patternUnits="userSpaceOnUse">
          <rect x="4" y="4" width="48" height="48" fill="none"
            stroke="rgba(201,168,76,0.07)" strokeWidth="0.7" />
          <rect x="4" y="4" width="48" height="48" fill="none"
            stroke="rgba(201,168,76,0.05)" strokeWidth="0.5"
            transform="rotate(45 28 28)" />
          <rect x="14" y="14" width="28" height="28" fill="none"
            stroke="rgba(201,168,76,0.05)" strokeWidth="0.5" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#geo-sidebar)" />
    </svg>
  );
}

// One nav group; collapsible ones start closed and auto-open when a child is active
function CollapsibleGroup({ group, pathname, onClose, isPlus }: {
  group: (typeof navGroups)[number];
  pathname: string;
  onClose?: () => void;
  isPlus: boolean;
}) {
  const hasActive = group.items.some(({ href }) => pathname === href || pathname.startsWith(href + "/"));
  const [expanded, setExpanded] = useState(group.collapsible ? hasActive : true);

  // Follow the user if they navigate into/out of a collapsed group
  useEffect(() => {
    if (group.collapsible) setExpanded(hasActive);
  }, [hasActive, group.collapsible]);

  const Chevron = expanded ? ChevronUp : ChevronDown;

  return (
    <div className="mb-5">
      {group.collapsible ? (
        <button onClick={() => setExpanded(e => !e)}
          className="w-full flex items-center justify-between px-2 mb-1.5 text-[10px] font-semibold uppercase tracking-widest"
          style={{ color: "rgba(48,52,59,0.56)" }}
          aria-expanded={expanded}>
          {group.label}
          <Chevron size={12} style={{ color: "rgba(48,52,59,0.4)" }} />
        </button>
      ) : (
        <p className="text-[10px] font-semibold uppercase tracking-widest px-2 mb-1.5"
          style={{ color: "rgba(48,52,59,0.56)" }}>
          {group.label}
        </p>
      )}
      {expanded && (
        <ul className="flex flex-col gap-0.5">
          {group.items.map(({ href, label, icon: Icon, plusLabel, plusIcon: PlusIcon }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            const shown = isPlus && plusLabel ? plusLabel : label;
            const ShownIcon = isPlus && plusLabel ? (PlusIcon ?? Icon) : Icon;
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  className="paper-nav-link flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 hover:bg-[#f2eadb]"
                  style={active ? {
                    background: "rgba(201,168,76,0.14)",
                    color: "#3a2d1e",
                  } : {
                    color: "rgba(48,52,59,0.72)",
                  }}
                >
                  <ShownIcon
                    size={15}
                    className="shrink-0"
                    style={{ color: active ? "#a6731d" : "rgba(48,52,59,0.58)" }}
                  />
                  {shown}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function Sidebar({
  open = true,
  onClose,
}: {
  open?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const { profile, logout } = useAuth();
  const isAdmin      = false;
  const isSuperAdmin = profile?.role === "superadmin";
  const isPlus       = isPlusActive(profile?.subscription, profile?.premiumGrant);

  const initials = profile?.displayName
    ?.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) || "U";

  const roleLabel = profile?.role === "superadmin" ? "Super Admin" : "Student";

  return (
    <aside
      className={clsx(
        "fixed left-0 top-0 h-screen w-64 flex flex-col z-40 select-none transition-transform duration-300 paper-sidebar",
        "lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      )}
      style={{ position: "fixed", width: "16rem" }}
    >
      <SidebarGeo />

      <div className="absolute top-0 right-0 w-48 h-48 rounded-full -translate-y-1/2 translate-x-1/2 pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(201,168,76,0.08) 0%, transparent 70%)" }} />

      <div className="relative z-10 flex items-center gap-3 px-5 pt-6 pb-5">
        <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border"
          style={{ background: "rgba(201,168,76,0.16)", borderColor: "rgba(156,131,91,0.25)" }}>
          <GraduationCap className="w-4 h-4" style={{ color: "#a6731d" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-[15px] leading-none tracking-tight" style={{ color: "#30343b" }}>UniLife</p>
          <p className="text-[10px] mt-0.5" style={{ color: "rgba(48,52,59,0.68)" }}>Student Portal</p>
        </div>
        <button
          onClick={onClose}
          className="lg:hidden w-7 h-7 flex items-center justify-center rounded-lg transition-colors"
          style={{ color: "rgba(48,52,59,0.52)" }}>
          <X size={16} />
        </button>
      </div>

      <div className="relative z-10 mx-5 mb-4 h-px" style={{ background: "rgba(92,78,56,0.12)" }} />

      {/* Nav */}
      <nav className="relative z-10 flex-1 px-3 overflow-y-auto sidebar-scroll pb-2">
        {navGroups.map((group) => (
          <CollapsibleGroup key={group.label} group={group} pathname={pathname} onClose={onClose} isPlus={isPlus} />
        ))}

        {/* Admin-only group */}
        {(isAdmin || isSuperAdmin) && (
          <div className="mb-5">
            <p className="text-[10px] font-semibold uppercase tracking-widest px-2 mb-1.5"
              style={{ color: "rgba(48,52,59,0.56)" }}>
              {isSuperAdmin ? "Super Admin" : "Admin"}
            </p>
            <ul className="flex flex-col gap-0.5">
              {isAdmin && (() => {
                const active = pathname === "/admin" || pathname.startsWith("/admin/");
                return (
                  <li>
                    <Link href="/admin" onClick={onClose}
                      aria-current={active ? "page" : undefined}
                      className="paper-nav-link flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 hover:bg-[#f2eadb]"
                      style={active ? { background: "rgba(201,168,76,0.14)", color: "#3a2d1e" } : { color: "rgba(48,52,59,0.72)" }}>
                      <ShieldCheck size={15} className="shrink-0"
                        style={{ color: active ? "#a6731d" : "rgba(48,52,59,0.58)" }} />
                      Admin Panel
                    </Link>
                  </li>
                );
              })()}
              {isSuperAdmin && (() => {
                const active = pathname === "/superadmin" || pathname.startsWith("/superadmin/");
                return (
                  <li>
                    <Link href="/superadmin" onClick={onClose}
                      aria-current={active ? "page" : undefined}
                      className="paper-nav-link flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 hover:bg-[#f2eadb]"
                      style={active ? { background: "rgba(201,168,76,0.14)", color: "#3a2d1e" } : { color: "rgba(48,52,59,0.72)" }}>
                      <ShieldCheck size={15} className="shrink-0"
                        style={{ color: active ? "#a6731d" : "rgba(48,52,59,0.58)" }} />
                      Super Admin
                    </Link>
                  </li>
                );
              })()}
            </ul>
          </div>
        )}
      </nav>

      {/* Divider */}
      <div className="relative z-10 mx-5 h-px" style={{ background: "rgba(92,78,56,0.12)" }} />

      <div className="relative z-10 px-3 pb-5 pt-3">
        <Link
          href="/profile"
          onClick={onClose}
          className="flex items-center gap-3 px-2.5 py-2.5 rounded-xl transition-all mb-1"
          style={{ background: "rgba(201,168,76,0.08)" }}>
          <div className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[11px] font-bold border"
            style={{ background: "rgba(201,168,76,0.18)", borderColor: "rgba(156,131,91,0.25)", color: "#8b5e1b" }}>
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold truncate leading-none" style={{ color: "#30343b" }}>
              {profile?.displayName || "Student"}
            </p>
            <p className="text-[11px] mt-0.5" style={{ color: "rgba(48,52,59,0.62)" }}>
              {roleLabel}
            </p>
          </div>
        </Link>
        <button
          onClick={() => { onClose?.(); logout(); }}
          className="flex items-center gap-3 w-full px-2.5 py-2 rounded-lg text-[13px] font-medium transition-all"
          style={{ color: "rgba(48,52,59,0.7)" }}>
          <LogOut size={14} className="shrink-0" />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
