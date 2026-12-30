export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import {
  forbidden,
  serverError,
  unauthorized,
  verifyAuth,
} from "@/lib/api-auth";
import { isPlusActive } from "@/lib/subscription";

/** Monday-keyed ISO week id, matching the insights/digest week snapshots. */
function isoWeekKey(d: Date): string {
  const day = (d.getDay() + 6) % 7; // Mon=0 … Sun=6
  const monday = new Date(d);
  monday.setDate(d.getDate() - day);
  monday.setHours(0, 0, 0, 0);
  return monday.toISOString().split("T")[0];
}

function weekWindow(ref: Date) {
  const day = (ref.getDay() + 6) % 7;
  const start = new Date(ref);
  start.setDate(ref.getDate() - day);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start: start.toISOString().split("T")[0], end: end.toISOString().split("T")[0] };
}

export async function GET(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);

    const profileSnap = await adminDb.collection("users").doc(uid).get();
    const profile = profileSnap.data();
    if (!isPlusActive(profile?.subscription, profile?.premiumGrant)) {
      return forbidden("UniLife Plus is required for the class leaderboard");
    }
    const classId = profile?.classId as string | undefined;
    if (!classId) return NextResponse.json({ leaderboard: [], optedIn: false, missingOptIn: true });

    const me = profile as { leaderboardOptIn?: boolean; displayName?: string };
    if (!me.leaderboardOptIn) {
      return NextResponse.json({ leaderboard: [], optedIn: false, missingOptIn: true });
    }

    // Weeks start Monday (Asia/Phnom_Penh academic week) and reset every week.
    const thisWeek = weekWindow(new Date());
    const lastStart = new Date(thisWeek.start + "T12:00:00");
    lastStart.setDate(lastStart.getDate() - 7);
    const lastWeek = weekWindow(lastStart);

    const membersSnap = await adminDb.collection("users")
      .where("classId", "==", classId)
      .where("leaderboardOptIn", "==", true)
      .limit(50)
      .get();

    // Sum study-log hours per opted-in member for this week and last week.
    const entries = await Promise.all(membersSnap.docs.map(async (member) => {
      const logsSnap = await adminDb.collection("studyLogs")
        .where("userId", "==", member.id).get();
      const logs = logsSnap.docs.map(d => d.data() as { date: string; hours: number });
      const sum = (from: string, to: string) =>
        logs.filter(l => l.date >= from && l.date <= to).reduce((s, l) => s + (l.hours || 0), 0);
      const hours = sum(thisWeek.start, thisWeek.end);
      const prevHours = sum(lastWeek.start, lastWeek.end);
      const name = String(member.data().displayName ?? "").trim();
      const parts = name.split(" ");
      const shortName = parts.length > 1 ? `${parts[0]} ${parts[1][0] ?? ""}.` : (parts[0] || "Anonymous");
      return {
        uid: member.id,
        name: shortName,
        hours: Math.round(hours * 10) / 10,
        prevHours: Math.round(prevHours * 10) / 10,
        isMe: member.id === uid,
      };
    }));

    // Current-week ranking and last-week ranking, to compute rank movement.
    const rankOf = (list: { uid: string; hours: number }[]) => {
      const sorted = [...list].sort((a, b) => b.hours - a.hours);
      const map = new Map<string, number>();
      sorted.forEach((e, i) => map.set(e.uid, i + 1));
      return map;
    };
    const thisRank = rankOf(entries.map(e => ({ uid: e.uid, hours: e.hours })));
    const lastRank = rankOf(entries.map(e => ({ uid: e.uid, hours: e.prevHours })));

    const leaderboard = entries
      .sort((a, b) => b.hours - a.hours)
      .map((e, i) => {
        const prev = lastRank.get(e.uid);
        // Members with no logged hours last week are "new", not "fallen".
        const movement = prev && (e.hours > 0 || e.prevHours > 0) ? prev - (i + 1) : null;
        return {
          rank: i + 1,
          uid: e.uid,
          name: e.name,
          hours: e.hours,
          prevHours: e.prevHours,
          movement, // positive = climbed, negative = dropped, null = new/no history
          isMe: e.isMe,
        };
      });

    // Closest rival ahead of the caller (within 5h) for the nudge line.
    const meIndex = leaderboard.findIndex(e => e.isMe);
    let rival: { name: string; gap: number } | null = null;
    if (meIndex > 0) {
      const ahead = leaderboard[meIndex - 1];
      const gap = Math.round((ahead.hours - leaderboard[meIndex].hours) * 10) / 10;
      if (gap > 0 && gap <= 5) rival = { name: ahead.name, gap };
    }

    return NextResponse.json({
      leaderboard,
      optedIn: true,
      missingOptIn: false,
      weekStart: thisWeek.start,
      weekEnd: thisWeek.end,
      weekId: isoWeekKey(new Date()),
      rival,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}
