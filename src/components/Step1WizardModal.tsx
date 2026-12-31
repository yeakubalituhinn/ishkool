import React, { useMemo, useState } from "react";
import {
  WizardConfig,
  SelectedQuestionType,
  calcConfiguredTotalCount,
  calcConfiguredTotalMarks,
  getAllowedQuestionKinds,
} from "../types/paperSettings";
import {
  ALL_CLASSES,
  CURRICULUM_3_TO_12,
  ClassLevel,
} from "../data/curriculum3To12";
import {
  BankQuestion,
  matchesClassSelection,
  normalizeBnText,
  toBanglaNum,
} from "../data/banglaQuestions";
import { DEMO_SCHOOL_NAME } from "../config/access";
import {
  Lock,
  CheckCircle2,
  ArrowRight,
  Scan,
  X,
  ChevronDown,
  AlertCircle,
} from "lucide-react";

export type StudioUserPlan = "FREE" | "STARTER" | "PRO" | "INSTITUTE";

interface Props {
  config: WizardConfig;
  setConfig: React.Dispatch<React.SetStateAction<WizardConfig>>;
  onProceedToPicker: () => void;
  onOpenPricing?: () => void;
  userPlan?: StudioUserPlan;
  unlockedSubjects?: string[];
  schoolLogo?: string | null;
  allQuestions?: BankQuestion[];
  isSchoolNameLocked?: boolean;
  darkMode?: boolean;
}

const DEFAULT_UNLOCKED_SUBJECTS = [
  "বাংলা ১ম পত্র",
  "ইসলাম ও নৈতিক শিক্ষা",
  "Physics",
];

export default function Step1WizardModal({
  config,
  setConfig,
  onProceedToPicker,
  onOpenPricing,
  userPlan = "FREE",
  unlockedSubjects = DEFAULT_UNLOCKED_SUBJECTS,
  schoolLogo,
  allQuestions = [],
  isSchoolNameLocked = false,
  darkMode = false,
}: Props) {
  const [step2Ready, setStep2Ready] = useState(false);
  const [showUpdateLog, setShowUpdateLog] = useState(false);
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [showChapterModal, setShowChapterModal] = useState(false);
  const [chapterSearch, setChapterSearch] = useState("");
  const [versionTab, setVersionTab] = useState<
    "সবগুলো" | "বাংলা ভার্শন" | "Eng Version"
  >("সবগুলো");
  const [validationErr, setValidationErr] = useState("");

  const currentClassSubjects = useMemo(
    () => CURRICULUM_3_TO_12[config.className as ClassLevel] || [],
    [config.className],
  );

  const filteredSubjects = currentClassSubjects.filter((s) =>
    versionTab === "সবগুলো"
      ? true
      : s.version === versionTab || s.version === "উভয় ভার্শন",
  );

  const activeSubjectObj = useMemo(
    () => currentClassSubjects.find((s) => s.name === config.subject),
    [currentClassSubjects, config.subject],
  );

  const availableChapters = useMemo(() => {
    const mapped = activeSubjectObj?.chapters || [];
    const seen = new Set(mapped.map(normalizeBnText));
    const list = [...mapped];
    const targetSub = normalizeBnText(config.subject);
    for (const q of allQuestions) {
      if (
        matchesClassSelection(q.className, config.className) &&
        normalizeBnText(q.subject) === targetSub &&
        q.chapter
      ) {
        const key = normalizeBnText(q.chapter);
        if (!seen.has(key)) {
          seen.add(key);
          list.push(q.chapter);
        }
      }
    }
    return list;
  }, [activeSubjectObj, config.className, config.subject, allQuestions]);

  const filteredChapters = useMemo(() => {
    const q = normalizeBnText(chapterSearch).toLowerCase();
    if (!q) return availableChapters;
    return availableChapters.filter((ch) =>
      normalizeBnText(ch).toLowerCase().includes(q),
    );
  }, [availableChapters, chapterSearch]);

  const chapterQuestionCounts = useMemo(() => {
    const targetSub = normalizeBnText(config.subject);
    const counts = new Map<string, number>();
    for (const q of allQuestions) {
      if (!matchesClassSelection(q.className, config.className)) continue;
      if (normalizeBnText(q.subject) !== targetSub) continue;
      const key = normalizeBnText(q.chapter);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [allQuestions, config.className, config.subject]);

  // সাবস্ক্রিপশন চেক: PRO বা INSTITUTE হলে সব আনলক, নতুবা শুধু unlockedSubjects
  const isSubjectSubscribed =
    userPlan === "PRO" ||
    userPlan === "INSTITUTE" ||
    unlockedSubjects.includes(config.subject);

  const displayInstituteName = isSchoolNameLocked
    ? DEMO_SCHOOL_NAME
    : config.instituteName;

  const allowedKinds = getAllowedQuestionKinds(config.questionType);
  const totalMarks = calcConfiguredTotalMarks(config);
  const totalQuestionCount = calcConfiguredTotalCount(config);

  const syncTotals = (next: WizardConfig): WizardConfig => ({
    ...next,
    targetCount: calcConfiguredTotalCount(next),
    fullMarks: calcConfiguredTotalMarks(next),
  });

  // শ্রেণি বদলালে প্রথম বিষয় ও অধ্যায় সেট
  const handleClassChange = (newClass: ClassLevel) => {
    const subs = CURRICULUM_3_TO_12[newClass] || [];
    const firstSub = subs[0];
    setChapterSearch("");
    setVersionTab("সবগুলো");
    setValidationErr("");
    setConfig((prev) =>
      syncTotals({
        ...prev,
        className: newClass,
        group: "",
        subject: firstSub?.name || "",
        chapters: firstSub?.chapters[0] ? [firstSub.chapters[0]] : [],
      }),
    );
  };

  const handleSubjectSelect = (subName: string) => {
    const subObj = currentClassSubjects.find((s) => s.name === subName);
    const mappedChapters = subObj?.chapters || [];
    const targetSub = normalizeBnText(subName);
    const dbChapters = allQuestions
      .filter(
        (q) =>
          matchesClassSelection(q.className, config.className) &&
          normalizeBnText(q.subject) === targetSub &&
          q.chapter,
      )
      .map((q) => q.chapter);
    const merged = Array.from(new Set([...mappedChapters, ...dbChapters]));

    setConfig((prev) =>
      syncTotals({
        ...prev,
        subject: subName,
        chapters: merged.length > 0 ? [merged[0]] : [],
      }),
    );
    setChapterSearch("");
    setValidationErr("");
    setShowSubjectModal(false);
  };

  const toggleChapter = (ch: string) => {
    setConfig((prev) => ({
      ...prev,
      chapters: prev.chapters.includes(ch)
        ? prev.chapters.filter((c) => c !== ch)
        : [...prev.chapters, ch],
    }));
  };

  const handleCountChange = (val: number) => {
    const safeVal = Math.max(1, Math.min(200, val || 1));
    setConfig((prev) => {
      if (prev.questionType === "বহুনির্বাচনী") {
        return syncTotals({ ...prev, mcqCount: safeVal });
      }
      if (prev.questionType === "সৃজনশীল") {
        return syncTotals({ ...prev, cqCount: safeVal });
      }
      if (prev.questionType === "সংক্ষিপ্ত") {
        return syncTotals({ ...prev, shortCount: safeVal });
      }
      return syncTotals({ ...prev, mcqCount: safeVal });
    });
  };

  const updateMarkField = (
    field:
      | "shortCount"
      | "shortMark"
      | "cqCount"
      | "cqMark"
      | "mcqCount"
      | "mcqMark",
    raw: string,
  ) => {
    const num = Math.max(0, Number(raw) || 0);
    setConfig((prev) => syncTotals({ ...prev, [field]: num }));
  };

  const handleCreateSet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!config.examName.trim()) {
      setValidationErr("অনুগ্রহ করে প্রোগ্রাম/পরীক্ষার নাম লিখুন!");
      return;
    }
    if (!isSubjectSubscribed) {
      setValidationErr(
        "নির্বাচিত বিষয়ে সাবস্ক্রিপশন নেই। অনুগ্রহ করে সাবস্ক্রাইব করুন অথবা ফ্রি বিষয় বাছুন।",
      );
      return;
    }
    setValidationErr("");
    setStep2Ready(true);
  };

  const handleSubscribeClick = () => {
    if (onOpenPricing) {
      onOpenPricing();
    }
  };

  // ধাপ ২: প্রশ্নসেট তৈরি হয়েছে স্ক্রিন (স্কুলের নাম প্রোফাইল থেকে অটো-লকড)
  if (step2Ready) {
    return (
      <div className="max-w-3xl mx-auto py-4">
        <div className="bg-white text-zinc-900 rounded-2xl shadow-xl border border-zinc-200 p-8 sm:p-10 text-center space-y-6">
          <div className="border-b border-zinc-300 pb-4 space-y-1">
            <div className="flex items-center justify-center gap-2">
              {schoolLogo && (
                <img
                  src={schoolLogo}
                  alt="প্রতিষ্ঠানের লোগো"
                  className="w-10 h-10 object-contain"
                  referrerPolicy="no-referrer"
                />
              )}
              <div className="flex items-center gap-1.5">
                <h2 className="text-xl font-extrabold">{displayInstituteName}</h2>
                <span title="প্রোফাইল থেকে স্বয়ংক্রিয়">
                  <Lock className="w-3.5 h-3.5 text-zinc-400" />
                </span>
              </div>
            </div>
            <p className="text-sm font-semibold">{config.className}</p>
            <p className="text-sm font-medium">{config.subject}</p>
            <p className="text-xs text-zinc-500">
              {config.examName} • {config.chapters.join(", ") || "সকল অধ্যায়"}
            </p>
            <div className="flex justify-between text-xs font-semibold pt-2">
              <span>সময়: {config.duration}</span>
              <span>পূর্ণমান: {toBanglaNum(totalMarks)}</span>
            </div>
          </div>

          <p className="text-xs font-medium text-zinc-600">
            প্রশ্নপত্রে কোনো প্রকার দাগ/চিহ্ন দেয়া যাবেনা।
          </p>

          <div className="py-8 space-y-3">
            <div className="inline-flex items-center gap-2 text-emerald-700 font-extrabold text-lg">
              <CheckCircle2 className="w-6 h-6" /> প্রশ্নসেট তৈরী হয়েছে!
            </div>
            <p className="text-xs text-zinc-500">
              নিচের বাটনে ক্লিক করে ডেটাবেজ থেকে প্রশ্ন যুক্ত করুন
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep2Ready(false)}
                className="px-4 py-2.5 rounded-xl border border-zinc-300 text-xs font-bold hover:bg-zinc-50 cursor-pointer"
              >
                তথ্য পরিবর্তন
              </button>
              <button
                type="button"
                onClick={onProceedToPicker}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-xl text-sm font-bold shadow-md transition cursor-pointer"
              >
                প্রশ্ন যুক্ত করুন <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-2">
      {/* macOS-স্টাইল কার্ড কন্টেইনার */}
      <div
        className={`rounded-2xl border overflow-hidden shadow-lg transition-colors ${
          darkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-zinc-200"
        }`}
      >
        {/* কার্ড টপ বার: ৩টি কালার ডট + ভার্সন */}
        <div
          className={`px-4 py-2.5 flex items-center justify-between border-b ${
            darkMode
              ? "bg-zinc-950 border-zinc-800"
              : "bg-white border-zinc-100"
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-full bg-[#FF5F56]" />
            <span className="w-3.5 h-3.5 rounded-full bg-[#FFBD2E]" />
            <span className="w-3.5 h-3.5 rounded-full bg-[#27C93F]" />
          </div>
          <span className="text-xs font-bold text-zinc-400">১.০.০</span>
        </div>

        {/* ব্যানার হেডার (ইশকুল স্টুডিও থিম) */}
        <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-zinc-900 text-white px-6 py-8 text-center relative">
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
            ১ ক্লিকে প্রশ্ন তৈরীর সফটওয়্যার!
          </h2>
          <p className="text-xs sm:text-sm text-blue-200 mt-1.5">
            স্মার্ট প্রশ্নব্যাংক, OMR ও অনলাইন পরীক্ষা শুরু করুন আজই!
          </p>

          <div className="mt-5">
            {userPlan === "FREE" ? (
              <button
                type="button"
                onClick={handleSubscribeClick}
                className="inline-block bg-white hover:bg-zinc-100 text-zinc-900 font-extrabold text-xs px-5 py-2.5 rounded-lg shadow transition cursor-pointer"
              >
                Subscribe Now!
              </button>
            ) : (
              <span className="inline-block bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold text-xs px-4 py-1.5 rounded-full">
                ✓ {userPlan} সাবস্ক্রিপশন সক্রিয় আছে
              </span>
            )}
          </div>

          <div className="mt-4 sm:mt-0 sm:absolute right-4 bottom-3 flex justify-center">
            <span className="text-[11px] font-bold bg-zinc-950/70 border border-amber-400/40 text-amber-300 px-3 py-1 rounded-full">
              • ইশকুল দিয়ে পুরো প্রতিষ্ঠান চালান
            </span>
          </div>
        </div>

        {/* ফর্ম অংশ */}
        <form
          onSubmit={handleCreateSet}
          noValidate
          className="p-6 sm:p-8 max-w-md mx-auto space-y-3 text-xs"
        >
          {/* লাইভ আপডেট ড্রপডাউন পিল */}
          <div className="text-center pb-1">
            <button
              type="button"
              onClick={() => setShowUpdateLog((prev) => !prev)}
              className={`w-full flex items-center justify-between border rounded-xl px-4 py-2.5 font-medium transition cursor-pointer ${
                darkMode
                  ? "border-zinc-700 bg-zinc-800/60 text-zinc-200"
                  : "border-zinc-200 bg-zinc-50/70 text-zinc-700"
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                <span>আপডেটেড — কিছুক্ষণ আগে</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 transition ${
                  showUpdateLog ? "rotate-180" : ""
                }`}
              />
            </button>

            {showUpdateLog && (
              <div className="mt-1.5 p-3 rounded-xl border border-blue-100 bg-blue-50/60 text-zinc-700 text-left text-[11px] space-y-1">
                <p>
                  • <strong>নবম</strong> ও <strong>দশম</strong> শ্রেণির ২৩টি
                  বিষয় ও বাংলা ১ম/২য় পত্রের সকল অধ্যায় যুক্ত হয়েছে।
                </p>
                <p>
                  • প্রোফাইল থেকে প্রতিষ্ঠানের নাম স্বয়ংক্রিয়ভাবে প্রশ্নপত্রে
                  বসবে।
                </p>
              </div>
            )}
          </div>

          {/* ১. প্রোগ্রাম/পরীক্ষার নাম (বাধ্যতামূলক *) */}
          <input
            required
            value={config.examName}
            onChange={(e) => {
              setConfig({ ...config, examName: e.target.value });
              setValidationErr("");
            }}
            placeholder="প্রোগ্রাম/পরীক্ষার নাম লিখুন *"
            className={`w-full border rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
              darkMode
                ? "bg-zinc-800 border-zinc-700 text-white"
                : "bg-white border-zinc-200 text-zinc-900"
            }`}
          />

          {/* ২. শ্রেণি ড্রপডাউন */}
          <select
            value={config.className}
            onChange={(e) => handleClassChange(e.target.value as ClassLevel)}
            className={`w-full border rounded-xl px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
              darkMode
                ? "bg-zinc-800 border-zinc-700 text-white"
                : "bg-white border-zinc-200 text-zinc-900"
            }`}
          >
            {ALL_CLASSES.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>

          {/* ৩. বিষয় সিলেক্ট বাটন */}
          <button
            type="button"
            onClick={() => setShowSubjectModal(true)}
            className={`w-full flex items-center justify-between border rounded-xl px-3.5 py-2.5 text-sm font-medium hover:border-blue-500 transition cursor-pointer ${
              darkMode
                ? "bg-zinc-800 border-zinc-700 text-white"
                : "bg-white border-zinc-200 text-zinc-900"
            }`}
          >
            <span>{config.subject || "বিষয় সিলেক্ট করুন"}</span>
            <Scan className="w-4 h-4 text-zinc-400 shrink-0" />
          </button>

          {/* ৪. অধ্যায় সিলেক্ট বাটন */}
          <button
            type="button"
            onClick={() => setShowChapterModal(true)}
            className={`w-full flex items-center justify-between border rounded-xl px-3.5 py-2.5 text-sm font-medium hover:border-blue-500 transition text-left cursor-pointer ${
              darkMode
                ? "bg-zinc-800 border-zinc-700 text-white"
                : "bg-white border-zinc-200 text-zinc-900"
            }`}
          >
            <span className="truncate pr-2">
              {config.chapters.length > 0
                ? config.chapters.join(", ")
                : "অধ্যায়"}
            </span>
            <Scan className="w-4 h-4 text-zinc-400 shrink-0" />
          </button>

          {/* ৫. টাইপ ও প্রশ্নের সংখ্যা */}
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={config.questionType}
              onChange={(e) =>
                setConfig((prev) =>
                  syncTotals({
                    ...prev,
                    questionType: e.target.value as SelectedQuestionType,
                  }),
                )
              }
              className={`border rounded-xl px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                darkMode
                  ? "bg-zinc-800 border-zinc-700 text-white"
                  : "bg-white border-zinc-200 text-zinc-900"
              }`}
            >
              <option value="বহুনির্বাচনী">বহুনির্বাচনী</option>
              <option value="সৃজনশীল">সৃজনশীল</option>
              <option value="সংক্ষিপ্ত">সংক্ষিপ্ত</option>
              <option value="সংক্ষিপ্ত + সৃজনশীল">সংক্ষিপ্ত + সৃজনশীল</option>
              <option value="সমন্বিত প্রশ্ন">সমন্বিত প্রশ্ন</option>
            </select>

            <input
              type="number"
              min={1}
              max={200}
              value={totalQuestionCount}
              onChange={(e) => handleCountChange(Number(e.target.value))}
              aria-label="প্রশ্নের সংখ্যা"
              className={`border rounded-xl px-3 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                darkMode
                  ? "bg-zinc-800 border-zinc-700 text-white"
                  : "bg-white border-zinc-200 text-zinc-900"
              }`}
            />
          </div>

          {/* সমন্বিত বা সংক্ষিপ্ত+সৃজনশীল হলে মার্কিং ব্রেকডাউন */}
          {(config.questionType === "সংক্ষিপ্ত + সৃজনশীল" ||
            config.questionType === "সমন্বিত প্রশ্ন") && (
            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-800 space-y-2">
              <div className="flex justify-between font-bold">
                <span>মার্কিং বণ্টন:</span>
                <span className="text-blue-700">
                  পূর্ণমান: {toBanglaNum(totalMarks)}
                </span>
              </div>
              {allowedKinds.includes("সংক্ষিপ্ত") && (
                <div className="grid grid-cols-3 gap-1.5 items-center">
                  <span>সংক্ষিপ্ত:</span>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={config.shortCount}
                    onChange={(e) => updateMarkField("shortCount", e.target.value)}
                    className="border border-zinc-200 rounded p-1 bg-white text-center font-bold"
                    placeholder="টি"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={config.shortMark}
                    onChange={(e) => updateMarkField("shortMark", e.target.value)}
                    className="border border-zinc-200 rounded p-1 bg-white text-center font-bold"
                    placeholder="নম্বর"
                  />
                </div>
              )}
              {allowedKinds.includes("সৃজনশীল") && (
                <div className="grid grid-cols-3 gap-1.5 items-center">
                  <span>সৃজনশীল:</span>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={config.cqCount}
                    onChange={(e) => updateMarkField("cqCount", e.target.value)}
                    className="border border-zinc-200 rounded p-1 bg-white text-center font-bold"
                    placeholder="টি"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={config.cqMark}
                    onChange={(e) => updateMarkField("cqMark", e.target.value)}
                    className="border border-zinc-200 rounded p-1 bg-white text-center font-bold"
                    placeholder="নম্বর"
                  />
                </div>
              )}
              {allowedKinds.includes("বহুনির্বাচনী") && (
                <div className="grid grid-cols-3 gap-1.5 items-center">
                  <span>বহুনির্বাচনী:</span>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={config.mcqCount}
                    onChange={(e) => updateMarkField("mcqCount", e.target.value)}
                    className="border border-zinc-200 rounded p-1 bg-white text-center font-bold"
                    placeholder="টি"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={config.mcqMark}
                    onChange={(e) => updateMarkField("mcqMark", e.target.value)}
                    className="border border-zinc-200 rounded p-1 bg-white text-center font-bold"
                    placeholder="নম্বর"
                  />
                </div>
              )}
            </div>
          )}

          {/* ৬. সাবস্ক্রিপশন সতর্কবার্তা (হলুদ/ক্রিম বার) */}
          {!isSubjectSubscribed && (
            <div className="bg-[#FAF5DC] border border-amber-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-zinc-800 font-semibold">
                সিলেক্টেড বিষয়ে সাবস্ক্রিপশন নেই
              </span>
              <button
                type="button"
                onClick={handleSubscribeClick}
                className="bg-emerald-500 hover:bg-emerald-600 text-white px-3 py-1.5 rounded-lg font-bold transition shrink-0 cursor-pointer"
              >
                Subscribe
              </button>
            </div>
          )}

          {/* প্রোফাইলের স্কুল লক তথ্য */}
          <div
            className={`flex items-center justify-between px-3 py-2 rounded-xl border text-[11px] ${
              darkMode
                ? "bg-zinc-800/70 border-zinc-700 text-zinc-300"
                : "bg-zinc-50 border-zinc-200/80 text-zinc-600"
            }`}
          >
            <span className="truncate">
              প্রতিষ্ঠান: <strong>{displayInstituteName}</strong>
            </span>
            <span title="প্রোফাইল থেকে স্বয়ংক্রিয়">
              <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            </span>
          </div>

          {validationErr && (
            <p className="text-rose-600 font-bold flex items-center gap-1 justify-center text-center">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />{" "}
              <span>{validationErr}</span>
            </p>
          )}

          {/* ৭. মূল সবুজ বাটন */}
          <button
            type="submit"
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl text-sm font-extrabold shadow-md shadow-emerald-600/20 transition cursor-pointer"
          >
            প্রশ্ন তৈরী করুন
          </button>
        </form>
      </div>

      {/* বিষয় সিলেক্ট মডাল */}
      {showSubjectModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowSubjectModal(false)}
        >
          <div
            className="bg-white text-zinc-900 w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b bg-zinc-50 shrink-0">
              <span className="font-bold text-sm">
                {config.className} — বিষয় সিলেক্ট করুন
              </span>
              <button
                type="button"
                onClick={() => setShowSubjectModal(false)}
                className="p-1 rounded-lg hover:bg-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap justify-center gap-2 p-3 border-b shrink-0">
              {(["সবগুলো", "বাংলা ভার্শন", "Eng Version"] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setVersionTab(tab)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                      versionTab === tab
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-white text-zinc-600 border-zinc-200 hover:border-emerald-300"
                    }`}
                  >
                    {tab}
                  </button>
                ),
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y">
              {filteredSubjects.map((sub) => {
                const selected = config.subject === sub.name;
                const unlocked =
                  userPlan === "PRO" ||
                  userPlan === "INSTITUTE" ||
                  unlockedSubjects.includes(sub.name);

                return (
                  <div
                    key={sub.name}
                    onClick={() => handleSubjectSelect(sub.name)}
                    className={`flex items-center justify-between px-5 py-3 cursor-pointer hover:bg-emerald-50/50 transition ${
                      selected ? "bg-emerald-50" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-zinc-100 flex items-center justify-center font-bold text-sm shrink-0">
                        {sub.icon}
                      </span>
                      <div className="min-w-0">
                        <span className="text-sm font-semibold block truncate">
                          {sub.name}
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          {sub.group}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      {!unlocked && <Lock className="w-4 h-4 text-amber-500" />}
                      <input
                        type="checkbox"
                        checked={selected}
                        readOnly
                        className="w-4 h-4 accent-emerald-600"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* অধ্যায় সিলেক্ট মডাল */}
      {showChapterModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowChapterModal(false)}
        >
          <div
            className="bg-white text-zinc-900 w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b bg-zinc-50 gap-2 shrink-0">
              <span className="font-bold text-sm truncate">
                {config.subject} — অধ্যায় সিলেক্ট
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, chapters: [] }))}
                  className="text-xs font-bold text-zinc-500 hover:text-rose-600 cursor-pointer"
                >
                  সকল অধ্যায়
                </button>
                <button
                  type="button"
                  onClick={() => setShowChapterModal(false)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 rounded-lg text-xs font-bold cursor-pointer"
                >
                  সম্পন্ন
                </button>
              </div>
            </div>

            <div className="px-4 py-2.5 border-b bg-white shrink-0">
              <input
                type="text"
                value={chapterSearch}
                onChange={(e) => setChapterSearch(e.target.value)}
                placeholder="অধ্যায় বা পরিচ্ছেদ খুঁজুন..."
                className="w-full border border-zinc-200 focus:border-emerald-500 focus:outline-none rounded-xl px-3 py-2 text-xs font-medium bg-zinc-50 focus:bg-white transition"
              />
            </div>

            <div className="flex-1 overflow-y-auto divide-y">
              {filteredChapters.length === 0 ? (
                <p className="p-6 text-center text-xs text-zinc-500">
                  {availableChapters.length === 0
                    ? "এই বিষয়ের জন্য কোনো নির্দিষ্ট অধ্যায় তালিকা নেই। সকল প্রশ্ন দেখানো হবে।"
                    : "কোনো অধ্যায় খুঁজে পাওয়া যায়নি।"}
                </p>
              ) : (
                filteredChapters.map((ch) => {
                  const checked = config.chapters.includes(ch);
                  const count =
                    chapterQuestionCounts.get(normalizeBnText(ch)) || 0;
                  return (
                    <label
                      key={ch}
                      className="flex items-center justify-between gap-4 px-5 py-3 cursor-pointer hover:bg-zinc-50 text-sm"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleChapter(ch)}
                          className="w-4 h-4 accent-emerald-600 shrink-0"
                        />
                        <span className="font-medium leading-snug">{ch}</span>
                      </span>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums shrink-0 ml-2 ${
                          count > 0
                            ? "bg-zinc-100 text-zinc-700 border border-zinc-200/80"
                            : "bg-zinc-50 text-zinc-400 border border-zinc-100"
                        }`}
                      >
                        {toBanglaNum(count)}টি প্রশ্ন
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
