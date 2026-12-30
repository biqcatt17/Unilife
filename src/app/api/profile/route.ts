export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, serverError, badRequest, notFound, toErrorResponse } from "@/lib/api-auth";

export async function GET(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    const snap = await adminDb.collection("users").doc(uid).get();
    if (!snap.exists) return NextResponse.json(null);
    const data = snap.data()!;
    const { fcmTokens: _fcmTokens, ...profile } = data;
    return NextResponse.json({ id: snap.id, ...profile });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const uid  = await verifyAuth(req);
    const body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return badRequest("A profile object is required");
    const allowed = new Set(["displayName", "username", "phone", "studentId", "monthlyBudgetUSD", "onboardingComplete", "avatarPath", "photoURL"]);
    if (Object.keys(body).some(key => !allowed.has(key))) return badRequest("Profile contains unsupported fields");

    const updates: Record<string, unknown> = {};
    if ("displayName" in body) {
      if (typeof body.displayName !== "string" || !body.displayName.trim() || body.displayName.trim().length > 100) return badRequest("displayName must be 1–100 characters");
      updates.displayName = body.displayName.trim();
    }
    if ("username" in body) {
      if (typeof body.username !== "string" || !/^[a-zA-Z0-9._-]{3,20}$/.test(body.username.trim().replace(/^@/, ""))) return badRequest("Invalid username");
      updates.username = body.username.trim().replace(/^@/, "").toLowerCase();
    }
    if ("phone" in body) {
      if (typeof body.phone !== "string" || body.phone.length > 40) return badRequest("phone must be 40 characters or fewer");
      updates.phone = body.phone;
    }
    if ("studentId" in body) {
      if (typeof body.studentId !== "string" || body.studentId.length > 80) return badRequest("studentId must be 80 characters or fewer");
      updates.studentId = body.studentId;
    }
    if ("monthlyBudgetUSD" in body) {
      if (typeof body.monthlyBudgetUSD !== "number" || !Number.isFinite(body.monthlyBudgetUSD) || body.monthlyBudgetUSD < 0 || body.monthlyBudgetUSD > 1_000_000) return badRequest("monthlyBudgetUSD must be between 0 and 1000000");
      updates.monthlyBudgetUSD = body.monthlyBudgetUSD;
    }
    if ("onboardingComplete" in body) {
      if (typeof body.onboardingComplete !== "boolean") return badRequest("onboardingComplete must be a boolean");
      updates.onboardingComplete = body.onboardingComplete;
    }
    if ("avatarPath" in body) {
      if (body.avatarPath !== `avatars/${uid}` && body.avatarPath !== null) return badRequest("Invalid avatar path");
      updates.avatarPath = body.avatarPath;
    }
    if ("photoURL" in body) {
      if (body.photoURL !== null && (typeof body.photoURL !== "string" || body.photoURL.length > 2048)) return badRequest("Invalid photo URL");
      updates.photoURL = body.photoURL;
    }

    const profileRef = adminDb.collection("users").doc(uid);
    const profile = await profileRef.get();
    if (!profile.exists) return notFound("Profile not found");
    if (Object.keys(updates).length) await profileRef.update(updates);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}
