"use client";

import { Share2 } from "lucide-react";

export type InsightsData = {
  focusScore: number;
  study: { totalHours: number; activeDays: number };
  tasks: { overdue: number; completedThisWeek: number };
  attendanceRate: number | null;
  avgGrade: number | null;
  spending: { totalUSD: number; topCategory: string | null; topCategoryUSD: number | null };
  bestDay: { date: string; hours: number } | null;
  history?: { weekId: string; score: number }[];
  tips: string[];
};

/**
 * Renders the weekly insights as a standalone branded report that can be
 * downloaded as a self-contained HTML file — opens in any browser, prints
 * cleanly to PDF, and screenshots well for sharing.
 */
export function shareableReportHtml(data: InsightsData, opts: { firstName: string; weekStart: string; weekEnd: string }): string {
  const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const period = `${fmt(opts.weekStart)} – ${fmt(opts.weekEnd)}, ${new Date().getFullYear()}`;
  const score = data.focusScore;
  const scoreColor = score >= 80 ? "#718166" : score >= 60 ? "#b98a2e" : "#b65342";

  const stat = (label: string, value: string, sub: string) =>
    `<div class="stat"><p class="label">${label}</p><p class="value">${value}</p><p class="sub">${sub}</p></div>`;

  const tips = data.tips.slice(0, 3).map(t => `<li><span class="star">✦</span>${t}</li>`).join("");

  const history = data.history ?? [];
  let sparkline = "";
  if (history.length >= 2) {
    const w = 220, h = 40;
    const scores = history.map(h2 => h2.score);
    const min = Math.min(...scores, 0), max = Math.max(...scores, 100);
    const points = scores.map((s, i) =>
      `${(i / (scores.length - 1)) * (w - 8) + 4},${h - 4 - ((s - min) / (max - min || 1)) * (h - 8)}`
    ).join(" ");
    sparkline = `<svg width="${w}" height="${h}" style="margin-top:8px"><polyline points="${points}" fill="none" stroke="#a87524" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>UniLife Weekly Report — ${period}</title>
<style>
  @page { margin: 16mm; }
  body { margin:0; font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background:linear-gradient(160deg,#faf8f1 0%,#f3eee2 100%); color:#30343b; }
  .card { max-width:520px; margin:32px auto; background:#fffdf7; border:1px solid #eadfc1;
    border-radius:24px; padding:36px 32px; box-shadow:0 12px 40px rgba(60,50,20,0.10); }
  .brand { display:flex; align-items:center; gap:10px; margin-bottom:6px; }
  .brand-badge { width:36px; height:36px; border-radius:12px; display:flex; align-items:center; justify-content:center;
    background:linear-gradient(135deg,#b98a2e,#8b5e1b); color:#fffdf7; font-size:17px; }
  .brand-name { font-weight:800; letter-spacing:-0.02em; }
  .plus-tag { margin-left:auto; background:#a87524; color:#fff; font-size:10px; font-weight:700;
    letter-spacing:0.08em; padding:3px 10px; border-radius:999px; }
  .period { color:#8a8378; font-size:12px; letter-spacing:0.14em; text-transform:uppercase; margin-bottom:24px; }
  .score-row { display:flex; align-items:baseline; gap:12px; margin-bottom:6px; }
  .score { font-size:56px; font-weight:800; line-height:1; color:${scoreColor}; }
  .score-label { color:#8a8378; font-size:14px; }
  h1 { font-size:20px; margin:18px 0 4px; }
  .grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin:20px 0; }
  .stat { background:#fffaf0; border:1px solid #eee5d7; border-radius:16px; padding:14px 16px; }
  .label { font-size:10px; letter-spacing:0.14em; text-transform:uppercase; color:#a19b8e; margin:0; }
  .value { font-size:24px; font-weight:800; margin:4px 0 2px; }
  .sub { font-size:11px; color:#a19b8e; margin:0; }
  ul { list-style:none; padding:0; margin:16px 0 0; }
  li { display:flex; gap:8px; font-size:13px; color:#5a564d; margin-bottom:8px; line-height:1.5; }
  .star { color:#a87524; }
  .footer { margin-top:28px; padding-top:14px; border-top:1px solid #f0e9d8;
    font-size:11px; color:#a19b8e; text-align:center; }
  @media print { body { background:#fffdf7; } .card { box-shadow:none; margin:0; } }
</style></head>
<body><div class="card">
  <div class="brand">
    <div class="brand-badge">🎓</div>
    <span class="brand-name">UniLife</span>
    <span class="plus-tag">PLUS</span>
  </div>
  <p class="period">Weekly Report · ${period}</p>
  <h1>${opts.firstName}'s week at a glance</h1>
  <div class="score-row"><span class="score">${score}</span><span class="score-label">focus score / 100</span></div>
  ${sparkline}
  <div class="grid">
    ${stat("Study", `${data.study.totalHours}h`, `${data.study.activeDays}/7 days active`)}
    ${stat("Tasks", `${data.tasks.completedThisWeek}`, `${data.tasks.overdue} overdue`)}
    ${stat("Spent", `$${data.spending.totalUSD}`, data.spending.topCategory ? `top: ${data.spending.topCategory}` : "no expenses")}
    ${stat("Avg grade", data.avgGrade !== null ? `${data.avgGrade}%` : "—", data.attendanceRate !== null ? `${data.attendanceRate}% attendance` : "attendance —")}
  </div>
  ${data.tips.length ? `<ul>${tips}</ul>` : ""}
  <div class="footer">Made with UniLife Plus · unilife.app</div>
</div></body></html>`;
}

export function ShareReportButton({ data, firstName, weekStart, weekEnd }: {
  data: InsightsData; firstName: string; weekStart: string; weekEnd: string;
}) {
  const share = () => {
    const html = shareableReportHtml(data, { firstName, weekStart, weekEnd });
    const blob = new Blob([html], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `unilife-weekly-${weekEnd}.html`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <button onClick={share}
      className="flex items-center gap-1.5 text-[12px] font-semibold text-[#8b5e1b] hover:text-[#6d4a16] transition-colors"
      title="Download a shareable weekly report">
      <Share2 size={13} />
      Share report
    </button>
  );
}
