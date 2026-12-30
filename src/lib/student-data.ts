import {
  getUserCourses,
  getUserTasks,
  getAttendance,
  getUserGrades,
  getUserStudyLogs,
  getUserExpenses,
  getAnnouncements,
  getUserHabits,
  getUserFocusSessions,
  getFocusNotes,
} from "@/lib/firestore";
import { buildHabitCoachSummary, getDefaultHabits, type Habit } from "@/lib/habit-coaching";
import { buildFocusSummary } from "@/lib/focus-analytics";
import type { Announcement, AttendanceRecord, Course, Expense, FocusNote, FocusSession, Grade, StudyLog, Task } from "@/types";

export interface StudentDashboardSnapshot {
  courses: Course[];
  tasks: Task[];
  attendance: AttendanceRecord[];
  grades: Grade[];
  studyLogs: StudyLog[];
  expenses: Expense[];
  announcements: Announcement[];
  habits: Habit[];
  focusSessions: FocusSession[];
  focusNotes: FocusNote[];
  focusSummary: ReturnType<typeof buildFocusSummary>;
  summary: ReturnType<typeof buildHabitCoachSummary>;
}

export async function getStudentDashboardSnapshot(userId: string, classId?: string): Promise<StudentDashboardSnapshot> {
  const [courses, tasks, attendance, grades, studyLogs, expenses, announcements, habits, focusSessions, focusNotes] = await Promise.all([
    getUserCourses(userId, classId),
    getUserTasks(userId),
    getAttendance(userId),
    getUserGrades(userId),
    getUserStudyLogs(userId),
    getUserExpenses(userId),
    getAnnouncements(),
    getUserHabits(userId),
    getUserFocusSessions(userId),
    getFocusNotes(userId),
  ]);

  const normalizedHabits = habits.length > 0 ? habits : getDefaultHabits();
  const normalizedFocusSummary = buildFocusSummary(focusSessions);

  return {
    courses,
    tasks,
    attendance,
    grades,
    studyLogs,
    expenses,
    announcements,
    habits: normalizedHabits,
    focusSessions,
    focusNotes,
    focusSummary: normalizedFocusSummary,
    summary: buildHabitCoachSummary(normalizedHabits),
  };
}

export { buildFocusSummary } from "@/lib/focus-analytics";
