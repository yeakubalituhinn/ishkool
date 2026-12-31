import React, { useState, useEffect } from "react";
import { 
  Laptop, Plus, Search, Calendar, Play, Settings, AlertCircle, Share2, Clipboard, Users, Check, RefreshCw, BookOpen, User, Trophy, Award, CheckCircle, ArrowRight, Info, ShieldCheck, KeyRound, Copy
} from "lucide-react";
import { generateBatchCode, generateSecurityPin } from "../utils/examCodeGenerator";

interface Quiz {
  id: string;
  title: string;
  subject: string;
  classLevel: string;
  totalQuestions: number;
  durationMinutes: number;
  studentsSubmitted: number;
  status: "active" | "completed" | "draft";
  batchCode: string;
  pinCode: string;
}

interface StudentSubmission {
  studentName: string;
  roll: string;
  score: number;
  timeTaken: string;
  status: "Passed" | "Failed";
}

export default function OnlineExamView() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([
    { id: "q1", title: "বিজ্ঞান সাপ্তাহিক পরীক্ষা - অধ্যায় ২", subject: "বিজ্ঞান", classLevel: "অষ্টম শ্রেণী", totalQuestions: 15, durationMinutes: 20, studentsSubmitted: 28, status: "active", batchCode: "SCI-8A24", pinCode: "882941" },
    { id: "q2", title: "বীজগণিত বেসিক মূল্যায়ন কুইজ", subject: "গণিত", classLevel: "অষ্টম শ্রেণী", totalQuestions: 10, durationMinutes: 15, studentsSubmitted: 32, status: "completed", batchCode: "MTH-8B19", pinCode: "105173" },
    { id: "q3", title: "বাংলা ১ম পত্র প্রথম অধ্যায় কুইজ", subject: "বাংলা", classLevel: "নবম শ্রেণী", totalQuestions: 20, durationMinutes: 25, studentsSubmitted: 0, status: "draft", batchCode: "BAN-9C07", pinCode: "773082" }
  ]);

  const [activeTab, setActiveTab] = useState<"list" | "create" | "live">("list");
  
  // URL Param Scanned States for Live student portal
  const [scannedExam, setScannedExam] = useState<string | null>(null);
  const [scannedSubject, setScannedSubject] = useState<string | null>(null);
  const [scannedClass, setScannedClass] = useState<string | null>(null);
  const [scannedPaperId, setScannedPaperId] = useState<string | null>(null);

  // Loaded Real Paper State
  const [loadedPaper, setLoadedPaper] = useState<any | null>(null);
  const [realPaperQuestions, setRealPaperQuestions] = useState<any[]>([]);

  // Student Input States
  const [studentName, setStudentName] = useState("");
  const [studentRoll, setStudentRoll] = useState("");
  const [isExamStarted, setIsExamStarted] = useState(false);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, any>>({});
  const [isExamSubmitted, setIsExamSubmitted] = useState(false);
  const [studentScore, setStudentScore] = useState(0);
  const [totalQuestionsCount, setTotalQuestionsCount] = useState(5);
  const [isExamContainsWritten, setIsExamContainsWritten] = useState(false);

  // Saved student submissions local storage
  const [studentSubmissionsList, setStudentSubmissionsList] = useState<any[]>(() => {
    const saved = localStorage.getItem("qp_online_submissions");
    return saved ? JSON.parse(saved) : [];
  });

  // Selected Submission for Teacher View/Grading Modal
  const [selectedSubmission, setSelectedSubmission] = useState<any | null>(null);

  // Parse scanned params on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const exam = params.get("exam");
    const subject = params.get("subject");
    const classLvl = params.get("class");
    const paperId = params.get("paper_id");

    if (exam && subject) {
      setScannedExam(exam);
      setScannedSubject(subject);
      setScannedClass(classLvl || "সাধারণ শ্রেণী");
      setScannedPaperId(paperId || "temp_paper");
    }

    if (paperId) {
      const savedHistory = localStorage.getItem("qp_history");
      if (savedHistory) {
        try {
          const historyList = JSON.parse(savedHistory);
          const matchedItem = historyList.find(
            (item: any) => item.id === paperId || (item.paper && item.paper.id === paperId)
          );
          if (matchedItem && matchedItem.paper) {
            const paper = matchedItem.paper;
            setLoadedPaper(paper);
            
            // Extract questions across sections
            const qList: any[] = [];
            paper.sections.forEach((sec: any) => {
              sec.questions.forEach((q: any) => {
                qList.push({
                  ...q,
                  sectionTitle: sec.sectionTitle
                });
              });
            });
            setRealPaperQuestions(qList);
            
            // Override details with the exact paper details
            setScannedExam(paper.examName);
            setScannedSubject(paper.subject);
            setScannedClass(paper.classLevel);
            setScannedPaperId(paperId);
            setTotalQuestionsCount(qList.length);
            
            // Check if there are any non-MCQ questions
            const hasWritten = qList.some((q) => !q.options || q.options.length === 0);
            setIsExamContainsWritten(hasWritten);
          }
        } catch (e) {
          console.error("Error parsing history in OnlineExamView:", e);
        }
      }
    }
  }, []);

  const getMockQuestions = (subj: string) => {
    const isMath = subj.includes("গণিত") || subj.toLowerCase().includes("math");
    const isBangla = subj.includes("বাংলা") || subj.toLowerCase().includes("bangla");
    
    if (isMath) {
      return [
        {
          id: "m1",
          text: "৩x + ৫ = ২০ হলে, x এর মান কত?",
          options: ["ক) ৩", "খ) ৪", "গ) ৫", "ঘ) ৬"],
          correctIndex: 2,
          answer: "গ) ৫",
          marks: 1
        },
        {
          id: "m2",
          text: "ত্রিভুজের তিন কোণের সমষ্টি কত ডিগ্রী?",
          options: ["ক) ৯০°", "খ) ১২০°", "গ) ১৮০°", "ঘ) ৩৬০°"],
          correctIndex: 2,
          answer: "গ) ১৮০°",
          marks: 1
        },
        {
          id: "m3",
          text: "সবচেয়ে ছোট মৌলিক সংখ্যা কোনটি?",
          options: ["ক) ০", "খ) ১", "গ) ২", "ঘ) ৩"],
          correctIndex: 2,
          answer: "গ) ২",
          marks: 1
        },
        {
          id: "m4",
          text: "বর্গের প্রতিটি কোণের মান কত ডিগ্রী?",
          options: ["ক) ৪৫°", "খ) ৬০°", "গ) ৯০°", "ঘ) ১৮০°"],
          correctIndex: 2,
          answer: "গ) ৯০°",
          marks: 1
        },
        {
          id: "m5",
          text: "বৃত্তের ব্যাস ব্যাসার্ধের কত গুণ?",
          options: ["ক) অর্ধেক", "খ) ২ গুণ", "গ) ৩ গুণ", "ঘ) সমান"],
          correctIndex: 1,
          answer: "খ) ২ গুণ",
          marks: 1
        }
      ];
    }

    if (isBangla) {
      return [
        {
          id: "b1",
          text: "বাংলা ভাষার মূল উৎস কোনটি?",
          options: ["ক) সংস্কৃত", "খ) পালি", "গ) প্রাকৃত", "ঘ) অপভ্রংশ"],
          correctIndex: 2,
          answer: "গ) প্রাকৃত",
          marks: 1
        },
        {
          id: "b2",
          text: "রবীন্দ্রনাথ ঠাকুর কত সালে নোবেল পুরস্কার লাভ করেন?",
          options: ["ক) ১৯১০", "খ) ১৯১৩", "গ) ১৯২১", "ঘ) ১৯১৯"],
          correctIndex: 1,
          answer: "খ) ১৯১৩",
          marks: 1
        },
        {
          id: "b3",
          text: "কোনটি খাঁটি বাংলা উপসর্গ?",
          options: ["ক) অজ", "খ) প্র", "গ) পরা", "ঘ) অপি"],
          correctIndex: 0,
          answer: "ক) অজ",
          marks: 1
        },
        {
          id: "b4",
          text: "বাংলা গদ্যের জনক কে?",
          options: ["ক) ঈশ্বরচন্দ্র বিদ্যাসাগর", "খ) বঙ্কিমচন্দ্র চট্টোপাধ্যায়", "গ) কাজী নজরুল ইসলাম", "ঘ) রবীন্দ্রনাথ ঠাকুর"],
          correctIndex: 0,
          answer: "ক) ঈশ্বরচন্দ্র বিদ্যাসাগর",
          marks: 1
        },
        {
          id: "b5",
          text: "'গীতাঞ্জলি' কাব্যগ্রন্থটি কার রচনা?",
          options: ["ক) কাজী নজরুল ইসলাম", "খ) জসীমউদ্দীন", "গ) রবীন্দ্রনাথ ঠাকুর", "ঘ) জীবনানন্দ দাশ"],
          correctIndex: 2,
          answer: "গ) রবীন্দ্রনাথ ঠাকুর",
          marks: 1
        }
      ];
    }

    // Default science
    return [
      {
        id: "s1",
        text: "কোনটি নবায়নযোগ্য শক্তির উৎস?",
        options: ["ক) কয়লা", "খ) পেট্রোলিয়াম", "গ) সূর্যরশ্মি", "ঘ) প্রাকৃতিক গ্যাস"],
        correctIndex: 2,
        answer: "গ) সূর্যরশ্মি",
        marks: 1
      },
      {
        id: "s2",
        text: "উদ্ভিদ সালোকসংশ্লেষণের জন্য কোন গ্যাস গ্রহণ করে?",
        options: ["ক) অক্সিজেন", "খ) কার্বন ডাই অক্সাইড", "গ) নাইট্রোজেন", "ঘ) হাইড্রোজেন"],
        correctIndex: 1,
        answer: "খ) কার্বন ডাই অক্সাইড",
        marks: 1
      },
      {
        id: "s3",
        text: "পানির রাসায়নিক সংকেত কোনটি?",
        options: ["ক) CO2", "খ) H2O", "গ) NaCl", "ঘ) HCl"],
        correctIndex: 1,
        answer: "খ) H2O",
        marks: 1
      },
      {
        id: "s4",
        text: "কোন ভিটামিনের অভাবে রাতকানা রোগ হয়?",
        options: ["ক) ভিটামিন এ", "খ) ভিটামিন বি", "গ) ভিটামিন সি", "ঘ) ভিটামিন ডি"],
        correctIndex: 0,
        answer: "ক) ভিটামিন এ",
        marks: 1
      },
      {
        id: "s5",
        text: "পৃথিবীর চারদিকে চাঁদের একবার ঘুরে আসতে কত সময় লাগে?",
        options: ["ক) ২৪ ঘণ্টা", "খ) ২৮ দিন", "গ) ৩৬৫ দিন", "ঘ) ৩০ দিন"],
        correctIndex: 1,
        answer: "খ) ২৮ দিন",
        marks: 1
      }
    ];
  };

  const activeQuestions = realPaperQuestions.length > 0 ? realPaperQuestions : getMockQuestions(scannedSubject || "বিজ্ঞান");

  // Create quiz states
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("বিজ্ঞান");
  const [classLevel, setClassLevel] = useState("অষ্টম শ্রেণী");
  const [totalQuestions, setTotalQuestions] = useState(15);
  const [durationMinutes, setDurationMinutes] = useState(20);
  const [pinLength, setPinLength] = useState<4 | 6>(6);
  const [batchCode, setBatchCode] = useState(() => generateBatchCode("EXM"));
  const [pinCode, setPinCode] = useState(() => generateSecurityPin(6));
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  
  // Live Submissions State (loads real submissions from localStorage + simulated ones)
  const [liveSubmissions, setLiveSubmissions] = useState<any[]>(() => {
    const saved = localStorage.getItem("qp_online_submissions");
    const parsed = saved ? JSON.parse(saved) : [];
    
    // Default mocks if empty
    if (parsed.length === 0) {
      return [
        { 
          id: "m-1", 
          studentName: "আব্দুল্লাহ আল মামুন", 
          roll: "১০০১", 
          score: 12, 
          maxScore: 15, 
          timeTaken: "১২ মিনিট ২০ সেকেন্ড", 
          status: "Passed", 
          examName: "বিজ্ঞান সাপ্তাহিক পরীক্ষা - অধ্যায় ২", 
          subject: "বিজ্ঞান", 
          classLevel: "অষ্টম শ্রেণী", 
          timestamp: new Date(Date.now() - 360000).toISOString(),
          gradedByTeacher: false,
          containsWritten: false
        },
        { 
          id: "m-2", 
          studentName: "ফাতেমা আক্তার তিশা", 
          roll: "১০০২", 
          score: 15, 
          maxScore: 15, 
          timeTaken: "০৯ মিনিট ৪৫ সেকেন্ড", 
          status: "Passed", 
          examName: "বীজগণিত বেসিক মূল্যায়ন কুইজ", 
          subject: "গণিত", 
          classLevel: "অষ্টম শ্রেণী", 
          timestamp: new Date(Date.now() - 120000).toISOString(),
          gradedByTeacher: false,
          containsWritten: false
        }
      ];
    }
    return parsed;
  });
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  // Sync real-time submissions state when localStorage changes or a new submit happens
  const saveSubmissionsToStorage = (updatedList: any[]) => {
    setLiveSubmissions(updatedList);
    localStorage.setItem("qp_online_submissions", JSON.stringify(updatedList));
  };

  // Simulate real-time live submission increments (only for mock quizzes, keeps system active)
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (activeTab === "live") {
      timer = setInterval(() => {
        const names = ["মোঃ সাজ্জাদ হোসেন", "সুমাইয়া জাহান সুমি", "তাহসিন আহমেদ নিলয়", "তাহমিদ হাসান", "রাইসা চৌধুরী"];
        const rolls = ["১০০৩", "১০০৪", "১০০৫", "১০০৬", "১০০৭"];
        const randIdx = Math.floor(Math.random() * names.length);
        const score = Math.floor(Math.random() * 6) + 10; // score 10 to 15
        
        const newSub = {
          id: `sim-${Date.now()}`,
          studentName: names[randIdx],
          roll: rolls[randIdx],
          score,
          maxScore: 15,
          timeTaken: `${Math.floor(Math.random() * 5) + 10} মিনিট ${Math.floor(Math.random() * 60)} সেকেন্ড`,
          status: score >= 11 ? "Passed" : "Failed",
          examName: scannedExam || "বিজ্ঞান কুইজ",
          subject: scannedSubject || "বিজ্ঞান",
          classLevel: scannedClass || "অষ্টম শ্রেণী",
          timestamp: new Date().toISOString(),
          gradedByTeacher: false,
          containsWritten: false
        };

        // Add to list and keep max 12
        setLiveSubmissions(prev => {
          if (prev.some(p => p.roll === newSub.roll && p.examName === newSub.examName)) return prev;
          const updated = [newSub, ...prev].slice(0, 15);
          localStorage.setItem("qp_online_submissions", JSON.stringify(updated));
          return updated;
        });

        // Increment submit count of first active quiz in list
        setQuizzes(prev => prev.map(q => q.id === "q1" ? { ...q, studentsSubmitted: q.studentsSubmitted + 1 } : q));

      }, 8000);
    }
    return () => clearInterval(timer);
  }, [activeTab, scannedExam, scannedSubject, scannedClass]);

  const copyTextValue = (key: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
  };

  const handleRegenerateQuizCreds = (quizId: string) => {
    setQuizzes((prev) =>
      prev.map((q) =>
        q.id === quizId
          ? {
              ...q,
              batchCode: generateBatchCode("EXM"),
              pinCode: generateSecurityPin(pinLength),
            }
          : q
      )
    );
  };

  const handleCreateQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError("দয়া করে কুইজ/পরীক্ষার নাম লিখুন!");
      return;
    }
    setFormError(null);

    const newQuiz: Quiz = {
      id: Date.now().toString(),
      title: title.trim(),
      subject,
      classLevel,
      totalQuestions,
      durationMinutes,
      studentsSubmitted: 0,
      status: "active",
      batchCode: batchCode.trim().toUpperCase() || generateBatchCode("EXM"),
      pinCode: pinCode.trim() || generateSecurityPin(pinLength),
    };

    setQuizzes(prev => [newQuiz, ...prev]);
    setTitle("");
    setBatchCode(generateBatchCode("EXM"));
    setPinCode(generateSecurityPin(pinLength));
    setActiveTab("list");
  };

  const handleCopyLink = (index: number, quiz: Quiz) => {
    const link = `${window.location.origin}/?tab=online_exam&paper_id=${quiz.id}&batch=${encodeURIComponent(quiz.batchCode)}`;
    navigator.clipboard.writeText(link).catch(() => {});
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <div className="space-y-6 font-sans text-left">
      {/* 1. Header & Tab Selectors */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200/80 gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">অনলাইন কুইজ ও পরীক্ষা ম্যানেজমেন্ট</h2>
          <p className="text-xs text-slate-500 font-sans mt-0.5">সরাসরি অনলাইন টেস্ট লিংক ও পিন কোড তৈরি করে দ্রুত কুইজ মূল্যায়ন করুন।</p>
        </div>

        <div className="flex gap-2">
          {["list", "create", "live"].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                activeTab === tab
                  ? "bg-teal-600 text-white shadow-3xs"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-600"
              }`}
            >
              {tab === "list" && "পরীক্ষা তালিকা"}
              {tab === "create" && "কুইজ ক্রিয়েটর"}
              {tab === "live" && "লাইভ খাতা সাবমিশন"}
            </button>
          ))}
        </div>
      </div>

      {/* 2. MAIN ACTIVE TAB CONTAINER */}

      {/* 2. Student Online Exam Experience from scanned QR */}
      {scannedExam && (
        <div className="bg-gradient-to-br from-teal-950 to-slate-900 p-6 rounded-3xl text-white shadow-xl space-y-6 relative overflow-hidden border border-teal-500/30">
          
          {/* Subtle background glow decoration */}
          <div className="absolute top-0 right-0 w-60 h-60 bg-teal-500/10 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>

          {/* Heading with QR code details */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="bg-teal-600/30 p-2.5 rounded-2xl border border-teal-400/20">
                <BookOpen className="w-6 h-6 text-teal-400 animate-pulse" />
              </div>
              <div>
                <span className="text-[10px] bg-teal-500/20 text-teal-300 font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-widest border border-teal-400/15">
                  QR স্ক্যানড কুইজ পোর্টাল (Live Student Exam Terminal)
                </span>
                <h3 className="text-base font-extrabold text-white mt-1">
                  {scannedExam}
                </h3>
              </div>
            </div>
            
            <button 
              type="button"
              onClick={() => {
                setScannedExam(null);
                setScannedSubject(null);
                setScannedClass(null);
                setScannedPaperId(null);
                setIsExamStarted(false);
                setIsExamSubmitted(false);
              }}
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              পোর্টাল বন্ধ করুন (Close Portal)
            </button>
          </div>

          {!isExamStarted && !isExamSubmitted ? (
            /* Phase 1: Student Login Details */
            <div className="max-w-md space-y-4">
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-200">পরীক্ষার্থীর বিবরণী লিখুন:</h4>
                <p className="text-[11px] text-slate-400">অনলাইনে কুইজে অংশগ্রহণ করতে আপনার নাম এবং রোল নম্বর প্রদান করুন।</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase">ছাত্র/ছাত্রীর নাম</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-450" />
                    <input 
                      type="text" 
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="উদা: তাসনিম রহমান"
                      className="w-full pl-10 pr-3.5 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-teal-400 font-sans font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase">রোল নম্বর</label>
                  <input 
                    type="text" 
                    value={studentRoll}
                    onChange={(e) => setStudentRoll(e.target.value)}
                    placeholder="উদা: ১২"
                    className="w-full px-3.5 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-teal-400 font-sans font-medium"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-slate-450 font-sans">
                <div>বিষয়: <strong className="text-white">{scannedSubject}</strong></div>
                <div>শ্রেণী: <strong className="text-white">{scannedClass}</strong></div>
                <div>মোট প্রশ্ন: <strong className="text-white">{activeQuestions.length}টি ({isExamContainsWritten ? "লিখিত + MCQ" : "MCQ"})</strong></div>
              </div>

              <button
                type="button"
                disabled={!studentName.trim() || !studentRoll.trim()}
                onClick={() => {
                  setIsExamStarted(true);
                  setCurrentQuestionIdx(0);
                  setSelectedAnswers({});
                }}
                className={`w-full sm:w-auto px-6 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  studentName.trim() && studentRoll.trim()
                    ? "bg-teal-600 hover:bg-teal-500 text-white shadow-lg"
                    : "bg-white/10 text-slate-500 cursor-not-allowed"
                }`}
              >
                <span>কুইজ শুরু করুন</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : isExamStarted && !isExamSubmitted ? (
            /* Phase 2: Interactive Test taking */
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-xs font-bold text-teal-300">
                  প্রশ্ন নং: {currentQuestionIdx + 1} / {activeQuestions.length}
                </span>
                <span className="text-xs font-mono font-bold text-slate-400">
                  পরীক্ষার্থী: {studentName} (রোল: {studentRoll})
                </span>
              </div>

              <div className="space-y-4 text-left">
                {/* Question section context if any */}
                {activeQuestions[currentQuestionIdx].sectionTitle && (
                  <span className="text-[10px] bg-slate-800 text-teal-300 px-2 py-0.5 rounded border border-teal-500/20 font-bold uppercase">
                    {activeQuestions[currentQuestionIdx].sectionTitle}
                  </span>
                )}

                {/* Stimulus image if exists */}
                {activeQuestions[currentQuestionIdx].image && (
                  <div className="mb-4 max-w-sm rounded-xl overflow-hidden border border-white/10 bg-white/5">
                    <img 
                      src={activeQuestions[currentQuestionIdx].image} 
                      alt="Question Stimulus" 
                      className="w-full h-auto object-contain max-h-48"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}

                <h4 className="text-sm font-extrabold text-white leading-relaxed">
                  {activeQuestions[currentQuestionIdx].text}
                </h4>

                {/* Dynamic Options Rendering based on MCQ/Written type */}
                {activeQuestions[currentQuestionIdx].options && activeQuestions[currentQuestionIdx].options.length > 0 ? (
                  /* MCQ options list */
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {activeQuestions[currentQuestionIdx].options.map((opt: string, oIdx: number) => {
                      const isSelected = selectedAnswers[currentQuestionIdx] === oIdx;
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => setSelectedAnswers(prev => ({ ...prev, [currentQuestionIdx]: oIdx }))}
                          className={`p-3 rounded-xl text-xs font-bold text-left border transition-all duration-150 flex items-center gap-3 cursor-pointer ${
                            isSelected 
                              ? "bg-teal-600 border-teal-400 text-white shadow-md shadow-teal-900/30" 
                              : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                          }`}
                        >
                          <span className={`w-5 h-5 rounded-full border flex items-center justify-center text-[10px] shrink-0 font-sans ${
                            isSelected ? "bg-white text-teal-700 border-white" : "border-slate-500"
                          }`}>
                            {oIdx + 1}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : activeQuestions[currentQuestionIdx].subQuestions && activeQuestions[currentQuestionIdx].subQuestions.length > 0 ? (
                  /* CQ subquestions list */
                  <div className="space-y-4">
                    {activeQuestions[currentQuestionIdx].subQuestions.map((sq: any, sqIdx: number) => {
                      const subLetters = ["ক", "খ", "গ", "ঘ"];
                      const letter = subLetters[sqIdx] || (sqIdx + 1).toString();
                      const subAnswers = selectedAnswers[currentQuestionIdx] || {};
                      const subValue = subAnswers[sqIdx] || "";
                      return (
                        <div key={sqIdx} className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
                          <div className="flex justify-between items-center text-xs font-bold text-slate-300">
                            <span>{letter}) {sq.text}</span>
                            <span className="text-[10px] text-teal-300 bg-teal-500/15 px-2 py-0.5 rounded border border-teal-400/10">মান: {sq.marks || 1}</span>
                          </div>
                          <textarea
                            rows={3}
                            value={subValue}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSelectedAnswers(prev => {
                                const currentSub = prev[currentQuestionIdx] || {};
                                return {
                                  ...prev,
                                  [currentQuestionIdx]: {
                                    ...currentSub,
                                    [sqIdx]: val
                                  }
                                };
                              });
                            }}
                            placeholder="এখানে উত্তর লিখুন..."
                            className="w-full p-3 bg-slate-950 border border-white/10 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-teal-400 font-sans"
                          />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* Ordinary written question */
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-xs text-slate-400">
                      <span>উত্তর লিখুন:</span>
                      {activeQuestions[currentQuestionIdx].marks && (
                        <span className="bg-white/10 px-2 py-0.5 rounded text-[10px] text-white">মান: {activeQuestions[currentQuestionIdx].marks}</span>
                      )}
                    </div>
                    <textarea
                      rows={6}
                      value={selectedAnswers[currentQuestionIdx] || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedAnswers(prev => ({
                          ...prev,
                          [currentQuestionIdx]: val
                        }));
                      }}
                      placeholder="এখানে আপনার উত্তর লিখুন..."
                      className="w-full p-4 bg-slate-950 border border-white/10 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-teal-400 font-sans"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-white/5">
                <button
                  type="button"
                  disabled={currentQuestionIdx === 0}
                  onClick={() => setCurrentQuestionIdx(prev => prev - 1)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    currentQuestionIdx === 0
                      ? "text-slate-600 bg-white/5 cursor-not-allowed"
                      : "text-slate-300 bg-white/10 hover:bg-white/15 cursor-pointer"
                  }`}
                >
                  পূর্ববর্তী
                </button>

                {currentQuestionIdx < activeQuestions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentQuestionIdx(prev => prev + 1)}
                    className="px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer bg-teal-600 hover:bg-teal-500 text-white"
                  >
                    <span>পরবর্তী</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      let finalScore = 0;
                      let totalMCQCount = 0;
                      let mcqCorrectCount = 0;
                      let hasWrittenQ = false;
                      
                      activeQuestions.forEach((q, idx) => {
                        const isMcqQ = !!(q.options && q.options.length > 0);
                        if (isMcqQ) {
                          totalMCQCount += 1;
                          const studentSelectedIdx = selectedAnswers[idx];
                          if (studentSelectedIdx !== undefined) {
                            if (studentSelectedIdx === q.correctIndex) {
                              mcqCorrectCount += 1;
                              finalScore += 1; // 1 mark per MCQ
                            } else if (q.answer) {
                              const selectedText = q.options[studentSelectedIdx];
                              const correctAnsStr = q.answer.trim();
                              const cleanAnswer = correctAnsStr.replace(/[()]/g, "").trim();
                              const optionPrefix = selectedText.split(/[)/.]/)[0].trim();
                              if (
                                selectedText.toLowerCase().includes(correctAnsStr.toLowerCase()) || 
                                correctAnsStr.toLowerCase().includes(optionPrefix.toLowerCase()) ||
                                optionPrefix.toLowerCase() === cleanAnswer.toLowerCase()
                              ) {
                                mcqCorrectCount += 1;
                                finalScore += 1;
                              }
                            }
                          }
                        } else {
                          hasWrittenQ = true;
                        }
                      });

                      setStudentScore(mcqCorrectCount);
                      setIsExamSubmitted(true);
                      setIsExamStarted(false);

                      // Save actual student submission to localStorage & set state
                      const submissionId = `sub-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
                      const newSubmissionItem = {
                        id: submissionId,
                        paperId: scannedPaperId || "temp_paper",
                        examName: scannedExam || "অনলাইন পরীক্ষা",
                        subject: scannedSubject || "সাধারণ বিষয়",
                        classLevel: scannedClass || "সাধারণ শ্রেণী",
                        studentName,
                        roll: studentRoll,
                        selectedAnswers, // all MCQ options & written essays!
                        score: mcqCorrectCount,
                        maxScore: totalMCQCount || 5, // out of total MCQs
                        containsWritten: hasWrittenQ,
                        gradedByTeacher: !hasWrittenQ, // if no written, it is fully graded!
                        status: hasWrittenQ ? "Pending" : (mcqCorrectCount / (totalMCQCount || 5) >= 0.5 ? "Passed" : "Failed"),
                        timestamp: new Date().toISOString()
                      };

                      const saved = localStorage.getItem("qp_online_submissions");
                      const parsed = saved ? JSON.parse(saved) : [];
                      const updated = [newSubmissionItem, ...parsed];
                      localStorage.setItem("qp_online_submissions", JSON.stringify(updated));
                      setLiveSubmissions(updated);
                    }}
                    className="px-6 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1 cursor-pointer bg-emerald-600 hover:bg-emerald-500 text-white animate-pulse"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>কুইজ জমা দিন (Submit Answer)</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Phase 3: Results Scoreboard with dynamic feedback */
            <div className="flex flex-col items-center justify-center text-center p-6 space-y-4 max-w-md mx-auto bg-white/5 rounded-3xl border border-white/5">
              <div className="bg-emerald-500/10 p-4 rounded-full border border-emerald-500/20">
                <Trophy className="w-12 h-12 text-emerald-400 animate-bounce" />
              </div>
              
              <div>
                <h3 className="text-lg font-black text-white">অভিনন্দন, কুইজ সাবমিট হয়েছে!</h3>
                <p className="text-xs text-slate-400 mt-1">আপনার উত্তরপত্র স্বয়ংক্রিয়ভাবে শিক্ষকের লাইভ পোর্টালে জমা হয়েছে।</p>
              </div>

              <div className="bg-slate-950 p-4 rounded-2xl w-full border border-white/5 space-y-2">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>পরীক্ষার্থীর নাম:</span>
                  <strong className="text-white">{studentName}</strong>
                </div>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>রোল নম্বর:</span>
                  <strong className="text-white">{studentRoll}</strong>
                </div>
                <div className="flex justify-between items-center text-xs text-slate-400 pt-1.5 border-t border-white/5">
                  <span>প্রাপ্ত স্কোর:</span>
                  <strong className="text-lg text-teal-400 font-mono font-black">
                    {studentScore} / {activeQuestions.filter(q => q.options && q.options.length > 0).length || activeQuestions.length}
                  </strong>
                </div>
                {isExamContainsWritten && (
                  <div className="text-[10px] text-amber-300 font-semibold text-center mt-1">
                    * আপনার লিখিত উত্তরসমূহ শিক্ষক মহোদয় খাতা মূল্যায়নের পর চূড়ান্ত স্কোর পাবেন।
                  </div>
                )}
              </div>

              <div className="flex gap-2.5 w-full pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsExamSubmitted(false);
                    setIsExamStarted(true);
                    setSelectedAnswers({});
                    setCurrentQuestionIdx(0);
                  }}
                  className="flex-1 py-2.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  আবার চেষ্টা করুন
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScannedExam(null);
                    setScannedSubject(null);
                    setScannedClass(null);
                    setScannedPaperId(null);
                    setIsExamSubmitted(false);
                  }}
                  className="flex-1 py-2.5 bg-white/10 hover:bg-white/20 text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>
          )}

        </div>
      )}

      {/* 2. MAIN ACTIVE TAB CONTAINER */}
      
      {/* TAB A: QUIZZES LIST */}
      {activeTab === "list" && (
        <div className="space-y-5">
          {/* Active exams grids */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {quizzes.map((quiz, idx) => (
              <div key={quiz.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-4 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[9px] bg-slate-100 font-bold px-2 py-0.5 rounded text-slate-600">
                      {quiz.classLevel}
                    </span>
                    <span className={`text-[8px] font-bold px-2 py-0.5 rounded ${
                      quiz.status === "active" 
                        ? "bg-emerald-100 text-emerald-800" 
                        : quiz.status === "completed" 
                        ? "bg-slate-150 text-slate-600" 
                        : "bg-amber-100 text-amber-800"
                    }`}>
                      {quiz.status === "active" ? "সচল আছে" : quiz.status === "completed" ? "সমাপ্ত" : "ড্রাফট"}
                    </span>
                  </div>

                  <h3 className="text-xs font-extrabold text-slate-800 leading-normal line-clamp-2">
                    {quiz.title}
                  </h3>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2 text-[10px] text-slate-500 font-sans">
                  <div className="flex justify-between">
                    <span>বিষয়:</span>
                    <strong className="text-slate-700">{quiz.subject}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>প্রশ্ন সংখ্যা:</span>
                    <strong className="text-teal-600">{quiz.totalQuestions} টি MCQ</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>পরীক্ষার সময়:</span>
                    <strong className="text-slate-700">{quiz.durationMinutes} মিনিট</strong>
                  </div>
                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-[10px] font-semibold text-slate-500">ব্যাচ কোড:</span>
                      <div className="flex items-center gap-1">
                        <strong className="text-teal-700 font-mono text-[11px] tracking-wide">{quiz.batchCode}</strong>
                        <button
                          type="button"
                          onClick={() => copyTextValue(`batch-${quiz.id}`, quiz.batchCode)}
                          title="ব্যাচ কোড কপি করুন"
                          className="p-1 rounded hover:bg-white text-slate-500 hover:text-teal-700 cursor-pointer"
                        >
                          {copiedKey === `batch-${quiz.id}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>
                    <div className="flex justify-between items-center gap-2 pt-1 border-t border-slate-200/70">
                      <span className="text-[10px] font-semibold text-slate-500">সিকিউরিটি পিন:</span>
                      <div className="flex items-center gap-1">
                        <strong className="text-emerald-700 font-mono text-xs tracking-wider">{quiz.pinCode}</strong>
                        <button
                          type="button"
                          onClick={() => copyTextValue(`pin-${quiz.id}`, quiz.pinCode)}
                          title="পিন কপি করুন"
                          className="p-1 rounded hover:bg-white text-slate-500 hover:text-emerald-700 cursor-pointer"
                        >
                          {copiedKey === `pin-${quiz.id}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRegenerateQuizCreds(quiz.id)}
                          title="নতুন ব্যাচ কোড ও পিন জেনারেট করুন"
                          className="p-1 rounded hover:bg-white text-slate-500 hover:text-amber-600 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-3 flex gap-2">
                  <button
                    onClick={() => handleCopyLink(idx, quiz)}
                    className="flex-1 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-[10px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    {copiedIndex === idx ? "লিংক কপিড!" : "শেয়ার লিংক"}
                  </button>
                  <button
                    onClick={() => setActiveTab("live")}
                    className="px-2.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    সাবমিশন ({quiz.studentsSubmitted})
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-amber-50 border border-amber-150 p-4 rounded-xl flex items-start gap-3 text-amber-850">
            <AlertCircle className="w-4.5 h-4.5 shrink-0 text-amber-600 mt-0.5" />
            <p className="text-[11px] leading-relaxed font-sans">
              <strong>কিভাবে এটি কাজ করে:</strong> শিক্ষার্থীদের সাথে পরীক্ষার লিংক এবং ৪ ডিজিটের <strong>পিন কোড</strong> টি শেয়ার করুন। শিক্ষার্থীরা লিংকে ঢুকে নাম, রোল এবং পিন দিয়ে লগইন করলেই MCQ উত্তর দিতে পারবে এবং তাৎক্ষণিকভাবে আপনার ড্যাশবোর্ডে খাতা জমা হবে।
            </p>
          </div>
        </div>
      )}

      {/* TAB B: QUIZ CREATOR */}
      {activeTab === "create" && (
        <form onSubmit={handleCreateQuiz} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest border-b pb-2">অনলাইন পরীক্ষার বিবরণী</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">কুইজ/পরীক্ষার নাম <span className="text-rose-500">*</span></label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="উদা: বিজ্ঞান ১ম অধ্যায় মাসিক পরীক্ষা"
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50 font-sans font-medium"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">শ্রেণী</label>
              <select
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value)}
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50"
              >
                <option value="অষ্টম শ্রেণী">অষ্টম শ্রেণী</option>
                <option value="নবম শ্রেণী">নবম শ্রেণী</option>
                <option value="দশম শ্রেণী">দশম শ্রেণী</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">বিষয়</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">মোট এমসিকিউ (MCQ) সংখ্যা</label>
              <input
                type="number"
                min="5"
                max="50"
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(Number(e.target.value))}
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">সময়সীমা (মিনিট)</label>
              <input
                type="number"
                min="5"
                max="120"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50"
              />
            </div>
          </div>

          {/* স্বয়ংক্রিয় ব্যাচ কোড ও সিকিউরিটি পিন জেনারেটর */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-teal-50/80 to-emerald-50/70 border border-teal-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="text-xs font-extrabold text-slate-900">
                    স্বয়ংক্রিয় ব্যাচ কোড ও সিকিউরিটি পিন জেনারেটর
                  </h4>
                  <p className="text-[10px] text-slate-600">
                    নিরাপদ অনলাইন পরীক্ষার জন্য ইউনিক ব্যাচ কোড এবং পিন অটো-জেনারেট করুন।
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBatchCode(generateBatchCode("EXM"));
                  setPinCode(generateSecurityPin(pinLength));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold cursor-pointer transition"
              >
                <RefreshCw className="w-3.5 h-3.5" /> দুটোই নতুন করুন
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-white rounded-xl border border-teal-200/80 p-3 space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase">ব্যাচ কোড (Batch Code)</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={batchCode}
                    onChange={(e) => setBatchCode(e.target.value.toUpperCase())}
                    className="flex-1 font-mono font-extrabold text-sm tracking-wider text-teal-800 bg-teal-50/50 border border-teal-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-teal-500"
                  />
                  <button
                    type="button"
                    onClick={() => setBatchCode(generateBatchCode("EXM"))}
                    title="নতুন ব্যাচ কোড"
                    className="p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-teal-50 text-slate-600 hover:text-teal-700 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => copyTextValue("creator-batch", batchCode)}
                    title="ব্যাচ কোড কপি করুন"
                    className="p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-teal-50 text-slate-600 hover:text-teal-700 cursor-pointer"
                  >
                    {copiedKey === "creator-batch" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-emerald-200/80 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 uppercase">
                    <KeyRound className="w-3 h-3 text-emerald-600" /> সিকিউরিটি পিন (PIN)
                  </label>
                  <div className="inline-flex rounded-md border border-slate-200 overflow-hidden text-[10px] font-bold">
                    {([4, 6] as const).map((len) => (
                      <button
                        key={len}
                        type="button"
                        onClick={() => {
                          setPinLength(len);
                          setPinCode(generateSecurityPin(len));
                        }}
                        className={`px-2 py-0.5 cursor-pointer ${
                          pinLength === len ? "bg-emerald-600 text-white" : "bg-slate-50 text-slate-600"
                        }`}
                      >
                        {len} ডিজিট
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                    className="flex-1 font-mono font-extrabold text-sm tracking-[0.2em] text-emerald-800 bg-emerald-50/50 border border-emerald-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setPinCode(generateSecurityPin(pinLength))}
                    title="নতুন পিন"
                    className="p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => copyTextValue("creator-pin", pinCode)}
                    title="পিন কপি করুন"
                    className="p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 cursor-pointer"
                  >
                    {copiedKey === "creator-pin" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {formError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {formError}
            </div>
          )}

          <div className="flex gap-2 justify-end pt-2">
            <button
              type="submit"
              className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs transition-all cursor-pointer shadow-3xs"
            >
              পরীক্ষা চালু করুন
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("list")}
              className="px-4 py-1.5 bg-slate-105 hover:bg-slate-200 text-slate-600 rounded-xl text-xs transition-all cursor-pointer"
            >
              বাতিল
            </button>
          </div>
        </form>
      )}

      {/* TAB C: LIVE SUBMISSIONS VIEW */}
      {activeTab === "live" && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
          <div className="flex justify-between items-center border-b pb-2.5">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping"></span>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">রিয়েল-টাইম লাইভ উত্তরপত্র ট্র্যাকার ও খাতা মূল্যায়ন</h3>
            </div>
            <span className="text-[9px] bg-slate-150 text-slate-650 px-2 py-0.5 rounded font-bold flex items-center gap-1">
              <RefreshCw className="w-3 h-3 animate-spin text-teal-600" />
              অটো-আপডেট অন রয়েছে (প্রতি ৫ সে.)
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-150 rounded-xl">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-150 text-slate-500 font-bold font-sans">
                  <th className="py-2.5 px-4">রোল নম্বর</th>
                  <th className="py-2.5 px-4">পরীক্ষার্থীর নাম</th>
                  <th className="py-2.5 px-4">পরীক্ষা/প্রশ্নপত্র</th>
                  <th className="py-2.5 px-4 text-center">টাইপ</th>
                  <th className="py-2.5 px-4 text-center">প্রাপ্ত মার্কস</th>
                  <th className="py-2.5 px-4 text-center">অবস্থা (Status)</th>
                  <th className="py-2.5 px-4 text-center">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans font-medium text-slate-700 bg-white">
                {liveSubmissions.map((sub, idx) => (
                  <tr 
                    key={sub.id || idx} 
                    onClick={() => setSelectedSubmission(sub)}
                    className="hover:bg-teal-50/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-bold text-teal-900">{sub.roll}</td>
                    <td className="py-3 px-4 font-bold text-slate-800">{sub.studentName}</td>
                    <td className="py-3 px-4 font-bold text-slate-650 truncate max-w-[180px]">{sub.examName || "অনলাইন কুইজ"}</td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        sub.containsWritten ? "bg-amber-100 text-amber-800" : "bg-teal-100 text-teal-800"
                      }`}>
                        {sub.containsWritten ? "লিখিত + MCQ" : "শুধু MCQ"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-black text-slate-800">
                      {sub.score} / {sub.maxScore || 15}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full font-bold text-[9px] ${
                        sub.status === "Passed" 
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-150" 
                          : sub.status === "Pending"
                          ? "bg-amber-50 text-amber-800 border border-amber-150"
                          : "bg-rose-50 text-rose-800 border border-rose-150"
                      }`}>
                        {sub.status === "Passed" ? "পাস" : sub.status === "Pending" ? "মূল্যায়ন অপেক্ষমাণ" : "অকৃতকার্য"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedSubmission(sub);
                        }}
                        className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-700 rounded-lg text-[10px] font-black transition-all"
                      >
                        {sub.containsWritten && !sub.gradedByTeacher ? "মূল্যায়ন করুন (Grade)" : "খাতা দেখুন (View)"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl flex items-start gap-3 text-slate-600">
            <Info className="w-4.5 h-4.5 shrink-0 text-teal-600 mt-0.5" />
            <p className="text-[11px] leading-relaxed font-sans">
              <strong>খাতা মূল্যায়ন নির্দেশিকা:</strong> শিক্ষার্থীরা QR কোড স্ক্যান করে পরীক্ষায় অংশগ্রহণ করার সাথে সাথে তাদের উত্তরপত্র এখানে যুক্ত হবে। লিখিত বা সৃজনশীল প্রশ্ন সম্বলিত পরীক্ষার ক্ষেত্রে আপনি শিক্ষার্থীর নামের ওপর ক্লিক করে তাদের খাতা দেখতে পারবেন এবং লিখিত প্রশ্নের প্রাপ্ত নম্বর ম্যানুয়ালি মূল্যায়ন করতে পারবেন।
            </p>
          </div>
        </div>
      )}

      {/* Interactive Student Paper View & Grading Modal */}
      {selectedSubmission && (() => {
        const sub = selectedSubmission;
        
        // Lookup questions for this specific submission
        const getSubmissionQuestions = (s: any) => {
          if (s.paperId) {
            const savedHistory = localStorage.getItem("qp_history");
            if (savedHistory) {
              try {
                const historyList = JSON.parse(savedHistory);
                const matchedItem = historyList.find((item: any) => item.id === s.paperId || (item.paper && item.paper.id === s.paperId));
                if (matchedItem && matchedItem.paper) {
                  const qList: any[] = [];
                  matchedItem.paper.sections.forEach((sec: any) => {
                    sec.questions.forEach((q: any) => {
                      qList.push({ ...q, sectionTitle: sec.sectionTitle });
                    });
                  });
                  if (qList.length > 0) return qList;
                }
              } catch (e) {
                console.error("Error lookup in getSubmissionQuestions:", e);
              }
            }
          }
          return getMockQuestions(s.subject || "বিজ্ঞান");
        };

        const subQuestions = getSubmissionQuestions(sub);

        // State for manual teacher grading
        return (
          <TeacherGradingModal 
            submission={sub}
            questions={subQuestions}
            onClose={() => setSelectedSubmission(null)}
            onSaveGrading={(updatedSubmission: any) => {
              const updatedList = liveSubmissions.map(item => item.id === updatedSubmission.id ? updatedSubmission : item);
              saveSubmissionsToStorage(updatedList);
              setSelectedSubmission(null);
            }}
          />
        );
      })()}
    </div>
  );
}

// Separate component for clean state management inside the grading modal
function TeacherGradingModal({ submission, questions, onClose, onSaveGrading }: { submission: any, questions: any[], onClose: () => void, onSaveGrading: (updated: any) => void }) {
  // Store assigned marks for each written/creative question index
  const [assignedMarks, setAssignedMarks] = useState<Record<number, any>>(() => {
    const marks: Record<number, any> = {};
    questions.forEach((q, idx) => {
      const isMcq = !!(q.options && q.options.length > 0);
      if (!isMcq) {
        if (q.subQuestions && q.subQuestions.length > 0) {
          marks[idx] = {};
          q.subQuestions.forEach((sq: any, sqIdx: number) => {
            marks[idx][sqIdx] = submission.selectedAnswers[idx]?.[sqIdx] ? (sq.marks || 1) : 0;
          });
        } else {
          marks[idx] = submission.selectedAnswers[idx] ? (q.marks || 5) : 0;
        }
      }
    });
    return marks;
  });

  const handleSave = () => {
    let totalScore = 0;
    let totalMaxScore = 0;

    questions.forEach((q, idx) => {
      const isMcq = !!(q.options && q.options.length > 0);
      if (isMcq) {
        totalMaxScore += 1;
        // Check if correct
        const studentAns = submission.selectedAnswers[idx];
        if (studentAns !== undefined) {
          if (studentAns === q.correctIndex) {
            totalScore += 1;
          } else if (q.answer) {
            const selectedText = q.options[studentAns];
            const correctAnsStr = q.answer.trim();
            const cleanAnswer = correctAnsStr.replace(/[()]/g, "").trim();
            const optionPrefix = selectedText.split(/[)/.]/)[0].trim();
            if (
              selectedText.toLowerCase().includes(correctAnsStr.toLowerCase()) || 
              correctAnsStr.toLowerCase().includes(optionPrefix.toLowerCase()) ||
              optionPrefix.toLowerCase() === cleanAnswer.toLowerCase()
            ) {
              totalScore += 1;
            }
          }
        }
      } else {
        if (q.subQuestions && q.subQuestions.length > 0) {
          q.subQuestions.forEach((sq: any, sqIdx: number) => {
            totalMaxScore += (sq.marks || 1);
            totalScore += Number(assignedMarks[idx]?.[sqIdx] || 0);
          });
        } else {
          totalMaxScore += (q.marks || 5);
          totalScore += Number(assignedMarks[idx] || 0);
        }
      }
    });

    const updated = {
      ...submission,
      score: totalScore,
      maxScore: totalMaxScore,
      gradedByTeacher: true,
      status: (totalScore / totalMaxScore) >= 0.4 ? "Passed" : "Failed"
    };

    onSaveGrading(updated);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-hidden flex flex-col shadow-2xl border border-slate-150">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-150 bg-slate-50 flex justify-between items-center">
          <div>
            <span className="text-[9px] bg-teal-100 text-teal-800 font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">
              খাতা মূল্যায়ন ও উত্তরপত্র ভিউ
            </span>
            <h3 className="text-sm font-black text-slate-800 mt-1">
              {submission.studentName} (রোল: {submission.roll}) - এর উত্তরপত্র
            </h3>
            <p className="text-[10px] text-slate-500 font-sans mt-0.5">
              পরীক্ষা: {submission.examName} | বিষয়: {submission.subject} ({submission.classLevel})
            </p>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200 hover:bg-slate-300 flex items-center justify-center text-slate-600 font-bold text-sm cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {questions.map((q, idx) => {
            const isMcq = !!(q.options && q.options.length > 0);
            const studentAns = submission.selectedAnswers[idx];

            return (
              <div key={idx} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3">
                {/* Question meta */}
                <div className="flex justify-between items-start">
                  <span className="text-[10px] font-extrabold text-slate-400 font-sans uppercase">
                    প্রশ্ন {idx + 1} ({isMcq ? "MCQ" : "লিখিত"})
                  </span>
                  {q.sectionTitle && (
                    <span className="text-[9px] bg-slate-200 text-slate-600 font-bold px-1.5 py-0.5 rounded">
                      {q.sectionTitle}
                    </span>
                  )}
                </div>

                {/* Stimulus image if exists */}
                {q.image && (
                  <div className="max-w-xs rounded-lg overflow-hidden border bg-white">
                    <img 
                      src={q.image} 
                      alt="Question Stimulus" 
                      className="w-full h-auto object-contain max-h-32"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}

                {/* Question text */}
                <h4 className="text-xs font-black text-slate-800 leading-relaxed">
                  {q.text}
                </h4>

                {/* Question content */}
                {isMcq ? (
                  /* MCQ answer evaluation */
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2 text-[11px] font-sans">
                      <div className="bg-slate-100 p-2 rounded-xl">
                        <span className="text-slate-500 font-bold block mb-1">শিক্ষার্থীর উত্তর:</span>
                        {studentAns !== undefined ? (
                          <strong className="text-slate-800">{q.options[studentAns]}</strong>
                        ) : (
                          <strong className="text-rose-600 italic">কোনো উত্তর দেয়নি</strong>
                        )}
                      </div>
                      <div className="bg-emerald-50 p-2 rounded-xl border border-emerald-100">
                        <span className="text-emerald-600 font-bold block mb-1">সঠিক উত্তর:</span>
                        <strong className="text-emerald-800">{q.answer || q.options[q.correctIndex] || "নির্দিষ্ট নেই"}</strong>
                      </div>
                    </div>
                    {studentAns !== undefined && (
                      <div className="flex items-center gap-1.5 text-[10px] font-extrabold">
                        {studentAns === q.correctIndex ? (
                          <span className="text-emerald-600 flex items-center gap-0.5">
                            <Check className="w-3.5 h-3.5" /> সঠিক উত্তর (প্রাপ্ত নম্বর: ১)
                          </span>
                        ) : (
                          <span className="text-rose-600">
                            ✕ ভুল উত্তর (প্রাপ্ত নম্বর: ০)
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ) : q.subQuestions && q.subQuestions.length > 0 ? (
                  /* Creative question evaluation */
                  <div className="space-y-3.5">
                    {q.subQuestions.map((sq: any, sqIdx: number) => {
                      const subLetters = ["ক", "খ", "গ", "ঘ"];
                      const letter = subLetters[sqIdx] || (sqIdx + 1).toString();
                      const studentResponse = studentAns?.[sqIdx];

                      return (
                        <div key={sqIdx} className="pl-3 border-l-2 border-teal-200 space-y-1.5">
                          <div className="flex justify-between text-[11px] font-bold text-slate-700">
                            <span>{letter}) {sq.text}</span>
                            <span className="text-[10px] text-slate-400 font-sans">সর্বোচ্চ মান: {sq.marks || 1}</span>
                          </div>
                          
                          <div className="p-2.5 bg-slate-100 rounded-xl text-xs text-slate-800 whitespace-pre-line leading-relaxed italic font-sans font-medium">
                            {studentResponse ? studentResponse : <span className="text-slate-400">উত্তর দেয়নি</span>}
                          </div>

                          {/* grading input */}
                          <div className="flex items-center gap-2 pt-1 font-sans">
                            <span className="text-[10px] font-bold text-slate-500 uppercase">প্রাপ্ত নম্বর:</span>
                            <input 
                              type="number"
                              min="0"
                              max={sq.marks || 1}
                              value={assignedMarks[idx]?.[sqIdx] ?? 0}
                              onChange={(e) => {
                                const val = Math.min(Number(sq.marks || 1), Math.max(0, Number(e.target.value)));
                                setAssignedMarks(prev => ({
                                  ...prev,
                                  [idx]: {
                                    ...prev[idx],
                                    [sqIdx]: val
                                  }
                                }));
                              }}
                              className="w-16 px-2 py-0.5 border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 font-bold"
                            />
                            <span className="text-[10px] text-slate-400">/ {sq.marks || 1}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* Normal written evaluation */
                  <div className="space-y-3 font-sans">
                    <div className="p-3 bg-slate-100 rounded-xl text-xs text-slate-800 whitespace-pre-line leading-relaxed italic font-medium">
                      {studentAns ? studentAns : <span className="text-slate-400">কোনো উত্তর দেয়নি</span>}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-[10px] font-bold text-slate-500 uppercase">প্রাপ্ত নম্বর:</span>
                      <input 
                        type="number"
                        min="0"
                        max={q.marks || 5}
                        value={assignedMarks[idx] ?? 0}
                        onChange={(e) => {
                          const val = Math.min(Number(q.marks || 5), Math.max(0, Number(e.target.value)));
                          setAssignedMarks(prev => ({
                            ...prev,
                            [idx]: val
                          }));
                        }}
                        className="w-16 px-2 py-0.5 border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 font-bold"
                      />
                      <span className="text-[10px] text-slate-400">/ {q.marks || 5}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-slate-150 bg-slate-50 flex justify-end gap-3">
          <button 
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold cursor-pointer transition-all"
          >
            বাতিল
          </button>
          <button 
            onClick={handleSave}
            className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-black cursor-pointer transition-all shadow-md shadow-teal-200"
          >
            মূল্যায়ন সংরক্ষণ করুন
          </button>
        </div>

      </div>
    </div>
  );
}
