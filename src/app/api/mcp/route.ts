import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { CHATGPT_MCP_RESOURCE, CHATGPT_SCOPE, digest } from "@/lib/chatgpt-oauth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const EMPTY_INPUT = { type: "object", properties: {}, additionalProperties: false };
const AUTH_META = { securitySchemes: [{ type: "oauth2", scopes: [CHATGPT_SCOPE] }] };
const PROFILE_OUTPUT = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "object",
  properties: {
    id: { type: "string", minLength: 1, pattern: "\\S" },
    name: { type: "string" },
    email: { type: "string" },
    nickname: { type: "string" },
  },
  required: ["id"],
  additionalProperties: false,
};
const TOOLS = [
  { name: "get_profile", title: "Get my UniLife profile", description: "Return the profile represented by these credentials. Use to identify the connected UniLife account.", inputSchema: EMPTY_INPUT, outputSchema: PROFILE_OUTPUT, annotations: READ_ONLY, _meta: { ...AUTH_META, "openai/profile": true } },
  { name: "list_courses", title: "List my courses", description: "Use this to review the student's personal and class-shared course schedule.", inputSchema: EMPTY_INPUT, annotations: READ_ONLY, _meta: AUTH_META },
  { name: "list_tasks", title: "List my assignments and tasks", description: "Use this to find due dates, priorities, and completion status for the signed-in student's tasks.", inputSchema: EMPTY_INPUT, annotations: READ_ONLY, _meta: AUTH_META },
  { name: "list_grades", title: "List my grades", description: "Use this to review assessment scores and help the student understand academic progress.", inputSchema: EMPTY_INPUT, annotations: READ_ONLY, _meta: AUTH_META },
  { name: "get_study_summary", title: "Get my study activity", description: "Use this to summarize recorded study logs and focus sessions.", inputSchema: EMPTY_INPUT, annotations: READ_ONLY, _meta: AUTH_META },
  { name: "list_study_plan", title: "List my study plan", description: "Use this to review upcoming saved study blocks and help the student adjust their study routine.", inputSchema: EMPTY_INPUT, annotations: READ_ONLY, _meta: AUTH_META },
  { name: "list_attendance", title: "List my attendance", description: "Use this to review attendance records for the connected student's courses.", inputSchema: EMPTY_INPUT, annotations: READ_ONLY, _meta: AUTH_META },
  { name: "get_finance_summary", title: "Get my finance activity", description: "Use this to review the signed-in student's expenses and monthly budget. Amounts keep their stored currency; do not combine different currencies.", inputSchema: EMPTY_INPUT, annotations: READ_ONLY, _meta: AUTH_META },
];

type OwnedDoc = { id: string } & Record<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function jsonRpc(id: unknown, result: unknown) {
  return NextResponse.json({ jsonrpc: "2.0", id, result }, { headers: { "Cache-Control": "no-store" } });
}

function rpcError(id: unknown, code: number, message: string) {
  return NextResponse.json({ jsonrpc: "2.0", id, error: { code, message } }, { headers: { "Cache-Control": "no-store" } });
}

async function currentUser(req: NextRequest) {
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;
  const snap = await adminDb.collection("chatgptOAuthTokens").doc(digest(token)).get();
  const data = snap.data();
  if (!snap.exists || data?.type !== "access" || data.expiresAt < Date.now() ||
      data.scope !== CHATGPT_SCOPE || data.resource !== CHATGPT_MCP_RESOURCE) return null;
  return data.uid as string;
}

async function listUserDocs(collectionName: string, uid: string, orderField?: string): Promise<OwnedDoc[]> {
  let query = adminDb.collection(collectionName).where("userId", "==", uid).limit(100);
  if (orderField) query = query.orderBy(orderField, "desc").limit(100);
  const snap = await query.get();
  return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
}

async function runTool(name: string, uid: string) {
  if (name === "get_profile") {
    const snap = await adminDb.collection("users").doc(uid).get();
    if (!snap.exists) throw new Error("UniLife profile not found");
    const profile = snap.data()!;
    return { id: uid, name: profile.displayName ?? "", email: profile.email ?? "", nickname: profile.displayName ?? "Student" };
  }
  if (name === "list_courses") {
    const [profile, personal] = await Promise.all([
      adminDb.collection("users").doc(uid).get(),
      adminDb.collection("courses").where("userId", "==", uid).limit(100).get(),
    ]);
    const classId = profile.data()?.classId;
    const official = classId
      ? await adminDb.collection("courses").where("isOfficial", "==", true).where("classId", "==", classId).limit(100).get()
      : null;
    const byId = new Map<string, Record<string, unknown>>();
    for (const doc of [...personal.docs, ...(official?.docs ?? [])]) {
      const value = doc.data();
      byId.set(doc.id, { id: doc.id, name: value.name, code: value.code, description: value.description, instructor: value.instructor, room: value.room, days: value.days, startTime: value.startTime, endTime: value.endTime, isOfficial: value.isOfficial === true });
    }
    return [...byId.values()];
  }
  if (name === "list_tasks") {
    const docs = await listUserDocs("tasks", uid, "dueDate");
    return docs.map((item) => ({ id: item.id, title: item.title, description: item.description, dueDate: item.dueDate, dueTime: item.dueTime, status: item.status, priority: item.priority, courseId: item.courseId }));
  }
  if (name === "list_grades") {
    const docs = await listUserDocs("grades", uid, "date");
    return docs.map((item) => ({ id: item.id, courseId: item.courseId, title: item.title, type: item.type, score: item.score, total: item.total, date: item.date }));
  }
  if (name === "get_study_summary") {
    const [logs, sessions] = await Promise.all([
      listUserDocs("studyLogs", uid, "date"),
      listUserDocs("focusSessions", uid, "completedAt"),
    ]);
    return {
      studyLogs: logs.map((item) => ({ id: item.id, courseId: item.courseId, date: item.date, hours: item.hours, note: item.note })),
      focusSessions: sessions.map((item) => ({ id: item.id, minutes: item.minutes, mode: item.mode, completedAt: item.completedAt, courseId: item.courseId, note: item.note })),
    };
  }
  if (name === "list_study_plan") {
    const docs = await adminDb.collection("studyPlans").where("userId", "==", uid).limit(100).get();
    return docs.docs.map((doc) => {
      const item = doc.data();
      return { id: doc.id, date: item.date, weekday: item.weekday, startTime: item.startTime, endTime: item.endTime, taskTitle: item.taskTitle, courseName: item.courseName, reason: item.reason, status: item.status };
    }).sort((a, b) => `${a.date ?? ""}${a.startTime ?? ""}`.localeCompare(`${b.date ?? ""}${b.startTime ?? ""}`));
  }
  if (name === "list_attendance") {
    const docs = await listUserDocs("attendance", uid, "date");
    return docs.map((item) => ({ id: item.id, courseId: item.courseId, date: item.date, status: item.status }));
  }
  if (name === "get_finance_summary") {
    const [profile, expenses] = await Promise.all([
      adminDb.collection("users").doc(uid).get(),
      listUserDocs("expenses", uid, "expenseDate"),
    ]);
    const data = profile.data() ?? {};
    return {
      displayCurrency: data.currency ?? "USD",
      monthlyBudgetUSD: data.monthlyBudgetUSD ?? null,
      expenses: expenses.map((item) => ({ id: item.id, amountUSD: item.amountUSD, amountLocal: item.amountLocal, currencyCode: item.currencyCode, category: item.category, note: item.note, date: item.expenseDate })),
    };
  }
  throw new Error("Unknown tool");
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try { body = await req.json(); } catch { return rpcError(null, -32700, "Parse error"); }
  if (!isRecord(body) || body.jsonrpc !== "2.0" || typeof body.method !== "string") return rpcError(isRecord(body) ? body.id ?? null : null, -32600, "Invalid request");
  const id = body.id;
  const method = body.method;
  const params = isRecord(body.params) ? body.params : {};
  if (method.startsWith("notifications/")) return new NextResponse(null, { status: 202 });

  if (method === "initialize") {
    const requested = params.protocolVersion;
    const supported = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
    return jsonRpc(id, {
      protocolVersion: typeof requested === "string" && supported.includes(requested) ? requested : "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: "unilife", title: "UniLife Student Assistant", version: "1.0.0" },
      instructions: "Use only the authenticated user's UniLife data. All tools are read-only. Never infer or request another user's account identifier.",
    });
  }
  if (method === "ping") return jsonRpc(id, {});
  if (method === "tools/list") return jsonRpc(id, { tools: TOOLS });
  if (method === "tools/call") {
    const uid = await currentUser(req).catch(() => null);
    if (!uid) {
      return NextResponse.json({ error: "Unauthorized" }, {
        status: 401,
        headers: { "WWW-Authenticate": 'Bearer resource_metadata="https://unilife.live/.well-known/oauth-protected-resource", scope="unilife.read"', "Cache-Control": "no-store" },
      });
    }
    const name = params.name;
    if (typeof name !== "string" || !TOOLS.some((tool) => tool.name === name)) return rpcError(id, -32602, "Unknown tool");
    try {
      const data = await runTool(name, uid);
      return jsonRpc(id, { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data, isError: false });
    } catch {
      return jsonRpc(id, { content: [{ type: "text", text: "UniLife could not load this data right now." }], isError: true });
    }
  }
  return rpcError(id, -32601, "Method not found");
}
