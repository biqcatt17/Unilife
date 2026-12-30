import { NextRequest, NextResponse } from "next/server";
import { CHATGPT_MCP_RESOURCE, CHATGPT_SCOPE, validateOAuthClient } from "@/lib/chatgpt-oauth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const clientId = url.searchParams.get("client_id") ?? "";
  const redirectUri = url.searchParams.get("redirect_uri") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const challenge = url.searchParams.get("code_challenge") ?? "";
  const method = url.searchParams.get("code_challenge_method");
  const responseType = url.searchParams.get("response_type");
  const scope = (url.searchParams.get("scope") ?? "").split(/\s+/).filter(Boolean);
  const resource = url.searchParams.get("resource");

  if (!state || state.length > 2048 || method !== "S256" || responseType !== "code" ||
      !/^[A-Za-z0-9_-]{43}$/.test(challenge) || !scope.includes(CHATGPT_SCOPE) ||
      scope.some((requested) => requested !== CHATGPT_SCOPE) || resource !== CHATGPT_MCP_RESOURCE) {
    return NextResponse.json({ error: "invalid_request", error_description: "The OAuth request is missing required security parameters." }, { status: 400 });
  }
  const client = await validateOAuthClient(clientId, redirectUri);
  if (!client) return NextResponse.json({ error: "invalid_request", error_description: "ChatGPT client or redirect URL is not valid." }, { status: 400 });

  const connectUrl = new URL("/chatgpt/connect", req.url);
  for (const key of ["client_id", "redirect_uri", "state", "code_challenge", "code_challenge_method", "scope", "resource"]) {
    const value = url.searchParams.get(key);
    if (value) connectUrl.searchParams.set(key, value);
  }
  return NextResponse.redirect(connectUrl);
}
