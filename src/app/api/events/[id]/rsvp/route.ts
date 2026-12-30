export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, notFound, serverError } from "@/lib/api-auth";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await verifyAuth(req);
    const { id } = await params;
    const eventSnap = await adminDb.collection("events").doc(id).get();
    if (!eventSnap.exists) return notFound("Event not found");
    const [userSnap, countSnap, mineSnap] = await Promise.all([
      adminDb.collection("users").doc(uid).get(),
      adminDb.collection("eventRSVPs").where("eventId", "==", id).count().get(),
      adminDb.collection("eventRSVPs").where("eventId", "==", id).where("userId", "==", uid).limit(1).get(),
    ]);
    const event = eventSnap.data()!;
    const classId = userSnap.data()?.classId;
    if (event.classId && event.classId !== classId && event.createdBy !== uid) return forbidden();
    return NextResponse.json({ count: countSnap.data().count, attending: !mineSnap.empty });
  } catch (error: any) {
    if (error.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await verifyAuth(req);
    const { id: eventId } = await params;
    const eventSnap = await adminDb.collection("events").doc(eventId).get();
    if (!eventSnap.exists) return notFound("Event not found");
    const userSnap = await adminDb.collection("users").doc(uid).get();
    const event = eventSnap.data()!;
    if (event.classId && event.classId !== userSnap.data()?.classId && event.createdBy !== uid) return forbidden();
    const rsvpCollection = adminDb.collection("eventRSVPs");
    const rsvpRef = rsvpCollection.doc(`${eventId}_${uid}`);
    const result = await adminDb.runTransaction(async transaction => {
      // Retain compatibility with RSVP documents created before IDs became deterministic.
      const legacy = await transaction.get(rsvpCollection
        .where("eventId", "==", eventId)
        .where("userId", "==", uid)
        .limit(1));
      if (!legacy.empty) return { id: legacy.docs[0].id, created: false };

      const existing = await transaction.get(rsvpRef);
      if (existing.exists) return { id: rsvpRef.id, created: false };

      transaction.create(rsvpRef, {
        userId: uid,
        eventId,
        rsvpedAt: new Date().toISOString(),
      });
      return { id: rsvpRef.id, created: true };
    });
    return NextResponse.json({ id: result.id }, { status: result.created ? 201 : 200 });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    if (e.message === "Forbidden") return forbidden();
    return serverError();
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await verifyAuth(req);
    const { id: eventId } = await params;
    const snap = await adminDb.collection("eventRSVPs")
      .where("eventId", "==", eventId)
      .where("userId", "==", uid)
      .get();
    if (snap.empty) return NextResponse.json({ success: true });
    await Promise.all(snap.docs.map(d => d.ref.delete()));
    return NextResponse.json({ success: true });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}
