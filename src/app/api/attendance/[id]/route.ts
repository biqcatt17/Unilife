export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, forbidden, notFound, toErrorResponse } from "@/lib/api-auth";
import { hasOnlyKeys, isRecord } from "@/lib/request-validation";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await verifyAuth(req);
    const { id } = await params;
    const snap = await adminDb.collection("attendance").doc(id).get();
    if (!snap.exists) return notFound();
    if (snap.data()?.userId !== uid) return forbidden();
    const body = await req.json();
    if (!isRecord(body) || !hasOnlyKeys(body, ["status"]) || !["present", "absent", "late"].includes(body.status as string)) {
      return NextResponse.json({ error: "A valid attendance status is required" }, { status: 400 });
    }
    await snap.ref.update({ status: body.status });
    return NextResponse.json({ success: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
