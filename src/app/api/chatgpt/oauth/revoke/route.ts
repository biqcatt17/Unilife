import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { digest } from "@/lib/chatgpt-oauth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const form = new URLSearchParams(await req.text());
  const token = form.get("token");
  if (token) await adminDb.collection("chatgptOAuthTokens").doc(digest(token)).delete().catch(() => {});
  return new NextResponse(null, { status: 200, headers: { "Cache-Control": "no-store" } });
}
