export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { verifyAuth, serverError, badRequest, forbidden, toErrorResponse } from "@/lib/api-auth";
import { adminDb } from "@/lib/firebase-admin";
import { isPlusActive } from "@/lib/subscription";

const PROMPT = `You are a university schedule parser. The image may contain Khmer (ខ្មែរ) and/or English text.

Extract ALL courses from this timetable and return them as a JSON array. Each object must have exactly these fields:
- name: string (full course name, keep original language including Khmer)
- code: string (course code like "CS101", or empty string if not found)
- instructor: string (lecturer/teacher name, or empty string if not found)
- room: string (room/venue, or empty string if not found)
- days: string[] (days using ONLY these exact values: "Mon","Tue","Wed","Thu","Fri","Sat","Sun")
- startTime: string (24h format "HH:MM", e.g. "09:00")
- endTime: string (24h format "HH:MM", e.g. "10:30")

Rules:
- Return ONLY a valid JSON array, no explanation, no markdown code fences
- If the schedule has Khmer day names, map them: ច័ន្ទ=Mon, អង្គារ=Tue, ពុធ=Wed, ព្រហស្បតិ៍=Thu, សុក្រ=Fri, សៅរ៍=Sat, អាទិត្យ=Sun
- If you cannot find any schedule data, return []`;

const FREE_MODELS = [
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-nano-12b-v2-vl:free",
  "google/gemma-4-26b-a4b-it:free",
];

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    const profile = await adminDb.collection("users").doc(uid).get();
    const userData = profile.data();
    if (!isPlusActive(userData?.subscription, userData?.premiumGrant)) {
      return forbidden("UniLife Plus is required for AI timetable import");
    }
  } catch (error) {
    return toErrorResponse(error);
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file || typeof file.arrayBuffer !== "function") return badRequest("An image file is required");
    if (!MIME_TYPES.has(file.type) || file.size <= 0 || file.size > MAX_IMAGE_BYTES) return badRequest("Use a JPEG, PNG, or WebP image under 5 MB");
    if (!process.env.OPENROUTER_API_KEY) return NextResponse.json({ error: "Schedule analysis is unavailable" }, { status: 503 });

    const bytes = await file.arrayBuffer();
    const base64 = Buffer.from(bytes).toString("base64");

    // Try each free model until one works
    let lastError: any = null;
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
            {
              role: "user",
              content: [
                { type: "image_url", image_url: { url: `data:${file.type};base64,${base64}` } },
                { type: "text", text: PROMPT },
              ],
            },
          ],
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        console.error(`Schedule model request failed (${res.status})`);
        lastError = true;
        continue; // try next model
      }

      const raw = (data.choices?.[0]?.message?.content ?? "").trim();
      let courses: unknown;
      try {
        courses = JSON.parse(raw);
      } catch {
        const match = raw.match(/\[[\s\S]*\]/);
        courses = match ? JSON.parse(match[0]) : [];
      }

      const validCourses = Array.isArray(courses) ? courses.filter((course: any) => course && typeof course === "object"
        && typeof course.name === "string" && course.name.length <= 160
        && typeof course.code === "string" && course.code.length <= 40
        && typeof course.instructor === "string" && course.instructor.length <= 120
        && typeof course.room === "string" && course.room.length <= 80
        && Array.isArray(course.days) && course.days.length <= 7
        && course.days.every((day: unknown) => ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].includes(day as string))
        && /^([01]\d|2[0-3]):[0-5]\d$/.test(course.startTime)
        && /^([01]\d|2[0-3]):[0-5]\d$/.test(course.endTime)) : [];
      return NextResponse.json({ courses: validCourses });
    }

    console.error("All schedule model requests failed");
    return NextResponse.json({ error: "All AI models are currently busy. Please try again in a minute." }, { status: 503 });
  } catch (err) {
    return serverError();
  }
}
