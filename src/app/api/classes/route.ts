export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, badRequest, serverError, toErrorResponse } from "@/lib/api-auth";
import { hasOnlyKeys, isShortString } from "@/lib/request-validation";

function generateJoinCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase(); // e.g. "A3B9KZ"
}

// GET — return the class the current user belongs to / manages
export async function GET(req: NextRequest) {
  try {
    const uid      = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    const classId  = userSnap.data()?.classId;
    if (!classId) return NextResponse.json(null);
    const classSnap = await adminDb.collection("classes").doc(classId).get();
    if (!classSnap.exists) return NextResponse.json(null);
    return NextResponse.json({ id: classSnap.id, ...classSnap.data() });
  } catch (error) {
    return toErrorResponse(error);
  }
}

// POST — admin creates a new class (sets their own classId)
export async function POST(req: NextRequest) {
  try {
    const uid      = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    const userData = userSnap.data();
    if (userData?.role !== "superadmin") return forbidden("Only admins can create a class");
    if (userData?.classId)         return badRequest("You already manage a class");

    const body = await req.json();
    if (!body || !hasOnlyKeys(body, ["name", "major", "joinCode"]) || !isShortString(body.name, 120) || !isShortString(body.major, 120)) return badRequest("Invalid class details");
    if (body.joinCode !== undefined && (typeof body.joinCode !== "string" || !/^[A-Z0-9]{4,12}$/i.test(body.joinCode.trim()))) return badRequest("Join code must be 4–12 letters or numbers");

    const joinCode = (body.joinCode?.trim() || generateJoinCode()).toUpperCase();
    const userRef = adminDb.collection("users").doc(uid);
    const classRef = adminDb.collection("classes").doc();

    await adminDb.runTransaction(async transaction => {
      const [freshUser, matchingCode] = await Promise.all([
        transaction.get(userRef),
        transaction.get(adminDb.collection("classes").where("joinCode", "==", joinCode)),
      ]);
      if (freshUser.data()?.role !== "superadmin") throw new Error("Forbidden");
      if (freshUser.data()?.classId) throw new Error("Already manages a class");
      if (!matchingCode.empty) throw new Error("Join code already in use");

      transaction.create(classRef, {
        name: body.name.trim(),
        major: body.major.trim(),
        joinCode,
        adminUid: uid,
        createdAt: new Date().toISOString(),
      });
      transaction.update(userRef, { classId: classRef.id });
    });

    return NextResponse.json({ id: classRef.id, joinCode }, { status: 201 });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    if (e.message === "Forbidden")    return forbidden();
    if (e.message === "Already manages a class") return badRequest("You already manage a class");
    if (e.message === "Join code already in use") return badRequest("That join code is already in use");
    if (e.message === "Bad Request")  return badRequest();
    return serverError();
  }
}
