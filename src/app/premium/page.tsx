"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { Check, CreditCard, Crown, AlertTriangle } from "lucide-react";
import toast from "react-hot-toast";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { isPlusActive, isPlusLapsed, isPremiumGrantActive } from "@/lib/subscription";

declare global {
  interface Window {
    Paddle?: {
      Environment: { set: (environment: "sandbox") => void };
      Initialize: (settings: { token: string }) => void;
      Checkout: { open: (settings: {
        items: Array<{ priceId: string; quantity: number }>;
        customer?: { email: string };
        customData: { firebaseUid: string };
        settings: { displayMode: "overlay"; successUrl: string };
      }) => void;
    };
    };
  }
}

let initializedPaddleToken: string | null = null;

const benefits = [
  "AI timetable import from a screenshot",
  "Advanced Focus mode with ambient sound and music tools",
  "Weekly Insights report with focus score and personalized tips",
  "Smart daily plan that ranks your tasks by urgency",
  "Attendance risk forecast and safe-absence tracker",
  "8-week study consistency heatmap",
  "Course workload balance across your week",
  "Spending forecast and month-over-month comparison",
  "Grade what-if projection and goal calculator",
  "Smart study planner with 90-minute blocks",
  "AI flashcards generated from your notes",
  "Event engagement stats and attendance history",
  "30-day focus session history",
  "Saved flashcard decks you can revisit anytime",
  "30-day CSV report export",
  "Safe daily spend guide and recurring expense detection",
  "Per-course skippable-days tracker",
];

export default function PremiumPage() {
  const { user, profile, refetchProfile } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [paddleScriptLoaded, setPaddleScriptLoaded] = useState(false);
  const checkoutHandled = useRef(false);

  const subscription = profile?.subscription;
  const manualGrant = profile?.premiumGrant;
  const isPaidPlus = isPlusActive(subscription);
  const isManualGrantActive = isPremiumGrantActive(manualGrant);
  const isPremium = isPaidPlus || isManualGrantActive;
  const isLapsed = !isPremium && (isPlusLapsed(subscription) || Boolean(manualGrant));

  const [nowTs, setNowTs] = useState<number | null>(null);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setNowTs(Date.now()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const isCancelledWithAccess = isPaidPlus && subscription?.status === "cancelled";

  // A Stripe redirect can arrive before the webhook has updated Firestore.
  // Poll the authenticated status endpoint briefly instead of claiming success
  // from the redirect alone.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const checkoutResult = params.get("checkout");
    if (!checkoutResult || checkoutHandled.current) return;
    if (checkoutResult === "cancelled") {
      checkoutHandled.current = true;
      window.setTimeout(() => setCheckoutNotice("Checkout was cancelled. You have not been charged."), 0);
      window.history.replaceState({}, "", "/premium");
      return;
    }
    if (checkoutResult !== "success" || !user) return;

    checkoutHandled.current = true;
    window.history.replaceState({}, "", "/premium");
    void (async () => {
      try {
        for (let attempt = 0; attempt < 8; attempt += 1) {
          const token = await user.getIdToken();
          const response = await fetch("/api/subscription", {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          });
          const data = await response.json();
          if (response.ok && data.active === true) {
            await refetchProfile();
            setCheckoutNotice("Payment confirmed. UniLife Plus is active.");
            toast.success("Welcome to UniLife Plus!");
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
        setCheckoutNotice("Your checkout completed. Payment confirmation is still processing; refresh this page in a moment.");
      } catch {
        setCheckoutNotice("Your checkout completed. We’re still checking payment confirmation; refresh this page in a moment.");
      }
    })();
  }, [user, refetchProfile]);

  // Expiring within 3 days → show renewal reminder banner
  const daysLeft = nowTs !== null && subscription?.currentPeriodEnd
    ? Math.ceil((new Date(subscription.currentPeriodEnd).getTime() - nowTs) / 86400000)
    : null;
  const showExpiryBanner = isPaidPlus && !isManualGrantActive && daysLeft !== null && daysLeft >= 0 && daysLeft <= 3;
  const paymentFailed = isPaidPlus && (subscription as { paymentFailed?: boolean } | undefined)?.paymentFailed === true;

  const startPaddleCheckout = async () => {
    if (!user) return toast.error("Please sign in to continue");
    setSubmitting(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/paddle/checkout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start checkout");
      if (data.resumed) {
        await refetchProfile();
        toast.success("Your UniLife Plus subscription is active again.");
        setSubmitting(false);
        return;
      }
      if (!paddleScriptLoaded || !window.Paddle) throw new Error("Paddle checkout is still loading. Please try again.");
      if (initializedPaddleToken !== data.clientToken) {
        if (data.environment === "sandbox") window.Paddle.Environment.set("sandbox");
        window.Paddle.Initialize({ token: data.clientToken });
        initializedPaddleToken = data.clientToken;
      }
      window.Paddle.Checkout.open({
        items: [{ priceId: data.priceId, quantity: 1 }],
        ...(data.email ? { customer: { email: data.email } } : {}),
        customData: data.customData,
        settings: {
          displayMode: "overlay",
          successUrl: `${window.location.origin}/premium?checkout=success`,
        },
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start checkout");
    }
    setSubmitting(false);
  };

  const openBillingPortal = async () => {
    if (!user) return toast.error("Please sign in to continue");
    setSubmitting(true);
    try {
      const token = await user.getIdToken();
      const provider = profile?.billingProvider === "paddle" ? "paddle" : "stripe";
      const response = await fetch(`/api/${provider}/portal`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not open billing management");
      if (typeof data.url !== "string") throw new Error("The payment provider did not return a billing link");
      window.location.assign(data.url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open billing management");
      setSubmitting(false);
    }
  };

  const cancelSubscription = async () => {
    if (!user) return toast.error("Please sign in to continue");
    setSubmitting(true);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/subscription", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not cancel UniLife Plus");
      await refetchProfile();
      toast.success(`Cancelled — access stays until ${new Date(data.accessUntil).toLocaleDateString()}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not cancel UniLife Plus");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <Script
        src="https://cdn.paddle.com/paddle/v2/paddle.js"
        strategy="afterInteractive"
        onReady={() => setPaddleScriptLoaded(true)}
      />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {checkoutNotice && (
          <div role="status" className="mb-5 rounded-2xl border border-[#eadfc1] bg-[#fffaf0] px-4 py-3 text-sm text-[#55421f]">
            {checkoutNotice}
          </div>
        )}
        {paymentFailed && (
          <div className="mb-5 flex items-center gap-3 px-4 py-3 rounded-2xl border border-red-200 bg-[#fff0ee] flex-wrap">
            <AlertTriangle size={15} className="text-red-600 shrink-0" />
            <p className="text-sm text-red-800 flex-1">Your last payment failed. Update your payment method to keep Plus — access continues until the end of this period.</p>
            <button onClick={openBillingPortal} disabled={submitting} className="text-sm font-semibold text-red-700 hover:underline disabled:opacity-60">Fix payment</button>
          </div>
        )}
        {showExpiryBanner && !paymentFailed && (
          <div className="mb-5 flex items-center gap-3 px-4 py-3 rounded-2xl border border-[#eadfc1] bg-[#fffaf0] flex-wrap">
            <Crown size={15} className="text-[#a87524] shrink-0" />
            <p className="text-sm text-[#45474b] flex-1">
              Your UniLife Plus ends in {daysLeft === 0 ? "less than a day" : `${daysLeft} day${daysLeft === 1 ? "" : "s"}`} — renew to keep your premium tools.
            </p>
            <button onClick={startPaddleCheckout} disabled={submitting} className="text-sm font-semibold text-[#8b5e1b] hover:underline disabled:opacity-60">
              {submitting ? "Renewing…" : "Renew now"}
            </button>
          </div>
        )}
        <div className="rounded-3xl border border-[#ead7a9] bg-gradient-to-br from-[#fff9ea] via-white to-[#f7edd8] p-7 shadow-sm sm:p-10">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#a87524] text-white"><Crown size={23} /></div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8b5e1b]">UniLife Plus</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-[#30343b]">More clarity, less admin.</h1>
          <p className="mt-3 max-w-2xl text-slate-600">Unlock the tools that save time and help you stay ahead of your semester.</p>
          <div className="mt-5 grid gap-3 text-sm text-slate-600 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#ecdfbd] bg-white/70 p-3">Weekly Insights with your focus score and personalized weekly actions.</div>
            <div className="rounded-2xl border border-[#ecdfbd] bg-white/70 p-3">Smart planning that ranks your deadlines and course load by urgency.</div>
            <div className="rounded-2xl border border-[#ecdfbd] bg-white/70 p-3">Attendance and grade trends to catch risk before it becomes a problem.</div>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.05fr]">
          <section className="rounded-3xl border border-[#ede6d8] bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Everything in Plus</h2>
            <ul className="mt-5 space-y-4">
              {benefits.map((benefit) => <li key={benefit} className="flex gap-3 text-sm text-slate-600"><Check className="mt-0.5 shrink-0 text-[#a87524]" size={18} />{benefit}</li>)}
            </ul>
            <div className="mt-8 rounded-2xl bg-[#faf7ef] p-4"><p className="text-sm font-semibold text-slate-800">$3.49 <span className="font-normal text-slate-500">USD / month</span></p><p className="mt-1 text-xs text-slate-500">Cancel anytime — access continues until the end of your billing period.</p></div>
          </section>

          <section className="rounded-3xl border border-[#ede6d8] bg-white p-6 shadow-sm">
            {isManualGrantActive && !isPaidPlus ? (
              <div className="py-8 text-center">
                <Crown className="mx-auto text-[#a87524]" size={36} />
                <h2 className="mt-4 text-2xl font-bold text-slate-900">You have UniLife Plus</h2>
                <p className="mt-2 text-sm text-slate-500">
                  Your access was granted by UniLife until {new Date(manualGrant!.expiresAt).toLocaleDateString()}.
                </p>
                <p className="mt-2 text-xs text-slate-400">This access grant does not create or change a Stripe payment.</p>
                <Link href="/dashboard" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#a87524] px-5 py-3 text-sm font-semibold text-white">Back to Dashboard</Link>
              </div>
            ) : isCancelledWithAccess ? (
              <div className="py-8 text-center">
                <Crown className="mx-auto text-slate-300" size={36} />
                <h2 className="mt-4 text-2xl font-bold text-slate-900">Subscription cancelled</h2>
                <p className="mt-2 text-sm text-slate-500 max-w-sm mx-auto">
                  {subscription?.currentPeriodEnd
                    ? `You keep full Plus access until ${new Date(subscription.currentPeriodEnd).toLocaleDateString()}.`
                    : "Your paid subscription has been cancelled."}
                  {isManualGrantActive && ` Your separate admin grant remains active until ${new Date(manualGrant!.expiresAt).toLocaleDateString()}.`}
                </p>
                <Link href="/dashboard" className="mt-6 inline-flex rounded-xl bg-[#a87524] px-5 py-3 text-sm font-semibold text-white">Back to Dashboard</Link>
                <button onClick={startPaddleCheckout} disabled={submitting} className="mt-3 block mx-auto text-xs font-medium text-slate-400 hover:text-[#8b5e1b] transition-colors disabled:opacity-60">Resubscribe</button>
              </div>
            ) : isPaidPlus ? (
              <div className="py-8 text-center">
                <Crown className="mx-auto text-[#a87524]" size={36} />
                <h2 className="mt-4 text-2xl font-bold text-slate-900">You have UniLife Plus</h2>
                {subscription?.currentPeriodEnd && (
                  <p className="mt-2 text-sm text-slate-500">Renews on {new Date(subscription.currentPeriodEnd).toLocaleDateString()} · $3.49/month</p>
                )}
                {isManualGrantActive && (
                  <p className="mt-2 text-xs text-slate-400">
                    A separate admin access grant is also active until {new Date(manualGrant!.expiresAt).toLocaleDateString()}.
                  </p>
                )}
                <Link href="/dashboard" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#a87524] px-5 py-3 text-sm font-semibold text-white">Back to Dashboard</Link>
                {subscription?.status === "active" && (
                  <button onClick={cancelSubscription} disabled={submitting} className="mt-3 block mx-auto text-xs font-medium text-slate-400 hover:text-red-600 transition-colors disabled:opacity-60">Cancel subscription</button>
                )}
                {subscription?.status === "active" && (profile?.billingProvider === "paddle" || profile?.stripeCustomerId) && (
                  <button onClick={openBillingPortal} disabled={submitting} className="mt-3 block mx-auto text-xs font-medium text-slate-400 hover:text-[#8b5e1b] transition-colors disabled:opacity-60">Manage billing</button>
                )}
              </div>
            ) : isLapsed ? (
              <div className="py-8 text-center"><Crown className="mx-auto text-slate-300" size={36} /><h2 className="mt-4 text-2xl font-bold text-slate-900">Your UniLife Plus has ended</h2><p className="mt-2 text-sm text-slate-500">Renew to restore all ten Plus tools.</p><button onClick={startPaddleCheckout} disabled={submitting} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#a87524] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#8b5e1b] disabled:opacity-60"><CreditCard size={17} />{submitting ? "Opening checkout…" : "Renew for $3.49/month"}</button></div>
            ) : (
              <div className="py-4 text-center">
                <CreditCard className="mx-auto text-[#a87524]" size={30} />
                <h2 className="mt-4 text-2xl font-bold text-slate-900">Unlock everything in Plus</h2>
                <p className="mt-2 text-sm text-slate-500 max-w-sm mx-auto">Secure checkout by Paddle. Instant access to all Plus tools, cancel anytime.</p>
                <button onClick={startPaddleCheckout} disabled={submitting} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#a87524] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#8b5e1b] disabled:opacity-60"><CreditCard size={17} />{submitting ? "Opening checkout…" : "Subscribe for $3.49/month"}</button>
              </div>
            )}
          </section>
        </div>
      </main>
    </DashboardLayout>
  );
}
