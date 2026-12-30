export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, notFound, serverError } from "@/lib/api-auth";
import { hasOnlyKeys, isDateOnly, isRecord, isShortString } from "@/lib/request-validation";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await verifyAuth(req);
    const { id } = await params;
    const snap = await adminDb.collection("tasks").doc(id).get();
    if (!snap.exists) return notFound();
    if (snap.data()?.userId !== uid) return forbidden();
    const body = await req.json();
    if (!isRecord(body) || !hasOnlyKeys(body, ["title", "description", "dueDate", "dueTime", "status", "priority", "courseId"]))
      return NextResponse.json({ error: "Unsupported task fields" }, { status: 400 });
    if (body.title != null && !isShortString(body.title, 160)) return NextResponse.json({ error: "Invalid title" }, { status: 400 });
    if (body.dueDate != null && !isDateOnly(body.dueDate)) return NextResponse.json({ error: "Invalid dueDate" }, { status: 400 });
    if (body.description != null && (typeof body.description !== "string" || body.description.length > 5000)) return NextResponse.json({ error: "Invalid description" }, { status: 400 });
    if (body.dueTime != null && (typeof body.dueTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.dueTime))) return NextResponse.json({ error: "Invalid dueTime" }, { status: 400 });
    if (body.status != null && (typeof body.status !== "string" || !["pending", "in-progress", "completed"].includes(body.status))) return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    if (body.priority != null && (typeof body.priority !== "string" || !["high", "medium", "low"].includes(body.priority))) return NextResponse.json({ error: "Invalid priority" }, { status: 400 });
    if (body.courseId != null) {
      if (typeof body.courseId !== "string") return NextResponse.json({ error: "Invalid courseId" }, { status: 400 });
      const [course, user] = await Promise.all([
        adminDb.collection("courses").doc(body.courseId).get(),
        adminDb.collection("users").doc(uid).get(),
      ]);
      const courseData = course.data();
      if (!course.exists || !(courseData?.userId === uid || (courseData?.isOfficial === true && courseData.classId === user.data()?.classId)))
        return NextResponse.json({ error: "Course is not available to this account" }, { status: 400 });
    }
    await adminDb.collection("tasks").doc(id).update(body);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await verifyAuth(req);
    const { id } = await params;
    const snap = await adminDb.collection("tasks").doc(id).get();
    if (!snap.exists) return notFound();
    if (snap.data()?.userId !== uid) return forbidden();
    await adminDb.collection("tasks").doc(id).delete();
    return NextResponse.json({ success: true });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}
