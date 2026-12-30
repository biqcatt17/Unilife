export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, badRequest, serverError } from "@/lib/api-auth";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const uid      = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    if (userSnap.data()?.role !== "superadmin") return forbidden("Superadmin only");

    const classSnap = await adminDb.collection("classes").doc(id).get();
    if (!classSnap.exists) return badRequest("Class not found");

    // Clear classId from all members and the admin
    // Block new joins before processing large classes in bounded batches.
    await classSnap.ref.update({ status: "deleting" });
    const members = await adminDb.collection("users").where("classId", "==", id).get();
    for (let offset = 0; offset < members.docs.length; offset += 400) {
      const batch = adminDb.batch();
      members.docs.slice(offset, offset + 400).forEach(doc => batch.update(doc.ref, { classId: null }));
      await batch.commit();
    }
    await classSnap.ref.delete();

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "Unauthorized") return unauthorized();
    if (error instanceof Error && error.message === "Forbidden")    return forbidden();
    return serverError();
  }
}
