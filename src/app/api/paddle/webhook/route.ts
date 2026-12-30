export const dynamic = "force-dynamic";

import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";

type PaddleSubscription = {
  id: string;
  customer_id: string;
  status: string;
  custom_data?: Record<string, unknown> | null;
  started_at?: string | null;
  current_billing_period?: { ends_at?: string | null } | null;
  scheduled_change?: { action?: string; effective_at?: string | null } | null;
  updated_at?: string;
};

type PaddleEvent = {
  event_id: string;
  event_type: string;
  occurred_at: string;
  data: PaddleSubscription;
};

function isSignedUserId(uid: unknown, signature: unknown, secret: string): uid is string {
  if (typeof uid !== "string" || typeof signature !== "string" || !/^[a-f\d]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(uid).digest();
  const actual = Buffer.from(signature, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function verifySignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header) return false;
  const parts = new Map(header.split(";").map((part) => {
    const separator = part.indexOf("=");
    return separator < 0 ? ["", ""] : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
  }));
  const timestamp = parts.get("ts");
  const signatures = header.split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith("h1="))
    .map((part) => part.slice(3));
  if (!timestamp || !/^\d+$/.test(timestamp) || signatures.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 5) return false;

  const expected = createHmac("sha256", secret).update(`${timestamp}:${rawBody}`).digest();
  return signatures.some((signature) => {
    if (!/^[a-f\d]{64}$/i.test(signature)) return false;
    const actual = Buffer.from(signature, "hex");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
}

function normalizedSubscription(data: PaddleSubscription) {
  const periodEnd = data.current_billing_period?.ends_at
    ?? (data.scheduled_change?.action === "cancel" ? data.scheduled_change.effective_at : null);
  const canceled = data.status === "canceled";
  const status = canceled || data.scheduled_change?.action === "cancel"
    ? "cancelled"
    : data.status === "active" || data.status === "trialing" || data.status === "past_due"
      ? "active"
      : "pending";

  return {
    plan: "plus",
    status,
    ...(data.started_at ? { startedAt: data.started_at } : {}),
    currentPeriodEnd: canceled ? new Date(Date.now() - 1000).toISOString() : periodEnd ?? null,
    paymentFailed: data.status === "past_due",
  };
}

export async function POST(req: NextRequest) {
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Paddle webhooks are not configured" }, { status: 503 });

  const rawBody = await req.text();
  if (!verifySignature(rawBody, req.headers.get("paddle-signature"), secret)) {
    return NextResponse.json({ error: "Invalid Paddle signature" }, { status: 400 });
  }

  let event: PaddleEvent;
  try {
    event = JSON.parse(rawBody) as PaddleEvent;
  } catch {
    return NextResponse.json({ error: "Invalid event payload" }, { status: 400 });
  }
  if (!event.event_id || !event.event_type || !event.data?.id) {
    return NextResponse.json({ error: "Incomplete event payload" }, { status: 400 });
  }
  if (!["subscription.created", "subscription.updated", "subscription.canceled"].includes(event.event_type)) {
    return NextResponse.json({ received: true });
  }

  try {
    const eventRef = adminDb.collection("paddleWebhookEvents").doc(event.event_id);
    const customUid = event.data.custom_data?.firebaseUid;
    const customUidSignature = event.data.custom_data?.firebaseUidSignature;
    let userRef = isSignedUserId(customUid, customUidSignature, secret)
      ? adminDb.collection("users").doc(customUid)
      : null;
    if (!userRef) {
      const existing = await adminDb.collection("users")
        .where("paddleSubscriptionId", "==", event.data.id).limit(1).get();
      userRef = existing.docs[0]?.ref ?? null;
    }
    if (!userRef) {
      console.error("Paddle subscription event has no UniLife user", event.data.id);
      return NextResponse.json({ error: "User mapping is missing" }, { status: 500 });
    }

    await adminDb.runTransaction(async (transaction) => {
      const [processedEvent, user] = await Promise.all([
        transaction.get(eventRef),
        transaction.get(userRef!),
      ]);
      if (processedEvent.exists) return;
      if (!user.exists) throw new Error("Paddle subscription references an unknown UniLife user");

      const eventUpdatedAt = Date.parse(event.data.updated_at ?? event.occurred_at);
      const currentUpdatedAt = Date.parse(String(user.data()?.paddleSubscriptionUpdatedAt ?? ""));
      if (Number.isFinite(currentUpdatedAt) && Number.isFinite(eventUpdatedAt) && eventUpdatedAt < currentUpdatedAt) {
        transaction.create(eventRef, { processedAt: new Date().toISOString(), ignoredAsStale: true });
        return;
      }

      transaction.set(userRef!, {
        subscription: normalizedSubscription(event.data),
        billingProvider: "paddle",
        paddleCustomerId: event.data.customer_id,
        paddleSubscriptionId: event.data.id,
        paddleSubscriptionUpdatedAt: event.data.updated_at ?? event.occurred_at,
      }, { merge: true });
      transaction.create(eventRef, { processedAt: new Date().toISOString() });
    });

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Paddle webhook processing failed", error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
