import React, { useRef, useState } from "react";
import { NCTB_SYLLABUS_6_TO_10 } from "../data/nctbSyllabus";
import { authFetch } from "../lib/firebase";
import { toBanglaNum } from "../data/banglaQuestions";
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Layers,
  Square,
  ShieldCheck,
} from "lucide-react";

interface SeedSource {
  url: string;
  title?: string;
}

interface SeedFeedback {
  type: "success" | "error" | "info";
  message: string;
  sources?: SeedSource[];
}

interface NctbAutoSeedPanelProps {
  userRole: string | null;
}

const CLASS_KEYS = Object.keys(NCTB_SYLLABUS_6_TO_10);

export default function NctbAutoSeedPanel({ userRole }: NctbAutoSeedPanelProps) {
  const [selectedClass, setSelectedClass] = useState<string>(CLASS_KEYS[3] || "নবম");
  const [shortCount, setShortCount] = useState(5);
  const [cqCount, setCqCount] = useState(2);
  const [mcqCount, setMcqCount] = useState(10);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number; current: string } | null>(null);
  const [chapterStatus, setChapterStatus] = useState<Record<string, { inserted: number; skipped: number }>>({});
  const [feedback, setFeedback] = useState<SeedFeedback | null>(null);
  const stopFlagRef = useRef(false);

  const subjects = NCTB_SYLLABUS_6_TO_10[selectedClass] || [];

  const handleSeedChapter = async (
    cls: string,
    sub: string,
    ch: string,
  ): Promise<"ok" | "error" | "rate_limited"> => {
    const key = `${cls}|${sub}|${ch}`;
    setBusyKey(key);
    setFeedback(null);

    try {
      const res = await authFetch("/api/admin/auto-seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          className: cls,
          subject: sub,
          chapter: ch,
          shortCount,
          cqCount,
          mcqCount,
        }),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> | null = null;
      if (rawText) {
        try {
          data = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          data = null;
        }
      }

      const lowerRaw = rawText.toLowerCase();
      const isRateLimited =
        res.status === 429 ||
        Boolean(data?.rateLimited) ||
        lowerRaw.includes("rate exceeded") ||
        lowerRaw.includes("rate limit") ||
        lowerRaw.includes("exceeded your current quota") ||
        lowerRaw.includes("resource_exhausted");

      if (isRateLimited) {
        setFeedback({
          type: "info",
          message:
            typeof data?.error === "string" && data.error
              ? data.error
              : "AI রেট লিমিট বা ফ্রি কোটা সাময়িকভাবে পূর্ণ হয়েছে। কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।",
        });
        return "rate_limited";
      }

      if (!res.ok || !data?.success) {
        setFeedback({
          type: "error",
          message:
            typeof data?.error === "string" && data.error
              ? data.error
              : "সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।",
        });
        return "error";
      }

      const inserted = Number(data.insertedCount ?? 0);
      const skipped = Number(data.skippedCount ?? 0);
      setChapterStatus((prev) => ({
        ...prev,
        [key]: { inserted, skipped },
      }));
      setFeedback({
        type: "success",
        message: `${sub} (${ch}): ${toBanglaNum(inserted)}টি নতুন প্রশ্ন ডেটাবেজে যুক্ত হয়েছে${
          skipped > 0 ? ` (${toBanglaNum(skipped)}টি ডুপ্লিকেট বাদ)` : ""
        }।`,
        sources: Array.isArray(data.sources) ? (data.sources as SeedSource[]) : [],
      });
      return "ok";
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      const isRateErr = /rate|quota|429/i.test(msg);
      setFeedback({
        type: isRateErr ? "info" : "error",
        message: isRateErr
          ? "AI রেট লিমিট বা ফ্রি কোটা সাময়িকভাবে পূর্ণ হয়েছে। কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।"
          : "সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে। ইন্টারনেট সংযোগ যাচাই করে আবার চেষ্টা করুন।",
      });
      return isRateErr ? "rate_limited" : "error";
    } finally {
      setBusyKey(null);
    }
  };

  const handleSeedEntireClass = async () => {
    const queue: Array<{ cls: string; sub: string; ch: string }> = [];
    for (const s of subjects) {
      for (const ch of s.chapters) {
        queue.push({ cls: selectedClass, sub: s.subject, ch });
      }
    }
    if (queue.length === 0) return;

    stopFlagRef.current = false;
    setBatchRunning(true);
    setBatchProgress({ done: 0, total: queue.length, current: "" });
    let stoppedByRateLimit = false;

    for (let i = 0; i < queue.length; i++) {
      if (stopFlagRef.current) break;
      const item = queue[i];
      setBatchProgress({ done: i, total: queue.length, current: `${item.sub} → ${item.ch}` });
      const outcome = await handleSeedChapter(item.cls, item.sub, item.ch);
      setBatchProgress({ done: i + 1, total: queue.length, current: `${item.sub} → ${item.ch}` });
      if (outcome === "rate_limited") {
        stoppedByRateLimit = true;
        break;
      }
      if (i < queue.length - 1 && !stopFlagRef.current) {
        await new Promise((r) => setTimeout(r, 6000));
      }
    }

    setBatchRunning(false);
    if (stoppedByRateLimit) {
      setFeedback({
        type: "info",
        message:
          "AI ফ্রি কোটা বা রেট লিমিট পূর্ণ হওয়ায় ব্যাচ সিডিং স্বয়ংক্রিয়ভাবে থামানো হয়েছে। কিছুক্ষণ অপেক্ষা করে বাকি অধ্যায়গুলো সিড করুন।",
      });
    } else if (stopFlagRef.current) {
      setFeedback({ type: "info", message: "ব্যাচ সিডিং মাঝপথে থামানো হয়েছে।" });
    }
  };

  if (userRole !== "ADMIN") {
    return (
      <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2 shadow-xs">
        <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto" />
        <h3 className="text-base font-extrabold text-slate-800">শুধুমাত্র অ্যাডমিনের জন্য সংরক্ষিত</h3>
        <p className="text-xs text-slate-500">
          NCTB সিলেবাসভিত্তিক অটো-সিড টুল ব্যবহার করতে অ্যাডমিন অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 font-sans">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-teal-600" />
              <h2 className="text-lg font-extrabold text-slate-900">
                NCTB অটো-সিড প্রশ্নব্যাংক (৬ষ্ঠ–১০ম)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              সার্চ-ভিত্তিক প্রশ্ন তৈরি করে সরাসরি PostgreSQL প্রশ্নব্যাংকে ডুপ্লিকেটমুক্তভাবে সংরক্ষণ করুন।
            </p>
          </div>

          <div className="flex items-center gap-2">
            {batchRunning ? (
              <button
                type="button"
                onClick={() => {
                  stopFlagRef.current = true;
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" /> থামান
              </button>
            ) : (
              <button
                type="button"
                disabled={Boolean(busyKey)}
                onClick={handleSeedEntireClass}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-sm cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" /> পুরো {selectedClass} শ্রেণি সিড করুন
              </button>
            )}
          </div>
        </div>

        {/* শ্রেণি ট্যাব ও প্রশ্ন সংখ্যা কনফিগ */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap gap-1.5">
            {CLASS_KEYS.map((cls) => (
              <button
                key={cls}
                type="button"
                disabled={batchRunning}
                onClick={() => setSelectedClass(cls)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer disabled:opacity-50 ${
                  selectedClass === cls
                    ? "bg-teal-600 text-white border-teal-600 shadow-xs"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-300"
                }`}
              >
                {cls}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-600">
            <label className="flex items-center gap-1.5">
              <span>সংক্ষিপ্ত</span>
              <input
                type="number"
                min={0}
                max={20}
                value={shortCount}
                onChange={(e) => setShortCount(Math.max(0, Math.min(20, Number(e.target.value) || 0)))}
                className="w-14 border border-slate-200 rounded-lg px-2 py-1 text-center text-slate-900 bg-white"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span>সৃজনশীল</span>
              <input
                type="number"
                min={0}
                max={10}
                value={cqCount}
                onChange={(e) => setCqCount(Math.max(0, Math.min(10, Number(e.target.value) || 0)))}
                className="w-14 border border-slate-200 rounded-lg px-2 py-1 text-center text-slate-900 bg-white"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span>MCQ</span>
              <input
                type="number"
                min={0}
                max={30}
                value={mcqCount}
                onChange={(e) => setMcqCount(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
                className="w-14 border border-slate-200 rounded-lg px-2 py-1 text-center text-slate-900 bg-white"
              />
            </label>
          </div>
        </div>

        {batchProgress && batchRunning && (
          <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 space-y-1.5 text-xs">
            <div className="flex justify-between font-bold text-teal-900">
              <span className="truncate">চলছে: {batchProgress.current}</span>
              <span>
                {toBanglaNum(batchProgress.done)} / {toBanglaNum(batchProgress.total)}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-teal-200/70 overflow-hidden">
              <div
                className="h-full bg-teal-600 transition-all"
                style={{ width: `${(batchProgress.done / Math.max(1, batchProgress.total)) * 100}%` }}
              />
            </div>
          </div>
        )}

        {feedback && (
          <div
            className={`p-3.5 rounded-xl border text-xs space-y-2 ${
              feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : feedback.type === "info"
                ? "bg-amber-50 border-amber-200 text-amber-900"
                : "bg-rose-50 border-rose-200 text-rose-900"
            }`}
          >
            <div className="flex items-start gap-2 font-bold">
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.message}</span>
            </div>
            {feedback.sources && feedback.sources.length > 0 && (
              <div className="flex flex-wrap gap-2 pl-6">
                {feedback.sources.slice(0, 5).map((src, i) => (
                  <a
                    key={i}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 border border-emerald-200 text-[11px] font-medium text-teal-800 hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span className="truncate max-w-[180px]">{src.title || src.url}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* বিষয় ও অধ্যায়ভিত্তিক কার্ড তালিকা */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {subjects.map((subj) => (
          <div
            key={subj.subject}
            className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3"
          >
            <h3 className="font-extrabold text-sm text-slate-900 border-b border-slate-100 pb-2">
              {subj.subject}
            </h3>
            <div className="space-y-2">
              {subj.chapters.map((ch) => {
                const key = `${selectedClass}|${subj.subject}|${ch}`;
                const isBusy = busyKey === key;
                const status = chapterStatus[key];
                return (
                  <div
                    key={ch}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">{ch}</p>
                      {status && (
                        <p className="text-[10px] font-bold text-emerald-700 mt-0.5">
                          যুক্ত হয়েছে: {toBanglaNum(status.inserted)}টি
                          {status.skipped > 0 ? ` · ডুপ্লিকেট বাদ: ${toBanglaNum(status.skipped)}` : ""}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(busyKey) || batchRunning}
                      onClick={() => handleSeedChapter(selectedClass, subj.subject, ch)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      {isBusy ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" /> চলছে...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3 h-3" /> সিড করুন
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
