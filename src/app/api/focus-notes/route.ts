export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, badRequest, serverError, toErrorResponse } from "@/lib/api-auth";
import { hasOnlyKeys, isDateOnly, isRecord, isShortString } from "@/lib/request-validation";

export async function GET(req: NextRequest) {
  try {
    const uid  = await verifyAuth(req);
    const snap = await adminDb.collection("focusNotes").where("userId", "==", uid).get();
    const data = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a: any, b: any) => b.date.localeCompare(a.date));
    return NextResponse.json(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const uid  = await verifyAuth(req);
    const body = await req.json();
    if (!isRecord(body) || !hasOnlyKeys(body, ["title", "content", "date"])) return badRequest("Unsupported note fields");
    if (!isShortString(body.title, 160) || typeof body.content !== "string" || body.content.length > 50000 || !isDateOnly(body.date))
      return badRequest("title, content (up to 50000 characters), and a valid date are required");
    const now  = new Date().toISOString();
    const ref  = await adminDb.collection("focusNotes").add({
      ...body,
      userId:    uid,
      createdAt: now,
      updatedAt: now,
    });
    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}
