import React, { useEffect, useState, useMemo } from "react";
import {
  BankQuestion,
  BANGLA_LETTERS,
  BOARD_LIST,
  SPECIAL_SEARCH_OPTIONS,
  matchesClassSelection,
  normalizeBnText,
  toBanglaNum,
} from "../data/banglaQuestions";
import {
  WizardConfig,
  getAllowedQuestionKinds,
} from "../types/paperSettings";
import MathRenderer from "./MathRenderer";
import {
  Search,
  Eye,
  Save,
  CheckSquare,
  Flame,
  MessageSquareWarning,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  CheckCircle2,
  Check,
  SlidersHorizontal,
  X,
} from "lucide-react";

interface Props {
  config: WizardConfig;
  allQuestions: BankQuestion[];
  selectedIds: string[];
  setSelectedIds: React.Dispatch<React.SetStateAction<string[]>>;
  onGoToEditor: () => void;
}

const PAGE_SIZE = 10;

export default function Step3QuestionPicker({
  config,
  allQuestions,
  selectedIds,
  setSelectedIds,
  onGoToEditor,
}: Props) {
  const [dbSource, setDbSource] = useState<"ইশকুল" | "আমার প্রশ্ন" | "আমাদের প্রশ্ন">("ইশকুল");
  const [keyword, setKeyword] = useState("");
  const [uniqueMode, setUniqueMode] = useState<"ইউনিক মোড" | "কমন প্রশ্ন">("ইউনিক মোড");
  const [specialTags, setSpecialTags] = useState<string[]>([]);
  const [kindFilter, setKindFilter] = useState<string>("সকল");
  const [yearFilter, setYearFilter] = useState("সকল");
  const [selectedBoards, setSelectedBoards] = useState<string[]>([]);
  const [openExplanationId, setOpenExplanationId] = useState<string | null>(null);
  const [reportedId, setReportedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const toggleItem = (list: string[], val: string, setter: (v: string[]) => void) => {
    setPage(1);
    setter(list.includes(val) ? list.filter((i) => i !== val) : [...list, val]);
  };

  const allowedKinds = useMemo(
    () => getAllowedQuestionKinds(config.questionType),
    [config.questionType]
  );

  // নির্বাচিত টাইপ লক বদলালে ডান পাশের টাইপ ফিল্টার রিসেট
  useEffect(() => {
    if (kindFilter !== "সকল" && !allowedKinds.includes(kindFilter as never)) {
      setKindFilter("সকল");
    }
  }, [allowedKinds, kindFilter]);

  const strictPool = useMemo(() => {
    const targetSub = normalizeBnText(config.subject);
    const targetChapters = config.chapters.map(normalizeBnText);

    return allQuestions.filter((q) => {
      // ১. শ্রেণি ও বিষয় অবশ্যই মিলতে হবে
      if (!matchesClassSelection(q.className, config.className)) return false;
      if (normalizeBnText(q.subject) !== targetSub) return false;

      // ২. অধ্যায় সিলেক্ট করা থাকলে শুধু সেই অধ্যায়ের প্রশ্ন
      if (targetChapters.length > 0 && !targetChapters.includes(normalizeBnText(q.chapter))) {
        return false;
      }

      // ৩. সেটআপ করা টাইপ অনুযায়ী প্রশ্ন লক
      if (!allowedKinds.includes(q.kind)) return false;

      return true;
    });
  }, [allQuestions, config.className, config.subject, config.chapters, allowedKinds]);

  const sourcePool = useMemo(() => {
    return strictPool.filter((q) => {
      if (dbSource === "আমার প্রশ্ন" && q.source !== "mine") return false;
      return true;
    });
  }, [strictPool, dbSource]);

  const kindCounts = useMemo(() => {
    const counts: Record<string, number> = { সকল: sourcePool.length };
    for (const k of allowedKinds) {
      counts[k] = sourcePool.filter((q) => q.kind === k).length;
    }
    return counts;
  }, [sourcePool, allowedKinds]);

  const specialTagCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const tag of SPECIAL_SEARCH_OPTIONS) {
      counts[tag] = sourcePool.filter((q) => q.tags.includes(tag as never)).length;
    }
    return counts;
  }, [sourcePool]);

  const availableYears = useMemo(() => {
    const years = new Set<string>(["২০২৬", "২০২৫", "২০২৪", "২০২৩"]);
    for (const q of sourcePool) {
      if (q.year) years.add(toBanglaNum(q.year));
      for (const y of q.years || []) years.add(toBanglaNum(y));
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [sourcePool]);

  const yearCounts = useMemo(() => {
    const byKind =
      kindFilter === "সকল" ? sourcePool : sourcePool.filter((q) => q.kind === kindFilter);
    const counts: Record<string, number> = { সকল: byKind.length };
    for (const yr of availableYears) {
      counts[yr] = byKind.filter((q) => {
        const matchesSingle = q.year && toBanglaNum(q.year) === yr;
        const matchesMulti = (q.years || []).some((y) => toBanglaNum(y) === yr);
        return Boolean(matchesSingle || matchesMulti);
      }).length;
    }
    return counts;
  }, [sourcePool, kindFilter, availableYears]);

  const boardCounts = useMemo(() => {
    const base = sourcePool.filter((q) => {
      if (kindFilter !== "সকল" && q.kind !== kindFilter) return false;
      if (yearFilter !== "সকল") {
        const matchesSingle = q.year && toBanglaNum(q.year) === yearFilter;
        const matchesMulti = (q.years || []).some((y) => toBanglaNum(y) === yearFilter);
        if (!matchesSingle && !matchesMulti) return false;
      }
      return true;
    });
    const counts: Record<string, number> = {};
    for (const b of BOARD_LIST) {
      counts[b] = base.filter((q) => q.board === b).length;
    }
    return counts;
  }, [sourcePool, kindFilter, yearFilter]);

  const filteredQuestions = useMemo(() => {
    return strictPool.filter((q) => {
      if (dbSource === "আমার প্রশ্ন" && q.source !== "mine") return false;
      if (kindFilter !== "সকল" && q.kind !== kindFilter) return false;
      if (yearFilter !== "সকল") {
        const matchesSingle = q.year && toBanglaNum(q.year) === yearFilter;
        const matchesMulti = (q.years || []).some((y) => toBanglaNum(y) === yearFilter);
        if (!matchesSingle && !matchesMulti) return false;
      }
      if (selectedBoards.length > 0 && (!q.board || !selectedBoards.includes(q.board))) {
        return false;
      }
      if (specialTags.length > 0 && !specialTags.some((t) => q.tags.includes(t as never))) {
        return false;
      }
      if (keyword.trim()) {
        const kw = keyword.trim().toLowerCase();
        const inStem = q.stem.toLowerCase().includes(kw);
        const inOpts = (q.options || []).some((o) => o.toLowerCase().includes(kw));
        if (!inStem && !inOpts) return false;
      }
      if (uniqueMode === "কমন প্রশ্ন" && !q.isImportant && !q.tags.includes("রিপিটেড বোর্ড প্রশ্ন")) {
        return false;
      }
      return true;
    });
  }, [strictPool, dbSource, kindFilter, yearFilter, selectedBoards, specialTags, keyword, uniqueMode]);

  const selectedInPool = useMemo(
    () => strictPool.filter((q) => selectedIds.includes(q.id)),
    [strictPool, selectedIds]
  );
  const selectedTotalMarks = useMemo(() => {
    return (
      selectedInPool.filter((q) => q.kind === "সংক্ষিপ্ত").length * (config.shortMark || 0) +
      selectedInPool.filter((q) => q.kind === "সৃজনশীল").length * (config.cqMark || 0) +
      selectedInPool.filter((q) => q.kind === "বহুনির্বাচনী").length * (config.mcqMark || 0)
    );
  }, [selectedInPool, config.shortMark, config.cqMark, config.mcqMark]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedQuestions = filteredQuestions.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const toggleSelectQuestion = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllVisible = () => {
    const visibleIds = filteredQuestions.map((q) => q.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleReport = (id: string) => {
    setReportedId(id);
    setTimeout(() => {
      setReportedId((cur) => (cur === id ? null : cur));
    }, 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
      {/* মোবাইল ও ট্যাব ফিল্টার টগল বাটন */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setShowMobileFilters((v) => !v)}
          className="w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl border border-slate-200 bg-white shadow-xs text-xs font-extrabold text-slate-800 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-teal-600" />
            এডভান্সড ফিল্টার ও সার্চ
            {(specialTags.length > 0 || selectedBoards.length > 0 || yearFilter !== "সকল" || kindFilter !== "সকল" || keyword.trim() !== "") && (
              <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-[10px] font-bold">
                সক্রিয়
              </span>
            )}
          </span>
          {showMobileFilters ? (
            <X className="w-4 h-4 text-slate-500" />
          ) : (
            <span className="text-[11px] font-bold text-teal-700">খুলুন</span>
          )}
        </button>
      </div>

      {/* বাম ও মাঝ অংশ: প্রশ্ন তালিকা */}
      <div className="order-2 lg:order-1 lg:col-span-8 space-y-4">
        {/* টপ একশন বার */}
        <div className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-extrabold text-base text-slate-900">{config.examName}</h3>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
              {toBanglaNum(selectedInPool.length)}টি নির্বাচিত · পূর্ণমান {toBanglaNum(selectedTotalMarks)}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={selectAllVisible}
              className="flex items-center gap-1.5 border border-slate-300 px-3 py-1.5 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5" /> সব নির্বাচন
            </button>
            <button
              type="button"
              onClick={onGoToEditor}
              className="flex items-center gap-1.5 border border-slate-300 px-3 py-1.5 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" /> প্রিভিউ
            </button>
            <button
              type="button"
              onClick={onGoToEditor}
              className="flex items-center gap-1.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white px-4 py-1.5 rounded-xl text-xs font-bold shadow-sm cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> সেভ ও এগিয়ে যান
            </button>
          </div>
        </div>

        {/* কঠোর ফিল্টার লক নির্দেশিকা */}
        <div className="bg-teal-50/80 border border-teal-200/80 text-teal-950 py-2 px-4 rounded-xl text-xs font-semibold flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span>
            লক করা বিষয়: <strong>{config.subject}</strong>
          </span>
          <span>•</span>
          <span>
            অধ্যায়: <strong>{config.chapters.length > 0 ? config.chapters.join(", ") : "সকল অধ্যায়"}</strong>
          </span>
          <span>•</span>
          <span>
            টাইপ: <strong>{config.questionType}</strong>
          </span>
        </div>

        {reportedId && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 justify-center">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            রিপোর্ট জমা হয়েছে। আপনার সহযোগিতার জন্য ধন্যবাদ!
          </div>
        )}

        {/* প্রশ্ন কার্ডসমূহ */}
        {pagedQuestions.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-2">
            <p className="text-rose-600 font-bold text-base">কোনো প্রশ্ন খুঁজে পাওয়া যায়নি!</p>
            <p className="text-xs text-slate-500">ডান পাশের ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।</p>
            <button
              type="button"
              onClick={() => {
                setDbSource("ইশকুল");
                setKeyword("");
                setUniqueMode("ইউনিক মোড");
                setSpecialTags([]);
                setKindFilter("সকল");
                setYearFilter("সকল");
                setSelectedBoards([]);
                setPage(1);
              }}
              className="mt-2 px-4 py-2 bg-teal-600 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              সব ফিল্টার রিসেট করুন
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {pagedQuestions.map((q, idx) => {
              const isSelected = selectedIds.includes(q.id);
              const showExp = openExplanationId === q.id;
              const qNumber = (safePage - 1) * PAGE_SIZE + idx + 1;
              return (
                <div
                  key={q.id}
                  onClick={() => toggleSelectQuestion(q.id)}
                  className={`rounded-2xl border-2 p-4 sm:p-5 cursor-pointer transition-all text-left relative ${
                    isSelected
                      ? "border-red-600 bg-red-50/70 ring-2 ring-red-200/80 shadow-sm"
                      : "border-slate-200/80 bg-white hover:border-red-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSpecialTags([]);
                          setYearFilter("সকল");
                          setSelectedBoards([]);
                          setUniqueMode("ইউনিক মোড");
                          setPage(1);
                        }}
                        title="সকল প্রশ্ন দেখুন"
                        className={`text-[11px] font-bold px-3 py-1 rounded-r-full -ml-5 text-white transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-gradient-to-r from-red-600 to-rose-600"
                            : "bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700"
                        }`}
                      >
                        {q.tags.includes("রিপিটেড বোর্ড প্রশ্ন")
                          ? "রিপিটেড বোর্ড প্রশ্ন"
                          : q.tags.includes("নির্বাচনী প্রশ্ন")
                          ? "নির্বাচনী প্রশ্ন"
                          : "সকল প্রশ্ন"}
                      </button>
                      {(q.board || q.years?.length || q.year) && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            isSelected
                              ? "text-red-700 bg-red-100/90"
                              : "text-slate-500 bg-slate-100"
                          }`}
                        >
                          {q.board || ""}{" "}
                          {q.years && q.years.length > 0 ? q.years.join(", ") : q.year || ""}
                        </span>
                      )}
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-white bg-red-600 px-2.5 py-0.5 rounded-full shadow-xs">
                          <Check className="w-3 h-3 stroke-[3]" /> নির্বাচিত
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {q.explanation && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenExplanationId(showExp ? null : q.id);
                          }}
                          className="text-[11px] font-bold bg-emerald-600 text-white px-2.5 py-1 rounded-lg hover:bg-emerald-700 cursor-pointer"
                        >
                          {showExp ? "ব্যাখ্যা বন্ধ" : "ব্যাখ্যা দেখুন"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleReport(q.id);
                        }}
                        title="ভুল রিপোর্ট করুন"
                        className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-red-100 text-red-600 hover:bg-red-200"
                            : "bg-slate-100 text-slate-500 hover:text-rose-600"
                        }`}
                      >
                        <MessageSquareWarning className="w-3.5 h-3.5" />
                      </button>
                      <span
                        aria-hidden="true"
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all border-2 ${
                          isSelected
                            ? "bg-red-600 border-red-600 text-white shadow-xs"
                            : "bg-white border-slate-300 text-transparent"
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3.2]" />
                      </span>
                    </div>
                  </div>

                  {/* প্রশ্ন ও বহুপদী স্টেটমেন্ট */}
                  <p
                    className={`text-sm font-semibold leading-relaxed mb-2 flex items-start gap-2 ${
                      isSelected ? "text-red-900" : "text-slate-900"
                    }`}
                  >
                    <span className="flex-1 min-w-0">
                      <span className={isSelected ? "text-red-700 font-extrabold" : ""}>
                        {toBanglaNum(qNumber)}.
                      </span>{" "}
                      <MathRenderer text={q.stem} />
                    </span>
                  </p>
                  {q.statements && (
                    <div className="pl-4 text-xs space-y-0.5 mb-2 font-medium text-slate-700">
                      {q.statements.map((st, i) => (
                        <p key={i}>{st}</p>
                      ))}
                      <p className="font-bold pt-1">নিচের কোনটি সঠিক?</p>
                    </div>
                  )}

                  {/* অপশনসমূহ (সঠিক উত্তর হাইলাইটসহ) */}
                  {q.options && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 text-xs">
                      {q.options.map((opt, oIdx) => {
                        const isCorrect = q.correctIndex === oIdx;
                        return (
                          <div
                            key={oIdx}
                            className="flex items-center gap-2 p-2.5 rounded-xl border bg-slate-50 border-slate-200/70"
                          >
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                                isCorrect
                                  ? "bg-slate-900 text-white"
                                  : "border border-slate-400 text-slate-600"
                              }`}
                            >
                              {BANGLA_LETTERS[oIdx]}
                            </span>
                            <MathRenderer text={opt} />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* সৃজনশীল অংশ */}
                  {q.cqParts && (
                    <div className="pl-4 text-xs space-y-1 mt-2 text-slate-700">
                      <p>ক) {q.cqParts.k}</p>
                      <p>খ) {q.cqParts.kh}</p>
                      <p>গ) {q.cqParts.g}</p>
                      <p>ঘ) {q.cqParts.gh}</p>
                    </div>
                  )}

                  {showExp && q.explanation && (
                    <div className="mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs">
                      <strong>ব্যাখ্যা:</strong> <MathRenderer text={q.explanation} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination & Top */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={onGoToEditor}
            className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save &amp; Edit Paper
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border bg-white text-slate-700 text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <span className="text-xs font-bold text-slate-500">
              {toBanglaNum(safePage)} / {toBanglaNum(totalPages)}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border bg-white text-slate-700 text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="px-3 py-1.5 rounded-lg border bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            Top <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ডান পাশ: এডভান্সড ফিল্টার মেনু */}
      <aside
        className={`${
          showMobileFilters ? "block" : "hidden"
        } lg:block order-1 lg:order-2 lg:col-span-4 space-y-4 text-left lg:sticky lg:top-20 lg:max-h-[calc(100vh-5.75rem)] lg:overflow-y-auto`}
      >
        <div className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm space-y-4 text-xs">
          <h4 className="font-extrabold text-sm text-center border-b pb-2.5 text-slate-900">
            এডভান্সড ফিল্টার মেনু
          </h4>

          {/* প্রশ্নের ডেটাবেজ */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="font-bold text-teal-700">প্রশ্নের ডেটাবেজ</p>
              <span className="text-[9px] font-black bg-emerald-600 text-white px-1.5 py-0.5 rounded uppercase">
                NEW
              </span>
            </div>
            {(["ইশকুল", "আমার প্রশ্ন", "আমাদের প্রশ্ন"] as const).map((src) => (
              <label key={src} className="flex items-center gap-2 cursor-pointer py-0.5">
                <input
                  type="radio"
                  checked={dbSource === src}
                  onChange={() => {
                    setDbSource(src);
                    setPage(1);
                  }}
                  className="accent-teal-600"
                />
                <span>{src === "ইশকুল" ? "ইশকুল ডেটাবেজ" : src}</span>
              </label>
            ))}
          </div>

          {/* কিওয়ার্ড সার্চ */}
          <div className="flex gap-1.5">
            <input
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
              placeholder="কিওয়ার্ড সার্চ করুন"
              className="flex-1 border border-slate-200 focus:border-teal-500 focus:outline-none rounded-xl px-3 py-2 bg-transparent"
            />
            <button
              type="button"
              onClick={() => setPage(1)}
              className="bg-slate-100 hover:bg-slate-200 px-3 rounded-xl font-bold flex items-center gap-1 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-slate-700" />
            </button>
          </div>

          {/* ইউনিক মোড / কমন প্রশ্ন */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-2 text-center">
            <div className="flex justify-center gap-1.5">
              {(["ইউনিক মোড", "কমন প্রশ্ন"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setUniqueMode(m);
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-full font-bold cursor-pointer transition ${
                    uniqueMode === m
                      ? "bg-teal-600 text-white"
                      : "border border-slate-300 bg-white text-slate-600"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              {uniqueMode === "ইউনিক মোড"
                ? "পূর্বের প্রশ্ন বাদ দিয়ে নতুন প্রশ্ন তৈরি হবে, একটি পরীক্ষার সাথে অন্য পরীক্ষার প্রশ্ন মিলবে না।"
                : "গুরুত্বপূর্ণ ও কমন বোর্ড প্রশ্নগুলো অগ্রাধিকার পাবে।"}
            </p>
          </div>

          {/* সেরা ৫০০ প্রশ্ন (A+ Focused — বর্তমান লক ফিল্টারের মধ্যে) */}
          <button
            type="button"
            onClick={() =>
              setSelectedIds(
                strictPool
                  .filter((q) => q.isImportant || q.tags.includes("রিপিটেড বোর্ড প্রশ্ন"))
                  .map((q) => q.id)
              )
            }
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Flame className="w-4 h-4 text-amber-300" /> A+ FOCUSED — গুরুত্বপূর্ণ প্রশ্ন
          </button>

          {/* ইশকুল স্পেশাল সার্চ */}
          <div className="space-y-1.5 border-t pt-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-slate-800">ইশকুল স্পেশাল সার্চ</p>
              <button
                type="button"
                onClick={() => {
                  setSpecialTags([]);
                  setYearFilter("সকল");
                  setSelectedBoards([]);
                  setPage(1);
                }}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer ${
                  specialTags.length === 0 && yearFilter === "সকল" && selectedBoards.length === 0
                    ? "bg-teal-600 text-white border-teal-600"
                    : "bg-white text-teal-700 border-teal-300 hover:bg-teal-50"
                }`}
              >
                সকল প্রশ্ন
              </button>
            </div>
            {SPECIAL_SEARCH_OPTIONS.map((tag) => {
              const count = specialTagCounts[tag] || 0;
              return (
                <label key={tag} className="flex items-center justify-between gap-3 cursor-pointer py-0.5">
                  <span className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={specialTags.includes(tag)}
                      onChange={() => toggleItem(specialTags, tag, setSpecialTags)}
                      className="accent-teal-600 shrink-0"
                    />
                    <span className="truncate">{tag}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0 ml-2">
                    {(tag === "অনুশীলনী" || tag === "নির্বাচনী প্রশ্ন") && (
                      <span className="text-[9px] font-black bg-emerald-600 text-white px-1.5 py-0.5 rounded uppercase">
                        NEW
                      </span>
                    )}
                    <span
                      className={`min-w-[26px] text-center text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                        count > 0
                          ? "bg-slate-100 text-slate-700"
                          : "bg-slate-50 text-slate-400"
                      }`}
                    >
                      {toBanglaNum(count)}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>

          {/* টাইপ ফিল্টার (কেবল নির্বাচিত লক টাইপগুলোর মধ্যেই) */}
          <div className="space-y-1.5 border-t pt-3">
            <p className="font-bold text-slate-800">প্রশ্নের টাইপ</p>
            {(["সকল", ...allowedKinds] as const).map((k) => {
              const count = kindCounts[k] || 0;
              return (
                <label key={k} className="flex items-center justify-between gap-3 cursor-pointer py-0.5">
                  <span className="flex items-center gap-2 min-w-0">
                    <input
                      type="radio"
                      checked={kindFilter === k}
                      onChange={() => {
                        setKindFilter(k);
                        setPage(1);
                      }}
                      className="accent-teal-600 shrink-0"
                    />
                    <span>{k}</span>
                  </span>
                  <span
                    className={`min-w-[26px] text-center text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums shrink-0 ml-2 ${
                      count > 0
                        ? "bg-slate-100 text-slate-700"
                        : "bg-slate-50 text-slate-400"
                    }`}
                  >
                    {toBanglaNum(count)}
                  </span>
                </label>
              );
            })}
          </div>

          {/* বোর্ড ও সাল ফিল্টার */}
          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center justify-between">
              <p className="font-bold text-slate-800">বোর্ড ও সাল</p>
              <span className="text-[9px] font-black bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded uppercase">
                HOT
              </span>
            </div>
            <select
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setPage(1);
              }}
              className="w-full border border-slate-200 rounded-xl p-2 bg-white"
            >
              <option value="সকল">
                সকল সাল (Year) — {toBanglaNum(yearCounts["সকল"] || 0)}টি
              </option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr} ({toBanglaNum(yearCounts[yr] || 0)}টি)
                </option>
              ))}
            </select>
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-3 gap-y-2">
              {BOARD_LIST.map((b) => {
                const count = boardCounts[b] || 0;
                return (
                  <label key={b} className="flex items-center justify-between gap-2 cursor-pointer min-w-0">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={selectedBoards.includes(b)}
                        onChange={() => toggleItem(selectedBoards, b, setSelectedBoards)}
                        className="accent-teal-600 shrink-0"
                      />
                      <span className="truncate">{b}</span>
                    </span>
                    <span
                      className={`min-w-[22px] text-center text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums shrink-0 ${
                        count > 0
                          ? "bg-slate-100 text-slate-700"
                          : "bg-slate-50 text-slate-400"
                      }`}
                    >
                      {toBanglaNum(count)}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
