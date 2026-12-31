import React, { useState, useEffect } from "react";
import { BANGLA_LABELS } from "../data/sampleQuestions";
import { Clock, Share2, Award, CheckCircle, XCircle, LogIn, ShieldCheck, KeyRound, RefreshCw, Copy, Check } from "lucide-react";
import { authFetch } from "../lib/firebase";
import MathRenderer from "./MathRenderer";
import { generateBatchCode, generateSecurityPin } from "../utils/examCodeGenerator";

interface ExamQuestion {
  id: string;
  stem: string;
  type: "MCQ" | "CQ";
  options?: string[] | null;
  correctAns?: number | null;
  explanation?: string | null;
}

interface OnlineExamPortalViewProps {
  authUser?: { uid: string; email: string | null; displayName: string | null } | null;
  onSignIn?: () => void;
}

export default function OnlineExamPortalView({
  authUser,
  onSignIn,
}: OnlineExamPortalViewProps) {
  const [mode, setMode] = useState<"teacher" | "student">("teacher");
  const [mcqQuestions, setMcqQuestions] = useState<ExamQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);

  // Teacher settings
  const [batchName, setBatchName] = useState("SSC ২০২৬ স্পেশাল ব্যাচ");
  const [examTitle, setExamTitle] = useState("পদার্থবিজ্ঞান ও গণিত কুইক টেস্ট");
  const [whiteLabel, setWhiteLabel] = useState(true);
  const [negMark, setNegMark] = useState(0.25);
  const [durationMin, setDurationMin] = useState(5);
  const [copied, setCopied] = useState(false);
  const [savingExam, setSavingExam] = useState(false);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const [savedExamId, setSavedExamId] = useState<string | null>(null);
  const [teacherNotice, setTeacherNotice] = useState<string | null>(null);
  const [pinLength, setPinLength] = useState<4 | 6>(6);
  const [batchCode, setBatchCode] = useState(() => generateBatchCode("BCH"));
  const [securityPin, setSecurityPin] = useState(() => generateSecurityPin(6));
  const [requirePin, setRequirePin] = useState(true);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Student exam state
  const [studentName, setStudentName] = useState("");
  const [studentRoll, setStudentRoll] = useState("");
  const [studentPinInput, setStudentPinInput] = useState("");
  const [pinVerified, setPinVerified] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(300);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverResult, setServerResult] = useState<{
    correct: number;
    wrong: number;
    skipped: number;
    score: number;
  } | null>(null);

  useEffect(() => {
    const loadMcqs = async () => {
      setLoadingQuestions(true);
      try {
        const res = await fetch("/api/questions?type=MCQ");
        if (!res.ok) throw new Error("প্রশ্ন লোড করা যায়নি।");
        const data = await res.json();
        setMcqQuestions(Array.isArray(data.questions) ? data.questions : []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingQuestions(false);
      }
    };
    loadMcqs();
  }, []);

  // Load exam from URL query if ?exam_slug=... is present
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const slug = params.get("exam_slug");
    if (!slug) return;
    fetch(`/api/online-exams/slug/${encodeURIComponent(slug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.exam) {
          setExamTitle(data.exam.title);
          setWhiteLabel(Boolean(data.exam.whiteLabel));
          setNegMark(Number(data.exam.negativeMarking) || 0.25);
          setDurationMin(Number(data.exam.durationMin) || 5);
          setTimeLeft((Number(data.exam.durationMin) || 5) * 60);
          setSavedSlug(data.exam.shareSlug);
          setSavedExamId(data.exam.id);
          try {
            const metaMap = JSON.parse(localStorage.getItem("ishkool_exam_credentials") || "{}");
            const meta = metaMap[data.exam.shareSlug];
            if (meta?.batchCode) setBatchCode(meta.batchCode);
            if (meta?.securityPin) setSecurityPin(meta.securityPin);
            if (typeof meta?.requirePin === "boolean") setRequirePin(meta.requirePin);
          } catch {
            // ignore storage errors
          }
          if (Array.isArray(data.questions)) {
            setMcqQuestions(data.questions.filter((q: ExamQuestion) => q.type === "MCQ"));
          }
          setMode("student");
        }
      })
      .catch((err) => console.error(err));
  }, []);

  useEffect(() => {
    if (mode !== "student" || submitted || (requirePin && !pinVerified)) return;
    if (timeLeft <= 0) {
      handleSubmitExam();
      return;
    }
    const timer = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, timeLeft, submitted, requirePin, pinVerified]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const handleCreateAndCopyLink = async () => {
    setTeacherNotice(null);
    if (!authUser) {
      setTeacherNotice("লাইভ লিংক তৈরি ও সেভ করতে Google দিয়ে সাইন ইন করুন।");
      return;
    }
    if (mcqQuestions.length === 0) {
      setTeacherNotice("পরীক্ষা তৈরি করতে কমপক্ষে ১টি MCQ প্রশ্ন থাকা প্রয়োজন।");
      return;
    }
    setSavingExam(true);
    try {
      const batchRes = await authFetch("/api/batches", {
        method: "POST",
        body: JSON.stringify({ name: batchName.trim() || "নতুন ব্যাচ" }),
      });
      if (!batchRes.ok) {
        const errData = await batchRes.json().catch(() => ({}));
        throw new Error(errData.error || "ব্যাচ তৈরি করা যায়নি।");
      }
      const batchData = await batchRes.json();
      const slug = `exam-${Date.now().toString(36)}`;
      const examRes = await authFetch("/api/online-exams", {
        method: "POST",
        body: JSON.stringify({
          title: examTitle.trim() || "কুইক টেস্ট",
          shareSlug: slug,
          whiteLabel,
          durationMin,
          negativeMarking: negMark,
          questionIds: mcqQuestions.map((q) => q.id),
          batchId: batchData.batch?.id || null,
        }),
      });
      if (!examRes.ok) {
        const errData = await examRes.json().catch(() => ({}));
        throw new Error(errData.error || "অনলাইন পরীক্ষা তৈরি করা যায়নি।");
      }
      const examData = await examRes.json();
      const finalSlug = examData.exam?.shareSlug || slug;
      setSavedSlug(finalSlug);
      setSavedExamId(examData.exam?.id || null);

      try {
        const metaMap = JSON.parse(localStorage.getItem("ishkool_exam_credentials") || "{}");
        metaMap[finalSlug] = { batchCode, securityPin, requirePin };
        localStorage.setItem("ishkool_exam_credentials", JSON.stringify(metaMap));
      } catch {
        // ignore storage errors
      }

      const url = `${window.location.origin}/?exam_slug=${encodeURIComponent(finalSlug)}&batch=${encodeURIComponent(batchCode)}`;
      await navigator.clipboard.writeText(
        `${url}\nব্যাচ কোড: ${batchCode}\nসিকিউরিটি পিন: ${securityPin}`
      );
      setCopied(true);
      setTeacherNotice("সিকিউর এক্সাম লিংক, ব্যাচ কোড ও পিন তৈরি ও কপি হয়েছে!");
      setTimeout(() => setCopied(false), 2500);
    } catch (err: unknown) {
      setTeacherNotice(err instanceof Error ? err.message : "লিংক তৈরি করা যায়নি।");
    } finally {
      setSavingExam(false);
    }
  };

  const copySingleCredential = (field: string, val: string) => {
    navigator.clipboard.writeText(val).catch(() => {});
    setCopiedField(field);
    setTimeout(() => setCopiedField((cur) => (cur === field ? null : cur)), 2000);
  };

  const handleSubmitExam = async () => {
    if (submitted || submitting) return;
    if (savedExamId && studentName.trim() && studentRoll.trim()) {
      setSubmitting(true);
      try {
        const res = await fetch(`/api/online-exams/${encodeURIComponent(savedExamId)}/submissions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentName: studentName.trim(),
            studentRoll: studentRoll.trim(),
            answers,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.submission) {
            setServerResult({
              correct: data.submission.correct,
              wrong: data.submission.wrong,
              skipped: data.submission.skipped,
              score: data.submission.score,
            });
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setSubmitting(false);
      }
    }
    setSubmitted(true);
  };

  const correctCount =
    serverResult?.correct ??
    mcqQuestions.filter((q) => answers[q.id] === q.correctAns).length;
  const wrongCount =
    serverResult?.wrong ??
    mcqQuestions.filter(
      (q) => answers[q.id] !== undefined && answers[q.id] !== q.correctAns,
    ).length;
  const finalScore =
    serverResult?.score ?? Number((correctCount - wrongCount * negMark).toFixed(2));

  return (
    <div className="space-y-4 font-sans text-left">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode("teacher")}
          className={`px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
            mode === "teacher"
              ? "bg-teal-600 text-white"
              : "bg-white border border-slate-200 text-slate-700"
          }`}
        >
          শিক্ষক প্যানেল (কুইক এক্সাম ও ব্যাচ)
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("student");
            setSubmitted(false);
            setServerResult(null);
            setAnswers({});
            setTimeLeft(durationMin * 60);
          }}
          className={`px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
            mode === "student"
              ? "bg-teal-600 text-white"
              : "bg-white border border-slate-200 text-slate-700"
          }`}
        >
          লাইভ পরীক্ষা ডেমো (শিক্ষার্থী)
        </button>
      </div>

      {mode === "teacher" ? (
        <div className="bg-white p-6 rounded-xl border border-slate-200 max-w-2xl space-y-4">
          <h3 className="font-bold text-lg text-slate-900">
            অনলাইন এক্সাম ব্যাচ ও সিকিউর লিংক তৈরি
          </h3>

          {!authUser && onSignIn && (
            <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 text-amber-800 px-3.5 py-2.5 rounded-lg text-xs">
              <span>লিংক সংরক্ষণ ও শিক্ষার্থীদের ফলাফল পেতে সাইন ইন করুন।</span>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1 bg-teal-600 text-white px-3 py-1 rounded font-bold cursor-pointer shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" /> সাইন ইন
              </button>
            </div>
          )}

          {teacherNotice && (
            <div className="text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2">
              {teacherNotice}
            </div>
          )}

          <div className="space-y-3 text-sm">
            <div>
              <label className="font-medium block mb-1">ব্যাচের নাম:</label>
              <input
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-2"
              />
            </div>
            <div>
              <label className="font-medium block mb-1">পরীক্ষার শিরোনাম:</label>
              <input
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-medium block mb-1">সময় (মিনিট):</label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={durationMin}
                  onChange={(e) => setDurationMin(Math.max(1, Number(e.target.value) || 5))}
                  className="w-full border border-slate-200 rounded-lg p-2"
                />
              </div>
              <div>
                <label className="font-medium block mb-1">নেগেটিভ মার্ক:</label>
                <select
                  value={negMark}
                  onChange={(e) => setNegMark(Number(e.target.value))}
                  className="w-full border border-slate-200 rounded-lg p-2 bg-slate-50"
                >
                  <option value={0}>০ (নেই)</option>
                  <option value={0.25}>-০.২৫</option>
                  <option value={0.5}>-০.৫০</option>
                  <option value={1}>-১.০০</option>
                </select>
              </div>
            </div>
            {/* স্বয়ংক্রিয় ব্যাচ কোড ও সিকিউরিটি পিন জেনারেটর */}
            <div className="p-4 rounded-xl bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-teal-700" />
                  <span className="text-xs font-extrabold text-slate-900">
                    স্বয়ংক্রিয় ব্যাচ কোড ও সিকিউরিটি পিন জেনারেটর
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBatchCode(generateBatchCode("BCH"));
                    setSecurityPin(generateSecurityPin(pinLength));
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold bg-teal-600 hover:bg-teal-700 text-white px-2.5 py-1 rounded-lg cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> নতুন কোড ও পিন
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-white border border-teal-200/80 rounded-lg p-2.5 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 block">ব্যাচ কোড</span>
                  <div className="flex items-center gap-1">
                    <input
                      value={batchCode}
                      onChange={(e) => setBatchCode(e.target.value.toUpperCase())}
                      className="flex-1 font-mono font-extrabold text-xs tracking-wider text-teal-800 bg-teal-50/40 border border-teal-200 rounded px-2 py-1 min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => setBatchCode(generateBatchCode("BCH"))}
                      className="p-1.5 rounded border border-slate-200 hover:bg-teal-50 text-slate-600 cursor-pointer"
                      title="নতুন ব্যাচ কোড"
                    >
                      <RefreshCw className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => copySingleCredential("batch", batchCode)}
                      className="p-1.5 rounded border border-slate-200 hover:bg-teal-50 text-slate-600 cursor-pointer"
                      title="কপি করুন"
                    >
                      {copiedField === "batch" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                <div className="bg-white border border-emerald-200/80 rounded-lg p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500">
                      <KeyRound className="w-3 h-3 text-emerald-600" /> সিকিউরিটি পিন
                    </span>
                    <div className="inline-flex rounded border border-slate-200 overflow-hidden text-[9px] font-bold">
                      {([4, 6] as const).map((len) => (
                        <button
                          key={len}
                          type="button"
                          onClick={() => {
                            setPinLength(len);
                            setSecurityPin(generateSecurityPin(len));
                          }}
                          className={`px-1.5 py-0.5 cursor-pointer ${
                            pinLength === len ? "bg-emerald-600 text-white" : "bg-slate-50 text-slate-600"
                          }`}
                        >
                          {len}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      value={securityPin}
                      onChange={(e) => setSecurityPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
                      className="flex-1 font-mono font-extrabold text-xs tracking-[0.2em] text-emerald-800 bg-emerald-50/40 border border-emerald-200 rounded px-2 py-1 min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => setSecurityPin(generateSecurityPin(pinLength))}
                      className="p-1.5 rounded border border-slate-200 hover:bg-emerald-50 text-slate-600 cursor-pointer"
                      title="নতুন পিন"
                    >
                      <RefreshCw className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => copySingleCredential("pin", securityPin)}
                      className="p-1.5 rounded border border-slate-200 hover:bg-emerald-50 text-slate-600 cursor-pointer"
                      title="কপি করুন"
                    >
                      {copiedField === "pin" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requirePin}
                  onChange={(e) => setRequirePin(e.target.checked)}
                  className="accent-teal-600 w-4 h-4"
                />
                <span>পরীক্ষায় প্রবেশের আগে শিক্ষার্থীদের সিকিউরিটি পিন যাচাই বাধ্যতামূলক করুন</span>
              </label>
            </div>

            <div className="flex items-center justify-between border border-slate-200 p-3 rounded-lg">
              <div>
                <p className="font-medium">হোয়াইট-লেবেল (White-label) মোড</p>
                <p className="text-xs text-slate-500">
                  পরীক্ষার লিংকে ইশকুলের কোনো ব্র্যান্ডিং দেখাবে না।
                </p>
              </div>
              <input
                type="checkbox"
                checked={whiteLabel}
                onChange={(e) => setWhiteLabel(e.target.checked)}
                className="w-5 h-5 accent-teal-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={savingExam}
              onClick={handleCreateAndCopyLink}
              className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white px-4 py-2 rounded-lg text-sm font-medium cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              {savingExam
                ? "তৈরি হচ্ছে..."
                : copied
                ? "লিংক কপি হয়েছে!"
                : "সিকিউর এক্সাম লিংক শেয়ার করুন"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("student");
                setSubmitted(false);
                setServerResult(null);
                setAnswers({});
                setTimeLeft(durationMin * 60);
              }}
              className="border border-teal-600 text-teal-600 hover:bg-teal-50 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer"
            >
              শিক্ষার্থী হিসেবে পরীক্ষা দেখুন →
            </button>
          </div>

          {savedSlug && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1 text-xs font-mono">
              <p className="text-slate-600 break-all">
                লিংক: {window.location.origin}/?exam_slug={savedSlug}&batch={batchCode}
              </p>
              <p className="text-teal-700 font-bold">
                ব্যাচ কোড: {batchCode} | সিকিউরিটি পিন: {securityPin}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white p-6 rounded-xl border border-slate-200 max-w-3xl mx-auto space-y-6">
          <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-200 pb-4">
            <div>
              {!whiteLabel && (
                <span className="text-[11px] bg-teal-100 text-teal-700 px-2 py-0.5 rounded font-semibold">
                  Powered by ইশকুল
                </span>
              )}
              <h2 className="text-xl font-bold mt-1 text-slate-900">{examTitle}</h2>
              <p className="text-xs text-slate-500">
                ব্যাচ: {batchName} ({batchCode}) | নেগেটিভ মার্ক: -{negMark}
              </p>
            </div>
            <div className="flex items-center gap-2 bg-amber-50 border border-amber-300 text-amber-800 px-3 py-1.5 rounded-lg font-mono font-bold">
              <Clock className="w-4 h-4" /> {formatTime(timeLeft)}
            </div>
          </div>

          {requirePin && !pinVerified && !submitted && (
            <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-teal-900">
                <KeyRound className="w-4 h-4 text-teal-700" />
                <span>পরীক্ষায় প্রবেশের জন্য সিকিউরিটি পিন দিন (ব্যাচ: {batchCode})</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={studentPinInput}
                  onChange={(e) => {
                    setStudentPinInput(e.target.value);
                    setPinError(null);
                  }}
                  placeholder={`${securityPin.length} ডিজিটের পিন লিখুন`}
                  className="flex-1 min-w-[160px] border border-teal-300 bg-white rounded-lg px-3 py-2 text-sm font-mono tracking-widest"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (studentPinInput.trim() === securityPin.trim()) {
                      setPinVerified(true);
                      setPinError(null);
                    } else {
                      setPinError("ভুল সিকিউরিটি পিন! শিক্ষকের কাছ থেকে সঠিক পিন জেনে নিন।");
                    }
                  }}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-bold cursor-pointer"
                >
                  যাচাই করুন
                </button>
              </div>
              {pinError && <p className="text-xs font-bold text-rose-600">{pinError}</p>}
            </div>
          )}

          {(!requirePin || pinVerified || submitted) && (
            <>
              {savedExamId && !submitted && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <input
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="শিক্ষার্থীর নাম"
                    className="border border-slate-200 bg-white rounded-lg p-2"
                  />
                  <input
                    value={studentRoll}
                    onChange={(e) => setStudentRoll(e.target.value)}
                    placeholder="রোল নম্বর"
                    className="border border-slate-200 bg-white rounded-lg p-2"
                  />
                </div>
              )}

              {submitted && (
                <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Award className="w-8 h-8 text-emerald-600 shrink-0" />
                    <div>
                      <h4 className="font-bold text-emerald-900">অটোমেটিক ডিটেইলড রিপোর্ট</h4>
                      <p className="text-sm text-emerald-800">
                        সঠিক: {correctCount}টি | ভুল: {wrongCount}টি | মোট প্রাপ্ত নম্বর:{" "}
                        <strong>{finalScore}</strong> / {mcqQuestions.length}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setServerResult(null);
                      setAnswers({});
                      setTimeLeft(durationMin * 60);
                    }}
                    className="bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer"
                  >
                    পুনরায় দিন
                  </button>
                </div>
              )}

              {loadingQuestions ? (
                <p className="text-center text-sm text-slate-400 py-10">প্রশ্ন লোড হচ্ছে...</p>
              ) : (
                <div className="space-y-5">
                  {mcqQuestions.map((q, idx) => (
                    <div key={q.id} className="p-4 border border-slate-200 rounded-xl space-y-3">
                      <p className="font-semibold text-sm sm:text-base text-slate-900">
                        {idx + 1}. <MathRenderer text={q.stem} />
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                        {q.options?.map((opt, oIdx) => {
                          const selected = answers[q.id] === oIdx;
                          const isCorrect =
                            typeof q.correctAns === "number" && q.correctAns === oIdx;
                          let cls =
                            "border border-slate-200 p-2.5 rounded-lg text-left flex items-center justify-between cursor-pointer ";
                          if (submitted && typeof q.correctAns === "number") {
                            if (isCorrect)
                              cls += "bg-emerald-50 border-emerald-500 font-semibold ";
                            else if (selected && !isCorrect)
                              cls += "bg-red-50 border-red-500 ";
                          } else if (selected) {
                            cls += "bg-teal-50 border-teal-600 font-semibold ";
                          }
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              disabled={submitted}
                              onClick={() => setAnswers({ ...answers, [q.id]: oIdx })}
                              className={cls}
                            >
                              <span>
                                ({BANGLA_LABELS[oIdx]}) <MathRenderer text={opt} />
                              </span>
                              {submitted && isCorrect && (
                                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                              )}
                              {submitted && selected && !isCorrect && (
                                <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {submitted && q.explanation && (
                        <p className="text-xs bg-slate-50 p-2 rounded text-slate-600">
                          <strong>ব্যাখ্যা:</strong> <MathRenderer text={q.explanation} />
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {!submitted && mcqQuestions.length > 0 && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitExam}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white py-3 rounded-xl font-bold cursor-pointer"
                >
                  {submitting ? "সাবমিট হচ্ছে..." : "পরীক্ষা সাবমিট করুন ও রিপোর্ট দেখুন"}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
