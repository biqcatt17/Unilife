export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, badRequest, notFound, serverError } from "@/lib/api-auth";

// PATCH — superadmin approves or rejects a request
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return NextResponse.json({ error: "Class representative roles are no longer available" }, { status: 410 });
}

// DELETE — applicant cancels their own pending request
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const uid    = await verifyAuth(req);
    const snap   = await adminDb.collection("adminRequests").doc(id).get();
    if (!snap.exists) return notFound();
    const data = snap.data()!;
    if (data.uid !== uid) return forbidden("Not your request");
    if (data.status !== "pending") return badRequest("Only pending requests can be cancelled");
    await adminDb.collection("adminRequests").doc(id).delete();
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "";
    if (message === "Unauthorized") return unauthorized();
    if (message === "Forbidden")    return forbidden();
    return serverError();
  }
}
