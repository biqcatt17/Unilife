export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, forbidden, serverError } from "@/lib/api-auth";

export async function GET(req: NextRequest) {
  try {
    const uid      = await verifyAuth(req);
    const userSnap = await adminDb.collection("users").doc(uid).get();
    if (userSnap.data()?.role !== "superadmin") return forbidden("Superadmin only");

    const [users, classes, requests] = await Promise.all([
      adminDb.collection("users").get(),
      adminDb.collection("classes").get(),
      adminDb.collection("adminRequests").get(),
    ]);

    const userDocs = users.docs.map(d => d.data());
    const reqDocs  = requests.docs.map(d => d.data());

    const isPlusSub = (u: { subscription?: { plan?: string; status?: string; currentPeriodEnd?: string } }) =>
      u.subscription?.plan === "plus";

    // Subscribers with status breakdown
    const subs = userDocs.filter(isPlusSub);
    const nowMs = Date.now();
    const activeSubs = subs.filter(u => u.subscription!.status === "active");
    const cancelledSubs = subs.filter(u => u.subscription!.status === "cancelled");
    // Cancelled but still within the paid period (grace)
    const inGrace = cancelledSubs.filter(u => u.subscription!.currentPeriodEnd
      && new Date(u.subscription!.currentPeriodEnd).getTime() > nowMs).length;
    const lapsed = cancelledSubs.length - inGrace;
    // Payment failure flags
    const failedPayment = subs.filter(u => (u.subscription as { paymentFailed?: boolean }).paymentFailed === true).length;
    // Renewals due in next 7 days (active subs)
    const expiringSoon = activeSubs.filter(u => u.subscription!.currentPeriodEnd
      && new Date(u.subscription!.currentPeriodEnd).getTime() > nowMs
      && new Date(u.subscription!.currentPeriodEnd).getTime() - nowMs < 7 * 86400000).length;

    // Monthly revenue: active (incl. expiring soon) × price; grace counted at risk 0
    const PRICE = 3.49;
    const payingCount = activeSubs.length;
    const estMonthlyRevenue = payingCount * PRICE;

    // Started per month (last 6 months) for trend, from startedAt
    const startedByMonth: Record<string, number> = {};
    for (const u of subs) {
      const started = u.subscription!.startedAt as string | undefined;
      if (!started) continue;
      const key = started.slice(0, 7);
      startedByMonth[key] = (startedByMonth[key] ?? 0) + 1;
    }
    const months: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
      months.push(d.toISOString().slice(0, 7));
    }
    const trend = months.map(m => ({ month: m, count: startedByMonth[m] ?? 0 }));

    // List of subscribers (for the subscriber table)
    const subscribers = subs
      .map((u) => ({
        uid: u.uid,
        displayName: u.displayName || u.email || "Student",
        email: u.email || "",
        status: u.subscription!.status,
        currentPeriodEnd: u.subscription!.currentPeriodEnd || null,
        startedAt: u.subscription!.startedAt || null,
        paymentFailed: (u.subscription as { paymentFailed?: boolean }).paymentFailed === true,
      }))
      .sort((a, b) => (b.startedAt ?? "").localeCompare(a.startedAt ?? ""));

    return NextResponse.json({
      totalUsers:    userDocs.length,
      totalStudents: userDocs.filter(u => u.role === "student").length,
      totalClasses:  classes.size,
      pendingReqs:   reqDocs.filter(r => r.status === "pending").length,
      approvedReqs:  reqDocs.filter(r => r.status === "approved").length,
      rejectedReqs:  reqDocs.filter(r => r.status === "rejected").length,
      // Subscription metrics
      plusActive:    activeSubs.length,
      plusCancelled: cancelledSubs.length,
      plusInGrace:   inGrace,
      plusLapsed:    lapsed,
      plusFailed:    failedPayment,
      plusExpiringSoon: expiringSoon,
      plusPrice:     PRICE,
      estMonthlyRevenue,
      plusTrend:     trend,
      subscribers,
    });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    if (e.message === "Forbidden")    return forbidden();
    return serverError();
  }
}
