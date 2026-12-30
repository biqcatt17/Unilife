export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { badRequest, forbidden, notFound, toErrorResponse, verifyAuth, requirePlus } from "@/lib/api-auth";
import { isRecord } from "@/lib/request-validation";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await verifyAuth(req);
    await requirePlus(uid);
    const { id } = await params;
    const body = await req.json();
    if (!isRecord(body) || !["complete", "skip", "move"].includes(body.action as string)) return badRequest("Use a valid study plan action");
    const ref = adminDb.collection("studyPlans").doc(id);
    const block = await ref.get();
    if (!block.exists) return notFound("Study block not found");
    if (block.data()?.userId !== uid) return forbidden();

    const updates: Record<string, string> = { updatedAt: new Date().toISOString() };
    if (body.action === "complete") updates.status = "completed";
    if (body.action === "skip") updates.status = "skipped";
    if (body.action === "move") {
      const nextDay = new Date(`${block.data()?.date}T00:00:00.000Z`);
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      updates.date = nextDay.toISOString().slice(0, 10);
      updates.weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][nextDay.getUTCDay()];
      updates.status = "planned";
      updates.reason = "Moved from previous day";
    }
    await ref.update(updates);
    return NextResponse.json({ id, ...block.data(), ...updates });
  } catch (error) {
    return toErrorResponse(error);
  }
}
