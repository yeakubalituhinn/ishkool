import React, { useMemo, useState } from "react";
import {
  Sparkles,
  FileText,
  AlertCircle,
  Filter,
  Plus,
  Check,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Lock,
  Trash2,
} from "lucide-react";
import { QuestionPaper, SchoolProfile } from "../types";
import { SidebarTab } from "./Sidebar";
import { DEMO_SCHOOL_NAME } from "../config/access";

interface BatchGeneratorSectionProps {
  schoolProfile: SchoolProfile | null;
  onTabChange: (tab: SidebarTab) => void;
  onSelectHistory: (paper: QuestionPaper) => void;
  onBatchPaperGenerated?: (params: any, paper: QuestionPaper) => void;
  isSchoolNameLocked?: boolean;
}

interface BatchItem {
  id: string;
  classLevel: string;
  subject: string;
  status: "idle" | "generating" | "success" | "error";
  error?: string;
  paper?: QuestionPaper;
}

const ALL_CLASSES = [
  "তৃতীয় শ্রেণী",
  "চতুর্থ শ্রেণী",
  "পঞ্চম শ্রেণী",
  "ষষ্ঠ শ্রেণী",
  "সপ্তম শ্রেণী",
  "অষ্টম শ্রেণী",
  "নবম শ্রেণী",
  "দশম শ্রেণী",
  "একাদশ শ্রেণী",
  "দ্বাদশ শ্রেণী",
];

const CLASS_GROUPS = [
  { label: "প্রাথমিক (৩–৫)", classes: ["তৃতীয় শ্রেণী", "চতুর্থ শ্রেণী", "পঞ্চম শ্রেণী"] },
  { label: "নিম্ন মাধ্যমিক (৬–৮)", classes: ["ষষ্ঠ শ্রেণী", "সপ্তম শ্রেণী", "অষ্টম শ্রেণী"] },
  { label: "মাধ্যমিক (৯–১০)", classes: ["নবম শ্রেণী", "দশম শ্রেণী"] },
  { label: "উচ্চ মাধ্যমিক (১১–১২)", classes: ["একাদশ শ্রেণী", "দ্বাদশ শ্রেণী"] },
];

const DEFAULT_SUBJECTS = [
  "বাংলা ১ম পত্র",
  "বাংলা ২য় পত্র",
  "English",
  "গণিত",
  "বিজ্ঞান",
  "তথ্য ও যোগাযোগ প্রযুক্তি",
  "বাংলাদেশ ও বিশ্বপরিচয়",
  "পদার্থবিজ্ঞান",
  "রসায়ন",
  "জীববিজ্ঞান",
  "ইসলাম ও নৈতিক শিক্ষা",
  "হিসাববিজ্ঞান",
];

const QUESTION_TYPE_OPTIONS = [
  { key: "mcq", label: "MCQ" },
  { key: "cq", label: "সৃজনশীল (CQ)" },
  { key: "short", label: "সংক্ষিপ্ত" },
  { key: "broad", label: "রচনামূলক" },
  { key: "fillIn", label: "শূন্যস্থান" },
  { key: "trueFalse", label: "সত্য-মিথ্যা" },
];

export default function BatchGeneratorSection({
  schoolProfile,
  onTabChange,
  onSelectHistory,
  onBatchPaperGenerated,
  isSchoolNameLocked = false,
}: BatchGeneratorSectionProps) {
  const schoolName = isSchoolNameLocked
    ? DEMO_SCHOOL_NAME
    : schoolProfile?.schoolName || "ইশকুল আদর্শ উচ্চ বিদ্যালয়";
  const schoolAddress = schoolProfile?.schoolAddress || "জগন্নাথপুর, সুনামগঞ্জ, সিলেট";

  const [batchClasses, setBatchClasses] = useState<string[]>(["অষ্টম শ্রেণী"]);
  const [availableSubjects, setAvailableSubjects] = useState<string[]>(DEFAULT_SUBJECTS);
  const [batchSubjects, setBatchSubjects] = useState<string[]>(["বিজ্ঞান", "গণিত"]);
  const [customSubjectInput, setCustomSubjectInput] = useState<string>("");

  const [batchExamName, setBatchExamName] = useState("বার্ষিক পরীক্ষা - ২০২৬");
  const [batchTotalMarks, setBatchTotalMarks] = useState<number>(100);
  const [batchDuration, setBatchDuration] = useState<string>("২ ঘণ্টা ৩০ মিনিট");
  const [batchQuestionTypes, setBatchQuestionTypes] = useState<string[]>(["mcq", "cq"]);
  const [batchLanguage, setBatchLanguage] = useState<string>("Bangla");
  const [batchDifficulty, setBatchDifficulty] = useState<string>("Medium");

  // Extra custom filters
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(true);
  const [batchTopics, setBatchTopics] = useState<string>("");
  const [batchCustomInstructions, setBatchCustomInstructions] = useState<string>("");
  const [batchMcqCount, setBatchMcqCount] = useState<string>("");
  const [batchCqCount, setBatchCqCount] = useState<string>("");

  // Live board filters
  const [boardStatusFilter, setBoardStatusFilter] = useState<"all" | "active" | "success" | "error">("all");
  const [boardClassFilter, setBoardClassFilter] = useState<string>("all");

  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [isBatchGenerating, setIsBatchGenerating] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleAddCustomSubject = () => {
    const trimmed = customSubjectInput.trim();
    if (!trimmed) return;
    if (!availableSubjects.includes(trimmed)) {
      setAvailableSubjects((prev) => [...prev, trimmed]);
    }
    if (!batchSubjects.includes(trimmed)) {
      setBatchSubjects((prev) => [...prev, trimmed]);
    }
    setCustomSubjectInput("");
    setValidationError(null);
  };

  const applyClassGroup = (groupClasses: string[]) => {
    setValidationError(null);
    const allSelected = groupClasses.every((c) => batchClasses.includes(c));
    if (allSelected) {
      setBatchClasses((prev) => prev.filter((c) => !groupClasses.includes(c)));
    } else {
      setBatchClasses((prev) => Array.from(new Set([...prev, ...groupClasses])));
    }
  };

  const buildPayload = (classLevel: string, subject: string) => {
    const parsedMcq = parseInt(batchMcqCount, 10);
    const parsedCq = parseInt(batchCqCount, 10);
    return {
      schoolName: isSchoolNameLocked ? DEMO_SCHOOL_NAME : schoolName,
      schoolAddress,
      examName: batchExamName,
      subject,
      classLevel,
      duration: batchDuration,
      totalMarks: batchTotalMarks,
      language: batchLanguage,
      difficulty: batchDifficulty,
      questionTypes: batchQuestionTypes.length > 0 ? batchQuestionTypes : ["mcq", "cq"],
      topics: batchTopics.trim(),
      customInstructions: batchCustomInstructions.trim(),
      ...(Number.isFinite(parsedMcq) && parsedMcq >= 0 ? { numberOfMCQ: parsedMcq } : {}),
      ...(Number.isFinite(parsedCq) && parsedCq >= 0 ? { numberOfCQ: parsedCq } : {}),
    };
  };

  const handleStartBatchGeneration = async () => {
    setValidationError(null);
    if (batchClasses.length === 0) {
      setValidationError("অনুগ্রহ করে অন্তত একটি শ্রেণী নির্বাচন করুন।");
      return;
    }
    if (batchSubjects.length === 0) {
      setValidationError("অনুগ্রহ করে অন্তত একটি বিষয় নির্বাচন করুন।");
      return;
    }
    if (batchQuestionTypes.length === 0) {
      setValidationError("অনুগ্রহ করে অন্তত একটি প্রশ্নের ধরন নির্বাচন করুন।");
      return;
    }

    setIsBatchGenerating(true);
    setBoardStatusFilter("all");
    setBoardClassFilter("all");

    const items: BatchItem[] = [];
    batchClasses.forEach((cls) => {
      batchSubjects.forEach((sub) => {
        items.push({
          id: `${cls}-${sub}-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
          classLevel: cls,
          subject: sub,
          status: "idle",
        });
      });
    });

    setBatchItems(items);

    await Promise.all(
      items.map(async (item) => {
        setBatchItems((prev) =>
          prev.map((p) => (p.id === item.id ? { ...p, status: "generating" } : p))
        );

        const payload = buildPayload(item.classLevel, item.subject);

        try {
          const response = await fetch("/api/generate-questions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

          if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || "প্রশ্ন তৈরি করতে ব্যর্থ হয়েছে।");
          }

          const data: QuestionPaper = await response.json();
          if (isSchoolNameLocked) {
            data.schoolName = DEMO_SCHOOL_NAME;
          }
          if (schoolAddress) {
            data.schoolAddress = schoolAddress;
          }

          setBatchItems((prev) =>
            prev.map((p) => (p.id === item.id ? { ...p, status: "success", paper: data } : p))
          );
          if (onBatchPaperGenerated) {
            onBatchPaperGenerated(payload, data);
          }
        } catch (err: any) {
          console.error(err);
          setBatchItems((prev) =>
            prev.map((p) =>
              p.id === item.id
                ? { ...p, status: "error", error: err.message || "ত্রুটি ঘটেছে।" }
                : p
            )
          );
        }
      })
    );

    setIsBatchGenerating(false);
  };

  const handleRetryBatchItem = async (item: BatchItem) => {
    setBatchItems((prev) =>
      prev.map((p) => (p.id === item.id ? { ...p, status: "generating", error: undefined } : p))
    );

    const payload = buildPayload(item.classLevel, item.subject);

    try {
      const response = await fetch("/api/generate-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "প্রশ্ন তৈরি করতে ব্যর্থ হয়েছে।");
      }

      const data: QuestionPaper = await response.json();
      if (isSchoolNameLocked) {
        data.schoolName = DEMO_SCHOOL_NAME;
      }
      if (schoolAddress) {
        data.schoolAddress = schoolAddress;
      }

      setBatchItems((prev) =>
        prev.map((p) => (p.id === item.id ? { ...p, status: "success", paper: data } : p))
      );
      if (onBatchPaperGenerated) {
        onBatchPaperGenerated(payload, data);
      }
    } catch (err: any) {
      console.error(err);
      setBatchItems((prev) =>
        prev.map((p) =>
          p.id === item.id
            ? { ...p, status: "error", error: err.message || "ত্রুটি ঘটেছে।" }
            : p
        )
      );
    }
  };

  const uniqueResultClasses = useMemo(
    () => Array.from(new Set(batchItems.map((i) => i.classLevel))),
    [batchItems]
  );

  const filteredBatchItems = useMemo(() => {
    return batchItems.filter((item) => {
      if (boardClassFilter !== "all" && item.classLevel !== boardClassFilter) {
        return false;
      }
      if (boardStatusFilter === "active") {
        return item.status === "idle" || item.status === "generating";
      }
      if (boardStatusFilter === "success") {
        return item.status === "success";
      }
      if (boardStatusFilter === "error") {
        return item.status === "error";
      }
      return true;
    });
  }, [batchItems, boardClassFilter, boardStatusFilter]);

  const completedCount = batchItems.filter((i) => i.status === "success").length;
  const errorCount = batchItems.filter((i) => i.status === "error").length;

  return (
    <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-3xs space-y-6 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-teal-50 text-teal-600 rounded-2xl border border-teal-100">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-md sm:text-lg font-black text-slate-900 tracking-tight">
              স্মার্ট ব্যাচ জেনারেটর মোড (AI Batch Generator)
            </h3>
            <p className="text-xs text-slate-500 font-sans font-medium">
              একাধিক ক্লাসের এবং বিষয়ের জন্য একসাথে যুগপৎ প্রশ্নপত্র তৈরি করুন
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          {isSchoolNameLocked && (
            <span className="inline-flex items-center gap-1.5 text-[10px] bg-amber-50 border border-amber-200 text-amber-800 font-extrabold px-2.5 py-1 rounded-full">
              <Lock className="w-3 h-3" />
              {DEMO_SCHOOL_NAME}
            </span>
          )}
          <span className="text-[10px] bg-teal-50 border border-teal-100 text-teal-700 font-extrabold px-2.5 py-1 rounded-full shrink-0 uppercase tracking-wider font-sans">
            Bulk AI generation
          </span>
        </div>
      </div>

      {validationError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Inputs side */}
        <div className="lg:col-span-8 space-y-5">
          {/* Step 1: Multiple Classes Selection with Quick Group Filters */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                ১. শ্রেণী নির্বাচন করুন ({batchClasses.length} টি নির্বাচিত):
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setValidationError(null);
                    setBatchClasses([...ALL_CLASSES]);
                  }}
                  className="text-[10px] font-bold text-teal-700 hover:text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2 py-0.5 rounded-lg cursor-pointer transition"
                >
                  সব শ্রেণী
                </button>
                <button
                  type="button"
                  onClick={() => setBatchClasses([])}
                  className="text-[10px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2 py-0.5 rounded-lg cursor-pointer transition"
                >
                  মুছুন
                </button>
              </div>
            </div>

            {/* Class Group Quick Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-50/80 p-2 rounded-xl border border-slate-200/70">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 px-1">
                <Filter className="w-3 h-3" /> গ্রুপ ফিল্টার:
              </span>
              {CLASS_GROUPS.map((group) => {
                const isGroupActive = group.classes.every((c) => batchClasses.includes(c));
                return (
                  <button
                    key={group.label}
                    type="button"
                    onClick={() => applyClassGroup(group.classes)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                      isGroupActive
                        ? "bg-slate-800 border-slate-800 text-white"
                        : "bg-white border-slate-200 text-slate-600 hover:border-teal-300 hover:text-teal-700"
                    }`}
                  >
                    {group.label} {isGroupActive && "✓"}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              {ALL_CLASSES.map((cls) => {
                const isSelected = batchClasses.includes(cls);
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => {
                      setValidationError(null);
                      setBatchClasses((prev) =>
                        isSelected ? prev.filter((c) => c !== cls) : [...prev, cls]
                      );
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all duration-150 select-none cursor-pointer inline-flex items-center gap-1 ${
                      isSelected
                        ? "bg-teal-600 border-teal-600 text-white shadow-xs"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    <span>{cls}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Multiple Subjects Selection + Custom Subject Input */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                ২. বিষয় নির্বাচন করুন ({batchSubjects.length} টি নির্বাচিত):
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setValidationError(null);
                    setBatchSubjects([...availableSubjects]);
                  }}
                  className="text-[10px] font-bold text-teal-700 hover:text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2 py-0.5 rounded-lg cursor-pointer transition"
                >
                  সব বিষয়
                </button>
                <button
                  type="button"
                  onClick={() => setBatchSubjects([])}
                  className="text-[10px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2 py-0.5 rounded-lg cursor-pointer transition"
                >
                  মুছুন
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {availableSubjects.map((sub) => {
                const isSelected = batchSubjects.includes(sub);
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => {
                      setValidationError(null);
                      setBatchSubjects((prev) =>
                        isSelected ? prev.filter((s) => s !== sub) : [...prev, sub]
                      );
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all duration-150 select-none cursor-pointer inline-flex items-center gap-1 ${
                      isSelected
                        ? "bg-teal-600 border-teal-600 text-white shadow-xs"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    <span>{sub}</span>
                  </button>
                );
              })}
            </div>

            {/* Add Custom Subject */}
            <div className="flex items-center gap-2 pt-1 max-w-md">
              <input
                type="text"
                value={customSubjectInput}
                onChange={(e) => setCustomSubjectInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomSubject();
                  }
                }}
                placeholder="নতুন বিষয় যোগ করুন (যেমন: কৃষি শিক্ষা, ভূগোল)..."
                className="flex-1 bg-slate-50 border border-slate-200 text-xs font-semibold px-3 py-2 rounded-xl focus:outline-teal-600 focus:bg-white"
              />
              <button
                type="button"
                onClick={handleAddCustomSubject}
                className="inline-flex items-center gap-1 px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl cursor-pointer transition shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>যোগ করুন</span>
              </button>
            </div>
          </div>

          {/* Step 3: Global Generation Parameter Config */}
          <div className="p-4 rounded-2xl bg-slate-50/60 border border-slate-200/80 space-y-4">
            <span className="block text-xs font-black text-slate-700 uppercase tracking-wider">
              ৩. প্রশ্নপত্রের সাধারণ কনফিগারেশন:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  পরীক্ষার নাম
                </label>
                <input
                  type="text"
                  value={batchExamName}
                  onChange={(e) => setBatchExamName(e.target.value)}
                  className="w-full bg-white border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl focus:outline-teal-600"
                  placeholder="বার্ষিক পরীক্ষা"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">পূর্ণমান</label>
                <input
                  type="number"
                  value={batchTotalMarks}
                  onChange={(e) => setBatchTotalMarks(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl focus:outline-teal-600"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {[30, 50, 70, 100].map((marks) => (
                    <button
                      key={marks}
                      type="button"
                      onClick={() => setBatchTotalMarks(marks)}
                      className={`text-[10px] px-2 py-0.5 rounded-md border cursor-pointer transition ${
                        batchTotalMarks === marks
                          ? "bg-teal-600 border-teal-600 text-white font-bold"
                          : "bg-white border-slate-200 text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      {marks}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">সময়সীমা</label>
                <input
                  type="text"
                  value={batchDuration}
                  onChange={(e) => setBatchDuration(e.target.value)}
                  className="w-full bg-white border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl focus:outline-teal-600"
                  placeholder="২ ঘণ্টা ৩০ মিনিট"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {["১ ঘণ্টা", "২ ঘণ্টা", "২ ঘণ্টা ৩০ মিনিট", "৩ ঘণ্টা"].map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setBatchDuration(dur)}
                      className={`text-[10px] px-1.5 py-0.5 rounded-md border cursor-pointer transition ${
                        batchDuration === dur
                          ? "bg-teal-600 border-teal-600 text-white font-bold"
                          : "bg-white border-slate-200 text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      {dur}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  প্রশ্নপত্রের ভাষা
                </label>
                <div className="flex rounded-xl bg-white border p-1 border-slate-200">
                  <button
                    type="button"
                    onClick={() => setBatchLanguage("Bangla")}
                    className={`flex-1 text-[10px] font-bold py-1.5 rounded-lg transition-colors cursor-pointer ${
                      batchLanguage === "Bangla"
                        ? "bg-teal-600 text-white"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    বাংলা
                  </button>
                  <button
                    type="button"
                    onClick={() => setBatchLanguage("English")}
                    className={`flex-1 text-[10px] font-bold py-1.5 rounded-lg transition-colors cursor-pointer ${
                      batchLanguage === "English"
                        ? "bg-teal-600 text-white"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  কাঠিন্য মাত্রা
                </label>
                <select
                  value={batchDifficulty}
                  onChange={(e) => setBatchDifficulty(e.target.value)}
                  className="w-full bg-white border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl focus:outline-teal-600"
                >
                  <option value="Easy">সহজ (Easy)</option>
                  <option value="Medium">মাঝারি (Medium)</option>
                  <option value="Hard">কঠিন (Hard)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                প্রশ্নের ধরন (একাধিক নির্বাচনযোগ্য)
              </label>
              <div className="flex flex-wrap gap-2">
                {QUESTION_TYPE_OPTIONS.map((type) => {
                  const isChecked = batchQuestionTypes.includes(type.key);
                  return (
                    <button
                      key={type.key}
                      type="button"
                      onClick={() => {
                        setValidationError(null);
                        setBatchQuestionTypes((prev) =>
                          isChecked
                            ? prev.filter((k) => k !== type.key)
                            : [...prev, type.key]
                        );
                      }}
                      className={`px-2.5 py-1.5 border rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                        isChecked
                          ? "bg-emerald-50 text-emerald-700 border-emerald-300 shadow-3xs"
                          : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
                      }`}
                    >
                      {type.label} {isChecked ? "✓" : "+"}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Extra Custom Filters Toggle */}
            <div className="border-t border-slate-200/80 pt-3">
              <button
                type="button"
                onClick={() => setShowAdvancedFilters((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-extrabold text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  অতিরিক্ত কাস্টম ফিল্টার (অধ্যায়, সংখ্যা ও নির্দেশনা)
                </span>
                {showAdvancedFilters ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showAdvancedFilters && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      সিলেবাস / অধ্যায় ফিল্টার (ঐচ্ছিক)
                    </label>
                    <input
                      type="text"
                      value={batchTopics}
                      onChange={(e) => setBatchTopics(e.target.value)}
                      placeholder="যেমন: ১ম থেকে ৩য় অধ্যায়"
                      className="w-full bg-white border border-slate-200 text-xs font-semibold px-3 py-2 rounded-xl focus:outline-teal-600"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        MCQ সংখ্যা
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={batchMcqCount}
                        onChange={(e) => setBatchMcqCount(e.target.value)}
                        placeholder="অটো"
                        className="w-full bg-white border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl focus:outline-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        CQ সংখ্যা
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={batchCqCount}
                        onChange={(e) => setBatchCqCount(e.target.value)}
                        placeholder="অটো"
                        className="w-full bg-white border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl focus:outline-teal-600"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      বিশেষ নির্দেশনা (সব প্রশ্নপত্রে প্রযোজ্য, ঐচ্ছিক)
                    </label>
                    <textarea
                      rows={2}
                      value={batchCustomInstructions}
                      onChange={(e) => setBatchCustomInstructions(e.target.value)}
                      placeholder="যেমন: প্রতিটি প্রশ্নে বোর্ড মানের উদ্দীপক ও সহজ ভাষা ব্যবহার করুন..."
                      className="w-full bg-white border border-slate-200 text-xs font-semibold px-3 py-2 rounded-xl focus:outline-teal-600"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={isBatchGenerating}
            onClick={handleStartBatchGeneration}
            className={`w-full sm:w-auto px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer ${
              isBatchGenerating ? "opacity-50 cursor-not-allowed" : ""
            }`}
          >
            <Sparkles className="w-4 h-4 text-teal-200" />
            <span>
              {isBatchGenerating
                ? "যুগপৎ ব্যাচ তৈরি হচ্ছে..."
                : `একত্রে ${batchClasses.length * batchSubjects.length} টি প্রশ্নপত্র তৈরি শুরু করুন`}
            </span>
          </button>
        </div>

        {/* Right Live progress monitor panel (4 cols) */}
        <div className="lg:col-span-4 bg-slate-50 p-5 rounded-2xl border border-slate-200/80 flex flex-col justify-between min-h-[340px]">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                রিয়েল-টাইম জেনারেটর বোর্ড
              </span>
              <div className="flex items-center gap-2">
                {batchItems.length > 0 && !isBatchGenerating && (
                  <button
                    type="button"
                    onClick={() => setBatchItems([])}
                    title="তালিকা পরিষ্কার করুন"
                    className="text-slate-400 hover:text-rose-600 cursor-pointer transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isBatchGenerating ? "bg-emerald-500 animate-ping" : "bg-slate-300"
                  }`}
                />
              </div>
            </div>

            {batchItems.length > 0 && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1">
                  {([
                    { id: "all", label: `সব (${batchItems.length})` },
                    { id: "success", label: `সম্পন্ন (${completedCount})` },
                    { id: "error", label: `ত্রুটি (${errorCount})` },
                  ] as const).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setBoardStatusFilter(tab.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                        boardStatusFilter === tab.id
                          ? "bg-teal-600 border-teal-600 text-white"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {uniqueResultClasses.length > 1 && (
                  <select
                    value={boardClassFilter}
                    onChange={(e) => setBoardClassFilter(e.target.value)}
                    className="w-full bg-white border border-slate-200 text-[11px] font-bold px-2.5 py-1.5 rounded-lg focus:outline-teal-600"
                  >
                    <option value="all">সকল শ্রেণীর ফলাফল</option>
                    {uniqueResultClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {batchItems.length === 0 ? (
              <div className="py-12 text-center text-slate-400 space-y-2">
                <FileText className="w-8 h-8 mx-auto opacity-30" />
                <p className="text-xs font-bold">ব্যাচ আইটেম খালি</p>
                <p className="text-[10px] px-4 font-sans leading-relaxed text-slate-400">
                  শ্রেণী ও বিষয় নির্বাচন করে ওপরে জেনারেশন বোতামটি টিপলে এখানে সকল প্রশ্নপত্রের
                  লাইভ প্রস্তুতি দেখতে পাবেন।
                </p>
              </div>
            ) : filteredBatchItems.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs font-semibold">
                এই ফিল্টারে কোনো প্রশ্নপত্র নেই
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {filteredBatchItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 bg-white rounded-xl border border-slate-200 shadow-3xs flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between">
                      <div className="text-left space-y-0.5">
                        <span className="block text-[11px] font-black text-slate-800">
                          {item.classLevel}
                        </span>
                        <span className="block text-[10px] font-bold text-slate-500 font-sans">
                          {item.subject}
                        </span>
                      </div>

                      {item.status === "idle" && (
                        <span className="text-[9px] font-bold text-slate-400 bg-slate-50 border px-1.5 py-0.5 rounded-md font-sans">
                          অপেক্ষা করছে...
                        </span>
                      )}
                      {item.status === "generating" && (
                        <span className="flex items-center gap-1 text-[9px] font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md font-sans">
                          <span className="w-2 h-2 border border-amber-600 border-t-transparent rounded-full animate-spin" />
                          তৈরি হচ্ছে...
                        </span>
                      )}
                      {item.status === "success" && (
                        <span className="flex items-center gap-1 text-[9px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md font-sans">
                          ✓ সম্পন্ন
                        </span>
                      )}
                      {item.status === "error" && (
                        <span className="text-[9px] font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-md font-sans">
                          ✗ ত্রুটি
                        </span>
                      )}
                    </div>

                    {item.status === "error" && (
                      <div className="text-[9px] text-rose-500 leading-tight font-sans bg-rose-50/50 p-1.5 rounded-lg border border-rose-100 flex items-center justify-between">
                        <span className="truncate max-w-[120px]">
                          {item.error || "ত্রুটি ঘটেছে"}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRetryBatchItem(item)}
                          className="text-[9px] font-bold text-teal-600 underline shrink-0 hover:text-teal-800 cursor-pointer"
                        >
                          পুনরায় চেষ্টা
                        </button>
                      </div>
                    )}

                    {item.status === "success" && item.paper && (
                      <div className="flex gap-2 border-t pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (item.paper) {
                              onSelectHistory(item.paper);
                              onTabChange("generator");
                            }
                          }}
                          className="flex-1 py-1 px-2 bg-teal-600 hover:bg-teal-700 text-white font-bold text-[9px] rounded-lg text-center shadow-3xs cursor-pointer"
                        >
                          দেখুন ও সম্পাদন (Preview)
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-slate-200/60 pt-3 mt-4 text-[9px] text-slate-400 font-extrabold tracking-wide text-center">
            ★ মোট {batchClasses.length * batchSubjects.length} টি প্রশ্নপত্র নির্বাচিত ★
          </div>
        </div>
      </div>
    </div>
  );
}
