import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  Filter,
  Clipboard,
  FileText,
  ArrowRight,
  Check,
  RotateCcw,
  Plus,
  Eye,
  EyeOff,
  X,
  LogIn,
  Download,
} from "lucide-react";
import { GeneratorParams } from "../types";
import { SidebarTab } from "./Sidebar";
import { BANGLA_LABELS } from "../data/sampleQuestions";
import { authFetch } from "../lib/firebase";
import MathRenderer from "./MathRenderer";

interface QuestionBankViewProps {
  onLoadParams: (params: Partial<GeneratorParams>) => void;
  onTabChange: (tab: SidebarTab) => void;
  authUser?: { uid: string; email: string | null; displayName: string | null } | null;
  userRole?: string | null;
  onSignIn?: () => void;
}

export type DifficultyLevel = "EASY" | "MEDIUM" | "HARD";

interface DbQuestion {
  id: string;
  className: string;
  subject: string;
  chapter: string;
  topic?: string | null;
  type: "MCQ" | "CQ";
  nature: "THEORETICAL" | "MATHEMATICAL";
  difficulty?: DifficultyLevel | null;
  sourceTag?: string | null;
  stem: string;
  options?: string[] | null;
  correctAns?: number | null;
  cqParts?: { k: string; kh: string; g: string; gh: string } | null;
  cqAnswers?: { k?: string; kh?: string; g?: string; gh?: string } | null;
  explanation?: string | null;
}

const DIFFICULTY_META: Record<
  DifficultyLevel,
  { label: string; badgeClass: string; pillActiveClass: string }
> = {
  EASY: {
    label: "সহজ",
    badgeClass: "bg-emerald-50 text-emerald-700 border border-emerald-200/80",
    pillActiveClass: "bg-emerald-600 text-white border-emerald-600",
  },
  MEDIUM: {
    label: "মাঝারি",
    badgeClass: "bg-amber-50 text-amber-800 border border-amber-200/80",
    pillActiveClass: "bg-amber-600 text-white border-amber-600",
  },
  HARD: {
    label: "কঠিন",
    badgeClass: "bg-rose-50 text-rose-700 border border-rose-200/80",
    pillActiveClass: "bg-rose-600 text-white border-rose-600",
  },
};

function inferQuestionDifficulty(item: DbQuestion): DifficultyLevel {
  if (item.difficulty === "EASY" || item.difficulty === "MEDIUM" || item.difficulty === "HARD") {
    return item.difficulty;
  }
  const stemText = `${item.stem || ""} ${item.sourceTag || ""} ${item.cqParts?.g || ""} ${item.cqParts?.gh || ""}`.toLowerCase();
  const hasHardKeywords =
    /বিশ্লেষণ|মূল্যায়ন|মূল্যায়ন|মন্তব্য|যুক্তি|সাদৃশ্য|বৈসাদৃশ্য|প্রমাণ|সমন্বিত|বহুপদী|ক্যাডেট|মেডিকেল|বুয়েট|বুয়েট|ভর্তি/.test(
      stemText
    );
  if ((item.type === "CQ" && item.nature === "MATHEMATICAL") || hasHardKeywords || (item.stem || "").length >= 220) {
    return "HARD";
  }
  const hasEasyKeywords =
    /কাকে বলে|পূর্ণ নাম|রচয়িতা|রচয়িতা|লেখক|জন্ম|মৃত্যু|অর্থ কী|একক কী|সূত্রটি কী/.test(
      (item.stem || "").toLowerCase()
    );
  if (
    item.type === "MCQ" &&
    item.nature === "THEORETICAL" &&
    (hasEasyKeywords || (item.stem || "").length < 95)
  ) {
    return "EASY";
  }
  return "MEDIUM";
}

export default function QuestionBankView({
  onLoadParams,
  onTabChange,
  authUser,
  userRole,
  onSignIn,
}: QuestionBankViewProps) {
  const [questions, setQuestions] = useState<DbQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedClass, setSelectedClass] = useState("All");
  const [selectedSubject, setSelectedSubject] = useState("All");
  const [selectedChapter, setSelectedChapter] = useState("All");
  const [selectedType, setSelectedType] = useState<"All" | "MCQ" | "CQ">("All");
  const [selectedNature, setSelectedNature] = useState<"All" | "MATHEMATICAL" | "THEORETICAL">(
    "All",
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState<"All" | DifficultyLevel>("All");
  const [selectedSource, setSelectedSource] = useState("All");
  const [showAnswers, setShowAnswers] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add new question form state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    className: "নবম",
    subject: "পদার্থবিজ্ঞান",
    chapter: "",
    type: "MCQ" as "MCQ" | "CQ",
    nature: "THEORETICAL" as "THEORETICAL" | "MATHEMATICAL",
    sourceTag: "",
    stem: "",
    opt0: "",
    opt1: "",
    opt2: "",
    opt3: "",
    correctAns: 0,
    cqK: "",
    cqKh: "",
    cqG: "",
    cqGh: "",
    cqAnsK: "",
    cqAnsKh: "",
    cqAnsG: "",
    cqAnsGh: "",
    explanation: "",
  });

  const fetchQuestions = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/questions");
      if (!res.ok) {
        throw new Error("প্রশ্নগুলো লোড করা যায়নি।");
      }
      const data = await res.json();
      setQuestions(Array.isArray(data.questions) ? data.questions : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "প্রশ্নগুলো লোড করা যায়নি।");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuestions();
  }, []);

  const classOptions = useMemo(
    () => ["All", ...Array.from(new Set<string>(questions.map((q) => q.className)))],
    [questions]
  );
  const subjectOptions = useMemo(() => {
    const scoped =
      selectedClass === "All"
        ? questions
        : questions.filter((q) => q.className === selectedClass);
    return ["All", ...Array.from(new Set<string>(scoped.map((q) => q.subject)))];
  }, [questions, selectedClass]);

  const chapterPool = useMemo(() => {
    return questions.filter((q) => {
      if (selectedClass !== "All" && q.className !== selectedClass) return false;
      if (selectedSubject !== "All" && q.subject !== selectedSubject) return false;
      return true;
    });
  }, [questions, selectedClass, selectedSubject]);

  const chapterCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const q of chapterPool) {
      if (!q.chapter) continue;
      counts.set(q.chapter, (counts.get(q.chapter) || 0) + 1);
    }
    return counts;
  }, [chapterPool]);

  const chapterOptions = useMemo(
    () => ["All", ...Array.from(chapterCounts.keys())],
    [chapterCounts]
  );

  // Reset cascading filters if selected value no longer exists in narrowed scope
  useEffect(() => {
    if (selectedSubject !== "All" && !subjectOptions.includes(selectedSubject)) {
      setSelectedSubject("All");
    }
  }, [selectedSubject, subjectOptions]);

  useEffect(() => {
    if (selectedChapter !== "All" && !chapterOptions.includes(selectedChapter)) {
      setSelectedChapter("All");
    }
  }, [selectedChapter, chapterOptions]);

  const sourceOptions = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set<string>(questions.map((q) => q.sourceTag || "").filter(Boolean)),
      ),
    ],
    [questions]
  );

  // Base filtered pool before difficulty pill filter (so difficulty counts remain accurate)
  const baseFilteredItems = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return questions.filter((item) => {
      const matchSearch =
        !searchTerm ||
        item.stem.toLowerCase().includes(q) ||
        item.chapter.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        (item.sourceTag || "").toLowerCase().includes(q);
      const matchClass = selectedClass === "All" || item.className === selectedClass;
      const matchSubject = selectedSubject === "All" || item.subject === selectedSubject;
      const matchChapter = selectedChapter === "All" || item.chapter === selectedChapter;
      const matchType = selectedType === "All" || item.type === selectedType;
      const matchNature = selectedNature === "All" || item.nature === selectedNature;
      const matchSource = selectedSource === "All" || item.sourceTag === selectedSource;
      return (
        matchSearch &&
        matchClass &&
        matchSubject &&
        matchChapter &&
        matchType &&
        matchNature &&
        matchSource
      );
    });
  }, [
    questions,
    searchTerm,
    selectedClass,
    selectedSubject,
    selectedChapter,
    selectedType,
    selectedNature,
    selectedSource,
  ]);

  const difficultyCounts = useMemo(() => {
    const counts: Record<"All" | DifficultyLevel, number> = {
      All: baseFilteredItems.length,
      EASY: 0,
      MEDIUM: 0,
      HARD: 0,
    };
    for (const item of baseFilteredItems) {
      counts[inferQuestionDifficulty(item)] += 1;
    }
    return counts;
  }, [baseFilteredItems]);

  const filteredItems = useMemo(() => {
    if (selectedDifficulty === "All") return baseFilteredItems;
    return baseFilteredItems.filter(
      (item) => inferQuestionDifficulty(item) === selectedDifficulty
    );
  }, [baseFilteredItems, selectedDifficulty]);

  const activeFilterCount = [
    searchTerm.trim() !== "",
    selectedClass !== "All",
    selectedSubject !== "All",
    selectedChapter !== "All",
    selectedType !== "All",
    selectedNature !== "All",
    selectedDifficulty !== "All",
    selectedSource !== "All",
  ].filter(Boolean).length;

  const resetFilters = () => {
    setSearchTerm("");
    setSelectedClass("All");
    setSelectedSubject("All");
    setSelectedChapter("All");
    setSelectedType("All");
    setSelectedNature("All");
    setSelectedDifficulty("All");
    setSelectedSource("All");
  };

  const handleLoadToGenerator = (item: DbQuestion) => {
    onLoadParams({
      classLevel: item.className,
      subject: item.subject,
      topics: item.chapter,
      customInstructions: `এই ধরনের ${item.type === "MCQ" ? "বহুনির্বাচনী" : "সৃজনশীল"} প্রশ্ন অন্তর্ভুক্ত করুন: ${item.stem}`,
      questionTypes: item.type === "MCQ" ? ["mcq"] : ["cq"],
    });
    onTabChange("generator");
  };

  const handleCopyText = (item: DbQuestion) => {
    const lines = [item.stem];
    if (item.type === "MCQ" && item.options) {
      item.options.forEach((opt, i) => {
        lines.push(`${BANGLA_LABELS[i] || i}) ${opt}`);
      });
    } else if (item.type === "CQ" && item.cqParts) {
      lines.push(`ক) ${item.cqParts.k}`);
      lines.push(`খ) ${item.cqParts.kh}`);
      lines.push(`গ) ${item.cqParts.g}`);
      lines.push(`ঘ) ${item.cqParts.gh}`);
      if (item.cqAnswers) {
        lines.push("--- উত্তর ---");
        if (item.cqAnswers.k) lines.push(`ক) ${item.cqAnswers.k}`);
        if (item.cqAnswers.kh) lines.push(`খ) ${item.cqAnswers.kh}`);
        if (item.cqAnswers.g) lines.push(`গ) ${item.cqAnswers.g}`);
        if (item.cqAnswers.gh) lines.push(`ঘ) ${item.cqAnswers.gh}`);
      }
    }
    navigator.clipboard.writeText(lines.join("\n"));
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExportFilteredJson = () => {
    const payload = {
      questions: filteredItems.map((q) => ({
        className: q.className,
        subject: q.subject,
        chapter: q.chapter,
        type: q.type,
        nature: q.nature,
        difficulty: inferQuestionDifficulty(q),
        sourceTag: q.sourceTag || "",
        stem: q.stem,
        ...(q.type === "MCQ" ? { options: q.options || [], correctAns: q.correctAns ?? 0 } : {}),
        ...(q.type === "CQ"
          ? {
              cqParts: q.cqParts || { k: "", kh: "", g: "", gh: "" },
              cqAnswers: q.cqAnswers || { k: "", kh: "", g: "", gh: "" },
            }
          : {}),
        explanation: q.explanation || "",
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ishkool_question_bank_with_answers.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) {
      setFormError("নতুন প্রশ্ন সংরক্ষণ করতে প্রথমে Google দিয়ে সাইন ইন করুন।");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload =
        form.type === "MCQ"
          ? {
              className: form.className,
              subject: form.subject,
              chapter: form.chapter,
              type: "MCQ",
              nature: form.nature,
              sourceTag: form.sourceTag || null,
              stem: form.stem,
              options: [form.opt0, form.opt1, form.opt2, form.opt3],
              correctAns: Number(form.correctAns),
              explanation: form.explanation || null,
            }
          : {
              className: form.className,
              subject: form.subject,
              chapter: form.chapter,
              type: "CQ",
              nature: form.nature,
              sourceTag: form.sourceTag || null,
              stem: form.stem,
              cqParts: {
                k: form.cqK,
                kh: form.cqKh,
                g: form.cqG,
                gh: form.cqGh,
              },
              cqAnswers: {
                k: form.cqAnsK,
                kh: form.cqAnsKh,
                g: form.cqAnsG,
                gh: form.cqAnsGh,
              },
              explanation: form.explanation || null,
            };

      const res = await authFetch("/api/questions", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "প্রশ্ন সংরক্ষণ করা যায়নি।");
      }
      const data = await res.json();
      if (data.question) {
        setQuestions((prev) => [data.question, ...prev]);
      }
      setIsAddOpen(false);
      setForm({
        className: "নবম",
        subject: "পদার্থবিজ্ঞান",
        chapter: "",
        type: "MCQ",
        nature: "THEORETICAL",
        sourceTag: "",
        stem: "",
        opt0: "",
        opt1: "",
        opt2: "",
        opt3: "",
        correctAns: 0,
        cqK: "",
        cqKh: "",
        cqG: "",
        cqGh: "",
        cqAnsK: "",
        cqAnsKh: "",
        cqAnsG: "",
        cqAnsGh: "",
        explanation: "",
      });
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "প্রশ্ন সংরক্ষণ করা যায়নি।");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 font-sans text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">
            জাতীয় শিক্ষাক্রম ও বোর্ড প্রশ্নব্যাংক
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            বোর্ড, টেস্ট পেপার ও মেডিকেল ভর্তি পরীক্ষার MCQ এবং সৃজনশীল (CQ) প্রশ্ন সার্চ ও ফিল্টার করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowAnswers((v) => !v)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {showAnswers ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showAnswers ? "উত্তর লুকান" : "উত্তর দেখান"}</span>
          </button>

          {filteredItems.length > 0 && (
            <button
              type="button"
              onClick={handleExportFilteredJson}
              className="px-3 py-2 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON ডাউনলোড</span>
            </button>
          )}

          {userRole === "ADMIN" && authUser && (
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন প্রশ্ন যোগ (অ্যাডমিন)</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
            <Filter className="w-4 h-4 text-teal-600" />
            <span>উন্নত ফিল্টারিং</span>
            {activeFilterCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-[10px] font-bold tabular-nums">
                {activeFilterCount}টি সক্রিয়
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="text-[11px] text-rose-600 hover:underline font-bold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> ফিল্টার রিসেট
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="প্রশ্ন, অধ্যায়, বিষয় বা বোর্ডের নাম লিখে খুঁজুন..."
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50/50 focus:outline-none focus:border-teal-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            aria-label="শ্রেণি নির্বাচন"
            className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 text-slate-700 cursor-pointer"
          >
            {classOptions.map((c) => (
              <option key={c} value={c}>
                {c === "All" ? "সব শ্রেণি" : c}
              </option>
            ))}
          </select>

          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            aria-label="বিষয় নির্বাচন"
            className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 text-slate-700 cursor-pointer"
          >
            {subjectOptions.map((s) => (
              <option key={s} value={s}>
                {s === "All" ? "সব বিষয়" : s}
              </option>
            ))}
          </select>

          <select
            value={selectedChapter}
            onChange={(e) => setSelectedChapter(e.target.value)}
            aria-label="অধ্যায় নির্বাচন"
            className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 text-slate-700 cursor-pointer"
          >
            {chapterOptions.map((ch) => (
              <option key={ch} value={ch}>
                {ch === "All"
                  ? `সব অধ্যায় (${chapterPool.length})`
                  : `${ch} (${chapterCounts.get(ch) || 0})`}
              </option>
            ))}
          </select>

          <select
            value={selectedDifficulty}
            onChange={(e) =>
              setSelectedDifficulty(e.target.value as "All" | DifficultyLevel)
            }
            aria-label="কাঠিন্য মাত্রা নির্বাচন"
            className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 text-slate-700 cursor-pointer"
          >
            <option value="All">সব কাঠিন্য মাত্রা ({difficultyCounts.All})</option>
            <option value="EASY">সহজ ({difficultyCounts.EASY})</option>
            <option value="MEDIUM">মাঝারি ({difficultyCounts.MEDIUM})</option>
            <option value="HARD">কঠিন ({difficultyCounts.HARD})</option>
          </select>

          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as "All" | "MCQ" | "CQ")}
            aria-label="প্রশ্নের ধরন নির্বাচন"
            className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 text-slate-700 cursor-pointer"
          >
            <option value="All">সব ধরন (MCQ/CQ)</option>
            <option value="MCQ">MCQ (বহুনির্বাচনী)</option>
            <option value="CQ">CQ (সৃজনশীল)</option>
          </select>

          <select
            value={selectedNature}
            onChange={(e) =>
              setSelectedNature(e.target.value as "All" | "MATHEMATICAL" | "THEORETICAL")
            }
            aria-label="গাণিতিক ও তত্ত্বীয় ফিল্টার"
            className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 text-slate-700 cursor-pointer"
          >
            <option value="All">গাণিতিক ও তত্ত্বীয়</option>
            <option value="MATHEMATICAL">গাণিতিক</option>
            <option value="THEORETICAL">তত্ত্বীয়</option>
          </select>

          <select
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value)}
            aria-label="উৎস বা বোর্ড নির্বাচন"
            className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 text-slate-700 cursor-pointer sm:col-span-2 lg:col-span-2"
          >
            {sourceOptions.map((src) => (
              <option key={src} value={src}>
                {src === "All" ? "সব উৎস/বোর্ড" : src}
              </option>
            ))}
          </select>
        </div>

        {/* কাঠিন্য মাত্রা কুইক ট্যাপ ফিল্টার */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[11px] font-bold text-slate-500 mr-1">কাঠিন্য মাত্রা:</span>
          {(["All", "EASY", "MEDIUM", "HARD"] as const).map((level) => {
            const active = selectedDifficulty === level;
            const label = level === "All" ? "সবগুলো" : DIFFICULTY_META[level].label;
            const activeClass =
              level === "All"
                ? "bg-slate-800 text-white border-slate-800"
                : DIFFICULTY_META[level].pillActiveClass;
            return (
              <button
                key={level}
                type="button"
                onClick={() => setSelectedDifficulty(level)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? activeClass
                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <span>{label}</span>
                <span
                  className={`text-[10px] tabular-nums ${
                    active ? "text-white/90" : "text-slate-400"
                  }`}
                >
                  ({difficultyCounts[level]})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Results */}
      <div className="space-y-4">
        <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-widest">
          প্রশ্নসমূহ ({filteredItems.length})
        </h3>

        {loading ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-xs text-slate-500 font-bold">
            প্রশ্ন লোড হচ্ছে...
          </div>
        ) : error ? (
          <div className="bg-rose-50 p-6 rounded-2xl border border-rose-200 text-center space-y-2">
            <p className="text-xs font-bold text-rose-700">{error}</p>
            <button
              type="button"
              onClick={fetchQuestions}
              className="text-xs font-bold text-rose-900 underline cursor-pointer"
            >
              আবার চেষ্টা করুন
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center space-y-2">
            <FileText className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-600">
              নির্বাচিত ফিল্টারে কোনো প্রশ্ন পাওয়া যায়নি।
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs flex flex-col justify-between gap-4 hover:border-teal-300 transition-all"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    <span className="text-[10px] bg-teal-50 text-teal-700 font-extrabold px-2 py-0.5 rounded-md">
                      {item.className}
                    </span>
                    <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded-md">
                      {item.subject} • {item.chapter}
                    </span>
                    <span className="text-[10px] bg-emerald-50 text-emerald-700 font-extrabold px-2 py-0.5 rounded-md">
                      {item.type}
                    </span>
                    <span className="text-[10px] bg-purple-50 text-purple-700 font-bold px-2 py-0.5 rounded-md">
                      {item.nature === "MATHEMATICAL" ? "গাণিতিক" : "তত্ত্বীয়"}
                    </span>
                    {(() => {
                      const diff = inferQuestionDifficulty(item);
                      return (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${DIFFICULTY_META[diff].badgeClass}`}
                        >
                          {DIFFICULTY_META[diff].label}
                        </span>
                      );
                    })()}
                    {item.sourceTag && (
                      <span className="text-[10px] bg-amber-50 text-amber-800 font-bold px-2 py-0.5 rounded-md">
                        {item.sourceTag}
                      </span>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm font-bold text-slate-850 leading-relaxed">
                    <MathRenderer text={item.stem} />
                  </p>

                  {item.type === "MCQ" && item.options && item.options.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {item.options.map((opt, idx) => {
                        const isCorrect = showAnswers && item.correctAns === idx;
                        return (
                          <div
                            key={idx}
                            className={`px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                              isCorrect
                                ? "bg-emerald-50 border-emerald-300 text-emerald-900 font-bold"
                                : "bg-slate-50 border-slate-200 text-slate-700"
                            }`}
                          >
                            <span className="font-extrabold">
                              {BANGLA_LABELS[idx] || idx})
                            </span>
                            <MathRenderer text={opt} />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {item.type === "CQ" && item.cqParts && (
                    <div className="space-y-2">
                      <div className="space-y-1.5 bg-slate-50 p-3 rounded-xl border border-slate-150 text-xs text-slate-700 leading-relaxed">
                        <p>
                          <strong className="text-slate-900">ক)</strong> <MathRenderer text={item.cqParts.k} />
                        </p>
                        <p>
                          <strong className="text-slate-900">খ)</strong> <MathRenderer text={item.cqParts.kh} />
                        </p>
                        <p>
                          <strong className="text-slate-900">গ)</strong> <MathRenderer text={item.cqParts.g} />
                        </p>
                        <p>
                          <strong className="text-slate-900">ঘ)</strong> <MathRenderer text={item.cqParts.gh} />
                        </p>
                      </div>
                      {showAnswers && item.cqAnswers && (item.cqAnswers.k || item.cqAnswers.kh || item.cqAnswers.g || item.cqAnswers.gh) && (
                        <div className="space-y-1 bg-emerald-50/60 p-3 rounded-xl border border-emerald-200 text-[11px] text-slate-800 leading-relaxed">
                          <p className="font-extrabold text-emerald-900">সৃজনশীল উত্তর (গাইড সমাধান):</p>
                          {item.cqAnswers.k && <p><strong>ক)</strong> <MathRenderer text={item.cqAnswers.k} /></p>}
                          {item.cqAnswers.kh && <p><strong>খ)</strong> <MathRenderer text={item.cqAnswers.kh} /></p>}
                          {item.cqAnswers.g && <p><strong>গ)</strong> <MathRenderer text={item.cqAnswers.g} /></p>}
                          {item.cqAnswers.gh && <p><strong>ঘ)</strong> <MathRenderer text={item.cqAnswers.gh} /></p>}
                        </div>
                      )}
                    </div>
                  )}

                  {showAnswers && item.explanation && (
                    <div className="text-[11px] bg-teal-50/60 border border-teal-100 text-teal-900 px-3 py-2 rounded-xl leading-relaxed">
                      <strong>ব্যাখ্যা:</strong> <MathRenderer text={item.explanation} />
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleCopyText(item)}
                    className="flex-1 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Clipboard className="w-3.5 h-3.5" />
                    )}
                    {copiedId === item.id ? "কপি হয়েছে!" : "প্রশ্ন কপি"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadToGenerator(item)}
                    className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>জেনারেটরে নিন</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Question Modal */}
      {isAddOpen && userRole === "ADMIN" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setIsAddOpen(false)}
          />
          <form
            onSubmit={handleSaveQuestion}
            className="relative z-10 bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900">নতুন প্রশ্ন সংরক্ষণ করুন</h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                required
                value={form.className}
                onChange={(e) => setForm({ ...form, className: e.target.value })}
                placeholder="শ্রেণি (যেমন: নবম বা দশম)"
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
              />
              <input
                required
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="বিষয়"
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
              />
              <input
                required
                value={form.chapter}
                onChange={(e) => setForm({ ...form, chapter: e.target.value })}
                placeholder="অধ্যায়"
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as "MCQ" | "CQ" })}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50"
              >
                <option value="MCQ">MCQ</option>
                <option value="CQ">CQ</option>
              </select>
              <select
                value={form.nature}
                onChange={(e) =>
                  setForm({ ...form, nature: e.target.value as "THEORETICAL" | "MATHEMATICAL" })
                }
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50"
              >
                <option value="THEORETICAL">তত্ত্বীয়</option>
                <option value="MATHEMATICAL">গাণিতিক</option>
              </select>
              <input
                value={form.sourceTag}
                onChange={(e) => setForm({ ...form, sourceTag: e.target.value })}
                placeholder="উৎস (যেমন: ঢাকা বোর্ড ২০২৫)"
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
              />
            </div>

            <textarea
              required
              rows={3}
              value={form.stem}
              onChange={(e) => setForm({ ...form, stem: e.target.value })}
              placeholder="উদ্দীপক বা মূল প্রশ্ন লিখুন..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
            />

            {form.type === "MCQ" ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    required
                    value={form.opt0}
                    onChange={(e) => setForm({ ...form, opt0: e.target.value })}
                    placeholder="ক) অপশন ১"
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                  />
                  <input
                    required
                    value={form.opt1}
                    onChange={(e) => setForm({ ...form, opt1: e.target.value })}
                    placeholder="খ) অপশন ২"
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                  />
                  <input
                    required
                    value={form.opt2}
                    onChange={(e) => setForm({ ...form, opt2: e.target.value })}
                    placeholder="গ) অপশন ৩"
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                  />
                  <input
                    required
                    value={form.opt3}
                    onChange={(e) => setForm({ ...form, opt3: e.target.value })}
                    placeholder="ঘ) অপশন ৪"
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <select
                  value={form.correctAns}
                  onChange={(e) => setForm({ ...form, correctAns: Number(e.target.value) })}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50"
                >
                  <option value={0}>সঠিক উত্তর: ক</option>
                  <option value={1}>সঠিক উত্তর: খ</option>
                  <option value={2}>সঠিক উত্তর: গ</option>
                  <option value={3}>সঠিক উত্তর: ঘ</option>
                </select>
              </div>
            ) : (
              <div className="space-y-2.5">
                <input
                  required
                  value={form.cqK}
                  onChange={(e) => setForm({ ...form, cqK: e.target.value })}
                  placeholder="ক) জ্ঞানমূলক প্রশ্ন"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                />
                <input
                  required
                  value={form.cqKh}
                  onChange={(e) => setForm({ ...form, cqKh: e.target.value })}
                  placeholder="খ) অনুধাবনমূলক প্রশ্ন"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                />
                <input
                  required
                  value={form.cqG}
                  onChange={(e) => setForm({ ...form, cqG: e.target.value })}
                  placeholder="গ) প্রয়োগমূলক প্রশ্ন"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                />
                <input
                  required
                  value={form.cqGh}
                  onChange={(e) => setForm({ ...form, cqGh: e.target.value })}
                  placeholder="ঘ) উচ্চতর দক্ষতামূলক প্রশ্ন"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                />
                <div className="p-3 rounded-xl border border-teal-200 bg-teal-50/40 space-y-2">
                  <p className="text-[11px] font-bold text-teal-800">
                    সৃজনশীল প্রশ্নের গাইড উত্তর (ক, খ, গ, ঘ):
                  </p>
                  <textarea
                    rows={2}
                    value={form.cqAnsK}
                    onChange={(e) => setForm({ ...form, cqAnsK: e.target.value })}
                    placeholder="ক) জ্ঞানমূলক উত্তর লিখুন..."
                    className="w-full px-3 py-1.5 border border-teal-200 bg-white rounded-lg text-xs"
                  />
                  <textarea
                    rows={2}
                    value={form.cqAnsKh}
                    onChange={(e) => setForm({ ...form, cqAnsKh: e.target.value })}
                    placeholder="খ) অনুধাবনমূলক উত্তর লিখুন..."
                    className="w-full px-3 py-1.5 border border-teal-200 bg-white rounded-lg text-xs"
                  />
                  <textarea
                    rows={2}
                    value={form.cqAnsG}
                    onChange={(e) => setForm({ ...form, cqAnsG: e.target.value })}
                    placeholder="গ) প্রয়োগমূলক উত্তর লিখুন..."
                    className="w-full px-3 py-1.5 border border-teal-200 bg-white rounded-lg text-xs"
                  />
                  <textarea
                    rows={2}
                    value={form.cqAnsGh}
                    onChange={(e) => setForm({ ...form, cqAnsGh: e.target.value })}
                    placeholder="ঘ) উচ্চতর দক্ষতামূলক উত্তর লিখুন..."
                    className="w-full px-3 py-1.5 border border-teal-200 bg-white rounded-lg text-xs"
                  />
                </div>
              </div>
            )}

            <textarea
              rows={2}
              value={form.explanation}
              onChange={(e) => setForm({ ...form, explanation: e.target.value })}
              placeholder="সমাধান বা ব্যাখ্যা (ঐচ্ছিক)"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                {saving ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
