"use client";

import { useState } from "react";
import { signInWithEmailAndPassword, signInWithPopup, sendPasswordResetEmail } from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";
import { getUserProfile } from "@/lib/firestore";
import { trackProductEvent } from "@/lib/product-analytics";
import { useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { Check, Eye, EyeOff, GraduationCap } from "lucide-react";
import AuthBrandPanel from "@/components/auth/AuthBrandPanel";

const GOOGLE_SVG = (
  <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
);

export default function LoginPage() {
  const router = useRouter();
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [showPw,   setShowPw]   = useState(false);
  const [loading,   setLoading]   = useState(false);
  const [gLoading,  setGLoading]  = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const getNextPath = () => {
    const next = new URLSearchParams(window.location.search).get("next");
    return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  };
  const handleLogin = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email || !password) return toast.error("Please fill in all fields");
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      let profile;
      try {
        profile = await getUserProfile(userCredential.user.uid);
      } catch {
        toast.error("You’re signed in, but your account could not be loaded. Please try again.");
        return;
      }

      if (!profile) {
        router.replace("/auth/register?resume=1");
        return;
      }

      trackProductEvent("user_login_success", {
        route: profile.onboardingComplete === false ? "/auth/onboarding" : "/dashboard",
        onboardingComplete: Boolean(profile.onboardingComplete),
      });
      router.push(profile.onboardingComplete === false ? "/auth/onboarding" : getNextPath() ?? "/dashboard");
    } catch (error) {
      const code = (error as { code?: string }).code;
      toast.error(code === "auth/invalid-credential" || code === "auth/user-not-found" || code === "auth/wrong-password"
        ? "Incorrect email or password"
        : "Sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) return toast.error("Enter your email above first");
    try {
      await sendPasswordResetEmail(auth, email);
      setResetSent(true);
      toast.success("Reset link sent — check your inbox");
    } catch {
      toast.error("Couldn't send reset email. Check the address.");
    }
  };

  const handleGoogle = async () => {
    setGLoading(true);
    try {
      const result  = await signInWithPopup(auth, googleProvider);
      const profile = await getUserProfile(result.user.uid);

      if (!profile) {
        // Finish registration and record Terms acceptance for new Google accounts.
        trackProductEvent("google_signup_started", { route: "/auth/register?provider=google" });
        router.push("/auth/register?provider=google");
        return;
      }

      trackProductEvent("user_login_success", {
        route: profile.onboardingComplete === false ? "/auth/onboarding" : "/dashboard",
        onboardingComplete: Boolean(profile.onboardingComplete),
      });
      router.push(profile.onboardingComplete === false ? "/auth/onboarding" : getNextPath() ?? "/dashboard");
    } catch {
      toast.error("Google sign-in failed. Try again.");
    } finally {
      setGLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex font-sans bg-[#faf8f1]">
      <AuthBrandPanel />

      {/* ── Right panel ─────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center p-5 sm:p-10 lg:p-12" style={{ background: "rgba(250,248,241,0.9)" }}>
        <div className="w-full max-w-[440px] rounded-[28px] border border-[#e9e1d2] bg-[#fffdf7] p-6 shadow-[0_24px_70px_rgba(74,57,29,0.08)] sm:p-9">

          {/* Mobile logo */}
          <div className="flex items-center gap-2.5 mb-8 lg:hidden">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border"
              style={{ background: "linear-gradient(135deg, #d7b462, #c18d2a)", borderColor: "rgba(156,131,91,0.25)" }}>
              <GraduationCap className="w-5 h-5 text-[#fffaf0]" />
            </div>
            <span className="font-bold text-[#30343b] text-xl tracking-tight handwritten">UniLife</span>
          </div>

          {/* Heading */}
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8b5e1b] mb-2">Your university, in balance</p>
          <h1 className="text-[2.65rem] leading-[1.05] text-[#30343b] mb-2 tracking-tight handwritten">Welcome back</h1>
          <p className="text-[#5c6470] text-sm mb-8">Sign in to continue your journey.</p>

          {/* Google */}
          <button
            onClick={handleGoogle} disabled={gLoading}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-[#30343b] bg-white border border-[rgba(48,52,59,0.16)] hover:bg-[#fffaf0] transition-colors mb-5 disabled:opacity-50"
          >
            {gLoading
              ? <span className="w-4 h-4 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
              : GOOGLE_SVG}
            Continue with Google
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 h-px bg-[rgba(48,52,59,0.12)]" />
            <span className="text-[11px] text-[#5c6470] font-medium tracking-wide">OR</span>
            <div className="flex-1 h-px bg-[rgba(48,52,59,0.12)]" />
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            {/* Email field */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="login-email" className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Email</label>
              <input
                id="login-email" autoComplete="email" required
                type="email" placeholder="you@university.edu"
                value={email} onChange={e => setEmail(e.target.value)}
                className="paper-input w-full px-4 py-3 text-sm text-slate-800 placeholder:text-slate-300"
              />
            </div>

            {/* Password field */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="login-password" className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Password</label>
              <div className="relative">
                <input
                  id="login-password" autoComplete="current-password" required
                  type={showPw ? "text" : "password"} placeholder="••••••••"
                  value={password} onChange={e => setPassword(e.target.value)}
                  className="paper-input w-full px-4 py-3 pr-11 text-sm text-slate-800 placeholder:text-slate-300"
                />
                <button type="button" onClick={() => setShowPw(v => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500 transition-colors">
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Forgot password */}
            <div className="flex justify-end -mt-1">
              {resetSent ? (
                  <span className="inline-flex items-center gap-1 text-[12px] text-amber-700 font-medium"><Check size={14} aria-hidden="true" /> Reset link sent</span>
              ) : (
                <button type="button" onClick={handleForgotPassword}
                  className="text-[12px] font-medium transition-colors hover:underline"
                  style={{ color: "#b98a2e" }}>
                  Forgot password?
                </button>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit" disabled={loading}
              className="mt-1 w-full py-3 rounded-xl text-sm font-semibold text-white transition-all duration-200 disabled:opacity-60 hover:brightness-110 active:scale-[0.98]"
              style={{ background: "linear-gradient(135deg, #b98a2e, #8b5e1b)" }}
            >
              {loading
                ? <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Signing in…
                  </span>
                : "Sign In"}
            </button>
          </form>

          <p className="text-center text-[13px] text-slate-400 mt-8">
            Don&apos;t have an account?{" "}
            <Link href="/auth/register" className="font-semibold hover:underline" style={{ color: "#b98a2e" }}>
              Create one free
            </Link>
          </p>
          <p className="mt-5 text-center text-xs text-slate-400">
            <Link href="/terms" className="hover:text-[#8b5e1b] hover:underline">Terms</Link>
            <span className="mx-2">·</span>
            <Link href="/privacy" className="hover:text-[#8b5e1b] hover:underline">Privacy</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
