import React from "react";
import { GeneratorParams, DifficultyBreakdown } from "../types";
import { PRESETS, PresetItem } from "../presets";
import { 
  Sparkles, BookOpen, Clock, Settings, FileText, Globe, ListCollapse, HelpCircle,
  Book, Check, Plus, Lock
} from "lucide-react";
import { CHAPTERS_DATA } from "../chaptersData";
import { DEMO_SCHOOL_NAME } from "../config/access";

interface QuestionPaperConfigProps {
  params: GeneratorParams;
  setParams: React.Dispatch<React.SetStateAction<GeneratorParams>>;
  onGenerate: () => void;
  isLoading: boolean;
  isSchoolNameLocked?: boolean;
}

export default function QuestionPaperConfig({
  params,
  setParams,
  onGenerate,
  isLoading,
  isSchoolNameLocked = false,
}: QuestionPaperConfigProps) {
  
  const [activeBookIndex, setActiveBookIndex] = React.useState<number>(0);
  const [saveStatus, setSaveStatus] = React.useState<"saved" | "saving">("saved");

  // State for smart auto-suggest chapters
  const [smartSuggestions, setSmartSuggestions] = React.useState<string[]>([]);
  const [isFetchingSuggestions, setIsFetchingSuggestions] = React.useState(false);
  const [fetchError, setFetchError] = React.useState<string | null>(null);

  // Manual suggestion fetch helper
  const triggerFetchSuggestions = React.useCallback(async (sub: string, cl: string, signal?: AbortSignal) => {
    if (!sub || !cl) {
      setSmartSuggestions([]);
      return;
    }
    setIsFetchingSuggestions(true);
    setFetchError(null);
    try {
      const response = await fetch("/api/suggest-chapters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: sub, classLevel: cl }),
        signal,
      });
      if (!response.ok) {
        throw new Error("Failed to fetch suggestions");
      }
      const data = await response.json();
      if (Array.isArray(data)) {
        setSmartSuggestions(data);
      }
    } catch (err: any) {
      if (err.name !== "AbortError") {
        console.error("Error fetching suggestions:", err);
        setFetchError("অধ্যায় সাজেশন লোড করা যায়নি");
      }
    } finally {
      setIsFetchingSuggestions(false);
    }
  }, []);

  // Fetch recommendations with a debounce when Subject or Class level changes
  React.useEffect(() => {
    const controller = new AbortController();
    const delayDebounce = setTimeout(() => {
      triggerFetchSuggestions(params.subject, params.classLevel, controller.signal);
    }, 800);

    return () => {
      controller.abort();
      clearTimeout(delayDebounce);
    };
  }, [params.subject, params.classLevel, triggerFetchSuggestions]);

  // Track auto-save changes every 30 seconds to prevent data loss
  const paramsRef = React.useRef(params);
  React.useEffect(() => {
    paramsRef.current = params;
  }, [params]);

  React.useEffect(() => {
    const interval = setInterval(() => {
      setSaveStatus("saving");
      try {
        localStorage.setItem("qp_params", JSON.stringify(paramsRef.current));
        setTimeout(() => {
          setSaveStatus("saved");
        }, 1500);
      } catch (err) {
        console.error("Failed to auto-save qp_params to localStorage:", err);
      }
    }, 30000); // 30 seconds
    return () => clearInterval(interval);
  }, []);

  // Auto-match active textbook helper when params change
  React.useEffect(() => {
    if (!params.classLevel && !params.subject) return;
    const cl = params.classLevel.toLowerCase();
    const sub = params.subject.toLowerCase();
    
    const index = CHAPTERS_DATA.findIndex((book) => {
      const bookClass = book.classLevel.toLowerCase();
      const bookSub = book.subject.toLowerCase();
      return (
        (cl && (bookClass.includes(cl) || cl.includes(bookClass))) &&
        (sub && (bookSub.includes(sub) || sub.includes(bookSub)))
      );
    });

    if (index !== -1) {
      setActiveBookIndex(index);
    }
  }, [params.classLevel, params.subject]);

  const handleChapterClick = (chapter: string) => {
    setParams((prev) => {
      const currentTopics = prev.topics 
        ? prev.topics.split(",").map(t => t.trim()).filter(Boolean) 
        : [];
      
      let newTopics: string[];
      if (currentTopics.includes(chapter)) {
        newTopics = currentTopics.filter(t => t !== chapter);
      } else {
        newTopics = [...currentTopics, chapter];
      }

      return {
        ...prev,
        topics: newTopics.join(", ")
      };
    });
  };

  const handleSelectAllChapters = () => {
    const book = CHAPTERS_DATA[activeBookIndex];
    setParams((prev) => {
      const currentTopics = prev.topics 
        ? prev.topics.split(",").map(t => t.trim()).filter(Boolean) 
        : [];
      
      const merged = Array.from(new Set([...currentTopics, ...book.chapters]));
      return {
        ...prev,
        topics: merged.join(", ")
      };
    });
  };

  const handleClearChapters = () => {
    setParams((prev) => ({
      ...prev,
      topics: ""
    }));
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    if (name === "schoolName" && isSchoolNameLocked) return;
    setParams((prev) => ({
      ...prev,
      [name]: name === "totalMarks" ? parseInt(value) || 0 : value,
    }));
  };

  const handleCheckboxChange = (type: string) => {
    setParams((prev) => {
      const currentTypes = [...prev.questionTypes];
      if (currentTypes.includes(type)) {
        // Must keep at least one
        if (currentTypes.length === 1) return prev;
        return {
          ...prev,
          questionTypes: currentTypes.filter((t) => t !== type),
        };
      } else {
        return {
          ...prev,
          questionTypes: [...currentTypes, type],
        };
      }
    });
  };

  const applyPreset = (preset: PresetItem) => {
    setParams({
      ...preset.params,
      schoolName: isSchoolNameLocked ? DEMO_SCHOOL_NAME : preset.params.schoolName,
      difficultyBreakdown:
        preset.params.difficultyBreakdown ||
        getBreakdownForDifficulty(preset.params.difficulty),
    });
  };

  const getBreakdownForDifficulty = (diff: GeneratorParams["difficulty"]): DifficultyBreakdown => {
    if (diff === "Easy") return { easy: 70, medium: 20, hard: 10 };
    if (diff === "Hard") return { easy: 20, medium: 30, hard: 50 };
    return { easy: 40, medium: 40, hard: 20 };
  };

  const currentBreakdown: DifficultyBreakdown =
    params.difficultyBreakdown || getBreakdownForDifficulty(params.difficulty);

  const deriveOverallDifficulty = (b: DifficultyBreakdown): GeneratorParams["difficulty"] => {
    if (b.easy >= 50 && b.easy >= b.hard + 20) return "Easy";
    if (b.hard >= 40 && b.hard > b.easy) return "Hard";
    return "Medium";
  };

  const handleBreakdownChange = (key: keyof DifficultyBreakdown, rawValue: number) => {
    const newVal = Math.max(0, Math.min(100, Math.round(rawValue)));
    const otherKeys = (["easy", "medium", "hard"] as const).filter((k) => k !== key);
    const [k1, k2] = otherKeys;
    const prev = currentBreakdown;
    const remaining = 100 - newVal;
    const otherSum = prev[k1] + prev[k2];

    let val1: number;
    let val2: number;
    if (otherSum === 0) {
      val1 = Math.round(remaining / 2);
      val2 = remaining - val1;
    } else {
      val1 = Math.round((prev[k1] / otherSum) * remaining);
      val2 = remaining - val1;
    }

    const updated: DifficultyBreakdown = {
      easy: 0,
      medium: 0,
      hard: 0,
      [key]: newVal,
      [k1]: val1,
      [k2]: val2,
    };

    setParams((p) => ({
      ...p,
      difficultyBreakdown: updated,
      difficulty: deriveOverallDifficulty(updated),
    }));
  };

  const breakdownPresets: { label: string; value: DifficultyBreakdown }[] = [
    { label: "সহজ (70/20/10)", value: { easy: 70, medium: 20, hard: 10 } },
    { label: "স্ট্যান্ডার্ড (40/40/20)", value: { easy: 40, medium: 40, hard: 20 } },
    { label: "ভারসাম্যপূর্ণ (30/50/20)", value: { easy: 30, medium: 50, hard: 20 } },
    { label: "কঠিন (20/30/50)", value: { easy: 20, medium: 30, hard: 50 } },
  ];

  const questionTypesList = [
    { id: "mcq", label: "বহুনির্বাচনী (MCQ)", desc: "৪টি অপশন ও ১টি সঠিক উত্তর সহ" },
    { id: "cq", label: "সৃজনশীল (Creative)", desc: "উদ্দীপক সহ ক, খ, গ, ঘ অংশের প্রশ্ন" },
    { id: "short", label: "সংক্ষিপ্ত প্রশ্ন (Short)", desc: "সংক্ষিপ্ত উত্তরের জ্ঞানমূলক প্রশ্ন" },
    { id: "broad", label: "রচনামূলক প্রশ্ন (Broad)", desc: "বিস্তারিত উত্তরের বর্ণনামূলক প্রশ্ন" },
    { id: "fillIn", label: "শূন্যস্থান পূরণ (Fill Blanks)", desc: "বাক্যের শূন্যস্থান পূরণ" },
    { id: "trueFalse", label: "সত্য-মিথ্যা (True/False)", desc: "বিবৃতির সত্যতা যাচাই" }
  ];

  return (
    <div className="space-y-8 font-sans">
      {/* 1-Click Quick Presets Grid */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 rounded-xl bg-teal-50 text-teal-600">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-850">১ ক্লিকে প্রশ্ন তৈরি (কুইক প্রিসেট)</h2>
            <p className="text-xs text-gray-500 font-sans">কোনো টাইপিং ছাড়াই নিচে যেকোনো একটি সিলেক্ট করুন এবং সরাসরি তৈরি করুন</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {PRESETS.map((preset) => {
            const isSelected = 
              params.subject === preset.params.subject && 
              params.classLevel === preset.params.classLevel &&
              params.totalMarks === preset.params.totalMarks;

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`p-4 rounded-xl text-left transition-all duration-200 border cursor-pointer hover:shadow-xs ${
                  isSelected 
                    ? "bg-teal-50/50 border-teal-500 ring-2 ring-teal-100" 
                    : "bg-slate-50/50 hover:bg-white border-slate-200"
                }`}
              >
                <div className="font-semibold text-sm text-gray-800 flex justify-between items-center">
                  <span>{preset.title}</span>
                  {isSelected && (
                    <span className="text-[10px] bg-teal-700 text-white font-bold px-1.5 py-0.5 rounded">সক্রিয়</span>
                  )}
                </div>
                <div className="text-xs text-gray-500 mt-1 line-clamp-2 leading-relaxed font-sans">
                  {preset.description}
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[10px] text-gray-400 font-mono">
                  <span>পূর্ণমান: {preset.params.totalMarks}</span>
                  <span>ভাষা: {preset.params.language === "Bangla" ? "বাংলা" : "English"}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Customized Form */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-teal-50 text-teal-600">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-850 font-sans">কাস্টম প্রশ্নপত্র কনফিগারেশন</h2>
              <p className="text-xs text-gray-500">আপনার ইচ্ছেমতো প্রশ্নপত্রের সকল তথ্য পরিবর্তন বা কাস্টমাইজ করুন</p>
            </div>
          </div>
          <div className={`shrink-0 flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-xl transition-all duration-300 font-bold border font-sans select-none ${
            saveStatus === "saving" 
              ? "bg-amber-50 text-amber-700 border-amber-150" 
              : "bg-emerald-50 text-emerald-700 border-emerald-150"
          }`}>
            {saveStatus === "saving" ? (
              <>
                <div className="w-3 h-3 border-2 border-amber-600 border-t-transparent rounded-full animate-spin"></div>
                <span>সংরক্ষণ হচ্ছে...</span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>প্রতি ৩০ সেকেন্ডে স্বয়ংক্রিয়ভাবে সংরক্ষিত (Auto-Saved every 30s)</span>
              </>
            )}
          </div>
        </div>

        <form onSubmit={(e) => e.preventDefault()} className="space-y-8">
          {/* ----------------- STEP 1: EXAM NAME & BASIC INFO ----------------- */}
          <div className="space-y-4 border-l-4 border-teal-500 pl-4">
            <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center text-xs">১</span>
              <span>পরীক্ষার নাম ও সাধারণ তথ্য (Exam Info)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">পরীক্ষার নাম</label>
                <input
                  type="text"
                  name="examName"
                  value={params.examName}
                  onChange={handleInputChange}
                  placeholder="উদা: ১ম সাময়িক পরীক্ষা - ২০২৬"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 bg-slate-50/50 font-bold"
                />
              </div>

              <div>
                <label className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-1.5">
                  <span>প্রতিষ্ঠানের নাম (স্কুল/কলেজ)</span>
                  {isSchoolNameLocked && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700">
                      <Lock className="w-3 h-3" /> লগইন ছাড়া এডিট করা যাবে না
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  name="schoolName"
                  value={isSchoolNameLocked ? DEMO_SCHOOL_NAME : params.schoolName}
                  readOnly={isSchoolNameLocked}
                  disabled={isSchoolNameLocked}
                  onChange={handleInputChange}
                  placeholder="উদা: মতিঝিল সরকারি বালিকা উচ্চ বিদ্যালয়"
                  className={`w-full px-3.5 py-2 border rounded-xl text-sm focus:outline-none ${
                    isSchoolNameLocked
                      ? "border-amber-200 bg-amber-50/50 text-slate-700 font-bold cursor-not-allowed"
                      : "border-slate-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 bg-slate-50/50"
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">প্রতিষ্ঠানের ঠিকানা / সাব-হেডার</label>
                <input
                  type="text"
                  name="schoolAddress"
                  value={params.schoolAddress || ""}
                  onChange={handleInputChange}
                  placeholder="উদা: মতিঝিল, ঢাকা-১০০০"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 bg-slate-50/50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">পূর্ণমান (Marks)</label>
                <input
                  type="number"
                  name="totalMarks"
                  value={params.totalMarks}
                  onChange={handleInputChange}
                  min="5"
                  max="200"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 bg-slate-50/50 font-mono font-bold text-slate-700"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {[30, 50, 70, 100].map((marks) => (
                    <button
                      key={marks}
                      type="button"
                      onClick={() => setParams(prev => ({ ...prev, totalMarks: marks }))}
                      className={`text-[10px] px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                        params.totalMarks === marks
                          ? "bg-teal-700 border-teal-600 text-white font-medium"
                          : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      {marks}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">সময় (Duration)</label>
                <input
                  type="text"
                  name="duration"
                  value={params.duration}
                  onChange={handleInputChange}
                  placeholder="উদা: ২ ঘণ্টা ৩০ মিনিট, 45 Mins"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 bg-slate-50/50"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {["১ ঘণ্টা", "১ ঘণ্টা ৩০ মিনিট", "২ ঘণ্টা", "২ ঘণ্টা ৩০ মিনিট", "৩ ঘণ্টা"].map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setParams(prev => ({ ...prev, duration: dur }))}
                      className={`text-[10px] px-1.5 py-0.5 rounded-md border transition-all cursor-pointer ${
                        params.duration === dur
                          ? "bg-teal-700 border-teal-600 text-white font-medium"
                          : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      {dur}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">প্রশ্নপত্রের ভাষা</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setParams((prev) => ({ ...prev, language: "Bangla" }))}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all duration-150 border cursor-pointer ${
                      params.language === "Bangla"
                        ? "bg-teal-600 border-teal-600 text-white shadow-xs"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    বাংলা (Bangla)
                  </button>
                  <button
                    type="button"
                    onClick={() => setParams((prev) => ({ ...prev, language: "English" }))}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all duration-150 border cursor-pointer ${
                      params.language === "English"
                        ? "bg-teal-600 border-teal-600 text-white shadow-xs"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">কঠিনতার স্তর</label>
                <div className="grid grid-cols-3 gap-1 bg-white p-1 rounded-xl border border-slate-200">
                  {(["Easy", "Medium", "Hard"] as const).map((diff) => {
                    const labelMap = { Easy: "সহজ", Medium: "মধ্যম", Hard: "কঠিন" };
                    return (
                      <button
                        key={diff}
                        type="button"
                        onClick={() =>
                          setParams((prev) => ({
                            ...prev,
                            difficulty: diff,
                            difficultyBreakdown: getBreakdownForDifficulty(diff),
                          }))
                        }
                        className={`py-1.5 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer text-center ${
                          params.difficulty === diff
                            ? "bg-teal-700 text-white shadow-3xs"
                            : "text-slate-600 hover:text-slate-800 hover:bg-slate-50"
                        }`}
                      >
                        {labelMap[diff]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Difficulty Percentage Breakdown Sliders */}
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-extrabold text-slate-800">
                    কঠিনতার শতকরা বণ্টন (Difficulty Breakdown)
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    স্লাইডার টেনে সহজ, মধ্যম ও কঠিন প্রশ্নের অনুপাত নির্ধারণ করুন — মোট সর্বদা ১০০% থাকবে
                  </p>
                </div>
                <span className="self-start sm:self-auto text-[11px] font-mono font-bold text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-lg">
                  মোট: {currentBreakdown.easy + currentBreakdown.medium + currentBreakdown.hard}%
                </span>
              </div>

              {/* Stacked Visual Bar */}
              <div className="h-3 w-full rounded-full overflow-hidden flex bg-slate-200 border border-slate-200">
                {currentBreakdown.easy > 0 && (
                  <div
                    style={{ width: `${currentBreakdown.easy}%` }}
                    className="h-full bg-emerald-500 transition-all duration-150"
                    title={`সহজ: ${currentBreakdown.easy}%`}
                  />
                )}
                {currentBreakdown.medium > 0 && (
                  <div
                    style={{ width: `${currentBreakdown.medium}%` }}
                    className="h-full bg-amber-500 transition-all duration-150"
                    title={`মধ্যম: ${currentBreakdown.medium}%`}
                  />
                )}
                {currentBreakdown.hard > 0 && (
                  <div
                    style={{ width: `${currentBreakdown.hard}%` }}
                    className="h-full bg-rose-500 transition-all duration-150"
                    title={`কঠিন: ${currentBreakdown.hard}%`}
                  />
                )}
              </div>

              {/* Three Percentage Sliders */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(
                  [
                    {
                      key: "easy",
                      label: "সহজ প্রশ্ন (Easy)",
                      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
                      dotClass: "bg-emerald-500",
                      accentClass: "accent-emerald-500",
                    },
                    {
                      key: "medium",
                      label: "মধ্যম প্রশ্ন (Medium)",
                      badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
                      dotClass: "bg-amber-500",
                      accentClass: "accent-amber-500",
                    },
                    {
                      key: "hard",
                      label: "কঠিন প্রশ্ন (Hard)",
                      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
                      dotClass: "bg-rose-500",
                      accentClass: "accent-rose-500",
                    },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <span className={`w-2.5 h-2.5 rounded-full ${item.dotClass}`} />
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={`text-xs font-mono font-extrabold px-2 py-0.5 rounded-md border ${item.badgeClass}`}
                      >
                        {currentBreakdown[item.key]}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={currentBreakdown[item.key]}
                      aria-label={item.label}
                      onChange={(e) =>
                        handleBreakdownChange(item.key, Number(e.target.value))
                      }
                      className={`w-full h-2 bg-slate-200 rounded-lg cursor-pointer ${item.accentClass}`}
                    />
                  </div>
                ))}
              </div>

              {/* Quick Percentage Presets */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] font-bold text-slate-500 mr-1">দ্রুত প্রিসেট:</span>
                {breakdownPresets.map((preset) => {
                  const isActive =
                    currentBreakdown.easy === preset.value.easy &&
                    currentBreakdown.medium === preset.value.medium &&
                    currentBreakdown.hard === preset.value.hard;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setParams((prev) => ({
                          ...prev,
                          difficultyBreakdown: preset.value,
                          difficulty: deriveOverallDifficulty(preset.value),
                        }))
                      }
                      className={`text-[10px] px-2.5 py-1 rounded-lg border font-bold transition-all cursor-pointer ${
                        isActive
                          ? "bg-teal-600 border-teal-600 text-white"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ----------------- STEP 2: CLASS LEVEL DROPDOWN ----------------- */}
          <div className="space-y-3 border-l-4 border-teal-500 pl-4">
            <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center text-xs">২</span>
              <span>শ্রেণি নির্বাচন করুন (Class Selection - Dropdown)</span>
            </h3>

            <div className="max-w-md">
              <select
                name="classLevel"
                value={params.classLevel}
                onChange={handleInputChange}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 bg-white font-bold text-slate-800 cursor-pointer shadow-3xs"
              >
                <option value="">শ্রেণি নির্বাচন করুন...</option>
                <option value="ষষ্ঠ শ্রেণী">ষষ্ঠ শ্রেণী (Class 6)</option>
                <option value="সপ্তম শ্রেণী">সপ্তম শ্রেণী (Class 7)</option>
                <option value="অষ্টম শ্রেণী">অষ্টম শ্রেণী (Class 8)</option>
                <option value="নবম শ্রেণী">নবম শ্রেণী (Class 9)</option>
                <option value="দশম শ্রেণী">দশম শ্রেণী (Class 10)</option>
                <option value="একাদশ শ্রেণী">একাদশ শ্রেণী (Class 11)</option>
                <option value="দ্বাদশ শ্রেণী">দ্বাদশ শ্রেণী (Class 12)</option>
                <option value="Class 5">Class 5</option>
              </select>

              <div className="flex flex-wrap gap-1 mt-2">
                {["ষষ্ঠ শ্রেণী", "সপ্তম শ্রেণী", "অষ্টম শ্রেণী", "নবম শ্রেণী", "দশম শ্রেণী"].map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setParams(prev => ({ ...prev, classLevel: cls }))}
                    className={`text-[10px] px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                      params.classLevel === cls
                        ? "bg-teal-600 border-teal-600 text-white font-bold"
                        : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
                    }`}
                  >
                    {cls}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ----------------- STEP 3: SUBJECT SELECTION ----------------- */}
          <div className="space-y-3 border-l-4 border-teal-500 pl-4">
            <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center text-xs">৩</span>
              <span>বিষয় নির্বাচন করুন (Subject Selection)</span>
            </h3>

            <div className="max-w-md">
              <input
                type="text"
                name="subject"
                value={params.subject}
                onChange={handleInputChange}
                placeholder="উদা: বিজ্ঞান, গণিত, বাংলা ১ম পত্র, English"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 bg-slate-50/50 font-bold text-slate-800"
              />

              <div className="flex flex-wrap gap-1.5 mt-2">
                {["বাংলা ১ম পত্র", "গণিত", "বিজ্ঞান", "তথ্য ও যোগাযোগ প্রযুক্তি", "বাংলাদেশ ও বিশ্বপরিчয়", "English"].map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setParams(prev => ({ ...prev, subject: sub }))}
                    className={`text-[10px] px-2 py-1 rounded-md border transition-all cursor-pointer ${
                      params.subject === sub
                        ? "bg-teal-600 border-teal-600 text-white font-bold"
                        : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
                    }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ----------------- STEP 4: CHAPTER SELECTION ----------------- */}
          <div className="space-y-4 border-l-4 border-teal-500 pl-4">
            <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center text-xs">৪</span>
              <span>সিলেবাস ও অধ্যায় নির্বাচন করুন (Chapter Selection - Tick Marks)</span>
            </h3>

            <div className="bg-slate-50/40 rounded-2xl p-5 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Book className="w-5 h-5 text-teal-600" />
                  <h4 className="text-xs font-black text-slate-800">পাঠ্যবইয়ের অধ্যায়ভিত্তিক সিলেবাস সহকারী</h4>
                </div>
                <span className="text-[10px] bg-teal-50 text-teal-700 font-bold px-2 py-0.5 rounded-full">স্মার্ট সিলেক্টর</span>
              </div>
              
              <p className="text-xs text-slate-500 leading-normal font-sans">
                প্রতিটি শ্রেণির পাঠ্যবইয়ের অধ্যায় অনুযায়ী সিলেবাস সাজাতে নিচে আপনার কাঙ্ক্ষিত বিষয় সিলেক্ট করুন এবং সরাসরি অধ্যায়গুলোতে টিক চিহ্ন দিন:
              </p>

              {/* Textbook tabs */}
              <div className="flex flex-wrap gap-1.5 pb-1">
                {CHAPTERS_DATA.map((book, index) => {
                  const isActive = activeBookIndex === index;
                  return (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setActiveBookIndex(index)}
                      className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer ${
                        isActive
                          ? "bg-teal-600 text-white shadow-xs"
                          : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {book.classLevel} - {book.subject}
                    </button>
                  );
                })}
              </div>

              {/* Selected textbook's chapters */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
                <div className="text-[10px] font-bold text-slate-400 mb-2.5 uppercase tracking-wider font-sans">
                  {CHAPTERS_DATA[activeBookIndex].classLevel} ({CHAPTERS_DATA[activeBookIndex].subject}) এর অধ্যায়সমূহ (টিক মার্ক দিয়ে সিলেক্ট করুন):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[160px] overflow-y-auto pr-1">
                  {CHAPTERS_DATA[activeBookIndex].chapters.map((chapter, cIdx) => {
                    const isSelected = params.topics.includes(chapter);
                    return (
                      <button
                        key={cIdx}
                        type="button"
                        onClick={() => handleChapterClick(chapter)}
                        className={`py-2 px-3 rounded-lg text-xs text-left transition-all duration-150 flex items-center justify-between gap-2 border cursor-pointer ${
                          isSelected
                            ? "bg-teal-50/60 border-teal-400 text-teal-900 font-bold shadow-3xs"
                            : "bg-slate-50/50 border-slate-100 text-slate-700 hover:bg-slate-100 hover:border-slate-200"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {/* Explicit Checkbox/Tick mark indicator */}
                          <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${
                            isSelected 
                              ? "bg-teal-600 border-teal-600 text-white" 
                              : "border-slate-350 bg-white"
                          }`}>
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <span className="line-clamp-1">{chapter}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick action buttons */}
              <div className="flex gap-3 text-xs pt-1">
                <button
                  type="button"
                  onClick={handleSelectAllChapters}
                  className="text-teal-600 font-bold hover:text-teal-700 hover:underline cursor-pointer"
                >
                  + সবগুলো অধ্যায় সিলেক্ট করুন
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={handleClearChapters}
                  className="text-rose-600 font-bold hover:text-rose-750 hover:underline cursor-pointer"
                >
                  × সিলেবাস খালি করুন
                </button>
              </div>

              {/* Text Area & Auto suggests */}
              <div className="grid grid-cols-1 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1">
                    <span>সিলেবাস / নির্বাচিত টপিকসমূহ (নিচে অটোমেটিক আপডেট হবে)</span>
                  </label>
                  <textarea
                    name="topics"
                    value={params.topics}
                    onChange={handleInputChange}
                    rows={2}
                    placeholder="অধ্যায় বা টপিক সিলেক্ট করলে এখানে স্বয়ংক্রিয়ভাবে তালিকা তৈরি হবে..."
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 bg-slate-50/50 leading-relaxed font-semibold text-slate-800"
                  />

                  {/* AI Auto-Suggest UI Container */}
                  <div className="mt-2 p-3 rounded-xl border border-teal-100 bg-teal-50/15 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-teal-700 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-teal-500 animate-pulse fill-teal-200" />
                        <span>সিলেবাস অধ্যায় সাজেশন (AI Auto-Suggest)</span>
                      </span>
                      
                      <div className="flex items-center gap-2">
                        {isFetchingSuggestions && (
                          <span className="text-[10px] text-teal-700 flex items-center gap-1">
                            <span className="w-2.5 h-2.5 border-2 border-teal-600 border-t-transparent rounded-full animate-spin"></span>
                            <span>সাজেশন লোড হচ্ছে...</span>
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={isFetchingSuggestions || !params.subject || !params.classLevel}
                          onClick={() => triggerFetchSuggestions(params.subject, params.classLevel)}
                          className="text-[10px] text-teal-600 hover:text-teal-800 font-bold transition-all disabled:opacity-50 cursor-pointer"
                        >
                          রিফ্রেশ করুন
                        </button>
                      </div>
                    </div>

                    {fetchError ? (
                      <div className="text-[11px] text-rose-500 font-medium">{fetchError}</div>
                    ) : smartSuggestions.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 max-h-[140px] overflow-y-auto pr-1">
                        {smartSuggestions.map((chapter, idx) => {
                          const isSelected = params.topics
                            .split(",")
                            .map((t) => t.trim())
                            .filter(Boolean)
                            .includes(chapter);
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handleChapterClick(chapter)}
                              className={`py-1 px-2.5 rounded-lg text-[10px] text-left transition-all duration-150 flex items-center gap-1.5 border cursor-pointer ${
                                isSelected
                                  ? "bg-teal-700 border-teal-600 text-white font-bold shadow-xs"
                                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300 shadow-2xs"
                              }`}
                            >
                              <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${
                                isSelected ? "bg-white text-teal-600" : "border-slate-300 bg-white"
                              }`}>
                                {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                              </div>
                              <span>{chapter}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 font-sans leading-normal">
                        {!params.subject || !params.classLevel 
                          ? "বিষয় এবং শ্রেণী সিলেক্ট করলে কৃত্রিম বুদ্ধিমত্তা স্বয়ংক্রিয়ভাবে অধ্যায় সাজেশন তৈরি করবে।" 
                          : "আপনার সিলেক্ট করা বিষয় ও শ্রেণীর জন্য কোনো অধ্যায় লোড করা যায়নি। রিফ্রেশ বাটনে ক্লিক করুন।"
                        }
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ----------------- STEP 5: QUESTION TYPE SELECTION ----------------- */}
          <div className="space-y-4 border-l-4 border-teal-500 pl-4">
            <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center text-xs">৫</span>
              <span>প্রশ্নের ধরন নির্ধারণ করুন (Question Type Selection - Tick Marks)</span>
            </h3>

            <div className="space-y-4">
              {/* Core Checkboxes list */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { id: "short", label: "সংক্ষিপ্ত প্রশ্ন (Short)", desc: "সংক্ষিপ্ত উত্তরের জ্ঞানমূলক প্রশ্ন" },
                  { id: "cq", label: "সৃজনশীল প্রশ্ন (Creative)", desc: "উদ্দীপক সহ ক, খ, গ, ঘ অংশের প্রশ্ন" },
                  { id: "mcq", label: "বহুনির্বাচনি প্রশ্ন (MCQ)", desc: "৪টি অপশন ও ১টি সঠিক উত্তর সহ" },
                  { id: "combined", label: "কম্বাইন্ড (সংক্ষিপ্ত, সৃজনশীল, বহুনির্বাচনি)", desc: "সংক্ষিপ্ত, সৃজনশীল ও MCQ সবগুলো একসাথে" }
                ].map((type) => {
                  let checked = false;
                  if (type.id === "combined") {
                    checked = params.questionTypes.includes("short") && params.questionTypes.includes("cq") && params.questionTypes.includes("mcq");
                  } else {
                    checked = params.questionTypes.includes(type.id);
                  }

                  const handleSelectType = () => {
                    if (type.id === "combined") {
                      if (checked) {
                        // Uncheck MCQ, CQ, and Short - must keep at least one
                        setParams(prev => {
                          const rem = prev.questionTypes.filter(t => t !== "mcq" && t !== "cq" && t !== "short");
                          return {
                            ...prev,
                            questionTypes: rem.length > 0 ? rem : ["mcq"]
                          };
                        });
                      } else {
                        // Check all three
                        setParams(prev => {
                          const current = new Set(prev.questionTypes);
                          current.add("mcq");
                          current.add("cq");
                          current.add("short");
                          return {
                            ...prev,
                            questionTypes: Array.from(current)
                          };
                        });
                      }
                    } else {
                      handleCheckboxChange(type.id);
                    }
                  };

                  return (
                    <div
                      key={type.id}
                      onClick={handleSelectType}
                      className={`p-4 rounded-xl border cursor-pointer transition-all duration-150 flex items-start gap-3.5 select-none ${
                        checked 
                          ? "bg-teal-50/50 border-teal-600 shadow-xs" 
                          : "bg-slate-50/30 hover:bg-slate-50 border-slate-200"
                      }`}
                    >
                      <div className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
                        checked 
                          ? "bg-teal-700 border-teal-600 text-white" 
                          : "border-slate-350 bg-white"
                      }`}>
                        {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                      <div className="text-left">
                        <div className="text-xs font-black text-slate-800 leading-tight">{type.label}</div>
                        <div className="text-[10px] text-slate-400 mt-1 leading-tight font-sans">{type.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Secondary Question Types choices (Optional) */}
              <div className="bg-slate-50/40 p-4 rounded-2xl border border-slate-150">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">অন্যান্য প্রশ্নের ধরনসমূহ (ঐচ্ছিক):</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: "broad", label: "রচনামূলক প্রশ্ন (Broad)", desc: "বিস্তারিত উত্তরের বর্ণনামূলক প্রশ্ন" },
                    { id: "fillIn", label: "শূন্যস্থান পূরণ (Fill Blanks)", desc: "বাক্যের শূন্যস্থান পূরণ" },
                    { id: "trueFalse", label: "সত্য-মিথ্যা (True/False)", desc: "বিবৃতির সত্যতা যাচাই" }
                  ].map((type) => {
                    const checked = params.questionTypes.includes(type.id);
                    return (
                      <div
                        key={type.id}
                        onClick={() => handleCheckboxChange(type.id)}
                        className={`p-3 rounded-xl border cursor-pointer transition-all duration-150 flex items-start gap-2.5 select-none ${
                          checked 
                            ? "bg-teal-50/30 border-teal-500" 
                            : "bg-white hover:bg-slate-50 border-slate-150"
                        }`}
                      >
                        <div className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center transition-all ${
                          checked 
                            ? "bg-teal-600 border-teal-600 text-white" 
                            : "border-slate-300 bg-white"
                        }`}>
                          {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </div>
                        <div className="text-left">
                          <div className="text-[11px] font-bold text-slate-750 leading-tight">{type.label}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Questions Count Customization */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl border border-teal-100 bg-teal-50/10">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5">
                    <span>বহুনির্বাচনী প্রশ্ন (MCQ) সংখ্যা</span>
                    <span className="text-[10px] text-teal-700 bg-teal-50 px-1.5 py-0.2 rounded font-mono font-bold">MCQ Count</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={params.numberOfMCQ ?? 10}
                    onChange={(e) => setParams(prev => ({ ...prev, numberOfMCQ: parseInt(e.target.value) || 0 }))}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 bg-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5">
                    <span>সৃজনশীল প্রশ্ন (CQ) সংখ্যা</span>
                    <span className="text-[10px] text-teal-700 bg-teal-50 px-1.5 py-0.2 rounded font-mono font-bold">CQ Count</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={params.numberOfCQ ?? 5}
                    onChange={(e) => setParams(prev => ({ ...prev, numberOfCQ: parseInt(e.target.value) || 0 }))}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 bg-white font-bold"
                  />
                </div>
              </div>

              {/* Custom Instructions */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1">
                  <span>বিশেষ নির্দেশনা (ঐচ্ছিক)</span>
                </label>
                <textarea
                  name="customInstructions"
                  value={params.customInstructions}
                  onChange={handleInputChange}
                  rows={2}
                  placeholder="যেমন: '১ম অধ্যায় থেকে একটু কঠিন প্রশ্ন দিন' অথবা '১০টি MCQ রাখুন'..."
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 bg-slate-50/50 leading-relaxed"
                />
              </div>
            </div>
          </div>

          {/* ----------------- STEP 6: HEADER CUSTOMIZATION ----------------- */}
          <div className="p-5 rounded-2xl border border-teal-100 bg-teal-50/10 space-y-4 text-left">
            <h3 className="text-xs font-bold text-teal-700 flex items-center gap-1.5 border-b border-teal-100/50 pb-2">
              <Settings className="w-4 h-4 text-teal-500" />
              <span>প্রশ্নের হেডার ও ফন্ট কাস্টমাইজেশন (Header & Font Template Options)</span>
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Logo Alignment */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">লোগো অ্যালাইনমেন্ট</label>
                <div className="grid grid-cols-3 gap-1 bg-white p-1 rounded-xl border border-slate-200">
                  {([
                    { value: "left", label: "বামে" },
                    { value: "center", label: "মাঝে" },
                    { value: "right", label: "ডানে" }
                  ] as const).map((opt) => {
                    const isSelected = (params.logoAlignment || "center") === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setParams(prev => ({ ...prev, logoAlignment: opt.value }))}
                        className={`py-1.5 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer text-center ${
                          isSelected 
                            ? "bg-teal-700 text-white shadow-3xs" 
                            : "text-slate-600 hover:text-slate-800 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* School Name Font Style */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">নামের ফন্ট স্টাইল</label>
                <div className="grid grid-cols-4 gap-1 bg-white p-1 rounded-xl border border-slate-200">
                  {([
                    { value: "serif", label: "সেরিফ" },
                    { value: "sans", label: "স্যান্স" },
                    { value: "mono", label: "মনো" },
                    { value: "italic", label: "ইটালিক" }
                  ] as const).map((opt) => {
                    const isSelected = (params.schoolNameFontStyle || "serif") === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setParams(prev => ({ ...prev, schoolNameFontStyle: opt.value }))}
                        className={`py-1.5 rounded-lg text-[11px] font-bold transition-all duration-150 cursor-pointer text-center ${
                          isSelected 
                            ? "bg-teal-700 text-white shadow-3xs" 
                            : "text-slate-600 hover:text-slate-800 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Academic Year Placement */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">শিক্ষাবর্ষের অবস্থান</label>
                <div className="grid grid-cols-4 gap-1 bg-white p-1 rounded-xl border border-slate-200">
                  {([
                    { value: "left", label: "বামে" },
                    { value: "right", label: "ডানে" },
                    { value: "top", label: "উপরে" },
                    { value: "none", label: "লুকান" }
                  ] as const).map((opt) => {
                    const isSelected = (params.academicYearPlacement || "right") === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setParams(prev => ({ ...prev, academicYearPlacement: opt.value }))}
                        className={`py-1.5 rounded-lg text-[11px] font-bold transition-all duration-150 cursor-pointer text-center ${
                          isSelected 
                            ? "bg-teal-700 text-white shadow-3xs" 
                            : "text-slate-600 hover:text-slate-800 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Question Paper Font Family Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1">
                  <span>প্রশ্নের ফন্ট ফ্যামিলি</span>
                  <span className="text-[9px] text-teal-700 bg-teal-50 px-1 py-0.2 rounded font-mono font-bold">Font</span>
                </label>
                <select
                  value={params.fontFamily || "default"}
                  onChange={(e) => setParams(prev => ({ ...prev, fontFamily: e.target.value as any }))}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 cursor-pointer"
                >
                  <option value="default">SolaimanLipi / Noto Sans (ডিফল্ট Unicode)</option>
                  <option value="sans">Hind Siliguri / Noto Sans (মডার্ন)</option>
                  <option value="serif">Noto Serif Bengali (ক্লাসিক সেরিফ)</option>
                  <option value="atma">Atma (Handwriting Style / আতমা)</option>
                  <option value="sutonnymj">SutonnyMJ (Bijoy ANSI — সতর্কতা)</option>
                  <option value="custom">কাস্টম ফন্ট (সেটিংস থেকে নির্ধারিত)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <div className="pt-4">
            <button
              type="button"
              disabled={isLoading}
              onClick={onGenerate}
              className="w-full bg-teal-600 hover:bg-teal-700 text-white font-extrabold py-4 px-6 rounded-2xl shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2 text-base cursor-pointer disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <div className="w-5 h-5 border-3 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>কৃত্রিম বুদ্ধিমত্তা প্রশ্ন তৈরি করছে... অনুগ্রহ করে অপেক্ষা করুন</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5 text-teal-300 fill-teal-200" />
                  <span>প্রশ্নপত্র ও উত্তরপত্র জেনারেট করুন (পরবর্তী ধাপে বাছাই করুন)</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
