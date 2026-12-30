export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, badRequest, forbidden, serverError, toErrorResponse } from "@/lib/api-auth";
import { hasOnlyKeys, isShortString, isStringArray, isTime24 } from "@/lib/request-validation";

export async function GET(req: NextRequest) {
  try {
    const uid  = await verifyAuth(req);
    const snap = await adminDb.collection("courses").where("userId", "==", uid).get();
    const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    return NextResponse.json(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const uid      = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    const isAdmin  = userSnap.data()?.role === "superadmin";
    const body     = await req.json();
    const allowed = ["name", "code", "description", "instructor", "room", "days", "startTime", "endTime", "color", "isOfficial"];
    if (!body || !hasOnlyKeys(body, allowed) || !isShortString(body.name, 120) || !isShortString(body.code, 40)) return badRequest("Invalid course fields");
    if (body.description !== undefined && !isShortString(body.description, 1000, 0)) return badRequest("Invalid description");
    if (body.instructor !== undefined && !isShortString(body.instructor, 120, 0)) return badRequest("Invalid instructor");
    if (body.room !== undefined && !isShortString(body.room, 80, 0)) return badRequest("Invalid room");
    if (!isStringArray(body.days) || !body.days.every((day: string) => ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].includes(day))) return badRequest("Invalid course days");
    if (!isTime24(body.startTime) || !isTime24(body.endTime) || typeof body.color !== "string" || !/^#[0-9a-f]{6}$/i.test(body.color)) return badRequest("Invalid schedule or color");

    const payload: Record<string, unknown> = {
      name: body.name.trim(), code: body.code.trim(), description: body.description?.trim() ?? "",
      instructor: body.instructor?.trim() ?? "", room: body.room?.trim() ?? "", days: body.days,
      startTime: body.startTime, endTime: body.endTime, color: body.color,
      createdAt: new Date().toISOString(),
    };

    if (isAdmin && body.isOfficial) {
      // Official course: scoped to admin's class
      const classId = userSnap.data()?.classId;
      if (!classId) return badRequest("Create your class first before adding official courses");
      payload.isOfficial = true;
      payload.createdBy  = uid;
      payload.classId    = classId;
      delete payload.userId;
    } else {
      payload.userId     = uid;
      payload.isOfficial = false;
    }

    const ref = await adminDb.collection("courses").add(payload);
    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    if (e.message === "Forbidden")    return forbidden();
    return serverError();
  }
}
