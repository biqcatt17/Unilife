export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, serverError } from "@/lib/api-auth";

// GET — superadmin gets all requests
export async function GET(req: NextRequest) {
  try {
    const uid      = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    if (userSnap.data()?.role !== "superadmin") return forbidden("Superadmin only");

    const status = req.nextUrl.searchParams.get("status");
    const snap   = await adminDb.collection("adminRequests").get();
    let docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
    if (status) docs = docs.filter(d => d.status === status);
    docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return NextResponse.json(docs);
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    if (e.message === "Forbidden")    return forbidden();
    return serverError();
  }
}

// POST — authenticated user submits a class rep request
export async function POST(req: NextRequest) {
  return NextResponse.json({ error: "Class representative roles are no longer available" }, { status: 410 });
}
