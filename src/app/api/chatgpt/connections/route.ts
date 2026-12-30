import { NextRequest, NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebase-admin";
import { revokeOAuthTokens } from "@/lib/chatgpt-oauth";

export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest) {
  try {
    const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const identity = await adminAuth.verifyIdToken(token);
    await revokeOAuthTokens(identity.uid);
    return NextResponse.json({ disconnected: true });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
