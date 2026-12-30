export const dynamic = "force-dynamic";

import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { serverError, unauthorized, verifyAuthToken } from "@/lib/api-auth";
import { paddleApi } from "@/lib/paddle";

type PaddleSubscriptionResponse = {
  data?: {
    status?: string;
    current_billing_period?: { ends_at?: string } | null;
    scheduled_change?: { action?: string } | null;
  };
};

export async function POST(req: NextRequest) {
  try {
    const decoded = await verifyAuthToken(req);
    const clientToken = process.env.PADDLE_CLIENT_TOKEN;
    const priceId = process.env.PADDLE_PRICE_ID;
    if (!clientToken || !priceId || !process.env.PADDLE_WEBHOOK_SECRET || !process.env.PADDLE_API_KEY) {
      return NextResponse.json({ error: "Paddle payments are not configured yet" }, { status: 503 });
    }

    const profileRef = adminDb.collection("users").doc(decoded.uid);
    const profile = await profileRef.get();
    const profileData = profile.data();
    const subscription = profileData?.subscription;
    const periodEnd = typeof subscription?.currentPeriodEnd === "string"
      ? new Date(subscription.currentPeriodEnd).getTime()
      : Number.NaN;
    const hasPaidAccess = subscription?.plan === "plus"
      && (subscription.status === "active" || subscription.status === "cancelled")
      && (!Number.isFinite(periodEnd) || periodEnd >= Date.now());

    if (hasPaidAccess && subscription.status === "active") {
      return NextResponse.json({ error: "You already have an active UniLife Plus subscription" }, { status: 409 });
    }

    const paddleSubscriptionId = profileData?.paddleSubscriptionId;
    if (hasPaidAccess && subscription.status === "cancelled" && typeof paddleSubscriptionId === "string") {
      const current = await paddleApi<PaddleSubscriptionResponse>(`/subscriptions/${paddleSubscriptionId}`);
      if (current.data?.status === "active" && current.data.scheduled_change?.action === "cancel") {
        await paddleApi(`/subscriptions/${paddleSubscriptionId}`, {
          method: "PATCH",
          body: JSON.stringify({ scheduled_change: null }),
        });
        const resumedEnd = current.data.current_billing_period?.ends_at ?? subscription.currentPeriodEnd;
        await profileRef.update({
          "subscription.status": "active",
          ...(resumedEnd ? { "subscription.currentPeriodEnd": resumedEnd } : {}),
        });
        return NextResponse.json({ resumed: true });
      }
    }

    // Prevent creating a second subscription while a legacy Stripe plan is
    // still active. Existing Stripe webhooks remain enabled for those users.
    if (hasPaidAccess && profileData?.stripeSubscriptionId) {
      return NextResponse.json({ error: "Your current subscription is still active. You can switch after it ends." }, { status: 409 });
    }

    return NextResponse.json({
      clientToken,
      priceId,
      environment: process.env.PADDLE_ENVIRONMENT === "sandbox" ? "sandbox" : "production",
      email: decoded.email ?? "",
      customData: {
        firebaseUid: decoded.uid,
        firebaseUidSignature: createHmac("sha256", process.env.PADDLE_WEBHOOK_SECRET).update(decoded.uid).digest("hex"),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return unauthorized();
    console.error("Paddle checkout setup failed", error);
    return serverError("Could not start Paddle checkout");
  }
}
