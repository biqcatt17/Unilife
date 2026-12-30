export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, notFound, serverError } from "@/lib/api-auth";
import { hasOnlyKeys, isShortString, isStringArray, isTime24 } from "@/lib/request-validation";

async function getCourse(id: string) {
  const snap = await adminDb.collection("courses").doc(id).get();
  return snap.exists ? snap : null;
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid      = await verifyAuth(req);
    const { id }   = await params;
    const snap     = await getCourse(id);
    if (!snap) return notFound();

    const data     = snap.data()!;
    const userSnap = await adminDb.collection("users").doc(uid).get();
    const isAdmin  = userSnap.data()?.role === "superadmin";

    // Official courses: only the admin who created it can edit
    if (data.isOfficial && !isAdmin) return forbidden("Official courses cannot be edited by students");
    if (data.isOfficial && isAdmin && data.createdBy !== uid) return forbidden("Only the creating admin can edit this course");
    // Personal courses: only the owner can edit
    if (!data.isOfficial && data.userId !== uid) return forbidden();

    const body = await req.json();
    const allowed = ["name", "code", "description", "instructor", "room", "days", "startTime", "endTime", "color"];
    if (!body || !hasOnlyKeys(body, allowed) || !Object.keys(body).length) return NextResponse.json({ error: "Invalid course fields" }, { status: 400 });
    if (("name" in body && !isShortString(body.name, 120)) || ("code" in body && !isShortString(body.code, 40)) || ("description" in body && !isShortString(body.description, 1000, 0)) || ("instructor" in body && !isShortString(body.instructor, 120, 0)) || ("room" in body && !isShortString(body.room, 80, 0)) || ("days" in body && (!isStringArray(body.days) || !body.days.every((day: string) => ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].includes(day)))) || (("startTime" in body || "endTime" in body) && !(isTime24(body.startTime) && isTime24(body.endTime))) || ("color" in body && (typeof body.color !== "string" || !/^#[0-9a-f]{6}$/i.test(body.color)))) return NextResponse.json({ error: "Invalid course fields" }, { status: 400 });
    await adminDb.collection("courses").doc(id).update(Object.fromEntries(Object.entries(body).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value])));
    return NextResponse.json({ success: true });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    if (e.message === "Forbidden") return forbidden();
    return serverError();
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid      = await verifyAuth(req);
    const { id }   = await params;
    const snap     = await getCourse(id);
    if (!snap) return notFound();

    const data     = snap.data()!;
    const userSnap = await adminDb.collection("users").doc(uid).get();
    const isAdmin  = userSnap.data()?.role === "superadmin";

    if (data.isOfficial && !isAdmin) return forbidden("Official courses cannot be deleted by students");
    if (data.isOfficial && isAdmin && data.createdBy !== uid) return forbidden("Only the creating admin can delete this course");
    if (!data.isOfficial && data.userId !== uid) return forbidden();

    await adminDb.collection("courses").doc(id).delete();
    return NextResponse.json({ success: true });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    if (e.message === "Forbidden") return forbidden();
    return serverError();
  }
}
