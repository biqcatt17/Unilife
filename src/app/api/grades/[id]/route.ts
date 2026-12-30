export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, notFound, serverError } from "@/lib/api-auth";

const ASSESSMENT_TYPES = ["Quiz", "Assignment", "Midterm", "Final", "Project", "Lab"];

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await verifyAuth(req);
    const { id } = await params;
    const snap = await adminDb.collection("grades").doc(id).get();
    if (!snap.exists) return notFound();
    if (snap.data()?.userId !== uid) return forbidden();
    const body = await req.json();
    const allowed = ["title", "type", "score", "total", "date"];
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => !allowed.includes(key)))
      return NextResponse.json({ error: "Unsupported grade fields" }, { status: 400 });
    if (body.title != null && (typeof body.title !== "string" || !body.title.trim() || body.title.length > 160)) return NextResponse.json({ error: "Invalid title" }, { status: 400 });
    if (body.type != null && !ASSESSMENT_TYPES.includes(body.type)) return NextResponse.json({ error: "Invalid assessment type" }, { status: 400 });
    if (body.score != null && (typeof body.score !== "number" || !Number.isFinite(body.score) || body.score < 0)) return NextResponse.json({ error: "Invalid score" }, { status: 400 });
    if (body.total != null && (typeof body.total !== "number" || !Number.isFinite(body.total) || body.total <= 0)) return NextResponse.json({ error: "Invalid total" }, { status: 400 });
    const nextScore = body.score ?? snap.data()?.score;
    const nextTotal = body.total ?? snap.data()?.total;
    if (nextScore > nextTotal) return NextResponse.json({ error: "score cannot exceed total" }, { status: 400 });
    if (body.date != null && (typeof body.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.date) || Number.isNaN(Date.parse(`${body.date}T00:00:00Z`))))
      return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    await adminDb.collection("grades").doc(id).update(body);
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
    const snap = await adminDb.collection("grades").doc(id).get();
    if (!snap.exists) return notFound();
    if (snap.data()?.userId !== uid) return forbidden();
    await adminDb.collection("grades").doc(id).delete();
    return NextResponse.json({ success: true });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}
