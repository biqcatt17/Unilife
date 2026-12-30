export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, badRequest, serverError, toErrorResponse } from "@/lib/api-auth";
import { hasOnlyKeys, isDateOnly, isShortString } from "@/lib/request-validation";

export async function GET(req: NextRequest) {
  try {
    const uid  = await verifyAuth(req);
    const snap = await adminDb.collection("studyLogs").where("userId", "==", uid).get();
    return NextResponse.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const uid  = await verifyAuth(req);
    const body = await req.json();
    if (!body || !hasOnlyKeys(body, ["courseId", "date", "hours", "note"]) || !isShortString(body.courseId, 128) || !isDateOnly(body.date))
      return badRequest("courseId, date, hours are required");
    if (typeof body.hours !== "number" || !Number.isFinite(body.hours) || body.hours <= 0 || body.hours > 24) return badRequest("hours must be between 0 and 24");
    if (body.note !== undefined && !isShortString(body.note, 1000, 0)) return badRequest("Invalid note");
    const course = await adminDb.collection("courses").doc(body.courseId).get();
    const courseData = course.data();
    const user = await adminDb.collection("users").doc(uid).get();
    if (!course.exists || (courseData?.userId !== uid && !(courseData?.isOfficial === true && courseData?.classId === user.data()?.classId))) return unauthorized("Course is not available to this account");
    const ref = await adminDb.collection("studyLogs").add({
      courseId: body.courseId, date: body.date, hours: body.hours,
      ...(body.note ? { note: body.note.trim() } : {}),
      userId:    uid,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}
