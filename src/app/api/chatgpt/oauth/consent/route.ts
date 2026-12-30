import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase-admin";
import { CHATGPT_MCP_RESOURCE, CHATGPT_SCOPE, randomSecret, digest, validateOAuthClient } from "@/lib/chatgpt-oauth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const authorization = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!authorization || typeof body !== "object" || !body) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const identity = await adminAuth.verifyIdToken(authorization);
    const clientId = typeof body.client_id === "string" ? body.client_id : "";
    const redirectUri = typeof body.redirect_uri === "string" ? body.redirect_uri : "";
    const state = typeof body.state === "string" ? body.state : "";
    const challenge = typeof body.code_challenge === "string" ? body.code_challenge : "";
    const challengeMethod = typeof body.code_challenge_method === "string" ? body.code_challenge_method : "";
    const scope: string[] = typeof body.scope === "string" ? body.scope.split(/\s+/).filter(Boolean) : [];
    const resource = body.resource === CHATGPT_MCP_RESOURCE ? CHATGPT_MCP_RESOURCE : "";
    if (!resource || !state || state.length > 2048 || challengeMethod !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(challenge) || !scope.includes(CHATGPT_SCOPE) || scope.some((requested) => requested !== CHATGPT_SCOPE)) {
      return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    }
    const client = await validateOAuthClient(clientId, redirectUri);
    if (!client) return NextResponse.json({ error: "invalid_client" }, { status: 400 });

    const code = randomSecret();
    await adminDb.collection("chatgptOAuthCodes").doc(digest(code)).create({
      uid: identity.uid, clientId, redirectUri, codeChallenge: challenge,
      scope: CHATGPT_SCOPE, resource, expiresAt: Date.now() + 5 * 60 * 1000,
    });
    const callback = new URL(redirectUri);
    callback.searchParams.set("code", code);
    callback.searchParams.set("state", state);
    callback.searchParams.set("iss", "https://unilife.live");
    return NextResponse.json({ redirect: callback.toString() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }
}
