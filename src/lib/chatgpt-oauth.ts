import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { adminDb } from "@/lib/firebase-admin";

export const CHATGPT_MCP_RESOURCE = "https://unilife.live/api/mcp";
export const CHATGPT_ISSUER = "https://unilife.live";
export const CHATGPT_SCOPE = "unilife.read";

const CLIENT_DOCUMENT = /^https:\/\/chatgpt\.com\/oauth\/(?:[A-Za-z0-9_-]+\/)?client\.json$/;
const ALLOWED_REDIRECT = /^https:\/\/chatgpt\.com\/(?:connector_platform_oauth_redirect|connector\/oauth\/[A-Za-z0-9_-]+)$/;

export function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function randomSecret() {
  return randomBytes(32).toString("base64url");
}

export function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type OAuthClient = { clientId: string; redirectUri: string };

export async function validateOAuthClient(clientId: string, redirectUri: string): Promise<OAuthClient | null> {
  if (!CLIENT_DOCUMENT.test(clientId) || !ALLOWED_REDIRECT.test(redirectUri)) return null;
  try {
    const response = await fetch(clientId, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (!response.ok) return null;
    const metadata = await response.json() as { redirect_uris?: unknown };
    if (!Array.isArray(metadata.redirect_uris) || !metadata.redirect_uris.includes(redirectUri)) return null;
    return { clientId, redirectUri };
  } catch {
    return null;
  }
}

export function validPkce(verifier: string, challenge: string) {
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) return false;
  const actual = createHash("sha256").update(verifier).digest("base64url");
  return safeEqual(actual, challenge);
}

export async function issueOAuthToken(uid: string, type: "access" | "refresh", scope: string, clientId: string) {
  const token = randomSecret();
  const now = Date.now();
  const expiresAt = now + (type === "access" ? 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000);
  await adminDb.collection("chatgptOAuthTokens").doc(digest(token)).set({ uid, type, scope, clientId, resource: CHATGPT_MCP_RESOURCE, expiresAt, createdAt: now });
  return { token, expiresAt };
}

export async function revokeOAuthTokens(uid: string) {
  const snap = await adminDb.collection("chatgptOAuthTokens").where("uid", "==", uid).get();
  if (snap.empty) return;
  const batch = adminDb.batch();
  snap.docs.forEach((doc) => batch.delete(doc.ref));
  await batch.commit();
}
