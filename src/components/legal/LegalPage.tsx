import Link from "next/link";
import { GraduationCap } from "lucide-react";

export default function LegalPage({ title, updated, version, children }: {
  title: string;
  updated: string;
  version: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#faf8f1] px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <header className="flex items-center justify-between gap-4 mb-8">
          <Link href="/auth/login" className="flex items-center gap-2.5 text-[#30343b]">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e7dbc1] bg-[#fffdf7] text-[#8b5e1b]">
              <GraduationCap size={19} />
            </span>
            <span className="handwritten text-xl font-bold">UniLife</span>
          </Link>
          <nav aria-label="Legal pages" className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 text-sm text-slate-600">
            <Link href="/terms" className="hover:text-[#8b5e1b]">Terms</Link>
            <Link href="/privacy" className="hover:text-[#8b5e1b]">Privacy</Link>
            <Link href="/refunds" className="hover:text-[#8b5e1b]">Refunds</Link>
            <Link href="/auth/login" className="hover:text-[#8b5e1b]">Sign in</Link>
          </nav>
        </header>

        <article className="paper-card bg-[#fffdf7] px-5 py-7 sm:px-10 sm:py-10">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#8b5e1b]">UniLife · {version}</p>
          <h1 className="mb-2 text-4xl leading-tight text-[#30343b] sm:text-5xl">{title}</h1>
          <p className="mb-8 text-sm text-slate-500">Last updated {updated}</p>
          <div className="legal-copy space-y-7 text-[15px] leading-7 text-[#41464d]">
            {children}
          </div>
          <footer className="mt-10 border-t border-[#e9e4d8] pt-5 text-sm text-slate-500">
            Questions? Email <a className="font-medium text-[#8b5e1b] underline underline-offset-2" href="mailto:unilife.support.admin@gmail.com">unilife.support.admin@gmail.com</a> or visit <a className="font-medium text-[#8b5e1b] underline underline-offset-2" href="https://unilife.live">unilife.live</a>.
          </footer>
        </article>
      </div>
    </main>
  );
}
