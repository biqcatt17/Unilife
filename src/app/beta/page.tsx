"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { summarizeProductFunnel, type FunnelEvent } from "@/lib/product-funnel";

const STORAGE_KEY = "unilife_beta_events";

export default function BetaDashboardPage() {
  const [events, setEvents] = useState<FunnelEvent[]>([]);

  useEffect(() => {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      setEvents([]);
      return;
    }

    try {
      const parsed = JSON.parse(raw) as FunnelEvent[];
      setEvents(Array.isArray(parsed) ? parsed : []);
    } catch {
      setEvents([]);
    }
  }, []);

  const summary = summarizeProductFunnel(events);

  return (
    <main className="min-h-screen bg-[#faf8f1] px-4 py-10 text-slate-800">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8b5e1b]">Beta metrics</p>
            <h1 className="mt-2 text-4xl font-bold text-slate-900">Activation funnel</h1>
          </div>
          <Link href="/dashboard" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Back to dashboard
          </Link>
        </div>

        {events.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-lg font-semibold text-slate-700">No beta events yet</p>
            <p className="mt-2 text-sm text-slate-500">Use the app for a bit and trigger the onboarding/focus flow to populate this funnel.</p>
          </div>
        ) : (
          <>
            <div className="mb-6 grid gap-4 md:grid-cols-5">
              {summary.steps.map((step) => (
                <div key={step.key} className="rounded-2xl border border-[#eadfc1] bg-[#fffaf0] p-4 shadow-sm">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[#8b5e1b]">{step.label}</p>
                  <p className="mt-3 text-3xl font-bold text-slate-900">{step.count}</p>
                  <p className="mt-1 text-xs text-slate-500">{step.conversion}% from previous step</p>
                </div>
              ))}
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-xl font-semibold text-slate-900">Event stream</h2>
              <div className="space-y-3">
                {events.slice().reverse().slice(0, 12).map((event, index) => {
                  const payloadLabel = typeof event.payload?.route === "string"
                    ? event.payload.route
                    : typeof event.payload?.mode === "string"
                      ? event.payload.mode
                      : "event";

                  return (
                    <div key={`${event.event}-${event.timestamp}-${index}`} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                      <div>
                        <p className="font-medium text-slate-800">{event.event}</p>
                        <p className="text-xs text-slate-500">{new Date(event.timestamp).toLocaleString()}</p>
                      </div>
                      <div className="text-right text-xs text-slate-500">
                        <p>{payloadLabel}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
