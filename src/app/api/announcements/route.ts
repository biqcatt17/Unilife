export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, badRequest, serverError, toErrorResponse } from "@/lib/api-auth";
import { hasOnlyKeys, isShortString } from "@/lib/request-validation";

export async function GET(req: NextRequest) {
  try {
    await verifyAuth(req);
    const snap = await adminDb.collection("announcements").orderBy("createdAt", "desc").get();
    return NextResponse.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    if (userSnap.data()?.role !== "superadmin") return forbidden("Only admins can post announcements");
    const body = await req.json();
    if (!body || !hasOnlyKeys(body, ["title", "body", "pinned"]) || !isShortString(body.title, 120) || !isShortString(body.body, 5000)) return badRequest("Invalid announcement fields");
    if (body.pinned !== undefined && typeof body.pinned !== "boolean") return badRequest("pinned must be a boolean");
    const ref = await adminDb.collection("announcements").add({
      title:     body.title,
      body:      body.body,
      pinned:    body.pinned ?? false,
      createdBy: uid,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    if (e.message === "Forbidden") return forbidden();
    return serverError();
  }
}
