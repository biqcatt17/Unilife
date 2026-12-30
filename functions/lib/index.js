"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendWeeklyDigest = exports.updateExchangeRates = exports.notifyPlusExpiring = exports.sendDeadlineReminders = void 0;
const admin = __importStar(require("firebase-admin"));
const scheduler_1 = require("firebase-functions/v2/scheduler");
admin.initializeApp();
const db = admin.firestore();
const fcm = admin.messaging();
function isInvalidRegistrationToken(result) {
    if (result.status !== "rejected" || typeof result.reason !== "object" || result.reason === null || !("code" in result.reason))
        return false;
    const code = result.reason.code;
    return code === "messaging/registration-token-not-registered" || code === "messaging/invalid-registration-token";
}
exports.sendDeadlineReminders = (0, scheduler_1.onSchedule)({ schedule: "every day 08:00", timeZone: "Asia/Phnom_Penh" }, async () => {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split("T")[0];
    const todayStr = today.toISOString().split("T")[0];
    // Get all non-completed tasks due today or tomorrow
    const tasksSnap = await db
        .collection("tasks")
        .where("status", "!=", "completed")
        .get();
    const relevant = tasksSnap.docs
        .map(d => (Object.assign({ id: d.id }, d.data())))
        .filter(t => t.dueDate === todayStr || t.dueDate === tomorrowStr);
    if (relevant.length === 0)
        return;
    // Group by userId
    const byUser = {};
    for (const task of relevant) {
        if (!byUser[task.userId])
            byUser[task.userId] = [];
        byUser[task.userId].push(task);
    }
    // For each user, get their FCM tokens and send
    await Promise.all(Object.entries(byUser).map(async ([userId, tasks]) => {
        var _a, _b;
        const userDoc = await db.collection("users").doc(userId).get();
        const tokens = (_b = (_a = userDoc.data()) === null || _a === void 0 ? void 0 : _a.fcmTokens) !== null && _b !== void 0 ? _b : [];
        if (tokens.length === 0)
            return;
        const todayTasks = tasks.filter(t => t.dueDate === todayStr);
        const tomorrowTasks = tasks.filter(t => t.dueDate === tomorrowStr);
        let title;
        let body;
        if (todayTasks.length > 0 && tomorrowTasks.length > 0) {
            title = `📚 ${todayTasks.length + tomorrowTasks.length} tasks need attention`;
            body = `${todayTasks.length} due today · ${tomorrowTasks.length} due tomorrow`;
        }
        else if (todayTasks.length > 0) {
            title = todayTasks.length === 1
                ? `🔴 Due today: ${todayTasks[0].title}`
                : `🔴 ${todayTasks.length} tasks due today`;
            body = todayTasks.length === 1
                ? `Don't forget to complete it!`
                : todayTasks.map((t) => t.title).join(", ");
        }
        else {
            title = tomorrowTasks.length === 1
                ? `🟡 Due tomorrow: ${tomorrowTasks[0].title}`
                : `🟡 ${tomorrowTasks.length} tasks due tomorrow`;
            body = "Get ahead — complete them today!";
        }
        // Send to each token, remove invalid ones
        const results = await Promise.allSettled(tokens.map(token => fcm.send({
            token,
            notification: { title, body },
            webpush: {
                notification: { icon: "/favicon.ico", badge: "/favicon.ico", tag: "unilife-deadline" },
                fcmOptions: { link: "/tasks" },
            },
        })));
        // Clean up invalid tokens
        const invalidTokens = tokens.filter((_, i) => isInvalidRegistrationToken(results[i]));
        if (invalidTokens.length > 0) {
            const remaining = tokens.filter(t => !invalidTokens.includes(t));
            await db.collection("users").doc(userId).update({ fcmTokens: remaining });
        }
    }));
});
exports.notifyPlusExpiring = (0, scheduler_1.onSchedule)({ schedule: "every day 09:00", timeZone: "Asia/Phnom_Penh" }, async () => {
    const now = new Date();
    const inThreeDays = new Date(now);
    inThreeDays.setDate(inThreeDays.getDate() + 3);
    const endStr = inThreeDays.toISOString().slice(0, 10);
    const usersSnap = await db.collection("users")
        .where("subscription.plan", "==", "plus")
        .where("subscription.status", "==", "active")
        .get();
    await Promise.allSettled(usersSnap.docs.map(async (userDoc) => {
        var _a;
        const sub = userDoc.data().subscription;
        if (!(sub === null || sub === void 0 ? void 0 : sub.currentPeriodEnd))
            return;
        if (sub.currentPeriodEnd.slice(0, 10) !== endStr)
            return; // notify exactly 3 days out
        if (sub.expiryNotifiedAt)
            return; // already reminded
        const tokens = (_a = userDoc.data().fcmTokens) !== null && _a !== void 0 ? _a : [];
        if (tokens.length === 0) {
            await userDoc.ref.update({ "subscription.expiryNotifiedAt": now.toISOString() });
            return;
        }
        const endDate = new Date(sub.currentPeriodEnd).toLocaleDateString();
        const results = await Promise.allSettled(tokens.map((token) => fcm.send({
            token,
            notification: {
                title: "👑 UniLife Plus expires in 3 days",
                body: `Your Plus access ends ${endDate}. Renew to keep the smart planner and weekly insights.`,
            },
            webpush: {
                notification: { icon: "/favicon.ico", badge: "/favicon.ico", tag: "unilife-plus-expiry" },
                fcmOptions: { link: "/premium" },
            },
        })));
        const invalidTokens = tokens.filter((_, i) => isInvalidRegistrationToken(results[i]));
        const remaining = tokens.filter((t) => !invalidTokens.includes(t));
        await userDoc.ref.update({
            fcmTokens: remaining,
            "subscription.expiryNotifiedAt": now.toISOString(),
        });
    }));
});
// ─── Exchange rates ──────────────────────────────────────────────────────
// Fetches daily USD-based rates from a free API (open.er-api.com, no key
// required) into Firestore so the finance page shows live conversions.
const RATE_CURRENCIES = [
    "AED", "AFN", "ALL", "AMD", "AOA", "ARS", "AUD", "AWG", "AZN",
    "BAM", "BBD", "BDT", "BHD", "BIF", "BMD", "BND", "BOB", "BRL",
    "BSD", "BTN", "BWP", "BYN", "BZD", "CAD", "CDF", "CHF", "CLP",
    "CNY", "COP", "CRC", "CUP", "CVE", "CZK", "DJF", "DKK", "DOP",
    "DZD", "EGP", "ERN", "ETB", "EUR", "FJD", "FKP", "GBP", "GEL",
    "GHS", "GIP", "GMD", "GNF", "GTQ", "GYD", "HKD", "HNL", "HTG",
    "HUF", "IDR", "ILS", "INR", "IQD", "IRR", "ISK", "JMD", "JOD",
    "JPY", "KES", "KGS", "KHR", "KMF", "KRW", "KWD", "KYD", "KZT",
    "LAK", "LBP", "LKR", "LRD", "LSL", "LYD", "MAD", "MDL", "MGA",
    "MKD", "MMK", "MNT", "MOP", "MRU", "MUR", "MVR", "MWK", "MXN",
    "MYR", "MZN", "NAD", "NGN", "NIO", "NOK", "NPR", "NZD", "OMR",
    "PAB", "PEN", "PGK", "PHP", "PKR", "PLN", "PYG", "QAR", "RON",
    "RUB", "RWF", "SAR", "SBD", "SCR", "SDG", "SEK", "SGD", "SHP",
    "SLE", "SOS", "SRD", "SSP", "STN", "SYP", "SZL", "THB", "TJS",
    "TMT", "TND", "TOP", "TRY", "TTD", "TWD", "TZS", "UAH", "UGX",
    "USD", "UYU", "UZS", "VED", "VES", "VND", "VUV", "WST", "XAF", "XCD",
    "XCG", "XOF", "XPF", "YER", "ZAR", "ZMW", "ZWG",
];
exports.updateExchangeRates = (0, scheduler_1.onSchedule)({ schedule: "every day 07:00", timeZone: "Asia/Phnom_Penh" }, async () => {
    try {
        const res = await fetch("https://open.er-api.com/v6/latest/USD");
        if (!res.ok)
            throw new Error(`rates API ${res.status}`);
        const data = (await res.json());
        if (data.result !== "success" || !data.rates)
            throw new Error("rates API returned no data");
        const rates = { USD: 1 };
        for (const code of RATE_CURRENCIES) {
            const r = data.rates[code];
            if (typeof r === "number" && r > 0)
                rates[code] = r;
        }
        // VED and VES are parallel codes for the Venezuelan bolívar; this rate
        // feed publishes VES, so use the same USD conversion for VED.
        if (!rates.VED && rates.VES)
            rates.VED = rates.VES;
        await db.collection("config").doc("exchangeRates").set({
            rates,
            fetchedAt: new Date().toISOString(),
            source: "open.er-api.com",
        });
        console.log(`Updated ${Object.keys(rates).length} exchange rates`);
    }
    catch (err) {
        console.error("Exchange rate update failed:", err);
        // Keep yesterday's rates — never write a partial/empty doc
    }
});
// ─── Weekly digest (Plus) ────────────────────────────────────────────────
// Monday-morning push summarizing last week's focus score and delta vs the
// prior week, using the same weighting as /api/premium-insights.
function isoWeekId(d) {
    d.setHours(0, 0, 0, 0);
    const dayNum = (d.getDay() + 6) % 7; // Mon=0 … Sun=6
    const thursday = new Date(d);
    thursday.setDate(d.getDate() - dayNum + 3);
    const isoYear = thursday.getFullYear();
    const jan1 = new Date(isoYear, 0, 1);
    const week = Math.floor((thursday.getTime() - jan1.getTime()) / 86400000);
    return `${isoYear}-W${String(Math.floor(week / 7) + 1).padStart(2, "0")}`;
}
function computeDigestScore(logs, tasks, attendance, grades, expenses, weekAgoStr, todayStr) {
    const inWeek = (date) => Boolean(date) && date >= weekAgoStr && date <= todayStr;
    const studyLogs = logs.filter(l => inWeek(l.date));
    const totalHours = studyLogs.reduce((s, l) => s + (l.hours || 0), 0);
    const activeDays = new Set(studyLogs.map(l => l.date)).size;
    const overdue = tasks.filter(t => t.status !== "completed" && t.dueDate && t.dueDate < todayStr).length;
    const completedThisWeek = tasks.filter(t => t.status === "completed" && inWeek(t.dueDate)).length;
    const taskScore = tasks.length
        ? Math.min((completedThisWeek / Math.max(overdue + completedThisWeek, 1)) * 100, 100)
        : 50;
    const weekAttendance = attendance.filter(a => inWeek(a.date));
    const present = weekAttendance.filter(a => a.status === "present").length;
    const attendanceRate = weekAttendance.length ? (present / weekAttendance.length) * 100 : 70;
    const gradePcts = grades.map(g => (typeof g.score === "number" && typeof g.total === "number" && g.total > 0 ? (g.score / g.total) * 100 : 0));
    void gradePcts; // grades inform avgGrade display but not the focus score weights
    const studyScore = Math.min((totalHours / 20) * 100, 100);
    const consistencyScore = (activeDays / 7) * 100;
    const attendanceScore = weekAttendance.length ? attendanceRate : 70;
    return Math.round(studyScore * 0.35 + consistencyScore * 0.25 + taskScore * 0.2 + attendanceScore * 0.2);
}
exports.sendWeeklyDigest = (0, scheduler_1.onSchedule)({ schedule: "every monday 08:30", timeZone: "Asia/Phnom_Penh" }, async () => {
    const today = new Date();
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 6);
    const key = (d) => d.toISOString().slice(0, 10);
    const weekAgoStr = key(weekAgo);
    const todayStr = key(today);
    const usersSnap = await db.collection("users")
        .where("subscription.plan", "==", "plus")
        .get();
    await Promise.allSettled(usersSnap.docs.map(async (userDoc) => {
        var _a, _b;
        const user = userDoc.data();
        const sub = user.subscription;
        // Active or cancelled-but-within-period, not expired
        if (!sub || sub.plan !== "plus")
            return;
        if (sub.status !== "active" && sub.status !== "cancelled")
            return;
        if (sub.currentPeriodEnd && new Date(sub.currentPeriodEnd).getTime() < Date.now())
            return;
        const uid = userDoc.id;
        const [logs, tasks, attendance, grades] = await Promise.all([
            db.collection("studyLogs").where("userId", "==", uid).get(),
            db.collection("tasks").where("userId", "==", uid).get(),
            db.collection("attendance").where("userId", "==", uid).get(),
            db.collection("grades").where("userId", "==", uid).get(),
        ]);
        const score = computeDigestScore(logs.docs.map(d => d.data()), tasks.docs.map(d => d.data()), attendance.docs.map(d => d.data()), grades.docs.map(d => d.data()), [], weekAgoStr, todayStr);
        // Prior week's snapshot for the delta
        const prevId = isoWeekId(new Date(Date.now() - 7 * 86400000));
        const prevSnap = await db.collection("users").doc(uid)
            .collection("focusScores").doc(prevId).get();
        const prevScore = typeof ((_a = prevSnap.data()) === null || _a === void 0 ? void 0 : _a.score) === "number" ? prevSnap.data().score : null;
        const delta = prevScore !== null ? score - prevScore : null;
        const firstName = (user.displayName || "there").split(" ")[0];
        let body;
        if (delta === null) {
            body = `Your focus score is ${score}/100. Open Weekly Insights to see what moved it.`;
        }
        else if (delta > 0) {
            body = `Your focus score is ${score}/100 — up ${delta} from last week. Keep the momentum!`;
        }
        else if (delta < 0) {
            body = `Your focus score is ${score}/100 — down ${Math.abs(delta)} from last week. Small sessions this week will lift it back up.`;
        }
        else {
            body = `Your focus score held steady at ${score}/100. Consistency compounds — nice work.`;
        }
        // Persist this week's snapshot
        const weekId = isoWeekId(today);
        await db.collection("users").doc(uid)
            .collection("focusScores").doc(weekId).set({
            weekId, score, weekEnd: todayStr, updatedAt: new Date().toISOString(),
        }, { merge: true });
        const tokens = (_b = user.fcmTokens) !== null && _b !== void 0 ? _b : [];
        if (tokens.length === 0)
            return;
        const results = await Promise.allSettled(tokens.map((token) => fcm.send({
            token,
            notification: { title: `✨ ${firstName}, your weekly focus score: ${score}/100`, body },
            webpush: {
                notification: { icon: "/favicon.ico", badge: "/favicon.ico", tag: "unilife-weekly-digest" },
                fcmOptions: { link: "/dashboard" },
            },
        })));
        const invalidTokens = tokens.filter((_, i) => isInvalidRegistrationToken(results[i]));
        if (invalidTokens.length > 0) {
            await userDoc.ref.update({ fcmTokens: tokens.filter(t => !invalidTokens.includes(t)) });
        }
    }));
});
