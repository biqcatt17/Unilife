import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, serverError } from "@/lib/api-auth";

export const dynamic = "force-dynamic";
const USER_COLLECTIONS = ["courses", "enrollments", "tasks", "attendance", "expenses", "grades", "studyLogs", "focusNotes", "focusSessions", "flashcardDecks", "userHabits", "studyPlans", "eventRSVPs", "adminRequests"];

async function getOwnedRows(collection: string, uid: string) {
  const result: Array<{ id: string; [key: string]: unknown }> = [];
  let cursor: FirebaseFirestore.QueryDocumentSnapshot | undefined;
  while (true) {
    let query = adminDb.collection(collection).where(collection === "adminRequests" ? "uid" : "userId", "==", uid).orderBy("__name__").limit(500);
    if (cursor) query = query.startAfter(cursor);
    const page = await query.get();
    result.push(...page.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    if (result.length > 20_000) throw new Error("Export too large");
    if (page.size < 500) return result;
    cursor = page.docs[page.docs.length - 1];
  }
}

async function getUserSubcollection(uid: string, name: string) {
  const snapshot = await adminDb.collection("users").doc(uid).collection(name).orderBy("__name__").get();
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function GET(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    const [profileSnap, ...collections] = await Promise.all([
      adminDb.collection("users").doc(uid).get(),
      ...USER_COLLECTIONS.map(name => getOwnedRows(name, uid)),
    ]);
    const profile = profileSnap.data() ?? null;
    if (profile) { delete profile.fcmTokens; }
    const classSnap = profile?.classId ? await adminDb.collection("classes").doc(profile.classId).get() : null;
    const [authoredEvents, authoredAnnouncements] = await Promise.all([
      adminDb.collection("events").where("createdBy", "==", uid).get(),
      adminDb.collection("announcements").where("createdBy", "==", uid).get(),
    ]);
    const data: Record<string, unknown> = {
      exportedAt: new Date().toISOString(),
      profile,
      class: classSnap?.exists ? { id: classSnap.id, name: classSnap.data()?.name, major: classSnap.data()?.major } : null,
      records: Object.fromEntries(USER_COLLECTIONS.map((name, index) => [name, collections[index]])),
      authoredEvents: authoredEvents.docs.map(doc => ({ id: doc.id, ...doc.data() })),
      authoredAnnouncements: authoredAnnouncements.docs.map(doc => ({ id: doc.id, ...doc.data() })),
    };
    const consents = await adminDb.collection(`consents/${uid}/terms`).get();
    data.termsConsents = consents.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    const [aiUsage, focusScores] = await Promise.all([
      getUserSubcollection(uid, "aiUsage"),
      getUserSubcollection(uid, "focusScores"),
    ]);
    data.userSubcollections = { aiUsage, focusScores };
    const recordCount = Object.values(data.records as Record<string, unknown[]>).reduce((count, rows) => count + rows.length, 0);
    if (recordCount > 20_000) return NextResponse.json({ error: "This account has too much data for a single export. Contact support for assistance." }, { status: 413 });
    return new NextResponse(JSON.stringify(data, null, 2), { headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="unilife-data-${uid}.json"`,
      "Cache-Control": "private, no-store",
    } });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "Unauthorized") return unauthorized();
    if (error instanceof Error && error.message === "Export too large") return NextResponse.json({ error: "This account has too much data for a single export. Contact support for assistance." }, { status: 413 });
    return serverError();
  }
}
