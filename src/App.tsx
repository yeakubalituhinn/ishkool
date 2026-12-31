import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { FREE_ACCESS_MODE, DEMO_SCHOOL_NAME, requiresInstitutionLogin } from "./config/access";
import { 
  Sparkles, BookOpen, Clock, Printer, Download, HelpCircle, ArrowLeft, CheckCircle2, AlertCircle, FileText, LayoutGrid, Award, Info,
  Crown, CreditCard, ChevronRight, Check, ShieldAlert, ShieldCheck, X, Menu, Phone, Mail, Clock as ClockIcon, Heart, Star, Send, Settings, SlidersHorizontal, LogIn, LogOut, Lock
} from "lucide-react";
import { GeneratorParams, QuestionPaper, SchoolProfile } from "./types";
import QuestionPaperConfig from "./components/QuestionPaperConfig";
import QuestionPaperPreview from "./components/QuestionPaperPreview";
import SubscriptionModal from "./components/SubscriptionModal";

// Import sidebar & modular views
import Sidebar, { SidebarTab } from "./components/Sidebar";
import DashboardView from "./components/DashboardView";
import TeacherDashboard from "./components/TeacherDashboard";
import OMRView from "./components/OMRView";
import StudentMgtView from "./components/StudentMgtView";
import OnlineExamView from "./components/OnlineExamView";
import TutorialView from "./components/TutorialView";
import QuestionBankView from "./components/QuestionBankView";
import MyGeneratedQuestionsView from "./components/MyGeneratedQuestionsView";
import MyInstitutionView from "./components/MyInstitutionView";
import MySubscriptionView from "./components/MySubscriptionView";
import ManualQuestionCreator from "./components/ManualQuestionCreator";
import QuestionPicker from "./components/QuestionPicker";
import PersonalDatabaseView from "./components/PersonalDatabaseView";
import SmartboardView from "./components/SmartboardView";
import CertificateMakerView from "./components/CertificateMakerView";
import BatchGeneratorSection from "./components/BatchGeneratorSection";
import AdminPanelView from "./components/AdminPanelView";
import OmrQuickSystemView from "./components/OmrQuickSystemView";
import OnlineExamPortalView from "./components/OnlineExamPortalView";
import TeacherAuthModal from "./components/TeacherAuthModal";
import SupportChatbotWidget from "./components/SupportChatbotWidget";
import IshkoolLogo from "./components/IshkoolLogo";
import QuestionStudioFlow from "./components/QuestionStudioFlow";
import SettingsPanelView from "./components/SettingsPanelView";
import PaperStudioBridge from "./components/PaperStudioBridge";
import { loadFontSettings, registerCustomFont } from "./utils/customFont";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import { auth, authFetch, logOut } from "./lib/firebase";

const DEFAULT_SCHOOL_NAME = "ইশকুল আদর্শ উচ্চ বিদ্যালয়";
const DEFAULT_SCHOOL_ADDRESS = "জগন্নাথপুর, সুনামগঞ্জ, সিলেট";

const DEFAULT_PARAMS: GeneratorParams = {
  schoolName: DEFAULT_SCHOOL_NAME,
  schoolAddress: DEFAULT_SCHOOL_ADDRESS,
  examName: "অর্ধ-বার্ষিক পরীক্ষা - ২০২৬",
  subject: "বিজ্ঞান",
  classLevel: "অষ্টম শ্রেণী",
  duration: "২ ঘণ্টা ৩০ মিনিট",
  totalMarks: 70,
  language: "Bangla",
  difficulty: "Medium",
  difficultyBreakdown: { easy: 40, medium: 40, hard: 20 },
  questionTypes: ["mcq", "cq"],
  topics: "অধ্যায় ১: প্রাণিজগতের শ্রেণিবিন্যাস, অধ্যায় ২: জীবের বৃদ্ধি ও বংশগতি",
  customInstructions: "১০টি বহুনির্বাচনী প্রশ্ন এবং ৬টি সৃজনশীল প্রশ্ন অন্তর্ভুক্ত করুন।",
  fontFamily: "default",
  numberOfMCQ: 10,
  numberOfCQ: 5
};

const LOADING_MESSAGES = [
  "কৃত্রিম বুদ্ধিমত্তা পাঠ্যক্রম বিশ্লেষণ করছে...",
  "আপনার সিলেবাস অনুযায়ী মানসম্মত সৃজনশীল উদ্দীপক তৈরি করা হচ্ছে...",
  "বহুনির্বাচনী প্রশ্নের সঠিক অপশনগুলো সাজানো হচ্ছে...",
  "মাধ্যমিক ও উচ্চ মাধ্যমিক শিক্ষা বোর্ডের প্রশ্নপত্রের মান অনুসরণ করা হচ্ছে...",
  "প্রশ্নপত্রের জন্য একটি নির্ভুল উত্তরপত্র (Answer Key) প্রস্তুত করা হচ্ছে...",
  "সবকিছু প্রস্তুত! মুহূর্তের মধ্যেই স্ক্রিনে চলে আসবে..."
];

export default function App() {
  // Navigation states
  const [currentTab, setCurrentTab] = useState<SidebarTab>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("exam_slug")) return "online_portal";
    if (params.get("payment") || window.location.pathname.replace(/\/+$/, "") === "/pricing") {
      return "subscription";
    }
    return "home";
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);
  const [selectedOmrTokenId, setSelectedOmrTokenId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      if (user) {
        authFetch("/api/auth/me")
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            setUserRole(typeof data?.user?.role === "string" ? data.user.role : null);
            const p = data?.user?.plan;
            if (p === "monthly" || p === "annual" || p === "school") {
              setSubscriptionPlan(p);
              if (data.user.classLimit) {
                setSubscriptionClassLimit(data.user.classLimit);
              }
            }
          })
          .catch((err) => {
            console.error("Failed to sync user profile:", err);
          });
      } else {
        setUserRole(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const isSchoolNameLocked = !authUser;
  const hasExamSlugParam = React.useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).has("exam_slug");
    } catch {
      return false;
    }
  }, []);
  const isCurrentTabLocked =
    !authUser &&
    requiresInstitutionLogin(currentTab) &&
    !(currentTab === "online_portal" && hasExamSlugParam);

  useEffect(() => {
    setParams((prev) => {
      const targetName = isSchoolNameLocked
        ? DEMO_SCHOOL_NAME
        : schoolProfile?.schoolName || DEFAULT_SCHOOL_NAME;
      if (prev.schoolName === targetName) return prev;
      return { ...prev, schoolName: targetName };
    });
    if (isSchoolNameLocked) {
      setPaper((prev) =>
        prev && prev.schoolName !== DEMO_SCHOOL_NAME
          ? { ...prev, schoolName: DEMO_SCHOOL_NAME }
          : prev
      );
      setRawPaper((prev) =>
        prev && prev.schoolName !== DEMO_SCHOOL_NAME
          ? { ...prev, schoolName: DEMO_SCHOOL_NAME }
          : prev
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSchoolNameLocked]);

  const handleSignIn = () => {
    setIsAuthModalOpen(true);
  };

  const handleSignOut = async () => {
    try {
      await logOut();
    } catch (err) {
      console.error("Sign-out failed:", err);
    }
  };

  // School Profile state
  const [schoolProfile, setSchoolProfile] = useState<SchoolProfile | null>(() => {
    const saved = localStorage.getItem("qp_school_profile");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  const [params, setParams] = useState<GeneratorParams>(() => {
    const savedProfileStr = localStorage.getItem("qp_school_profile");
    let initialProfile: SchoolProfile | null = null;
    if (savedProfileStr) {
      try {
        initialProfile = JSON.parse(savedProfileStr);
      } catch (e) {}
    }

    const saved = localStorage.getItem("qp_params");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (initialProfile) {
          parsed.schoolName = initialProfile.schoolName || parsed.schoolName;
          parsed.schoolAddress = initialProfile.schoolAddress || parsed.schoolAddress;
        }
        return parsed;
      } catch (e) {}
    }

    const baseParams = { ...DEFAULT_PARAMS };
    if (initialProfile) {
      baseParams.schoolName = initialProfile.schoolName || baseParams.schoolName;
      baseParams.schoolAddress = initialProfile.schoolAddress || DEFAULT_SCHOOL_ADDRESS;
    }
    return baseParams;
  });

  const [paper, setPaper] = useState<QuestionPaper | null>(null);
  const [rawPaper, setRawPaper] = useState<QuestionPaper | null>(null);
  const [isPicking, setIsPicking] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const openingPaperRef = React.useRef(false);

  // School Logo state (base64 encoded string)
  const [schoolLogo, setSchoolLogo] = useState<string | null>(
    () => localStorage.getItem("qp_school_logo") || null
  );
  const [generatorPreviewMode, setGeneratorPreviewMode] = useState<"studio" | "classic">("studio");
  const [showFullOverview, setShowFullOverview] = useState(false);

  // History State
  const [history, setHistory] = useState<Array<{
    id: string;
    timestamp: string;
    params: GeneratorParams;
    paper: QuestionPaper;
  }>>(() => {
    const saved = localStorage.getItem("qp_history");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  // Feedback View inline states
  const [feedbackRating, setFeedbackRating] = useState<number>(5);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  const handleProfileSave = (profile: SchoolProfile) => {
    setSchoolProfile(profile);
    localStorage.setItem("qp_school_profile", JSON.stringify(profile));
    
    // Automatically fill into generator params (respect guest lock)
    setParams(prev => ({
      ...prev,
      schoolName: isSchoolNameLocked ? DEMO_SCHOOL_NAME : profile.schoolName,
      schoolAddress: profile.schoolAddress
    }));
  };

  // Auto-save params state to local storage every 30 seconds and on page unload
  const paramsRef = React.useRef(params);
  useEffect(() => {
    paramsRef.current = params;
  }, [params]);

  // Register saved custom font / SutonnyMJ preferences globally on load
  useEffect(() => {
    registerCustomFont(loadFontSettings());
  }, []);

  useEffect(() => {
    const saveToLocalStorage = () => {
      try {
        localStorage.setItem("qp_params", JSON.stringify(paramsRef.current));
      } catch (e) {
        console.error("Failed to auto-save to localStorage:", e);
      }
    };

    const interval = setInterval(saveToLocalStorage, 30000); // 30 seconds

    const handleBeforeUnload = () => {
      saveToLocalStorage();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      clearInterval(interval);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);

  // Subscription & Limit States
  const [subscriptionPlan, setSubscriptionPlan] = useState<"free" | "monthly" | "annual" | "school">(
    () => (localStorage.getItem("sub_plan") as any) || "free"
  );
  const [subscriptionClassLimit, setSubscriptionClassLimit] = useState<string | undefined>(
    () => localStorage.getItem("sub_class_limit") || undefined
  );
  const [generationsUsed, setGenerationsUsed] = useState<number>(
    () => parseInt(localStorage.getItem("sub_generations_used") || "0")
  );
  const [isSubModalOpen, setIsSubModalOpen] = useState<boolean>(false);
  const [warningType, setWarningType] = useState<"limit_exhausted" | "class_mismatch" | null>(null);

  // Sync to local storage
  useEffect(() => {
    localStorage.setItem("sub_plan", subscriptionPlan);
    if (subscriptionClassLimit) {
      localStorage.setItem("sub_class_limit", subscriptionClassLimit);
    } else {
      localStorage.removeItem("sub_class_limit");
    }
  }, [subscriptionPlan, subscriptionClassLimit]);

  useEffect(() => {
    localStorage.setItem("sub_generations_used", generationsUsed.toString());
  }, [generationsUsed]);

  // Cycle through reassurance messages during loading
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isLoading) {
      interval = setInterval(() => {
        setLoadingMsgIdx((prev) => (prev + 1) % LOADING_MESSAGES.length);
      }, 3500);
    } else {
      setLoadingMsgIdx(0);
    }
    return () => clearInterval(interval);
  }, [isLoading]);

  // Upgrade Success callback
  const handleUpgradeSuccess = (plan: "free" | "monthly" | "annual" | "school", classLevel?: string) => {
    setSubscriptionPlan(plan);
    setSubscriptionClassLimit(classLevel);
    setGenerationsUsed(0); // reset or give fresh slate
    setWarningType(null);
  };

  // Handle generation call with subscription enforcement
  const handleGenerate = async () => {
    if (!FREE_ACCESS_MODE) {
      // 1. Enforce Free limits (max 3)
      if (subscriptionPlan === "free" && generationsUsed >= 3) {
        setWarningType("limit_exhausted");
        return;
      }

      // 2. Enforce Monthly class-specific subscription limits
      if (subscriptionPlan === "monthly" && subscriptionClassLimit) {
        const selectedClass = params.classLevel.trim().toLowerCase();
        const limitClass = subscriptionClassLimit.trim().toLowerCase();
        
        if (!selectedClass.includes(limitClass) && !limitClass.includes(selectedClass)) {
          setWarningType("class_mismatch");
          return;
        }
      }
    }

    setIsLoading(true);
    setError(null);
    setPaper(null);
    setRawPaper(null);
    setIsPicking(false);

    try {
      const requestParams = isSchoolNameLocked
        ? { ...params, schoolName: DEMO_SCHOOL_NAME }
        : params;
      const response = await fetch("/api/generate-questions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestParams),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "প্রশ্ন তৈরি করতে ব্যর্থ হয়েছে। দয়া করে আবার চেষ্টা করুন।");
      }

      const data: QuestionPaper = await response.json();
      if (isSchoolNameLocked) {
        data.schoolName = DEMO_SCHOOL_NAME;
      }
      if (params.schoolAddress) {
        data.schoolAddress = params.schoolAddress;
      }
      data.logoAlignment = params.logoAlignment || "center";
      data.schoolNameFontStyle = params.schoolNameFontStyle || "serif";
      data.academicYearPlacement = params.academicYearPlacement || "right";
      data.fontFamily = params.fontFamily || "default";
      
      setRawPaper(data);
      setIsPicking(true);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "সার্ভার সংযোগে ত্রুটি ঘটেছে। দয়া করে আপনার ইন্টারনেট সংযোগ বা এপিআই কী পরীক্ষা করুন।");
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmQuestions = (filteredPaper: QuestionPaper) => {
    const paperId = Date.now().toString();
    filteredPaper.id = paperId;
    if (isSchoolNameLocked) {
      filteredPaper.schoolName = DEMO_SCHOOL_NAME;
    }
    setPaper(filteredPaper);
    setIsPicking(false);

    // Increment generation count on success
    setGenerationsUsed(prev => prev + 1);

    // Save to History (limit to 10 items)
    const newHistoryItem = {
      id: paperId,
      timestamp: new Date().toISOString(),
      params: params,
      paper: filteredPaper
    };
    setHistory(prev => {
      const updated = [newHistoryItem, ...prev].slice(0, 10);
      localStorage.setItem("qp_history", JSON.stringify(updated));
      return updated;
    });
  };

  const handleCancelPicking = () => {
    setRawPaper(null);
    setIsPicking(false);
  };

  // Start fresh / Back to configuration
  const handleStartOver = () => {
    setPaper(null);
    setRawPaper(null);
    setIsPicking(false);
    setError(null);
  };

  // History / Logo helper handlers
  const handleSelectHistory = (selectedPaper: QuestionPaper) => {
    openingPaperRef.current = true;
    setPaper(
      isSchoolNameLocked
        ? { ...selectedPaper, schoolName: DEMO_SCHOOL_NAME }
        : selectedPaper
    );
    setRawPaper(null);
    setIsPicking(false);
    setError(null);
  };

  const handleTabChange = (tab: SidebarTab) => {
    if (
      !authUser &&
      requiresInstitutionLogin(tab) &&
      !(tab === "online_portal" && hasExamSlugParam)
    ) {
      setCurrentTab(tab);
      setIsAuthModalOpen(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (tab === "generator") {
      if (openingPaperRef.current) {
        openingPaperRef.current = false;
      } else {
        setPaper(null);
        setRawPaper(null);
        setIsPicking(false);
        setError(null);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    setCurrentTab(tab);
  };

  const handleDeleteHistory = (id: string) => {
    setHistory(prev => {
      const updated = prev.filter(item => item.id !== id);
      localStorage.setItem("qp_history", JSON.stringify(updated));
      return updated;
    });
  };

  const handleLogoChange = (base64: string | null) => {
    setSchoolLogo(base64);
    if (base64) {
      localStorage.setItem("qp_school_logo", base64);
    } else {
      localStorage.removeItem("qp_school_logo");
    }
  };

  const handleLoadParams = (loadedParams: Partial<GeneratorParams>) => {
    setParams(prev => ({
      ...prev,
      ...loadedParams,
      ...(isSchoolNameLocked ? { schoolName: DEMO_SCHOOL_NAME } : {}),
    }));
    openingPaperRef.current = false;
    setPaper(null);
    setRawPaper(null);
    setIsPicking(false);
    setError(null);
  };

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackSubmitted(true);
    setTimeout(() => {
      setFeedbackSubmitted(false);
      setFeedbackText("");
    }, 4000);
  };

  const handleBatchPaperGenerated = (paperParams: GeneratorParams, data: QuestionPaper) => {
    const finalPaper = isSchoolNameLocked ? { ...data, schoolName: DEMO_SCHOOL_NAME } : data;
    setGenerationsUsed(prev => prev + 1);
    const newHistoryItem = {
      id: Date.now().toString() + Math.random().toString(36).substring(2, 7),
      timestamp: new Date().toISOString(),
      params: paperParams,
      paper: finalPaper
    };
    setHistory(prev => {
      const updated = [newHistoryItem, ...prev].slice(0, 15);
      localStorage.setItem("qp_history", JSON.stringify(updated));
      return updated;
    });
  };

  const handleManualPaperCreated = (data: QuestionPaper) => {
    setGenerationsUsed(prev => prev + 1);
    const paperId = Date.now().toString() + Math.random().toString(36).substring(2, 7);
    data.id = paperId;
    if (isSchoolNameLocked) {
      data.schoolName = DEMO_SCHOOL_NAME;
    }
    openingPaperRef.current = true;
    setPaper(data);
    setRawPaper(null);
    setIsPicking(false);
    setError(null);
    const mockParams: GeneratorParams = {
      schoolName: data.schoolName,
      schoolAddress: data.schoolAddress || "",
      examName: data.examName,
      subject: data.subject,
      classLevel: data.classLevel,
      duration: data.duration,
      totalMarks: data.totalMarks,
      language: "Bangla",
      difficulty: "Medium",
      questionTypes: ["manual"],
      topics: "নিজে তৈরি করা প্রশ্নপত্র",
      customInstructions: "ম্যানুয়ালি প্রশ্ন টাইপ করে তৈরি করা হয়েছে।"
    };
    const newHistoryItem = {
      id: paperId,
      timestamp: new Date().toISOString(),
      params: mockParams,
      paper: data
    };
    setHistory(prev => {
      const updated = [newHistoryItem, ...prev].slice(0, 15);
      localStorage.setItem("qp_history", JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-sky-50/35 to-amber-50/20 flex flex-col lg:flex-row font-sans text-slate-900">
      
      {/* 1. PERSISTENT SIDEBAR NAVIGATION */}
      <Sidebar
        currentTab={currentTab}
        onTabChange={(tab) => {
          handleTabChange(tab);
          setIsSidebarOpen(false);
        }}
        schoolProfile={schoolProfile}
        schoolLogo={schoolLogo}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        authUser={authUser}
        userRole={userRole}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {/* 2. MAIN APP CONTENT CONTAINER */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0">
        
        {/* Responsive Glassmorphism Header Bar */}
        <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 shadow-xs px-3 sm:px-5 lg:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {/* Hamburger trigger menu for mobile viewports */}
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 lg:hidden cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                handleTabChange("home");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="lg:hidden cursor-pointer rounded-xl hover:opacity-90 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50"
              title="হোমপেইজে যান"
            >
              <IshkoolLogo size="sm" />
            </button>

            <button
              type="button"
              onClick={() => {
                handleTabChange("home");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="hidden lg:flex items-center gap-2 text-xs font-bold text-slate-700 hover:text-[#0c4a6e] font-sans cursor-pointer transition"
              title="হোমপেইজে যান"
            >
              <span>ইশকুল • স্মার্ট প্রশ্নব্যাংক ও OMR সিস্টেম</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {userRole === "ADMIN" && (
              <button
                type="button"
                onClick={() => setCurrentTab("admin_panel")}
                title="অ্যাডমিন কন্ট্রোল প্যানেল খুলুন"
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-all shrink-0 ${
                  currentTab === "admin_panel"
                    ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                    : "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-600 hover:text-white hover:border-amber-600"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">অ্যাডমিন প্যানেল</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleTabChange("settings")}
              title="প্রতিষ্ঠান ও ফন্ট সেটিংস"
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                currentTab === "settings"
                  ? "bg-[#0c4a6e] text-white border-[#0c4a6e] shadow-xs"
                  : "bg-white text-slate-700 border-slate-200 hover:border-[#0369a1]/40 hover:bg-sky-50/70"
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">সেটিংস</span>
            </button>

            {authUser ? (
              <div className="flex items-center gap-1.5 sm:gap-2.5 pl-1.5 sm:pl-2.5 border-l border-slate-200">
                <div className="flex items-center gap-2 min-w-0">
                  {authUser.photoURL ? (
                    <img
                      src={authUser.photoURL}
                      alt={authUser.displayName || authUser.email || "Teacher"}
                      className="w-8 h-8 rounded-full object-cover border border-[#0369a1]/50 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#0c4a6e] text-white font-bold text-xs flex items-center justify-center shrink-0">
                      {(authUser.displayName || authUser.email || "T").charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="hidden sm:block text-left leading-tight max-w-[160px]">
                    <div className="flex items-center gap-1.5">
                      <span className="block text-[11px] font-bold text-slate-800 truncate">
                        {authUser.displayName || schoolProfile?.teacherName || "শিক্ষক"}
                      </span>
                      {userRole === "ADMIN" && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-800 text-[8px] font-extrabold shrink-0 leading-none">
                          অ্যাডমিন
                        </span>
                      )}
                    </div>
                    {authUser.email && (
                      <span className="block text-[9px] text-slate-500 truncate">
                        {authUser.email}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="লগ আউট করুন"
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-xs font-bold transition cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">লগ আউট</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-1.5 sm:py-2 rounded-full bg-gradient-to-r from-[#0c4a6e] via-[#0369a1] to-[#0284c7] hover:from-[#0f2942] hover:via-[#0c4a6e] hover:to-[#0369a1] text-white text-xs sm:text-sm font-extrabold shadow-md shadow-[#0c4a6e]/25 hover:shadow-lg ring-1 ring-white/20 transition-all cursor-pointer shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="sm:hidden">লগইন</span>
                <span className="hidden sm:inline">লগইন / রেজিস্টার</span>
              </button>
            )}
          </div>
        </header>

        {/* Dynamic Route Screen Renderer */}
        <main
          className={`flex-1 p-3 sm:p-5 lg:p-6 pb-20 sm:pb-8 w-full mx-auto overflow-x-clip ${
            currentTab === "question_studio" ||
            currentTab === "certificate" ||
            (currentTab === "generator" && paper)
              ? "max-w-[1480px]"
              : "max-w-7xl"
          }`}
        >
          {isCurrentTabLocked ? (
            <div className="max-w-lg mx-auto my-8 bg-white rounded-3xl border border-slate-200 shadow-lg p-8 text-center space-y-5">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center shadow-md shadow-teal-600/25">
                <Lock className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-black text-slate-900">
                  প্রতিষ্ঠান প্রোফাইলে লগইন প্রয়োজন
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  অ্যাডমিন প্যানেল, ব্যবস্থাপনা (আমার তৈরি প্রশ্ন, অনলাইন পরীক্ষা, সনদপত্র, শিক্ষার্থী রিপোর্ট), প্রতিষ্ঠান সংক্রান্ত সেটিংস এবং OMR টুলগুলো ব্যবহার করতে আপনার প্রতিষ্ঠান প্রোফাইলে লগইন করুন।
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-sm font-extrabold shadow-md shadow-teal-600/25 transition cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>প্রতিষ্ঠান প্রোফাইলে লগইন করুন</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentTab("home")}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-sm font-bold transition cursor-pointer"
                >
                  হোমপেইজে ফিরে যান
                </button>
              </div>
            </div>
          ) : (
          <>
          {currentTab === "home" && (
            <DashboardView
              schoolProfile={schoolProfile}
              history={history}
              onTabChange={handleTabChange}
              onSelectHistory={handleSelectHistory}
              onBatchPaperGenerated={handleBatchPaperGenerated}
              authUser={authUser}
              onSignIn={handleSignIn}
            />
          )}

          {currentTab === "dashboard" && (
            authUser ? (
              <div className="space-y-6">
                <TeacherDashboard
                  teacherName={authUser.displayName || schoolProfile?.teacherName}
                  schoolProfile={schoolProfile}
                  schoolLogo={schoolLogo}
                  onLogoChange={handleLogoChange}
                  history={history}
                  onTabChange={handleTabChange}
                  onSelectHistory={handleSelectHistory}
                  authUser={authUser}
                  onSignOut={handleSignOut}
                />

                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setShowFullOverview((v) => !v)}
                    className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-teal-700 bg-white hover:bg-teal-50/60 border border-slate-200 px-4 py-2 rounded-full shadow-3xs transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                    <span>
                      {showFullOverview
                        ? "হোমপেইজ ও বিস্তারিত পরিসংখ্যান লুকান"
                        : "হোমপেইজ ও বিস্তারিত পরিসংখ্যান দেখুন"}
                    </span>
                  </button>
                </div>

                {showFullOverview && (
                  <DashboardView
                    schoolProfile={schoolProfile}
                    history={history}
                    onTabChange={handleTabChange}
                    onSelectHistory={handleSelectHistory}
                    onBatchPaperGenerated={handleBatchPaperGenerated}
                    authUser={authUser}
                    onSignIn={handleSignIn}
                  />
                )}
              </div>
            ) : (
              <DashboardView
                schoolProfile={schoolProfile}
                history={history}
                onTabChange={handleTabChange}
                onSelectHistory={handleSelectHistory}
                onBatchPaperGenerated={handleBatchPaperGenerated}
                authUser={authUser}
                onSignIn={handleSignIn}
              />
            )
          )}

          {currentTab === "generator" && (
            <div className="space-y-6">
              {/* Banner intro description - only visible in clean state */}
              {!paper && !isLoading && (
                <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 text-slate-800 relative overflow-hidden shadow-3xs">
                  <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-5 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-teal-500 via-transparent to-transparent"></div>
                  <div className="relative z-10 max-w-4xl space-y-4 text-left">
                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight font-sans">বোর্ড স্ট্যান্ডার্ড প্রশ্নপত্র জেনারেটর</h2>
                    <p className="text-xs sm:text-sm text-slate-500 leading-relaxed font-sans">
                      আপনার প্রতিষ্ঠানের নাম, শ্রেণি, বিষয় এবং পূর্ণমান নির্বাচন করুন। আমাদের শক্তিশালী কৃত্রিম বুদ্ধিমত্তা স্বয়ংক্রিয়ভাবে ষষ্ঠ, সপ্তম, অষ্টম, নবম ও দশম শ্রেণির প্রায় প্রতিটি বিষয়ের (বাংলা, ইংরেজি, গণিত, বিজ্ঞান, আইসিটি ইত্যাদি) জাতীয় শিক্ষাক্রম অনুযায়ী নির্ভুল সৃজনশীল ও বহুনির্বাচনী প্রশ্নপত্র এবং সম্পূর্ণ উত্তরপত্র (Answer Key) তৈরি করে দেবে!
                    </p>
                  </div>
                </div>
              )}

              {error && (
                <div className="bg-red-50 border border-red-150 p-4 rounded-2xl flex items-start gap-3 text-red-800 text-left">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
                  <div className="space-y-1">
                    <h4 className="font-bold text-xs">প্রশ্নপত্র জেনারেশনে ত্রুটি ঘটেছে</h4>
                    <p className="text-xs text-red-700 leading-relaxed">{error}</p>
                    <button 
                      onClick={handleGenerate}
                      className="mt-2 text-xs font-bold text-red-900 underline hover:text-red-950 cursor-pointer"
                    >
                      আবার চেষ্টা করুন
                    </button>
                  </div>
                </div>
              )}

              <AnimatePresence mode="wait">
                {/* STATE 1: LOADING MOTIVATIONAL SLIDES */}
                {isLoading && (
                  <motion.div
                    key="loading"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-white rounded-2xl border border-slate-200 p-8 text-center max-w-lg mx-auto shadow-sm space-y-6"
                  >
                    <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
                      <div className="absolute inset-0 rounded-full border-4 border-teal-100 border-t-teal-600 animate-spin"></div>
                      <Sparkles className="w-6 h-6 text-teal-600 animate-pulse" />
                    </div>

                    <div className="space-y-2.5">
                      <h3 className="text-sm font-bold text-slate-800">মানসম্মত কন্টেন্ট জেনারেট হচ্ছে...</h3>
                      <p className="text-xs text-slate-500 leading-relaxed font-sans min-h-[40px] px-4">
                        {LOADING_MESSAGES[loadingMsgIdx]}
                      </p>
                    </div>

                    <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
                      <div 
                        className="bg-teal-600 h-full rounded-full transition-all duration-500" 
                        style={{ width: `${((loadingMsgIdx + 1) / LOADING_MESSAGES.length) * 100}%` }}
                      ></div>
                    </div>
                  </motion.div>
                )}

                {/* STATE 2: ACTIVE QUESTION PREVIEW */}
                {!isLoading && !isPicking && paper && (
                  <motion.div
                    key="preview"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    className="space-y-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-3xs print:hidden">
                      <button
                        type="button"
                        onClick={handleStartOver}
                        className="flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-950 bg-slate-50 hover:bg-slate-100 px-3.5 py-1.5 rounded-xl border border-slate-200 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>নতুন প্রশ্ন তৈরি করুন</span>
                      </button>

                      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setGeneratorPreviewMode("studio")}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                            generatorPreviewMode === "studio"
                              ? "bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>প্রশ্ন স্টুডিও (পূর্ণ কাস্টমাইজেশন)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setGeneratorPreviewMode("classic")}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                            generatorPreviewMode === "classic"
                              ? "bg-slate-900 text-white shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>ক্লাসিক প্রিভিউ ও AI চিত্র</span>
                        </button>
                      </div>
                    </div>

                    {generatorPreviewMode === "studio" ? (
                      <PaperStudioBridge
                        paper={paper}
                        schoolLogo={schoolLogo}
                        defaultInstitute={
                          isSchoolNameLocked
                            ? DEMO_SCHOOL_NAME
                            : schoolProfile?.schoolName || DEFAULT_SCHOOL_NAME
                        }
                        defaultAddress={schoolProfile?.schoolAddress || DEFAULT_SCHOOL_ADDRESS}
                        onBackToEditor={handleStartOver}
                        isSchoolNameLocked={isSchoolNameLocked}
                        onUpdateSchoolInfo={(name, address) => {
                          if (isSchoolNameLocked) return;
                          const updated: SchoolProfile = {
                            schoolName: name,
                            schoolAddress: address,
                            teacherName: schoolProfile?.teacherName || "",
                          };
                          handleProfileSave(updated);
                        }}
                      />
                    ) : (
                      <QuestionPaperPreview
                        paper={paper}
                        setPaper={setPaper}
                        schoolLogo={schoolLogo}
                        onLogoChange={handleLogoChange}
                        isSchoolNameLocked={isSchoolNameLocked}
                      />
                    )}
                  </motion.div>
                )}

                {/* STATE 2.5: INTERACTIVE QUESTION PICKER */}
                {!isLoading && isPicking && rawPaper && (
                  <motion.div
                    key="picker"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                  >
                    <QuestionPicker
                      rawPaper={rawPaper}
                      onConfirm={handleConfirmQuestions}
                      onBack={handleCancelPicking}
                    />
                  </motion.div>
                )}

                {/* STATE 3: INPUT GENERATION PARAMS CONFIG */}
                {!isLoading && !isPicking && !paper && (
                  <motion.div
                    key="config"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    <QuestionPaperConfig
                      params={params}
                      setParams={setParams}
                      onGenerate={handleGenerate}
                      isLoading={isLoading}
                      isSchoolNameLocked={isSchoolNameLocked}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {currentTab === "question_studio" && (
            <QuestionStudioFlow
              defaultInstitute={
                isSchoolNameLocked
                  ? DEMO_SCHOOL_NAME
                  : schoolProfile?.schoolName || DEFAULT_SCHOOL_NAME
              }
              defaultAddress={schoolProfile?.schoolAddress || DEFAULT_SCHOOL_ADDRESS}
              schoolLogo={schoolLogo}
              isSchoolNameLocked={isSchoolNameLocked}
              userPlan={
                userRole === "ADMIN" || subscriptionPlan === "school"
                  ? "INSTITUTE"
                  : subscriptionPlan === "annual"
                  ? "PRO"
                  : subscriptionPlan === "monthly"
                  ? "STARTER"
                  : "FREE"
              }
              onOpenPricing={() => handleTabChange("subscription")}
              onUpdateSchoolInfo={(name, address) => {
                if (isSchoolNameLocked) return;
                const updated: SchoolProfile = {
                  schoolName: name,
                  schoolAddress: address,
                  teacherName: schoolProfile?.teacherName || "",
                };
                handleProfileSave(updated);
              }}
            />
          )}

          {currentTab === "question_builder" && (
            <BatchGeneratorSection
              schoolProfile={schoolProfile}
              onTabChange={handleTabChange}
              onSelectHistory={handleSelectHistory}
              onBatchPaperGenerated={handleBatchPaperGenerated}
              isSchoolNameLocked={isSchoolNameLocked}
            />
          )}

          {(currentTab === "admin_panel" ||
            currentTab === "ai_extractor" ||
            currentTab === "bulk_import" ||
            currentTab === "auto_seed") && (
            <AdminPanelView
              initialTab={
                currentTab === "ai_extractor"
                  ? "ai_extractor"
                  : currentTab === "bulk_import"
                  ? "bulk_import"
                  : currentTab === "auto_seed"
                  ? "auto_seed"
                  : "users"
              }
              userRole={userRole}
              schoolProfile={schoolProfile}
              schoolLogo={schoolLogo}
              authUser={authUser}
              onSignIn={handleSignIn}
              onUpdateSchoolInfo={(name, address) => {
                if (isSchoolNameLocked) return;
                const updated: SchoolProfile = {
                  schoolName: name,
                  schoolAddress: address,
                  teacherName: schoolProfile?.teacherName || "",
                };
                handleProfileSave(updated);
              }}
            />
          )}

          {currentTab === "manual_creator" && (
            <ManualQuestionCreator
              schoolProfile={schoolProfile}
              onPaperCreated={handleManualPaperCreated}
              onTabChange={handleTabChange}
              isSchoolNameLocked={isSchoolNameLocked}
            />
          )}

          {currentTab === "history" && (
            <MyGeneratedQuestionsView
              history={history}
              onSelectHistory={handleSelectHistory}
              onDeleteHistory={handleDeleteHistory}
              onTabChange={handleTabChange}
            />
          )}

          {currentTab === "institution" && (
            <MyInstitutionView
              schoolProfile={schoolProfile}
              onProfileSave={handleProfileSave}
              schoolLogo={schoolLogo}
              onLogoChange={handleLogoChange}
            />
          )}

          {currentTab === "settings" && (
            <SettingsPanelView
              schoolProfile={schoolProfile}
              onProfileSave={handleProfileSave}
              schoolLogo={schoolLogo}
              onLogoChange={handleLogoChange}
              defaultSchoolName={DEFAULT_SCHOOL_NAME}
              defaultSchoolAddress={DEFAULT_SCHOOL_ADDRESS}
            />
          )}

          {currentTab === "subscription" && (
            <MySubscriptionView
              currentPlan={subscriptionPlan}
              currentClassLimit={subscriptionClassLimit || "All Classes"}
              onUpgradeSuccess={handleUpgradeSuccess}
              authUser={authUser}
              schoolName={schoolProfile?.schoolName}
              onSignIn={handleSignIn}
            />
          )}

          {currentTab === "student_mgt" && <StudentMgtView />}

          {currentTab === "online_exam" && <OnlineExamView />}

          {currentTab === "online_portal" && (
            <OnlineExamPortalView authUser={authUser} onSignIn={handleSignIn} />
          )}

          {currentTab === "omr_tutorial" && (
            <OMRView
              mode="tutorial"
              schoolProfile={schoolProfile}
              creatorName={authUser?.displayName || authUser?.email?.split("@")[0] || "শিক্ষক"}
            />
          )}
          {currentTab === "omr_create" && (
            <OMRView
              mode="create"
              schoolProfile={schoolProfile}
              creatorName={authUser?.displayName || authUser?.email?.split("@")[0] || "শিক্ষক"}
            />
          )}
          {currentTab === "omr_quick" && <OmrQuickSystemView />}
          {currentTab === "omr_token" && (
            <OMRView
              mode="token"
              schoolProfile={schoolProfile}
              creatorName={authUser?.displayName || authUser?.email?.split("@")[0] || "শিক্ষক"}
              onScanToken={(tokenId) => {
                setSelectedOmrTokenId(tokenId);
                setCurrentTab("omr_eval");
              }}
            />
          )}
          {currentTab === "omr_eval" && (
            <OMRView
              mode="eval"
              schoolProfile={schoolProfile}
              creatorName={authUser?.displayName || authUser?.email?.split("@")[0] || "শিক্ষক"}
              selectedEvalTokenId={selectedOmrTokenId}
            />
          )}

          {currentTab === "tutorial" && <TutorialView />}

          {currentTab === "question_bank" && (
            <QuestionBankView
              onLoadParams={handleLoadParams}
              onTabChange={handleTabChange}
              authUser={authUser}
              userRole={userRole}
              onSignIn={handleSignIn}
            />
          )}


          {currentTab === "personal_db" && (
            <PersonalDatabaseView
              onLoadParams={handleLoadParams}
              onTabChange={handleTabChange}
            />
          )}

          {currentTab === "smartboard" && (
            <SmartboardView
              history={history}
              activePaper={paper}
            />
          )}

          {currentTab === "certificate" && (
            <CertificateMakerView
              schoolProfile={schoolProfile}
              schoolLogo={schoolLogo}
            />
          )}

          {/* TAB: FEEDBACK SYSTEM */}
          {currentTab === "feedback" && (
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-3xs max-w-xl mx-auto text-left space-y-6">
              <div className="border-b pb-3.5">
                <h2 className="text-lg font-black text-slate-800">শিক্ষক প্রতিক্রিয়া ও পরামর্শ ফর্ম</h2>
                <p className="text-xs text-slate-500 mt-0.5">আমাদের সেবার মান উন্নত করার জন্য আপনার মতামতটি আমাদের কাছে অত্যন্ত মূল্যবান।</p>
              </div>

              {feedbackSubmitted ? (
                <div className="p-6 bg-emerald-50 border border-emerald-150 rounded-2xl text-center space-y-3.5 animate-bounce">
                  <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center mx-auto text-emerald-800">
                    <Check className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-emerald-950">আপনার মূল্যবান প্রতিক্রিয়া জমা হয়েছে!</h3>
                    <p className="text-[10px] text-slate-500 font-sans mt-1">ইশকুল প্ল্যাটফর্ম ব্যবহারের রিভিউ প্রদানের জন্য আপনাকে আন্তরিক ধন্যবাদ।</p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleFeedbackSubmit} className="space-y-5">
                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold text-slate-500 uppercase">১. প্ল্যাটফর্ম রেটিং দিন</label>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setFeedbackRating(star)}
                          className="p-1 cursor-pointer transition-transform hover:scale-110"
                        >
                          <Star 
                            className={`w-7 h-7 ${
                              star <= feedbackRating 
                                ? "text-amber-400 fill-amber-400" 
                                : "text-slate-200"
                            }`} 
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-500 uppercase">২. আপনার পরামর্শ বা মতামত লিখুন</label>
                    <textarea
                      required
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                      rows={4}
                      placeholder="এখানে লিখুন..."
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50 font-sans font-medium"
                    ></textarea>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs py-2 px-4 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    মতামত সাবমিট করুন
                  </button>
                </form>
              )}
            </div>
          )}

          {/* TAB: CUSTOMER CONTACT */}
          {currentTab === "contact" && (
            <div className="space-y-6 text-left">
              <div>
                <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">সহায়তা ও যোগাযোগ কেন্দ্র</h2>
                <p className="text-xs text-slate-500 mt-0.5">যেকোনো টেকনিক্যাল সমস্যা, প্যাকেজ বা পেমেন্ট সংক্রান্ত জটিলতায় সরাসরি যোগাযোগ করুন।</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                
                {/* Helpline 1 */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-3.5">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[9px] bg-emerald-50 text-emerald-800 font-extrabold px-2 py-0.5 rounded-full inline-block">Active Support</span>
                    <h3 className="text-xs font-black text-slate-800">ফোন হেল্পলাইন (Helpline)</h3>
                    <a href="tel:+8801400109310" className="text-sm font-black text-teal-950 font-sans hover:text-teal-600 transition-colors inline-block">০১৪০০ ১০৯৩১০</a>
                  </div>
                  <p className="text-[10px] text-slate-400 font-sans">শনিবার থেকে বৃহস্পতিবার, সকাল ৯:০০ টা থেকে রাত ৯:০০ টা পর্যন্ত খোলা থাকে।</p>
                </div>

                {/* Helpline 2 */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-3.5">
                  <div className="w-10 h-10 rounded-xl bg-pink-50 border border-pink-150 text-pink-600 flex items-center justify-center">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[9px] bg-slate-100 text-slate-650 font-extrabold px-2 py-0.5 rounded-full inline-block">Email Support</span>
                    <h3 className="text-xs font-black text-slate-800">ইমেইল ঠিকানা</h3>
                    <a href="mailto:ishkooladmin@gmail.com" className="text-xs font-black text-pink-900 font-sans hover:text-teal-600 transition-colors inline-block">ishkooladmin@gmail.com</a>
                  </div>
                  <p className="text-[10px] text-slate-400 font-sans">যেকোনো সময় ইমেইল পাঠান। সাধারণত ৩-৪ ঘণ্টার মধ্যে উত্তর প্রদান করা হয়।</p>
                </div>

                {/* Support Hours / Live AI Chatbot Card */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setIsChatbotOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setIsChatbotOpen(true);
                    }
                  }}
                  className="bg-white p-5 rounded-2xl border border-teal-200 hover:border-teal-400 shadow-3xs hover:shadow-md space-y-3.5 cursor-pointer transition-all group"
                >
                  <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-150 text-amber-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <ClockIcon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[9px] bg-teal-50 text-teal-800 font-extrabold px-2 py-0.5 rounded-full inline-block">২৪/৭ লাইভ AI সাপোর্ট</span>
                    <h3 className="text-xs font-black text-slate-800">অফিসিয়াল সেবা সময়</h3>
                    <p className="text-xs font-black text-teal-700 font-sans">২৪/৭ কাস্টমার চ্যাটবট সক্রিয়</p>
                  </div>
                  <p className="text-[10px] text-slate-500 font-sans">নির্দিষ্ট প্রশ্নোত্তর বা সরাসরি AI সহায়তা পেতে এখানে ক্লিক করে চ্যাট শুরু করুন।</p>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-white bg-teal-600 group-hover:bg-teal-700 px-3 py-1.5 rounded-lg transition-colors">
                    AI চ্যাটবট চালু করুন →
                  </span>
                </div>

              </div>

              {/* Developer Team Dedication footer badge */}
              <div className="bg-teal-50/40 p-5 rounded-2xl border border-teal-100/50 text-center space-y-2 max-w-md mx-auto">
                <Heart className="w-5 h-5 text-rose-500 fill-rose-500 animate-pulse mx-auto" />
                <h4 className="text-xs font-bold text-slate-850">শিক্ষকদের সেবায় আমরা সর্বদা নিবেদিত</h4>
                <p className="text-[10px] text-slate-500 font-sans leading-relaxed">
                  ইশকুল বাংলাদেশ টিম দেশের শিক্ষা ব্যবস্থার আধুনিকায়ন ও শিক্ষকদের কষ্ট লাঘবে দিনরাত কাজ করে যাচ্ছে। আপনার যেকোনো যৌক্তিক পরামর্শ আমরা সাদরে গ্রহণ করব।
                </p>
              </div>
            </div>
          )}

          </>
          )}
        </main>

        {/* Dynamic Warning Limit modal container */}
        {!FREE_ACCESS_MODE && warningType && (
          <div className="fixed inset-0 z-50 overflow-y-auto font-sans flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" onClick={() => setWarningType(null)} />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl z-10 space-y-4 text-center text-left"
            >
              <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto border border-rose-100">
                <ShieldAlert className="w-6 h-6" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-slate-900">
                  {warningType === "limit_exhausted" ? "প্রশ্ন জেনারেশনের সীমা শেষ হয়েছে!" : "শ্রেণী প্যাকেজ অমিল!"}
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed font-sans">
                  {warningType === "limit_exhausted" 
                    ? "আপনার ফ্রি মেম্বারশিপের ৩টি প্রশ্নপত্র তৈরির ট্রায়াল সীমা শেষ হয়েছে। প্রশ্ন তৈরি অব্যাহত রাখতে যেকোনো মেয়াদের আনলিমিটেড প্যাকেজ ক্রয় করুন।" 
                    : `আপনি বর্তমানে শুধুমাত্র "${subscriptionClassLimit}" এর জন্য বেসিক মাসিক প্যাকেজ সাবস্ক্রাইব করেছেন। বর্তমানে আপনি "${params.classLevel}" এর প্রশ্ন তৈরি করার চেষ্টা করছেন।`
                  }
                </p>
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setWarningType(null);
                    setCurrentTab("subscription");
                  }}
                  className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer shadow-xs"
                >
                  <Crown className="w-4 h-4 fill-white/10" />
                  {warningType === "limit_exhausted" ? "প্রো প্যাকেজে উন্নীত করুন 👑" : "প্যাকেজ পরিবর্তন/আপগ্রেড করুন 👑"}
                </button>
                <button
                  type="button"
                  onClick={() => setWarningType(null)}
                  className="w-full py-2 px-4 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-all duration-150 cursor-pointer"
                >
                  বন্ধ করুন
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Subscription Modal Container */}
        <SubscriptionModal
          isOpen={isSubModalOpen}
          onClose={() => setIsSubModalOpen(false)}
          currentPlan={subscriptionPlan}
          currentClassLimit={subscriptionClassLimit}
          onUpgradeSuccess={handleUpgradeSuccess}
        />

        {/* Teacher Login / Signup Modal */}
        <TeacherAuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
        />

        {/* Clean minimalist footer */}
        <footer className="bg-white border-t border-slate-150 py-5 px-4 mt-auto print:hidden">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2 sm:gap-3 text-[11px] text-slate-400 font-sans text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="font-extrabold text-slate-500">১ ক্লিকে প্রশ্ন তৈরি (ইশকুল)</span>
              <span>&copy; ২০২৬ সর্বস্বত্ব সংরক্ষিত।</span>
            </div>
            <div>
              <span>দেশব্যাপী শিক্ষকদের জন্য তৈরি সবচেয়ে আধুনিক এআই ভিত্তিক একাডেমিক টুল কিট।</span>
            </div>
          </div>
        </footer>

        {/* 24/7 AI Support Chatbot Widget */}
        <SupportChatbotWidget isOpen={isChatbotOpen} onToggle={setIsChatbotOpen} />

      </div>
    </div>
  );
}
