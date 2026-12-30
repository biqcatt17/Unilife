"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, GraduationCap, LockKeyhole } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function ChatGPTConnectClient({ query }: { query: string }) {
  const { user, loading } = useAuth();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const params = useMemo(() => new URLSearchParams(query), [query]);
  const oauth = useMemo(() => Object.fromEntries(
    ["client_id", "redirect_uri", "state", "code_challenge", "code_challenge_method", "scope", "resource"]
      .map((key) => [key, params.get(key) ?? ""]),
  ), [params]);
  const returnPath = `/chatgpt/connect?${query}`;
  const signInPath = `/auth/login?next=${encodeURIComponent(returnPath)}`;

  const allow = async () => {
    if (!user) return;
    setError("");
    setWorking(true);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/chatgpt/oauth/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(oauth),
      });
      const result = await response.json();
      if (!response.ok || typeof result.redirect !== "string") throw new Error("UniLife could not complete the connection. Start again from ChatGPT.");
      window.location.assign(result.redirect);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed. Please try again.");
      setWorking(false);
    }
  };

  const cancel = () => {
    try {
      const callback = new URL(oauth.redirect_uri);
      callback.searchParams.set("error", "access_denied");
      callback.searchParams.set("state", oauth.state);
      window.location.assign(callback.toString());
    } catch {
      window.location.assign("/connections");
    }
  };

  return (
    <main className="min-h-screen bg-[#faf8f1] flex items-center justify-center p-5">
      <section className="w-full max-w-lg rounded-3xl border border-[#ede5d5] bg-white p-7 sm:p-9 shadow-sm">
        <div className="flex items-center gap-3 mb-7">
          <div className="h-11 w-11 rounded-2xl bg-[#f7efdf] text-[#9a6a1f] flex items-center justify-center"><GraduationCap size={23} /></div>
          <div><p className="text-sm font-bold text-slate-800">UniLife connection</p><p className="text-xs text-slate-500">ChatGPT is asking for access</p></div>
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Share your UniLife data?</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">ChatGPT can use the information below to answer questions and help you plan. You can disconnect it any time from UniLife.</p>
        <div className="mt-6 rounded-2xl border border-[#eee8dc] bg-[#fcfbf8] p-4">
          <div className="flex items-start gap-3"><LockKeyhole size={17} className="mt-0.5 shrink-0 text-[#a6731d]" /><div><p className="text-sm font-semibold text-slate-800">Read-only access</p><p className="mt-1 text-xs leading-5 text-slate-500">ChatGPT can read your profile name and email, courses, tasks, grades, study activity, study plan, attendance, and expenses. It cannot change or delete UniLife data.</p></div></div>
          {user && <p className="mt-4 border-t border-[#eee8dc] pt-3 text-xs text-slate-500">Connecting as <span className="font-semibold text-slate-700">{user.email}</span></p>}
        </div>
        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        {!loading && !user ? (
          <div className="mt-6 flex gap-3">
            <Link href={signInPath} className="flex-1 rounded-xl bg-[#a6731d] px-4 py-3 text-center text-sm font-semibold text-white">Sign in to UniLife</Link>
            <button onClick={cancel} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600">Cancel</button>
          </div>
        ) : (
          <div className="mt-6 flex gap-3">
            <button onClick={allow} disabled={loading || working || !user} className="flex-1 rounded-xl bg-[#a6731d] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
              {working ? "Connecting…" : <span className="inline-flex items-center justify-center gap-2"><Check size={16} />Allow ChatGPT</span>}
            </button>
            <button onClick={cancel} disabled={working} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 disabled:opacity-50">Cancel</button>
          </div>
        )}
        <p className="mt-5 text-center text-[11px] text-slate-400">Only the account you sign into here will be available to ChatGPT.</p>
      </section>
    </main>
  );
}
