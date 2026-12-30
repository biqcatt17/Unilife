"use client";

import { useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { Bot, Check, Copy, ExternalLink, Link2Off, LockKeyhole } from "lucide-react";
import toast from "react-hot-toast";

const MCP_URL = "https://unilife.live/api/mcp";

export default function ConnectionsPage() {
  const { user } = useAuth();
  const [disconnecting, setDisconnecting] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(MCP_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy the server URL");
    }
  };

  const disconnect = async () => {
    if (!user) return;
    setDisconnecting(true);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/chatgpt/connections", { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error();
      toast.success("ChatGPT access revoked");
    } catch {
      toast.error("Could not revoke ChatGPT access. Please try again.");
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f4ead6] text-[#9a6a1f]"><Bot size={22} /></div>
          <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9a6a1f]">Connected apps</p><h1 className="text-2xl font-bold text-slate-900">ChatGPT</h1></div>
        </div>

        <section className="rounded-3xl border border-[#e9e2d5] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><h2 className="text-lg font-semibold text-slate-900">Connect UniLife to ChatGPT</h2><p className="mt-1 max-w-xl text-sm leading-6 text-slate-600">ChatGPT can use your current UniLife data to help with courses, deadlines, grades, study activity, and expenses.</p></div>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">Read only</span>
          </div>

          <div className="mt-6 rounded-2xl border border-[#eee8dc] bg-[#fcfbf8] p-4 sm:p-5">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">UniLife MCP server URL</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <code className="flex-1 break-all rounded-xl border border-[#e8e1d4] bg-white px-3 py-3 text-xs text-slate-700">{MCP_URL}</code>
              <button onClick={copyUrl} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a6731d] px-4 py-3 text-sm font-semibold text-white hover:bg-[#8e6018]">
                {copied ? <Check size={15} /> : <Copy size={15} />}{copied ? "Copied" : "Copy URL"}
              </button>
            </div>
            <ol className="mt-4 space-y-2 pl-5 text-sm leading-6 text-slate-600 list-decimal">
              <li>In ChatGPT on the web, open <strong>Settings → Apps</strong> and choose to add a custom MCP app.</li>
              <li>Paste the server URL above and choose OAuth when ChatGPT asks how to connect.</li>
              <li>Review UniLife’s data access request and select <strong>Allow ChatGPT</strong>.</li>
            </ol>
            <a href="https://chatgpt.com" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#95661d] hover:underline">Open ChatGPT <ExternalLink size={14} /></a>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#eee8dc] p-4"><div className="flex items-center gap-2 text-sm font-semibold text-slate-800"><LockKeyhole size={15} className="text-[#9a6a1f]" />Your data stays scoped</div><p className="mt-2 text-xs leading-5 text-slate-500">Each connection can read only the UniLife account that signed in and approved access. UniLife does not provide write tools.</p></div>
            <div className="rounded-2xl border border-[#eee8dc] p-4"><div className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Link2Off size={15} className="text-[#9a6a1f]" />Disconnect anytime</div><p className="mt-2 text-xs leading-5 text-slate-500">Disconnect in ChatGPT to remove that connection. The button below revokes all ChatGPT access tokens for this UniLife account.</p></div>
          </div>

          <div className="mt-6 border-t border-[#f0ece4] pt-5">
            <button onClick={disconnect} disabled={disconnecting || !user} className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
              {disconnecting ? "Revoking access…" : "Revoke all ChatGPT access"}
            </button>
            <p className="mt-2 text-xs text-slate-400">This also ends access for any currently connected ChatGPT session.</p>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
