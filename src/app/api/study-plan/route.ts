export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { badRequest, forbidden, serverError, unauthorized, verifyAuth, requirePlus, toErrorResponse } from "@/lib/api-auth";
import { isRecord } from "@/lib/request-validation";

function validBlock(block: unknown): block is Record<string, string> {
  if (!isRecord(block)) return false;
  const { date, weekday, startTime, endTime, taskId, taskTitle, courseName, reason } = block;
  const values = [date, weekday, startTime, endTime, taskId, taskTitle, courseName, reason];
  return values.every((value) => typeof value === "string" && value.length > 0 && value.length <= 200)
    && typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
    && typeof startTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)
    && typeof endTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(endTime);
}

export async function GET(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    await requirePlus(uid);
    const today = new Date().toISOString().slice(0, 10);
    const snapshot = await adminDb.collection("studyPlans").where("userId", "==", uid).get();
    const blocks = snapshot.docs.map((doc) => ({ id: doc.id, ...(doc.data() as { date?: string; startTime?: string }) }))
      .filter((block): block is { id: string; date: string; startTime: string } => typeof block.date === "string" && typeof block.startTime === "string" && block.date >= today)
      .sort((first, second) => `${first.date}${first.startTime}`.localeCompare(`${second.date}${second.startTime}`));
    return NextResponse.json(blocks);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    await requirePlus(uid);
    const body = await req.json();
    if (!isRecord(body) || !Array.isArray(body.blocks) || body.blocks.length < 1 || body.blocks.length > 14 || !body.blocks.every(validBlock)) return badRequest("Provide up to 14 valid study blocks");

    const existing = await adminDb.collection("studyPlans").where("userId", "==", uid).get();
    const batch = adminDb.batch();
    for (const doc of existing.docs) {
      if (doc.data().status === "planned") batch.delete(doc.ref);
    }

    const now = new Date().toISOString();
    const refs = body.blocks.map((block) => {
      const ref = adminDb.collection("studyPlans").doc();
      batch.set(ref, { ...block, userId: uid, status: "planned", createdAt: now, updatedAt: now });
      return ref;
    });
    await batch.commit();
    return NextResponse.json({ blocks: body.blocks.map((block, index) => ({ id: refs[index].id, ...block, status: "planned" })) }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return unauthorized();
    if (error instanceof Error && error.message === "Premium required") return forbidden("UniLife Plus is required for saved study plans");
    return serverError();
  }
}
