import React, { useState, useRef } from "react";
import { BANGLA_LABELS } from "../data/sampleQuestions";
import { Printer, Upload, CheckSquare, AlertTriangle } from "lucide-react";

export default function OmrQuickSystemView() {
  const [subTab, setSubTab] = useState<"generator" | "evaluator">("generator");

  // OMR Generator state
  const [totalQuestions, setTotalQuestions] = useState<number>(40);
  const [institute, setInstitute] = useState("ইশকুল মডেল টেস্ট");
  const [examName, setExamName] = useState("অর্ধ-বার্ষিক পরীক্ষা ২০২৬");

  // OMR Evaluator state
  const [answerKeyStr, setAnswerKeyStr] = useState("ক,খ,গ,ঘ,ক,খ,গ,ঘ,ক,খ");
  const [negativeMark, setNegativeMark] = useState<number>(0.25);
  const [studentInputStr, setStudentInputStr] = useState("ক,খ,ক,ঘ,ক,খ-গ,-,ঘ,ক,খ");
  const [uploadedImg, setUploadedImg] = useState<string | null>(null);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [isScanningImg, setIsScanningImg] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [evalResult, setEvalResult] = useState<{
    total: number;
    attempted: number;
    correct: number;
    wrong: number;
    multipleTouch: number;
    score: number;
    details: { qNo: number; key: string; marked: string; status: string }[];
  } | null>(null);

  const runEvaluation = () => {
    const keys = answerKeyStr.split(",").map((s) => s.trim()).filter(Boolean);
    const studentAns = studentInputStr.split(",").map((s) => s.trim());

    let correct = 0;
    let wrong = 0;
    let multipleTouch = 0;
    let attempted = 0;

    const details = keys.map((key, idx) => {
      const marked = studentAns[idx] || "-";
      if (marked === "-" || marked === "") {
        return { qNo: idx + 1, key, marked: "খালি", status: "SKIPPED" };
      }
      attempted++;
      if (marked.includes("-") || marked.length > 1) {
        multipleTouch++;
        wrong++;
        return { qNo: idx + 1, key, marked, status: "MULTIPLE" };
      }
      if (marked === key) {
        correct++;
        return { qNo: idx + 1, key, marked, status: "CORRECT" };
      } else {
        wrong++;
        return { qNo: idx + 1, key, marked, status: "WRONG" };
      }
    });

    const score = Number((correct * 1 - wrong * negativeMark).toFixed(2));
    setEvalResult({
      total: keys.length,
      attempted,
      correct,
      wrong,
      multipleTouch,
      score,
      details,
    });
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanNotice(null);
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const src = ev.target?.result as string;
      setUploadedImg(src);
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = 400;
        canvas.height = (img.height / img.width) * 400;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
      };
      img.src = src;

      const keys = answerKeyStr.split(",").map((s) => s.trim()).filter(Boolean);
      setIsScanningImg(true);
      try {
        const res = await fetch("/api/omr/evaluate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageDataUrl: src,
            answerKey: keys,
            negativeMark,
            choicesPerQ: 4,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(data?.details)) {
          setEvalResult(data);
          setScanNotice("OpenCV OMR স্ক্যানিং সম্পন্ন হয়েছে!");
        } else {
          setScanNotice(
            data?.error ||
              "বাহ্যিক OpenCV সার্ভিস যুক্ত নেই—ম্যানুয়াল ইনপুট থেকে ফলাফল দেখানো হচ্ছে।",
          );
          runEvaluation();
        }
      } catch {
        setScanNotice(
          "বাহ্যিক OpenCV সার্ভিসে সংযোগ হয়নি—ম্যানুয়াল ইনপুট থেকে ফলাফল দেখানো হচ্ছে।",
        );
        runEvaluation();
      } finally {
        setIsScanningImg(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4 font-sans text-left">
      <div className="flex gap-2 print:hidden">
        <button
          type="button"
          onClick={() => setSubTab("generator")}
          className={`px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
            subTab === "generator"
              ? "bg-teal-600 text-white"
              : "bg-white border border-slate-200 text-slate-700"
          }`}
        >
          কাস্টম OMR শিট তৈরি
        </button>
        <button
          type="button"
          onClick={() => setSubTab("evaluator")}
          className={`px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
            subTab === "evaluator"
              ? "bg-teal-600 text-white"
              : "bg-white border border-slate-200 text-slate-700"
          }`}
        >
          OMR Evaluator (মূল্যায়ন)
        </button>
      </div>

      {subTab === "generator" ? (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap gap-3 items-center justify-between print:hidden">
            <div className="flex flex-wrap gap-3 items-center text-sm">
              <input
                value={institute}
                onChange={(e) => setInstitute(e.target.value)}
                className="border border-slate-200 rounded-lg p-2"
                placeholder="প্রতিষ্ঠানের নাম"
              />
              <input
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                className="border border-slate-200 rounded-lg p-2"
                placeholder="পরীক্ষার নাম"
              />
              <select
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(Number(e.target.value))}
                className="border border-slate-200 rounded-lg p-2 bg-slate-50 cursor-pointer"
              >
                <option value={10}>১০ টি প্রশ্ন</option>
                <option value={25}>২৫ টি প্রশ্ন</option>
                <option value={40}>৪০ টি প্রশ্ন</option>
                <option value={50}>৫০ টি প্রশ্ন</option>
                <option value={100}>১০০ টি প্রশ্ন</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium cursor-pointer"
            >
              <Printer className="w-4 h-4" /> OMR প্রিন্ট করুন
            </button>
          </div>

          <div className="bg-white p-6 rounded-xl border-2 border-slate-800 print:border-2">
            <div className="text-center border-b-2 border-slate-800 pb-3 mb-4">
              <h2 className="text-xl font-bold">{institute}</h2>
              <p className="text-sm font-medium">
                {examName} — বহুনির্বাচনি উত্তরপত্র (OMR)
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-slate-400 p-3 rounded mb-4">
              <div>নাম: ___________________</div>
              <div>রোল নং: ________________</div>
              <div>শ্রেণি: __________________</div>
              <div className="flex items-center gap-1">
                সেট কোড:
                {BANGLA_LABELS.map((l) => (
                  <span
                    key={l}
                    className="w-5 h-5 border border-slate-800 rounded-full inline-flex items-center justify-center text-[10px]"
                  >
                    {l}
                  </span>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-slate-600 mb-3">
              নিয়মাবলী: ১। বৃত্তাকার ঘরগুলো কালো কালির বলপেন দিয়ে সম্পূর্ণ ভরাট করুন। ২। একাধিক বৃত্ত ভরাট করলে উত্তর বাতিল হবে।
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              {Array.from({ length: totalQuestions }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 border-b border-dashed border-slate-300 pb-1"
                >
                  <span className="w-6 font-bold text-right">{i + 1}.</span>
                  <div className="flex gap-1.5">
                    {BANGLA_LABELS.map((lbl) => (
                      <span
                        key={lbl}
                        className="w-5 h-5 rounded-full border border-slate-800 flex items-center justify-center text-[10px] font-medium"
                      >
                        {lbl}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <h3 className="font-bold text-base">OMR স্ক্যান ও উত্তর মূল্যায়ন</h3>

            <div className="space-y-1 text-sm">
              <label className="font-medium">সঠিক উত্তরপত্র (কমা দিয়ে):</label>
              <input
                value={answerKeyStr}
                onChange={(e) => setAnswerKeyStr(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-2 font-mono text-xs"
              />
            </div>

            <div className="space-y-1 text-sm">
              <label className="font-medium">নেগেটিভ মার্কিং:</label>
              <select
                value={negativeMark}
                onChange={(e) => setNegativeMark(Number(e.target.value))}
                className="w-full border border-slate-200 rounded-lg p-2 bg-slate-50 cursor-pointer"
              >
                <option value={0}>নেগেটিভ মার্ক নেই (0)</option>
                <option value={0.25}>-0.25 প্রতি ভুল উত্তরে</option>
                <option value={0.5}>-0.50 প্রতি ভুল উত্তরে</option>
                <option value={1}>-1.00 প্রতি ভুল উত্তরে</option>
              </select>
            </div>

            <div className="space-y-1 text-sm">
              <label className="font-medium">শিক্ষার্থীর দাগানো উত্তর (টেস্ট বা ম্যানুয়াল):</label>
              <input
                value={studentInputStr}
                onChange={(e) => setStudentInputStr(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-2 font-mono text-xs"
                placeholder="যেমন: ক,খ,-,ক-খ (একাধিক দাগ দিলে ক-খ)"
              />
            </div>

            <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 text-center space-y-2">
              <Upload className="w-6 h-6 mx-auto text-teal-600" />
              <label className="block text-xs text-slate-600 cursor-pointer">
                অথবা OMR শিটের ছবি আপলোড করুন
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
              {uploadedImg && (
                <canvas
                  ref={canvasRef}
                  className="mx-auto max-h-40 rounded border border-slate-200"
                />
              )}
              {isScanningImg && (
                <p className="text-xs font-semibold text-teal-600">ছবি স্ক্যান করা হচ্ছে...</p>
              )}
              {scanNotice && (
                <p className="text-[11px] font-semibold text-slate-600">{scanNotice}</p>
              )}
            </div>

            <button
              type="button"
              onClick={runEvaluation}
              className="w-full bg-teal-600 hover:bg-teal-700 text-white py-2.5 rounded-lg font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckSquare className="w-4 h-4" /> অটো রেজাল্ট ক্যালকুলেট করুন
            </button>
          </div>

          <div className="lg:col-span-7 bg-white p-5 rounded-xl border border-slate-200">
            <h3 className="font-bold text-base mb-4">বিস্তারিত মূল্যায়ন রিপোর্ট</h3>
            {evalResult ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                  <div className="p-3 bg-teal-50 rounded-lg">
                    <p className="text-xs text-slate-600">প্রাপ্ত নম্বর</p>
                    <p className="text-xl font-bold text-teal-700">{evalResult.score}</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg">
                    <p className="text-xs text-slate-600">মোট দাগানো</p>
                    <p className="text-xl font-bold">
                      {evalResult.attempted}/{evalResult.total}
                    </p>
                  </div>
                  <div className="p-3 bg-emerald-50 rounded-lg">
                    <p className="text-xs text-emerald-700">সঠিক</p>
                    <p className="text-xl font-bold text-emerald-700">{evalResult.correct}</p>
                  </div>
                  <div className="p-3 bg-red-50 rounded-lg">
                    <p className="text-xs text-red-700">ভুল</p>
                    <p className="text-xl font-bold text-red-700">{evalResult.wrong}</p>
                  </div>
                  <div className="p-3 bg-amber-50 rounded-lg">
                    <p className="text-xs text-amber-700">একাধিক দাগ</p>
                    <p className="text-xl font-bold text-amber-700">
                      {evalResult.multipleTouch}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm border border-slate-200">
                    <thead className="bg-slate-100">
                      <tr>
                        <th className="p-2 border border-slate-200">প্রশ্ন নং</th>
                        <th className="p-2 border border-slate-200">সঠিক উত্তর</th>
                        <th className="p-2 border border-slate-200">দাগানো উত্তর</th>
                        <th className="p-2 border border-slate-200">অবস্থা</th>
                      </tr>
                    </thead>
                    <tbody>
                      {evalResult.details.map((d) => (
                        <tr key={d.qNo} className="text-center">
                          <td className="p-1.5 border border-slate-200">{d.qNo}</td>
                          <td className="p-1.5 border border-slate-200 font-bold">{d.key}</td>
                          <td className="p-1.5 border border-slate-200">{d.marked}</td>
                          <td className="p-1.5 border border-slate-200">
                            {d.status === "CORRECT" && (
                              <span className="text-emerald-600 font-semibold">সঠিক</span>
                            )}
                            {d.status === "WRONG" && (
                              <span className="text-red-600 font-semibold">
                                ভুল (-{negativeMark})
                              </span>
                            )}
                            {d.status === "MULTIPLE" && (
                              <span className="text-amber-600 font-semibold inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> একাধিক দাগ (বাতিল)
                              </span>
                            )}
                            {d.status === "SKIPPED" && (
                              <span className="text-slate-400">ফাঁকা</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <p className="text-slate-400 text-center py-16 text-sm">
                বাম পাশ থেকে অটো রেজাল্ট বাটনে ক্লিক করুন।
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
