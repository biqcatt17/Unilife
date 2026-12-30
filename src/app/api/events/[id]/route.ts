export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, notFound, serverError } from "@/lib/api-auth";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await verifyAuth(req);
    const { id } = await params;
    const snap = await adminDb.collection("events").doc(id).get();
    if (!snap.exists) return notFound();
    const eventData = snap.data();
    const userSnap  = await adminDb.collection("users").doc(uid).get();
    const userData = userSnap.data();
    const isClassAdmin = userData?.role === "superadmin" && eventData?.classId && eventData.classId === userData.classId;
    const isCreator = eventData?.createdBy === uid;
    if (!isClassAdmin && !isCreator) return forbidden("You can only delete your own events or events for your class");
    const rsvps = await adminDb.collection("eventRSVPs").where("eventId", "==", id).get();
    for (let index = 0; index < rsvps.docs.length; index += 350) {
      const batch = adminDb.batch();
      rsvps.docs.slice(index, index + 350).forEach(rsvp => batch.delete(rsvp.ref));
      await batch.commit();
    }
    await adminDb.collection("events").doc(id).delete();
    return NextResponse.json({ success: true });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}
