import React, { useState, useEffect } from "react";
import {
  Sparkles, Clock, Calendar, TrendingUp, CreditCard, ChevronDown, ChevronUp, Check,
  ChevronRight, ChevronLeft, Star, ThumbsUp, MessageSquare, Share2, Phone, Mail,
  MapPin, FileText, Crown, ShieldCheck, Globe, X, Lock, ArrowRight, Quote,
  ScanLine, Monitor, Zap, BookOpen, CheckCircle2, Layers
} from "lucide-react";
import { SchoolProfile, QuestionPaper } from "../types";
import { SidebarTab } from "./Sidebar";
import IshkoolLogo from "./IshkoolLogo";
import { DEMO_SCHOOL_NAME } from "../config/access";

interface DashboardViewProps {
  schoolProfile: SchoolProfile | null;
  history: Array<{ id: string; timestamp: string; paper: QuestionPaper }>;
  onTabChange: (tab: SidebarTab) => void;
  onSelectHistory: (paper: QuestionPaper) => void;
  onBatchPaperGenerated?: (params: any, paper: QuestionPaper) => void;
  authUser?: { uid: string; email: string | null; displayName: string | null; photoURL: string | null } | null;
  onSignIn?: () => void;
}

const FAQ_ITEMS = [
  {
    question: "ইশকুল এর সেবা সমূহ কি কি?",
    answer: "ইশকুল বাংলাদেশের প্রথম এআই-চালিত সম্পূর্ণ একাডেমিক অটোমেশন প্ল্যাটফর্ম। এর প্রধান সেবাগুলোর মধ্যে রয়েছে ১ ক্লিকে বোর্ড স্ট্যান্ডার্ড সৃজনশীল ও বহুনির্বাচনী প্রশ্নপত্র ও উত্তরপত্র প্রস্তুত করা, চোখের পলকে কাস্টম ওএমআর (OMR) শিট মূল্যায়ন করা, শিক্ষার্থীদের জন্য স্মার্ট ব্যাচ ম্যানেজমেন্ট এবং সিকিউর উপায়ে অনলাইন পরীক্ষা নেওয়া।"
  },
  {
    question: "১ ক্লিকে প্রশ্ন তৈরিতে কি কি কাস্টমাইজ করা যাবে?",
    answer: "আপনি আপনার স্কুলের নাম, ঠিকানা, লোগো, পরীক্ষার নাম (যেমন: অর্ধ-বার্ষিক, বার্ষিক, প্রাক-নির্বাচনী), বিষয়, শ্রেণী, সময়সীমা ও পূর্ণমান নির্ধারণ করতে পারবেন। এছাড়াও প্রশ্নের ধরণ (MCQ, সৃজনশীল বা উভয়ই), সিলেবাসের নির্দিষ্ট অধ্যায় বা টপিক এবং প্রশ্নের কঠিনতার মাত্রা (সহজ, মাঝারি, কঠিন) পুরোপুরি কাস্টমাইজ করা সম্ভব।"
  },
  {
    question: "কি উপায়ে প্রশ্ন বাছাই করা যাবে?",
    answer: "প্ল্যাটফর্মে মূলত দুটি চমৎকার উপায় রয়েছে। প্রথমত, আপনি আপনার সিলেবাস এবং টপিক লিখে দিলে আমাদের এডভান্সড এআই সরাসরি নিখুঁত উদ্দীপক ও প্রশ্ন তৈরি করে দেয়। দ্বিতীয়ত, আমাদের সমৃদ্ধ প্রশ্নব্যাংক (Question Bank) থেকে অধ্যায় ভিত্তিক হাজারো স্ট্যান্ডার্ড প্রশ্নের মধ্য থেকে পছন্দের প্রশ্নগুলো সরাসরি নির্বাচন করে কাস্টমাইজ প্রশ্নপত্র সাজাতে পারবেন।"
  },
  {
    question: "OMR Evaluator Features কি কি?",
    answer: "আমাদের OMR সিস্টেমটি অত্যন্ত আধুনিক। এর মাধ্যমে আপনি যেকোনো সাধারণ মোবাইল ক্যামেরা বা স্ক্যানার দিয়ে শিক্ষার্থীদের পূরণকৃত ওএমআর শিটের ছবি তুলে মুহূর্তেই ১০০% নির্ভুল মূল্যায়ন করতে পারবেন। এতে রয়েছে রিয়েল-টাইম স্ক্যানিং, নেগেটিভ মার্কিং হিসাব করা, ভুল ও সঠিক উত্তরের পরিসংখ্যান বিশ্লেষণ এবং এক ক্লিকে সম্পূর্ণ রেজাল্ট শিট পিডিএফ আকারে ডাউনলোডের সুবিধা।"
  },
  {
    question: "সাবস্ক্রিপশন এর মেয়াদ, লিমিট আছে কি?",
    answer: "বর্তমানে ইশকুলের সকল ফিচার সবার জন্য সম্পূর্ণ উন্মুক্ত এবং কোনো ব্যবহারের লিমিট নেই। আপনি বিনামূল্যে আনলিমিটেড প্রশ্নপত্র তৈরি, OMR মূল্যায়ন, বাল্ক ইমপোর্ট ও অনলাইন পরীক্ষা পরিচালনা করতে পারবেন। পরবর্তীতে কিছু অ্যাডভান্সড ফিচার প্রিমিয়াম প্ল্যানে যুক্ত করা হবে।"
  },
  {
    question: "শিক্ষার্থীদের জন্য কি কি সুযোগ আছে?",
    answer: "ইশকুল ব্যবহার করে শিক্ষকরা যে অনলাইন পরীক্ষাগুলো লিংক আকারে শেয়ার করবেন, শিক্ষার্থীরা সেখানে যেকোনো স্মার্টফোন বা কম্পিউটার থেকে সরাসরি অংশগ্রহণ করতে পারবে। পরীক্ষা শেষে তারা তাৎক্ষণিকভাবে তাদের স্কোর, সঠিক উত্তরমালা এবং এআই-জেনারেটেড বিস্তারিত পারফরম্যান্স রিপোর্ট বা অগ্রগতি দেখতে পারবে।"
  }
];

const TESTIMONIALS = [
  {
    name: "MD Minhaz Ali Sagor",
    role: "সহকারী শিক্ষক, সাধারণ বিজ্ঞান",
    avatarColor: "bg-[#0369a1]",
    initials: "MS",
    date: "September 13, 2025",
    text: "আপনার দ্বারা আমি খুব উপকৃত হয়েছি। না হলে এই প্রশ্ন গুলো নিজের হাতে করতে করতে অনেক কষ্ট হইত। বিশেষ করে সৃজনশীল উদ্দীপকগুলো অত্যন্ত চমৎকার ও বোর্ড স্ট্যান্ডার্ড মানের হয়!",
    rating: 5,
    likes: 42,
    comments: 12
  },
  {
    name: "মোছাঃ শাহনাজ পারভীন",
    role: "প্রধান শিক্ষিকা, মাধ্যমিক বিদ্যালয়",
    avatarColor: "bg-[#b45309]",
    initials: "SP",
    date: "October 24, 2025",
    text: "ইশকুল ব্যবহারের পর থেকে আমাদের বিদ্যালয়ের প্রশ্ন তৈরির জটিলতা এবং সময় প্রায় ৯০% কমে গেছে। ওএমআর মূল্যায়ন ফিচারটি তো অসাধারণ, চোখের পলকে ক্লাসের সব খাতা দেখা শেষ হয়ে যায়!",
    rating: 5,
    likes: 89,
    comments: 21
  },
  {
    name: "আহসান হাবিব",
    role: "লেকচারার, আইসিটি বিভাগ",
    avatarColor: "bg-[#b45309]",
    initials: "AH",
    date: "November 02, 2025",
    text: "ক্ল্যাসিক ডিজাইনের প্রশ্নপত্র প্রিন্ট করার সুবিধা থাকায় আমাদের অনেক টাইপিং খরচ বেঁচে গেছে। এটি প্রতিটি প্রগতিশীল শিক্ষা প্রতিষ্ঠানের জন্য একটি অপরিহার্য ডিজিটাল টুল কিট।",
    rating: 5,
    likes: 56,
    comments: 9
  }
];

const PRESET_DEMO_QUESTIONS = [
  {
    id: "q1",
    question: "১. বাংলাদেশের রাজধানী কোনটি?",
    options: ["ক. চট্টগ্রাম", "খ. ঢাকা", "গ. খুলনা", "ঘ. রাজশাহী"],
    correct: "খ. ঢাকা"
  },
  {
    id: "q2",
    question: "২. সূর্য কেন আলো দেয়?",
    options: ["ক. তাপ বিকিরণ", "খ. পরমাণু বিস্ফোরণ", "গ. নিউক্লিয়ার ফিউশন", "ঘ. বৈদ্যুতিক তরঙ্গ"],
    correct: "গ. নিউক্লিয়ার ফিউশন"
  },
  {
    id: "q3",
    question: "৩. নোবেল পুরস্কার কবে থেকে প্রদান করা শুরু হয়?",
    options: ["ক. ১৮৯৫", "খ. ১৯০১", "গ. ১৯১০", "ঘ. ১৯২৫"],
    correct: "খ. ১৯০১"
  },
  {
    id: "q4",
    question: "৪. বাংলা ভাষার প্রথম গ্রন্থ কোনটি?",
    options: ["ক. মেঘনাদ বধ কাব্য", "খ. চর্যাপদ", "গ. গীতাঞ্জলি", "ঘ. সোনার তরী"],
    correct: "খ. চর্যাপদ"
  },
  {
    id: "q5",
    question: "৫. বাংলাদেশের জাতীয় পতাকার লাল বৃত্তটি কিসের প্রতীক?",
    options: ["ক. উদীয়মান সূর্য ও রক্ত", "খ. ফসলের সবুজ মাঠ", "গ. আকাশের নীলিমা", "ঘ. স্বাধীনতার আলো"],
    correct: "ক. উদীয়মান সূর্য ও রক্ত"
  }
];

const DB_CHART_DATA = [
  { label: "29 Jun", value: 1050, height: 126, isToday: false },
  { label: "30 Jun", value: 1057, height: 128, isToday: false },
  { label: "01 Jul", value: 1703, height: 196, isToday: false },
  { label: "02 Jul", value: 1883, height: 218, isToday: false },
  { label: "03 Jul", value: 181, height: 32, isToday: false },
  { label: "04 Jul", value: 714, height: 92, isToday: false },
  { label: "05 Jul (আজ)", value: 1082, height: 132, isToday: true }
];

const QUICK_WORKFLOWS: Array<{
  title: string;
  desc: string;
  tab: SidebarTab;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
  {
    title: "এআই দিয়ে ১ ক্লিকে প্রশ্ন তৈরি",
    desc: "CQ, MCQ ও পূর্ণাঙ্গ উত্তরপত্র",
    tab: "generator",
    icon: Sparkles,
    accent: "bg-sky-500/20 text-sky-200 border-sky-400/30"
  },
  {
    title: "প্রশ্নব্যাংক থেকে প্রশ্ন তৈরি",
    desc: "অধ্যায়ভিত্তিক বাছাই ও প্রিন্ট স্টুডিও",
    tab: "question_studio",
    icon: Layers,
    accent: "bg-[#d97706]/25 text-amber-200 border-amber-400/35"
  },
  {
    title: "OMR শিট ও মূল্যায়ন",
    desc: "মোবাইল ক্যামেরায় তাৎক্ষণিক স্ক্যান",
    tab: "omr_eval",
    icon: ScanLine,
    accent: "bg-sky-400/20 text-sky-100 border-sky-300/30"
  },
  {
    title: "অনলাইন পরীক্ষা ও ব্যাচ কোড",
    desc: "সিকিউর পিন ও স্বয়ংক্রিয় রিপোর্ট",
    tab: "online_exam",
    icon: Monitor,
    accent: "bg-[#0369a1]/30 text-sky-200 border-sky-400/30"
  }
];

export default function DashboardView({
  schoolProfile,
  onTabChange,
  authUser
}: DashboardViewProps) {
  const isSchoolNameLocked = !authUser;
  const schoolName = isSchoolNameLocked
    ? DEMO_SCHOOL_NAME
    : schoolProfile?.schoolName || "ইশকুল আদর্শ উচ্চ বিদ্যালয়";

  const [activeFaq, setActiveFaq] = useState<number | null>(0);
  const [activeTestimonialIdx, setActiveTestimonialIdx] = useState(0);
  const [activePolicy, setActivePolicy] = useState<"terms" | "privacy" | "refund" | null>(null);
  const [selectedDemoQs, setSelectedDemoQs] = useState<string[]>(["q1", "q2", "q3", "q4"]);
  const [demoExamName, setDemoExamName] = useState(schoolName);

  const [omrDemoScanned, setOmrDemoScanned] = useState(false);
  const [omrDemoResult, setOmrDemoResult] = useState<null | { score: number; correct: number; wrong: number }>(null);
  const [scanPosition, setScanPosition] = useState(0);
  const [activeOffer, setActiveOffer] = useState<{
    id: string;
    title: string;
    badgeText: string;
    bannerColor: string;
  } | null>(null);
  const [offerDismissed, setOfferDismissed] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setScanPosition((prev) => (prev >= 100 ? 0 : prev + 2));
    }, 60);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/offers/active")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.success && Array.isArray(data.offers) && data.offers.length > 0) {
          setActiveOffer(data.offers[0]);
        }
      })
      .catch(() => {
        // Ignore network errors silently so homepage renders cleanly
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleDemoQuestion = (id: string) => {
    setSelectedDemoQs((prev) =>
      prev.includes(id) ? prev.filter((q) => q !== id) : [...prev, id]
    );
  };

  const handleSimulateOMRScan = () => {
    setOmrDemoScanned(true);
    setOmrDemoResult({
      score: 18.75,
      correct: 19,
      wrong: 1
    });
  };

  const resetOMRScan = () => {
    setOmrDemoScanned(false);
    setOmrDemoResult(null);
  };

  const activeTestimonial = TESTIMONIALS[activeTestimonialIdx];

  const offerTheme =
    activeOffer?.bannerColor === "sky"
      ? "from-[#0c4a6e] via-[#0284c7] to-[#0369a1] border-sky-300/40"
      : activeOffer?.bannerColor === "emerald"
      ? "from-emerald-700 via-teal-700 to-emerald-800 border-emerald-300/40"
      : activeOffer?.bannerColor === "rose"
      ? "from-rose-600 via-pink-600 to-rose-700 border-rose-300/40"
      : "from-amber-500 via-orange-500 to-amber-600 border-amber-200/50";

  return (
    <div className="space-y-6 sm:space-y-10 font-sans text-slate-800 text-left">
      {/* ================= LIVE ADMIN OFFER BANNER ================= */}
      {activeOffer && !offerDismissed && (
        <div
          className={`relative rounded-2xl bg-gradient-to-r ${offerTheme} text-white border shadow-md px-4 py-3 flex items-center justify-between gap-3`}
        >
          <button
            type="button"
            onClick={() => onTabChange("subscription")}
            className="flex-1 flex flex-wrap items-center gap-2 sm:gap-3 text-left cursor-pointer min-w-0"
          >
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 border border-white/35 text-[11px] font-black shrink-0">
              {activeOffer.badgeText}
            </span>
            <span className="text-xs sm:text-sm font-bold leading-snug">
              {activeOffer.title}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-black underline underline-offset-2 opacity-95 shrink-0">
              প্যাকেজ দেখুন
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
          <button
            type="button"
            onClick={() => setOfferDismissed(true)}
            aria-label="অফার ব্যানার বন্ধ করুন"
            className="p-1 rounded-lg hover:bg-white/20 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ================= HERO SECTION (OCEAN SAPPHIRE + SUNSET AMBER) ================= */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0f2942] via-[#0c4a6e] to-[#1e3a5f] text-white border border-sky-400/20 shadow-xl shadow-[#0f2942]/25">
        <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-sky-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 w-96 h-96 rounded-full bg-[#d97706]/25 blur-3xl" />
        <div className="pointer-events-none absolute top-1/3 right-1/4 w-72 h-72 rounded-full bg-[#0369a1]/20 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)",
            backgroundSize: "40px 40px"
          }}
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 p-5 sm:p-8 lg:p-12 items-center">
          <div className="lg:col-span-7 space-y-5 sm:space-y-6">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-amber-200 font-bold">
                <Crown className="w-3.5 h-3.5 text-amber-300" />
                গ্র্যান্ড ওপেনিং অফার
              </span>
              <span className="text-white/25">·</span>
              <span className="text-sky-200 font-bold">১০–২৫% নিশ্চিত ছাড়</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-[2.75rem] font-black tracking-tight text-white leading-[1.22] text-balance">
              ৩য় থেকে দ্বাদশ শ্রেণীর{" "}
              <span className="bg-gradient-to-r from-sky-300 via-sky-200 to-amber-300 bg-clip-text text-transparent">
                স্মার্ট প্রশ্নপত্র
              </span>{" "}
              তৈরি করুন ১ ক্লিকে
            </h1>

            <p className="text-sm sm:text-base text-sky-50/85 leading-relaxed max-w-2xl font-medium">
              জাতীয় শিক্ষাক্রম অনুসরণ করে সৃজনশীল (CQ), বহুনির্বাচনী (MCQ) এবং পূর্ণাঙ্গ উত্তরপত্র তৈরি করুন নিমিষেই—সাথে থাকছে OMR মূল্যায়ন ও সিকিউর অনলাইন পরীক্ষা ব্যবস্থা।
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onTabChange("generator")}
                className="px-6 py-3 bg-gradient-to-r from-[#f59e0b] via-[#d97706] to-[#b45309] hover:from-[#fbbf24] hover:via-[#f59e0b] hover:to-[#d97706] text-white font-extrabold text-sm rounded-xl shadow-lg shadow-[#0f2942]/40 transition-all cursor-pointer inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>১ ক্লিকে প্রশ্ন তৈরি করুন</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onTabChange("subscription")}
                className="px-5 py-3 bg-white/10 hover:bg-white/16 text-white font-bold text-sm rounded-xl border border-sky-200/25 transition-all cursor-pointer inline-flex items-center gap-2 backdrop-blur-xs"
              >
                <Crown className="w-4 h-4 text-amber-300" />
                <span>প্ল্যান ও অফার দেখুন</span>
              </button>
            </div>

            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-sky-100/85 font-medium">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-300" />
                ৩০,০০০+ শিক্ষা প্রতিষ্ঠানের আস্থা
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-300" />
                বোর্ড স্ট্যান্ডার্ড প্রিন্ট ফরম্যাট
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-300" />
                ফ্রি OMR ইভ্যালুয়েটর
              </span>
            </div>
          </div>

          {/* Right Column: Quick Launch Hub */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-[#0f2942]/45 border border-sky-200/20 backdrop-blur-md p-4 sm:p-5 space-y-3 shadow-2xl shadow-black/30">
              <div className="flex items-center justify-between px-1 pb-2 border-b border-white/10">
                <div>
                  <p className="text-[11px] font-bold text-amber-300 tracking-wide">কুইক ওয়ার্কস্পেস</p>
                  <h2 className="text-sm font-extrabold text-white">সরাসরি কাজ শুরু করুন</h2>
                </div>
                <Zap className="w-4 h-4 text-sky-300" />
              </div>

              <div className="space-y-2 select-none">
                {QUICK_WORKFLOWS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.tab}
                      className="w-full flex items-center gap-3.5 p-3 rounded-xl bg-white/[0.06] border border-white/10 text-left"
                    >
                      <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${item.accent}`}>
                        <Icon className="w-4.5 h-4.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-extrabold text-white truncate">{item.title}</p>
                        <p className="text-[11px] text-sky-100/75 truncate">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= SAVINGS STATISTICS ================= */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-extrabold text-[#d97706] uppercase tracking-widest">
              লাইভ ডেটা ভিত্তিক ইনসাইট
            </p>
            <h2 className="text-xl sm:text-2xl font-black text-[#0f2942] tracking-tight text-balance">
              শিক্ষকদের বাস্তব ব্যবহারে সময় ও অর্থ সাশ্রয়ের পরিসংখ্যান
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-medium leading-relaxed">
              ইশকুল ব্যবহার করে শিক্ষকেরা যে কর্মঘণ্টা ও খরচ সাশ্রয় করছেন, তার রিয়েল-টাইম সামগ্রিক চিত্র।
            </p>
          </div>
          <p className="text-xs text-slate-500 font-semibold shrink-0">
            সর্বশেষ আপডেট: আজ সকাল ১০:২৯ মিনিট
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {[
            {
              value: "২৩,৪৫,৭৬৭",
              label: "ঘণ্টা সাশ্রয়",
              desc: "টাইপিং ও সম্পাদনার সময় বাঁচানো হয়েছে।",
              icon: Clock,
              iconBg: "bg-sky-50 text-[#0369a1] border-sky-200/80",
              numColor: "text-[#0f2942]"
            },
            {
              value: "৯৭,৭৪০",
              label: "দিন সাশ্রয়",
              desc: "শিক্ষকদের মূল্যায়ন কর্মঘণ্টা সংরক্ষিত।",
              icon: Calendar,
              iconBg: "bg-amber-50 text-[#d97706] border-amber-200/80",
              numColor: "text-[#78350f]"
            },
            {
              value: "২৬৮",
              label: "বছর সাশ্রয়",
              desc: "সমষ্টিগতভাবে পুনরুদ্ধারকৃত শিক্ষকদের সময়।",
              icon: TrendingUp,
              iconBg: "bg-sky-50 text-[#0369a1] border-sky-200/80",
              numColor: "text-[#0c4a6e]"
            },
            {
              value: "৮৫,২৭,৭৯,৭৬৮",
              label: "টাকা সাশ্রয়",
              desc: "টাইপিং ও অতিরিক্ত জনবল খরচ হ্রাস।",
              icon: CreditCard,
              iconBg: "bg-sky-50 text-[#0284c7] border-sky-200/80",
              numColor: "text-[#0c4a6e]"
            }
          ].map((stat, idx) => {
            const Icon = stat.icon;
            return (
              <div
                key={idx}
                className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-[#0369a1]/40 transition-all flex flex-col justify-between gap-5"
              >
                <div className="flex items-center justify-between">
                  <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${stat.iconBg}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-300 tabular-nums">০{idx + 1}</span>
                </div>
                <div className="space-y-1">
                  <div className={`text-2xl sm:text-[1.65rem] font-black tracking-tight tabular-nums ${stat.numColor}`}>
                    {stat.value}
                  </div>
                  <h4 className="text-xs font-extrabold text-slate-800">{stat.label}</h4>
                  <p className="text-[11px] text-slate-500 font-medium leading-snug">{stat.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Sleek CTA Strip */}
        <div className="bg-gradient-to-r from-[#0f2942] via-[#0c4a6e] to-[#155e75] text-white p-6 sm:p-7 rounded-2xl border border-sky-700/40 shadow-md shadow-[#0f2942]/20 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="space-y-1 max-w-2xl">
            <h4 className="text-base font-extrabold text-white tracking-tight">
              আপনার মূল্যবান সময় ও অর্থ সাশ্রয় শুরু করুন আজই
            </h4>
            <p className="text-xs sm:text-sm text-sky-100/90 leading-relaxed font-medium">
              হাজারো শিক্ষক প্রতিদিন ইশকুল ব্যবহার করে প্রশ্ন তৈরি, সম্পাদনা এবং প্রিন্ট-রেডি প্রশ্নপত্র প্রস্তুত করছেন দ্রুত ও সহজ উপায়ে।
            </p>
          </div>
          <button
            type="button"
            onClick={() => onTabChange("generator")}
            className="shrink-0 px-5 py-2.5 bg-white hover:bg-amber-50 text-[#78350f] font-extrabold text-xs sm:text-sm rounded-xl shadow-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            <span>এখনই শুরু করুন</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* ================= LIVE DATABASE UPDATE CHART ================= */}
      <section className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-7">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-[11px] font-extrabold text-[#d97706] uppercase tracking-widest">
              <span className="w-2 h-2 rounded-full bg-[#d97706]" />
              <span>লাইভ ডেটাবেজ আপডেট</span>
            </div>
            <h3 className="text-xl font-black text-[#0f2942] tracking-tight">
              গত ৭ দিনের নতুন প্রশ্ন সংযোজন
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 font-medium leading-relaxed">
              প্রতিদিন বোর্ড স্ট্যান্ডার্ড নতুন প্রশ্ন যুক্ত হচ্ছে আমাদের প্রশ্নব্যাংকে। সর্বশেষ প্রশ্ন যুক্ত হয়েছে ৪ ঘণ্টা আগে।
            </p>
          </div>
          <div className="shrink-0 text-left md:text-right">
            <p className="text-[11px] font-bold text-slate-400">মোট সংযোজন (৭ দিন)</p>
            <p className="text-2xl font-black text-[#0369a1] tabular-nums">৭,৭৮২ টি</p>
          </div>
        </div>

        <div className="pt-2 max-w-4xl mx-auto space-y-6">
          <div className="relative h-64 flex items-end justify-between gap-2.5 sm:gap-5 border-b border-slate-200 pb-0 px-2 sm:px-6">
            <div className="pointer-events-none absolute inset-x-0 top-0 bottom-0 flex flex-col justify-between">
              {[0, 1, 2, 3].map((line) => (
                <div key={line} className="border-t border-dashed border-slate-100 w-full" />
              ))}
            </div>

            {DB_CHART_DATA.map((bar) => (
              <div key={bar.label} className="relative z-10 flex-1 flex flex-col items-center group">
                <div
                  className={`mb-1.5 text-[10px] font-bold px-2 py-0.5 rounded-md tabular-nums transition-all ${
                    bar.isToday
                      ? "bg-[#78350f] text-white opacity-100 shadow-xs"
                      : "bg-[#0f2942] text-white opacity-0 group-hover:opacity-100 -translate-y-0.5 group-hover:translate-y-0"
                  }`}
                >
                  {bar.value}
                </div>
                <div
                  className={`w-full max-w-[60px] rounded-t-xl transition-all duration-300 group-hover:-translate-y-0.5 ${
                    bar.isToday
                      ? "bg-gradient-to-t from-[#b45309] via-[#d97706] to-[#fbbf24] shadow-md shadow-[#b45309]/25"
                      : "bg-gradient-to-t from-[#0f2942] via-[#0369a1] to-[#0ea5e9] opacity-90 group-hover:opacity-100"
                  }`}
                  style={{ height: `${bar.height}px` }}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-1.5 sm:gap-5 px-1 sm:px-6">
            {DB_CHART_DATA.map((bar) => (
              <span
                key={bar.label}
                className={`flex-1 text-center text-[10px] sm:text-[11px] font-bold truncate ${
                  bar.isToday ? "text-[#d97706]" : "text-slate-500"
                }`}
              >
                {bar.label}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-bold text-slate-600 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0369a1]" />
              <span>একাদশ/দ্বাদশ</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0ea5e9]" />
              <span>নবম, দশম</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#d97706]" />
              <span>ষষ্ঠ–অষ্টম</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0ea5e9]" />
              <span>তৃতীয়–পঞ্চম</span>
            </div>
          </div>
        </div>
      </section>

      {/* ================= INTERACTIVE LIVE DEMO GENERATOR ================= */}
      <section className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-[11px] font-extrabold text-[#0369a1] uppercase tracking-widest">
              ইন্টারঅ্যাক্টিভ প্রিভিউ
            </p>
            <h3 className="text-xl font-black text-[#0f2942] tracking-tight">
              শুধু প্রশ্ন সিলেক্ট করুন, প্রশ্নপত্র সাজবে অটোমেটিক
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              বামপাশের যেকোনো প্রশ্নে ক্লিক করে ডানপাশের প্রিন্ট ভিউতে তাৎক্ষণিক পরিবর্তন দেখুন।
            </p>
          </div>
          <button
            type="button"
            onClick={() => onTabChange("generator")}
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 bg-gradient-to-r from-[#0c4a6e] to-[#0284c7] hover:from-[#0f2942] hover:to-[#0369a1] text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <span>পূর্ণাঙ্গ জেনারেটর খুলুন</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Selector */}
          <div className="lg:col-span-5 bg-sky-50/35 p-4 sm:p-5 rounded-2xl border border-sky-900/10 space-y-4">
            <div className="flex items-center justify-between border-b border-sky-900/10 pb-2.5">
              <span className="text-xs font-extrabold text-[#0f2942]">১. প্রশ্ন নির্বাচন করুন</span>
              <span className="text-[11px] font-bold text-[#d97706] tabular-nums">
                {selectedDemoQs.length} টি নির্বাচিত
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                {isSchoolNameLocked && <Lock className="w-3 h-3 text-[#d97706]" />}
                <span>
                  {isSchoolNameLocked
                    ? "প্রতিষ্ঠানের নাম (লগইন ছাড়া লকড)"
                    : "প্রতিষ্ঠানের নাম পরিবর্তন করুন"}
                </span>
              </label>
              <input
                type="text"
                value={isSchoolNameLocked ? DEMO_SCHOOL_NAME : demoExamName}
                readOnly={isSchoolNameLocked}
                disabled={isSchoolNameLocked}
                onChange={(e) => {
                  if (isSchoolNameLocked) return;
                  setDemoExamName(e.target.value);
                }}
                placeholder="যেমন: ইশকুল আদর্শ উচ্চ বিদ্যালয়"
                className={`w-full px-3.5 py-2 border rounded-xl text-xs font-bold focus:outline-none transition-colors ${
                  isSchoolNameLocked
                    ? "bg-amber-50/60 border-amber-200 text-slate-700 cursor-not-allowed"
                    : "bg-white border-slate-200 text-slate-900 focus:border-[#0369a1]"
                }`}
              />
            </div>

            <div className="space-y-2.5">
              {PRESET_DEMO_QUESTIONS.map((q) => {
                const isChecked = selectedDemoQs.includes(q.id);
                return (
                  <div
                    key={q.id}
                    onClick={() => toggleDemoQuestion(q.id)}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer text-left space-y-2 ${
                      isChecked
                        ? "bg-red-50/75 border-red-600 ring-1 ring-red-200 shadow-xs"
                        : "bg-white border-slate-200/80 hover:border-[#0369a1]/40 hover:bg-sky-50/20"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          isChecked
                            ? "bg-red-600 border-red-600 text-white"
                            : "border-slate-300 bg-white"
                        }`}
                      >
                        {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </div>
                      <span className={`text-xs font-bold leading-snug ${isChecked ? "text-red-900" : "text-slate-800"}`}>
                        {q.question}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-6">
                      {q.options.map((opt, idx) => (
                        <span
                          key={idx}
                          className={`text-[11px] font-medium truncate ${
                            opt === q.correct ? "text-emerald-700 font-bold" : "text-slate-500"
                          }`}
                        >
                          {opt}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2.5 border-t border-sky-900/10 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setSelectedDemoQs(["q1", "q2", "q3", "q4", "q5"])}
                className="text-[#0369a1] hover:text-[#0f2942] cursor-pointer"
              >
                সব সিলেক্ট করুন
              </button>
              <span className="text-slate-400 tabular-nums">১ / ১ পাতা</span>
              <button
                type="button"
                onClick={() => setSelectedDemoQs([])}
                className="text-[#d97706] hover:text-[#78350f] cursor-pointer"
              >
                সব মুছুন
              </button>
            </div>

            <button
              type="button"
              onClick={() => onTabChange("generator")}
              className="w-full py-2.5 px-4 bg-gradient-to-r from-[#d97706] to-[#b45309] hover:from-[#f59e0b] hover:to-[#d97706] text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
            >
              প্রশ্নপত্র ফাইনাল করুন
            </button>
          </div>

          {/* Right Panel: Print Sheet Preview */}
          <div className="lg:col-span-7 bg-gradient-to-br from-sky-50/60 via-slate-100 to-amber-50/40 p-4 sm:p-6 rounded-2xl border border-slate-200/80">
            <div className="bg-white p-6 sm:p-8 rounded-xl border border-slate-200 shadow-lg shadow-slate-900/5 min-h-[420px] flex flex-col justify-between text-slate-900">
              <div className="space-y-5">
                <div className="text-center space-y-1.5 border-b-2 border-slate-900 pb-3.5">
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-slate-950">
                    {isSchoolNameLocked ? DEMO_SCHOOL_NAME : demoExamName || schoolName}
                  </h3>
                  <div className="flex justify-center gap-4 text-[11px] font-bold text-slate-700">
                    <span>শ্রেণী: ষষ্ঠ</span>
                    <span>·</span>
                    <span>বিষয়: সাধারণ বিজ্ঞান</span>
                  </div>
                  <div className="flex justify-between text-[10px] font-bold text-slate-600 pt-1.5 tabular-nums">
                    <span>সময়: {selectedDemoQs.length} মিনিট</span>
                    <span>পূর্ণমান: {selectedDemoQs.length}</span>
                  </div>
                </div>

                {selectedDemoQs.length === 0 ? (
                  <div className="h-56 flex flex-col items-center justify-center text-center space-y-2 text-slate-400">
                    <FileText className="w-9 h-9 opacity-35" />
                    <p className="text-xs font-bold text-slate-500">কোনো প্রশ্ন নির্বাচিত হয়নি</p>
                    <p className="text-[11px] max-w-xs">
                      বামপাশের তালিকা থেকে প্রশ্ন নির্বাচন করলে এখানে স্বয়ংক্রিয়ভাবে প্রিন্ট ভিউ তৈরি হবে।
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 text-left">
                    {PRESET_DEMO_QUESTIONS.filter((q) => selectedDemoQs.includes(q.id)).map((q, qIndex) => (
                      <div key={q.id} className="space-y-1.5 text-xs">
                        <h4 className="font-bold text-slate-950">
                          {qIndex + 1}. {q.question.substring(3)}
                        </h4>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pl-4 text-[11px] font-medium text-slate-700">
                          {q.options.map((opt, optIdx) => (
                            <span key={optIdx} className="truncate">{opt}</span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 pt-3.5 text-center text-[10px] font-bold text-[#0369a1] tracking-wide mt-8">
                ইশকুল ডট কম · ডেমো প্রশ্নপত্র প্রিভিউ
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500 font-semibold text-center pt-1">
          সারাদেশে <strong className="text-[#d97706]">৩০,০০০+</strong> শিক্ষা প্রতিষ্ঠান প্রতিদিন ইশকুলে প্রশ্নপত্র তৈরি করছে।
        </p>
      </section>

      {/* ================= OMR EVALUATOR SHOWCASE ================= */}
      <section className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold text-[#d97706] uppercase tracking-widest">
                OMR Evaluator
              </p>
              <h3 className="text-xl sm:text-2xl font-black text-[#0f2942] tracking-tight">
                চোখের পলকে সম্পূর্ণ নির্ভুল OMR মূল্যায়ন
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 font-medium leading-relaxed">
                যেকোনো সাধারণ মোবাইল ক্যামেরা দিয়ে পূরণকৃত ওএমআর শিটের ছবি তুলুন—আমাদের সিস্টেম মুহূর্তেই সঠিক ও ভুল উত্তর বিশ্লেষণ করে ফলাফল তৈরি করবে।
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {[
                { title: "রিয়েল-টাইম স্ক্যানিং", desc: "ছবি আপলোড করা মাত্রই স্বয়ংক্রিয় মূল্যায়ন।" },
                { title: "সঠিকতা চিহ্নিতকরণ", desc: "সঠিক ও ভুল দাগানো নিখুঁত শনাক্তকরণ।" },
                { title: "উত্তর বিশ্লেষণ", desc: "শিক্ষার্থী প্রতি বিস্তারিত পরিসংখ্যান।" },
                { title: "Negative Marking", desc: "(-০.২৫, -০.৫, -১) অটো ক্যালকুলেশন।" },
                { title: "কাস্টম ওএমআর শিট", desc: "লোগোসহ ২০, ৫০ ও ১০০ MCQ প্রিন্ট।" },
                { title: "সার্বজনীন ব্যবহার", desc: "স্কুল, কলেজ ও কোচিং সেন্টারের উপযোগী।" }
              ].map((feat, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-sky-50/35 border border-sky-900/10 flex items-start gap-2.5"
                >
                  <div className="p-1 rounded-full bg-sky-100 text-[#0369a1] border border-sky-200 shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </div>
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-extrabold text-[#0f2942]">{feat.title}</h4>
                    <p className="text-[11px] text-slate-500 font-medium leading-snug">{feat.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <button
                type="button"
                onClick={() => onTabChange("omr_eval")}
                className="px-6 py-2.5 bg-[#0c4a6e] hover:bg-[#0369a1] text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ScanLine className="w-4 h-4" />
                <span>OMR মূল্যায়ন শুরু করুন</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 bg-gradient-to-br from-[#0f2942] via-[#0c4a6e] to-[#1e3a5f] p-5 sm:p-7 rounded-2xl border border-sky-500/20 relative overflow-hidden flex justify-center">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xl max-w-[350px] w-full text-slate-800 text-[10px] space-y-3.5 relative overflow-hidden">
              <div
                className="absolute left-0 right-0 h-0.5 bg-[#d97706] shadow-[0_0_14px_#d97706] z-10 transition-all duration-75 pointer-events-none"
                style={{ top: `${scanPosition}%` }}
              />

              <div className="flex items-center justify-between border-b border-slate-200 pb-2 text-slate-500">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#0f2942]" />
                  <span className="font-mono font-bold text-slate-800">OMR-20S</span>
                </div>
                <span className="font-bold text-[9px] uppercase tracking-wider text-[#d97706]">
                  স্ক্যানিং সক্রিয়
                </span>
              </div>

              <div className="space-y-1.5 relative">
                {[
                  { q: "১", fills: [1, 0, 0, 0], corr: 1 },
                  { q: "২", fills: [0, 0, 1, 0], corr: 2 },
                  { q: "৩", fills: [0, 1, 0, 0], corr: 1 },
                  { q: "৪", fills: [0, 0, 0, 1], corr: 3 },
                  { q: "৫", fills: [1, 0, 0, 0], corr: 0 },
                  { q: "৬", fills: [0, 1, 0, 0], corr: 1 },
                  { q: "৭", fills: [0, 0, 1, 0], corr: 2 },
                  { q: "৮", fills: [1, 0, 0, 0], corr: 0 },
                  { q: "৯", fills: [0, 0, 0, 1], corr: 3 },
                  { q: "১০", fills: [0, 1, 0, 0], corr: 1 }
                ].map((row, rIdx) => (
                  <div key={rIdx} className="flex items-center justify-between gap-2 border-b border-dashed border-slate-100 pb-1.5">
                    <span className="font-bold text-slate-400 w-4 tabular-nums">{row.q}</span>
                    <div className="flex gap-1.5">
                      {row.fills.map((fill, fIdx) => {
                        const isCorrect = row.corr === fIdx;
                        let bubbleBg = "bg-slate-100 border-slate-300 text-slate-500";

                        if (fill === 1) {
                          bubbleBg = isCorrect
                            ? "bg-[#0369a1] border-[#0369a1] text-white"
                            : "bg-[#d97706] border-[#d97706] text-white";
                        } else if (isCorrect && omrDemoScanned) {
                          bubbleBg = "bg-emerald-50 text-emerald-700 border-emerald-500 border-dashed";
                        }

                        return (
                          <span
                            key={fIdx}
                            className={`w-5 h-5 rounded-full border flex items-center justify-center font-bold text-[9px] transition-all duration-300 ${bubbleBg}`}
                          >
                            {fIdx === 0 ? "ক" : fIdx === 1 ? "খ" : fIdx === 2 ? "গ" : "ঘ"}
                          </span>
                        );
                      })}
                    </div>
                    <span className="w-12 text-right font-bold text-[9px]">
                      {omrDemoScanned ? (
                        row.fills[row.corr] === 1 ? (
                          <span className="text-emerald-700">সঠিক</span>
                        ) : (
                          <span className="text-rose-600">ভুল</span>
                        )
                      ) : (
                        <span className="text-slate-300">প্রস্তুত</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-200 text-center space-y-2">
                {!omrDemoScanned ? (
                  <button
                    type="button"
                    onClick={handleSimulateOMRScan}
                    className="w-full py-2.5 bg-gradient-to-r from-[#d97706] to-[#b45309] hover:from-[#f59e0b] hover:to-[#d97706] text-white font-bold rounded-lg text-[11px] transition-all cursor-pointer"
                  >
                    স্ক্যান ও মূল্যায়ন সিমুলেট করুন
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-1.5 bg-slate-50 border border-slate-200/80 p-2 rounded-lg text-center tabular-nums">
                      <div>
                        <span className="block text-[9px] text-slate-400 font-bold">মোট নম্বর</span>
                        <span className="block font-black text-[#78350f] text-xs">{omrDemoResult?.score}</span>
                      </div>
                      <div>
                        <span className="block text-[9px] text-emerald-700 font-bold">সঠিক</span>
                        <span className="block font-black text-emerald-700 text-xs">{omrDemoResult?.correct}</span>
                      </div>
                      <div>
                        <span className="block text-[9px] text-rose-600 font-bold">ভুল</span>
                        <span className="block font-black text-rose-600 text-xs">{omrDemoResult?.wrong}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={resetOMRScan}
                      className="text-[10px] font-bold text-slate-500 hover:text-[#d97706] underline cursor-pointer"
                    >
                      রিসেট করুন
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= LATEST EXAM CATEGORIES ================= */}
      <section className="space-y-5">
        <div className="text-center space-y-1.5 max-w-xl mx-auto">
          <p className="text-[11px] font-extrabold text-[#0369a1] uppercase tracking-widest">
            সমৃদ্ধ প্রশ্নব্যাংক
          </p>
          <h3 className="text-xl sm:text-2xl font-black text-[#0f2942] tracking-tight">
            সবার আগে নতুন প্রশ্ন সংযোজন
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            পাবলিক বা জাতীয় পরীক্ষা অনুষ্ঠিত হওয়া মাত্রই নির্ভুল প্রশ্ন যুক্ত হয় আমাদের ডেটাবেজে।
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { title: "বোর্ড প্রশ্ন", desc: "এসএসসি ও এইচএসসি সকল বোর্ডের বিগত ১০ বছরের নির্ভুল প্রশ্নব্যাংক।" },
            { title: "নির্বাচনী পরীক্ষার প্রশ্ন", desc: "দেশের সেরা সরকারি-বেসরকারি স্কুল ও কলেজের টেস্ট পেপার সিলেবাস।" },
            { title: "এডমিশন", desc: "ঢাকা বিশ্ববিদ্যালয় ও বুয়েটসহ সকল প্রযুক্তি বিশ্ববিদ্যালয়ের ভর্তি প্রশ্নপত্র।" },
            { title: "মেডিকেল", desc: "মেডিকেল ভর্তি পরীক্ষার অধ্যায়ভিত্তিক ও ফাইনাল টেস্ট প্রশ্ন ও সমাধান।" }
          ].map((item, idx) => (
            <div
              key={idx}
              className="group p-6 rounded-2xl border border-slate-200/80 bg-white hover:border-[#d97706]/40 hover:shadow-md transition-all space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#d97706] tabular-nums">০{idx + 1}</span>
                <BookOpen className="w-4 h-4 text-slate-300 group-hover:text-[#0369a1] transition-colors" />
              </div>
              <h4 className="text-sm font-extrabold text-[#0f2942]">{item.title}</h4>
              <p className="text-xs text-slate-500 leading-relaxed font-medium">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ================= ONLINE EXAM SPOTLIGHT ================= */}
      <section className="rounded-3xl bg-gradient-to-br from-[#0f2942] via-[#0c4a6e] to-[#1e3a5f] border border-sky-400/20 p-7 sm:p-10 text-white relative overflow-hidden shadow-xl shadow-[#0f2942]/20">
        <div className="pointer-events-none absolute -right-20 -top-20 w-80 h-80 rounded-full bg-[#d97706]/25 blur-3xl" />

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-8 space-y-5">
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold text-amber-300 uppercase tracking-widest">
                সিকিউর অনলাইন এক্সাম পোর্টাল
              </p>
              <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                অনলাইন পরীক্ষা তৈরি ও পরিচালনা
              </h3>
              <p className="text-xs sm:text-sm text-sky-50/85 leading-relaxed font-medium max-w-2xl">
                প্রশ্নব্যাংক থেকে স্ট্যান্ডার্ড MCQ ও সৃজনশীল প্রশ্ন বাছাই করে স্বয়ংক্রিয় ব্যাচ কোড ও সিকিউরিটি পিনসহ শিক্ষার্থীদের সাথে শেয়ার করুন।
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs text-sky-50 font-medium">
              {[
                "স্বয়ংক্রিয় ব্যাচ কোড ও সিকিউরিটি পিন",
                "বিস্তারিত পারফরম্যান্স রিপোর্ট জেনারেট",
                "ডেটাবেজ বা নিজস্ব প্রশ্ন যুক্ত করার সুবিধা",
                "মুহূর্তেই কুইক এক্সাম তৈরি",
                "সিকিউর লিংক শেয়ারিং ও প্রাইভেসি",
                "এক ক্লিকে অফলাইন প্রিন্ট সুবিধা",
                "নেগেটিভ মার্কিং ক্যালকুলেশন",
                "২০০টি পর্যন্ত প্রশ্ন সংযোজন"
              ].map((pt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => onTabChange("online_exam")}
                className="px-6 py-2.5 bg-gradient-to-r from-[#d97706] to-[#b45309] hover:from-[#f59e0b] hover:to-[#d97706] text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-md transition-all cursor-pointer inline-flex items-center gap-2"
              >
                <span>পরীক্ষা তৈরি করুন</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="md:col-span-4 flex justify-center">
            <div className="w-full max-w-[260px] rounded-2xl bg-[#0f2942]/50 border border-sky-200/20 backdrop-blur-md p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-sky-300" />
                  <span className="text-xs font-bold text-white">লাইভ এক্সাম কার্ড</span>
                </div>
                <span className="text-[10px] font-bold text-amber-300">সক্রিয়</span>
              </div>
              <div className="space-y-2.5">
                <div className="p-2.5 rounded-lg bg-black/25 border border-white/10 flex items-center justify-between">
                  <span className="text-[10px] text-sky-100/70">ব্যাচ কোড</span>
                  <span className="font-mono text-xs font-bold text-sky-300">ISK-2026</span>
                </div>
                <div className="p-2.5 rounded-lg bg-black/25 border border-white/10 flex items-center justify-between">
                  <span className="text-[10px] text-sky-100/70">সিকিউরিটি পিন</span>
                  <span className="font-mono text-xs font-bold text-amber-300">4829</span>
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-400" />
              </div>
              <p className="text-[10px] text-sky-100/80 text-center">সুরক্ষিত শিক্ষার্থী পোর্টাল প্রস্তুত</p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= TESTIMONIALS ================= */}
      <section className="bg-gradient-to-br from-sky-50/60 via-white to-amber-50/50 p-6 sm:p-10 rounded-3xl border border-sky-900/10 space-y-6">
        <div className="text-center space-y-1.5">
          <Quote className="w-7 h-7 text-[#d97706]/40 mx-auto" />
          <h3 className="text-xl sm:text-2xl font-black text-[#0f2942] tracking-tight">
            সম্মানিত শিক্ষকরা যা বলছেন
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            সারাদেশের শিক্ষকদের ৩২০+ যাচাইকৃত অভিজ্ঞতা থেকে নির্বাচিত।
          </p>
        </div>

        <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className={`w-11 h-11 rounded-full ${activeTestimonial.avatarColor} text-white flex items-center justify-center font-extrabold text-sm shrink-0`}>
                {activeTestimonial.initials}
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-[#0f2942]">{activeTestimonial.name}</h4>
                <p className="text-[11px] text-slate-500 font-medium">
                  {activeTestimonial.role} · {activeTestimonial.date}
                </p>
              </div>
            </div>
            <div className="flex gap-0.5 text-[#d97706] shrink-0">
              {Array.from({ length: activeTestimonial.rating }).map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-[#d97706]" />
              ))}
            </div>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed font-medium min-h-[60px]">
            “{activeTestimonial.text}”
          </p>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs text-slate-500 font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <ThumbsUp className="w-3.5 h-3.5 text-[#0369a1]" />
              পছন্দ ({activeTestimonial.likes})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#d97706]" />
              মন্তব্য ({activeTestimonial.comments})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Share2 className="w-3.5 h-3.5 text-slate-400" />
              সুপারিশকৃত
            </span>
          </div>
        </div>

        <div className="flex justify-center items-center gap-4 pt-1">
          <button
            type="button"
            onClick={() =>
              setActiveTestimonialIdx((prev) => (prev === 0 ? TESTIMONIALS.length - 1 : prev - 1))
            }
            aria-label="পূর্ববর্তী মতামত"
            className="p-2 rounded-full border border-slate-200 bg-white hover:bg-sky-50 hover:border-[#0369a1] text-slate-600 hover:text-[#0369a1] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5">
            {TESTIMONIALS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveTestimonialIdx(idx)}
                aria-label={`মতামত ${idx + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === activeTestimonialIdx ? "bg-[#d97706] w-6" : "bg-slate-300 w-2 hover:bg-[#0369a1]"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setActiveTestimonialIdx((prev) => (prev === TESTIMONIALS.length - 1 ? 0 : prev + 1))
            }
            aria-label="পরবর্তী মতামত"
            className="p-2 rounded-full border border-slate-200 bg-white hover:bg-sky-50 hover:border-[#0369a1] text-slate-600 hover:text-[#0369a1] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* ================= FAQ ACCORDION ================= */}
      <section className="max-w-3xl mx-auto space-y-6">
        <div className="text-center space-y-1.5">
          <p className="text-[11px] font-extrabold text-[#d97706] uppercase tracking-widest">
            জিজ্ঞাসা ও উত্তর
          </p>
          <h3 className="text-xl sm:text-2xl font-black text-[#0f2942] tracking-tight">
            আপনার সাধারণ প্রশ্নের উত্তর
          </h3>
        </div>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = activeFaq === idx;
            return (
              <div
                key={idx}
                className={`bg-white border rounded-2xl overflow-hidden transition-all ${
                  isOpen ? "border-[#0369a1]/40 shadow-sm" : "border-slate-200/80"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-bold text-xs sm:text-sm text-slate-800 hover:bg-sky-50/35 transition-colors cursor-pointer"
                >
                  <span className={isOpen ? "text-[#0f2942]" : ""}>{item.question}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#d97706] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="px-5 pb-4 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-medium border-t border-slate-100 pt-3 bg-sky-50/20">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ================= FOOTER SITEMAP ================= */}
      <footer className="border-t border-slate-200 pt-10 mt-10 space-y-8 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          <div className="space-y-3.5">
            <IshkoolLogo size="sm" />
            <p className="text-xs text-slate-500 leading-relaxed font-medium">
              ১ ক্লিকে প্রশ্ন তৈরির সফটওয়্যার, অধ্যায়ভিত্তিক প্রশ্নব্যাংক, OMR মূল্যায়ন ও অনলাইন পরীক্ষা ব্যবস্থাপনা সিস্টেম।
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                title="হোমপেজ"
                onClick={() => {
                  onTabChange("home");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-200/70 flex items-center justify-center text-[#0369a1] hover:bg-[#0c4a6e] hover:text-white hover:border-[#0c4a6e] transition-colors cursor-pointer"
              >
                <Globe className="w-4 h-4" />
              </button>
              <a
                href="tel:+8801400109310"
                title="কল করুন"
                className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-200/70 flex items-center justify-center text-[#0369a1] hover:bg-[#0c4a6e] hover:text-white hover:border-[#0c4a6e] transition-colors"
              >
                <Phone className="w-4 h-4" />
              </a>
              <a
                href="mailto:ishkooladmin@gmail.com"
                title="ইমেইল পাঠান"
                className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200/70 flex items-center justify-center text-[#d97706] hover:bg-[#b45309] hover:text-white hover:border-[#b45309] transition-colors"
              >
                <Mail className="w-4 h-4" />
              </a>
              <button
                type="button"
                title="সহায়তা কেন্দ্র"
                onClick={() => {
                  onTabChange("contact");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200/70 flex items-center justify-center text-[#d97706] hover:bg-[#b45309] hover:text-white hover:border-[#b45309] transition-colors cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">কোম্পানি</h4>
            <ul className="space-y-2 text-xs font-bold text-slate-600">
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy("terms")}
                  className="hover:text-[#d97706] transition-colors cursor-pointer"
                >
                  টার্মস অ্যান্ড কন্ডিশন
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy("privacy")}
                  className="hover:text-[#d97706] transition-colors cursor-pointer"
                >
                  প্রাইভেসি পলিসি
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy("refund")}
                  className="hover:text-[#d97706] transition-colors cursor-pointer"
                >
                  রিফান্ড পলিসি
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">অন্যান্য</h4>
            <ul className="space-y-2 text-xs font-bold text-slate-600">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onTabChange("subscription");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="hover:text-[#0369a1] transition-colors cursor-pointer"
                >
                  অফার ও প্ল্যানসমূহ
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onTabChange("tutorial");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="hover:text-[#0369a1] transition-colors cursor-pointer"
                >
                  টিউটোরিয়াল গাইড
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onTabChange("contact");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="hover:text-[#0369a1] transition-colors cursor-pointer"
                >
                  সাহায্য কেন্দ্র
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">যোগাযোগের মাধ্যম</h4>
            <div className="space-y-2.5 text-xs text-slate-600 font-medium">
              <div className="flex items-center gap-2 font-bold text-slate-800">
                <Phone className="w-3.5 h-3.5 text-[#0369a1] shrink-0" />
                <a href="tel:+8801400109310" className="hover:text-[#0369a1] transition-colors">
                  মোবাইলঃ ০১৪০০ ১০৯৩১০
                </a>
              </div>
              <div className="flex items-center gap-2 font-bold text-slate-800">
                <Mail className="w-3.5 h-3.5 text-[#d97706] shrink-0" />
                <a href="mailto:ishkooladmin@gmail.com" className="truncate hover:text-[#d97706] transition-colors">
                  ishkooladmin@gmail.com
                </a>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#0369a1] shrink-0 mt-0.5" />
                <span>ঠিকানাঃ জগন্নাথপুর, সুনামগঞ্জ, সিলেট।</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-slate-50/90 p-5 rounded-2xl border border-slate-200/80 space-y-3 text-center">
          <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4 text-[#0369a1]" />
            <span>Secure SSL Payment Gateway Partners</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 select-none">
            {["VISA", "Mastercard", "bKash", "Nagad", "Rocket", "Upay", "DBBL", "mCash", "Visa Electron", "JCB"].map((pt) => (
              <span
                key={pt}
                className="px-2.5 py-1 bg-white rounded-lg border border-slate-200 text-[10px] font-black tracking-tight text-slate-600"
              >
                {pt}
              </span>
            ))}
          </div>
        </div>

        <div className="text-center text-[11px] text-slate-400 pb-4">
          <span>স্বত্ব © ২০২৬ ইশকুল (Ishkool) কর্তৃক সর্বস্বত্ব সংরক্ষিত।</span>
        </div>
      </footer>

      {/* Policy Modal */}
      {activePolicy && (
        <div
          className="fixed inset-0 z-50 bg-[#0f2942]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActivePolicy(null)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <IshkoolLogo size="sm" />
                <h3 className="text-base font-extrabold text-[#0f2942]">
                  {activePolicy === "terms"
                    ? "টার্মস অ্যান্ড কন্ডিশন"
                    : activePolicy === "privacy"
                    ? "প্রাইভেসি পলিসি"
                    : "রিফান্ড পলিসি"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activePolicy === "terms" && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                <p>
                  <strong>ইশকুল (Ishkool)</strong> ব্যবহার করার মাধ্যমে আপনি আমাদের শর্তাবলিতে সম্মত হচ্ছেন। এই প্ল্যাটফর্মটি শিক্ষক, স্কুল, কলেজ ও কোচিং সেন্টারের জন্য প্রশ্নপত্র তৈরি, OMR মূল্যায়ন এবং অনলাইন পরীক্ষা পরিচালনার উদ্দেশ্যে তৈরি।
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>অ্যাকাউন্টের নিরাপত্তা ও পাসওয়ার্ড গোপন রাখার দায়িত্ব ব্যবহারকারীর।</li>
                  <li>প্রশ্নব্যাংকের কনটেন্ট কেবল নিজস্ব একাডেমিক ও পরীক্ষা পরিচালনার কাজে ব্যবহার করা যাবে।</li>
                  <li>অনুমোদনহীনভাবে কোনো কনটেন্ট বাণিজ্যিকভাবে পুনঃবিক্রি বা কপি করা নিষিদ্ধ।</li>
                  <li>প্রয়োজনে ইশকুল যেকোনো সময় সেবা বা শর্তাবলি হালনাগাদ করতে পারবে।</li>
                </ul>
              </div>
            )}

            {activePolicy === "privacy" && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                <p>
                  <strong>ইশকুল (Ishkool)</strong> ব্যবহারকারীদের ব্যক্তিগত তথ্যের গোপনীয়তা ও নিরাপত্তা রক্ষায় প্রতিশ্রুতিবদ্ধ।
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>লগইন ও অ্যাকাউন্ট পরিচালনার জন্য কেবল প্রয়োজনীয় তথ্য (নাম, ইমেইল, প্রতিষ্ঠানের নাম) সংরক্ষণ করা হয়।</li>
                  <li>আপনার তৈরি করা প্রশ্নপত্র, ব্যাচ ও শিক্ষার্থীদের ফলাফল অন্য কোনো প্রতিষ্ঠানের সাথে শেয়ার করা হয় না।</li>
                  <li>আমরা কখনোই ব্যবহারকারীদের ব্যক্তিগত তথ্য তৃতীয় পক্ষের কাছে বিক্রি করি না।</li>
                  <li>তথ্য সংশোধন বা অ্যাকাউন্ট মুছে ফেলতে যোগাযোগ করুন: <strong>ishkooladmin@gmail.com</strong></li>
                </ul>
              </div>
            )}

            {activePolicy === "refund" && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                <p>
                  <strong>ইশকুল (Ishkool)</strong>-এর সাবস্ক্রিপশন ও পেমেন্ট সংক্রান্ত রিফান্ড নীতিমালা নিচে দেওয়া হলো:
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>পেমেন্টের পর কোনো টেকনিক্যাল সমস্যার কারণে সেবা চালু না হলে ৭ কর্মদিবসের মধ্যে রিফান্ডের আবেদন করা যাবে।</li>
                  <li>ভুলবশত একই প্যাকেজের জন্য একাধিকবার পেমেন্ট হয়ে থাকলে অতিরিক্ত টাকা ফেরত দেওয়া হবে।</li>
                  <li>রিফান্ড যাচাই সম্পন্ন হলে ৫–১০ কর্মদিবসের মধ্যে মূল পেমেন্ট মাধ্যমে অর্থ ফেরত পাঠানো হবে।</li>
                  <li>সহায়তার জন্য কল করুন: <strong>০১৪০০ ১০৯৩১০</strong> অথবা ইমেইল করুন: <strong>ishkooladmin@gmail.com</strong></li>
                </ul>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
              <span>জগন্নাথপুর, সুনামগঞ্জ, সিলেট</span>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="px-4 py-2 bg-gradient-to-r from-[#0c4a6e] to-[#0284c7] hover:from-[#0f2942] hover:to-[#0369a1] text-white font-bold rounded-xl text-xs cursor-pointer transition-all"
              >
                বুঝেছি
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
