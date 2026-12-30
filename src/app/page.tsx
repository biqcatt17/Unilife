import Link from "next/link";
import {
  ArrowRight, BookOpen, CalendarDays, Check, Clock3, GraduationCap,
  NotebookPen, Sparkles,
} from "lucide-react";

export const metadata = {
  title: "UniLife — Your university, in balance",
  description: "A calmer way to organize your courses, study time, tasks, and everyday student life.",
};

const features = [
  {
    icon: CalendarDays,
    title: "See your week clearly",
    text: "Keep courses, deadlines, and campus events together in one place.",
  },
  {
    icon: Clock3,
    title: "Make time for focus",
    text: "Plan study sessions, build steady habits, and notice your progress.",
  },
  {
    icon: NotebookPen,
    title: "Keep life in view",
    text: "Track the notes, grades, and everyday details that matter to you.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#faf8f1] text-[#30343b]">
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <Link href="/" className="flex items-center gap-3" aria-label="UniLife home">
          <span className="flex h-10 w-10 -rotate-3 items-center justify-center rounded-2xl border border-[rgba(156,131,91,0.25)] bg-[rgba(201,168,76,0.16)]">
            <GraduationCap className="h-5 w-5 text-[#8b5e1b]" />
          </span>
          <span>
            <span className="handwritten block text-lg font-bold leading-none">UniLife</span>
            <span className="mt-1 block text-[10px] text-[#73716c]">Student Portal</span>
          </span>
        </Link>

        <nav className="flex items-center gap-3 sm:gap-7" aria-label="Main navigation">
          <Link href="#features" className="hidden text-sm font-medium text-[#62656a] transition hover:text-[#8b5e1b] sm:inline">What you can do</Link>
          <Link href="/auth/login" className="rounded-lg px-2 py-2 text-sm font-semibold text-[#45474b] transition hover:text-[#8b5e1b]">Sign in</Link>
          <Link href="/auth/register" className="rounded-xl bg-[#a87524] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#8b5e1b]">Get started</Link>
        </nav>
      </header>

      <section className="relative mx-auto grid min-h-[590px] w-full max-w-7xl items-center gap-14 px-5 pb-16 pt-10 sm:px-8 md:grid-cols-[1.05fr_0.95fr] md:pb-24 md:pt-16 lg:px-12">
        <div className="pointer-events-none absolute -left-40 top-10 h-[520px] w-[520px] rounded-full bg-[#ead8b3]/25 blur-3xl" />
        <div className="relative z-10 max-w-2xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#e7dcc7] bg-[#fffdf7]/80 px-3.5 py-2 text-xs font-semibold text-[#80602f]">
            <Sparkles className="h-3.5 w-3.5" />
            Made for the whole student experience
          </div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#8b5e1b]">Your university, in balance</p>
          <h1 className="max-w-xl text-5xl font-semibold leading-[1.06] tracking-tight text-[#30343b] sm:text-6xl lg:text-[4.5rem]">
            Make space for what matters.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-[#686b70] sm:text-lg sm:leading-8">
            Bring your courses, tasks, study sessions, and everyday plans into one thoughtful space—so you can stay on top of university and still make room to recharge.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/auth/register" className="group inline-flex items-center justify-center gap-2 rounded-xl bg-[#a87524] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(139,94,27,0.18)] transition hover:-translate-y-0.5 hover:bg-[#8b5e1b]">
              Create your account <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </Link>
            <Link href="/explore" className="inline-flex items-center justify-center rounded-xl border border-[#ded8cc] bg-[#fffdf7]/75 px-6 py-3.5 text-sm font-semibold text-[#51545a] transition hover:border-[#cbb78e] hover:bg-white">
              Explore the preview
            </Link>
          </div>
          <p className="mt-4 text-xs text-[#8a8984]">Already have an account? <Link href="/auth/login" className="font-semibold text-[#8b5e1b] hover:underline">Sign in</Link></p>
        </div>

        <div className="relative mx-auto w-full max-w-[470px] md:ml-auto">
          <div className="absolute -right-7 -top-8 h-28 w-28 rounded-full border border-dashed border-[#c9a85b]/50" />
          <div className="absolute -bottom-8 -left-8 h-32 w-32 rounded-full bg-[#e8d4ab]/35 blur-2xl" />
          <div className="relative rotate-[1deg] rounded-[28px] border border-[#e4dccd] bg-[#fffdf8] p-5 shadow-[0_24px_70px_rgba(65,56,39,0.12)] sm:p-7">
            <div className="flex items-start justify-between border-b border-[#eee9df] pb-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#a17a37]">A little more clarity</p>
                <h2 className="handwritten mt-1 text-3xl font-bold">Your week, at a glance</h2>
              </div>
              <div className="rounded-xl bg-[#f5efe1] p-2.5 text-[#9a6b23]"><CalendarDays className="h-5 w-5" /></div>
            </div>

            <div className="my-5 flex items-center gap-3 rounded-2xl bg-[#f8f5ed] p-4">
              <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-white text-[#856124] shadow-sm">
                <span className="text-[9px] font-bold uppercase tracking-wider">Mon</span><span className="text-base font-bold leading-none">12</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">A steady start</p>
                <p className="mt-0.5 text-xs text-[#85837d]">A plan that leaves room to breathe</p>
              </div>
              <span className="h-2 w-2 rounded-full bg-[#b98a2e]" />
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-xl border border-[#eee9df] p-3.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#edf0e9] text-[#64745a]"><BookOpen className="h-4 w-4" /></div>
                <div className="min-w-0 flex-1"><p className="text-sm font-semibold">Coursework</p><p className="text-xs text-[#8a8984]">Courses and upcoming tasks</p></div>
                <Check className="h-4 w-4 text-[#9a7b43]" />
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-[#eee9df] p-3.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f4ebd9] text-[#9a6b23]"><Clock3 className="h-4 w-4" /></div>
                <div className="min-w-0 flex-1"><p className="text-sm font-semibold">Focused study</p><p className="text-xs text-[#8a8984]">Small sessions add up</p></div>
                <span className="rounded-full bg-[#f8f3e8] px-2.5 py-1 text-[10px] font-semibold text-[#8b6a30]">Your pace</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-[#eee9df] p-3.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f3e9e3] text-[#9b6c53]"><NotebookPen className="h-4 w-4" /></div>
                <div className="min-w-0 flex-1"><p className="text-sm font-semibold">Personal space</p><p className="text-xs text-[#8a8984]">Notes, goals, and reflections</p></div>
                <span className="text-xs text-[#a87524]">For you</span>
              </div>
            </div>

            <p className="handwritten mt-5 text-center text-lg text-[#7a6849]">Progress over pressure.</p>
          </div>
          <div className="absolute -bottom-5 right-4 hidden items-center gap-2 rounded-2xl border border-[#e9e1d2] bg-[#fffdf8] px-4 py-3 shadow-lg sm:flex">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f5efe1] text-[#a87524]"><Check className="h-4 w-4" /></span>
            <span className="text-xs font-semibold text-[#575952]">Your plans, in one place</span>
          </div>
        </div>
      </section>

      <section id="features" className="border-y border-[#ece5d8] bg-[#f4efe4]/70 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8b5e1b]">A calmer way to keep up</p>
            <h2 className="handwritten mt-3 text-4xl font-bold tracking-tight sm:text-5xl">University has a lot going on.</h2>
            <p className="mt-4 text-sm leading-6 text-[#6d6d68] sm:text-base">UniLife brings the everyday pieces together, helping you make a plan that works for you.</p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {features.map(({ icon: Icon, title, text }) => (
              <article key={title} className="rounded-2xl border border-[#e9e2d6] bg-[#fffdf8] p-6 shadow-[0_8px_30px_rgba(65,56,39,0.04)]">
                <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f5efe1] text-[#9a6b23]"><Icon className="h-5 w-5" /></div>
                <h3 className="text-base font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#777771]">{text}</p>
              </article>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link href="/auth/register" className="inline-flex items-center gap-2 text-sm font-semibold text-[#8b5e1b] hover:underline">Start building your rhythm <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-5 py-7 text-xs text-[#85837d] sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
        <p>UniLife · Made for the whole student experience.</p>
        <div className="flex items-center gap-5">
          <Link href="/terms" className="hover:text-[#8b5e1b]">Terms</Link>
          <Link href="/privacy" className="hover:text-[#8b5e1b]">Privacy</Link>
          <Link href="/auth/login" className="hover:text-[#8b5e1b]">Sign in</Link>
        </div>
      </footer>
    </main>
  );
}
