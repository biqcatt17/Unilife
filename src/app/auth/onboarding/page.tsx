"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, GraduationCap, Sparkles } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/context/AuthContext";
import type { UserProfile } from "@/types";

export default function OnboardingPage() {
  const { user, profile, loading, refetchProfile } = useAuth();
  const router = useRouter();
  const setupStarted = useRef(false);
  const profileCheckStarted = useRef(false);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [recoveredProfile, setRecoveredProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/auth/login");
      return;
    }
    const currentProfile = profile ?? recoveredProfile;
    if (!currentProfile) {
      if (profileCheckStarted.current) return;
      profileCheckStarted.current = true;
      void (async () => {
        try {
          const token = await user.getIdToken();
          const response = await fetch("/api/profile", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!response.ok) throw new Error("Could not load your saved learner profile.");
          const savedProfile = await response.json();
          if (!savedProfile) {
            router.replace("/auth/register?resume=1");
            return;
          }
          setRecoveredProfile(savedProfile as UserProfile);
          await refetchProfile();
        } catch (profileError) {
          profileCheckStarted.current = false;
          setError(profileError instanceof Error ? profileError.message : "Could not load your saved learner profile.");
        }
      })();
      return;
    }
    if (currentProfile.onboardingComplete) {
      router.replace("/dashboard");
      return;
    }
    if (setupStarted.current) return;
    setupStarted.current = true;

    void (async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            ...(currentProfile.studentId ? {} : { studentId: `STU-${user.uid.replace(/[^a-zA-Z0-9]/g, "").slice(-8).toUpperCase()}` }),
            onboardingComplete: true,
          }),
        });
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(result.error || "Could not finish setting up your workspace.");
        }
        await refetchProfile();
        toast.success("Your solo learner workspace is ready.");
        router.replace("/dashboard");
      } catch (setupError) {
        setupStarted.current = false;
        const message = setupError instanceof Error ? setupError.message : "Could not finish setting up your workspace.";
        setError(message);
      }
    })();
  }, [loading, user, profile, recoveredProfile, router, refetchProfile, retry]);

  return (
    <main className="min-h-screen flex font-sans bg-[#faf8f1]">
      <aside className="relative hidden w-[42%] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#f7efdf] via-[#f1e6d1] to-[#eaddc4] p-12 lg:flex xl:p-14">
        <div aria-hidden="true" className="absolute -right-28 -top-24 h-80 w-80 rounded-full border border-[#b98a2e]/10" />
        <div aria-hidden="true" className="absolute -right-12 -top-8 h-48 w-48 rounded-full border border-[#b98a2e]/10" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#9c835b]/25 bg-[#c9a84c]/15">
            <GraduationCap className="h-5 w-5 text-[#8b5e1b]" />
          </div>
          <div>
            <p className="handwritten text-[19px] font-bold leading-none tracking-tight text-[#30343b]">UniLife</p>
            <p className="mt-1 text-[11px] text-[#66665f]">Student Portal</p>
          </div>
        </div>
        <div className="relative max-w-md">
          <div className="mb-5 flex items-center gap-3"><span className="h-px w-8 bg-[#b98a2e]" /><span className="h-1.5 w-1.5 rounded-full bg-[#b98a2e]" /></div>
          <h2 className="handwritten text-4xl font-bold leading-tight tracking-tight text-[#30343b]">A clear space for what comes next.</h2>
          <p className="mt-4 text-sm leading-6 text-[#62645f]">Your personal study dashboard is almost ready. Add your courses and plans when you’re ready.</p>
        </div>
        <p className="relative text-[11px] text-[#777266]">Built for students, by students.</p>
      </aside>

      <section className="flex flex-1 items-center justify-center px-5 py-10 sm:px-10 lg:px-12">
        <div className="w-full max-w-[460px] rounded-[28px] border border-[#e9e1d2] bg-[#fffdf7] p-6 shadow-[0_24px_70px_rgba(74,57,29,0.08)] sm:p-9">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#9c835b]/25 bg-gradient-to-br from-[#d7b462] to-[#c18d2a]"><GraduationCap className="h-5 w-5 text-[#fffaf0]" /></div>
            <span className="handwritten text-xl font-bold tracking-tight text-[#30343b]">UniLife</span>
          </div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#eadfc9] bg-[#fbf6ea] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8b5e1b]">
            {error ? <Sparkles size={14} /> : <span className="h-2 w-2 rounded-full bg-[#b98a2e]" />}
            {error ? "One more step" : "Getting your account ready"}
          </div>
          <h1 className="handwritten text-[2.35rem] font-bold leading-tight tracking-tight text-[#30343b]">Setting up your learner space</h1>
          <p className="mt-2 text-sm leading-6 text-[#626b78]">We’re creating your personal workspace. You can add your own courses and tasks whenever you’re ready.</p>

          <div className="mt-7 rounded-2xl border border-[#eee7da] bg-white/80 p-4">
            <div className="flex items-center gap-3">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${error ? "bg-red-50 text-red-600" : "bg-[#f3ead5] text-[#8b5e1b]"}`}>
                {error ? <span className="text-sm font-bold" aria-hidden="true">!</span> : <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#d8c79f] border-t-[#8b5e1b]" />}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#30343b]">{error ? "Setup paused" : "Preparing your dashboard"}</p>
                <p className="mt-0.5 text-xs text-slate-500">{error ? "Your account is safe. Try again to continue." : "This usually takes just a moment."}</p>
              </div>
              {!error && <Check className="ml-auto h-4 w-4 text-[#b98a2e]" aria-hidden="true" />}
            </div>
            {error ? (
              <div className="mt-4 border-t border-[#eee7da] pt-4">
                <p role="alert" className="text-sm leading-5 text-red-700">{error}</p>
                <button onClick={() => { setError(null); profileCheckStarted.current = false; setupStarted.current = false; setRetry((value) => value + 1); }}
                  className="mt-4 w-full rounded-xl bg-gradient-to-r from-[#b98a2e] to-[#8b5e1b] px-5 py-3 text-sm font-semibold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b98a2e] focus-visible:ring-offset-2">
                  Try again
                </button>
              </div>
            ) : (
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#f1ede5]" role="status" aria-live="polite" aria-label="Preparing your workspace">
                <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-[#d7b462] to-[#8b5e1b]" />
              </div>
            )}
          </div>
          <p className="mt-6 text-center text-xs text-slate-400">Your workspace starts private and ready for your own plans.</p>
        </div>
      </section>
    </main>
  );
}
