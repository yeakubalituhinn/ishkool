import React, { useEffect, useState } from "react";
import {
  Plus,
  X,
  Info,
  Target,
  Pencil,
  Clock,
  CheckCircle2,
  Trash2,
  ArrowLeft,
  Save,
  ScanLine,
  AlertCircle,
} from "lucide-react";
import {
  OMR_OPTIONS,
  OmrOption,
  OmrTemplateKind,
  OmrToken,
  countAnswered,
  formatOmrTimestamp,
  isTokenComplete,
  toBnDigits,
} from "../../types/omrTokens";
import { OmrTemplateThumbnail } from "./OmrSheetTemplates";

interface OmrTokenManagerProps {
  tokens: OmrToken[];
  onChangeTokens: (tokens: OmrToken[]) => void;
  creatorName: string;
  onScanToken: (tokenId: string) => void;
}

export default function OmrTokenManager({
  tokens,
  onChangeTokens,
  creatorName,
  onScanToken,
}: OmrTokenManagerProps) {
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create modal state
  const [newTitle, setNewTitle] = useState("");
  const [newTemplate, setNewTemplate] = useState<OmrTemplateKind>("signature");
  const [newTotalQuestions, setNewTotalQuestions] = useState(30);
  const [newNegMark, setNewNegMark] = useState(0);
  const [modalError, setModalError] = useState<string | null>(null);

  // Detail edit state
  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editNegMark, setEditNegMark] = useState(0);
  const [draftAnswers, setDraftAnswers] = useState<Record<number, OmrOption>>({});
  const [detailNotice, setDetailNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const selectedToken = tokens.find((t) => t.id === selectedTokenId) ?? null;

  useEffect(() => {
    if (selectedToken) {
      setDraftAnswers({ ...selectedToken.answers });
      setEditTitle(selectedToken.title);
      setEditNegMark(selectedToken.negativeMarking);
      setIsEditingMeta(false);
      setDetailNotice(null);
    }
  }, [selectedTokenId]); // eslint-disable-line react-hooks/exhaustive-deps

  const showTempNotice = (type: "ok" | "err", text: string) => {
    setDetailNotice({ type, text });
    window.setTimeout(() => {
      setDetailNotice((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  };

  const handleCreateToken = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTitle.trim();
    if (!cleaned) {
      setModalError("অনুগ্রহ করে পরীক্ষা বা একটি টাইটেল লিখুন।");
      return;
    }
    const total = Math.max(5, Math.min(100, Math.floor(newTotalQuestions) || 30));
    const created: OmrToken = {
      id: `tok_${Date.now().toString(36)}`,
      title: cleaned,
      template: newTemplate,
      totalQuestions: total,
      negativeMarking: newNegMark,
      answers: {},
      createdBy: creatorName || "শিক্ষক",
      createdAt: new Date().toISOString(),
    };
    onChangeTokens([created, ...tokens]);
    setNewTitle("");
    setNewTemplate("signature");
    setNewTotalQuestions(30);
    setNewNegMark(0);
    setModalError(null);
    setIsModalOpen(false);
    setSelectedTokenId(created.id);
  };

  const handleDeleteToken = (id: string) => {
    onChangeTokens(tokens.filter((t) => t.id !== id));
    if (selectedTokenId === id) setSelectedTokenId(null);
    setConfirmDeleteId(null);
  };

  const handleToggleBubble = (qNum: number, opt: OmrOption) => {
    setDraftAnswers((prev) => {
      const next = { ...prev };
      if (next[qNum] === opt) {
        delete next[qNum];
      } else {
        next[qNum] = opt;
      }
      return next;
    });
  };

  const handleSaveAnswers = () => {
    if (!selectedToken) return;
    const updated = tokens.map((t) =>
      t.id === selectedToken.id ? { ...t, answers: { ...draftAnswers } } : t
    );
    onChangeTokens(updated);
    showTempNotice("ok", "উত্তরপত্র সফলভাবে সংরক্ষিত হয়েছে!");
  };

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedToken || !editTitle.trim()) return;
    const updated = tokens.map((t) =>
      t.id === selectedToken.id
        ? { ...t, title: editTitle.trim(), negativeMarking: editNegMark }
        : t
    );
    onChangeTokens(updated);
    setIsEditingMeta(false);
    showTempNotice("ok", "টোকেনের তথ্য আপডেট করা হয়েছে।");
  };

  // ==================== DETAIL VIEW (matches PDFs 2, 3, 4) ====================
  if (selectedToken) {
    const total = selectedToken.totalQuestions;
    const savedAnsweredCount = countAnswered(selectedToken);
    const savedRemaining = Math.max(0, total - savedAnsweredCount);
    const complete = isTokenComplete(selectedToken);

    const draftAnsweredCount = Object.keys(draftAnswers).filter(
      (k) => Number(k) >= 1 && Number(k) <= total && draftAnswers[Number(k)]
    ).length;

    const mid = Math.ceil(total / 2);
    const leftQs = Array.from({ length: mid }, (_, i) => i + 1);
    const rightQs = Array.from({ length: total - mid }, (_, i) => mid + i + 1);

    return (
      <div className="max-w-4xl mx-auto space-y-4 font-sans text-left">
        <button
          type="button"
          onClick={() => setSelectedTokenId(null)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3.5 py-2 rounded-lg cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>সব OMR টোকেন</span>
        </button>

        {/* Main White Detail Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          {/* Header */}
          <div className="py-4 px-5 border-b border-slate-100 flex items-center justify-center gap-2">
            <Target className="w-5 h-5 text-rose-500" />
            <h3 className="text-base sm:text-lg font-extrabold text-[#2b3e50]">
              OMR টোকেন এর বিস্তারিত তথ্য
            </h3>
          </div>

          <div className="p-5 sm:p-7 space-y-5">
            {/* Top Grid: Info Left, Thumbnail Right */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-8 space-y-3.5">
                {/* Title Row + Amber Edit Button */}
                {isEditingMeta ? (
                  <form
                    onSubmit={handleSaveMeta}
                    className="flex flex-wrap items-center gap-2 bg-amber-50/60 border border-amber-200 p-3 rounded-lg"
                  >
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-amber-300 text-xs font-bold bg-white focus:outline-none"
                    />
                    <select
                      value={editNegMark}
                      onChange={(e) => setEditNegMark(Number(e.target.value))}
                      className="px-2.5 py-1.5 rounded-lg border border-amber-300 text-xs font-bold bg-white"
                    >
                      <option value={0}>নেগেটিভ নেই</option>
                      <option value={0.25}>নেগেটিভ ০.২৫</option>
                      <option value={0.5}>নেগেটিভ ০.৫০</option>
                      <option value={1}>নেগেটিভ ১.০০</option>
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                    >
                      আপডেট
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingMeta(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                    >
                      বাতিল
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-lg font-extrabold text-slate-800">{selectedToken.title}</h4>
                    <button
                      type="button"
                      onClick={() => setIsEditingMeta(true)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 text-xs font-bold cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                  </div>
                )}

                {/* Info Card 1 */}
                <div className="bg-slate-50/90 border border-slate-100 rounded-lg p-4 space-y-1.5 text-xs sm:text-[13px] font-medium text-slate-700">
                  <p>
                    মোট প্রশ্ন: <strong className="text-slate-900">{toBnDigits(total)}</strong>
                  </p>
                  <p>
                    নেগেটিভ মার্কিং:{" "}
                    <strong className="text-slate-900">
                      {selectedToken.negativeMarking > 0
                        ? toBnDigits(selectedToken.negativeMarking)
                        : "নেই"}
                    </strong>
                  </p>
                  <p>
                    উত্তরপত্র:{" "}
                    {complete ? (
                      <strong className="text-emerald-600 font-bold">সম্পূর্ণ</strong>
                    ) : (
                      <strong className="text-rose-500 font-bold">
                        {savedRemaining} প্রশ্ন বাকি আছে
                      </strong>
                    )}
                  </p>
                </div>

                {/* Info Card 2 */}
                <div className="bg-slate-50/90 border border-slate-100 rounded-lg p-4 space-y-1 text-xs text-slate-600">
                  <p>
                    তৈরী করেছেন: <strong className="text-slate-800">{selectedToken.createdBy}</strong>
                  </p>
                  <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{formatOmrTimestamp(selectedToken.createdAt)}</span>
                  </p>
                </div>
              </div>

              {/* Right Thumbnail Preview */}
              <div className="md:col-span-4 flex flex-col items-center">
                <div className="w-36">
                  <OmrTemplateThumbnail
                    kind={selectedToken.template}
                    label={selectedToken.template === "signature" ? "Signature OMR" : "General OMR"}
                    compact
                  />
                </div>
              </div>
            </div>

            {/* Status Bar (matches PDF 4 vs PDF 2/3) */}
            {complete ? (
              <div className="rounded-lg border border-emerald-300 bg-emerald-50/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span>Token is ready to scan.</span>
                </div>
                <button
                  type="button"
                  onClick={() => onScanToken(selectedToken.id)}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-extrabold shadow-sm inline-flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <ScanLine className="w-3.5 h-3.5" />
                  <span>Scan Now</span>
                </button>
              </div>
            ) : (
              <div className="text-center py-1 text-xs font-bold text-rose-500">
                ** উত্তরপত্র আপডেট করুন।
              </div>
            )}

            {detailNotice && (
              <div
                className={`px-4 py-2.5 rounded-lg border text-xs font-bold flex items-center gap-2 ${
                  detailNotice.type === "ok"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-rose-50 border-rose-200 text-rose-800"
                }`}
              >
                {detailNotice.type === "ok" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{detailNotice.text}</span>
              </div>
            )}

            {/* Answer Script Marking Section */}
            <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50/60">
              <div className="bg-white border-b border-slate-200 py-2.5 px-4 text-center">
                <p className="text-xs font-bold text-slate-700">
                  আপনার প্রশ্নের উত্তরগুলো মার্ক করে নিচে &apos;Save&apos; বাটনে ক্লিক করুন
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  নির্বাচিত: {toBnDigits(draftAnsweredCount)} / {toBnDigits(total)}
                </p>
              </div>

              <div className="p-4 sm:p-6">
                <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-lg p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                  {/* Left Column */}
                  <div className="space-y-2">
                    {leftQs.map((q) => (
                      <div key={q} className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700 w-6 text-right shrink-0">
                          {toBnDigits(q)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {OMR_OPTIONS.map((opt) => {
                            const active = draftAnswers[q] === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => handleToggleBubble(q, opt)}
                                className={`w-7 h-7 rounded-full text-xs font-bold border transition-all cursor-pointer flex items-center justify-center ${
                                  active
                                    ? "bg-[#0f2942] border-[#0f2942] text-white shadow-xs"
                                    : "bg-white border-slate-300 text-slate-600 hover:border-slate-500"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Right Column */}
                  <div className="space-y-2">
                    {rightQs.map((q) => (
                      <div key={q} className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700 w-6 text-right shrink-0">
                          {toBnDigits(q)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {OMR_OPTIONS.map((opt) => {
                            const active = draftAnswers[q] === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => handleToggleBubble(q, opt)}
                                className={`w-7 h-7 rounded-full text-xs font-bold border transition-all cursor-pointer flex items-center justify-center ${
                                  active
                                    ? "bg-[#0f2942] border-[#0f2942] text-white shadow-xs"
                                    : "bg-white border-slate-300 text-slate-600 hover:border-slate-500"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Save Button */}
                <div className="flex justify-center pt-5">
                  <button
                    type="button"
                    onClick={handleSaveAnswers}
                    className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-extrabold shadow-md transition-all cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save করুন</span>
                  </button>
                </div>

                {/* Full-width bottom status/action bar */}
                <button
                  type="button"
                  onClick={handleSaveAnswers}
                  className={`w-full mt-4 py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold text-white transition-all cursor-pointer shadow-sm ${
                    complete
                      ? "bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-600 hover:to-orange-600"
                      : "bg-gradient-to-r from-[#0f2942] via-[#0c4a6e] to-[#0284c7] hover:from-[#0c4a6e] hover:to-[#0369a1]"
                  }`}
                >
                  {complete ? "Answer Script Update করুন" : "উত্তরপত্র সম্পূর্ণ করুন"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== TOKEN LIST VIEW (matches PDF 5 background) ====================
  return (
    <div className="space-y-5 font-sans text-left">
      <div className="rounded-2xl bg-gradient-to-r from-[#0f2942] via-[#0c4a6e] to-[#0284c7] text-white p-4 sm:p-5 shadow-md flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-black">
            আমার তৈরী OMR টোকেন
          </h3>
          <p className="text-[11px] sm:text-xs text-sky-100/90">
            প্রতিটি পরীক্ষার উত্তরপত্র ও টেমপ্লেট আলাদা টোকেনে সংরক্ষণ করে সরাসরি স্ক্যান করুন।
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setModalError(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:to-amber-500 text-slate-950 text-xs sm:text-sm font-extrabold shadow-md transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Token</span>
        </button>
      </div>

      {tokens.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-600">কোনো OMR টোকেন এখনো তৈরি করা হয়নি।</p>
          <p className="text-xs text-slate-400">
            উপরের &ldquo;+ New Token&rdquo; বাটনে ক্লিক করে প্রথম টোকেন তৈরি করুন।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tokens.map((tok) => {
            const done = isTokenComplete(tok);
            const answered = countAnswered(tok);
            const remaining = Math.max(0, tok.totalQuestions - answered);
            return (
              <div
                key={tok.id}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-3xs hover:border-emerald-300 transition-all flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-20 shrink-0">
                    <OmrTemplateThumbnail
                      kind={tok.template}
                      label={tok.template === "signature" ? "Signature" : "General"}
                      compact
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <h4 className="text-sm font-extrabold text-slate-800 truncate">{tok.title}</h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      মোট প্রশ্ন: {toBnDigits(tok.totalQuestions)} · নেগেটিভ:{" "}
                      {tok.negativeMarking > 0 ? toBnDigits(tok.negativeMarking) : "নেই"}
                    </p>
                    <p className="text-[11px] font-bold">
                      {done ? (
                        <span className="text-emerald-600">✓ উত্তরপত্র সম্পূর্ণ</span>
                      ) : (
                        <span className="text-rose-500">{remaining} প্রশ্ন বাকি আছে</span>
                      )}
                    </p>
                    <p className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatOmrTimestamp(tok.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedTokenId(tok.id)}
                      className="px-3 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      বিস্তারিত
                    </button>
                    {done && (
                      <button
                        type="button"
                        onClick={() => onScanToken(tok.id)}
                        className="px-3 py-1.5 rounded-md bg-[#2ecc71] hover:bg-[#27ae60] text-white text-xs font-bold cursor-pointer"
                      >
                        Scan Now
                      </button>
                    )}
                  </div>
                  {confirmDeleteId === tok.id ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteToken(tok.id)}
                      className="px-2.5 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                    >
                      মুছুন?
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(tok.id)}
                      className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="মুছুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== NEW TOKEN MODAL (pinned header + scrollable body + pinned footer) ==================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-md max-h-[90vh] rounded-xl overflow-hidden shadow-2xl border border-slate-200 flex flex-col">
            {/* Ocean Sapphire Header with Warm Amber Left Accent */}
            <div className="shrink-0 bg-gradient-to-r from-[#0f2942] via-[#0c4a6e] to-[#0369a1] text-white px-5 py-3.5 flex items-center justify-between border-l-4 border-amber-400">
              <h3 className="text-sm sm:text-base font-extrabold">নতুন টোকেন তৈরী</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-300 hover:text-white p-1 rounded cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateToken} className="flex flex-col flex-1 min-h-0">
              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
                {/* Soft Green Info Alert */}
                <div className="bg-emerald-50/80 border border-emerald-200 rounded-lg p-2.5 flex items-start gap-2 text-xs text-emerald-900">
                  <span className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Info className="w-2.5 h-2.5" />
                  </span>
                  <p className="leading-snug font-medium">
                    টোকেন এর মধ্যে আপনার পরীক্ষার উত্তরপত্র, কোন OMR টেমপ্লেটে পরীক্ষা নিয়েছেন এই তথ্য গুলো থাকবে।
                  </p>
                </div>

                {modalError && (
                  <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                    {modalError}
                  </p>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    পরীক্ষার নাম / টাইটেল
                  </label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="যেমন: বার্ষিক পরীক্ষা ২০২৬"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-emerald-500 text-sm font-medium focus:outline-none bg-slate-50/40"
                  />
                </div>

                {/* Template Picker */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-slate-600">
                    OMR Template নির্বাচন করুন
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <OmrTemplateThumbnail
                      kind="signature"
                      label="সিগনেচার"
                      selected={newTemplate === "signature"}
                      onClick={() => setNewTemplate("signature")}
                      compact
                    />
                    <OmrTemplateThumbnail
                      kind="general"
                      label="সাধারণ"
                      selected={newTemplate === "general"}
                      onClick={() => setNewTemplate("general")}
                      compact
                    />
                  </div>
                </div>

                {/* Question Count (custom input + quick pills) & Negative Marking */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600">
                      মোট প্রশ্ন (১–১০০)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={newTotalQuestions}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        setNewTotalQuestions(Number.isFinite(raw) ? Math.max(1, Math.min(100, Math.floor(raw))) : 30);
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold bg-white focus:outline-none focus:border-emerald-500"
                    />
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {[20, 30, 50, 100].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setNewTotalQuestions(n)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                            newTotalQuestions === n
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-400"
                          }`}
                        >
                          {toBnDigits(n)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600">
                      নেগেটিভ মার্কিং
                    </label>
                    <select
                      value={newNegMark}
                      onChange={(e) => setNewNegMark(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold bg-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value={0}>নেই</option>
                      <option value={0.25}>০.২৫</option>
                      <option value={0.5}>০.৫০</option>
                      <option value={1}>১.০০</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Sticky Footer — ALWAYS visible */}
              <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-4 sm:px-5 py-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-md border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-extrabold shadow-md cursor-pointer transition-all"
                >
                  টোকেন তৈরি করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
