import React, { useEffect, useMemo, useState } from "react";
import {
  Sparkles,
  Printer,
  Plus,
  Trash2,
  Shuffle,
  CheckCircle2,
  Eye,
  Save,
  FolderOpen,
  X,
  LogIn,
  SlidersHorizontal,
  ArrowLeft,
} from "lucide-react";
import { BANGLA_LABELS } from "../data/sampleQuestions";
import { authFetch } from "../lib/firebase";
import MathRenderer from "./MathRenderer";
import Step4PaperStudio from "./Step4PaperStudio";
import { builderQuestionsToBank } from "../utils/studioAdapter";
import { WizardConfig } from "../types/paperSettings";
import { matchesClassSelection } from "../data/banglaQuestions";

interface BuilderQuestion {
  id: string;
  className: string;
  subject: string;
  chapter: string;
  type: "MCQ" | "CQ";
  nature: "THEORETICAL" | "MATHEMATICAL";
  sourceTag?: string | null;
  stem: string;
  options?: string[] | null;
  correctAns?: number | null;
  cqParts?: { k: string; kh: string; g: string; gh: string } | null;
  explanation?: string | null;
}

interface SavedQuestionSet {
  id: string;
  title: string;
  institute: string;
  className: string;
  subject: string;
  setCode: string;
  durationMin: number;
  totalMarks: number;
  questionIds: string[];
  createdAt: string;
}

interface QuestionBuilderViewProps {
  authUser?: { uid: string; email: string | null; displayName: string | null } | null;
  onSignIn?: () => void;
  defaultInstitute?: string;
  defaultAddress?: string;
  schoolLogo?: string | null;
  onUpdateSchoolInfo?: (name: string, address: string) => void;
}

export default function QuestionBuilderView({
  authUser,
  onSignIn,
  defaultInstitute,
  defaultAddress,
  schoolLogo,
  onUpdateSchoolInfo,
}: QuestionBuilderViewProps) {
  const [questionsDB, setQuestionsDB] = useState<BuilderQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [studioMode, setStudioMode] = useState(false);

  // Filter state
  const [classFilter, setClassFilter] = useState("সকল");
  const [subjectFilter, setSubjectFilter] = useState("সকল");
  const [typeFilter, setTypeFilter] = useState("সকল");
  const [natureFilter, setNatureFilter] = useState("সকল");

  // Header state
  const [institute, setInstitute] = useState(
    defaultInstitute || "ইশকুল আদর্শ উচ্চ বিদ্যালয়",
  );
  const [address, setAddress] = useState(
    defaultAddress || "জগন্নাথপুর, সুনামগঞ্জ, সিলেট",
  );
  const [examTitle, setExamTitle] = useState("অর্ধবার্ষিক পরীক্ষা - ২০২৬");
  const [setCode, setSetCode] = useState("ক");
  const [duration, setDuration] = useState("৩০ মিনিট");
  const [fullMarks, setFullMarks] = useState("২৫");
  const [showAnswers, setShowAnswers] = useState(false);

  useEffect(() => {
    if (defaultInstitute) setInstitute(defaultInstitute);
  }, [defaultInstitute]);

  useEffect(() => {
    if (defaultAddress) setAddress(defaultAddress);
  }, [defaultAddress]);

  // Add custom question form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [newStem, setNewStem] = useState("");
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");
  const [optC, setOptC] = useState("");
  const [optD, setOptD] = useState("");
  const [correctIdx, setCorrectIdx] = useState(0);

  // Saved question sets state
  const [savingSet, setSavingSet] = useState(false);
  const [showSavedSets, setShowSavedSets] = useState(false);
  const [savedSets, setSavedSets] = useState<SavedQuestionSet[]>([]);
  const [setsNotice, setSetsNotice] = useState<string | null>(null);

  const fetchQuestions = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/questions");
      if (!res.ok) {
        throw new Error("প্রশ্নব্যাংক লোড করা যায়নি।");
      }
      const data = await res.json();
      const rows: BuilderQuestion[] = Array.isArray(data.questions) ? data.questions : [];
      setQuestionsDB(rows);
      setSelectedIds((prev) => {
        if (prev.length > 0) return prev;
        const preferred = ["q1", "q2", "q3", "q6"].filter((id) => rows.some((r) => r.id === id));
        return preferred.length > 0 ? preferred : rows.slice(0, 4).map((r) => r.id);
      });
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "প্রশ্নব্যাংক লোড করা যায়নি।");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuestions();
  }, []);

  const classOptions = useMemo(
    () => [
      "সকল",
      ...Array.from(new Set<string>(["নবম", "দশম", ...questionsDB.map((q) => q.className)])),
    ],
    [questionsDB],
  );
  const subjectOptions = useMemo(
    () => ["সকল", ...Array.from(new Set<string>(questionsDB.map((q) => q.subject)))],
    [questionsDB],
  );

  const filteredQuestions = useMemo(() => {
    return questionsDB.filter((q) => {
      if (classFilter !== "সকল" && !matchesClassSelection(q.className, classFilter)) return false;
      if (subjectFilter !== "সকল" && q.subject !== subjectFilter) return false;
      if (typeFilter !== "সকল" && q.type !== typeFilter) return false;
      if (natureFilter !== "সকল") {
        const expected = natureFilter === "গাণিতিক" ? "MATHEMATICAL" : "THEORETICAL";
        if (q.nature !== expected) return false;
      }
      return true;
    });
  }, [questionsDB, classFilter, subjectFilter, typeFilter, natureFilter]);

  const selectedQuestions = useMemo(() => {
    return selectedIds
      .map((id) => questionsDB.find((q) => q.id === id))
      .filter(Boolean) as BuilderQuestion[];
  }, [selectedIds, questionsDB]);

  const bankQuestions = useMemo(() => builderQuestionsToBank(questionsDB), [questionsDB]);

  const studioConfig: WizardConfig = useMemo(
    () => ({
      examName: examTitle,
      className: classFilter !== "সকল" ? classFilter : "নবম",
      subject: subjectFilter !== "সকল" ? subjectFilter : "বাংলা / সাধারণ",
      chapters: [],
      questionType: "সমন্বিত প্রশ্ন",
      shortCount: 0,
      shortMark: 2,
      cqCount: selectedQuestions.filter((q) => q.type === "CQ").length,
      cqMark: 10,
      mcqCount: selectedQuestions.filter((q) => q.type === "MCQ").length,
      mcqMark: 1,
      targetCount: selectedIds.length,
      duration,
      fullMarks: Number(fullMarks.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)))) || selectedIds.length,
      instituteName: institute,
      instituteAddress: address,
    }),
    [examTitle, classFilter, subjectFilter, selectedQuestions, selectedIds.length, duration, fullMarks, institute, address]
  );

  const handleSetStudioConfig: React.Dispatch<React.SetStateAction<WizardConfig>> = (updater) => {
    const next = typeof updater === "function" ? updater(studioConfig) : updater;
    const changedSchool =
      next.instituteName !== institute || next.instituteAddress !== address;
    setInstitute(next.instituteName);
    setAddress(next.instituteAddress);
    setExamTitle(next.examName);
    setDuration(next.duration);
    setFullMarks(String(next.fullMarks));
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
            <span>প্রশ্ন বাছাইয়ে ফিরুন (Auto-Pick)</span>
          </button>
          <span className="text-xs font-bold text-teal-700 bg-teal-50 border border-teal-200 px-3 py-1 rounded-full">
            প্রশ্ন স্টুডিও মোড চালু — সব কাস্টমাইজেশন সক্রিয়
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

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleAutoPick = (count: number) => {
    const pool = [...filteredQuestions].sort(() => Math.random() - 0.5);
    setSelectedIds(pool.slice(0, count).map((q) => q.id));
  };

  const handleShuffleSet = () => {
    const sets = ["ক", "খ", "গ", "ঘ"];
    const nextSet = sets[(sets.indexOf(setCode) + 1) % sets.length];
    setSetCode(nextSet);
    setSelectedIds((prev) => [...prev].sort(() => Math.random() - 0.5));
  };

  const handleAddCustomQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStem.trim()) return;
    if (!authUser) {
      setFormNotice("প্রশ্ন সংরক্ষণ করতে প্রথমে Google দিয়ে সাইন ইন করুন।");
      return;
    }
    setSavingQuestion(true);
    setFormNotice(null);
    try {
      const res = await authFetch("/api/questions", {
        method: "POST",
        body: JSON.stringify({
          className: classFilter === "সকল" ? "নবম" : classFilter,
          subject: subjectFilter === "সকল" ? "নিজস্ব বিষয়" : subjectFilter,
          chapter: "নিজস্ব প্রশ্ন",
          type: "MCQ",
          nature: "THEORETICAL",
          sourceTag: "শিক্ষক প্রণীত",
          stem: newStem.trim(),
          options: [
            optA.trim() || "অপশন ১",
            optB.trim() || "অপশন ২",
            optC.trim() || "অপশন ৩",
            optD.trim() || "অপশন ৪",
          ],
          correctAns: correctIdx,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "প্রশ্ন যোগ করা যায়নি।");
      }
      const data = await res.json();
      const created: BuilderQuestion | undefined = data.question;
      if (created) {
        setQuestionsDB((prev) => [created, ...prev]);
        setSelectedIds((prev) => [created.id, ...prev]);
      }
      setNewStem("");
      setOptA("");
      setOptB("");
      setOptC("");
      setOptD("");
      setCorrectIdx(0);
      setShowAddForm(false);
    } catch (err: unknown) {
      setFormNotice(err instanceof Error ? err.message : "প্রশ্ন যোগ করা যায়নি।");
    } finally {
      setSavingQuestion(false);
    }
  };

  const loadSavedSets = async () => {
    if (!authUser) {
      setSetsNotice("সংরক্ষিত সেট দেখতে প্রথমে সাইন ইন করুন।");
      setShowSavedSets(true);
      return;
    }
    setShowSavedSets(true);
    setSetsNotice(null);
    try {
      const res = await authFetch("/api/question-sets");
      if (!res.ok) throw new Error("সংরক্ষিত সেট লোড করা যায়নি।");
      const data = await res.json();
      setSavedSets(Array.isArray(data.questionSets) ? data.questionSets : []);
    } catch (err: unknown) {
      setSetsNotice(err instanceof Error ? err.message : "সংরক্ষিত সেট লোড করা যায়নি।");
    }
  };

  const handleSaveSet = async () => {
    if (selectedIds.length === 0) {
      setSetsNotice("সেভ করতে কমপক্ষে ১টি প্রশ্ন নির্বাচন করুন।");
      return;
    }
    if (!authUser) {
      setSetsNotice("প্রশ্নসেট সেভ করতে Google দিয়ে সাইন ইন করুন।");
      return;
    }
    setSavingSet(true);
    setSetsNotice(null);
    try {
      const parseNum = (val: string, fallback: number) => {
        const eng = val.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
        const n = parseInt(eng, 10);
        return Number.isFinite(n) && n > 0 ? n : fallback;
      };
      const res = await authFetch("/api/question-sets", {
        method: "POST",
        body: JSON.stringify({
          title: examTitle.trim() || "প্রশ্নপত্র",
          institute: institute.trim() || "শিক্ষাপ্রতিষ্ঠান",
          className: classFilter === "সকল" ? "নবম" : classFilter,
          subject: subjectFilter === "সকল" ? "মিশ্র বিষয়" : subjectFilter,
          setCode,
          durationMin: parseNum(duration, 30),
          totalMarks: parseNum(fullMarks, 25),
          questionIds: selectedIds,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "সেট সংরক্ষণ করা যায়নি।");
      }
      const data = await res.json();
      if (data.questionSet) {
        setSavedSets((prev) => [data.questionSet, ...prev]);
      }
      setSetsNotice("প্রশ্নসেট সফলভাবে সংরক্ষিত হয়েছে!");
      setTimeout(() => setSetsNotice(null), 3000);
    } catch (err: unknown) {
      setSetsNotice(err instanceof Error ? err.message : "সেট সংরক্ষণ করা যায়নি।");
    } finally {
      setSavingSet(false);
    }
  };

  const handleDeleteSavedSet = async (id: string) => {
    try {
      const res = await authFetch(`/api/question-sets/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("মুছে ফেলা যায়নি।");
      setSavedSets((prev) => prev.filter((s) => s.id !== id));
    } catch (err: unknown) {
      setSetsNotice(err instanceof Error ? err.message : "মুছে ফেলা যায়নি।");
    }
  };

  const applySavedSet = (s: SavedQuestionSet) => {
    setInstitute(s.institute);
    setExamTitle(s.title);
    setSetCode(s.setCode || "ক");
    setDuration(`${s.durationMin} মিনিট`);
    setFullMarks(`${s.totalMarks}`);
    setSelectedIds(s.questionIds || []);
    setShowSavedSets(false);
  };

  const mcqList = selectedQuestions.filter((q) => q.type === "MCQ");
  const cqList = selectedQuestions.filter((q) => q.type === "CQ");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 font-sans text-left">
      {/* Left: Filter & Question Selection */}
      <div className="lg:col-span-5 space-y-4 print:hidden">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-base text-slate-800">১. প্রশ্ন বাছাই করুন</h2>
            <button
              type="button"
              onClick={() => handleAutoPick(5)}
              className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> ১-ক্লিকে Auto-Pick
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="border border-slate-200 rounded-lg p-2 bg-slate-50 font-medium cursor-pointer"
            >
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  {c === "সকল" ? "সকল শ্রেণি" : c}
                </option>
              ))}
            </select>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="border border-slate-200 rounded-lg p-2 bg-slate-50 font-medium cursor-pointer"
            >
              {subjectOptions.map((s) => (
                <option key={s} value={s}>
                  {s === "সকল" ? "সকল বিষয়" : s}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="border border-slate-200 rounded-lg p-2 bg-slate-50 font-medium cursor-pointer"
            >
              <option value="সকল">MCQ ও CQ</option>
              <option value="MCQ">শুধু MCQ</option>
              <option value="CQ">শুধু সৃজনশীল (CQ)</option>
            </select>

            <select
              value={natureFilter}
              onChange={(e) => setNatureFilter(e.target.value)}
              className="border border-slate-200 rounded-lg p-2 bg-slate-50 font-medium cursor-pointer"
            >
              <option value="সকল">গাণিতিক ও তত্ত্বীয়</option>
              <option value="গাণিতিক">গাণিতিক</option>
              <option value="তত্ত্বীয়">তত্ত্বীয়</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              setFormNotice(null);
            }}
            className="w-full flex items-center justify-center gap-1.5 border border-dashed border-teal-400 text-teal-600 py-2 rounded-lg text-xs font-semibold hover:bg-teal-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> নিজস্ব প্রশ্ন যুক্ত করুন
          </button>

          {showAddForm && (
            <form
              onSubmit={handleAddCustomQuestion}
              className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2 text-xs"
            >
              {!authUser && onSignIn && (
                <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-2 rounded-lg">
                  <span className="font-medium">প্রশ্ন সেভ করতে সাইন ইন করুন।</span>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="inline-flex items-center gap-1 bg-teal-600 text-white px-2.5 py-1 rounded font-bold cursor-pointer"
                  >
                    <LogIn className="w-3 h-3" /> সাইন ইন
                  </button>
                </div>
              )}
              {formNotice && (
                <p className="text-rose-600 font-semibold text-[11px]">{formNotice}</p>
              )}
              <textarea
                placeholder="প্রশ্ন লিখুন..."
                value={newStem}
                onChange={(e) => setNewStem(e.target.value)}
                className="w-full border border-slate-200 bg-white rounded p-2"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="ক)"
                  value={optA}
                  onChange={(e) => setOptA(e.target.value)}
                  className="border border-slate-200 bg-white rounded p-1.5"
                />
                <input
                  placeholder="খ)"
                  value={optB}
                  onChange={(e) => setOptB(e.target.value)}
                  className="border border-slate-200 bg-white rounded p-1.5"
                />
                <input
                  placeholder="গ)"
                  value={optC}
                  onChange={(e) => setOptC(e.target.value)}
                  className="border border-slate-200 bg-white rounded p-1.5"
                />
                <input
                  placeholder="ঘ)"
                  value={optD}
                  onChange={(e) => setOptD(e.target.value)}
                  className="border border-slate-200 bg-white rounded p-1.5"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 font-medium">
                  সঠিক উত্তর:
                  <select
                    value={correctIdx}
                    onChange={(e) => setCorrectIdx(Number(e.target.value))}
                    className="border border-slate-200 bg-white rounded p-1"
                  >
                    {BANGLA_LABELS.map((l, i) => (
                      <option key={l} value={i}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  disabled={savingQuestion}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-3 py-1 rounded font-semibold cursor-pointer"
                >
                  {savingQuestion ? "যোগ হচ্ছে..." : "যোগ করুন"}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Question list */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3 max-h-[550px] overflow-y-auto">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>
              মোট পাওয়া গেছে: {filteredQuestions.length}টি | নির্বাচিত: {selectedIds.length}টি
            </span>
          </div>

          {loading ? (
            <p className="text-center text-xs text-slate-400 py-8">প্রশ্ন লোড হচ্ছে...</p>
          ) : loadError ? (
            <div className="text-center space-y-2 py-6">
              <p className="text-xs text-rose-600 font-semibold">{loadError}</p>
              <button
                type="button"
                onClick={fetchQuestions}
                className="text-xs text-teal-600 underline font-bold cursor-pointer"
              >
                আবার চেষ্টা করুন
              </button>
            </div>
          ) : filteredQuestions.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-8">
              নির্বাচিত ফিল্টারে কোনো প্রশ্ন নেই।
            </p>
          ) : (
            filteredQuestions.map((q) => {
              const isSelected = selectedIds.includes(q.id);
              return (
                <div
                  key={q.id}
                  onClick={() => toggleSelect(q.id)}
                  className={`p-3 rounded-lg border cursor-pointer transition ${
                    isSelected
                      ? "border-teal-500 bg-teal-50/60"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <div className="flex flex-wrap gap-1.5 text-[10px]">
                      <span className="px-2 py-0.5 bg-slate-200 rounded font-bold">{q.type}</span>
                      {q.sourceTag && (
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-medium">
                          {q.sourceTag}
                        </span>
                      )}
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-medium">
                        {q.nature === "MATHEMATICAL" ? "গাণিতিক" : "তত্ত্বীয়"}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      readOnly
                      className="w-4 h-4 accent-teal-600 shrink-0"
                    />
                  </div>
                  <p className="text-xs sm:text-sm text-slate-800 font-medium leading-relaxed">
                    <MathRenderer text={q.stem} />
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Live A4 Preview & Print */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-base text-slate-800">২. লাইভ A4 প্রিভিউ ও প্রিন্ট</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleShuffleSet}
                className="flex items-center gap-1 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" /> সেট বদলান ({setCode})
              </button>
              <button
                type="button"
                onClick={() => setShowAnswers(!showAnswers)}
                className={`flex items-center gap-1 border px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  showAnswers
                    ? "bg-emerald-50 border-emerald-500 text-emerald-700"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <Eye className="w-3.5 h-3.5" /> টিচার শিট (উত্তর)
              </button>
              <button
                type="button"
                onClick={handleSaveSet}
                disabled={savingSet}
                className="flex items-center gap-1 border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" /> {savingSet ? "সেভ হচ্ছে..." : "সেট সেভ"}
              </button>
              <button
                type="button"
                onClick={loadSavedSets}
                className="flex items-center gap-1 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" /> সংরক্ষিত সেট
              </button>
              <button
                type="button"
                onClick={() => setStudioMode(true)}
                className="flex items-center gap-1.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer shadow-xs"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" /> স্টুডিওতে কাস্টমাইজ
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> প্রিন্ট / PDF
              </button>
            </div>
          </div>

          {setsNotice && (
            <div className="text-xs font-semibold text-teal-700 bg-teal-50 border border-teal-200 rounded-lg px-3 py-1.5">
              {setsNotice}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <input
              value={institute}
              onChange={(e) => setInstitute(e.target.value)}
              className="border border-slate-200 rounded p-2 col-span-2"
              placeholder="প্রতিষ্ঠানের নাম"
            />
            <input
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              className="border border-slate-200 rounded p-2 col-span-2"
              placeholder="পরীক্ষার নাম"
            />
            <input
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="border border-slate-200 rounded p-2"
              placeholder="সময়"
            />
            <input
              value={fullMarks}
              onChange={(e) => setFullMarks(e.target.value)}
              className="border border-slate-200 rounded p-2"
              placeholder="পূর্ণমান"
            />
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="col-span-2 flex items-center justify-center gap-1 text-red-600 border border-red-200 rounded hover:bg-red-50 font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> সব প্রশ্ন মুছুন
            </button>
          </div>
        </div>

        {/* Actual A4 Print Sheet */}
        <div className="bg-white p-8 rounded-xl border border-slate-200 shadow-sm print:shadow-none print:border-none print:p-0 min-h-[750px] text-slate-900">
          <div className="text-center border-b-2 border-slate-800 pb-3 mb-4">
            <h1 className="text-xl font-bold">{institute}</h1>
            <p className="text-sm font-semibold">{examTitle}</p>
            <div className="flex justify-between items-center text-xs font-medium mt-2">
              <span>সময়: {duration}</span>
              <span className="border border-slate-800 px-3 py-0.5 rounded font-bold">
                প্রশ্নপত্রের সেট: {setCode}
              </span>
              <span>পূর্ণমান: {fullMarks}</span>
            </div>
          </div>

          {mcqList.length > 0 && (
            <div className="mb-6">
              <h3 className="font-bold text-sm underline mb-3">
                বহুনির্বাচনি প্রশ্ন (সঠিক উত্তরে টিক দাও):
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                {mcqList.map((q, idx) => (
                  <div key={q.id} className="break-inside-avoid">
                    <p className="font-medium mb-1">
                      {idx + 1}. <MathRenderer text={q.stem} />
                    </p>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 pl-3 text-xs">
                      {q.options?.map((opt, oIdx) => {
                        const isAns = showAnswers && q.correctAns === oIdx;
                        return (
                          <div
                            key={oIdx}
                            className={`flex items-center gap-1 ${
                              isAns ? "font-bold text-emerald-700 bg-emerald-50 rounded px-1" : ""
                            }`}
                          >
                            <span>({BANGLA_LABELS[oIdx]})</span>
                            <MathRenderer text={opt} />
                            {isAns && <CheckCircle2 className="w-3 h-3 inline shrink-0" />}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {cqList.length > 0 && (
            <div>
              <h3 className="font-bold text-sm underline mb-3">সৃজনশীল প্রশ্ন:</h3>
              <div className="space-y-4 text-sm">
                {cqList.map((q, idx) => (
                  <div key={q.id} className="break-inside-avoid">
                    <p className="font-medium mb-1">
                      {idx + 1}. <MathRenderer text={q.stem} />
                    </p>
                    {q.cqParts && (
                      <div className="pl-4 space-y-0.5 text-xs">
                        <p>ক) <MathRenderer text={q.cqParts.k} /> — ১</p>
                        <p>খ) <MathRenderer text={q.cqParts.kh} /> — ২</p>
                        <p>গ) <MathRenderer text={q.cqParts.g} /> — ৩</p>
                        <p>ঘ) <MathRenderer text={q.cqParts.gh} /> — ৪</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {selectedQuestions.length === 0 && (
            <p className="text-center text-slate-400 py-20 text-sm">
              বাম পাশ থেকে প্রশ্ন নির্বাচন করুন অথবা Auto-Pick চাপুন।
            </p>
          )}
        </div>
      </div>

      {/* Saved Question Sets Modal */}
      {showSavedSets && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setShowSavedSets(false)}
          />
          <div className="relative z-10 bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[80vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900">সংরক্ষিত প্রশ্নসেট</h3>
              <button
                type="button"
                onClick={() => setShowSavedSets(false)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {!authUser ? (
              <div className="text-center space-y-3 py-6">
                <p className="text-xs text-slate-600 font-medium">
                  সংরক্ষিত প্রশ্নসেট দেখতে প্রথমে Google দিয়ে সাইন ইন করুন।
                </p>
                {onSignIn && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowSavedSets(false);
                      onSignIn();
                    }}
                    className="inline-flex items-center gap-1.5 bg-teal-600 text-white px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" /> Google দিয়ে সাইন ইন
                  </button>
                )}
              </div>
            ) : savedSets.length === 0 ? (
              <p className="text-center text-xs text-slate-400 py-8">
                এখনো কোনো প্রশ্নসেট সংরক্ষণ করা হয়নি।
              </p>
            ) : (
              <div className="space-y-2.5">
                {savedSets.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">{s.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {s.institute} • সেট: {s.setCode} • {s.questionIds.length}টি প্রশ্ন
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => applySavedSet(s)}
                        className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        লোড
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSavedSet(s.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
