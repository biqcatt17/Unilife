"use client";

/**
 * Branded skeleton loaders matching the UniLife paper/gold aesthetic.
 * Use these instead of bare gray boxes so loading states read as "designed".
 */
export function Skeleton({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div
      aria-hidden
      className={`rounded-xl bg-[#ece7db] ${className}`}
      style={{ animation: "unilife-shimmer 1.4s ease-in-out infinite", ...style }}
    />
  );
}

/** Metric-style skeleton matching StatCard proportions. */
export function StatSkeleton() {
  return (
    <div className="paper-card p-4 card-lift">
      <div className="flex items-center justify-between mb-3">
        <Skeleton className="h-8 w-8 rounded-lg" />
        <Skeleton className="h-3 w-3 rounded-full" />
      </div>
      <Skeleton className="h-7 w-16 mb-1.5" />
      <Skeleton className="h-3 w-24" />
    </div>
  );
}

/** Row-list skeleton matching the dashboard card lists. */
export function RowsSkeleton({ rows = 3, className = "h-10" }: { rows?: number; className?: string }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={className} style={{ width: `${100 - i * 7}%` }} />
      ))}
    </div>
  );
}

/** Premium insights card skeleton — mirrors the Weekly Insights layout. */
export function InsightsSkeleton() {
  return (
    <div className="mb-6 paper-card rounded-3xl p-4 md:p-5 border border-[#eadfc1] bg-[linear-gradient(135deg,#fffaf0_0%,#fdf4e0_100%)]">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-8 rounded-xl" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-12 rounded-full" />
        </div>
        <Skeleton className="h-6 w-28 rounded-full" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-2xl bg-white/90 border border-[#eee5d7] p-3">
            <Skeleton className="h-2.5 w-14 mb-2" />
            <Skeleton className="h-6 w-12 mb-1.5" />
            <Skeleton className="h-2.5 w-20" />
          </div>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
      </div>
    </div>
  );
}

/** Planner block skeleton — mirrors study-plan block cards. */
export function PlanBlockSkeleton() {
  return (
    <div className="rounded-2xl border border-[#eee7dc] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <Skeleton className="h-2.5 w-40 mb-2" />
          <Skeleton className="h-4 w-3/4 mb-1.5" />
          <Skeleton className="h-2.5 w-1/2" />
        </div>
        <Skeleton className="h-5 w-14 rounded-full" />
      </div>
    </div>
  );
}

/** Deck/card grid skeleton for flashcards. */
export function DeckSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="rounded-2xl border border-[#eee7dc] p-4">
          <Skeleton className="h-4 w-3/4 mb-2" />
          <Skeleton className="h-2.5 w-1/2 mb-4" />
          <Skeleton className="h-8 w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}
