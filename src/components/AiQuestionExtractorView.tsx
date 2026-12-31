import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles,
  Upload,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  Database,
  SlidersHorizontal,
  Code2,
  Copy,
  Check,
  X,
  ArrowLeft,
  Wand2,
  AlertCircle,
  Loader2,
  LogIn,
  Download,
} from "lucide-react";
import { BANGLA_LETTERS, toBanglaNum } from "../data/banglaQuestions";
import { SchoolProfile } from "../types";
import { WizardConfig } from "../types/paperSettings";
import { builderQuestionsToBank, BuilderQuestionInput } from "../utils/studioAdapter";
import { downloadBoardPrintHtml } from "../utils/exportPrintHtml";
import { authFetch } from "../lib/firebase";
import MathRenderer from "./MathRenderer";
import Step4PaperStudio from "./Step4PaperStudio";

interface AiQuestionExtractorViewProps {
  schoolProfile: SchoolProfile | null;
  schoolLogo?: string | null;
  authUser?: { uid: string; email: string | null; displayName: string | null } | null;
  onSignIn?: () => void;
  onUpdateSchoolInfo?: (name: string, address: string) => void;
}

interface TaxonomySummary {
  summary: {
    totalQuestions: number;
    totalMcq: number;
    totalCq: number;
    classCount: number;
    sources: string[];
  };
  classes: Array<{
    className: string;
    subjects: Array<{
      subject: string;
      chapters: Array<{ chapter: string; total: number; mcq: number; cq: number }>;
    }>;
  }>;
}

interface ExtractedQuestion extends BuilderQuestionInput {
  createdByAi?: boolean;
}

const DEFAULT_CLASSES = [
  "ষষ্ঠ শ্রেণি",
  "সপ্তম শ্রেণি",
  "অষ্টম শ্রেণি",
  "নবম",
  "দশম",
  "একাদশ-দ্বাদশ (HSC)",
];

const DEFAULT_SUBJECTS = [
  "বাংলা ১ম পত্র",
  "বাংলা ২য় পত্র",
  "তথ্য ও যোগাযোগ প্রযুক্তি",
  "গণিত",
  "পদার্থবিজ্ঞান",
  "রসায়ন",
  "জীববিজ্ঞান",
  "উচ্চতর গণিত",
  "বাংলাদেশ ও বিশ্বপরিচয়",
  "বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা",
  "বিজ্ঞান",
  "ভূগোল ও পরিবেশ",
  "পৌরনীতি ও নাগরিকতা",
  "ইসলাম ও নৈতিক শিক্ষা",
  "English First Paper",
  "English Second Paper",
  "ব্যবসায় উদ্যোগ",
  "ফিন্যান্স ও ব্যাংকিং",
  "হিসাববিজ্ঞান",
  "কৃষিশিক্ষা",
  "অর্থনীতি",
  "গার্হস্থ্য বিজ্ঞান",
  "হিন্দুধর্ম শিক্ষা",
];

export default function AiQuestionExtractorView({
  schoolProfile,
  schoolLogo,
  authUser,
  onSignIn,
  onUpdateSchoolInfo,
}: AiQuestionExtractorViewProps) {
  const [inputMode, setInputMode] = useState<"file" | "text">("file");
  const [pastedText, setPastedText] = useState("");
  const [fileDataUrl, setFileDataUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [fileMime, setFileMime] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [className, setClassName] = useState("নবম");
  const [subject, setSubject] = useState("পদার্থবিজ্ঞান");
  const [chapter, setChapter] = useState("গতি ও বল");
  const [mcqCount, setMcqCount] = useState(5);
  const [cqCount, setCqCount] = useState(1);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");

  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedQuestion[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showJson, setShowJson] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [autoSaveToDb, setAutoSaveToDb] = useState(false);

  // Save to PostgreSQL state
  const [isSavingDb, setIsSavingDb] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Question Server v1 live taxonomy + 1-click Auto-Generate
  const [taxonomy, setTaxonomy] = useState<TaxonomySummary | null>(null);
  const [autoBusy, setAutoBusy] = useState(false);

  // Studio Mode state
  const [studioMode, setStudioMode] = useState(false);
  const [studioSchoolName, setStudioSchoolName] = useState(
    schoolProfile?.schoolName || "ইশকুল আদর্শ উচ্চ বিদ্যালয়"
  );
  const [studioSchoolAddress, setStudioSchoolAddress] = useState(
    schoolProfile?.schoolAddress || "জগন্নাথপুর, সুনামগঞ্জ, সিলেট"
  );

  useEffect(() => {
    if (schoolProfile?.schoolName) setStudioSchoolName(schoolProfile.schoolName);
    if (schoolProfile?.schoolAddress) setStudioSchoolAddress(schoolProfile.schoolAddress);
  }, [schoolProfile?.schoolName, schoolProfile?.schoolAddress]);

  const loadTaxonomy = async () => {
    try {
      const res = await fetch("/api/v1/taxonomy");
      if (!res.ok) return;
      const data: TaxonomySummary = await res.json();
      setTaxonomy(data);
    } catch {
      // silent background check
    }
  };

  useEffect(() => {
    loadTaxonomy();
  }, []);

  const handleFilePicked = (file: File | undefined) => {
    if (!file) return;
    setExtractError(null);
    const valid =
      file.type === "application/pdf" ||
      file.type === "image/png" ||
      file.type === "image/jpeg" ||
      file.type === "image/webp";
    if (!valid) {
      setExtractError("শুধু PNG, JPG, WebP ছবি অথবা PDF ফাইল আপলোড করুন।");
      return;
    }
    if (file.size > 7 * 1024 * 1024) {
      setExtractError("ফাইলের সাইজ সর্বোচ্চ ৭ MB হতে পারবে।");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setFileDataUrl(reader.result);
        setFileName(file.name);
        setFileMime(file.type);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearFile = () => {
    setFileDataUrl(null);
    setFileName("");
    setFileMime("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleExtract = async () => {
    setExtractError(null);
    setSaveMessage(null);
    setSaveError(null);

    if (inputMode === "file" && !fileDataUrl) {
      setExtractError("অনুগ্রহ করে পাঠ্যবইয়ের একটি ছবি বা PDF আপলোড করুন।");
      return;
    }
    if (inputMode === "text" && !pastedText.trim()) {
      setExtractError("অনুগ্রহ করে পাঠ্যবইয়ের একটি অনুচ্ছেদ পেস্ট করুন।");
      return;
    }

    if (autoSaveToDb && !authUser) {
      setSaveError("সরাসরি ডেটাবেসে সেভ করতে প্রথমে লগইন করুন।");
      return;
    }

    setIsExtracting(true);
    try {
      const endpoint = autoSaveToDb
        ? "/api/v1/ai/extract-and-save"
        : "/api/v1/ai/extract-from-image";
      const fetchFn = autoSaveToDb ? authFetch : fetch;
      const res = await fetchFn(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileDataUrl: inputMode === "file" ? fileDataUrl : "",
          text: inputMode === "text" ? pastedText : "",
          className,
          subject,
          chapter: chapter.trim() || "সাধারণ অধ্যায়",
          mcqCount,
          cqCount,
          difficulty,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "AI প্রশ্ন এক্সট্র্যাক্ট করতে ব্যর্থ হয়েছে।");
      }
      const list: ExtractedQuestion[] = Array.isArray(data.questions) ? data.questions : [];
      setExtracted(list);
      setSelectedIds(list.map((q) => q.id));
      setShowJson(false);
      if (autoSaveToDb) {
        setSaveMessage(
          data.message || `${toBanglaNum(list.length)}টি প্রশ্ন সরাসরি PostgreSQL সার্ভারে সেভ হয়েছে!`
        );
        loadTaxonomy();
      }
    } catch (err: unknown) {
      setExtractError(
        err instanceof Error ? err.message : "সার্ভারের সাথে সংযোগে সমস্যা হয়েছে।"
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleQuickAutoGenerate = async () => {
    setAutoBusy(true);
    setExtractError(null);
    setSaveMessage(null);
    setSaveError(null);
    try {
      const res = await fetch("/api/v1/papers/auto-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          className: "সকল",
          subject: "সকল",
          mcqCount: Math.max(1, mcqCount),
          cqCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "ডেটাবেস থেকে অটো প্রশ্ন বাছাই করা যায়নি।");
      }
      const rows: ExtractedQuestion[] = data?.generated?.questions || [];
      if (rows.length === 0) {
        setExtractError("ডেটাবেসে এখনো পর্যাপ্ত প্রশ্ন নেই। আগে AI এক্সট্র্যাক্ট করে সেভ করুন!");
        return;
      }
      setExtracted(rows);
      setSelectedIds(rows.map((q) => q.id));
      setSaveMessage(
        `প্রশ্ন সার্ভার থেকে ডুপ্লিকেট ছাড়া ${toBanglaNum(rows.length)}টি প্রশ্ন নির্বাচন করা হয়েছে!`
      );
    } catch (err: unknown) {
      setExtractError(
        err instanceof Error ? err.message : "অটো জেনারেশনে সমস্যা হয়েছে।"
      );
    } finally {
      setAutoBusy(false);
    }
  };

  const handleToggleQuestion = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedQuestions = useMemo(
    () => extracted.filter((q) => selectedIds.includes(q.id)),
    [extracted, selectedIds]
  );

  const handleSaveSelectedToDb = async () => {
    if (!authUser) {
      setSaveError("ডেটাবেসে সংরক্ষণ করতে প্রথমে লগইন করুন।");
      return;
    }
    if (selectedQuestions.length === 0) {
      setSaveError("সংরক্ষণের জন্য কমপক্ষে ১টি প্রশ্ন টিক দিয়ে নির্বাচন করুন।");
      return;
    }

    setIsSavingDb(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      const payloadQuestions = selectedQuestions.map((q) => ({
        className: q.className,
        subject: q.subject,
        chapter: q.chapter,
        type: q.type,
        nature: "THEORETICAL",
        sourceTag: q.sourceTag || `AI OCR • ${q.chapter}`,
        stem: q.stem,
        options: q.type === "MCQ" ? q.options : null,
        correctAns: q.type === "MCQ" ? q.correctAns : null,
        cqParts: q.type === "CQ" ? q.cqParts : null,
        cqAnswers: q.type === "CQ" ? q.cqAnswers || null : null,
        explanation: q.explanation || null,
      }));

      const res = await authFetch("/api/questions/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions: payloadQuestions }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "ডেটাবেসে সেভ করা যায়নি।");
      }
      setSaveMessage(
        `${toBanglaNum(data.insertedCount || payloadQuestions.length)}টি প্রশ্ন সফলভাবে PostgreSQL প্রশ্ন সার্ভারে সংরক্ষিত হয়েছে!`
      );
      loadTaxonomy();
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : "সংরক্ষণে ত্রুটি ঘটেছে।");
    } finally {
      setIsSavingDb(false);
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(selectedQuestions, null, 2));
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadJson = () => {
    const payload = {
      questions: selectedQuestions.map((q) => ({
        ...q,
        ...(q.type === "CQ"
          ? {
              cqParts: q.cqParts || { k: "", kh: "", g: "", gh: "" },
              cqAnswers: q.cqAnswers || { k: "", kh: "", g: "", gh: "" },
            }
          : {}),
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(subject || "questions").replace(/\s+/g, "_")}_with_answers.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const bankQuestions = useMemo(() => builderQuestionsToBank(extracted), [extracted]);

  const studioConfig: WizardConfig = useMemo(
    () => ({
      examName: `${chapter || "অধ্যায়ভিত্তিক"} মূল্যায়ন পরীক্ষা`,
      className,
      subject,
      chapters: [chapter || "সাধারণ অধ্যায়"],
      questionType: "সমন্বিত প্রশ্ন",
      shortCount: 0,
      shortMark: 2,
      cqCount: selectedQuestions.filter((q) => q.type === "CQ").length,
      cqMark: 10,
      mcqCount: selectedQuestions.filter((q) => q.type === "MCQ").length,
      mcqMark: 1,
      targetCount: selectedIds.length,
      duration: "৪০ মিনিট",
      fullMarks: selectedQuestions.reduce((sum, q) => sum + (q.type === "CQ" ? 10 : 1), 0) || 10,
      instituteName: studioSchoolName,
      instituteAddress: studioSchoolAddress,
    }),
    [chapter, className, subject, selectedIds.length, selectedQuestions, studioSchoolName, studioSchoolAddress]
  );

  const handleSetStudioConfig: React.Dispatch<React.SetStateAction<WizardConfig>> = (updater) => {
    const next = typeof updater === "function" ? updater(studioConfig) : updater;
    const changedSchool =
      next.instituteName !== studioSchoolName ||
      next.instituteAddress !== studioSchoolAddress;
    setStudioSchoolName(next.instituteName);
    setStudioSchoolAddress(next.instituteAddress);
    setClassName(next.className);
    setSubject(next.subject);
    if (changedSchool && onUpdateSchoolInfo) {
      onUpdateSchoolInfo(next.instituteName, next.instituteAddress);
    }
  };

  if (studioMode) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-3xs print:hidden">
          <button
            type="button"
            onClick={() => setStudioMode(false)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-950 bg-slate-50 hover:bg-slate-100 px-3.5 py-1.5 rounded-xl border border-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>AI এক্সট্র্যাক্টরে ফিরুন</span>
          </button>
          <span className="text-xs font-bold text-teal-700 bg-teal-50 border border-teal-200 px-3 py-1 rounded-full">
            প্রশ্ন স্টুডিও মোড — ২-কলাম, লোগো, সেট কোড, প্রিন্ট ও PDF সক্রিয়
          </span>
        </div>

        <Step4PaperStudio
          config={studioConfig}
          setConfig={handleSetStudioConfig}
          allQuestions={bankQuestions}
          selectedIds={selectedIds}
          setSelectedIds={setSelectedIds}
          onAddMoreQuestions={() => setStudioMode(false)}
          schoolLogo={schoolLogo}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 text-left font-sans">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#031d38] via-slate-900 to-teal-950 text-white p-6 sm:p-7 shadow-lg border border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-teal-500/20 text-teal-200 border border-teal-400/30 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Question Server • /api/v1</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              ছবি, PDF বা অনুচ্ছেদ থেকে ১-ক্লিকে প্রশ্ন তৈরি
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              পাঠ্যবইয়ের পাতার ছবি বা PDF আপলোড করুন অথবা অনুচ্ছেদ পেস্ট করুন — AI স্বয়ংক্রিয়ভাবে
              বিশুদ্ধ ইউনিকোড বাংলা ও KaTeX গণিত সমীকরণসহ MCQ এবং সৃজনশীল (ক, খ, গ, ঘ) তৈরি করবে।
            </p>
          </div>

          {/* Live Taxonomy Counter Card */}
          <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl p-4 min-w-[240px] space-y-2.5 shrink-0">
            <div className="flex items-center justify-between text-[11px] text-teal-200 font-bold">
              <span className="inline-flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" />
                লাইভ প্রশ্ন সার্ভার
              </span>
              <span>PostgreSQL</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-white/10 rounded-xl py-2 px-1">
                <div className="text-lg font-black leading-none">
                  {taxonomy ? toBanglaNum(taxonomy.summary.totalQuestions) : "—"}
                </div>
                <div className="text-[10px] text-slate-300 mt-1">মোট প্রশ্ন</div>
              </div>
              <div className="bg-white/10 rounded-xl py-2 px-1">
                <div className="text-lg font-black leading-none text-teal-300">
                  {taxonomy ? toBanglaNum(taxonomy.summary.totalMcq) : "—"}
                </div>
                <div className="text-[10px] text-slate-300 mt-1">MCQ</div>
              </div>
              <div className="bg-white/10 rounded-xl py-2 px-1">
                <div className="text-lg font-black leading-none text-amber-300">
                  {taxonomy ? toBanglaNum(taxonomy.summary.totalCq) : "—"}
                </div>
                <div className="text-[10px] text-slate-300 mt-1">সৃজনশীল</div>
              </div>
            </div>
            <button
              type="button"
              disabled={autoBusy}
              onClick={handleQuickAutoGenerate}
              className="w-full inline-flex items-center justify-center gap-1.5 bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs py-2 rounded-xl transition cursor-pointer"
            >
              {autoBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              <span>সার্ভার থেকে ১-ক্লিক Auto-Generate</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Input + Config (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 shadow-3xs space-y-4">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setInputMode("file")}
              className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl transition cursor-pointer ${
                inputMode === "file"
                  ? "bg-white text-slate-900 shadow-3xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <ImageIcon className="w-4 h-4 text-teal-600" />
              <span>ছবি / PDF আপলোড</span>
            </button>
            <button
              type="button"
              onClick={() => setInputMode("text")}
              className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl transition cursor-pointer ${
                inputMode === "text"
                  ? "bg-white text-slate-900 shadow-3xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <FileText className="w-4 h-4 text-teal-600" />
              <span>অনুচ্ছেদ পেস্ট করুন</span>
            </button>
          </div>

          {/* Input Body */}
          {inputMode === "file" ? (
            <div className="space-y-3">
              {!fileDataUrl ? (
                <label className="flex flex-col items-center justify-center gap-2.5 border-2 border-dashed border-slate-300 hover:border-teal-500 bg-slate-50 hover:bg-teal-50/40 rounded-2xl p-7 text-center cursor-pointer transition">
                  <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-extrabold text-slate-800">
                      বইয়ের পাতার ছবি বা PDF নির্বাচন করুন
                    </p>
                    <p className="text-[11px] text-slate-500">
                      PNG, JPG, WebP অথবা PDF (সর্বোচ্চ ৭ MB)
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    onChange={(e) => handleFilePicked(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
              ) : (
                <div className="relative rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <button
                    type="button"
                    onClick={handleClearFile}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 cursor-pointer"
                    title="ফাইল সরান"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  {fileMime === "application/pdf" ? (
                    <div className="flex items-center gap-3 py-4 px-2">
                      <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                        <FileText className="w-6 h-6" />
                      </div>
                      <div className="min-w-0 pr-6">
                        <p className="text-xs font-bold text-slate-900 truncate">{fileName}</p>
                        <p className="text-[11px] text-slate-500">PDF ডকুমেন্ট প্রস্তুত</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <img
                        src={fileDataUrl}
                        alt={fileName}
                        className="w-full max-h-56 object-contain rounded-xl bg-white border border-slate-200"
                      />
                      <p className="text-[11px] font-semibold text-slate-600 truncate pr-8">
                        {fileName}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-600">
                পাঠ্যবইয়ের অনুচ্ছেদ / টপিক লিখুন বা পেস্ট করুন:
              </label>
              <textarea
                rows={7}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="উদাহরণ: স্থির অবস্থান থেকে একটি গাড়ি 4 m/s² সুষম ত্বরণে যাত্রা শুরু করল... অথবা বাংলা গল্প/কবিতার কোনো অনুচ্ছেদ পেস্ট করুন।"
                className="w-full border border-slate-200 rounded-2xl p-3 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 resize-y"
              />
            </div>
          )}

          {/* Curriculum Config */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">শ্রেণি</label>
              <select
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 font-semibold bg-white"
              >
                {DEFAULT_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">বিষয়</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 font-semibold bg-white"
              >
                {DEFAULT_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">অধ্যায়</label>
              <input
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                placeholder="যেমন: গতি, প্রত্যুপকার, আলোর প্রতিফলন"
                className="w-full border border-slate-200 rounded-xl px-3 py-2 font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                MCQ সংখ্যা
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={mcqCount}
                onChange={(e) => setMcqCount(Math.max(0, Math.min(20, Number(e.target.value) || 0)))}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                সৃজনশীল (CQ)
              </label>
              <input
                type="number"
                min={0}
                max={5}
                value={cqCount}
                onChange={(e) => setCqCount(Math.max(0, Math.min(5, Number(e.target.value) || 0)))}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 font-bold"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-slate-600">কাঠিন্য মাত্রা</label>
            <div className="grid grid-cols-3 gap-1.5 text-xs font-bold">
              {(
                [
                  { id: "easy", label: "সহজ" },
                  { id: "medium", label: "মাঝারি" },
                  { id: "hard", label: "কঠিন" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDifficulty(item.id)}
                  className={`py-2 rounded-xl border transition cursor-pointer ${
                    difficulty === item.id
                      ? "bg-teal-600 border-teal-600 text-white"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {extractError && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{extractError}</span>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSaveToDb}
              onChange={(e) => setAutoSaveToDb(e.target.checked)}
              className="accent-teal-600 w-4 h-4 rounded"
            />
            <span>এক্সট্র্যাক্ট করে সরাসরি প্রশ্ন সার্ভারে সেভ করুন (extract-and-save)</span>
          </label>

          <button
            type="button"
            disabled={isExtracting}
            onClick={handleExtract}
            className="w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-60 text-white font-extrabold text-sm py-3 rounded-2xl shadow-md shadow-teal-600/20 transition cursor-pointer"
          >
            {isExtracting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>AI বিশ্লেষণ করে প্রশ্ন তৈরি করছে...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-200" />
                <span>AI দিয়ে প্রশ্ন এক্সট্র্যাক্ট ও তৈরি করুন</span>
              </>
            )}
          </button>
        </div>

        {/* Right: Results Preview + Actions (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-5 shadow-3xs space-y-4 min-h-[420px]">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-extrabold text-base text-slate-900">
                প্রস্তুত প্রশ্নসমূহ{" "}
                {extracted.length > 0 && (
                  <span className="text-xs font-bold text-teal-700 bg-teal-50 border border-teal-100 px-2 py-0.5 rounded-full ml-1">
                    {toBanglaNum(selectedIds.length)} / {toBanglaNum(extracted.length)} নির্বাচিত
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-500">
                সরাসরি ডেটাবেসে সেভ করুন অথবা প্রশ্ন স্টুডিওতে খুলে PDF/প্রিন্ট করুন
              </p>
            </div>

            {extracted.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowJson((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-xl cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>{showJson ? "কার্ড দেখুন" : "JSON"}</span>
                </button>
                <button
                  type="button"
                  disabled={isSavingDb || selectedQuestions.length === 0}
                  onClick={handleSaveSelectedToDb}
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-3.5 py-1.5 rounded-xl cursor-pointer"
                >
                  {isSavingDb ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Database className="w-3.5 h-3.5" />
                  )}
                  <span>ডেটাবেসে সেভ</span>
                </button>
                <button
                  type="button"
                  disabled={selectedQuestions.length === 0}
                  onClick={() =>
                    downloadBoardPrintHtml({
                      schoolName: studioSchoolName,
                      schoolAddress: studioSchoolAddress,
                      examTitle: `${chapter || "অধ্যায়ভিত্তিক"} মূল্যায়ন পরীক্ষা`,
                      className,
                      subject,
                      setCode: "ক",
                      duration: "৪০ মিনিট",
                      questions: selectedQuestions,
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 px-3 py-1.5 rounded-xl cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>প্রিন্ট HTML</span>
                </button>
                <button
                  type="button"
                  disabled={selectedQuestions.length === 0}
                  onClick={() => setStudioMode(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-[#031d38] hover:bg-slate-800 disabled:opacity-60 text-white px-3.5 py-1.5 rounded-xl cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>স্টুডিওতে খুলুন</span>
                </button>
              </div>
            )}
          </div>

          {saveMessage && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{saveMessage}</span>
            </div>
          )}

          {saveError && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <span>{saveError}</span>
              {!authUser && onSignIn && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center gap-1 font-bold bg-amber-500 hover:bg-amber-600 text-white px-3 py-1 rounded-lg cursor-pointer shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>লগইন</span>
                </button>
              )}
            </div>
          )}

          {extracted.length === 0 ? (
            <div className="py-16 text-center space-y-3 text-slate-400">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center">
                <Sparkles className="w-7 h-7 text-teal-500/70" />
              </div>
              <p className="text-sm font-bold text-slate-600">
                এখনো কোনো প্রশ্ন এক্সট্র্যাক্ট করা হয়নি
              </p>
              <p className="text-xs max-w-md mx-auto leading-relaxed">
                বাম পাশে বইয়ের পাতার ছবি/PDF আপলোড করুন অথবা অনুচ্ছেদ পেস্ট করে{" "}
                <strong>“AI দিয়ে প্রশ্ন এক্সট্র্যাক্ট ও তৈরি করুন”</strong> বাটনে ক্লিক করুন। চাইলে
                উপরে থেকে PostgreSQL প্রশ্ন সার্ভারের <strong>Auto-Generate</strong> বাটনও ব্যবহার
                করতে পারেন।
              </p>
            </div>
          ) : showJson ? (
            <div className="space-y-2">
              <div className="flex justify-end">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="inline-flex items-center gap-1 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 px-3 py-1 rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON ডাউনলোড (উত্তরসহ)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-900 bg-teal-50 px-3 py-1 rounded-lg cursor-pointer"
                  >
                    {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedJson ? "কপি হয়েছে" : "JSON কপি করুন"}</span>
                  </button>
                </div>
              </div>
              <pre className="bg-slate-950 text-teal-100 rounded-2xl p-4 text-[11px] overflow-auto max-h-[520px] leading-relaxed">
                {JSON.stringify(selectedQuestions, null, 2)}
              </pre>
            </div>
          ) : (
            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {extracted.map((q, idx) => {
                const isSelected = selectedIds.includes(q.id);
                return (
                  <div
                    key={q.id}
                    className={`rounded-2xl border p-4 space-y-2.5 transition ${
                      isSelected
                        ? "border-teal-300 bg-teal-50/25"
                        : "border-slate-200 bg-slate-50/40 opacity-75"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleQuestion(q.id)}
                          className="mt-1 accent-teal-600 w-4 h-4 rounded"
                        />
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-extrabold bg-slate-900 text-white px-2 py-0.5 rounded-md">
                              {q.type === "CQ" ? "সৃজনশীল (CQ)" : "বহুনির্বাচনী (MCQ)"}
                            </span>
                            <span className="text-[10px] font-bold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                              {q.sourceTag || q.chapter}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-slate-900 leading-snug pt-0.5">
                            {toBanglaNum(idx + 1)}। <MathRenderer text={q.stem} />
                          </div>
                        </div>
                      </label>
                    </div>

                    {q.type === "MCQ" && Array.isArray(q.options) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-6 text-xs">
                        {q.options.map((opt, optIdx) => {
                          const isAns = q.correctAns === optIdx;
                          return (
                            <div
                              key={optIdx}
                              className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 border ${
                                isAns
                                  ? "border-emerald-400 bg-emerald-50 text-emerald-950 font-bold"
                                  : "border-slate-200 bg-white text-slate-700"
                              }`}
                            >
                              <span className="font-bold">({BANGLA_LETTERS[optIdx]})</span>
                              <span className="flex-1">
                                <MathRenderer text={opt} />
                              </span>
                              {isAns && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {q.type === "CQ" && q.cqParts && (
                      <div className="space-y-2 pl-6 text-xs text-slate-800">
                        <div className="space-y-1">
                          <p>
                            <strong>ক)</strong> <MathRenderer text={q.cqParts.k} />
                          </p>
                          <p>
                            <strong>খ)</strong> <MathRenderer text={q.cqParts.kh} />
                          </p>
                          <p>
                            <strong>গ)</strong> <MathRenderer text={q.cqParts.g} />
                          </p>
                          <p>
                            <strong>ঘ)</strong> <MathRenderer text={q.cqParts.gh} />
                          </p>
                        </div>
                        {q.cqAnswers && (q.cqAnswers.k || q.cqAnswers.kh || q.cqAnswers.g || q.cqAnswers.gh) && (
                          <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-2.5 space-y-1 text-[11px] text-slate-800">
                            <p className="font-extrabold text-teal-800">উত্তরসমূহ (গাইড সমাধান):</p>
                            {q.cqAnswers.k && <p><strong>ক)</strong> <MathRenderer text={q.cqAnswers.k} /></p>}
                            {q.cqAnswers.kh && <p><strong>খ)</strong> <MathRenderer text={q.cqAnswers.kh} /></p>}
                            {q.cqAnswers.g && <p><strong>গ)</strong> <MathRenderer text={q.cqAnswers.g} /></p>}
                            {q.cqAnswers.gh && <p><strong>ঘ)</strong> <MathRenderer text={q.cqAnswers.gh} /></p>}
                          </div>
                        )}
                      </div>
                    )}

                    {q.explanation && (
                      <div className="ml-6 text-[11px] bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-slate-600">
                        <strong className="text-teal-700">ব্যাখ্যা:</strong>{" "}
                        <MathRenderer text={q.explanation} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
