export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { serverError, unauthorized, verifyAuth } from "@/lib/api-auth";
import { paddleApi } from "@/lib/paddle";

type PaddlePortalResponse = {
  data?: {
    urls?: {
      general?: { overview?: string };
      subscriptions?: Array<{ update_subscription_payment_method?: string | null; view_subscription?: string }>;
    };
  };
};

export async function POST(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    const user = await adminDb.collection("users").doc(uid).get();
    const data = user.data();
    const customerId = data?.paddleCustomerId;
    const subscriptionId = data?.paddleSubscriptionId;
    if (typeof customerId !== "string" || typeof subscriptionId !== "string") {
      return NextResponse.json({ error: "Paddle billing details are not available for this account" }, { status: 409 });
    }

    const portal = await paddleApi<PaddlePortalResponse>(`/customers/${customerId}/portal-sessions`, {
      method: "POST",
      body: JSON.stringify({ subscription_ids: [subscriptionId] }),
    });
    const url = portal.data?.urls?.subscriptions?.[0]?.update_subscription_payment_method
      ?? portal.data?.urls?.subscriptions?.[0]?.view_subscription
      ?? portal.data?.urls?.general?.overview;
    if (!url) return serverError("Paddle did not return a billing portal link");
    return NextResponse.json({ url });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return unauthorized();
    console.error("Paddle customer portal session failed", error);
    return serverError("Could not open the Paddle billing portal");
  }
}
