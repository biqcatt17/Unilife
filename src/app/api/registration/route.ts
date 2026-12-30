export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase-admin";
import { badRequest, serverError, unauthorized, verifyAuth } from "@/lib/api-auth";
import { PRIVACY_NOTICE_VERSION, TERMS_VERSION } from "@/lib/legal-versions";
import { hasOnlyKeys, isRecord, isShortString } from "@/lib/request-validation";

export async function POST(req: NextRequest) {
  try {
    const uid = await verifyAuth(req);
    const body = await req.json();
    if (!isRecord(body) || !hasOnlyKeys(body, ["firstName", "lastName", "username", "university", "major", "termsAccepted"])) {
      return badRequest("A registration object is required");
    }
    if (body.termsAccepted !== true) return badRequest("You must agree to the Terms of Service");

    const authUser = await adminAuth.getUser(uid);
    if (!authUser.email) return badRequest("An email address is required to create an account");

    const firstName = typeof body.firstName === "string" ? body.firstName.trim() : "";
    const lastName = typeof body.lastName === "string" ? body.lastName.trim() : "";
    const displayName = `${firstName} ${lastName}`.trim();
    const username = typeof body.username === "string"
      ? body.username.trim().replace(/^@/, "").toLowerCase()
      : authUser.email.split("@")[0].replace(/[^a-zA-Z0-9._-]/g, "").toLowerCase() || "student";
    const university = typeof body.university === "string" ? body.university.trim() : "";
    const major = typeof body.major === "string" ? body.major.trim() : "";

    if (!isShortString(firstName, 60) || !isShortString(lastName, 60)) return badRequest("First name and surname are required (60 characters maximum each)");
    if (displayName.length > 120) return badRequest("Your name must be 120 characters or fewer");
    if (!/^[a-z0-9._-]{3,20}$/.test(username)) return badRequest("Username must be 3–20 characters using letters, numbers, dots, underscores, or hyphens");
    if (university.length > 160) return badRequest("University must be 160 characters or fewer");
    if (major.length > 120) return badRequest("Major must be 120 characters or fewer");

    const userRef = adminDb.collection("users").doc(uid);
    const usernameRef = adminDb.collection("usernames").doc(username);
    const consentRef = adminDb.collection("consents").doc(uid).collection("terms").doc(TERMS_VERSION);
    const now = new Date().toISOString();
    const generatedStudentId = `STU-${randomBytes(4).toString("hex").toUpperCase()}`;
    const result = await adminDb.runTransaction(async transaction => {
      const [userSnap, consentSnap, usernameSnap, matchingUsers] = await Promise.all([
        transaction.get(userRef),
        transaction.get(consentRef),
        transaction.get(usernameRef),
        transaction.get(adminDb.collection("users").where("username", "==", username).limit(2)),
      ]);

      const usernameOwner = usernameSnap.data()?.uid;
      if ((typeof usernameOwner === "string" && usernameOwner !== uid)
        || matchingUsers.docs.some(doc => doc.id !== uid)) return { usernameTaken: true, onboardingComplete: false, created: false };

      const previousUsername = userSnap.data()?.username;
      const previousUsernameRef = typeof previousUsername === "string" && previousUsername !== username
        ? adminDb.collection("usernames").doc(previousUsername)
        : null;
      const previousUsernameSnap = previousUsernameRef ? await transaction.get(previousUsernameRef) : null;

      transaction.set(userRef, {
        uid,
        email: authUser.email,
        firstName,
        lastName,
        displayName,
        username,
        ...(university ? { university } : { university: FieldValue.delete() }),
        ...(major ? { major } : { major: FieldValue.delete() }),
        studentId: userSnap.data()?.studentId ?? generatedStudentId,
        ...(userSnap.exists ? {} : { role: "student", createdAt: now, onboardingComplete: false }),
        updatedAt: now,
      }, { merge: true });
      transaction.set(usernameRef, { uid, username, updatedAt: now });
      if (previousUsernameRef && previousUsernameSnap?.data()?.uid === uid) transaction.delete(previousUsernameRef);

      if (!consentSnap.exists) {
        transaction.create(consentRef, {
          uid,
          termsVersion: TERMS_VERSION,
          termsAcceptedAt: FieldValue.serverTimestamp(),
          privacyNoticeVersionPresented: PRIVACY_NOTICE_VERSION,
          privacyNoticePresentedAt: FieldValue.serverTimestamp(),
        });
      }

      return {
        usernameTaken: false,
        onboardingComplete: userSnap.data()?.onboardingComplete === true,
        created: !userSnap.exists,
      };
    });

    if (result.usernameTaken) return NextResponse.json({ error: "That username is already taken. Choose another one." }, { status: 409 });
    return NextResponse.json({ success: true, onboardingComplete: result.onboardingComplete }, { status: result.created ? 201 : 200 });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "Unauthorized") return unauthorized();
    console.error("Registration completion failed");
    return serverError();
  }
}
