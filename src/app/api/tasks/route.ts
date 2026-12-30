export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, badRequest, serverError, toErrorResponse } from "@/lib/api-auth";
import { hasOnlyKeys, isDateOnly, isRecord, isShortString } from "@/lib/request-validation";

export async function GET(req: NextRequest) {
  try {
    const uid  = await verifyAuth(req);
    const snap = await adminDb.collection("tasks")
      .where("userId", "==", uid)
      .orderBy("dueDate", "asc")
      .get();
    return NextResponse.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const uid  = await verifyAuth(req);
    const body = await req.json();
    if (!isRecord(body) || !hasOnlyKeys(body, ["title", "description", "dueDate", "dueTime", "status", "priority", "courseId"])) return badRequest("Unsupported task fields");
    if (!isShortString(body.title, 160) || !isDateOnly(body.dueDate)) return badRequest("A task title and valid dueDate are required");
    if (body.description != null && (typeof body.description !== "string" || body.description.length > 5000)) return badRequest("description must be 5000 characters or fewer");
    if (body.dueTime != null && (typeof body.dueTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.dueTime))) return badRequest("dueTime must use HH:MM format");
    if (body.status != null && (typeof body.status !== "string" || !["pending", "in-progress", "completed"].includes(body.status))) return badRequest("Invalid task status");
    if (body.priority != null && (typeof body.priority !== "string" || !["high", "medium", "low"].includes(body.priority))) return badRequest("Invalid task priority");
    if (body.courseId != null && typeof body.courseId !== "string") return badRequest("Invalid courseId");
    if (body.courseId) {
      const course = await adminDb.collection("courses").doc(body.courseId).get();
      const user = await adminDb.collection("users").doc(uid).get();
      const courseData = course.data();
      const accessible = course.exists && (courseData?.userId === uid || (courseData?.isOfficial === true && courseData.classId === user.data()?.classId));
      if (!accessible) return badRequest("Course is not available to this account");
    }
    const ref = await adminDb.collection("tasks").add({
      ...body,
      userId:    uid,
      status:    body.status ?? "pending",
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}
