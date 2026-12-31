import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CreditCard,
  Tag,
  Megaphone,
  Crown,
  History,
  CheckCircle2,
  XCircle,
  Trash2,
  Plus,
  RefreshCw,
  Loader2,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  Search,
  Coins,
} from "lucide-react";
import { authFetch } from "../lib/firebase";
import { toBanglaNum } from "../data/banglaQuestions";

type BillingSubTab = "payments" | "promos" | "offers" | "packages" | "audit";

interface OfferRow {
  id: string;
  title: string;
  badgeText: string;
  bannerColor: string;
  isActive: boolean;
  createdAt: string;
}

interface PromoRow {
  id: string;
  code: string;
  discountType: string;
  discountVal: number;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

interface PaymentRequestRow {
  id: string;
  userId: number | null;
  instituteName: string;
  teacherEmail: string;
  packageName: string;
  durationDays: number;
  amount: number;
  method: string;
  senderPhone: string;
  trxId: string;
  promoCode: string | null;
  status: string;
  adminNote: string | null;
  createdAt: string;
  verifiedAt: string | null;
}

interface BillingUserRow {
  id: number;
  uid: string;
  name: string;
  email: string;
  institute: string | null;
  role: string;
  plan: string;
  planExpiresAt: string | null;
  omrTokens: number;
  approved: boolean;
}

interface AuditLogRow {
  id: number;
  adminEmail: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

const BANNER_COLOR_STYLES: Record<string, { label: string; bg: string; badge: string }> = {
  amber: {
    label: "আম্ভার গোল্ড",
    bg: "from-amber-500 via-orange-500 to-amber-600 text-white",
    badge: "bg-white/25 text-white border-white/40",
  },
  sky: {
    label: "ওশান ব্লু",
    bg: "from-[#0f2942] via-[#0c4a6e] to-[#0284c7] text-white",
    badge: "bg-amber-400/25 text-amber-100 border-amber-300/40",
  },
  emerald: {
    label: "এমেরাল্ড গ্রিন",
    bg: "from-emerald-700 via-teal-700 to-emerald-800 text-white",
    badge: "bg-white/20 text-emerald-50 border-white/35",
  },
  rose: {
    label: "রোজ রেড",
    bg: "from-rose-600 via-pink-600 to-rose-700 text-white",
    badge: "bg-white/25 text-white border-white/40",
  },
};

const ACTION_LABELS: Record<string, string> = {
  CREATE_OFFER: "অফার তৈরি",
  TOGGLE_OFFER: "অফার টগল",
  DELETE_OFFER: "অফার মুছে ফেলা",
  CREATE_PROMO: "প্রমো তৈরি",
  TOGGLE_PROMO: "প্রমো টগল",
  DELETE_PROMO: "প্রমো মুছে ফেলা",
  APPROVE_PAYMENT: "পেমেন্ট অনুমোদন",
  REJECT_PAYMENT: "পেমেন্ট বাতিল",
  SET_USER_PACKAGE: "প্যাকেজ পরিবর্তন",
  ADJUST_OMR_TOKENS: "OMR টোকেন আপডেট",
};

function formatDateBn(value: string | null | undefined): string {
  if (!value) return "সীমাহীন";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return d.toLocaleDateString("bn-BD", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function formatDateTimeBn(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return d.toLocaleString("bn-BD", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return d.toISOString().slice(0, 16).replace("T", " ");
  }
}

export default function AdminBillingOffers() {
  const [subTab, setSubTab] = useState<BillingSubTab>("payments");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [promos, setPromos] = useState<PromoRow[]>([]);
  const [payments, setPayments] = useState<PaymentRequestRow[]>([]);
  const [users, setUsers] = useState<BillingUserRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);

  // Filters & inline confirms
  const [paymentFilter, setPaymentFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED">("ALL");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [tokenInputs, setTokenInputs] = useState<Record<number, string>>({});
  const [durationInputs, setDurationInputs] = useState<Record<number, number>>({});

  // Create offer form
  const [offerTitle, setOfferTitle] = useState("");
  const [offerBadge, setOfferBadge] = useState("");
  const [offerColor, setOfferColor] = useState("amber");

  // Create promo form
  const [promoCode, setPromoCode] = useState("");
  const [promoType, setPromoType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [promoVal, setPromoVal] = useState("20");
  const [promoMaxUses, setPromoMaxUses] = useState("100");
  const [promoExpires, setPromoExpires] = useState("2026-12-31");

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch("/api/admin/billing");
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "বিলিং ডেটা লোড করা যায়নি।");
      }
      setOffers(Array.isArray(data.offers) ? data.offers : []);
      setPromos(Array.isArray(data.promos) ? data.promos : []);
      setPayments(Array.isArray(data.payments) ? data.payments : []);
      setUsers(Array.isArray(data.users) ? data.users : []);
      setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "সার্ভারের সাথে সংযোগ ব্যর্থ।");
    } finally {
      setLoading(false);
    }
  }, [showNotice]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const mutate = useCallback(
    async (payload: Record<string, unknown>, busyKey: string, successMsg: string) => {
      setBusyId(busyKey);
      try {
        const res = await authFetch("/api/admin/billing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || "অপারেশন সম্পন্ন করা যায়নি।");
        }
        showNotice("success", successMsg);
        await loadData();
        return true;
      } catch (err) {
        showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
        return false;
      } finally {
        setBusyId(null);
      }
    },
    [loadData, showNotice],
  );

  const pendingPaymentsCount = useMemo(
    () => payments.filter((p) => p.status === "PENDING").length,
    [payments],
  );
  const activePromosCount = useMemo(
    () => promos.filter((p) => p.isActive).length,
    [promos],
  );
  const activeOffersCount = useMemo(
    () => offers.filter((o) => o.isActive).length,
    [offers],
  );
  const totalOmrTokens = useMemo(
    () => users.reduce((sum, u) => sum + (Number.isFinite(u.omrTokens) ? u.omrTokens : 0), 0),
    [users],
  );

  const filteredPayments = useMemo(
    () => (paymentFilter === "ALL" ? payments : payments.filter((p) => p.status === paymentFilter)),
    [payments, paymentFilter],
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.institute ?? "").toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerTitle.trim() || !offerBadge.trim()) {
      showNotice("error", "অফারের শিরোনাম ও ব্যাজ টেক্সট লিখুন।");
      return;
    }
    const ok = await mutate(
      {
        action: "CREATE_OFFER",
        title: offerTitle.trim(),
        badgeText: offerBadge.trim(),
        bannerColor: offerColor,
      },
      "create_offer",
      "নতুন অফার ব্যানার তৈরি ও চালু করা হয়েছে।",
    );
    if (ok) {
      setOfferTitle("");
      setOfferBadge("");
      setOfferColor("amber");
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = promoCode.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,32}$/.test(cleanedCode)) {
      showNotice("error", "প্রমো কোড ৩–৩২ অক্ষরের ইংরেজি বর্ণ/সংখ্যা হতে হবে।");
      return;
    }
    const val = Number(promoVal);
    if (!Number.isFinite(val) || val <= 0 || (promoType === "PERCENT" && val > 100)) {
      showNotice("error", "সঠিক ছাড়ের মান লিখুন।");
      return;
    }
    const ok = await mutate(
      {
        action: "CREATE_PROMO",
        code: cleanedCode,
        discountType: promoType,
        discountVal: val,
        maxUses: Number(promoMaxUses) || 100,
        expiresAt: promoExpires || null,
      },
      "create_promo",
      `প্রমো কোড ${cleanedCode} সফলভাবে তৈরি হয়েছে।`,
    );
    if (ok) {
      setPromoCode("");
      setPromoVal("20");
    }
  };

  const navItems: Array<{ id: BillingSubTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: "payments", label: "পেমেন্ট যাচাই", icon: CreditCard, badge: pendingPaymentsCount },
    { id: "promos", label: "প্রমো কোড", icon: Tag },
    { id: "offers", label: "অফার ব্যানার", icon: Megaphone },
    { id: "packages", label: "প্যাকেজ ও OMR টোকেন", icon: Crown },
    { id: "audit", label: "অডিট লগ", icon: History },
  ];

  return (
    <div className="space-y-5 font-sans text-left">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-1">
          <p className="text-[11px] font-bold text-amber-800">অপেক্ষমাণ পেমেন্ট</p>
          <p className="text-2xl font-black text-amber-950">{toBanglaNum(pendingPaymentsCount)}</p>
          <p className="text-[10px] font-semibold text-amber-700">মোট রিকোয়েস্ট: {toBanglaNum(payments.length)}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-1">
          <p className="text-[11px] font-bold text-emerald-800">সক্রিয় প্রমো কোড</p>
          <p className="text-2xl font-black text-emerald-950">{toBanglaNum(activePromosCount)}</p>
          <p className="text-[10px] font-semibold text-emerald-700">মোট কোড: {toBanglaNum(promos.length)}</p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 space-y-1">
          <p className="text-[11px] font-bold text-sky-800">লাইভ অফার ব্যানার</p>
          <p className="text-2xl font-black text-sky-950">{toBanglaNum(activeOffersCount)}</p>
          <p className="text-[10px] font-semibold text-sky-700">হোমপেজে প্রদর্শিত হচ্ছে</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1">
          <p className="text-[11px] font-bold text-slate-700">মোট OMR টোকেন</p>
          <p className="text-2xl font-black text-slate-900">{toBanglaNum(totalOmrTokens)}</p>
          <p className="text-[10px] font-semibold text-slate-500">{toBanglaNum(users.length)}টি প্রোফাইল</p>
        </div>
      </div>

      {/* Inline Notice */}
      {notice && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-xs font-bold ${
            notice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-2xl p-2 shadow-3xs">
        <div className="flex flex-wrap gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? "bg-[#0c4a6e] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                      active ? "bg-amber-400 text-slate-900" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {toBanglaNum(item.badge)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>রিফ্রেশ</span>
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-slate-500 text-sm font-bold">
          <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
          <span>তথ্য লোড হচ্ছে...</span>
        </div>
      ) : (
        <>
          {/* ==================== 1. PAYMENT VERIFICATION ==================== */}
          {subTab === "payments" && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-800">
                    পেমেন্ট যাচাই (বিকাশ / নগদ / রকেট TrxID)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Approve করলে ব্যবহারকারীর প্যাকেজ স্বয়ংক্রিয়ভাবে চালু হবে এবং প্রমো কোড ব্যবহৃত হলে কাউন্ট বাড়বে।
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["ALL", "সব"],
                      ["PENDING", "অপেক্ষমাণ"],
                      ["APPROVED", "অনুমোদিত"],
                      ["REJECTED", "বাতিল"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPaymentFilter(val)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                        paymentFilter === val
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredPayments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs font-bold text-slate-500">
                  এই ক্যাটাগরিতে কোনো পেমেন্ট রিকোয়েস্ট নেই।
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredPayments.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-black text-slate-900 truncate">
                            {p.instituteName || p.teacherEmail || "অজানা প্রতিষ্ঠান"}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                              p.status === "APPROVED"
                                ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                                : p.status === "REJECTED"
                                ? "bg-rose-100 text-rose-800 border-rose-200"
                                : "bg-amber-100 text-amber-800 border-amber-200"
                            }`}
                          >
                            {p.status === "APPROVED"
                              ? "অনুমোদিত"
                              : p.status === "REJECTED"
                              ? "বাতিল"
                              : "অপেক্ষমাণ"}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-100 text-sky-800 border border-sky-200">
                            {p.packageName} ({toBanglaNum(p.durationDays)} দিন)
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 font-medium">
                          <span>
                            মাধ্যম: <strong className="text-slate-800">{p.method}</strong>
                          </span>
                          <span>
                            প্রেরক: <strong className="text-slate-800">{p.senderPhone}</strong>
                          </span>
                          <span>
                            TrxID: <strong className="font-mono text-[#0c4a6e]">{p.trxId}</strong>
                          </span>
                          <span>
                            পরিমাণ: <strong className="text-emerald-700">৳{toBanglaNum(p.amount)}</strong>
                          </span>
                          {p.promoCode && (
                            <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 font-mono text-[10px] font-bold">
                              প্রমো: {p.promoCode}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          ইমেইল: {p.teacherEmail || "—"} · তারিখ: {formatDateTimeBn(p.createdAt)}
                        </p>
                        {p.adminNote && (
                          <p className="text-[11px] font-bold text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1 inline-block">
                            নোট: {p.adminNote}
                          </p>
                        )}
                      </div>

                      {p.status === "PENDING" && (
                        <div className="flex flex-col sm:items-end gap-2 shrink-0">
                          {rejectingId === p.id ? (
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                              <input
                                type="text"
                                value={rejectNote}
                                onChange={(e) => setRejectNote(e.target.value)}
                                placeholder="বাতিলের কারণ (ঐচ্ছিক)"
                                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                              />
                              <button
                                type="button"
                                disabled={busyId === p.id}
                                onClick={async () => {
                                  const ok = await mutate(
                                    {
                                      action: "VERIFY_PAYMENT",
                                      paymentId: p.id,
                                      approve: false,
                                      note: rejectNote.trim() || null,
                                    },
                                    p.id,
                                    "পেমেন্ট রিকোয়েস্ট বাতিল করা হয়েছে।",
                                  );
                                  if (ok) {
                                    setRejectingId(null);
                                    setRejectNote("");
                                  }
                                }}
                                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                              >
                                নিশ্চিত বাতিল
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingId(null);
                                  setRejectNote("");
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                              >
                                ফেরা
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busyId === p.id}
                                onClick={() =>
                                  void mutate(
                                    {
                                      action: "VERIFY_PAYMENT",
                                      paymentId: p.id,
                                      approve: true,
                                      note: "TrxID যাচাই করে অনুমোদিত",
                                    },
                                    p.id,
                                    `পেমেন্ট (${p.trxId}) অনুমোদিত এবং প্যাকেজ সক্রিয় হয়েছে।`,
                                  )
                                }
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                              >
                                {busyId === p.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                )}
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyId === p.id}
                                onClick={() => setRejectingId(p.id)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ==================== 2. PROMO CODES ==================== */}
          {subTab === "promos" && (
            <div className="space-y-4">
              <form
                onSubmit={handleCreatePromo}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
              >
                <h3 className="text-sm sm:text-base font-black text-slate-800">
                  নতুন প্রমো কোড তৈরি করুন
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      কোড (যেমন: TEACHER20)
                    </label>
                    <input
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                      placeholder="ISHKOOL50"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      ছাড়ের ধরন
                    </label>
                    <select
                      value={promoType}
                      onChange={(e) => setPromoType(e.target.value === "FIXED" ? "FIXED" : "PERCENT")}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="PERCENT">শতকরা (%)</option>
                      <option value="FIXED">নির্দিষ্ট টাকা (৳)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      ছাড়ের পরিমাণ
                    </label>
                    <input
                      type="number"
                      min="1"
                      max={promoType === "PERCENT" ? 100 : 100000}
                      value={promoVal}
                      onChange={(e) => setPromoVal(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      সর্বোচ্চ ব্যবহার
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={promoMaxUses}
                      onChange={(e) => setPromoMaxUses(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      মেয়াদের তারিখ
                    </label>
                    <input
                      type="date"
                      value={promoExpires}
                      onChange={(e) => setPromoExpires(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busyId === "create_promo"}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0c4a6e] hover:bg-[#0f2942] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {busyId === "create_promo" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>প্রমো কোড যুক্ত করুন</span>
                </button>
              </form>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
                <h3 className="text-sm font-black text-slate-800">সংরক্ষিত প্রমো কোডসমূহ</h3>
                {promos.length === 0 ? (
                  <p className="text-xs text-slate-500">কোনো প্রমো কোড নেই।</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {promos.map((pr) => {
                      const pct = Math.min(100, Math.round((pr.usedCount / Math.max(1, pr.maxUses)) * 100));
                      const isExpired = pr.expiresAt ? new Date(pr.expiresAt).getTime() < Date.now() : false;
                      return (
                        <div
                          key={pr.id}
                          className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-base font-black text-[#0f2942]">
                                  {pr.code}
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-200">
                                  {pr.discountType === "PERCENT"
                                    ? `${toBanglaNum(pr.discountVal)}% ছাড়`
                                    : `৳${toBanglaNum(pr.discountVal)} ছাড়`}
                                </span>
                                {isExpired && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-700">
                                    মেয়াদোত্তীর্ণ
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                মেয়াদ: {formatDateBn(pr.expiresAt)}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === pr.id}
                                onClick={() =>
                                  void mutate(
                                    { action: "TOGGLE_PROMO", id: pr.id },
                                    pr.id,
                                    `প্রমো ${pr.code} ${pr.isActive ? "বন্ধ" : "চালু"} করা হয়েছে।`,
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold cursor-pointer"
                                title="On/Off"
                              >
                                {pr.isActive ? (
                                  <>
                                    <ToggleRight className="w-5 h-5 text-emerald-600" />
                                    <span className="text-emerald-700">ON</span>
                                  </>
                                ) : (
                                  <>
                                    <ToggleLeft className="w-5 h-5 text-slate-400" />
                                    <span className="text-slate-500">OFF</span>
                                  </>
                                )}
                              </button>
                              {confirmDeleteId === `promo_${pr.id}` ? (
                                <button
                                  type="button"
                                  disabled={busyId === pr.id}
                                  onClick={async () => {
                                    await mutate(
                                      { action: "DELETE_PROMO", id: pr.id },
                                      pr.id,
                                      `প্রমো ${pr.code} মুছে ফেলা হয়েছে।`,
                                    );
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-1.5 rounded-lg bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  মুছুন?
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(`promo_${pr.id}`)}
                                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                                  title="মুছুন"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px] font-bold text-slate-600">
                              <span>ব্যবহার: {toBanglaNum(pr.usedCount)} / {toBanglaNum(pr.maxUses)}</span>
                              <span>{toBanglaNum(pct)}%</span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#0284c7] to-amber-500 transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== 3. OFFER BANNERS ==================== */}
          {subTab === "offers" && (
            <div className="space-y-4">
              <form
                onSubmit={handleCreateOffer}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
              >
                <h3 className="text-sm sm:text-base font-black text-slate-800">
                  নতুন অফার / ফ্ল্যাশ-সেল ব্যানার তৈরি করুন
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-6">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      ব্যানার বার্তা / শিরোনাম
                    </label>
                    <input
                      type="text"
                      value={offerTitle}
                      onChange={(e) => setOfferTitle(e.target.value)}
                      placeholder="যেমন: এসএসসি স্পেশাল ৪০% ছাড় — আজই প্রো প্যাক চালু করুন!"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      ব্যাজ টেক্সট
                    </label>
                    <input
                      type="text"
                      value={offerBadge}
                      onChange={(e) => setOfferBadge(e.target.value)}
                      placeholder="৪০% ছাড়"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      ব্যানার কালার
                    </label>
                    <select
                      value={offerColor}
                      onChange={(e) => setOfferColor(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      {Object.entries(BANNER_COLOR_STYLES).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {(offerTitle.trim() || offerBadge.trim()) && (
                  <div
                    className={`rounded-xl bg-gradient-to-r px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs font-bold ${
                      (BANNER_COLOR_STYLES[offerColor] ?? BANNER_COLOR_STYLES.amber).bg
                    }`}
                  >
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                        (BANNER_COLOR_STYLES[offerColor] ?? BANNER_COLOR_STYLES.amber).badge
                      }`}
                    >
                      {offerBadge.trim() || "ব্যাজ"}
                    </span>
                    <span>{offerTitle.trim() || "অফারের শিরোনাম এখানে দেখাবে..."}</span>
                  </div>
                )}
                <button
                  type="submit"
                  disabled={busyId === "create_offer"}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {busyId === "create_offer" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>অফার প্রকাশ করুন</span>
                </button>
              </form>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
                <h3 className="text-sm font-black text-slate-800">
                  সব অফার ব্যানার (চালু করলে সাথে সাথে হোমপেজে দেখাবে)
                </h3>
                {offers.length === 0 ? (
                  <p className="text-xs text-slate-500">কোনো অফার তৈরি করা হয়নি।</p>
                ) : (
                  <div className="space-y-2.5">
                    {offers.map((off) => {
                      const theme = BANNER_COLOR_STYLES[off.bannerColor] ?? BANNER_COLOR_STYLES.amber;
                      return (
                        <div
                          key={off.id}
                          className="rounded-2xl border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50"
                        >
                          <div
                            className={`flex-1 min-w-0 rounded-xl bg-gradient-to-r px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-xs font-bold ${theme.bg} ${
                              off.isActive ? "opacity-100" : "opacity-55 grayscale"
                            }`}
                          >
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black border shrink-0 ${theme.badge}`}
                            >
                              {off.badgeText}
                            </span>
                            <span className="truncate">{off.title}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busyId === off.id}
                              onClick={() =>
                                void mutate(
                                  { action: "TOGGLE_OFFER", id: off.id },
                                  off.id,
                                  `অফারটি ${off.isActive ? "বন্ধ" : "চালু"} করা হয়েছে।`,
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold cursor-pointer"
                            >
                              {off.isActive ? (
                                <>
                                  <ToggleRight className="w-5 h-5 text-emerald-600" />
                                  <span className="text-emerald-700">ON</span>
                                </>
                              ) : (
                                <>
                                  <ToggleLeft className="w-5 h-5 text-slate-400" />
                                  <span className="text-slate-500">OFF</span>
                                </>
                              )}
                            </button>
                            {confirmDeleteId === `offer_${off.id}` ? (
                              <button
                                type="button"
                                disabled={busyId === off.id}
                                onClick={async () => {
                                  await mutate(
                                    { action: "DELETE_OFFER", id: off.id },
                                    off.id,
                                    "অফার ব্যানার মুছে ফেলা হয়েছে।",
                                  );
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                              >
                                নিশ্চিত?
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(`offer_${off.id}`)}
                                className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 cursor-pointer"
                                title="মুছুন"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== 4. MANUAL PACKAGES & OMR TOKENS ==================== */}
          {subTab === "packages" && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-800">
                    প্যাকেজ কন্ট্রোল ও OMR টোকেন ব্যবস্থাপনা
                  </h3>
                  <p className="text-xs text-slate-500">
                    যেকোনো স্কুল/শিক্ষকের প্যাকেজ ও মেয়াদ নির্ধারণ করুন অথবা OMR টোকেন যোগ/বিয়োগ করুন।
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="নাম, ইমেইল বা স্কুল খুঁজুন..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <p className="text-xs text-slate-500 p-6 text-center">কোনো ব্যবহারকারী পাওয়া যায়নি।</p>
              ) : (
                <div className="space-y-3">
                  {filteredUsers.map((u) => {
                    const selectedDays = durationInputs[u.id] ?? 365;
                    const customDelta = tokenInputs[u.id] ?? "50";
                    return (
                      <div
                        key={u.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-black text-slate-900">
                              {u.name || "নাম নেই"}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-sky-100 text-sky-800 border border-sky-200">
                              {u.plan}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                u.approved
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-rose-100 text-rose-700"
                              }`}
                            >
                              {u.approved ? "সক্রিয়" : "নিষ্ক্রিয়"}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 break-all">
                            {u.email} {u.institute ? `· ${u.institute}` : ""}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            মেয়াদ: <strong>{formatDateBn(u.planExpiresAt)}</strong> · OMR টোকেন:{" "}
                            <strong className="text-amber-700 inline-flex items-center gap-0.5">
                              <Coins className="w-3 h-3" />
                              {toBanglaNum(u.omrTokens ?? 0)}
                            </strong>
                          </p>
                        </div>

                        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 shrink-0">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={u.plan.toUpperCase()}
                              onChange={(e) =>
                                void mutate(
                                  {
                                    action: "SET_USER_PACKAGE",
                                    userId: u.id,
                                    plan: e.target.value,
                                    durationDays: selectedDays,
                                    approved: u.approved,
                                  },
                                  `pkg_${u.id}`,
                                  `${u.email}-এর প্যাকেজ ${e.target.value} করা হয়েছে।`,
                                )
                              }
                              disabled={busyId === `pkg_${u.id}`}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                            >
                              <option value="FREE">FREE</option>
                              <option value="STARTER">STARTER</option>
                              <option value="PRO">PRO</option>
                              <option value="INSTITUTE">INSTITUTE</option>
                            </select>
                            <select
                              value={selectedDays}
                              onChange={(e) =>
                                setDurationInputs((prev) => ({ ...prev, [u.id]: Number(e.target.value) }))
                              }
                              className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                            >
                              <option value={30}>৩০ দিন</option>
                              <option value={180}>১৮০ দিন</option>
                              <option value={365}>৩৬৫ দিন</option>
                            </select>
                            <button
                              type="button"
                              disabled={busyId === `pkg_${u.id}`}
                              onClick={() =>
                                void mutate(
                                  {
                                    action: "SET_USER_PACKAGE",
                                    userId: u.id,
                                    plan: u.plan.toUpperCase(),
                                    durationDays: selectedDays,
                                    approved: !u.approved,
                                  },
                                  `pkg_${u.id}`,
                                  `${u.email}-এর অ্যাকাউন্ট ${!u.approved ? "সক্রিয়" : "নিষ্ক্রিয়"} করা হয়েছে।`,
                                )
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                u.approved
                                  ? "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                                  : "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700"
                              }`}
                            >
                              {u.approved ? "স্থগিত" : "সক্রিয়"}
                            </button>
                          </div>

                          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
                            <input
                              type="number"
                              value={customDelta}
                              onChange={(e) =>
                                setTokenInputs((prev) => ({ ...prev, [u.id]: e.target.value }))
                              }
                              className="w-16 px-2 py-1 text-xs font-bold text-center focus:outline-none"
                              min="1"
                              max="10000"
                            />
                            <button
                              type="button"
                              disabled={busyId === `tok_${u.id}`}
                              onClick={() => {
                                const amt = Math.max(1, Math.floor(Number(customDelta) || 0));
                                void mutate(
                                  { action: "ADJUST_OMR_TOKENS", userId: u.id, delta: amt },
                                  `tok_${u.id}`,
                                  `+${toBanglaNum(amt)} OMR টোকেন যোগ করা হয়েছে।`,
                                );
                              }}
                              className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              +যোগ
                            </button>
                            <button
                              type="button"
                              disabled={busyId === `tok_${u.id}`}
                              onClick={() => {
                                const amt = Math.max(1, Math.floor(Number(customDelta) || 0));
                                void mutate(
                                  { action: "ADJUST_OMR_TOKENS", userId: u.id, delta: -amt },
                                  `tok_${u.id}`,
                                  `-${toBanglaNum(amt)} OMR টোকেন কমানো হয়েছে।`,
                                );
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                            >
                              -বিয়োগ
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ==================== 5. AUDIT LOG ==================== */}
          {subTab === "audit" && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-800">
                  অ্যাডমিন অডিট লগ (সর্বশেষ ৬০টি কার্যক্রম)
                </h3>
                <p className="text-xs text-slate-500">
                  কোন অ্যাডমিন কখন অফার, প্রমো কোড, পেমেন্ট বা প্যাকেজ পরিবর্তন করেছেন তার পূর্ণাঙ্গ হিসাব।
                </p>
              </div>
              {auditLogs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs font-bold text-slate-500">
                  এখনো কোনো অডিট লগ তৈরি হয়নি।
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2.5 pr-3 font-bold">সময়</th>
                        <th className="py-2.5 pr-3 font-bold">অ্যাকশন</th>
                        <th className="py-2.5 pr-3 font-bold">টার্গেট</th>
                        <th className="py-2.5 pr-3 font-bold">বিস্তারিত</th>
                        <th className="py-2.5 font-bold">অ্যাডমিন</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/80">
                          <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">
                            {formatDateTimeBn(log.createdAt)}
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-100 text-slate-700 border border-slate-200">
                              {ACTION_LABELS[log.action] ?? log.action}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 font-mono font-bold text-[#0c4a6e] whitespace-nowrap">
                            {log.target}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-700">{log.details}</td>
                          <td className="py-2.5 text-slate-500 whitespace-nowrap">
                            {log.adminEmail}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
