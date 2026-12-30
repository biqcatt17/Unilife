export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { adminDb } from "@/lib/firebase-admin";

function plusSubscription(currentPeriodEnd: Date, startedAt = new Date().toISOString()) {
  return {
    plan: "plus",
    status: "active",
    startedAt,
    currentPeriodEnd: currentPeriodEnd.toISOString(),
    paymentFailed: false,
  };
}

function subscriptionIdFromInvoice(invoice: Stripe.Invoice): string | null {
  const subscription = invoice.parent?.subscription_details?.subscription;
  if (typeof subscription === "string") return subscription;
  return subscription && typeof subscription === "object" ? subscription.id : null;
}

async function findUserBySubscriptionId(subscriptionId: string) {
  const snapshot = await adminDb.collection("users")
    .where("stripeSubscriptionId", "==", subscriptionId).limit(1).get();
  return snapshot.docs[0] ?? null;
}

function periodEndOf(subscription: Stripe.Subscription): Date | null {
  const periodEnd = subscription.items.data[0]?.current_period_end;
  return typeof periodEnd === "number" ? new Date(periodEnd * 1000) : null;
}

async function saveCheckoutSubscription(session: Stripe.Checkout.Session, stripe: Stripe) {
  const uid = session.metadata?.uid || session.client_reference_id;
  const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
  if (!uid || !subscriptionId) return;

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const periodEnd = periodEndOf(subscription);
  const paymentConfirmed = session.payment_status === "paid" || session.payment_status === "no_payment_required";
  const active = paymentConfirmed && subscription.status === "active";
  const userRef = adminDb.collection("users").doc(uid);
  const existing = await userRef.get();
  if (existing.data()?.billingProvider === "paddle") return;
  const existingStartedAt = existing.data()?.subscription?.startedAt;

  await userRef.set({
    subscription: active && periodEnd
      ? plusSubscription(periodEnd, existingStartedAt ?? new Date().toISOString())
      : {
          plan: "plus",
          status: "pending",
          ...(existingStartedAt ? { startedAt: existingStartedAt } : {}),
          ...(periodEnd ? { currentPeriodEnd: periodEnd.toISOString() } : {}),
        },
    stripeCustomerId: typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id,
    stripeSubscriptionId: subscriptionId,
  }, { merge: true });
}

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !webhookSecret) return NextResponse.json({ error: "Payments are not configured" }, { status: 503 });

  const stripe = new Stripe(secret);
  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), signature, webhookSecret);
  } catch {
    console.error("Stripe webhook signature verification failed");
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      // New subscription started via Checkout
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        await saveCheckoutSubscription(session, stripe);
        break;
      }

      // Some payment methods confirm after Checkout redirects back to UniLife.
      case "checkout.session.async_payment_succeeded": {
        await saveCheckoutSubscription(event.data.object as Stripe.Checkout.Session, stripe);
        break;
      }

      // Renewal — extend the period
      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const invoiceSubscriptionId = subscriptionIdFromInvoice(invoice);
        if (!invoiceSubscriptionId) break;
        const doc = await findUserBySubscriptionId(invoiceSubscriptionId);
        if (!doc) break;

        // Only renew UniLife Plus: the invoice must belong to the subscription
        // stored on this user's profile, and that subscription must be an
        // active monthly one. Ignore unrelated invoices for the same customer.
        const user = doc.data();
        if (user.billingProvider === "paddle") break;
        if (user.stripeSubscriptionId !== invoiceSubscriptionId) break;
        const sub = await stripe.subscriptions.retrieve(invoiceSubscriptionId);
        const item = sub.items.data[0];
        const isMonthlyPlus =
          sub.status === "active" &&
          item?.price?.recurring?.interval === "month";
        if (!isMonthlyPlus) break;

        const periodEnd = periodEndOf(sub) ?? (invoice.period_end ? new Date(invoice.period_end * 1000) : null);
        if (periodEnd) {
          await doc.ref.set({
            subscription: {
              ...plusSubscription(periodEnd, user.subscription?.startedAt ?? new Date().toISOString()),
              status: sub.cancel_at_period_end ? "cancelled" : "active",
              paymentFailed: false,
            },
          }, { merge: true });
        }
        break;
      }

      // Payment failed — Stripe retries; keep access until the period ends,
      // but flag it so the UI can warn the user
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const failedSubscriptionId = subscriptionIdFromInvoice(invoice);
        if (!failedSubscriptionId) break;
        const doc = await findUserBySubscriptionId(failedSubscriptionId);
        if (!doc) break;
        if (doc.data().billingProvider === "paddle") break;
        await doc.ref.update({
          "subscription.paymentFailed": true,
          "subscription.paymentFailedAt": new Date().toISOString(),
        });
        break;
      }

      // Cancelled (by user in Stripe or via webhook)
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const doc = await findUserBySubscriptionId(subscription.id);
        if (!doc) break;
        if (doc.data().billingProvider === "paddle") break;
        const periodEnd = periodEndOf(subscription);
        await doc.ref.set({
          subscription: {
            plan: "plus",
            status: "cancelled",
            ...(periodEnd ? { currentPeriodEnd: periodEnd.toISOString() } : {}),
          },
        }, { merge: true });
        break;
      }

      // Keep the profile in sync with cancellation, reactivation, and payment
      // recovery performed from Stripe's customer portal or dashboard.
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const doc = await findUserBySubscriptionId(subscription.id);
        if (!doc) break;
        if (doc.data().billingProvider === "paddle") break;
        const periodEnd = periodEndOf(subscription);
        const status = subscription.cancel_at_period_end || subscription.status === "canceled"
          ? "cancelled"
          : subscription.status === "active" || subscription.status === "past_due"
            ? "active"
            : "pending";
        await doc.ref.set({
          subscription: {
            plan: "plus",
            status,
            ...(periodEnd ? { currentPeriodEnd: periodEnd.toISOString() } : {}),
            paymentFailed: subscription.status === "past_due" || subscription.status === "unpaid",
          },
        }, { merge: true });
        break;
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Stripe webhook handler failed", err);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}
