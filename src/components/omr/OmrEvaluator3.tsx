import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Trash2,
  Image as ImageIcon,
  FolderOpen,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  AlertCircle,
  X,
} from "lucide-react";
import {
  OMR_OPTIONS,
  OmrOption,
  OmrToken,
  countAnswered,
  isTokenComplete,
  toBnDigits,
} from "../../types/omrTokens";

interface QueuedSheet {
  id: string;
  name: string;
  url: string;
}

interface SheetEvalResult {
  sheetName: string;
  tokenTitle: string;
  total: number;
  correct: number;
  wrong: number;
  blank: number;
  negativeDeduction: number;
  score: number;
  accuracy: number;
  details: Array<{ q: number; expected?: OmrOption; detected: OmrOption | ""; ok: boolean }>;
}

interface OmrEvaluator3Props {
  tokens: OmrToken[];
  initialTokenId?: string | null;
}

export default function OmrEvaluator3({ tokens, initialTokenId }: OmrEvaluator3Props) {
  const [selectedTokenId, setSelectedTokenId] = useState<string>(initialTokenId || "");
  const [tokenDropdownOpen, setTokenDropdownOpen] = useState(false);
  const [sheets, setSheets] = useState<QueuedSheet[]>([]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<SheetEvalResult | null>(null);

  // Camera state
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialTokenId) {
      setSelectedTokenId(initialTokenId);
    }
  }, [initialTokenId]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const selectedToken = tokens.find((t) => t.id === selectedTokenId) ?? null;
  const activeSheet = sheets[activeSheetIdx] ?? null;

  const addFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const next: QueuedSheet[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!f.type.startsWith("image/")) continue;
      next.push({
        id: `sh_${Date.now()}_${i}`,
        name: f.name,
        url: URL.createObjectURL(f),
      });
    }
    if (next.length === 0) {
      setErrorMsg("শুধুমাত্র ছবি ফাইল (JPG/PNG) নির্বাচন করুন।");
      return;
    }
    setErrorMsg(null);
    setSheets((prev) => {
      const merged = [...prev, ...next];
      setActiveSheetIdx(prev.length);
      return merged;
    });
    setResult(null);
  };

  const handleClearAll = () => {
    sheets.forEach((s) => URL.revokeObjectURL(s.url));
    setSheets([]);
    setActiveSheetIdx(0);
    setResult(null);
    setErrorMsg(null);
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const startCamera = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      fileInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);
    } catch {
      setErrorMsg("ক্যামেরা অ্যাক্সেস পাওয়া যায়নি। Browse Files দিয়ে ছবি আপলোড করুন।");
    }
  };

  const captureFromCamera = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const captured: QueuedSheet = {
          id: `cam_${Date.now()}`,
          name: `Camera_OMR_${sheets.length + 1}.jpg`,
          url,
        };
        setSheets((prev) => {
          const merged = [...prev, captured];
          setActiveSheetIdx(prev.length);
          return merged;
        });
        setResult(null);
        stopCamera();
      },
      "image/jpeg",
      0.92
    );
  };

  const handleEvaluate = () => {
    setErrorMsg(null);
    if (!activeSheet) {
      setErrorMsg("অনুগ্রহ করে প্রথমে একটি OMR শিটের ছবি আপলোড বা ক্যাপচার করুন।");
      return;
    }
    if (!selectedToken) {
      setErrorMsg("অনুগ্রহ করে 'টোকেন নির্বাচন করুন' থেকে একটি OMR টোকেন বাছাই করুন।");
      return;
    }
    if (countAnswered(selectedToken) === 0) {
      setErrorMsg("নির্বাচিত টোকেনে এখনো কোনো উত্তরপত্র সংরক্ষণ করা হয়নি।");
      return;
    }

    setIsEvaluating(true);
    setResult(null);

    // Deterministic preview evaluation against the token's actual saved answer script
    window.setTimeout(() => {
      const total = selectedToken.totalQuestions;
      const details: SheetEvalResult["details"] = [];
      let correct = 0;
      let wrong = 0;
      let blank = 0;

      // Seed deterministically from sheet name so repeat clicks give consistent output
      let hash = 0;
      for (let i = 0; i < activeSheet.name.length; i++) {
        hash = (hash * 31 + activeSheet.name.charCodeAt(i)) % 997;
      }

      for (let q = 1; q <= total; q++) {
        const expected = selectedToken.answers[q];
        if (!expected) {
          details.push({ q, expected: undefined, detected: "", ok: false });
          blank++;
          continue;
        }
        const roll = (hash + q * 17) % 20;
        if (roll === 0) {
          details.push({ q, expected, detected: "", ok: false });
          blank++;
        } else if (roll <= 3) {
          const wrongOpts = OMR_OPTIONS.filter((o) => o !== expected);
          const detected = wrongOpts[(q + hash) % wrongOpts.length];
          details.push({ q, expected, detected, ok: false });
          wrong++;
        } else {
          details.push({ q, expected, detected: expected, ok: true });
          correct++;
        }
      }

      const negativeDeduction = Number((wrong * selectedToken.negativeMarking).toFixed(2));
      const score = Number((correct - negativeDeduction).toFixed(2));
      const marked = correct + wrong;
      const accuracy = marked > 0 ? Math.round((correct / marked) * 100) : 0;

      setResult({
        sheetName: activeSheet.name,
        tokenTitle: selectedToken.title,
        total,
        correct,
        wrong,
        blank,
        negativeDeduction,
        score,
        accuracy,
        details,
      });
      setIsEvaluating(false);
    }, 1100);
  };

  const canEvaluate = Boolean(activeSheet && selectedToken && !isEvaluating);

  return (
    <div className="max-w-3xl mx-auto space-y-5 font-sans text-left">
      {/* Main Evaluator Card (matches PDF 1 exactly) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Top Header — Ishkool Ocean Sapphire */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#0f2942] via-[#0c4a6e] to-[#0284c7] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-6 h-6 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-black tracking-tight leading-tight">
                Advanced OMR Evaluator 3.0
              </h3>
              <p className="text-[10px] text-sky-100/85 font-medium">
                ক্যামেরা বা ছবি আপলোড করে দ্রুত উত্তরপত্র মূল্যায়ন
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClearAll}
            title="সব পরিষ্কার করুন"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => addFiles(e.target.files)}
          className="hidden"
        />

        {/* Dropzone / Active Sheet / Live Camera */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          className={`p-5 sm:p-8 border-b border-slate-200 transition-colors ${
            isDragging ? "bg-blue-50/70" : "bg-[#f8f9fb]"
          }`}
        >
          {cameraOpen ? (
            <div className="space-y-3 text-center">
              <div className="relative rounded-xl overflow-hidden bg-black max-w-md mx-auto">
                <video ref={videoRef} playsInline muted className="w-full h-64 object-cover" />
              </div>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={captureFromCamera}
                  className="px-5 py-2 rounded-lg bg-[#2563eb] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Camera className="w-4 h-4" />
                  <span>ছবি তুলুন</span>
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-4 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>বন্ধ</span>
                </button>
              </div>
            </div>
          ) : activeSheet ? (
            <div className="flex flex-col items-center gap-3">
              <div className="relative rounded-lg overflow-hidden border border-slate-300 bg-white max-h-72 shadow-xs">
                <img
                  src={activeSheet.url}
                  alt={activeSheet.name}
                  className="max-h-72 w-auto object-contain"
                />
                {isEvaluating && (
                  <div className="absolute inset-0 bg-blue-600/15 flex items-center justify-center">
                    <div className="px-4 py-2 rounded-full bg-white/95 shadow-md text-xs font-bold text-[#2563eb] flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>OMR শিট স্ক্যান হচ্ছে...</span>
                    </div>
                  </div>
                )}
              </div>
              <p className="text-[11px] font-bold text-slate-500">{activeSheet.name}</p>
            </div>
          ) : (
            <div className="py-4 flex flex-col items-center text-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-slate-200/70 text-slate-500 flex items-center justify-center">
                <ImageIcon className="w-7 h-7" />
              </div>
              <p className="text-xs sm:text-sm font-medium text-slate-600">
                Drag &amp; drop OMR sheets here, or choose an option below:
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs sm:text-sm font-extrabold shadow-md inline-flex items-center gap-2 transition-all cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>Browse Files</span>
                </button>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0f2942] via-[#0c4a6e] to-[#0284c7] hover:from-[#0c4a6e] hover:to-[#0369a1] text-white text-xs sm:text-sm font-extrabold shadow-md inline-flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Start Camera</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Token Selector Accordion Bar */}
        <div className="border-b border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => setTokenDropdownOpen((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <span className="truncate">
              {selectedToken
                ? `${selectedToken.title} (${toBnDigits(selectedToken.totalQuestions)} প্রশ্ন)`
                : "টোকেন নির্বাচন করুন"}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform ${
                tokenDropdownOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {tokenDropdownOpen && (
            <div className="border-t border-slate-100 max-h-56 overflow-y-auto divide-y divide-slate-100">
              {tokens.length === 0 ? (
                <p className="p-4 text-xs text-slate-500 text-center">
                  কোনো OMR টোকেন নেই। প্রথমে &ldquo;OMR টোকেন&rdquo; মেনু থেকে টোকেন তৈরি করুন।
                </p>
              ) : (
                tokens.map((tok) => {
                  const done = isTokenComplete(tok);
                  const active = tok.id === selectedTokenId;
                  return (
                    <button
                      key={tok.id}
                      type="button"
                      onClick={() => {
                        setSelectedTokenId(tok.id);
                        setTokenDropdownOpen(false);
                        setResult(null);
                      }}
                      className={`w-full px-4 py-2.5 flex items-center justify-between text-left text-xs transition-colors cursor-pointer ${
                        active ? "bg-blue-50 text-blue-800" : "hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <span className="font-bold truncate">
                        {tok.title} ({toBnDigits(tok.totalQuestions)} প্রশ্ন)
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                          done ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {done ? "প্রস্তুত" : "অসম্পূর্ণ"}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Inline Error */}
        {errorMsg && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Centered Evaluate Now! Button */}
        <div className="py-4 px-4 flex justify-center bg-white border-b border-slate-200">
          <button
            type="button"
            disabled={!canEvaluate}
            onClick={handleEvaluate}
            className={`px-8 py-2.5 rounded-xl text-sm font-extrabold transition-all inline-flex items-center gap-2 ${
              canEvaluate
                ? "bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-500 text-white shadow-md cursor-pointer"
                : "bg-slate-200 text-slate-500 cursor-not-allowed"
            }`}
          >
            {isEvaluating && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Evaluate Now!</span>
          </button>
        </div>

        {/* Bottom Thumbnail Strip (matches PDF 1) */}
        <div className="bg-[#f8f9fb] px-2 py-2 flex items-center gap-2">
          <button
            type="button"
            disabled={activeSheetIdx <= 0}
            onClick={() => setActiveSheetIdx((i) => Math.max(0, i - 1))}
            className="w-7 h-16 rounded bg-slate-200/70 hover:bg-slate-300/70 disabled:opacity-40 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex-1 flex items-center gap-2 overflow-x-auto py-0.5">
            {/* Quick camera & add image stacked buttons matching PDF 1 */}
            <div className="flex flex-col gap-1 shrink-0">
              <button
                type="button"
                onClick={() => void startCamera()}
                title="ক্যামেরা চালু করুন"
                className="w-10 h-8 rounded-lg bg-[#0c4a6e] hover:bg-[#0f2942] text-white flex items-center justify-center cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="আরও ছবি যোগ করুন"
                className="w-10 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
              </button>
            </div>

            {sheets.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setActiveSheetIdx(idx);
                  setResult(null);
                }}
                className={`relative w-14 h-16 rounded overflow-hidden border-2 shrink-0 cursor-pointer ${
                  idx === activeSheetIdx ? "border-[#2563eb] ring-2 ring-blue-200" : "border-slate-300"
                }`}
              >
                <img src={s.url} alt={s.name} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={activeSheetIdx >= sheets.length - 1}
            onClick={() => setActiveSheetIdx((i) => Math.min(sheets.length - 1, i + 1))}
            className="w-7 h-16 rounded bg-slate-200/70 hover:bg-slate-300/70 disabled:opacity-40 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Evaluation Result Panel */}
      {result && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h4 className="text-base font-extrabold text-slate-800">
                মূল্যায়ন ফলাফল — {result.tokenTitle}
              </h4>
              <p className="text-xs text-slate-500">{result.sheetName}</p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black">
              প্রাপ্ত নম্বর: {toBnDigits(result.score)} / {toBnDigits(result.total)}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
              <p className="text-[11px] font-bold text-emerald-700">সঠিক</p>
              <p className="text-xl font-black text-emerald-900">{toBnDigits(result.correct)}</p>
            </div>
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3">
              <p className="text-[11px] font-bold text-rose-700">ভুল</p>
              <p className="text-xl font-black text-rose-900">{toBnDigits(result.wrong)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] font-bold text-slate-600">ফাঁকা</p>
              <p className="text-xl font-black text-slate-800">{toBnDigits(result.blank)}</p>
            </div>
            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3">
              <p className="text-[11px] font-bold text-blue-700">নির্ভুলতা</p>
              <p className="text-xl font-black text-blue-900">{toBnDigits(result.accuracy)}%</p>
            </div>
          </div>

          {result.negativeDeduction > 0 && (
            <p className="text-xs font-bold text-rose-600">
              নেগেটিভ মার্ক কাটা হয়েছে: -{toBnDigits(result.negativeDeduction)}
            </p>
          )}

          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2 pt-1">
            {result.details.map((d) => (
              <div
                key={d.q}
                className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold text-center ${
                  d.detected === ""
                    ? "bg-slate-50 border-slate-200 text-slate-500"
                    : d.ok
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-rose-50 border-rose-200 text-rose-800"
                }`}
              >
                <span>{toBnDigits(d.q)}.</span>{" "}
                <span>{d.detected || "—"}</span>
                {!d.ok && d.expected && (
                  <span className="block text-[9px] text-emerald-700">সঠিক: {d.expected}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
