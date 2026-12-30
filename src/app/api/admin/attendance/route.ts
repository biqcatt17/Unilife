export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, badRequest, serverError } from "@/lib/api-auth";
import { isDateOnly, isRecord } from "@/lib/request-validation";

type AttendanceInput = { userId: string; status: "present" | "absent" | "late" };
function isAttendanceInput(value: unknown): value is AttendanceInput {
  return isRecord(value)
    && Object.keys(value).every((key) => key === "userId" || key === "status")
    && typeof value.userId === "string" && value.userId.length > 0
    && (value.status === "present" || value.status === "absent" || value.status === "late");
}

// GET — returns attendance records for a course, scoped to admin's class
export async function GET(req: NextRequest) {
  try {
    const uid      = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    const userData = userSnap.data();
    if (userData?.role !== "superadmin") return forbidden("Admins only");

    const courseId = req.nextUrl.searchParams.get("courseId");
    if (!courseId) return badRequest("courseId is required");

    // Verify the course belongs to the admin's class
    const courseSnap = await adminDb.collection("courses").doc(courseId).get();
    if (!courseSnap.exists) return NextResponse.json([]);
    if (courseSnap.data()?.isOfficial !== true || courseSnap.data()?.classId !== userData?.classId) return forbidden("Course is not in your class");

    const snap = await adminDb.collection("attendance").where("courseId", "==", courseId).get();
    return NextResponse.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "Unauthorized") return unauthorized();
    if (e instanceof Error && e.message === "Forbidden")    return forbidden();
    return serverError();
  }
}

// POST — admin marks attendance for a full class session
export async function POST(req: NextRequest) {
  try {
    const uid      = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    const userData = userSnap.data();
    if (userData?.role !== "superadmin") return forbidden("Admins only");

    const rawBody: unknown = await req.json();
    const body = isRecord(rawBody) ? rawBody : {};
    const { courseId, date, records } = body ?? {};
    if (typeof courseId !== "string" || !courseId || !isDateOnly(date) || !Array.isArray(records))
      return badRequest("courseId, a YYYY-MM-DD date, and records are required");
    if (records.length > 200) return badRequest("At most 200 students can be marked at once");
    if (!records.every(isAttendanceInput)) {
      return badRequest("Each record must contain a valid userId and attendance status");
    }
    const attendanceRecords = records;
    const userIds = attendanceRecords.map((record) => record.userId);
    if (new Set(userIds).size !== userIds.length) return badRequest("Duplicate students are not allowed");

    const adminRef = adminDb.collection("users").doc(uid);
    const courseRef = adminDb.collection("courses").doc(courseId);
    const targetRefs = userIds.map((userId: string) => adminDb.collection("users").doc(userId));
    const attendanceQuery = adminDb.collection("attendance").where("courseId", "==", courseId).where("date", "==", date);
    const recordRefs = attendanceRecords.map(() => adminDb.collection("attendance").doc());

    await adminDb.runTransaction(async transaction => {
      const [freshAdmin, freshCourse, targets, existing] = await Promise.all([
        transaction.get(adminRef),
        transaction.get(courseRef),
        Promise.all(targetRefs.map(ref => transaction.get(ref))),
        transaction.get(attendanceQuery),
      ]);
      const freshAdminData = freshAdmin.data();
      const freshCourseData = freshCourse.data();
      if (freshAdminData?.role !== "superadmin") throw new Error("Forbidden");
      if (!freshCourse.exists || freshCourseData?.isOfficial !== true || freshCourseData.classId !== freshAdminData.classId)
        throw new Error("Forbidden");
      if (targets.some(target => !target.exists || target.data()?.classId !== freshAdminData.classId || target.data()?.role !== "student"))
        throw new Error("CROSS_CLASS_ATTENDANCE");
      if (existing.size + attendanceRecords.length > 500) throw new Error("ATTENDANCE_BATCH_TOO_LARGE");

      existing.docs.forEach(doc => transaction.delete(doc.ref));
      attendanceRecords.forEach((record, index) => transaction.create(recordRefs[index], {
        courseId,
        userId: record.userId,
        date,
        status: record.status,
        markedBy: uid,
        createdAt: new Date().toISOString(),
      }));
    });
    return NextResponse.json({ success: true });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "Unauthorized") return unauthorized();
    if (e instanceof Error && e.message === "Forbidden")    return forbidden();
    if (e instanceof Error && e.message === "CROSS_CLASS_ATTENDANCE") return forbidden("Every student must belong to your class");
    if (e instanceof Error && e.message === "ATTENDANCE_BATCH_TOO_LARGE") return badRequest("This attendance session is too large to update safely");
    return serverError();
  }
}
