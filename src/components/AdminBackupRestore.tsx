import React, { useState } from "react";
import {
  Users,
  BookOpen,
  FileQuestion,
  Tag,
  HardDriveDownload,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { authFetch } from "../lib/firebase";

type BackupSection = "users" | "subjects" | "questions" | "billing" | "full";

const SECTION_LABELS: Record<string, string> = {
  users: "ইউজার ও বিদ্যালয়",
  subjects: "সাবজেক্ট ও অধ্যায়",
  questions: "প্রশ্নব্যাংক",
  offers: "অফার",
  promoCodes: "প্রমো কোড",
  paymentRequests: "পেমেন্ট রিকোয়েস্ট",
  subscriptionPlans: "প্যাকেজ প্ল্যান",
  billing: "অফার, প্রমো ও বিলিং",
  full: "ফুল সাইট",
};

const MAX_RESTORE_FILE_BYTES = 24 * 1024 * 1024;

export default function AdminBackupRestore() {
  const [busySection, setBusySection] = useState<string | null>(null);
  const [status, setStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleDownloadBackup = async (section: BackupSection) => {
    setBusySection(`down-${section}`);
    setStatus(null);
    try {
      const res = await authFetch(`/api/admin/backup?type=${encodeURIComponent(section)}`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setStatus({
          type: "err",
          text: errData.error || "ব্যাকআপ ডাউনলোড করা যায়নি (অ্যাডমিন লগইন যাচাই করুন)।",
        });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ishkool-${section}-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatus({
        type: "ok",
        text: `${SECTION_LABELS[section] || section} ব্যাকআপ ফাইল সফলভাবে ডাউনলোড হয়েছে!`,
      });
    } catch {
      setStatus({ type: "err", text: "সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।" });
    } finally {
      setBusySection(null);
    }
  };

  const handleImportFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    section: BackupSection,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".json") && file.type && !file.type.includes("json")) {
      setStatus({ type: "err", text: "শুধুমাত্র .json ব্যাকআপ ফাইল আপলোড করুন।" });
      e.target.value = "";
      return;
    }

    if (file.size > MAX_RESTORE_FILE_BYTES) {
      setStatus({ type: "err", text: "ফাইলের আকার সর্বোচ্চ ২৪ MB হতে পারবে।" });
      e.target.value = "";
      return;
    }

    setBusySection(`up-${section}`);
    setStatus(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        setStatus({ type: "err", text: "ব্যাকআপ JSON ফাইলের গঠন সঠিক নয়।" });
        return;
      }

      const res = await authFetch("/api/admin/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, payload: parsed }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success) {
        const details = Object.entries(data.summary || {})
          .map(([k, v]) => `${SECTION_LABELS[k] || k}: ${v}টি`)
          .join(", ");
        setStatus({
          type: "ok",
          text: `${data.message} (${details || "সম্পন্ন"})`,
        });
      } else {
        setStatus({ type: "err", text: data.error || "ইমপোর্ট ব্যর্থ হয়েছে।" });
      }
    } catch {
      setStatus({ type: "err", text: "ভুল JSON ফাইল অথবা ফরম্যাট সঠিক নয়!" });
    } finally {
      setBusySection(null);
      e.target.value = "";
    }
  };

  const sections: {
    id: BackupSection;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    color: string;
    backupLabel: string;
    importLabel: string;
  }[] = [
    {
      id: "users",
      title: "ইউজার ও বিদ্যালয় প্রোফাইল",
      desc: "সব নিবন্ধিত শিক্ষক, বিদ্যালয়ের নাম, OMR টোকেন ব্যালেন্স ও সাবস্ক্রিপশন প্ল্যান।",
      icon: Users,
      color: "bg-sky-50 text-[#0369a1] border border-sky-200/70",
      backupLabel: "ইউজার ব্যাকআপ",
      importLabel: "ইউজার ইমপোর্ট",
    },
    {
      id: "subjects",
      title: "সাবজেক্ট ও অধ্যায় ক্যাটালগ",
      desc: "৩য় থেকে দ্বাদশ শ্রেণির বাংলা ও ইংরেজি ভার্সনের সকল বিষয় ও অধ্যায় তালিকা।",
      icon: BookOpen,
      color: "bg-emerald-50 text-emerald-700 border border-emerald-200/70",
      backupLabel: "সাবজেক্ট ব্যাকআপ",
      importLabel: "সাবজেক্ট ইমপোর্ট",
    },
    {
      id: "questions",
      title: "সম্পূর্ণ প্রশ্নব্যাংক",
      desc: "MCQ, সৃজনশীল (CQ), সংক্ষিপ্ত প্রশ্ন, অপশন, উত্তর ও ব্যাখ্যাসহ সব প্রশ্ন।",
      icon: FileQuestion,
      color: "bg-amber-50 text-[#b45309] border border-amber-200/70",
      backupLabel: "প্রশ্ন ব্যাকআপ",
      importLabel: "প্রশ্ন ইমপোর্ট",
    },
    {
      id: "billing",
      title: "অফার, প্রমো কোড ও পেমেন্ট",
      desc: "সব সক্রিয়/বন্ধ অফার, প্রমো কোড, প্যাকেজ প্ল্যান এবং পেমেন্ট ট্রানজেকশন রেকর্ড।",
      icon: Tag,
      color: "bg-teal-50 text-teal-700 border border-teal-200/70",
      backupLabel: "বিলিং ব্যাকআপ",
      importLabel: "বিলিং ইমপোর্ট",
    },
  ];

  return (
    <div className="space-y-6 font-sans text-left">
      {/* ১. সম্পূর্ণ সাইটের ১-ক্লিক ফুল ব্যাকআপ ও ফুল রিস্টোর */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0f2942] via-[#0b3d5c] to-teal-900 text-white p-6 flex flex-wrap items-center justify-between gap-4 shadow-md border border-sky-900/30">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#f59e0b] text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
            <HardDriveDownload className="w-6 h-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-200 uppercase tracking-wide mb-0.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>নিরাপদ JSON স্ন্যাপশট</span>
            </div>
            <h2 className="text-lg font-extrabold">সম্পূর্ণ সাইট ফুল ব্যাকআপ ও রিস্টোর</h2>
            <p className="text-xs text-sky-100/85 mt-0.5">
              এক ক্লিকে পুরো সাইটের ইউজার, সাবজেক্ট, প্রশ্নব্যাংক ও বিলিং ডেটা ডাউনলোড বা রিস্টোর করুন
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => handleDownloadBackup("full")}
            disabled={busySection !== null}
            className="flex items-center gap-2 bg-[#f59e0b] hover:bg-amber-400 text-slate-950 px-4 py-2.5 rounded-xl transition cursor-pointer disabled:opacity-60"
          >
            {busySection === "down-full" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            ফুল সাইট ব্যাকআপ (.JSON)
          </button>

          <label className="flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/25 text-white px-4 py-2.5 rounded-xl cursor-pointer transition">
            {busySection === "up-full" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            ফুল সাইট ইমপোর্ট
            <input
              type="file"
              accept=".json,application/json"
              disabled={busySection !== null}
              onChange={(e) => handleImportFile(e, "full")}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* স্ট্যাটাস মেসেজ */}
      {status && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            status.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {status.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      {/* ২. আলাদা আলাদা ৪টি সেকশন কার্ড */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sections.map((sec) => {
          const Icon = sec.icon;
          return (
            <div
              key={sec.id}
              className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-[#0369a1]/40 transition"
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-11 h-11 rounded-2xl ${sec.color} flex items-center justify-center shrink-0`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-[#0f2942]">{sec.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{sec.desc}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-100 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => handleDownloadBackup(sec.id)}
                  disabled={busySection !== null}
                  className="flex items-center justify-center gap-1.5 bg-[#0f2942] hover:bg-[#0369a1] text-white py-2.5 rounded-xl transition cursor-pointer disabled:opacity-60"
                >
                  {busySection === `down-${sec.id}` ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  {sec.backupLabel}
                </button>

                <label className="flex items-center justify-center gap-1.5 border border-slate-300 hover:bg-slate-50 text-slate-800 py-2.5 rounded-xl cursor-pointer transition">
                  {busySection === `up-${sec.id}` ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  {sec.importLabel}
                  <input
                    type="file"
                    accept=".json,application/json"
                    disabled={busySection !== null}
                    onChange={(e) => handleImportFile(e, sec.id)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>

      {/* নিরাপত্তা নির্দেশিকা */}
      <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-[11px] text-slate-600 leading-relaxed">
        <strong className="text-[#0f2942]">নিরাপদ রিস্টোর নোট:</strong> ইমপোর্ট করার সময় ডুপ্লিকেট আইডি বা ইমেইল থাকলে কোনো এরর ছাড়াই সেগুলো নিরাপদভাবে আপডেট বা স্কিপ করা হয় এবং প্রশ্নব্যাংক একসাথে ৫০০টি করে ব্যাচে ইমপোর্ট হয়।
      </div>
    </div>
  );
}
