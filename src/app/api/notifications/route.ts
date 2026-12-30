import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, badRequest, serverError } from "@/lib/api-auth";

export async function PATCH(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    const body = await req.json();
    if (typeof body?.enabled !== "boolean") return badRequest("enabled must be a boolean");
    const ref = adminDb.collection("users").doc(uid);
    if (body.enabled) await ref.set({ notificationsEnabled: true }, { merge: true });
    else await ref.update({ notificationsEnabled: false, fcmTokens: FieldValue.delete() });
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}
