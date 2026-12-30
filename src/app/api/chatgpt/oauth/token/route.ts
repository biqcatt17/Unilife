import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { CHATGPT_MCP_RESOURCE, digest, issueOAuthToken, validPkce } from "@/lib/chatgpt-oauth";

export const dynamic = "force-dynamic";

function oauthError(error: string, status = 400) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
}

export async function POST(req: NextRequest) {
  try {
    const form = new URLSearchParams(await req.text());
    const grantType = form.get("grant_type");
    const clientId = form.get("client_id") ?? "";
    if (!clientId) return oauthError("invalid_client");
    if (form.get("resource") !== CHATGPT_MCP_RESOURCE) return oauthError("invalid_target");

    if (grantType === "authorization_code") {
      const code = form.get("code") ?? "";
      const redirectUri = form.get("redirect_uri") ?? "";
      const verifier = form.get("code_verifier") ?? "";
      if (!code || !redirectUri || !verifier) return oauthError("invalid_request");
      const ref = adminDb.collection("chatgptOAuthCodes").doc(digest(code));
      const result = await adminDb.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) return null;
        const data = snap.data()!;
        if (data.clientId !== clientId || data.redirectUri !== redirectUri || data.resource !== CHATGPT_MCP_RESOURCE ||
            data.expiresAt < Date.now() || !validPkce(verifier, data.codeChallenge)) return null;
        tx.delete(ref);
        return { uid: data.uid as string, scope: data.scope as string };
      });
      if (!result) return oauthError("invalid_grant");
      const access = await issueOAuthToken(result.uid, "access", result.scope, clientId);
      const refresh = await issueOAuthToken(result.uid, "refresh", result.scope, clientId);
      return NextResponse.json({
        access_token: access.token, token_type: "Bearer", expires_in: Math.floor((access.expiresAt - Date.now()) / 1000),
        refresh_token: refresh.token, scope: result.scope,
      }, { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
    }

    if (grantType === "refresh_token") {
      const refreshToken = form.get("refresh_token") ?? "";
      if (!refreshToken) return oauthError("invalid_request");
      const ref = adminDb.collection("chatgptOAuthTokens").doc(digest(refreshToken));
      const result = await adminDb.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) return null;
        const data = snap.data()!;
        if (data.type !== "refresh" || data.clientId !== clientId || data.resource !== CHATGPT_MCP_RESOURCE || data.expiresAt < Date.now()) return null;
        tx.delete(ref);
        return { uid: data.uid as string, scope: data.scope as string };
      });
      if (!result) return oauthError("invalid_grant");
      const access = await issueOAuthToken(result.uid, "access", result.scope, clientId);
      const refresh = await issueOAuthToken(result.uid, "refresh", result.scope, clientId);
      return NextResponse.json({
        access_token: access.token, token_type: "Bearer", expires_in: Math.floor((access.expiresAt - Date.now()) / 1000),
        refresh_token: refresh.token, scope: result.scope,
      }, { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
    }
    return oauthError("unsupported_grant_type");
  } catch {
    return oauthError("invalid_request");
  }
}
