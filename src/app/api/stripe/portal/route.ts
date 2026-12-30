export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { adminDb } from "@/lib/firebase-admin";
import { serverError, unauthorized, verifyAuth } from "@/lib/api-auth";

export async function POST(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    const profile = await adminDb.collection("users").doc(uid).get();
    const customerId = profile.data()?.stripeCustomerId;
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (typeof customerId !== "string" || !secretKey) {
      return NextResponse.json({ error: "Stripe billing details are not available for this account" }, { status: 409 });
    }

    const origin = (process.env.APP_URL ?? req.nextUrl.origin).replace(/\/$/, "");
    const stripe = new Stripe(secretKey);
    const portal = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${origin}/premium`,
    });
    return NextResponse.json({ url: portal.url });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return unauthorized();
    console.error("Stripe customer portal session failed", error);
    return serverError("Could not open the Stripe billing portal");
  }
}
