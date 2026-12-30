export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, forbidden, badRequest, toErrorResponse } from "@/lib/api-auth";
import { hasOnlyKeys, isDateOnly, isShortString } from "@/lib/request-validation";

export async function GET(req: NextRequest) {
  try {
    const uid      = await verifyAuth(req);
    const courseId = req.nextUrl.searchParams.get("courseId");
    let query: FirebaseFirestore.Query = adminDb.collection("attendance").where("userId", "==", uid);
    if (courseId) query = query.where("courseId", "==", courseId);
    const snap = await query.get();
    return NextResponse.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const uid  = await verifyAuth(req);
    const body = await req.json();
    if (!body || !hasOnlyKeys(body, ["courseId", "date", "status"]) || !isShortString(body.courseId, 128) || !isDateOnly(body.date) || !["present", "absent", "late"].includes(body.status)) return badRequest("Invalid attendance record");
    const [course, user] = await Promise.all([adminDb.collection("courses").doc(body.courseId).get(), adminDb.collection("users").doc(uid).get()]);
    const courseData = course.data();
    if (!course.exists || (courseData?.userId !== uid && !(courseData?.isOfficial === true && courseData?.classId === user.data()?.classId))) return forbidden("Course is not available to this account");
    const existing = await adminDb.collection("attendance").where("userId", "==", uid).where("courseId", "==", body.courseId).where("date", "==", body.date).limit(1).get();
    if (!existing.empty) return badRequest("Attendance already exists for this course and date");
    const ref = await adminDb.collection("attendance").add({
      courseId: body.courseId, date: body.date, status: body.status, userId: uid, markedBy: uid,
    });
    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
