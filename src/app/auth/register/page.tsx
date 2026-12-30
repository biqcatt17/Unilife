"use client";

import { useEffect, useState } from "react";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { getUserProfile } from "@/lib/firestore";
import { useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { GraduationCap, ArrowLeft, ArrowRight, CheckCircle, Eye, EyeOff } from "lucide-react";
import AuthBrandPanel from "@/components/auth/AuthBrandPanel";

const STEPS = ["Your Info", "Password"];

const GOOGLE_SVG = (
  <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
);

// ── Shared field component ────────────────────────────────────
function Field({
  label, type = "text", placeholder, value, onChange, suffix, autoFocus,
}: {
  label: string; type?: string; placeholder?: string;
  value: string; onChange: (v: string) => void;
  suffix?: React.ReactNode; autoFocus?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{label}</label>
      <div className="relative">
        <input
          type={type} placeholder={placeholder} value={value} autoFocus={autoFocus}
          onChange={e => onChange(e.target.value)}
          className="paper-input w-full px-4 py-3 text-sm text-slate-800 placeholder:text-slate-300"
          style={{ paddingRight: suffix ? "2.75rem" : undefined }}
        />
        {suffix && (
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2">{suffix}</div>
        )}
      </div>
    </div>
  );
}

export default function RegisterPage() {
  const router = useRouter();

  const [step,     setStep]     = useState(0);
  const [googleSetup, setGoogleSetup] = useState(false);
  const [resumeSetup, setResumeSetup] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [gLoading, setGLoading] = useState(false);
  const [showPw,   setShowPw]   = useState(false);
  const [showCPw,  setShowCPw]  = useState(false);
  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", password: "", confirm: "",
    username: "",
    university: "", major: "",
  });
  const setupOnly = googleSetup || resumeSetup;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isGoogleSetup = params.get("provider") === "google";
    const isResumeSetup = params.get("resume") === "1";
    if (!isGoogleSetup && !isResumeSetup) return;
    const signedInUser = auth.currentUser;
    if (!signedInUser) return;
    const timer = window.setTimeout(() => {
      setGoogleSetup(isGoogleSetup);
      setResumeSetup(isResumeSetup);
      setForm(previous => ({
        ...previous,
        firstName: signedInUser.displayName?.trim().split(/\s+/)[0] || "",
        lastName: signedInUser.displayName?.trim().split(/\s+/).slice(1).join(" ") || "",
        email: signedInUser.email || "",
        username: (signedInUser.email?.split("@")[0] || "student").replace(/[^a-zA-Z0-9._-]/g, "").toLowerCase() || "student",
      }));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const set = (k: string) => (v: string) => setForm(p => ({ ...p, [k]: v }));

  const pwStrength = form.password.length === 0 ? 0
    : form.password.length < 6  ? 1
    : form.password.length < 10 ? 2
    : 3;
  const pwLabels = ["", "Too short", "Good", "Strong"];
  const pwColors = ["", "#ef4444", "#f59e0b", "#22c55e"];

  const validate = () => {
    if (step === 0) {
      if (!form.firstName.trim() || !form.lastName.trim()) { toast.error("First and last name are required"); return false; }
      if (!form.username.trim())            { toast.error("Username is required"); return false; }
      if (!/^[a-zA-Z0-9._-]{3,20}$/.test(form.username.trim().replace(/^@/, ""))) {
        toast.error("Username must be 3–20 characters using letters, numbers, dots, underscores, or hyphens");
        return false;
      }
      if (!googleSetup && !resumeSetup && !form.email.trim()) { toast.error("Email is required"); return false; }
      if (!googleSetup && !resumeSetup && !/\S+@\S+\.\S+/.test(form.email)) { toast.error("Enter a valid email"); return false; }
      if (form.major.trim().length > 120) { toast.error("Major must be 120 characters or fewer"); return false; }
      if (!termsAccepted) { toast.error("Please agree to the Terms of Service to continue"); return false; }
    }
    if (!googleSetup && !resumeSetup && step === 1) {
      if (!form.password)                   { toast.error("Password is required"); return false; }
      if (form.password.length < 6)         { toast.error("Password must be at least 6 characters"); return false; }
      if (form.password !== form.confirm)   { toast.error("Passwords do not match"); return false; }
    }
    return true;
  };

  const next = () => { if (validate()) setStep(s => s + 1); };
  const back = () => setStep(s => s - 1);

  const handleRegister = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      let currentUser = auth.currentUser;
      if (setupOnly && !currentUser) throw new Error("Your sign-in expired. Please sign in again.");
      if (!googleSetup && currentUser?.email?.toLowerCase() !== form.email.trim().toLowerCase()) {
        currentUser = (await createUserWithEmailAndPassword(auth, form.email.trim(), form.password)).user;
      }
      if (!currentUser) throw new Error("Account session is missing");
      if (!googleSetup && !resumeSetup) {
        await updateProfile(currentUser, { displayName: `${form.firstName.trim()} ${form.lastName.trim()}` });
      }

      const token = await currentUser.getIdToken();
      const response = await fetch("/api/registration", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          username: form.username.trim(),
          university: form.university.trim(),
          major: form.major.trim(),
          termsAccepted,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Could not finish account setup. Please try again.");
      }

      toast.success("Welcome to UniLife!");
      router.push(result.onboardingComplete ? "/dashboard" : "/auth/onboarding");
    } catch (err: unknown) {
      if (err instanceof Error && "code" in err && err.code === "auth/email-already-in-use") toast.error("Email already registered");
      else toast.error(err instanceof Error ? err.message : "Registration failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setGLoading(true);
    try {
      const { signInWithPopup } = await import("firebase/auth");
      const { googleProvider }  = await import("@/lib/firebase");
      const result  = await signInWithPopup(auth, googleProvider);
      const profile = await getUserProfile(result.user.uid);
      if (profile) {
        router.push(profile.onboardingComplete === false ? "/auth/onboarding" : "/dashboard");
      } else {
        setGoogleSetup(true);
        setStep(0);
        setForm(previous => ({
          ...previous,
          firstName: result.user.displayName?.trim().split(/\s+/)[0] || "",
          lastName: result.user.displayName?.trim().split(/\s+/).slice(1).join(" ") || "",
          email: result.user.email || "",
          username: (result.user.email?.split("@")[0] || "student").replace(/[^a-zA-Z0-9._-]/g, "").toLowerCase() || "student",
        }));
      }
    } catch {
      toast.error("Google sign-in failed. Try again.");
    } finally {
      setGLoading(false);
    }
  };

  // ── Step headings ─────────────────────────────────────────
  const headings = [
    { title: "Start your journey",      sub: "Create your free UniLife account" },
    { title: "Secure your account",     sub: "Choose a strong password"         },
  ];
  const steps = setupOnly ? ["Account details"] : STEPS;

  return (
    <div className="min-h-screen flex font-sans bg-[#faf8f1]">
      <AuthBrandPanel steps={steps} activeStep={step} />

      {/* ── Right panel ─────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center p-5 sm:p-10 lg:p-12 overflow-y-auto" style={{ background: "rgba(250,248,241,0.9)" }}>
        <div className="w-full max-w-[460px] rounded-[28px] border border-[#e9e1d2] bg-[#fffdf7] p-6 shadow-[0_24px_70px_rgba(74,57,29,0.08)] sm:p-9">

          {/* Mobile logo */}
          <div className="flex items-center gap-2.5 mb-8 lg:hidden">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border"
              style={{ background: "linear-gradient(135deg, #d7b462, #c18d2a)", borderColor: "rgba(156,131,91,0.25)" }}>
              <GraduationCap className="w-5 h-5 text-[#fffaf0]" />
            </div>
            <span className="font-bold text-[#30343b] text-xl tracking-tight handwritten">UniLife</span>
          </div>

          {/* Mobile step dots */}
          <div className="flex items-center gap-2 mb-7 lg:hidden">
            {steps.map((_, i) => (
              <div key={i} className="h-1.5 rounded-full transition-all duration-300"
                style={{
                  width:      i === step ? 24 : 8,
                  background: i < step ? "#b98a2e" : i === step ? "#30343b" : "#e2e8f0",
                }} />
            ))}
          </div>

          {/* Desktop progress bar */}
          <div className="hidden lg:flex items-center gap-3 mb-8">
            <div className="flex-1 h-1 rounded-full overflow-hidden bg-slate-200">
              <div className="h-full rounded-full transition-all duration-500"
                style={{ width: `${((step + 1) / steps.length) * 100}%`, background: "#b98a2e" }} />
            </div>
            <span className="text-[11px] font-semibold text-[#5c6470] shrink-0 uppercase tracking-wider">
              {step + 1} / {steps.length}
            </span>
          </div>

          {/* Heading */}
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8b5e1b] mb-2">Join UniLife</p>
          <h1 className="text-[2.55rem] leading-[1.05] font-bold handwritten text-[#30343b] mb-2 tracking-tight">{setupOnly ? "Finish your account" : headings[step].title}</h1>
          <p className="text-[#5c6470] text-sm mb-7">{setupOnly ? "Complete your learner profile and agree to the Terms." : headings[step].sub}</p>

          {/* Google — step 0 only */}
          {step === 0 && !setupOnly && (
            <>
              <button onClick={handleGoogle} disabled={gLoading}
                className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-[#30343b] bg-white border border-[rgba(48,52,59,0.16)] hover:bg-[#fffaf0] transition-colors mb-5 disabled:opacity-50">
                {gLoading
                  ? <span className="w-4 h-4 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
                  : GOOGLE_SVG}
                Continue with Google
              </button>
              <div className="flex items-center gap-3 mb-6">
                <div className="flex-1 h-px bg-[rgba(48,52,59,0.12)]" />
                <span className="text-[11px] text-[#5c6470] font-medium tracking-wide">OR</span>
                <div className="flex-1 h-px bg-[rgba(48,52,59,0.12)]" />
              </div>
            </>
          )}

          {/* ── Step content ─────────────────────────────── */}
          <div key={step} className="animate-in fade-in slide-in-from-right-3 duration-200">

            {/* STEP 0 — Info */}
            {step === 0 && (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="First name *" placeholder="e.g. Sok"
                    value={form.firstName} onChange={set("firstName")} autoFocus />
                  <Field label="Surname *" placeholder="e.g. Dara"
                    value={form.lastName} onChange={set("lastName")} />
                </div>
                {!setupOnly && <Field label="Email *" type="email" placeholder="you@example.com"
                  value={form.email} onChange={set("email")} />
                }
                {setupOnly && <p className="text-xs text-slate-500">{googleSetup ? "Google account:" : "Signed-in account:"} {form.email}</p>}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Username *</label>
                  <input
                    type="text"
                    placeholder="e.g. sokdara"
                    value={form.username}
                    onChange={e => setForm(p => ({ ...p, username: e.target.value.replace(/\s/g, "") }))}
                    className="paper-input w-full px-4 py-3 text-sm text-slate-800 placeholder:text-slate-300"
                  />
                  <p className="text-[11px] text-slate-400 -mt-0.5">Used to identify your account</p>
                </div>
                <Field label="University (optional)" placeholder="Your university or college"
                  value={form.university} onChange={set("university")} />
                <Field label="Major (optional)" placeholder="e.g. Computer Science"
                  value={form.major} onChange={set("major")} />
              </div>
            )}

            {/* STEP 1 — Password */}
            {step === 1 && (
              <div className="flex flex-col gap-4">
                <Field label="Password *" type={showPw ? "text" : "password"}
                  placeholder="At least 6 characters"
                  value={form.password} onChange={set("password")} autoFocus
                  suffix={
                    <button type="button" onClick={() => setShowPw(v => !v)}
                      className="text-slate-300 hover:text-slate-500 transition-colors">
                      {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  }
                />
                {/* Strength bar */}
                {form.password && (
                  <div className="flex items-center gap-2 -mt-1">
                    <div className="flex gap-1 flex-1">
                      {[1,2,3].map(lvl => (
                        <div key={lvl} className="h-1 flex-1 rounded-full transition-all duration-300"
                          style={{ background: pwStrength >= lvl ? pwColors[pwStrength] : "#e2e8f0" }} />
                      ))}
                    </div>
                    <span className="text-[11px] font-medium" style={{ color: pwColors[pwStrength] }}>
                      {pwLabels[pwStrength]}
                    </span>
                  </div>
                )}
                <Field label="Confirm Password *" type={showCPw ? "text" : "password"}
                  placeholder="Repeat your password"
                  value={form.confirm} onChange={set("confirm")}
                  suffix={
                    <button type="button" onClick={() => setShowCPw(v => !v)}
                      className="text-slate-300 hover:text-slate-500 transition-colors">
                      {showCPw ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  }
                />
                {/* Match indicator */}
                {form.confirm && (
                  <div className="flex items-center gap-1.5 -mt-1">
                    <CheckCircle size={13} className={form.password === form.confirm ? "text-green-500" : "text-red-400"} />
                    <span className={`text-[11px] font-medium ${form.password === form.confirm ? "text-green-600" : "text-red-400"}`}>
                      {form.password === form.confirm ? "Passwords match" : "Passwords do not match"}
                    </span>
                  </div>
                )}
              </div>
            )}

          </div>

          {step === 0 && (
            <div className="mt-5 rounded-xl border border-[rgba(48,52,59,0.12)] bg-[#fffaf0] p-3.5">
              <label className="flex items-start gap-2.5 text-sm text-[#49515d]">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={event => setTermsAccepted(event.target.checked)}
                  className="mt-0.5 accent-[#8b5e1b]"
                />
                <span>
                  I agree to the <Link href="/terms" target="_blank" className="font-semibold text-[#8b5e1b] underline underline-offset-2">Terms of Service</Link>.
                  <span className="block mt-1 text-xs text-slate-500">
                    <Link href="/privacy" target="_blank" className="font-semibold text-[#8b5e1b] underline underline-offset-2">Privacy Policy</Link> explains how your information is handled.
                  </span>
                </span>
              </label>
            </div>
          )}

          {/* ── Navigation ───────────────────────────────────── */}
          <div className="flex gap-3 mt-8">
            {step > 0 && (
              <button onClick={back}
                className="flex items-center gap-2 px-4 py-3 rounded-2xl border border-[rgba(48,52,59,0.12)] bg-white text-sm font-medium text-[#49515d] hover:bg-[#f6f0e7] hover:border-[rgba(48,52,59,0.18)] transition-all">
                <ArrowLeft size={15} />
              </button>
            )}
            <div className="flex-1">
              {step < steps.length - 1 ? (
                <button onClick={next}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-semibold text-[#fffaf0] transition-all hover:brightness-110 active:scale-[0.98]"
                  style={{ background: "linear-gradient(135deg, #b98a2e, #8b5e1b)" }}>
                  Continue <ArrowRight size={15} />
                </button>
              ) : (
                <button onClick={handleRegister} disabled={loading}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-semibold text-[#fffaf0] transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
                  style={{ background: "linear-gradient(135deg, #b98a2e, #8b5e1b)" }}>
                  {loading
                    ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Creating account…</>
                    : setupOnly ? "Finish Account Setup" : "Create Learner Account"}
                </button>
              )}
            </div>
          </div>

          <p className="text-center text-[13px] text-[#5c6470] mt-6">
            Already have an account?{" "}
            <Link href="/auth/login" className="font-semibold hover:underline" style={{ color: "#8b5e1b" }}>
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
