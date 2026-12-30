"use client";

import { useEffect, useState } from "react";
import { CheckCircle, GraduationCap } from "lucide-react";

const QUOTES = [
  {
    text: "Small steps today, a better tomorrow.",
    sub: "Stay organized, keep learning, and make your student life count.",
  },
  {
    text: "Your goals are closer than you think.",
    sub: "Focus on what matters, and the rest will follow.",
  },
  {
    text: "Make every day a little more productive.",
    sub: "Manage your time, build better habits, and create a student life that works for you.",
  },
  {
    text: "Whoever travels a path in search of knowledge, the path becomes easy.",
    sub: "Dedication opens doors that seemed closed.",
  },
];

export default function AuthBrandPanel({ steps, activeStep = 0 }: {
  steps?: string[];
  activeStep?: number;
}) {
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setQuoteIndex(index => (index + 1) % QUOTES.length);
        setVisible(true);
      }, 400);
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const quote = QUOTES[quoteIndex];

  const selectQuote = (index: number) => {
    setVisible(false);
    setTimeout(() => {
      setQuoteIndex(index);
      setVisible(true);
    }, 400);
  };

  return (
    <aside
      className="hidden lg:flex lg:w-[42%] flex-col justify-between p-12 xl:p-14 relative overflow-hidden paper-login-hero"
      style={{ background: "linear-gradient(160deg, rgba(249,242,228,1) 0%, rgba(242,232,214,1) 50%, rgba(238,227,207,1) 100%)" }}
    >
      <div className="relative z-10 flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl flex items-center justify-center border border-[rgba(156,131,91,0.25)] rotate-[-3deg]"
          style={{ background: "rgba(201,168,76,0.16)" }}>
          <GraduationCap className="w-5 h-5" style={{ color: "#8b5e1b" }} />
        </div>
        <div>
          <p className="text-[#30343b] font-bold text-[19px] leading-none tracking-tight handwritten">UniLife</p>
          <p className="text-[11px] mt-0.5" style={{ color: "rgba(48,52,59,0.68)" }}>Student Portal</p>
        </div>
      </div>

      <div className="relative z-10">
        <div className="flex items-center gap-3 mb-5">
          <div className="h-px w-8" style={{ background: "#b98a2e" }} />
          <div className="w-1.5 h-1.5 rounded-full" style={{ background: "#b98a2e" }} />
        </div>

        <div className="transition-all duration-400" style={{ opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(8px)" }}>
          <blockquote className="text-[30px] font-bold leading-[1.18] mb-3 tracking-tight handwritten text-[#30343b]">
            “{quote.text}”
          </blockquote>
          <p className="text-[14px] text-[rgba(48,52,59,0.64)]">{quote.sub}</p>
        </div>

        <div className="flex gap-1.5 mt-6" aria-label="Choose a quote">
          {QUOTES.map((item, index) => (
            <button
              key={item.text}
              type="button"
              aria-label={`Show quote ${index + 1}`}
              aria-current={index === quoteIndex}
              onClick={() => selectQuote(index)}
              className="rounded-full transition-all duration-300"
              style={{
                width: index === quoteIndex ? 20 : 6,
                height: 6,
                background: index === quoteIndex ? "#b98a2e" : "rgba(201,168,76,0.25)",
              }}
            />
          ))}
        </div>

        {steps && steps.length > 0 && (
          <div className="flex flex-col gap-4 mt-9">
            {steps.map((label, index) => (
              <div key={label} className="flex items-center gap-3">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                  style={{
                    background: index < activeStep ? "#b98a2e" : index === activeStep ? "#fffdf7" : "rgba(48,52,59,0.08)",
                    color: index < activeStep ? "#fffdf7" : "#30343b",
                  }}
                >
                  {index < activeStep ? <CheckCircle size={14} /> : index + 1}
                </div>
                <span className="text-sm font-medium" style={{ color: index === activeStep ? "#30343b" : "rgba(48,52,59,0.48)" }}>
                  {label}
                </span>
                {index === activeStep && <div className="ml-auto w-1.5 h-1.5 rounded-full" style={{ background: "#b98a2e" }} />}
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="relative z-10 text-[11px]" style={{ color: "rgba(48,52,59,0.42)" }}>
        Built for students, by students.
      </p>
    </aside>
  );
}
