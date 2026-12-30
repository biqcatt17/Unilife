export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, badRequest, serverError, toErrorResponse } from "@/lib/api-auth";
import { hasOnlyKeys, isDateOnly, isShortString, isTime24 } from "@/lib/request-validation";

export async function GET(req: NextRequest) {
  try {
    const uid      = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    const classId  = userSnap.data()?.classId;

    const snap = await adminDb.collection("events").get();
    const all  = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));

    // Return personal events + class-wide events for the user's class
    const filtered = all.filter(e =>
      e.createdBy === uid ||
      !e.classId  ||
      (classId && e.classId === classId)
    );
    filtered.sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    return NextResponse.json(filtered);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const uid      = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    const userData = userSnap.data();
    const body     = await req.json();
    if (!body || !hasOnlyKeys(body, ["title", "description", "eventDate", "eventTime", "location", "isClassWide"]) || !isShortString(body.title, 120) || !isDateOnly(body.eventDate)) return badRequest("Invalid event fields");
    if (body.description !== undefined && !isShortString(body.description, 2000, 0)) return badRequest("Invalid description");
    if (body.location !== undefined && !isShortString(body.location, 160, 0)) return badRequest("Invalid location");
    if (body.eventTime !== undefined && !isTime24(body.eventTime)) return badRequest("Invalid event time");
    if (body.isClassWide !== undefined && typeof body.isClassWide !== "boolean") return badRequest("Invalid class visibility");

    const payload: any = {
      title: body.title.trim(), description: body.description?.trim() ?? "", eventDate: body.eventDate,
      ...(body.eventTime ? { eventTime: body.eventTime } : {}), ...(body.location ? { location: body.location.trim() } : {}),
      createdBy: uid,
      createdAt: new Date().toISOString(),
    };

    if (body.isClassWide) {
      if (userData?.role !== "superadmin") return forbidden("Only superadmins can post class-wide events");
      if (!userData?.classId) return badRequest("Set up your class first");
      payload.classId     = userData.classId;
      payload.isClassWide = true;
    } else {
      delete payload.classId;
      delete payload.isClassWide;
    }

    const ref = await adminDb.collection("events").add(payload);
    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    if (e.message === "Forbidden")    return forbidden();
    return serverError();
  }
}
