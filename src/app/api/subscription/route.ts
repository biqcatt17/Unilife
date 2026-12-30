export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { adminDb } from "@/lib/firebase-admin";
import { badRequest, serverError, unauthorized, verifyAuth } from "@/lib/api-auth";
import { isPlusActive } from "@/lib/subscription";
import { paddleApi } from "@/lib/paddle";

export async function GET(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    const profile = await adminDb.collection("users").doc(uid).get();
    const data = profile.data();
    const subscription = data?.subscription;
    return NextResponse.json({
      active: isPlusActive(subscription, data?.premiumGrant),
      subscription: subscription ? {
        plan: subscription.plan,
        status: subscription.status,
        currentPeriodEnd: subscription.currentPeriodEnd ?? null,
        paymentFailed: subscription.paymentFailed === true,
      } : null,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}

/**
 * Cancel the caller's active Plus subscription. Access continues until the
 * end of the paid period (status becomes "cancelled" but the gate in
 * requirePlus still allows access while currentPeriodEnd is in the future).
 * New subscriptions are handled exclusively through Stripe checkout +
 * webhooks (/api/stripe/checkout, /api/stripe/webhook).
 */
export async function DELETE(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    const profileRef = adminDb.collection("users").doc(uid);
    const profile = await profileRef.get();
    const subscription = profile.data()?.subscription;

    if (!profile.exists || subscription?.plan !== "plus" || subscription.status !== "active") {
      return badRequest("No active subscription to cancel");
    }

    const profileData = profile.data();
    if (profileData?.billingProvider === "paddle") {
      const paddleSubscriptionId = profileData.paddleSubscriptionId;
      if (typeof paddleSubscriptionId !== "string") return serverError("Paddle subscription details are missing");
      const result = await paddleApi<{
        data?: {
          current_billing_period?: { ends_at?: string | null } | null;
          scheduled_change?: { effective_at?: string | null } | null;
        };
      }>(`/subscriptions/${paddleSubscriptionId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ effective_from: "next_billing_period" }),
      });
      const accessUntil = result.data?.scheduled_change?.effective_at
        ?? result.data?.current_billing_period?.ends_at
        ?? subscription.currentPeriodEnd;
      await profileRef.update({
        "subscription.status": "cancelled",
        ...(accessUntil ? { "subscription.currentPeriodEnd": accessUntil } : {}),
      });
      return NextResponse.json({
        subscription: { ...subscription, status: "cancelled", currentPeriodEnd: accessUntil },
        accessUntil,
      });
    }

    const stripeSubscriptionId = profile.data()?.stripeSubscriptionId;
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeSubscriptionId || !stripeKey) return serverError("Unable to cancel this subscription with Stripe");

    const stripe = new Stripe(stripeKey);
    const updated = await stripe.subscriptions.update(stripeSubscriptionId, { cancel_at_period_end: true });
    const currentPeriodEnd = updated.items.data[0]?.current_period_end;
    const accessUntil = currentPeriodEnd
      ? new Date(currentPeriodEnd * 1000).toISOString()
      : subscription.currentPeriodEnd;
    await profileRef.update({
      "subscription.status": "cancelled",
      ...(accessUntil ? { "subscription.currentPeriodEnd": accessUntil } : {}),
    });
    return NextResponse.json({
      subscription: { ...subscription, status: "cancelled", currentPeriodEnd: accessUntil },
      accessUntil,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return unauthorized();
    if (error instanceof Stripe.errors.StripeError) {
      console.error("Stripe subscription cancellation failed", error.type);
      return serverError("Stripe could not cancel this subscription. Please try again.");
    }
    console.error("Subscription cancellation failed", error);
    return serverError();
  }
}
