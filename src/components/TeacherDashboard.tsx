import React, { useState, useEffect, useRef } from "react";
import { toBanglaNum, BANGLA_LETTERS } from "../data/banglaQuestions";
import {
  PenLine,
  ListChecks,
  MonitorPlay,
  Laptop,
  Smartphone,
  Award,
  BookOpenCheck,
  LayoutGrid,
  Lock,
  BookOpen,
  BellRing,
  Printer,
  ArrowRight,
  X,
  Camera,
  CheckCircle2,
  XCircle,
  Download,
  RefreshCw,
  LogOut,
} from "lucide-react";
import { QuestionPaper, SchoolProfile } from "../types";
import { SidebarTab } from "./Sidebar";
import { exportElementToPdf } from "../utils/pdfExport";

interface HistoryEntry {
  id: string;
  timestamp: string;
  paper: QuestionPaper;
}

interface TeacherDashboardProps {
  teacherName?: string | null;
  schoolProfile: SchoolProfile | null;
  schoolLogo: string | null;
  onLogoChange?: (base64: string | null) => void;
  history: HistoryEntry[];
  onTabChange: (tab: SidebarTab) => void;
  onSelectHistory: (paper: QuestionPaper) => void;
  authUser?: {
    uid: string;
    email: string | null;
    displayName: string | null;
    photoURL: string | null;
  } | null;
  onSignOut?: () => void;
}

interface DailyQuizItem {
  id: string;
  badge: string;
  stem: string;
  statements?: string[];
  questionLine: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const DAILY_QUIZ_POOL: DailyQuizItem[] = [
  {
    id: "dq-chem-1",
    badge: "নবম • রসায়ন",
    stem: "তাপ প্রয়োগ করলে কঠিন পদার্থ তরলে পরিণত হয়। কারণ—",
    statements: [
      "i. আন্তঃআণবিক শক্তি হ্রাস পায়",
      "ii. অণুর গতিশক্তি বৃদ্ধি ঘটে",
      "iii. আন্তঃআণবিক দূরত্ব হ্রাস পায়",
    ],
    questionLine: "নিচের কোনটি সঠিক?",
    options: ["i ও ii", "i ও iii", "ii ও iii", "i, ii ও iii"],
    correctIndex: 0,
    explanation:
      "তাপ প্রয়োগে কণার গতিশক্তি বৃদ্ধি পায় এবং আন্তঃআণবিক আকর্ষণ শক্তি কমে যাওয়ায় দূরত্ব বৃদ্ধি পায় ও কঠিন পদার্থ তরলে পরিণত হয়।",
  },
  {
    id: "dq-phys-1",
    badge: "দশম • পদার্থবিজ্ঞান",
    stem: "স্থির অবস্থান থেকে যাত্রা শুরু করে একটি গাড়ি 4 m/s² সুষম ত্বরণে চললে 5 সেকেন্ড পর বেগ কত হবে?",
    questionLine: "সঠিক উত্তরটি নির্বাচন করুন:",
    options: ["10 m/s", "20 m/s", "25 m/s", "40 m/s"],
    correctIndex: 1,
    explanation: "v = u + at = 0 + (4 × 5) = 20 m/s।",
  },
  {
    id: "dq-ban-1",
    badge: "নবম • বাংলা ১ম পত্র",
    stem: "ঈশ্বরচন্দ্র বিদ্যাসাগরের খ্যাতি লাভের অন্যতম কারণ—",
    statements: [
      "i. একাধিক ভাষায় পাণ্ডিত্য অর্জন",
      "ii. উচ্চবংশীয়",
      "iii. বদান্যতা",
    ],
    questionLine: "নিচের কোনটি সঠিক?",
    options: ["i ও ii", "i ও iii", "ii ও iii", "i, ii ও iii"],
    correctIndex: 1,
    explanation:
      "একাধিক ভাষায় পাণ্ডিত্য এবং অসীম দয়া ও বদান্যতার জন্যই বিদ্যাসাগর চিরস্মরণীয়।",
  },
];

const COMMUNITY_SAMPLE_PAPERS = [
  {
    id: "comm-1",
    icon: "অ",
    iconBg: "bg-orange-50 text-orange-600 border-orange-100",
    title: "বার্ষিক মূল্যায়ন সেট-১",
    meta: "নবম • বাংলা ১ম পত্র • কম্বাইন • আজ",
    targetTab: "question_studio" as SidebarTab,
  },
  {
    id: "comm-2",
    icon: "π",
    iconBg: "bg-sky-50 text-sky-600 border-sky-100",
    title: "অর্ধবার্ষিক মডেল টেস্ট",
    meta: "দশম • গণিত • বহুনির্বাচনী • গতকাল",
    targetTab: "question_bank" as SidebarTab,
  },
  {
    id: "comm-3",
    icon: "⚗",
    iconBg: "bg-emerald-50 text-emerald-600 border-emerald-100",
    title: "বোর্ড স্ট্যান্ডার্ড কুইজ",
    meta: "একাদশ/দ্বাদশ • রসায়ন • বহুনির্বাচনী • ২ দিন আগে",
    targetTab: "online_exam" as SidebarTab,
  },
];

function formatRelativeDate(ts: string): string {
  try {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return ts;
    const diffMs = Date.now() - d.getTime();
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffDays <= 0) return "আজ";
    if (diffDays === 1) return "গতকাল";
    return `${toBanglaNum(diffDays)} দিন আগে`;
  } catch {
    return "সম্প্রতি";
  }
}

function getSubjectGlyph(subject?: string): { glyph: string; bg: string } {
  const s = (subject || "").toLowerCase();
  if (s.includes("বাংলা")) return { glyph: "অ", bg: "bg-orange-50 text-orange-600 border-orange-100" };
  if (s.includes("গণিত") || s.includes("math")) return { glyph: "π", bg: "bg-sky-50 text-sky-600 border-sky-100" };
  if (s.includes("ইংরেজি") || s.includes("english")) return { glyph: "Aa", bg: "bg-violet-50 text-violet-600 border-violet-100" };
  if (s.includes("পদার্থ") || s.includes("physics")) return { glyph: "Φ", bg: "bg-indigo-50 text-indigo-600 border-indigo-100" };
  if (s.includes("রসায়ন") || s.includes("chemistry")) return { glyph: "⚗", bg: "bg-emerald-50 text-emerald-600 border-emerald-100" };
  return { glyph: "প্র", bg: "bg-teal-50 text-teal-600 border-teal-100" };
}

export default function TeacherDashboard({
  teacherName,
  schoolProfile,
  schoolLogo,
  onLogoChange,
  history,
  onTabChange,
  onSelectHistory,
  authUser,
  onSignOut,
}: TeacherDashboardProps) {
  const displayTeacherName =
    teacherName?.trim() || schoolProfile?.teacherName?.trim() || "শ্রদ্ধেয় শিক্ষক";
  const displaySchoolName =
    schoolProfile?.schoolName?.trim() || "ইশকুল আদর্শ উচ্চ বিদ্যালয়";
  const displayAddress =
    schoolProfile?.schoolAddress?.trim() || "জগন্নাথপুর, সুনামগঞ্জ, সিলেট";

  const [bellRinging, setBellRinging] = useState(false);
  const [showCertPromo, setShowCertPromo] = useState(true);
  const [showCertModal, setShowCertModal] = useState(false);
  const [recentTab, setRecentTab] = useState<"নিজের" | "সবার">("নিজের");

  // আজকের প্রশ্ন কুইজ স্টেট
  const [quizIndex, setQuizIndex] = useState(0);
  const [dailySelected, setDailySelected] = useState<number | null>(null);
  const currentQuiz = DAILY_QUIZ_POOL[quizIndex];

  // সনদপত্র জেনারেটর স্টেট
  const [certStudentName, setCertStudentName] = useState("তানভীর আহমেদ");
  const [certType, setCertType] = useState<"প্রত্যয়নপত্র" | "ছাড়পত্র" | "প্রশংসাপত্র">("প্রত্যয়নপত্র");
  const [certClass, setCertClass] = useState("নবম");
  const [certRoll, setCertRoll] = useState("০১");
  const [certPdfBusy, setCertPdfBusy] = useState(false);
  const [certPdfError, setCertPdfError] = useState<string | null>(null);
  const certPreviewRef = useRef<HTMLDivElement | null>(null);

  // ডায়নামিক বাংলা তারিখ ও সময়ের শুভেচ্ছা
  const [dateInfo, setDateInfo] = useState({
    dateStr: "বৃহস্পতিবার ২৪ ডিসেম্বর",
    greeting: "শুভ সন্ধ্যা",
    isNight: true,
  });

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const hour = now.getHours();
      let greeting = "শুভ সন্ধ্যা";
      let isNight = false;

      if (hour >= 5 && hour < 12) {
        greeting = "শুভ সকাল";
        isNight = false;
      } else if (hour >= 12 && hour < 15) {
        greeting = "শুভ দুপুর";
        isNight = false;
      } else if (hour >= 15 && hour < 18) {
        greeting = "শুভ বিকাল";
        isNight = false;
      } else if (hour >= 18 && hour < 20) {
        greeting = "শুভ সন্ধ্যা";
        isNight = true;
      } else {
        greeting = "শুভ রাত্রি";
        isNight = true;
      }

      const formatted = new Intl.DateTimeFormat("bn-BD", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }).format(now);

      setDateInfo({ dateStr: formatted, greeting, isNight });
    };

    updateClock();
    const timer = window.setInterval(updateClock, 60000);
    return () => window.clearInterval(timer);
  }, []);

  // "ছুটির ঘণ্টা বাজান" — আসল Web Audio স্কুল বেল সাউন্ড
  const handleRingBell = () => {
    setBellRinging(true);
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      [0, 0.28, 0.56].forEach((delay) => {
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        overtone.type = "sine";
        osc.frequency.setValueAtTime(1180, ctx.currentTime + delay);
        overtone.frequency.setValueAtTime(2360, ctx.currentTime + delay);
        gain.gain.setValueAtTime(0.22, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.65);
        osc.connect(gain);
        overtone.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + delay);
        overtone.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.7);
        overtone.stop(ctx.currentTime + delay + 0.7);
      });
    } catch {
      // ব্রাউজার অডিও ব্লক করলে শুধু অ্যানিমেশন চলবে
    }
    window.setTimeout(() => setBellRinging(false), 1200);
  };

  // লোগো/ছবি আপলোড (base64 হিসেবে পুরো অ্যাপে সংরক্ষিত থাকবে)
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onLogoChange) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onLogoChange(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadCertPdf = async () => {
    if (!certPreviewRef.current || certPdfBusy) return;
    setCertPdfBusy(true);
    setCertPdfError(null);
    try {
      await exportElementToPdf({
        element: certPreviewRef.current,
        filename: `${certType}-${certStudentName || "student"}.pdf`,
        orientation: "landscape",
        paperFormat: "a4",
      });
    } catch (err) {
      setCertPdfError(
        err instanceof Error ? err.message : "PDF ডাউনলোডে সমস্যা হয়েছে, অনুগ্রহ করে আবার চেষ্টা করুন।"
      );
    } finally {
      setCertPdfBusy(false);
    }
  };

  const quickTools = [
    {
      label: "স্মার্টবোর্ড",
      icon: MonitorPlay,
      bg: "bg-sky-50 text-sky-600 border border-sky-100",
      action: () => onTabChange("smartboard"),
    },
    {
      label: "অনলাইন পরীক্ষা",
      icon: Laptop,
      bg: "bg-violet-50 text-violet-600 border border-violet-100",
      action: () => onTabChange("online_exam"),
    },
    {
      label: "OMR মূল্যায়ন",
      icon: Smartphone,
      bg: "bg-orange-50 text-orange-600 border border-orange-100",
      action: () => onTabChange("omr_eval"),
    },
    {
      label: "সনদপত্র",
      icon: Award,
      bg: "bg-pink-50 text-pink-600 border border-pink-100",
      action: () => setShowCertModal(true),
    },
    {
      label: "টেস্ট পেপারস",
      icon: BookOpenCheck,
      bg: "bg-teal-50 text-teal-600 border border-teal-100",
      action: () => onTabChange("question_bank"),
    },
    {
      label: "OMR তৈরি",
      icon: LayoutGrid,
      bg: "bg-amber-50 text-amber-600 border border-amber-100",
      action: () => onTabChange("omr_create"),
    },
    {
      label: "PDF Protect",
      icon: Lock,
      bg: "bg-rose-50 text-rose-600 border border-rose-100",
      action: () => onTabChange("question_studio"),
    },
    {
      label: "PDF to Booklet",
      icon: BookOpen,
      bg: "bg-indigo-50 text-indigo-600 border border-indigo-100",
      action: () => onTabChange("question_studio"),
    },
  ];

  const myRecentItems = history.slice(0, 5).map((entry) => {
    const subject = entry.paper.subject || "সাধারণ";
    const classLevel = entry.paper.classLevel || "নবম";
    const title = entry.paper.examName || `${subject} প্রশ্নপত্র`;
    const { glyph, bg } = getSubjectGlyph(subject);
    return {
      id: entry.id,
      icon: glyph,
      iconBg: bg,
      title,
      meta: `${classLevel} • ${subject} • কম্বাইন • ${formatRelativeDate(entry.timestamp)}`,
      paper: entry.paper,
    };
  });

  const handleNextQuiz = () => {
    setDailySelected(null);
    setQuizIndex((prev) => (prev + 1) % DAILY_QUIZ_POOL.length);
  };

  const heroGradient = dateInfo.isNight
    ? "bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900"
    : "bg-gradient-to-br from-slate-800 via-teal-800 to-teal-700";

  return (
    <div className="space-y-5 max-w-7xl mx-auto text-left font-sans">
      {/* ১. হিরো প্রোফাইল ও স্কুল বিল্ডিং ব্যানার কার্ড */}
      <section
        className={`relative overflow-hidden rounded-3xl ${heroGradient} text-white px-6 py-6 sm:px-8 sm:py-7 shadow-xl border border-slate-700/40`}
      >
        {/* সূক্ষ্ম ডট/তারা ব্যাকগ্রাউন্ড */}
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.28) 1px, transparent 1px), radial-gradient(circle at 75% 30%, rgba(255,255,255,0.35) 1px, transparent 1px)",
            backgroundSize: "64px 64px, 48px 48px",
          }}
        />

        {/* লগইন প্রোফাইল ও লগ আউট বার (ব্যানারের উপরে ডানে) */}
        {authUser && (
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              {authUser.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={displayTeacherName}
                  className="w-8 h-8 rounded-full object-cover border border-teal-300/60 shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-teal-500/30 border border-teal-300/50 text-teal-100 font-black text-xs flex items-center justify-center shrink-0">
                  {(displayTeacherName || "T").charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 leading-tight">
                <p className="text-xs font-bold text-white truncate">{displayTeacherName}</p>
                {authUser.email && (
                  <p className="text-[10px] text-slate-300 truncate">{authUser.email}</p>
                )}
              </div>
            </div>

            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-rose-500/90 border border-white/20 hover:border-rose-400 text-white text-xs font-bold transition cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>লগ আউট</span>
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center relative z-10">
          {/* বাম পাশ: শুভেচ্ছা, লোগো ও প্রতিষ্ঠানের তথ্য */}
          <div className="md:col-span-6 space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-teal-300">{dateInfo.dateStr}</p>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                {dateInfo.greeting}, {displayTeacherName}
              </h1>
            </div>

            <div className="flex items-center gap-3.5">
              <label
                title="প্রতিষ্ঠানের লোগো আপলোড করুন"
                className="w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center cursor-pointer overflow-hidden transition shrink-0"
              >
                {schoolLogo ? (
                  <img
                    src={schoolLogo}
                    alt={displaySchoolName}
                    className="w-full h-full object-cover bg-white"
                  />
                ) : (
                  <Camera className="w-5 h-5 text-teal-100" />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              <div className="min-w-0">
                <p className="font-bold text-base leading-tight text-white truncate">
                  {displaySchoolName}
                </p>
                <p className="text-xs text-slate-300 mt-0.5 truncate">{displayAddress}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onTabChange("generator")}
                className="flex items-center gap-2 bg-white hover:bg-teal-50 text-slate-900 px-5 py-2.5 rounded-full text-xs sm:text-sm font-extrabold shadow-md transition cursor-pointer"
              >
                <PenLine className="w-4 h-4 text-teal-600" />
                <span>প্রশ্ন তৈরি করুন</span>
              </button>
              <button
                type="button"
                onClick={() => onTabChange("history")}
                className="flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold backdrop-blur-sm transition cursor-pointer"
              >
                <ListChecks className="w-4 h-4" />
                <span>আমার প্রশ্ন</span>
              </button>
            </div>
          </div>

          {/* ডান পাশ: স্কুল বিল্ডিং সিন ও "ছুটির ঘণ্টা বাজান" */}
          <div className="md:col-span-6 flex flex-col items-center justify-end relative min-h-[205px]">
            {/* আকাশের চাঁদ/সূর্য ও তারা */}
            <svg
              viewBox="0 0 480 220"
              className="w-full max-w-[490px] h-auto select-none drop-shadow-lg"
              aria-hidden="true"
            >
              {/* তারা */}
              {dateInfo.isNight && (
                <g fill="#FEF08A">
                  <circle cx="38" cy="36" r="1.6" opacity="0.8" />
                  <circle cx="72" cy="70" r="1.2" opacity="0.6" />
                  <circle cx="116" cy="24" r="1.8" opacity="0.7" />
                  <circle cx="165" cy="48" r="1.2" opacity="0.6" />
                  <circle cx="322" cy="34" r="1.5" opacity="0.75" />
                  <circle cx="366" cy="60" r="1.2" opacity="0.6" />
                  <circle cx="440" cy="38" r="1.7" opacity="0.8" />
                  <circle cx="456" cy="86" r="1.1" opacity="0.55" />
                  <circle cx="288" cy="18" r="1.2" opacity="0.5" />
                </g>
              )}

              {/* চাঁদ বা সূর্য */}
              {dateInfo.isNight ? (
                <g transform="translate(405, 46)">
                  <circle cx="0" cy="0" r="24" fill="#FDE047" opacity="0.16" />
                  <path
                    d="M6 -18 A18 18 0 1 0 18 12 A15 15 0 1 1 6 -18 Z"
                    fill="#FDE68A"
                  />
                </g>
              ) : (
                <g transform="translate(405, 46)">
                  <circle cx="0" cy="0" r="26" fill="#FDE047" opacity="0.22" />
                  <circle cx="0" cy="0" r="15" fill="#FACC15" />
                </g>
              )}

              {/* হালকা মেঘ */}
              <ellipse cx="110" cy="74" rx="46" ry="12" fill="rgba(255,255,255,0.06)" />
              <ellipse cx="348" cy="88" rx="40" ry="10" fill="rgba(255,255,255,0.05)" />

              {/* বাংলাদেশের পতাকা */}
              <rect x="238.5" y="18" width="3" height="44" fill="#E2E8F0" rx="1" />
              <rect x="241" y="20" width="28" height="17" fill="#006A4E" rx="1.5" />
              <circle cx="253.5" cy="28.5" r="5" fill="#F42A41" />

              {/* বাম ও ডান গাছ */}
              <g>
                <rect x="24" y="162" width="5" height="46" fill="#334155" rx="2" />
                <circle cx="26.5" cy="146" r="19" fill="#0f766e" />
                <circle cx="20" cy="138" r="11" fill="#14b8a6" opacity="0.6" />
                <rect x="448" y="164" width="5" height="44" fill="#334155" rx="2" />
                <circle cx="450.5" cy="149" r="18" fill="#0f766e" />
                <circle cx="445" cy="142" r="10" fill="#14b8a6" opacity="0.6" />
              </g>

              {/* মূল স্কুল ভবন */}
              <rect x="92" y="102" width="296" height="106" fill="#1e293b" rx="4" />
              <rect x="84" y="96" width="312" height="10" fill="#334155" rx="3" />

              {/* ছাদের মাঝখানের অংশ */}
              <polygon points="150,96 240,56 330,96" fill="#0f766e" stroke="#2dd4bf" strokeWidth="2" opacity="0.95" />
              <circle cx="240" cy="86" r="24" fill="#0f172a" stroke="#f59e0b" strokeWidth="3.5" />
              {/* ক্যাপ আইকন */}
              <polygon points="240,75 256,83 240,91 224,83" fill="#e2e8f0" />
              <rect x="233" y="88" width="14" height="5" rx="1" fill="#e2e8f0" />
              <line x1="254" y1="84" x2="254" y2="94" stroke="#f59e0b" strokeWidth="2" />

              {/* ভবনের জানালা */}
              <g fill="#FDE68A" opacity="0.28">
                <rect x="116" y="114" width="24" height="18" rx="3" />
                <rect x="150" y="114" width="24" height="18" rx="3" />
                <rect x="306" y="114" width="24" height="18" rx="3" />
                <rect x="340" y="114" width="24" height="18" rx="3" />
              </g>

              {/* গেটের বাম ও ডান পিলার */}
              <g>
                {/* বাম পিলার */}
                <rect x="52" y="102" width="26" height="106" fill="#F59E0B" rx="3" />
                <rect x="52" y="118" width="26" height="6" fill="#FEF3C7" opacity="0.7" />
                <rect x="52" y="156" width="26" height="6" fill="#FEF3C7" opacity="0.7" />
                <rect x="46" y="96" width="38" height="10" fill="#B45309" rx="2" />
                <circle cx="65" cy="86" r="14" fill="#FEF08A" opacity="0.22" />
                <circle cx="65" cy="86" r="7.5" fill="#FEF9C3" />

                {/* ডান পিলার */}
                <rect x="402" y="102" width="26" height="106" fill="#F59E0B" rx="3" />
                <rect x="402" y="118" width="26" height="6" fill="#FEF3C7" opacity="0.7" />
                <rect x="402" y="156" width="26" height="6" fill="#FEF3C7" opacity="0.7" />
                <rect x="396" y="96" width="38" height="10" fill="#B45309" rx="2" />
                <circle cx="415" cy="86" r="14" fill="#FEF08A" opacity="0.22" />
                <circle cx="415" cy="86" r="7.5" fill="#FEF9C3" />
              </g>

              {/* মাটির রেখা */}
              <rect x="10" y="206" width="460" height="6" fill="#0f172a" rx="3" />
            </svg>

            {/* স্কুলের নাম লেখা সাইনবোর্ড (HTML ওভারলে যাতে বাংলা ফন্ট ক্রিস্প থাকে) */}
            <div className="relative z-10 -mt-[104px] sm:-mt-[114px] w-[76%] max-w-[360px] bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] text-[#881337] font-black text-sm sm:text-lg py-2 px-4 rounded-xl border-[3px] border-[#F59E0B] shadow-xl text-center truncate">
              {displaySchoolName}
            </div>

            {/* "ছুটির ঘণ্টা বাজান" বাটন */}
            <button
              type="button"
              onClick={handleRingBell}
              className={`relative z-20 mt-4 inline-flex items-center gap-2 bg-white hover:bg-amber-50 text-slate-900 px-5 py-2 rounded-full text-xs sm:text-sm font-extrabold shadow-xl border border-amber-200 transition cursor-pointer ${
                bellRinging ? "animate-bounce ring-4 ring-amber-400/50" : ""
              }`}
            >
              <BellRing
                className={`w-4 h-4 text-amber-500 ${bellRinging ? "animate-ping" : ""}`}
              />
              <span>{bellRinging ? "ঘণ্টা বাজছে..." : "ছুটির ঘণ্টা বাজান"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* ২. ৮টি কুইক টুল শর্টকাট গ্রিড */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-3xs">
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 sm:gap-3">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.label}
                type="button"
                onClick={tool.action}
                className="flex flex-col items-center gap-2 p-2.5 rounded-2xl border border-transparent hover:border-slate-200/80 hover:bg-slate-50 transition group cursor-pointer"
              >
                <div
                  className={`w-11 h-11 rounded-2xl ${tool.bg} flex items-center justify-center group-hover:scale-105 transition-transform shadow-3xs`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-slate-700 text-center leading-tight">
                  {tool.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ৩. নতুন ফিচার ব্যানার: ১ মিনিটে সনদপত্র তৈরি */}
      {showCertPromo && (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4 shadow-3xs relative">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-extrabold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">
                  নতুন
                </span>
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
                  ১ মিনিটে সনদপত্র তৈরি
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                প্রত্যয়নপত্র, ছাড়পত্র, প্রশংসাপত্র। Excel থেকে পুরো ক্লাসের সনদ একসাথে।
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowCertModal(true)}
              className="flex items-center gap-1.5 bg-slate-900 hover:bg-teal-700 text-white px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer"
            >
              <span>সনদ বানান</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowCertPromo(false)}
              title="বন্ধ করুন"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* ৪. নিচের ২-কলাম সেকশন: "যেখানে থেমেছিলেন" ও "আজকের প্রশ্ন" */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* বাম কলাম: যেখানে থেমেছিলেন */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-3xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-extrabold text-base text-slate-900">যেখানে থেমেছিলেন</h3>
            <div className="flex gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
              {(["নিজের", "সবার"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setRecentTab(tab)}
                  className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                    recentTab === tab
                      ? "bg-white text-slate-900 shadow-3xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {recentTab === "নিজের" && myRecentItems.length > 0 ? (
              myRecentItems.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectHistory(item.paper);
                      onTabChange("generator");
                    }}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl font-extrabold flex items-center justify-center border shrink-0 ${item.iconBg}`}
                    >
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 group-hover:text-teal-700 truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{item.meta}</p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 text-slate-500 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectHistory(item.paper);
                        onTabChange("generator");
                      }}
                      title="প্রিন্ট ও স্টুডিও"
                      className="p-2 rounded-lg hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onTabChange("smartboard")}
                      title="স্মার্টবোর্ড"
                      className="p-2 rounded-lg hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                    >
                      <MonitorPlay className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onTabChange("online_exam")}
                      title="অনলাইন পরীক্ষা"
                      className="p-2 rounded-lg hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                    >
                      <Laptop className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <>
                {recentTab === "নিজের" && (
                  <p className="text-[11px] text-slate-400 pb-2">
                    আপনার সংরক্ষিত প্রশ্নপত্র এখনো নেই — নমুনা হিসেবে জনপ্রিয় সেটগুলো দেখানো হচ্ছে।
                  </p>
                )}
                {COMMUNITY_SAMPLE_PAPERS.map((item) => (
                  <div
                    key={item.id}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onTabChange(item.targetTab)}
                      className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
                    >
                      <div
                        className={`w-10 h-10 rounded-xl font-extrabold flex items-center justify-center border shrink-0 ${item.iconBg}`}
                      >
                        {item.icon}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 group-hover:text-teal-700 truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{item.meta}</p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 text-slate-500 shrink-0">
                      <button
                        type="button"
                        onClick={() => onTabChange("question_studio")}
                        title="প্রিন্ট ও স্টুডিও"
                        className="p-2 rounded-lg hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onTabChange("smartboard")}
                        title="স্মার্টবোর্ড"
                        className="p-2 rounded-lg hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                      >
                        <MonitorPlay className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onTabChange("online_exam")}
                        title="অনলাইন পরীক্ষা"
                        className="p-2 rounded-lg hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                      >
                        <Laptop className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        {/* ডান কলাম: আজকের প্রশ্ন (ইন্টারঅ্যাক্টিভ কুইজ) */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-3xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-extrabold text-base text-slate-900">আজকের প্রশ্ন</h3>
            <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-100 px-2.5 py-0.5 rounded-full">
              {currentQuiz.badge}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-400">ইশকুল পরিবারের আজকের প্রশ্ন</p>
            <button
              type="button"
              onClick={handleNextQuiz}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-teal-700 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>পরবর্তী প্রশ্ন</span>
            </button>
          </div>

          <div className="text-xs sm:text-sm font-semibold text-slate-800 space-y-1 pt-1">
            <p>{currentQuiz.stem}</p>
            {currentQuiz.statements?.map((st) => (
              <p key={st} className="pl-2 font-normal text-xs text-slate-700">
                {st}
              </p>
            ))}
            <p className="pt-1 font-bold text-slate-900">{currentQuiz.questionLine}</p>
          </div>

          <div className="space-y-2 pt-1 text-xs">
            {currentQuiz.options.map((opt, idx) => {
              const isChosen = dailySelected === idx;
              const isCorrect = idx === currentQuiz.correctIndex;
              let btnStyle = "border-slate-200 bg-slate-50/60 hover:bg-slate-100 text-slate-800";
              if (dailySelected !== null) {
                if (isCorrect)
                  btnStyle = "border-emerald-500 bg-emerald-50 text-emerald-900 font-bold";
                else if (isChosen) btnStyle = "border-rose-500 bg-rose-50 text-rose-900";
              }

              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setDailySelected(idx)}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition cursor-pointer ${btnStyle}`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full border border-slate-300 bg-white text-slate-800 flex items-center justify-center font-bold text-[11px] shrink-0">
                      {BANGLA_LETTERS[idx]}
                    </span>
                    <span>{opt}</span>
                  </div>
                  {dailySelected !== null && isCorrect && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  {dailySelected !== null && isChosen && !isCorrect && (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {dailySelected !== null && (
            <div
              className={`rounded-xl border px-3 py-2 text-[11px] leading-relaxed ${
                dailySelected === currentQuiz.correctIndex
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-amber-50 border-amber-200 text-amber-900"
              }`}
            >
              <span className="font-bold">ব্যাখ্যা: </span>
              {currentQuiz.explanation}
            </div>
          )}
        </div>
      </section>

      {/* ৫. ১ মিনিটে সনদপত্র তৈরি মডাল */}
      {showCertModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 w-full max-w-2xl rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-extrabold text-lg text-slate-900">১ মিনিটে সনদপত্র তৈরি</h3>
                <p className="text-[11px] text-slate-500">তাৎক্ষণিক প্রিভিউ ও PDF ডাউনলোড</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCertModal(false)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <select
                value={certType}
                onChange={(e) => setCertType(e.target.value as typeof certType)}
                className="border border-slate-200 rounded-xl p-2 font-bold bg-white"
              >
                <option value="প্রত্যয়নপত্র">প্রত্যয়নপত্র</option>
                <option value="ছাড়পত্র">ছাড়পত্র</option>
                <option value="প্রশংসাপত্র">প্রশংসাপত্র</option>
              </select>
              <input
                value={certStudentName}
                onChange={(e) => setCertStudentName(e.target.value)}
                placeholder="শিক্ষার্থীর নাম"
                className="border border-slate-200 rounded-xl p-2"
              />
              <input
                value={certClass}
                onChange={(e) => setCertClass(e.target.value)}
                placeholder="শ্রেণি"
                className="border border-slate-200 rounded-xl p-2"
              />
              <input
                value={certRoll}
                onChange={(e) => setCertRoll(e.target.value)}
                placeholder="রোল নং"
                className="border border-slate-200 rounded-xl p-2"
              />
            </div>

            {certPdfError && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {certPdfError}
              </div>
            )}

            {/* লাইভ সনদ প্রিভিউ */}
            <div
              ref={certPreviewRef}
              className="border-4 border-double border-amber-700 p-6 sm:p-8 rounded-xl bg-amber-50/35 text-center space-y-3"
            >
              {schoolLogo && (
                <img
                  src={schoolLogo}
                  alt={displaySchoolName}
                  className="w-14 h-14 object-contain mx-auto mb-1"
                />
              )}
              <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                {displaySchoolName}
              </h2>
              <p className="text-xs text-slate-600">{displayAddress}</p>
              <div className="inline-block bg-slate-800 text-white px-5 py-1 rounded-full text-xs font-bold">
                {certType}
              </div>
              <p className="text-sm leading-relaxed text-slate-800 pt-2">
                এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, <strong>{certStudentName}</strong>, শ্রেণি:{" "}
                <strong>{certClass}</strong>, রোল নং: <strong>{toBanglaNum(certRoll)}</strong>,
                অত্র বিদ্যালয়ের একজন নিয়মিত ও অধ্যয়নরত শিক্ষার্থী। আমার জানামতে সে স্বভাব-চরিত্রে
                উত্তম এবং বিদ্যালয়ের নিয়ম-শৃঙ্খলা মেনে চলে।
              </p>
              <div className="flex justify-between pt-8 text-xs font-bold text-slate-800">
                <span>তারিখ: {dateInfo.dateStr}</span>
                <span className="border-t border-slate-800 pt-1 px-4">প্রধান শিক্ষকের স্বাক্ষর</span>
              </div>
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowCertModal(false);
                  onTabChange("certificate");
                }}
                className="text-xs font-bold text-teal-700 hover:text-teal-900 px-3 py-2 rounded-xl hover:bg-teal-50 cursor-pointer"
              >
                পূর্ণাঙ্গ সনদ স্টুডিও ও Excel বাল্ক →
              </button>
              <button
                type="button"
                disabled={certPdfBusy}
                onClick={handleDownloadCertPdf}
                className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{certPdfBusy ? "PDF তৈরি হচ্ছে..." : "সনদ ডাউনলোড (PDF)"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
