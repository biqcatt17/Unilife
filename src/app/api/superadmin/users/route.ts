export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, badRequest, notFound, serverError } from "@/lib/api-auth";
import { isRecord, isShortString } from "@/lib/request-validation";
import type { PremiumGrant } from "@/types";

function parsePremiumGrant(value: unknown): PremiumGrant | null {
  if (!isRecord(value)
    || typeof value.expiresAt !== "string"
    || typeof value.grantedAt !== "string"
    || typeof value.grantedBy !== "string") return null;
  const expiresAt = new Date(value.expiresAt);
  if (Number.isNaN(expiresAt.getTime()) || expiresAt.toISOString() !== value.expiresAt) return null;
  return { expiresAt: value.expiresAt, grantedAt: value.grantedAt, grantedBy: value.grantedBy };
}

export async function GET(req: NextRequest) {
  try {
    const uid      = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    if (userSnap.data()?.role !== "superadmin") return forbidden("Superadmin only");

    const [userSnap2, classSnap] = await Promise.all([
      adminDb.collection("users").get(),
      adminDb.collection("classes").get(),
    ]);
    const classMap: Record<string, string> = {};
    classSnap.docs.forEach(d => { classMap[d.id] = (d.data() as any).name; });
    const docs = userSnap2.docs.map(d => {
      const data = d.data();
      return {
        uid: d.id,
        displayName: data.displayName ?? "",
        email: data.email ?? "",
        role: data.role === "superadmin" ? "superadmin" : "student",
        classId: data.classId ?? null,
        className: data.classId ? (classMap[data.classId] ?? "Unknown class") : null,
        createdAt: data.createdAt ?? null,
        premiumGrant: parsePremiumGrant(data.premiumGrant),
      };
    });
    docs.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
    return NextResponse.json(docs);
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    if (e.message === "Forbidden")    return forbidden();
    return serverError();
  }
}

// PATCH — superadmin can change any user's role
export async function PATCH(req: NextRequest) {
  try {
    const uid      = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    if (userSnap.data()?.role !== "superadmin") return forbidden("Superadmin only");

    const body: unknown = await req.json();
    if (!isRecord(body) || !isShortString(body.targetUid, 128)) {
      return badRequest("targetUid is required");
    }

    const targetUid = body.targetUid;
    const targetRef = adminDb.collection("users").doc(targetUid);

    if (body.action === "grant-premium") {
      if (!isShortString(body.expiresAt, 40)) return badRequest("A valid expiration date is required");
      const expiresAt = new Date(body.expiresAt);
      if (Number.isNaN(expiresAt.getTime()) || expiresAt.toISOString() !== body.expiresAt || expiresAt.getTime() <= Date.now()) {
        return badRequest("Expiration must be a future ISO date");
      }
      const target = await targetRef.get();
      if (!target.exists) return notFound("User not found");
      const premiumGrant = {
        expiresAt: expiresAt.toISOString(),
        grantedAt: new Date().toISOString(),
        grantedBy: uid,
      };
      await targetRef.update({ premiumGrant });
      return NextResponse.json({ success: true, premiumGrant });
    }

    if (body.action === "revoke-premium") {
      const target = await targetRef.get();
      if (!target.exists) return notFound("User not found");
      await targetRef.update({ premiumGrant: null });
      return NextResponse.json({ success: true, premiumGrant: null });
    }

    const role = body.role;
    if (typeof role !== "string" || !["student", "superadmin"].includes(role)) {
      return badRequest("A valid role is required");
    }
    if (targetUid === uid) return badRequest("Cannot change your own role here");

    const target = await targetRef.get();
    if (!target.exists) return notFound("User not found");
    await targetRef.update({ role });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    if (e.message === "Forbidden")    return forbidden();
    return serverError();
  }
}
