export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { verifyAuth, badRequest, toErrorResponse } from "@/lib/api-auth";
import { adminDb } from "@/lib/firebase-admin";
import { isRecord } from "@/lib/request-validation";
import { isPlusActive } from "@/lib/subscription";

const PROMPT = `You are a study assistant. Generate study flashcards from the note below.

Return a JSON array of 5 to 10 flashcard objects. Each object must have exactly these fields:
- question: string (clear, self-contained question about the note's key concepts)
- answer: string (concise answer, max 2 sentences)

Rules:
- Cover the most important concepts in the note
- Return ONLY a valid JSON array, no explanation, no markdown code fences
- If the note is too short or empty to make flashcards, return []`;

const FREE_MODELS = [
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-nano-12b-v2-vl:free",
  "google/gemma-4-26b-a4b-it:free",
];

const MAX_CONTENT_CHARS = 12000;

const FREE_MONTHLY_LIMIT = 3;

function isFlashcard(value: unknown): value is { question: string; answer: string } {
  if (!isRecord(value) || Object.keys(value).some((key) => key !== "question" && key !== "answer")) return false;
  return typeof value.question === "string" && value.question.length > 0 && value.question.length <= 300
    && typeof value.answer === "string" && value.answer.length > 0 && value.answer.length <= 600;
}

async function checkAccess(uid: string) {
  const profile = await adminDb.collection("users").doc(uid).get();
  const user = profile.data();
  if (isPlusActive(user?.subscription, user?.premiumGrant)) return { ok: true as const };

  // Free tier: 3 generations per calendar month
  const monthKey = new Date().toISOString().slice(0, 7);
  const usageRef = adminDb.collection("users").doc(uid).collection("aiUsage").doc(monthKey);
  const usage = await usageRef.get();
  const used = (usage.data()?.flashcards as number | undefined) ?? 0;
  if (used >= FREE_MONTHLY_LIMIT) {
    return { ok: false as const, freeUsed: used, freeLimit: FREE_MONTHLY_LIMIT };
  }
  return { ok: true as const, freeUsed: used, freeLimit: FREE_MONTHLY_LIMIT, usageRef };
}

async function reserveGeneration(uid: string) {
  const monthKey = new Date().toISOString().slice(0, 7);
  const profileRef = adminDb.collection("users").doc(uid);
  const usageRef = profileRef.collection("aiUsage").doc(monthKey);
  return adminDb.runTransaction(async (transaction) => {
    const [profile, usage] = await Promise.all([transaction.get(profileRef), transaction.get(usageRef)]);
    if (isPlusActive(profile.data()?.subscription, profile.data()?.premiumGrant)) {
      return { ok: true as const, isPlus: true as const };
    }
    const used = (usage.data()?.flashcards as number | undefined) ?? 0;
    if (used >= FREE_MONTHLY_LIMIT) return { ok: false as const, freeUsed: used, freeLimit: FREE_MONTHLY_LIMIT };
    const freeUsed = used + 1;
    transaction.set(usageRef, { flashcards: freeUsed }, { merge: true });
    return { ok: true as const, isPlus: false as const, freeUsed, freeLimit: FREE_MONTHLY_LIMIT, usageRef };
  });
}

async function refundGeneration(reservation: { usageRef: FirebaseFirestore.DocumentReference; freeUsed: number }) {
  await adminDb.runTransaction(async (transaction) => {
    const usage = await transaction.get(reservation.usageRef);
    const current = (usage.data()?.flashcards as number | undefined) ?? 0;
    if (current > 0) transaction.set(reservation.usageRef, { flashcards: current - 1 }, { merge: true });
  });
}

export async function GET(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    const access = await checkAccess(uid);
    if (access.ok && "freeUsed" in access) {
      return NextResponse.json({ isPlus: false, freeUsed: access.freeUsed, freeLimit: access.freeLimit });
    }
    return NextResponse.json({ isPlus: access.ok });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  let reservation: { usageRef: FirebaseFirestore.DocumentReference; freeUsed: number } | null = null;
  try {
    const uid = await verifyAuth(req);
    const body = await req.json();
    if (!isRecord(body) || typeof body.content !== "string") return badRequest("Note content is required");
    const content = body.content.slice(0, MAX_CONTENT_CHARS).trim();
    if (content.length < 40) return badRequest("The note is too short to generate flashcards");
    if (!process.env.OPENROUTER_API_KEY) {
      return NextResponse.json({ error: "AI flashcards are currently unavailable" }, { status: 503 });
    }

    const access = await reserveGeneration(uid);
    if (!access.ok) {
      return NextResponse.json(
        { error: `You've used all ${access.freeLimit} free flashcard generations this month. Upgrade to UniLife Plus for unlimited.` },
        { status: 403 }
      );
    }
    const isPlusUser = access.isPlus;
    if (!isPlusUser) reservation = { usageRef: access.usageRef, freeUsed: access.freeUsed };

    for (const model of FREE_MODELS) {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "user", content: `${PROMPT}\n\nNOTE:\n${content}` },
          ],
        }),
      });

      if (!res.ok) {
        console.error(`Flashcards model request failed (${res.status})`);
        continue; // try next model
      }

      const data = await res.json();
      const raw = (data.choices?.[0]?.message?.content ?? "").trim();
      let cards: unknown;
      try {
        cards = JSON.parse(raw);
      } catch {
        const match = raw.match(/\[[\s\S]*\]/);
        cards = match ? JSON.parse(match[0]) : [];
      }

      const validCards = Array.isArray(cards) ? cards.filter(isFlashcard).slice(0, 10) : [];

      if (validCards.length === 0) continue; // model returned junk; try next
      if (reservation) reservation = null;
      return NextResponse.json({
        cards: validCards,
        freeUsed: isPlusUser ? null : access.freeUsed,
        freeLimit: isPlusUser ? null : access.freeLimit,
      });
    }

    if (reservation) {
      await refundGeneration(reservation);
      reservation = null;
    }
    console.error("All flashcard model requests failed");
    return NextResponse.json({ error: "All AI models are currently busy. Please try again in a minute." }, { status: 503 });
  } catch (error) {
    if (reservation) await refundGeneration(reservation).catch(() => undefined);
    return toErrorResponse(error);
  }
}
