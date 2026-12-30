export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, forbidden, badRequest, notFound, toErrorResponse } from "@/lib/api-auth";

// POST — student joins a class using a join code
export async function POST(req: NextRequest) {
  try {
    const uid      = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    const userData = userSnap.data();

    if (!userSnap.exists) return notFound("Student profile not found");
    if (userData?.role !== "student") return forbidden("Only student accounts can join a class with a join code");
    if (userData.classId) return badRequest("You are already in a class");

    const body = await req.json();
    const code = typeof body?.joinCode === "string" ? body.joinCode.trim() : typeof body?.code === "string" ? body.code.trim() : "";
    if (!/^[A-Z0-9]{4,12}$/i.test(code)) return badRequest("A valid join code is required");

    const snap = await adminDb.collection("classes").where("joinCode", "==", code.toUpperCase()).get();
    if (snap.empty) return NextResponse.json({ error: "Invalid join code" }, { status: 404 });

    const classDoc = snap.docs[0];
    await adminDb.runTransaction(async (transaction) => {
      const userRef = adminDb.collection("users").doc(uid);
      const [freshUser, freshClass] = await Promise.all([
        transaction.get(userRef),
        transaction.get(classDoc.ref),
      ]);
      if (!freshClass.exists || freshClass.data()?.joinCode !== code.toUpperCase() || freshClass.data()?.status === "deleting") throw new Error("Invalid join code");
      if (freshUser.data()?.role !== "student") throw new Error("Student account required");
      if (freshUser.data()?.classId) throw new Error("Already in a class");
      transaction.update(userRef, { classId: classDoc.id });
    });

    return NextResponse.json({ id: classDoc.id, ...classDoc.data() });
  } catch (error) {
    if (error instanceof Error && error.message === "Forbidden") return forbidden();
    if (error instanceof Error && error.message === "Already in a class") return badRequest("You are already in a class");
    if (error instanceof Error && error.message === "Invalid join code") return NextResponse.json({ error: "Invalid join code" }, { status: 404 });
    return toErrorResponse(error);
  }
}
