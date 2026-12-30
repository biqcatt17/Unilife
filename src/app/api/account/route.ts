import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb, adminStorage } from "@/lib/firebase-admin";
import { verifyRecentAuth, unauthorized, forbidden, serverError } from "@/lib/api-auth";

export const dynamic = "force-dynamic";
const OWNED_COLLECTIONS = ["courses", "enrollments", "tasks", "attendance", "expenses", "grades", "studyLogs", "focusNotes", "focusSessions", "flashcardDecks", "userHabits", "studyPlans", "eventRSVPs"];

async function removeQuery(collection: string, field: string, uid: string) {
  while (true) {
    const page = await adminDb.collection(collection).where(field, "==", uid).limit(350).get();
    if (page.empty) return;
    const batch = adminDb.batch();
    page.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    if (page.size < 350) return;
  }
}

async function removeUserSubcollection(uid: string, name: string) {
  const collection = adminDb.collection("users").doc(uid).collection(name);
  while (true) {
    const page = await collection.limit(350).get();
    if (page.empty) return;
    const batch = adminDb.batch();
    page.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    if (page.size < 350) return;
  }
}

export async function DELETE(req: NextRequest) {
  let uid = "";
  try {
    uid = await verifyRecentAuth(req);
    const userRef = adminDb.collection("users").doc(uid);
    const userSnap = await userRef.get();

    // Remove the user's own rows in bounded batches. Shared class content is retained.
    for (const collection of OWNED_COLLECTIONS) await removeQuery(collection, "userId", uid);
    await removeQuery("adminRequests", "uid", uid);
    await Promise.all(["aiUsage", "focusScores"].map(name => removeUserSubcollection(uid, name)));
    await Promise.all(["chatgptOAuthTokens", "chatgptOAuthCodes"].map(name => removeQuery(name, "uid", uid)));
    const [events, announcements] = await Promise.all([
      adminDb.collection("events").where("createdBy", "==", uid).get(),
      adminDb.collection("announcements").where("createdBy", "==", uid).get(),
    ]);
    for (const event of events.docs) {
      if (event.data().classId) await event.ref.update({ createdBy: null });
      else {
        await removeQuery("eventRSVPs", "eventId", event.id);
        await event.ref.delete();
      }
    }
    // Announcements may already have been seen by a class; retain content and remove attribution.
    for (const announcement of announcements.docs) await announcement.ref.update({ createdBy: null });
    // If the user marked another student's attendance, retain the attendance and remove attribution.
    while (true) {
      const marked = await adminDb.collection("attendance").where("markedBy", "==", uid).limit(350).get();
      if (marked.empty) break;
      const batch = adminDb.batch();
      marked.docs.forEach(doc => batch.update(doc.ref, { markedBy: null }));
      await batch.commit();
    }

    const consentVersions = await adminDb.collection(`consents/${uid}/terms`).get();
    if (!consentVersions.empty) {
      const batch = adminDb.batch();
      consentVersions.docs.forEach(doc => batch.delete(doc.ref));
      await batch.commit();
    }
    const username = userSnap.data()?.username;
    if (typeof username === "string") {
      const usernameRef = adminDb.collection("usernames").doc(username);
      const usernameSnap = await usernameRef.get();
      if (usernameSnap.data()?.uid === uid) await usernameRef.delete();
    }
    try { await adminStorage.bucket().file(`avatars/${uid}`).delete({ ignoreNotFound: true }); } catch (error) { console.error("Avatar cleanup failed"); throw error; }
    await userRef.delete();
    await adminAuth.deleteUser(uid);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "Unauthorized") return unauthorized();
    if (error instanceof Error && error.message === "Recent authentication required") return NextResponse.json({ error: "Please sign in again before deleting your account" }, { status: 401 });
    if (error instanceof Error && error.message === "Forbidden") return forbidden(error.message);
    console.error("Account deletion failed", uid ? "for authenticated account" : "before authentication");
    return serverError("Account deletion could not be completed. Please retry or contact support.");
  }
}
