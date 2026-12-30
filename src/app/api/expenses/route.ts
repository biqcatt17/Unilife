export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAuth, unauthorized, badRequest, serverError, toErrorResponse } from "@/lib/api-auth";
import { hasOnlyKeys, isDateOnly, isShortString } from "@/lib/request-validation";

export async function GET(req: NextRequest) {
  try {
    const uid  = await verifyAuth(req);
    const snap = await adminDb.collection("expenses").where("userId", "==", uid).get();
    const data = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a: any, b: any) => b.expenseDate.localeCompare(a.expenseDate));
    return NextResponse.json(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const uid  = await verifyAuth(req);
    const body = await req.json();
    if (!body || !hasOnlyKeys(body, ["amountUSD", "amountKHR", "exchangeRate", "amountLocal", "currencyCode", "category", "expenseDate", "note"])) return badRequest("Invalid expense fields");
    if (typeof body.amountUSD !== "number" || !Number.isFinite(body.amountUSD) || body.amountUSD <= 0 || body.amountUSD > 1_000_000 || !isShortString(body.category, 60) || !["food", "transport", "housing", "education", "entertainment", "health", "other"].includes(body.category) || !isDateOnly(body.expenseDate))
      return badRequest("amountUSD, category, expenseDate are required");
    if (body.note !== undefined && !isShortString(body.note, 500, 0)) return badRequest("Invalid note");
    if (typeof body.exchangeRate !== "number" || !Number.isFinite(body.exchangeRate) || body.exchangeRate <= 0 || body.exchangeRate > 1_000_000) return badRequest("Invalid exchange rate");
    if (body.amountKHR !== undefined && (typeof body.amountKHR !== "number" || !Number.isFinite(body.amountKHR) || body.amountKHR <= 0 || body.amountKHR > 1_000_000_000_000)) return badRequest("Invalid KHR amount");
    const hasLocalAmount = body.amountLocal !== undefined;
    const hasCurrencyCode = body.currencyCode !== undefined;
    if (hasLocalAmount !== hasCurrencyCode) return badRequest("amountLocal and currencyCode must be provided together");
    if (hasLocalAmount && (typeof body.amountLocal !== "number" || !Number.isFinite(body.amountLocal) || body.amountLocal <= 0 || body.amountLocal > 1_000_000_000_000))
      return badRequest("Invalid local amount");
    if (hasCurrencyCode && (typeof body.currencyCode !== "string" || !/^[A-Z]{3}$/.test(body.currencyCode)))
      return badRequest("Invalid currency code");
    const ref = await adminDb.collection("expenses").add({
      amountUSD: body.amountUSD,
      amountKHR: body.amountKHR ?? Math.round(body.amountUSD * body.exchangeRate),
      exchangeRate: body.exchangeRate,
      ...(hasLocalAmount ? { amountLocal: body.amountLocal, currencyCode: body.currencyCode } : {}),
      category: body.category, expenseDate: body.expenseDate,
      ...(body.note ? { note: body.note.trim() } : {}),
      userId:    uid,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (e: any) {
    if (e.message === "Unauthorized") return unauthorized();
    return serverError();
  }
}
