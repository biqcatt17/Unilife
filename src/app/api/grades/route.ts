export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, badRequest, serverError, toErrorResponse } from "@/lib/api-auth";
import { hasOnlyKeys, isDateOnly, isRecord, isShortString } from "@/lib/request-validation";

const ASSESSMENT_TYPES = ["Quiz", "Assignment", "Midterm", "Final", "Project", "Lab"];

export async function GET(req: NextRequest) {
  try {
    const uid  = await verifyAuth(req);
    const snap = await adminDb.collection("grades").where("userId", "==", uid).get();
    return NextResponse.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const uid  = await verifyAuth(req);
    const body = await req.json();
    if (!isRecord(body) || !hasOnlyKeys(body, ["courseId", "title", "type", "score", "total", "date"])) return badRequest("Unsupported grade fields");
    if (typeof body.courseId !== "string" || !isShortString(body.title, 160) || typeof body.type !== "string" || !ASSESSMENT_TYPES.includes(body.type)
      || typeof body.score !== "number" || !Number.isFinite(body.score) || typeof body.total !== "number" || !Number.isFinite(body.total)
      || !isDateOnly(body.date))
      return badRequest("courseId, title, score, total are required");
    if (body.score < 0 || body.total <= 0 || body.score > body.total) return badRequest("score and total must be valid and score cannot exceed total");
    const [course, user] = await Promise.all([
      adminDb.collection("courses").doc(body.courseId).get(),
      adminDb.collection("users").doc(uid).get(),
    ]);
    const courseData = course.data();
    if (!course.exists || !(courseData?.userId === uid || (courseData?.isOfficial === true && courseData.classId === user.data()?.classId)))
      return badRequest("Course is not available to this account");
    const ref = await adminDb.collection("grades").add({
      ...body,
      userId:    uid,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}
