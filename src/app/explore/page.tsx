import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, GraduationCap } from "lucide-react";
import ExplorePreview from "@/components/public/ExplorePreview";

export const metadata: Metadata = {
  title: "Explore UniLife",
  description: "Take a quick look at the courses, plans, and study tools in UniLife.",
};

export default function ExplorePage() {
  return (
    <main className="min-h-screen bg-[#faf8f1] text-[#30343b]">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <Link href="/" className="flex items-center gap-3" aria-label="UniLife home">
          <span className="flex h-10 w-10 -rotate-3 items-center justify-center rounded-2xl border border-[rgba(156,131,91,0.25)] bg-[rgba(201,168,76,0.16)]">
            <GraduationCap className="h-5 w-5 text-[#8b5e1b]" />
          </span>
          <span>
            <span className="handwritten block text-lg font-bold leading-none">UniLife</span>
            <span className="mt-1 block text-[10px] text-[#73716c]">Student Portal</span>
          </span>
        </Link>
        <Link href="/auth/login" className="text-sm font-semibold text-[#686b70] hover:text-[#8b5e1b]">Sign in</Link>
      </header>

      <section className="mx-auto max-w-7xl px-5 pb-16 pt-6 sm:px-8 sm:pt-10 lg:px-12">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-[#777771] hover:text-[#8b5e1b]"><ArrowLeft className="h-4 w-4" /> Back to home</Link>
        <div className="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8b5e1b]">Take a look around</p>
            <h1 className="handwritten mt-3 text-5xl font-bold leading-tight tracking-tight sm:text-6xl">A feel for UniLife.</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-[#686b70]">Explore a few of the ways UniLife can help you bring study, plans, and everyday student life together.</p>
          </div>
          <div className="max-w-xs rounded-xl border border-[#e7dcc7] bg-[#fffdf7] px-4 py-3 text-xs leading-5 text-[#777771]">
            <span className="font-semibold text-[#80602f]">Preview mode.</span> The information below is sample content. Your own courses and plans stay private to your account.
          </div>
        </div>

        <ExplorePreview />

        <div className="mt-9 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#e7dcc7] bg-[#f4efe4] p-6 sm:flex-row sm:px-8">
          <div>
            <h2 className="handwritten text-2xl font-bold">Ready to make it yours?</h2>
            <p className="mt-1 text-sm text-[#777771]">Create an account to add your own courses, tasks, and study plans.</p>
          </div>
          <Link href="/auth/register" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#a87524] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#8b5e1b]">Create your account <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-col gap-3 border-t border-[#ece5d8] px-5 py-6 text-xs text-[#85837d] sm:flex-row sm:justify-between sm:px-8 lg:px-12">
        <span>UniLife · Your university, in balance.</span>
        <div className="flex gap-5"><Link href="/terms" className="hover:text-[#8b5e1b]">Terms</Link><Link href="/privacy" className="hover:text-[#8b5e1b]">Privacy</Link></div>
      </footer>
    </main>
  );
}
