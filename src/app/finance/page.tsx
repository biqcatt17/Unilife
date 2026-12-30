"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { isPlusActive } from "@/lib/subscription";
import DashboardLayout from "@/components/layout/DashboardLayout";
import {
  getUserExpenses, createExpense, deleteExpense, getExchangeRates,
} from "@/lib/firestore";
import { Expense, ExpenseCategory } from "@/types";
import { convertLocalToUSD, getExpenseDisplayAmount } from "@/lib/finance-currency";
import {
  Wallet, Plus, X, Trash2, Receipt, DollarSign, Settings, Download,
  Utensils, Car, Home, BookOpen, Gamepad2, HeartPulse, Package,
  AlertTriangle, TrendingUp, TrendingDown, Crown, Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie,
} from "recharts";

// Country/territory represented by each currently used ISO 4217 currency.
// Regional currencies use a representative country flag; the three-letter code
// remains visible because several currencies are shared across countries.
const CURRENCY_REGIONS: Record<string, string> = {
  AED: "AE", AFN: "AF", ALL: "AL", AMD: "AM", AOA: "AO", ARS: "AR", AUD: "AU", AWG: "AW", AZN: "AZ",
  BAM: "BA", BBD: "BB", BDT: "BD", BHD: "BH", BIF: "BI", BMD: "BM", BND: "BN", BOB: "BO", BRL: "BR",
  BSD: "BS", BTN: "BT", BWP: "BW", BYN: "BY", BZD: "BZ", CAD: "CA", CDF: "CD", CHF: "CH", CLP: "CL",
  CNY: "CN", COP: "CO", CRC: "CR", CUP: "CU", CVE: "CV", CZK: "CZ", DJF: "DJ", DKK: "DK", DOP: "DO",
  DZD: "DZ", EGP: "EG", ERN: "ER", ETB: "ET", EUR: "EU", FJD: "FJ", FKP: "FK", GBP: "GB", GEL: "GE",
  GHS: "GH", GIP: "GI", GMD: "GM", GNF: "GN", GTQ: "GT", GYD: "GY", HKD: "HK", HNL: "HN", HTG: "HT",
  HUF: "HU", IDR: "ID", ILS: "IL", INR: "IN", IQD: "IQ", IRR: "IR", ISK: "IS", JMD: "JM", JOD: "JO",
  JPY: "JP", KES: "KE", KGS: "KG", KHR: "KH", KMF: "KM", KRW: "KR", KWD: "KW", KYD: "KY", KZT: "KZ",
  LAK: "LA", LBP: "LB", LKR: "LK", LRD: "LR", LSL: "LS", LYD: "LY", MAD: "MA", MDL: "MD", MGA: "MG",
  MKD: "MK", MMK: "MM", MNT: "MN", MOP: "MO", MRU: "MR", MUR: "MU", MVR: "MV", MWK: "MW", MXN: "MX",
  MYR: "MY", MZN: "MZ", NAD: "NA", NGN: "NG", NIO: "NI", NOK: "NO", NPR: "NP", NZD: "NZ", OMR: "OM",
  PAB: "PA", PEN: "PE", PGK: "PG", PHP: "PH", PKR: "PK", PLN: "PL", PYG: "PY", QAR: "QA", RON: "RO",
  RUB: "RU", RWF: "RW", SAR: "SA", SBD: "SB", SCR: "SC", SDG: "SD", SEK: "SE", SGD: "SG", SHP: "SH",
  SLE: "SL", SOS: "SO", SRD: "SR", SSP: "SS", STN: "ST", SYP: "SY", SZL: "SZ", THB: "TH", TJS: "TJ",
  TMT: "TM", TND: "TN", TOP: "TO", TRY: "TR", TTD: "TT", TWD: "TW", TZS: "TZ", UAH: "UA", UGX: "UG",
  USD: "US", UYU: "UY", UZS: "UZ", VED: "VE", VES: "VE", VND: "VN", VUV: "VU", WST: "WS", XAF: "CM", XCD: "AG",
  XCG: "CW", XOF: "SN", XPF: "PF", YER: "YE", ZAR: "ZA", ZMW: "ZM", ZWG: "ZW",
};

const DEFAULT_RATES: Record<string, number> = {
  KHR: 4100, THB: 36, VND: 25000, LAK: 21000, MMK: 2100, PHP: 58, IDR: 16000, MYR: 4.7,
  SGD: 1.35, CNY: 7.2, JPY: 150, KRW: 1350, INR: 83, NPR: 133, BDT: 110, PKR: 280,
  AED: 3.67, SAR: 3.75, EGP: 48, NGN: 1500, KES: 130, ZAR: 18, BRL: 5.8, MXN: 18,
  EUR: 0.92, GBP: 0.79, USD: 1,
};

function flagForRegion(region: string) {
  return String.fromCodePoint(...region.toUpperCase().split("").map(char => 127397 + char.charCodeAt(0)));
}

const currencyNames = new Intl.DisplayNames(undefined, { type: "currency" });
const regionNames = new Intl.DisplayNames(undefined, { type: "region" });
const CURRENCIES = Object.entries(CURRENCY_REGIONS).map(([code, region]) => ({
  code,
  region,
  flag: flagForRegion(region),
  country: regionNames.of(region) ?? region,
  label: currencyNames.of(code) ?? code,
  symbol: new Intl.NumberFormat(undefined, {
    style: "currency", currency: code, currencyDisplay: "narrowSymbol",
  }).formatToParts(0).find(part => part.type === "currency")?.value ?? code,
  defaultRate: DEFAULT_RATES[code] ?? 0,
})).sort((a, b) => a.label.localeCompare(b.label));

const getCurrency = (code?: string) => CURRENCIES.find(c => c.code === code) ?? CURRENCIES.find(c => c.code === "KHR")!;
const formatCurrency = (amount: number, code: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: code }).format(amount);

const CATEGORIES: { value: ExpenseCategory; icon: React.ElementType; label: string; color: string; iconBg: string; textColor: string }[] = [
  { value: "food",          icon: Utensils,   label: "Food",          color: "#3B82F6", iconBg: "#eff6ff", textColor: "#1d4ed8" },
  { value: "transport",     icon: Car,        label: "Transport",     color: "#8B5CF6", iconBg: "#f5f3ff", textColor: "#6d28d9" },
  { value: "housing",       icon: Home,       label: "Housing",       color: "#10B981", iconBg: "#f0fdf4", textColor: "#047857" },
  { value: "education",     icon: BookOpen,   label: "Education",     color: "#F59E0B", iconBg: "#fffbeb", textColor: "#b45309" },
  { value: "entertainment", icon: Gamepad2,   label: "Fun",           color: "#EF4444", iconBg: "#fef2f2", textColor: "#b91c1c" },
  { value: "health",        icon: HeartPulse, label: "Health",        color: "#06B6D4", iconBg: "#ecfeff", textColor: "#0e7490" },
  { value: "other",         icon: Package,    label: "Other",         color: "#6B7280", iconBg: "#f9fafb", textColor: "#4b5563" },
];

const getCat = (val: string) => CATEGORIES.find(c => c.value === val) || CATEGORIES[CATEGORIES.length - 1];

export default function FinancePage() {
  const { user, profile, refetchProfile } = useAuth();
  const [expenses,    setExpenses]    = useState<Expense[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [showModal,   setShowModal]   = useState(false);
  const [showBudget,  setShowBudget]  = useState(false);
  const [saving,      setSaving]      = useState(false);
  const [budget,      setBudget]      = useState(profile?.monthlyBudgetUSD || 0);
  const [monthFilter,    setMonthFilter]    = useState(new Date().toISOString().slice(0, 7));
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | "all">("all");
  const [currencyOverride,  setCurrencyOverride]  = useState<string | null>(null);
  const [currencySaving,   setCurrencySaving]   = useState(false);
  const [liveRates,        setLiveRates]        = useState<Record<string, number> | null>(null);
  const [ratesFetchedAt,   setRatesFetchedAt]   = useState<string | null>(null);
  const [rateOverride,     setRateOverride]     = useState<number | null>(null);
  const selectedCurrency = currencyOverride ?? getCurrency(profile?.currency).code;
  const currency = getCurrency(selectedCurrency);
  const [currencyOpen,   setCurrencyOpen]   = useState(false);
  const [currencySearch, setCurrencySearch] = useState("");
  const liveRate = liveRates?.[currency.code];
  const rate = currency.code === "USD" ? 1 : rateOverride
    ?? (typeof liveRate === "number" && Number.isFinite(liveRate) && liveRate > 0 ? liveRate : currency.defaultRate);
  const filteredCurrencies = CURRENCIES.filter(item =>
    `${item.code} ${item.label} ${item.country} ${item.region}`.toLowerCase().includes(currencySearch.trim().toLowerCase()),
  );
  const [form, setForm] = useState({
    amount: "", category: "food" as ExpenseCategory,
    note: "", expenseDate: new Date().toISOString().split("T")[0],
  });

  const load = async () => {
    if (!user) return;
    try { setExpenses(await getUserExpenses(user.uid)); }
    catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [user]);
  useEffect(() => { setBudget(profile?.monthlyBudgetUSD || 0); }, [profile]);

  useEffect(() => {
    let active = true;
    (async () => {
      const live = await getExchangeRates();
      if (active && live?.rates) {
        const validRates = Object.fromEntries(
          Object.entries(live.rates).filter(([, value]) => Number.isFinite(value) && value > 0),
        );
        setLiveRates(validRates);
        setRatesFetchedAt(live.fetchedAt || null);
      }
    })();
    return () => { active = false; };
  }, []);

  const monthly    = expenses
    .filter(e => e.expenseDate.startsWith(monthFilter))
    .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  const filtered   = categoryFilter === "all" ? monthly : monthly.filter(e => e.category === categoryFilter);
  const displayAmount = (expense: Expense) => getExpenseDisplayAmount(expense, currency.code, rate);
  const totalLocal = monthly.reduce((sum, expense) => sum + displayAmount(expense), 0);
  const budgetLocal = budget * rate;
  const localRemaining = budgetLocal - totalLocal;
  const budgetPct = budgetLocal > 0 ? Math.min((totalLocal / budgetLocal) * 100, 100) : 0;

  const categoryData = CATEGORIES.map(cat => ({
    name: cat.label, value: monthly.filter(e => e.category === cat.value).reduce((s, e) => s + displayAmount(e), 0),
    color: cat.color, fill: cat.color,
  })).filter(d => d.value > 0);

  // ── Plus: forecast & month-over-month ─────────────────────
  const isPremium = isPlusActive(profile?.subscription, profile?.premiumGrant);
  const prevMonthKey = (() => {
    const [y, m] = monthFilter.split("-").map(Number);
    return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  })();
  const prevTotalLocal = expenses.filter(e => e.expenseDate.startsWith(prevMonthKey)).reduce((sum, e) => sum + displayAmount(e), 0);
  const momChange = prevTotalLocal > 0 ? ((totalLocal - prevTotalLocal) / prevTotalLocal) * 100 : null;

  const forecast = (() => {
    const today = new Date();
    const nowKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
    if (monthFilter !== nowKey) return null; // forecast only for the current month
    const dayOfMonth = today.getDate();
    const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const dailyAvg = totalLocal / dayOfMonth;
    return { dailyAvg, projected: dailyAvg * daysInMonth, daysInMonth, dayOfMonth };
  })();

  const forecastOverBudget = forecast && budgetLocal > 0 ? forecast.projected > budgetLocal : false;

  // ── Plus: recurring expense detection ─────────────────────
  const recurring = (() => {
    if (!isPremium || expenses.length < 2) return [];
    // Same note (normalized) appearing in 2+ distinct months = likely recurring
    const byKey = new Map<string, { note: string; category: string; amounts: number[]; months: Set<string> }>();
    for (const e of expenses) {
      const note = (e.note ?? "").trim().toLowerCase();
      if (note.length < 3) continue;
      const key = `${note}|${e.category}`;
      const entry = byKey.get(key) ?? { note: e.note!.trim(), category: e.category, amounts: [], months: new Set<string>() };
      entry.amounts.push(displayAmount(e));
      entry.months.add(e.expenseDate.slice(0, 7));
      byKey.set(key, entry);
    }
    return [...byKey.values()]
      .filter(x => x.months.size >= 2)
      .map(x => ({ ...x, avg: x.amounts.reduce((s, a) => s + a, 0) / x.amounts.length }))
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 4);
  })();

  // ── Plus: safe daily spend for the rest of the month ──────
  const dailyAllowance = (() => {
    if (!isPremium || budgetLocal <= 0 || !forecast) return null;
    const left = Math.max(0, localRemaining);
    const daysLeft = forecast.daysInMonth - forecast.dayOfMonth;
    if (daysLeft <= 0) return null;
    return { perDay: left / daysLeft, left, daysLeft };
  })();

  const dailyMap: Record<string, number> = {};
  monthly.forEach(e => { dailyMap[e.expenseDate] = (dailyMap[e.expenseDate] || 0) + displayAmount(e); });
  const dailyData = Object.entries(dailyMap).sort(([a], [b]) => a.localeCompare(b))
    .map(([date, amount]) => ({ day: date.slice(8), amount: parseFloat(amount.toFixed(2)) }));

  const handleCreate = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    const localAmount = parseFloat(form.amount);
    if (!Number.isFinite(localAmount) || localAmount <= 0) return toast.error("Please enter a valid amount");
    if (!Number.isFinite(rate) || rate <= 0) return toast.error("Enter a valid exchange rate");
    if (!form.expenseDate) return toast.error("Please select a date");
    const amountUSD = currency.code === "USD" ? localAmount : convertLocalToUSD(localAmount, rate);
    const khrRate = liveRates?.KHR ?? getCurrency("KHR").defaultRate;
    setSaving(true);
    try {
      await createExpense({
        userId: user!.uid,
        amountUSD,
        amountKHR: Math.round(amountUSD * khrRate),
        amountLocal: localAmount,
        currencyCode: currency.code,
        exchangeRate: rate,
        category: form.category,
        note: form.note,
        expenseDate: form.expenseDate, createdAt: new Date().toISOString(),
      });
      toast.success("Expense added!");
      setShowModal(false);
      setForm({ amount: "", category: "food", note: "", expenseDate: new Date().toISOString().split("T")[0] });
      load();
    } catch { toast.error("Failed to add expense"); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this expense?")) return;
    try { await deleteExpense(id); toast.success("Deleted!"); load(); }
    catch { toast.error("Failed to delete"); }
  };

  const exportCSV = () => {
    const header = ["Date", "Category", `Amount (${currency.code})`, "Note"];
    const rows = expenses.map(e => {
      const cat = getCat(e.category);
      return [
        e.expenseDate, cat.label, displayAmount(e).toFixed(2),
        e.note || "",
      ];
    });
    const csv = [header, ...rows]
      .map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "expenses.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleSaveBudget = async () => {
    try {
      const { updateUserProfile } = await import("@/lib/firestore");
      await updateUserProfile(user!.uid, { monthlyBudgetUSD: budget });
      toast.success("Budget saved!");
      setShowBudget(false);
    } catch { toast.error("Failed to save budget"); }
  };

  return (
    <DashboardLayout>
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4 mb-6">
        <div>
          <h1 className="text-[26px] font-bold text-slate-900 leading-tight">Finance Tracker</h1>
          <p className="text-[13px] text-slate-400 mt-1">
            Expenses, budgets, charts, and totals are shown in {currency.code}.
          </p>
        </div>
        <div className="flex gap-2">
          {expenses.length > 0 && (
            <button onClick={exportCSV}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-semibold border border-[#e8e4da] bg-white text-slate-600 hover:bg-[#f5f2ec] active:scale-[0.97] transition-all">
              <Download size={14} /> Export CSV
            </button>
          )}
          <button onClick={() => setShowBudget(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-semibold border border-[#e8e4da] bg-white text-slate-600 hover:bg-[#f5f2ec] active:scale-[0.97] transition-all">
            <Settings size={14} /> Budget
          </button>
          <button onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-white text-sm font-semibold transition-all hover:brightness-110 active:scale-[0.97]"
            style={{ background: "linear-gradient(135deg, #b98a2e, #a6731d)" }}>
            <Plus size={15} /> Add Expense
          </button>
        </div>
      </div>

      {/* Month + Rate pickers */}
      <div className="flex items-end gap-4 mb-6 flex-wrap">
        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest">Month</label>
          <input type="month" value={monthFilter} onChange={e => setMonthFilter(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-[#e8e4da] text-sm outline-none focus:border-[#b98a2e] focus:ring-2 focus:ring-[rgba(201,168,76,0.18)] bg-white" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest">Currency</label>
          <div className="relative">
            <button type="button" onClick={() => {
              setCurrencyOpen(open => !open);
              setCurrencySearch("");
            }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#e8e4da] bg-white text-sm text-slate-700 outline-none focus:border-[#b98a2e] min-w-40">
              <span className="text-base" aria-hidden="true">{currency.flag}</span>
              <span className="flex-1 text-left">{currency.code}</span>
              <span className="font-bold text-slate-500">{currency.symbol}</span>
            </button>
            {currencyOpen && (
              <div className="absolute z-20 mt-1 w-72 max-h-80 overflow-y-auto rounded-xl border border-[#e8e4da] bg-white shadow-lg py-1">
                <div className="sticky top-0 bg-white p-2 border-b border-[#f0ece4]">
                  <input
                    type="search"
                    value={currencySearch}
                    onChange={event => setCurrencySearch(event.target.value)}
                    placeholder="Search currency or country"
                    aria-label="Search currencies"
                    className="w-full rounded-lg border border-[#e8e4da] px-3 py-2 text-sm outline-none focus:border-[#b98a2e]"
                  />
                </div>
                {filteredCurrencies.map(c => (
                  <button key={c.code} type="button"
                    disabled={currencySaving}
                    onClick={async () => {
                      setCurrencyOpen(false);
                      setCurrencySearch("");
                      if (c.code === selectedCurrency) return;
                      if (user && c.code === profile?.currency) {
                        setCurrencyOverride(null);
                        setRateOverride(null);
                        return;
                      }
                      const previousRateOverride = rateOverride;
                      const previousCurrencyOverride = currencyOverride;
                      setCurrencyOverride(c.code);
                      setRateOverride(null);
                      if (user && c.code !== profile?.currency) {
                        setCurrencySaving(true);
                        try {
                          const { updateUserProfile } = await import("@/lib/firestore");
                          await updateUserProfile(user.uid, { currency: c.code });
                        } catch {
                          setCurrencyOverride(previousCurrencyOverride);
                          setRateOverride(previousRateOverride);
                          toast.error("Failed to save currency");
                          setCurrencySaving(false);
                          return;
                        }
                        try {
                          await refetchProfile();
                          setCurrencyOverride(null);
                          toast.success(`Currency set to ${c.code}`);
                        } catch {
                          console.error("Currency was saved, but the profile refresh failed");
                          toast.error(`Currency saved as ${c.code}, but profile refresh failed. Reload to sync.`);
                        } finally {
                          setCurrencySaving(false);
                        }
                      }
                    }}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-[#faf7f1] disabled:cursor-wait disabled:opacity-60 ${c.code === selectedCurrency ? "bg-[#fffaf0] font-semibold" : ""}`}>
                    <span className="w-7 text-left text-base" aria-hidden="true">{c.flag}</span>
                    <span className="w-12 text-slate-800 font-medium">{c.code}</span>
                    <span className="text-slate-500 text-xs flex-1 text-left truncate">{c.label} · {c.country}</span>
                    <span className="text-slate-400 text-xs">{c.symbol}</span>
                  </button>
                ))}
                {filteredCurrencies.length === 0 && <p className="px-3 py-4 text-center text-sm text-slate-400">No currency found.</p>}
              </div>
            )}
          </div>
        </div>
        {currency.code !== "USD" && <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest">Rate (1 USD = ? {currency.code})</label>
          <input type="number" min="0.000001" max="1000000" step="any" value={rate}
            onChange={e => {
              const nextRate = Number(e.target.value);
              if (Number.isFinite(nextRate) && nextRate > 0 && nextRate <= 1_000_000) setRateOverride(nextRate);
            }}
            className="px-4 py-2.5 rounded-xl border border-[#e8e4da] text-sm outline-none focus:border-[#b98a2e] focus:ring-2 focus:ring-[rgba(201,168,76,0.18)] w-36 bg-white" />
          <p className="max-w-56 text-[10px] text-slate-400">
            {rateOverride !== null
              ? "Custom rate for this visit"
              : liveRate && ratesFetchedAt
                ? `Live rate updated ${new Date(ratesFetchedAt).toLocaleDateString()}`
                : rate <= 0
                  ? "Live rate unavailable; enter a rate to convert"
                  : "Estimate rate; adjust if needed"}
          </p>
        </div>}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6 stagger">
        {[
          { icon: Wallet, label: `Spent (${currency.code})`, value: formatCurrency(totalLocal, currency.code), color: "#6d28d9", bg: "#f5f3ff" },
          { icon: DollarSign, label: "Monthly budget", value: budget > 0 ? formatCurrency(budget * rate, currency.code) : "No budget", color: "#2563eb", bg: "#eff6ff" },
          { icon: Wallet, label: `Budget left (${currency.code})`, value: budget > 0 ? formatCurrency(localRemaining, currency.code) : "No budget", color: localRemaining < 0 ? "#dc2626" : "#16a34a", bg: localRemaining < 0 ? "#fef2f2" : "#f0fdf4" },
          { icon: Receipt,    label: "Transactions", value: monthly.length,                                                      color: "#d97706", bg: "#fffbeb" },
        ].map(({ icon: Icon, label, value, color, bg }) => (
          <div key={label} className="bg-white rounded-2xl p-4 border border-[#e8e4da] card-lift">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center mb-3" style={{ background: bg }}>
              <Icon size={15} style={{ color }} />
            </div>
            <p className="text-[26px] font-bold leading-none mb-1" style={{ color }}>{loading ? "—" : value}</p>
            <p className="text-[12px] text-slate-400 font-medium">{label}</p>
          </div>
        ))}
      </div>

      {/* Budget Progress */}
      {budget > 0 && (
        <div className="bg-white rounded-2xl px-5 py-4 border border-[#e8e4da] mb-5 card-lift">
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-[13px] font-semibold text-slate-700">
              Monthly Budget: {formatCurrency(budget * rate, currency.code)}
            </p>
            <span className={`text-[12px] font-bold px-2.5 py-0.5 rounded-full ${
              budgetPct >= 90 ? "bg-red-50 text-red-600" : budgetPct >= 70 ? "bg-amber-50 text-amber-600" : "bg-green-50 text-green-600"
            }`}>
              {budgetPct.toFixed(0)}% used
            </span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-2">
            <div className="h-2 rounded-full transition-all duration-700"
              style={{
                width: `${budgetPct}%`,
                background: budgetPct >= 90 ? "#dc2626" : budgetPct >= 70 ? "#d97706" : "#16a34a",
              }} />
          </div>
          <div className="flex justify-between mt-2">
            <p className="text-[11px] text-slate-400">
              {formatCurrency(localRemaining, currency.code)} remaining
            </p>
            {budgetPct >= 90 && (
              <div className="flex items-center gap-1">
                <AlertTriangle size={11} className="text-red-500" />
                <p className="text-[11px] text-red-500 font-medium">Approaching limit</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Plus: spending forecast & comparison ───────────── */}
      {isPremium && monthly.length > 0 && (
        <div className="bg-white rounded-2xl p-5 border border-[#eadfc1] mb-5 card-lift bg-[linear-gradient(135deg,#fffdf8_0%,#fdf6e6_100%)]">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles size={14} className="text-[#a87524]" />
            <h2 className="text-[13px] font-semibold text-slate-800">Spending Insights</h2>
            <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[#a87524] text-white">Plus</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {dailyAllowance && (
              <div className="rounded-2xl border border-[#eee5d7] p-4">
                <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400 mb-1">Safe to spend today</p>
                <p className="text-[24px] font-bold leading-none" style={{ color: dailyAllowance.perDay < (totalLocal / Math.max(forecast!.dayOfMonth, 1)) ? "#dc2626" : "#16a34a" }}>
                  {formatCurrency(dailyAllowance.perDay, currency.code)}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {formatCurrency(dailyAllowance.left, currency.code)} left · {dailyAllowance.daysLeft} day{dailyAllowance.daysLeft === 1 ? "" : "s"} to month end
                </p>
              </div>
            )}
            {forecast ? (
              <div className="rounded-2xl border border-[#eee5d7] p-4">
                <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400 mb-1">Month-end forecast</p>
                <p className="text-[24px] font-bold leading-none" style={{ color: forecastOverBudget ? "#dc2626" : "#16a34a" }}>
                  {formatCurrency(forecast.projected, currency.code)}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {formatCurrency(forecast.dailyAvg, currency.code)}/day pace · {forecast.daysInMonth - forecast.dayOfMonth} days left
                </p>
                {budget > 0 && (
                  <p className={`text-[11px] mt-1.5 font-medium ${forecastOverBudget ? "text-red-500" : "text-green-600"}`}>
                    {forecastOverBudget
                      ? `On pace to exceed your ${formatCurrency(budgetLocal, currency.code)} budget`
                      : `Within your ${formatCurrency(budgetLocal, currency.code)} budget`}
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-[#eee5d7] p-4">
                <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400 mb-1">Month-end forecast</p>
                <p className="text-sm text-slate-400 mt-2">Select the current month to see a forecast.</p>
              </div>
            )}
            <div className="rounded-2xl border border-[#eee5d7] p-4">
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400 mb-1">vs {prevMonthKey}</p>
              {momChange !== null ? (
                <>
                  <p className="text-[24px] font-bold leading-none flex items-center gap-2" style={{ color: momChange > 0 ? "#dc2626" : "#16a34a" }}>
                    {momChange > 0 ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
                    {Math.abs(momChange).toFixed(0)}%
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {momChange > 0 ? "spending more than" : "spending less than"} last month ({formatCurrency(prevTotalLocal, currency.code)})
                  </p>
                </>
              ) : (
                <p className="text-sm text-slate-400 mt-2">No data for {prevMonthKey} to compare.</p>
              )}
            </div>
          </div>
          {recurring.length > 0 && (
            <div className="mt-3 pt-3 border-t border-[#f5efe1]">
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400 mb-2">Recurring? Same note in multiple months</p>
              <ul className="space-y-1">
                {recurring.map(r => (
                  <li key={r.note + r.category} className="flex items-center gap-2 text-[12px] text-slate-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#b98a2e] shrink-0" />
                    <span className="flex-1 truncate">{r.note}</span>
                    <span className="font-semibold text-slate-800">~{formatCurrency(r.avg, currency.code)}/mo</span>
                  </li>
                ))}
              </ul>
              <p className="text-[10px] text-slate-400 mt-1.5">Name them exactly the same (e.g. "bus pass") to improve detection.</p>
            </div>
          )}
        </div>
      )}
      {!isPremium && monthly.length > 0 && (
        <Link href="/premium" className="flex items-center gap-3 bg-white rounded-2xl px-5 py-3.5 border border-dashed border-[#d9c28c] mb-5 card-lift hover:bg-[#fffaf0] transition-colors">
          <Crown size={15} className="text-[#a87524] shrink-0" />
          <p className="text-[13px] text-slate-600 flex-1">Spending forecast, safe-daily-spend guide & recurring detection are available with UniLife Plus.</p>
          <span className="text-[12px] font-semibold text-[#8b5e1b] shrink-0">Upgrade</span>
        </Link>
      )}

      {/* Charts */}
      {monthly.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-5">
          <div className="bg-white rounded-2xl p-5 border border-[#e8e4da] card-lift">
            <h2 className="text-[13px] font-semibold text-slate-800 mb-4">Daily Spending ({currency.code})</h2>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: any) => [formatCurrency(Number(v), currency.code), "Amount"]}
                  contentStyle={{ borderRadius: "12px", border: "1px solid #E5E7EB", boxShadow: "0 4px 12px rgba(0,0,0,.08)" }} />
                <Bar dataKey="amount" fill="#3B82F6" radius={[6,6,0,0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-[#e8e4da] card-lift">
            <h2 className="text-[13px] font-semibold text-slate-800 mb-4">By Category ({currency.code})</h2>
            <div className="flex gap-4 items-center">
              <div className="shrink-0" style={{ width: 140, height: 140 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categoryData} cx="50%" cy="50%" innerRadius={38} outerRadius={60} paddingAngle={3} dataKey="value" />
                    <Tooltip formatter={(v: any) => [formatCurrency(Number(v), currency.code), "Amount"]}
                      contentStyle={{ borderRadius: "12px", border: "1px solid #E5E7EB" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="flex-1 space-y-1.5 min-w-0">
                {categoryData.map(cat => (
                  <li key={cat.name} className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: cat.color }} />
                    <span className="text-xs text-gray-600 flex-1 truncate">{cat.name}</span>
                    <span className="text-xs font-semibold text-gray-800">{formatCurrency(cat.value, currency.code)}</span>
                    <span className="text-[11px] text-gray-400 w-9 text-right">{totalLocal > 0 ? Math.round((cat.value / totalLocal) * 100) : 0}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Expense List */}
      <div className="bg-white rounded-2xl border border-[#e8e4da] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#f5f2ec]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[13px] font-semibold text-slate-800">
              {new Date(monthFilter + "-01").toLocaleString("default", { month: "long", year: "numeric" })}
            </h2>
            <span className="text-[12px] text-slate-400">{filtered.length} of {monthly.length} transactions</span>
          </div>
          {/* Category filter pills */}
          <div className="flex gap-1.5 flex-wrap">
            <button
              onClick={() => setCategoryFilter("all")}
              className="text-xs px-3 py-1 rounded-full font-medium border transition-all"
              style={categoryFilter === "all"
                ? { background: "linear-gradient(135deg, #b98a2e, #8b5e1b)", color: "#fff", borderColor: "transparent" }
                : { borderColor: "#e8e4da", color: "#64748b" }}>
              All
            </button>
            {CATEGORIES.filter(c => monthly.some(e => e.category === c.value)).map(cat => {
              const CatIcon = cat.icon;
              return (
                <button key={cat.value}
                  onClick={() => setCategoryFilter(categoryFilter === cat.value ? "all" : cat.value)}
                  className="flex items-center gap-1.5 text-xs px-3 py-1 rounded-full font-medium border transition-all"
                  style={categoryFilter === cat.value
                    ? { background: "linear-gradient(135deg, #b98a2e, #a6731d)", color: "#fff", borderColor: "transparent" }
                    : { borderColor: "#e8e4da", color: "#64748b" }}>
                  <CatIcon size={11} /> {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="p-5 space-y-2">{[1,2,3].map(i => <div key={i} className="h-14 bg-[#f5f2ec] rounded-xl animate-pulse" />)}</div>
        ) : monthly.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3"
              style={{ background: "linear-gradient(135deg, #b98a2e, #a6731d)" }}>
              <Wallet size={24} className="text-white/70" />
            </div>
            <p className="text-slate-500 font-semibold text-sm">No expenses this month</p>
            <p className="text-slate-400 text-xs mt-1">Start tracking your spending</p>
            <button onClick={() => setShowModal(true)}
              className="mt-4 flex items-center gap-2 px-5 py-2.5 rounded-2xl text-white text-sm font-semibold transition-all hover:brightness-110 active:scale-[0.97]"
              style={{ background: "linear-gradient(135deg, #b98a2e, #a6731d)" }}>
              <Plus size={15} /> Add First Expense
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center text-[13px] text-slate-400">No expenses in this category.</div>
        ) : (
          <ul className="divide-y divide-[#f8f5f0]">
            {filtered.map(expense => {
              const cat = getCat(expense.category);
              return (
                <li key={expense.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-[#faf8f4] transition-colors">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: cat.iconBg }}>
                    <cat.icon size={17} style={{ color: cat.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-2 py-0.5 rounded-full font-semibold"
                        style={{ background: cat.iconBg, color: cat.textColor }}>{cat.label}</span>
                      {expense.note && <span className="text-xs text-slate-400 truncate">{expense.note}</span>}
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">{expense.expenseDate}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-semibold text-gray-900">{formatCurrency(displayAmount(expense), currency.code)}</p>
                  </div>
                  <button onClick={() => handleDelete(expense.id)} className="text-gray-300 hover:text-red-400 transition-colors">
                    <Trash2 size={15} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Add Expense Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#f5f2ec]">
              <div>
                <h2 className="text-[16px] font-bold text-slate-900">Add Expense</h2>
                <p className="text-[12px] text-slate-400 mt-0.5">Track a new spending</p>
              </div>
              <button onClick={() => setShowModal(false)}
                className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-slate-100 transition-colors">
                <X size={16} className="text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="flex flex-col gap-4 px-6 py-5">
              {/* Amount */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5">
                  Amount ({currency.code}) *
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium text-sm">{currency.symbol}</span>
                  <input type="number" step="any" min="0" placeholder="0.00" value={form.amount}
                    onChange={e => setForm(p => ({ ...p, amount: e.target.value }))}
                    className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-[#e8e4da] text-sm outline-none focus:border-[#b98a2e] focus:ring-2 focus:ring-[rgba(201,168,76,0.18)] bg-white" />
                </div>
                {form.amount && parseFloat(form.amount) > 0 && currency.code !== "USD" && rate > 0 && (
                  <p className="text-[11px] text-slate-400 mt-1">
                    ≈ {formatCurrency(convertLocalToUSD(parseFloat(form.amount), rate), "USD")} saved as USD
                  </p>
                )}
              </div>

              {/* Category grid */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2">
                  Category *
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {CATEGORIES.map(cat => {
                    const active = form.category === cat.value;
                    return (
                      <button key={cat.value} type="button"
                        onClick={() => setForm(p => ({ ...p, category: cat.value }))}
                        className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl border-2 transition-all active:scale-95"
                        style={active
                          ? { borderColor: cat.color, background: cat.iconBg }
                          : { borderColor: "#edeae4", background: "#faf8f4" }}>
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                          style={{ background: active ? cat.iconBg : "#f1ede8" }}>
                          <cat.icon size={15} style={{ color: active ? cat.color : "#94a3b8" }} />
                        </div>
                        <span className="leading-none text-center text-[10px] font-semibold"
                          style={{ color: active ? cat.textColor : "#94a3b8" }}>
                          {cat.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5">Date *</label>
                  <input type="date" value={form.expenseDate}
                    onChange={e => setForm(p => ({ ...p, expenseDate: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#e8e4da] text-sm outline-none focus:border-[#b98a2e] focus:ring-2 focus:ring-[rgba(201,168,76,0.18)] bg-white" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5">Note</label>
                  <input placeholder="e.g. Lunch" value={form.note}
                    onChange={e => setForm(p => ({ ...p, note: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#e8e4da] text-sm outline-none focus:border-[#b98a2e] focus:ring-2 focus:ring-[rgba(201,168,76,0.18)] bg-white placeholder:text-slate-300" />
                </div>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button type="button" onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-[#e8e4da] text-sm font-semibold text-slate-600 hover:bg-[#f5f2ec] active:scale-[0.97] transition-all">
                  Cancel
                </button>
                <button type="submit" disabled={saving}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-white text-sm font-semibold transition-all hover:brightness-110 active:scale-[0.97] disabled:opacity-60"
                  style={{ background: "linear-gradient(135deg, #b98a2e, #a6731d)" }}>
                  {saving
                    ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    : "Add Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Budget Modal */}
      {showBudget && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#f5f2ec]">
              <div>
                <h2 className="text-[16px] font-bold text-slate-900">Monthly Budget</h2>
                <p className="text-[12px] text-slate-400 mt-0.5">Set your spending limit in {currency.code}</p>
              </div>
              <button onClick={() => setShowBudget(false)}
                className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-slate-100 transition-colors">
                <X size={16} className="text-slate-400" />
              </button>
            </div>
            <div className="px-6 py-5 flex flex-col gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5">
                  Budget ({currency.code})
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium text-sm">{currency.symbol}</span>
                  <input type="number" min="0" step="any" value={budget * rate} disabled={rate <= 0}
                    onChange={e => setBudget(Number(e.target.value) / rate)}
                    className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-[#e8e4da] text-sm outline-none focus:border-[#b98a2e] focus:ring-2 focus:ring-[rgba(201,168,76,0.18)] bg-white" />
                </div>
              </div>
              <div className="flex gap-2.5">
                <button type="button" onClick={() => setShowBudget(false)}
                  className="flex-1 py-2.5 rounded-xl border border-[#e8e4da] text-sm font-semibold text-slate-600 hover:bg-[#f5f2ec] active:scale-[0.97] transition-all">
                  Cancel
                </button>
                <button onClick={handleSaveBudget}
                  className="flex-1 py-2.5 rounded-xl text-white text-sm font-semibold transition-all hover:brightness-110 active:scale-[0.97]"
                  style={{ background: "linear-gradient(135deg, #b98a2e, #a6731d)" }}>
                  Save Budget
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
