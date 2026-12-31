import React, { useState, useRef, useEffect } from "react";
import {
  Presentation, ChevronLeft, ChevronRight, Eye, EyeOff, Pen, Eraser,
  Trash2, Printer, Maximize2, Minimize2, Timer, Play, Pause, RotateCcw, Highlighter
} from "lucide-react";
import { QuestionPaper } from "../types";

interface SlideItem {
  id: string;
  sectionTitle: string;
  number: string;
  text: string;
  options?: string[];
  subQuestions?: Array<{ mark: string; text: string; marks: number }>;
  answer?: string;
  marks?: number;
  image?: string;
}

interface SmartboardViewProps {
  history: Array<{
    id: string;
    timestamp: string;
    paper: QuestionPaper;
  }>;
  activePaper: QuestionPaper | null;
}

const DEMO_SLIDES: SlideItem[] = [
  {
    id: "demo-1",
    sectionTitle: "ক বিভাগ: বহুনির্বাচনী প্রশ্ন (MCQ)",
    number: "১",
    text: "উদ্ভিদ সালোকসংশ্লেষণ প্রক্রিয়ায় কোন গ্যাসটি বায়ুমণ্ডল থেকে গ্রহণ করে?",
    options: ["ক) অক্সিজেন", "খ) কার্বন ডাই-অক্সাইড", "গ) নাইট্রোজেন", "ঘ) হাইড্রোজেন"],
    answer: "খ) কার্বন ডাই-অক্সাইড",
    marks: 1
  },
  {
    id: "demo-2",
    sectionTitle: "ক বিভাগ: বহুনির্বাচনী প্রশ্ন (MCQ)",
    number: "২",
    text: "একটি ত্রিভুজের তিনটি কোণের সমষ্টি কত ডিগ্রি?",
    options: ["ক) ৯০°", "খ) ১২০°", "গ) ১৮০°", "ঘ) ৩৬০°"],
    answer: "গ) ১৮০°",
    marks: 1
  },
  {
    id: "demo-3",
    sectionTitle: "খ বিভাগ: সৃজনশীল প্রশ্ন (CQ)",
    number: "৩",
    text: "রাহুল একটি ১০০ গ্রাম ভরের বলকে খাড়া উপরের দিকে ২০ মি/সে বেগে নিক্ষেপ করল।",
    subQuestions: [
      { mark: "ক", text: "গতিশক্তি কাকে বলে?", marks: 1 },
      { mark: "খ", text: "কাজের মাত্রা নির্ণয় করো।", marks: 2 },
      { mark: "গ", text: "বলটি সর্বোচ্চ কত উচ্চতায় উঠবে?", marks: 3 },
      { mark: "ঘ", text: "সর্বোচ্চ উচ্চতায় এর যান্ত্রিক শক্তি সংরক্ষিত থাকে কি না—বিশ্লেষণ করো।", marks: 4 }
    ],
    answer: "সর্বোচ্চ উচ্চতা h = u² / 2g = 400 / 19.6 ≈ 20.41 মিটার।",
    marks: 10
  }
];

const PEN_COLORS = [
  { name: "লাল", value: "#ef4444" },
  { name: "নীল", value: "#2563eb" },
  { name: "সবুজ", value: "#16a34a" },
  { name: "হলুদ", value: "#facc15" },
  { name: "সাদা", value: "#f8fafc" }
];

export default function SmartboardView({ history, activePaper }: SmartboardViewProps) {
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    activePaper ? "active" : history.length > 0 ? history[0].id : "demo"
  );
  const [slideIdx, setSlideIdx] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [boardTheme, setBoardTheme] = useState<"dark" | "chalk" | "light">("dark");
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Live Quiz Timer
  const [timerSec, setTimerSec] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Drawing canvas state
  const [tool, setTool] = useState<"pen" | "highlighter" | "eraser">("pen");
  const [penColor, setPenColor] = useState("#facc15");
  const [penWidth, setPenWidth] = useState(3);
  const [isDrawing, setIsDrawing] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const extractSlides = (): { title: string; slides: SlideItem[] } => {
    let sourcePaper: QuestionPaper | null = null;
    if (selectedSourceId === "active" && activePaper) {
      sourcePaper = activePaper;
    } else if (selectedSourceId !== "demo") {
      sourcePaper = history.find((h) => h.id === selectedSourceId)?.paper || null;
    }

    if (!sourcePaper) {
      return { title: "ডেমো স্মার্টবোর্ড ক্লাস (বিজ্ঞান ও গণিত)", slides: DEMO_SLIDES };
    }

    const slides: SlideItem[] = [];
    sourcePaper.sections.forEach((sec) => {
      sec.questions.forEach((q) => {
        slides.push({
          id: q.id,
          sectionTitle: sec.sectionTitle,
          number: q.number,
          text: q.text,
          options: q.options,
          subQuestions: q.subQuestions,
          answer: q.answer,
          marks: q.marks,
          image: q.image
        });
      });
    });

    return {
      title: `${sourcePaper.subject} — ${sourcePaper.examName} (${sourcePaper.classLevel})`,
      slides: slides.length > 0 ? slides : DEMO_SLIDES
    };
  };

  const { title, slides } = extractSlides();
  const safeSlideIdx = Math.min(slideIdx, Math.max(0, slides.length - 1));
  const currentSlide = slides[safeSlideIdx];

  // Clear canvas helper
  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  // Sync canvas internal resolution to display size
  useEffect(() => {
    const resizeCanvas = () => {
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (!canvas || !stage) return;
      canvas.width = stage.clientWidth;
      canvas.height = stage.clientHeight;
    };
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    return () => window.removeEventListener("resize", resizeCanvas);
  }, [isFullscreen, safeSlideIdx]);

  useEffect(() => {
    clearCanvas();
    setShowAnswer(false);
    setTimerRunning(false);
    setTimerSec(60);
  }, [safeSlideIdx, selectedSourceId]);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = 24;
    } else if (tool === "highlighter") {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = `${penColor}55`;
      ctx.lineWidth = 18;
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = penColor;
      ctx.lineWidth = penWidth;
    }
    setIsDrawing(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
  };

  const boardClasses =
    boardTheme === "dark"
      ? "bg-slate-900 text-white border-slate-700"
      : boardTheme === "chalk"
      ? "bg-emerald-950 text-emerald-50 border-emerald-800"
      : "bg-white text-slate-900 border-slate-200";

  return (
    <div className={`space-y-4 font-sans text-left ${isFullscreen ? "fixed inset-0 z-50 bg-slate-950 p-4 overflow-y-auto" : ""}`}>
      {/* Header Controls */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-3xs flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-teal-50 text-teal-600">
            <Presentation className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-slate-800">স্মার্টবোর্ড ও স্লাইড প্রেজেন্টার</h2>
            <p className="text-[11px] text-slate-500">কলম দিয়ে সরাসরি প্রশ্নের ওপর লিখুন, উত্তর দেখান ও লাইভ কুইজ পরিচালনা করুন</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSourceId}
            onChange={(e) => {
              setSelectedSourceId(e.target.value);
              setSlideIdx(0);
            }}
            className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 text-slate-700 max-w-[240px] cursor-pointer"
          >
            {activePaper && <option value="active">চলমান প্রশ্ন: {activePaper.subject}</option>}
            {history.map((item) => (
              <option key={item.id} value={item.id}>
                {item.paper.subject} ({item.paper.classLevel})
              </option>
            ))}
            <option value="demo">ডেমো স্লাইড ডেক</option>
          </select>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isFullscreen ? "সাধারণ ভিউ" : "ফুলস্ক্রিন ক্লাস"}</span>
          </button>
        </div>
      </div>

      {/* Drawing Toolbar */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-3xs flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTool("pen")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
              tool === "pen" ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Pen className="w-3.5 h-3.5" /> পেন
          </button>
          <button
            type="button"
            onClick={() => setTool("highlighter")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
              tool === "highlighter" ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Highlighter className="w-3.5 h-3.5" /> হাইলাইটার
          </button>
          <button
            type="button"
            onClick={() => setTool("eraser")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
              tool === "eraser" ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Eraser className="w-3.5 h-3.5" /> ইরেজার
          </button>

          <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
            {PEN_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                title={c.name}
                onClick={() => {
                  setPenColor(c.value);
                  if (tool === "eraser") setTool("pen");
                }}
                style={{ backgroundColor: c.value }}
                className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${
                  penColor === c.value ? "border-teal-500 scale-125" : "border-slate-300"
                }`}
              />
            ))}
          </div>

          <input
            type="range"
            min={2}
            max={10}
            value={penWidth}
            onChange={(e) => setPenWidth(Number(e.target.value))}
            className="w-16 accent-teal-600 cursor-pointer"
            title="পেনের পুরুত্ব"
          />

          <button
            type="button"
            onClick={clearCanvas}
            className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> মুছুন
          </button>
        </div>

        {/* Theme & Live Timer */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {(["dark", "chalk", "light"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setBoardTheme(t)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                  boardTheme === t ? "bg-white text-teal-700 shadow-xs" : "text-slate-600"
                }`}
              >
                {t === "dark" ? "ডার্ক" : t === "chalk" ? "ব্ল্যাকবোর্ড" : "হোয়াইট"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 bg-slate-900 text-white px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold">
            <Timer className="w-3.5 h-3.5 text-amber-400" />
            <span>{Math.floor(timerSec / 60)}:{String(timerSec % 60).padStart(2, "0")}</span>
            <button type="button" onClick={() => setTimerRunning(!timerRunning)} className="cursor-pointer text-emerald-400 hover:text-emerald-300">
              {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button type="button" onClick={() => { setTimerRunning(false); setTimerSec(60); }} className="cursor-pointer text-slate-400 hover:text-white">
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Slide Canvas Stage */}
      <div
        ref={stageRef}
        className={`relative rounded-3xl border-2 shadow-xl overflow-hidden min-h-[460px] p-8 sm:p-12 flex flex-col justify-between select-none ${boardClasses}`}
      >
        {/* Top Metadata */}
        <div className="flex items-center justify-between gap-3 text-xs opacity-80 border-b border-current/15 pb-3 relative z-0">
          <span className="font-bold">{title}</span>
          <span className="font-mono font-bold bg-current/10 px-2.5 py-0.5 rounded-lg">
            স্লাইড {safeSlideIdx + 1} / {slides.length}
          </span>
        </div>

        {/* Slide Body */}
        <div className="my-auto py-8 space-y-6 relative z-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 border border-teal-400/25">
              {currentSlide.sectionTitle}
            </span>
            {currentSlide.marks !== undefined && (
              <span className="text-xs font-mono font-bold px-3 py-1 rounded-lg bg-current/10">
                মান: {currentSlide.marks}
              </span>
            )}
          </div>

          <h3 className="text-xl sm:text-2xl lg:text-3xl font-extrabold leading-relaxed">
            <span className="mr-3 opacity-75">{currentSlide.number}.</span>
            {currentSlide.text}
          </h3>

          {currentSlide.image && (
            <img
              src={currentSlide.image}
              alt="Stimulus"
              className="max-h-48 rounded-2xl border border-current/20 bg-white p-1 object-contain"
              referrerPolicy="no-referrer"
            />
          )}

          {currentSlide.options && currentSlide.options.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              {currentSlide.options.map((opt, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl border border-current/20 bg-current/5 text-base sm:text-lg font-bold"
                >
                  {opt}
                </div>
              ))}
            </div>
          )}

          {currentSlide.subQuestions && currentSlide.subQuestions.length > 0 && (
            <div className="space-y-3 pt-2">
              {currentSlide.subQuestions.map((sq, idx) => (
                <div key={idx} className="flex items-start justify-between gap-4 p-3 rounded-xl bg-current/5 border border-current/15 text-base sm:text-lg">
                  <span>
                    <strong className="mr-2">{sq.mark})</strong>
                    {sq.text}
                  </span>
                  <span className="font-mono font-bold text-sm opacity-80 shrink-0">({sq.marks})</span>
                </div>
              ))}
            </div>
          )}

          {showAnswer && currentSlide.answer && (
            <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-base sm:text-lg font-bold">
              <span className="text-emerald-300 mr-2">সঠিক উত্তর:</span>
              {currentSlide.answer}
            </div>
          )}
        </div>

        {/* Footer Indicator */}
        <div className="text-[11px] opacity-60 text-center border-t border-current/15 pt-2 relative z-0">
          ইশকুল স্মার্টবোর্ড • এই স্লাইডের যেকোনো অংশে মাউস বা পেন ট্যাব দিয়ে আঁকা যাবে
        </div>

        {/* Interactive Drawing Canvas Overlay */}
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="absolute inset-0 w-full h-full z-10 cursor-crosshair touch-none"
        />
      </div>

      {/* Navigation Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          disabled={safeSlideIdx === 0}
          onClick={() => setSlideIdx((p) => Math.max(0, p - 1))}
          className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 disabled:opacity-40 rounded-xl text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" /> পূর্ববর্তী প্রশ্ন
        </button>

        <button
          type="button"
          onClick={() => setShowAnswer(!showAnswer)}
          className={`px-5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-all ${
            showAnswer
              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
              : "bg-teal-600 hover:bg-teal-700 text-white"
          }`}
        >
          {showAnswer ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          <span>{showAnswer ? "উত্তর লুকান" : "উত্তর দেখান"}</span>
        </button>

        <button
          type="button"
          disabled={safeSlideIdx >= slides.length - 1}
          onClick={() => setSlideIdx((p) => Math.min(slides.length - 1, p + 1))}
          className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 disabled:opacity-40 rounded-xl text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
        >
          পরবর্তী প্রশ্ন <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
