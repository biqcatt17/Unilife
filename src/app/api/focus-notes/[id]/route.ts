export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, notFound, serverError } from "@/lib/api-auth";
import { hasOnlyKeys, isDateOnly, isRecord, isShortString } from "@/lib/request-validation";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await verifyAuth(req);
    const { id } = await params;
    const snap = await adminDb.collection("focusNotes").doc(id).get();
    if (!snap.exists) return notFound();
    if (snap.data()?.userId !== uid) return forbidden();
    const body = await req.json();
    if (!isRecord(body) || !hasOnlyKeys(body, ["title", "content", "date"])) return NextResponse.json({ error: "Unsupported note fields" }, { status: 400 });
    if (body.title != null && !isShortString(body.title, 160)) return NextResponse.json({ error: "Invalid title" }, { status: 400 });
    if (body.content != null && (typeof body.content !== "string" || body.content.length > 50000)) return NextResponse.json({ error: "Invalid content" }, { status: 400 });
    if (body.date != null && !isDateOnly(body.date)) return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    await adminDb.collection("focusNotes").doc(id).update({
      ...body,
      updatedAt: new Date().toISOString(),
    });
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
    const snap = await adminDb.collection("focusNotes").doc(id).get();
    if (!snap.exists) return notFound();
    if (snap.data()?.userId !== uid) return forbidden();
    await adminDb.collection("focusNotes").doc(id).delete();
    return NextResponse.json({ success: true });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}
