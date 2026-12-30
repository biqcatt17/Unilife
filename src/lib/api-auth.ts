import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "./firebase-admin";
import { isPlusActive } from "./subscription";

/** Thrown by verifyAuth-family helpers when the request is not authenticated. */
export class UnauthorizedError extends Error {
  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/** Thrown by requirePlus when the caller does not have an active Plus subscription. */
export class PremiumRequiredError extends Error {
  constructor() {
    super("Premium required");
    this.name = "PremiumRequiredError";
  }
}

/**
 * Map a thrown error from a route handler to the right HTTP response.
 * Falls back to 500 for anything unrecognized.
 */
export function toErrorResponse(error: unknown): NextResponse {
  if (error instanceof UnauthorizedError) return unauthorized(error.message);
  if (error instanceof PremiumRequiredError) return forbidden("UniLife Plus is required for this feature");
  return serverError();
}

/**
 * Server-side gate: throws PremiumRequiredError unless the user has an
 * active, unexpired UniLife Plus subscription. Returns the user's classId
 * (when they belong to one) for callers that need it.
 */
export async function requirePlus(uid: string): Promise<string | undefined> {
  const profile = await adminDb.collection("users").doc(uid).get();
  const data = profile.data();
  if (!isPlusActive(data?.subscription, data?.premiumGrant)) throw new PremiumRequiredError();
  return data?.classId as string | undefined;
}

export async function verifyAuth(req: NextRequest): Promise<string> {
  return (await verifyAuthToken(req)).uid;
}

export async function verifyAuthToken(req: NextRequest) {
    const header = req.headers.get("Authorization");
  const match = header?.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) throw new UnauthorizedError();
  try {
    const decoded = await adminAuth.verifyIdToken(match[1]);
    if (!decoded.uid) throw new UnauthorizedError();
    return decoded;
  } catch {
    throw new UnauthorizedError();
  }
}

export async function verifyRecentAuth(req: NextRequest, maxAgeSeconds = 300): Promise<string> {
  const decoded = await verifyAuthToken(req);
  const authTime = decoded.auth_time;
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!authTime || nowSeconds - authTime > maxAgeSeconds) throw new UnauthorizedError("Recent authentication required");
  return decoded.uid;
}

export function unauthorized(message = "Unauthorized") {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function badRequest(message = "Bad request") {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function notFound(message = "Not found") {
  return NextResponse.json({ error: message }, { status: 404 });
}

export function forbidden(message = "Forbidden") {
  return NextResponse.json({ error: message }, { status: 403 });
}

export function serverError(message = "Internal server error") {
  return NextResponse.json({ error: message }, { status: 500 });
}
