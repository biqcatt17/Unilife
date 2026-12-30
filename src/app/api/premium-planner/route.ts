export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { badRequest, toErrorResponse, verifyAuth, requirePlus } from "@/lib/api-auth";
import { isRecord } from "@/lib/request-validation";

type CourseRecord = { id: string; name: string; code: string; days: string[]; startTime: string; endTime: string };
type TaskRecord = { id: string; title: string; courseId?: string; dueDate: string; dueTime?: string; priority?: "high" | "medium" | "low"; status: string };
type GradeRecord = { courseId: string; score: number; total: number };

function toMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function fromMinutes(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const priorityWeight = { high: 0, medium: 1, low: 2 };

export async function POST(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    const classId = await requirePlus(uid);
    const body = await req.json();
    if (!isRecord(body) || typeof body.courseId !== "string" || typeof body.targetPercent !== "number" || typeof body.remainingPoints !== "number") {
      return badRequest("courseId, targetPercent, and remainingPoints are required");
    }
    if (!Number.isFinite(body.targetPercent) || body.targetPercent < 1 || body.targetPercent > 100 || !Number.isFinite(body.remainingPoints) || body.remainingPoints <= 0 || body.remainingPoints > 100000) {
      return badRequest("Use a target between 1 and 100 and valid remaining points");
    }

    const [course, grades] = await Promise.all([
      adminDb.collection("courses").doc(body.courseId).get(),
      adminDb.collection("grades").where("userId", "==", uid).get(),
    ]);
    const courseData = course.data();
    const available = course.exists && (courseData?.userId === uid || (courseData?.isOfficial === true && courseData.classId === classId));
    if (!available) return badRequest("Course is not available to this account");

    const completed = grades.docs.map((doc) => doc.data() as GradeRecord).filter((grade) => grade.courseId === body.courseId);
    const earnedPoints = completed.reduce((sum, grade) => sum + grade.score, 0);
    const completedPoints = completed.reduce((sum, grade) => sum + grade.total, 0);
    const requiredPoints = (body.targetPercent / 100) * (completedPoints + body.remainingPoints) - earnedPoints;
    const requiredPercent = (requiredPoints / body.remainingPoints) * 100;

    return NextResponse.json({
      courseName: course.data()?.name ?? "Course",
      completedPoints,
      earnedPoints,
      currentPercent: completedPoints ? (earnedPoints / completedPoints) * 100 : null,
      requiredPoints: Math.max(0, requiredPoints),
      requiredPercent: Math.max(0, requiredPercent),
      possible: requiredPercent <= 100,
      alreadyReached: requiredPoints <= 0,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function GET(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    const classId = await requirePlus(uid);
    const [taskSnapshot, personalCourses, officialCourses] = await Promise.all([
      adminDb.collection("tasks").where("userId", "==", uid).get(),
      adminDb.collection("courses").where("userId", "==", uid).get(),
      classId ? adminDb.collection("courses").where("isOfficial", "==", true).where("classId", "==", classId).get() : Promise.resolve(null),
    ]);
    const courses = [...personalCourses.docs, ...(officialCourses?.docs ?? [])].map((doc) => ({ id: doc.id, ...doc.data() } as CourseRecord));
    const tasks = taskSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as TaskRecord))
      .filter((task) => task.status !== "completed")
      .sort((first, second) => first.dueDate.localeCompare(second.dueDate) || priorityWeight[first.priority ?? "medium"] - priorityWeight[second.priority ?? "medium"]);
    const coursesById = new Map(courses.map((course) => [course.id, course]));
    const plan: Array<{ date: string; weekday: string; startTime: string; endTime: string; taskId: string; taskTitle: string; courseName: string; reason: string }> = [];
    const slots = [9 * 60, 11 * 60, 14 * 60, 16 * 60, 18 * 60];
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    for (let offset = 0; offset < 7; offset++) {
      const date = new Date(today);
      date.setUTCDate(today.getUTCDate() + offset);
      const dateString = dateKey(date);
      const weekday = dayNames[date.getUTCDay()];
      const busyPeriods = courses.filter((course) => course.days?.includes(weekday)).map((course) => [toMinutes(course.startTime), toMinutes(course.endTime)]);
      const candidates = tasks;

      for (const start of slots) {
        if (plan.filter((item) => item.date === dateString).length >= 2) break;
        if (busyPeriods.some(([busyStart, busyEnd]) => start < busyEnd && start + 90 > busyStart)) continue;
        const assigned = candidates.find((task) => !plan.some((item) => item.taskId === task.id));
        if (!assigned) break;
        const course = assigned.courseId ? coursesById.get(assigned.courseId) : undefined;
        plan.push({
          date: dateString,
          weekday,
          startTime: fromMinutes(start),
          endTime: fromMinutes(start + 90),
          taskId: assigned.id,
          taskTitle: assigned.title,
          courseName: course?.code || course?.name || "General study",
          reason: assigned.dueDate < dateString
            ? `Overdue since ${assigned.dueDate}`
            : assigned.dueDate === dateString ? "Due today" : `Due ${assigned.dueDate}`,
        });
      }
    }

    return NextResponse.json({ plan, tasksConsidered: tasks.length });
  } catch (error) {
    return toErrorResponse(error);
  }
}
