import type {
  Course, Task, StudyLog, Grade, AttendanceRecord, Expense, UserProfile,
} from "@/types";

/**
 * First-week experience: seeds a realistic starter dataset for new solo users
 * so the dashboard, insights, and premium tools are populated on day one
 * instead of showing empty states. All items are tagged `demo: true` so the
 * user (or the account export) can identify and remove them.
 */
export type Seed = { demo: true };

function dayOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

export function buildStarterData(uid: string): {
  courses: Omit<Course, "id">[];
  tasks: Omit<Task, "id">[];
  studyLogs: Omit<StudyLog, "id">[];
  grades: Omit<Grade, "id">[];
  attendance: Omit<AttendanceRecord, "id">[];
  expenses: Omit<Expense, "id">[];
} {
  const now = new Date().toISOString();

  const courses: Omit<Course, "id">[] = [
    { userId: uid, name: "Introduction to Statistics", code: "STAT101", description: "", instructor: "Dr. Chan", room: "Rm 204", days: ["Mon", "Wed"], startTime: "09:00", endTime: "10:30", color: "#b98a2e", createdAt: now, demo: true } as Omit<Course, "id"> & Seed,
    { userId: uid, name: "Academic English", code: "ENG105", description: "", instructor: "Ms. Dara", room: "Rm 112", days: ["Tue", "Thu"], startTime: "13:00", endTime: "14:30", color: "#718166", createdAt: now, demo: true } as Omit<Course, "id"> & Seed,
    { userId: uid, name: "Intro to Programming", code: "CS110", description: "", instructor: "Mr. Sok", room: "Lab 3", days: ["Mon", "Thu"], startTime: "15:00", endTime: "16:30", color: "#6366f1", createdAt: now, demo: true } as Omit<Course, "id"> & Seed,
  ];

  // Tasks: one done, one due today, one due tomorrow, one later this week.
  const tasks: Omit<Task, "id">[] = [
    { userId: uid, title: "Read chapter 1 — Descriptive statistics", courseId: courses[0] ? "" : "", description: "", dueDate: dayOffset(-1), status: "completed", priority: "medium", createdAt: now, demo: true } as Omit<Task, "id"> & Seed,
    { userId: uid, title: "Problem set 1 (questions 1–10)", description: "", dueDate: dayOffset(0), status: "pending", priority: "high", createdAt: now, demo: true } as Omit<Task, "id"> & Seed,
    { userId: uid, title: "Essay outline — persuasive paragraph", description: "", dueDate: dayOffset(1), status: "pending", priority: "medium", createdAt: now, demo: true } as Omit<Task, "id"> & Seed,
    { userId: uid, title: "Set up your dev environment", description: "Install the tools from the week-1 checklist.", dueDate: dayOffset(3), status: "pending", priority: "low", createdAt: now, demo: true } as Omit<Task, "id"> & Seed,
  ];

  // Study logs: a believable first week (not perfect — misses a day).
  const studyLogs: Omit<StudyLog, "id">[] = [
    { userId: uid, courseId: "", date: dayOffset(-6), hours: 1.5, note: "Orientation reading", createdAt: now, demo: true } as Omit<StudyLog, "id"> & Seed,
    { userId: uid, courseId: "", date: dayOffset(-5), hours: 2, note: "Chapter 1", createdAt: now, demo: true } as Omit<StudyLog, "id"> & Seed,
    { userId: uid, courseId: "", date: dayOffset(-3), hours: 1, note: "Problem set practice", createdAt: now, demo: true } as Omit<StudyLog, "id"> & Seed,
    { userId: uid, courseId: "", date: dayOffset(-1), hours: 2.5, note: "Review + notes", createdAt: now, demo: true } as Omit<StudyLog, "id"> & Seed,
  ];

  const grades: Omit<Grade, "id">[] = [
    { userId: uid, courseId: "", title: "Diagnostic quiz", type: "Quiz", score: 8, total: 10, date: dayOffset(-4), createdAt: now, demo: true } as Omit<Grade, "id"> & Seed,
    { userId: uid, courseId: "", title: "Writing sample", type: "Assignment", score: 17, total: 20, date: dayOffset(-2), createdAt: now, demo: true } as Omit<Grade, "id"> & Seed,
  ];

  const attendance: Omit<AttendanceRecord, "id">[] = [];

  const expenses: Omit<Expense, "id">[] = [
    { userId: uid, amountUSD: 2.5, amountKHR: 10175, exchangeRate: 4070, category: "food", note: "Lunch — campus canteen", expenseDate: dayOffset(-3), createdAt: now, demo: true } as Omit<Expense, "id"> & Seed,
    { userId: uid, amountUSD: 1.5, amountKHR: 6105, exchangeRate: 4070, category: "transport", note: "Tuk-tuk to campus", expenseDate: dayOffset(-2), createdAt: now, demo: true } as Omit<Expense, "id"> & Seed,
  ];

  return { courses, tasks, studyLogs, grades, attendance, expenses };
}

/** True when the profile still has the guided sample data. */
export function hasStarterData(profile?: UserProfile | null): boolean {
  return Boolean(profile?.onboardingComplete);
}
void hasStarterData;
