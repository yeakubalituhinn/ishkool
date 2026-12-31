import React, { useState, useEffect } from "react";
import { 
  Plus, Trash2, ArrowUp, ArrowDown, Save, FileText, CheckCircle2, 
  Sparkles, HelpCircle, AlertCircle, Copy, Check, ChevronDown, ChevronUp, RefreshCw, Lock
} from "lucide-react";
import { QuestionPaper, PaperSection, Question, SubQuestion, SchoolProfile } from "../types";
import { SidebarTab } from "./Sidebar";
import { DEMO_SCHOOL_NAME } from "../config/access";

interface ManualQuestionCreatorProps {
  schoolProfile: SchoolProfile | null;
  onPaperCreated: (paper: QuestionPaper) => void;
  onTabChange: (tab: SidebarTab) => void;
  isSchoolNameLocked?: boolean;
}

export default function ManualQuestionCreator({
  schoolProfile,
  onPaperCreated,
  onTabChange,
  isSchoolNameLocked = false,
}: ManualQuestionCreatorProps) {
  // 1. Core Metadata States
  const [schoolName, setSchoolName] = useState(
    isSchoolNameLocked ? DEMO_SCHOOL_NAME : schoolProfile?.schoolName || "ইশকুল আদর্শ উচ্চ বিদ্যালয়"
  );
  const [schoolAddress, setSchoolAddress] = useState(schoolProfile?.schoolAddress || "জগন্নাথপুর, সুনামগঞ্জ, সিলেট");
  const [examName, setExamName] = useState("বার্ষিক পরীক্ষা - ২০২৬");
  const [classLevel, setClassLevel] = useState("অষ্টম শ্রেণী");
  const [subject, setSubject] = useState("বিজ্ঞান");
  const [duration, setDuration] = useState("২ ঘণ্টা ৩০ মিনিট");
  const [totalMarks, setTotalMarks] = useState(100);
  const [instructions, setInstructions] = useState<string[]>([
    "১. প্রতিটি প্রশ্নের মান ডান পাশে উল্লেখ করা হয়েছে।",
    "২. বহুনির্বাচনী প্রশ্নের ক্ষেত্রে সঠিক উত্তরের বৃত্তটি ভরাট করো।"
  ]);
  const [newInstruction, setNewInstruction] = useState("");

  // 2. Paper Sections and Questions
  const [sections, setSections] = useState<PaperSection[]>(() => {
    const saved = localStorage.getItem("qp_manual_sections");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // default sections
      }
    }
    return [
      {
        sectionTitle: "ক বিভাগ: বহুনির্বাচনী প্রশ্ন (MCQ)",
        sectionMarks: 40,
        questions: [
          {
            id: "q-1",
            number: "১",
            text: "উদ্ভিদের প্রধান প্রস্বেদন অঙ্গ কোনটি?",
            options: ["পত্ররন্ধ্র", "মূলরোম", "কাণ্ড", "ফুল"],
            answer: "পত্ররন্ধ্র",
            marks: 1
          },
          {
            id: "q-2",
            number: "২",
            text: "পানির হিমাঙ্ক কত ডিগ্রি সেলসিয়াস?",
            options: ["০ ডিগ্রি", "১০০ ডিগ্রি", "৫০ ডিগ্রি", "৪ ডিগ্রি"],
            answer: "০ ডিগ্রি",
            marks: 1
          }
        ]
      },
      {
        sectionTitle: "খ বিভাগ: সৃজনশীল প্রশ্ন (CQ)",
        sectionMarks: 60,
        questions: [
          {
            id: "q-3",
            number: "৩",
            text: "রহিম সাহেব তার ফসলি জমিতে অতিরিক্ত ইউরিয়া সার প্রয়োগ করায় মাটির গুণগত পরিবর্তন ঘটে। তার ছেলে তাকে সুষম সার ব্যবহারের পরামর্শ দিল।",
            marks: 10,
            subQuestions: [
              { mark: "ক", text: "সার কী?", marks: 1 },
              { mark: "খ", text: "ইউরিয়া সার জমিতে কেন ব্যবহার করা হয়?", marks: 2 },
              { mark: "গ", text: "রহিম সাহেবের জমিতে সারের প্রভাবে কী ধরনের পরিবর্তন ঘটেছিল তা ব্যাখ্যা করো।", marks: 3 },
              { mark: "ঘ", text: "রহিম সাহেবের ছেলের দেওয়া পরামর্শটির যৌক্তিকতা মূল্যায়ন করো।", marks: 4 }
            ]
          }
        ]
      }
    ];
  });

  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "idle">("idle");

  // Save progress automatically to local storage
  useEffect(() => {
    setSaveStatus("saving");
    const timer = setTimeout(() => {
      localStorage.setItem("qp_manual_sections", JSON.stringify(sections));
      localStorage.setItem("qp_manual_metadata", JSON.stringify({
        schoolName, schoolAddress, examName, classLevel, subject, duration, totalMarks, instructions
      }));
      setSaveStatus("saved");
    }, 600);
    return () => clearTimeout(timer);
  }, [sections, schoolName, schoolAddress, examName, classLevel, subject, duration, totalMarks, instructions]);

  // Load metadata from localStorage on mount
  useEffect(() => {
    const savedMeta = localStorage.getItem("qp_manual_metadata");
    if (savedMeta) {
      try {
        const meta = JSON.parse(savedMeta);
        if (!isSchoolNameLocked && meta.schoolName) setSchoolName(meta.schoolName);
        if (meta.schoolAddress) setSchoolAddress(meta.schoolAddress);
        if (meta.examName) setExamName(meta.examName);
        if (meta.classLevel) setClassLevel(meta.classLevel);
        if (meta.subject) setSubject(meta.subject);
        if (meta.duration) setDuration(meta.duration);
        if (meta.totalMarks) setTotalMarks(meta.totalMarks);
        if (meta.instructions) setInstructions(meta.instructions);
      } catch (e) {
        console.error("Error loading manual meta", e);
      }
    }
  }, [isSchoolNameLocked]);

  // Sync with profile changes and lock state
  useEffect(() => {
    if (isSchoolNameLocked) {
      setSchoolName(DEMO_SCHOOL_NAME);
    } else if (schoolProfile) {
      setSchoolName(schoolProfile.schoolName);
      setSchoolAddress(schoolProfile.schoolAddress);
    }
  }, [schoolProfile, isSchoolNameLocked]);

  // General Instructions Helper
  const addInstruction = () => {
    if (!newInstruction.trim()) return;
    setInstructions([...instructions, newInstruction.trim()]);
    setNewInstruction("");
  };

  const removeInstruction = (index: number) => {
    setInstructions(instructions.filter((_, i) => i !== index));
  };

  // Section Helpers
  const addSection = () => {
    const newSec: PaperSection = {
      sectionTitle: "নতুন বিভাগ: সৃজনশীল / সাধারণ প্রশ্ন",
      sectionMarks: 20,
      questions: []
    };
    setSections([...sections, newSec]);
  };

  const updateSectionTitle = (secIdx: number, title: string) => {
    const updated = [...sections];
    updated[secIdx].sectionTitle = title;
    setSections(updated);
  };

  const updateSectionMarks = (secIdx: number, marks: number) => {
    const updated = [...sections];
    updated[secIdx].sectionMarks = marks;
    setSections(updated);
  };

  const removeSection = (secIdx: number) => {
    if (confirm("আপনি কি এই সম্পূর্ণ বিভাগটি মুছে ফেলতে চান?")) {
      setSections(sections.filter((_, i) => i !== secIdx));
    }
  };

  const moveSection = (index: number, direction: "up" | "down") => {
    if (direction === "up" && index === 0) return;
    if (direction === "down" && index === sections.length - 1) return;
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    const updated = [...sections];
    const temp = updated[index];
    updated[index] = updated[targetIdx];
    updated[targetIdx] = temp;
    setSections(updated);
  };

  // Question Helpers
  const addQuestion = (secIdx: number, type: "mcq" | "cq" | "general") => {
    const defaultNumber = (sections[secIdx].questions.length + 1).toString();
    const convertedNumber = defaultNumber.replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[parseInt(d)]);

    let newQ: Question = {
      id: `q-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      number: convertedNumber,
      text: type === "mcq" 
        ? "একটি নতুন বহুনির্বাচনী প্রশ্নপত্র নমুনা লিখুন..." 
        : type === "cq" 
        ? "রহিম ও করিম দুই বন্ধু... (এখানে উদ্দীপক লিখুন)" 
        : "একটি নতুন সাধারণ সংক্ষিপ্ত/রচনামূলক প্রশ্ন লিখুন...",
    };

    if (type === "mcq") {
      newQ.options = ["অপশন ১", "অপশন ২", "অপশন ৩", "অপশন ৪"];
      newQ.answer = "অপশন ১";
      newQ.marks = 1;
    } else if (type === "cq") {
      newQ.marks = 10;
      newQ.subQuestions = [
        { mark: "ক", text: "জ্ঞানমূলক প্রশ্নের লেখা...", marks: 1 },
        { mark: "খ", text: "অনুধাবনমূলক প্রশ্নের লেখা...", marks: 2 },
        { mark: "গ", text: "প্রয়োগমূলক প্রশ্নের লেখা...", marks: 3 },
        { mark: "ঘ", text: "উচ্চতর দক্ষতামূলক প্রশ্নের লেখা...", marks: 4 }
      ];
    } else {
      newQ.marks = 5;
      newQ.answer = "আদর্শ উত্তর বা সমাধান চাবি...";
    }

    const updated = [...sections];
    updated[secIdx].questions.push(newQ);
    setSections(updated);
  };

  const updateQuestionText = (secIdx: number, qIdx: number, val: string) => {
    const updated = [...sections];
    updated[secIdx].questions[qIdx].text = val;
    setSections(updated);
  };

  const updateQuestionNumber = (secIdx: number, qIdx: number, val: string) => {
    const updated = [...sections];
    updated[secIdx].questions[qIdx].number = val;
    setSections(updated);
  };

  const updateQuestionMarks = (secIdx: number, qIdx: number, val: number) => {
    const updated = [...sections];
    updated[secIdx].questions[qIdx].marks = val;
    setSections(updated);
  };

  const removeQuestion = (secIdx: number, qIdx: number) => {
    const updated = [...sections];
    updated[secIdx].questions.splice(qIdx, 1);
    setSections(updated);
  };

  const moveQuestion = (secIdx: number, qIdx: number, direction: "up" | "down") => {
    if (direction === "up" && qIdx === 0) return;
    if (direction === "down" && qIdx === sections[secIdx].questions.length - 1) return;
    const targetIdx = direction === "up" ? qIdx - 1 : qIdx + 1;
    const updated = [...sections];
    const temp = updated[secIdx].questions[qIdx];
    updated[secIdx].questions[qIdx] = updated[secIdx].questions[targetIdx];
    updated[secIdx].questions[targetIdx] = temp;
    setSections(updated);
  };

  // MCQ Options Helpers
  const updateOptionText = (secIdx: number, qIdx: number, optIdx: number, val: string) => {
    const updated = [...sections];
    const options = updated[secIdx].questions[qIdx].options || [];
    const prevOptionName = options[optIdx];
    options[optIdx] = val;
    updated[secIdx].questions[qIdx].options = options;
    
    // update correct answer if it matched previous option name exactly
    if (updated[secIdx].questions[qIdx].answer === prevOptionName) {
      updated[secIdx].questions[qIdx].answer = val;
    }
    setSections(updated);
  };

  const setCorrectOption = (secIdx: number, qIdx: number, val: string) => {
    const updated = [...sections];
    updated[secIdx].questions[qIdx].answer = val;
    setSections(updated);
  };

  // Creative CQ SubQuestions Helpers
  const updateSubQuestionText = (secIdx: number, qIdx: number, subIdx: number, val: string) => {
    const updated = [...sections];
    const subQ = updated[secIdx].questions[qIdx].subQuestions;
    if (subQ && subQ[subIdx]) {
      subQ[subIdx].text = val;
    }
    setSections(updated);
  };

  const updateSubQuestionMarks = (secIdx: number, qIdx: number, subIdx: number, val: number) => {
    const updated = [...sections];
    const subQ = updated[secIdx].questions[qIdx].subQuestions;
    if (subQ && subQ[subIdx]) {
      subQ[subIdx].marks = val;
    }
    setSections(updated);
  };

  // Preset Template loader
  const loadPresetTemplate = (type: "mcq_only" | "cq_only" | "balanced") => {
    if (!confirm("টেমপ্লেট লোড করলে আপনার বর্তমান ড্রাফট করা প্রশ্নগুলোর পরিবর্তন মুছে যাবে। আপনি কি নিশ্চিত?")) {
      return;
    }

    if (type === "mcq_only") {
      setTotalMarks(50);
      setSections([
        {
          sectionTitle: "ক বিভাগ: বহুনির্বাচনী প্রশ্ন (MCQ)",
          sectionMarks: 50,
          questions: Array.from({ length: 10 }).map((_, i) => {
            const num = (i + 1).toString().replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[parseInt(d)]);
            return {
              id: `preset-mcq-${i}-${Date.now()}`,
              number: num,
              text: `বাংলা ব্যাকরণ বা বিজ্ঞানের প্রশ্ন নম্বর ${num} এখানে লিখুন...`,
              options: ["সঠিক উত্তর অপশন ক", "অপশন খ", "অপশন গ", "অপশন ঘ"],
              answer: "সঠিক উত্তর অপশন ক",
              marks: 1
            };
          })
        }
      ]);
    } else if (type === "cq_only") {
      setTotalMarks(70);
      setSections([
        {
          sectionTitle: "ক বিভাগ: সৃজনশীল প্রশ্ন (CQ)",
          sectionMarks: 70,
          questions: Array.from({ length: 4 }).map((_, i) => {
            const num = (i + 1).toString().replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[parseInt(d)]);
            return {
              id: `preset-cq-${i}-${Date.now()}`,
              number: num,
              text: `উদ্দীপক নম্বর ${num}: এখানে চার-পাঁচ লাইনের চমৎকার একটি সৃজনশীল উদ্দীপক গল্প বা তথ্যচিত্র উপস্থাপন করুন।`,
              marks: 10,
              subQuestions: [
                { mark: "ক", text: "জ্ঞানমূলক প্রশ্ন বা সংজ্ঞা লিখুন...", marks: 1 },
                { mark: "খ", text: "অনুধাবনমূলক প্রশ্ন বা ব্যাখ্যা লিখুন...", marks: 2 },
                { mark: "গ", text: "উদ্দীপকের আলোকে প্রয়োগমূলক প্রশ্ন লিখুন...", marks: 3 },
                { mark: "ঘ", text: "উদ্দীপক বিশ্লেষণ করে উচ্চতর দক্ষতামূলক সিদ্ধান্তমূলক প্রশ্ন লিখুন...", marks: 4 }
              ]
            };
          })
        }
      ]);
    } else {
      setTotalMarks(100);
      setSections([
        {
          sectionTitle: "ক বিভাগ: বহুনির্বাচনী প্রশ্ন (MCQ)",
          sectionMarks: 30,
          questions: Array.from({ length: 5 }).map((_, i) => {
            const num = (i + 1).toString().replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[parseInt(d)]);
            return {
              id: `preset-bal-mcq-${i}-${Date.now()}`,
              number: num,
              text: `বহুনির্বাচনী সাধারণ বহুপদী সমাপ্তিসূচক প্রশ্ন নম্বর ${num} এখানে টাইপ করুন?`,
              options: ["সঠিক উত্তর বিকল্প", "বিকল্প খ", "বিকল্প গ", "বিকল্প ঘ"],
              answer: "সঠিক উত্তর বিকল্প",
              marks: 1
            };
          })
        },
        {
          sectionTitle: "খ বিভাগ: সৃজনশীল প্রশ্ন (CQ)",
          sectionMarks: 70,
          questions: Array.from({ length: 3 }).map((_, i) => {
            const num = (i + 1).toString().replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[parseInt(d)]);
            return {
              id: `preset-bal-cq-${i}-${Date.now()}`,
              number: num,
              text: `উদ্দীপক নং ${num}: একটি দৃশ্যকল্প বা উদ্দীপক চিত্র এবং প্রাসঙ্গিক পরিমাপসমূহ এখানে বর্ণনা করুন।`,
              marks: 10,
              subQuestions: [
                { mark: "ক", text: "ক-এর প্রশ্নপত্র এখানে লিখুন।", marks: 1 },
                { mark: "খ", text: "খ-এর ব্যাখ্যামূলক প্রশ্ন লিখুন।", marks: 2 },
                { mark: "গ", text: "গ-এর প্রয়োগ বা গাণিতিক প্রশ্ন লিখুন।", marks: 3 },
                { mark: "ঘ", text: "ঘ-এর যৌক্তিক বা তুলনামূলক প্রশ্ন লিখুন।", marks: 4 }
              ]
            };
          })
        }
      ]);
    }
  };

  // Compile Paper & Generate Preview
  const handleCompileAndPreview = () => {
    if (!schoolName.trim()) {
      alert("অনুগ্রহ করে বিদ্যালয়ের নাম প্রদান করুন।");
      return;
    }
    if (sections.length === 0 || sections.every(s => s.questions.length === 0)) {
      alert("অনুগ্রহ করে অন্তত একটি প্রশ্ন যুক্ত করুন।");
      return;
    }

    const compiledPaper: QuestionPaper = {
      schoolName: isSchoolNameLocked ? DEMO_SCHOOL_NAME : schoolName,
      schoolAddress,
      examName,
      subject,
      classLevel,
      duration,
      totalMarks,
      instructions: instructions.filter(i => i.trim()),
      sections: sections.map(sec => ({
        ...sec,
        // Make sure Section marks sum correctly
        sectionMarks: sec.questions.reduce((sum, q) => {
          if (q.subQuestions) {
            return sum + q.subQuestions.reduce((subSum, sq) => subSum + (sq.marks || 0), 0);
          }
          return sum + (q.marks || 1);
        }, 0)
      }))
    };

    onPaperCreated(compiledPaper);
    onTabChange("generator");
  };

  return (
    <div className="space-y-6 text-left font-sans max-w-5xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200/80 shadow-3xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 bg-teal-50 border border-teal-100 text-teal-600 rounded-2xl">
            <FileText className="w-5.5 h-5.5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-850 tracking-tight">সরাসরি ম্যানুয়াল প্রশ্ন টাইপ ও ডিজাইন বোর্ড</h2>
            <p className="text-xs text-slate-500 font-medium">কোনো এআই জেনারেশন ছাড়া আপনি নিজেই সম্পূর্ণ প্রশ্নপত্র নিজে লিখে তৈরি করতে পারেন।</p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {saveStatus === "saving" ? (
            <span className="text-[10px] bg-amber-50 border border-amber-100 text-amber-700 font-bold px-2.5 py-1.5 rounded-xl flex items-center gap-1">
              <RefreshCw className="w-3 h-3 animate-spin" />
              সংরক্ষণ হচ্ছে...
            </span>
          ) : (
            <span className="text-[10px] bg-emerald-50 border border-emerald-100 text-emerald-700 font-bold px-2.5 py-1.5 rounded-xl flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              ড্রাফট অটো-সংরক্ষিত
            </span>
          )}
        </div>
      </div>

      {/* Preset Quick Loader Buttons */}
      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <span className="block text-xs font-black text-slate-700 uppercase tracking-wider">⚡ দ্রুত কাজ শুরু করতে ডেমো টেমপ্লেট লোড করুন:</span>
          <span className="text-[10px] text-slate-400 font-medium">নিচের যেকোনো একটি ডেমো সিলেক্ট করলে সহজে শুধু লেখা এডিট করে কাজ সম্পন্ন করতে পারবেন।</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => loadPresetTemplate("mcq_only")}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-[10px] font-bold rounded-xl text-slate-600 cursor-pointer shadow-3xs transition-colors"
          >
            MCQ প্রশ্নাবলি (৫০ মার্ক)
          </button>
          <button
            type="button"
            onClick={() => loadPresetTemplate("cq_only")}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-[10px] font-bold rounded-xl text-slate-600 cursor-pointer shadow-3xs transition-colors"
          >
            সৃজনশীল প্রশ্নাবলি (৭০ মার্ক)
          </button>
          <button
            type="button"
            onClick={() => loadPresetTemplate("balanced")}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-[10px] font-bold rounded-xl text-slate-600 cursor-pointer shadow-3xs transition-colors"
          >
            মিশ্রিত MCQ ও সৃজনশীল (১০০ মার্ক)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Metadata configurations (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
            <h3 className="text-xs font-black text-teal-700 uppercase tracking-widest border-b pb-2 flex items-center gap-1">
              <Sparkles className="w-4 h-4 text-teal-500" />
              <span>১. প্রশ্নপত্রের শিরোনাম ও তথ্য</span>
            </h3>

            <div className="space-y-3.5">
              <div>
                <label className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1">
                  <span>প্রতিষ্ঠানের নাম</span>
                  {isSchoolNameLocked && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700">
                      <Lock className="w-3 h-3" /> লগইন ছাড়া লকড
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  value={isSchoolNameLocked ? DEMO_SCHOOL_NAME : schoolName}
                  readOnly={isSchoolNameLocked}
                  disabled={isSchoolNameLocked}
                  onChange={(e) => {
                    if (isSchoolNameLocked) return;
                    setSchoolName(e.target.value);
                  }}
                  className={`w-full border text-xs font-bold px-3 py-2 rounded-xl focus:outline-teal-600 ${
                    isSchoolNameLocked
                      ? "bg-amber-50/50 border-amber-200 text-slate-700 cursor-not-allowed"
                      : "bg-slate-50/50 border-slate-200 focus:bg-white"
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">প্রতিষ্ঠানের ঠিকানা</label>
                <input
                  type="text"
                  value={schoolAddress}
                  onChange={(e) => setSchoolAddress(e.target.value)}
                  className="w-full bg-slate-50/50 border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl focus:outline-teal-600 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">পরীক্ষার নাম</label>
                  <input
                    type="text"
                    value={examName}
                    onChange={(e) => setExamName(e.target.value)}
                    className="w-full bg-slate-50/50 border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl focus:outline-teal-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">শ্রেণী</label>
                  <input
                    type="text"
                    value={classLevel}
                    onChange={(e) => setClassLevel(e.target.value)}
                    className="w-full bg-slate-50/50 border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl focus:outline-teal-600 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">বিষয়</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full bg-slate-50/50 border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl focus:outline-teal-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">পরীক্ষার সময়</label>
                  <input
                    type="text"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full bg-slate-50/50 border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl focus:outline-teal-600 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">মোট নম্বর</label>
                <input
                  type="number"
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(Number(e.target.value))}
                  className="w-full bg-slate-50/50 border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl focus:outline-teal-600 focus:bg-white"
                />
              </div>
            </div>
          </div>

          {/* Instructions editor */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
            <h3 className="text-xs font-black text-teal-700 uppercase tracking-widest border-b pb-2">২. সাধারণ নির্দেশনাবলী</h3>
            <div className="space-y-3">
              {instructions.map((inst, idx) => (
                <div key={idx} className="flex gap-2 items-start justify-between p-2 rounded-xl bg-slate-50 border border-slate-150">
                  <span className="text-[11px] font-bold text-slate-600 leading-normal">{inst}</span>
                  <button
                    type="button"
                    onClick={() => removeInstruction(idx)}
                    className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newInstruction}
                  onChange={(e) => setNewInstruction(e.target.value)}
                  placeholder="নতুন নির্দেশনা লিখুন..."
                  className="flex-1 bg-slate-5/50 border border-slate-200 text-xs px-3 py-2 rounded-xl focus:outline-teal-600"
                  onKeyDown={(e) => e.key === "Enter" && addInstruction()}
                />
                <button
                  type="button"
                  onClick={addInstruction}
                  className="px-3 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Interactive Builder area (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {sections.map((sec, secIdx) => {
            return (
              <div key={secIdx} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-3xs space-y-5 relative">
                {/* Section header controller */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-150">
                  <div className="flex-1 flex gap-2">
                    <input
                      type="text"
                      value={sec.sectionTitle}
                      onChange={(e) => updateSectionTitle(secIdx, e.target.value)}
                      placeholder="বিভাগের নাম (যেমন: ক বিভাগ: বহুনির্বাচনী প্রশ্ন)"
                      className="text-sm font-black text-slate-800 bg-transparent border-b border-slate-200 hover:border-teal-400 focus:border-teal-600 focus:outline-none py-0.5 w-full max-w-sm"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                      <button
                        type="button"
                        onClick={() => moveSection(secIdx, "up")}
                        disabled={secIdx === 0}
                        className="p-1 text-slate-500 hover:text-teal-600 disabled:opacity-30 cursor-pointer"
                        title="উপরে যান"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(secIdx, "down")}
                        disabled={secIdx === sections.length - 1}
                        className="p-1 text-slate-500 hover:text-teal-600 disabled:opacity-30 cursor-pointer"
                        title="নিচে যান"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeSection(secIdx)}
                      className="p-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-xl transition-all cursor-pointer"
                      title="বিভাগ মুছুন"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Questions render */}
                <div className="space-y-5">
                  {sec.questions.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 border border-dashed border-slate-200 rounded-xl">
                      <HelpCircle className="w-8 h-8 mx-auto opacity-35 mb-2 text-teal-500" />
                      <p className="text-xs font-bold text-slate-500">এই বিভাগে কোনো প্রশ্ন যুক্ত করা হয়নি</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">নিচের বোতামগুলো ব্যবহার করে বহুনির্বাচনী বা সৃজনশীল প্রশ্ন টাইপ করুন।</p>
                    </div>
                  ) : (
                    sec.questions.map((q, qIdx) => {
                      const isMCQ = q.options !== undefined;
                      const isCQ = q.subQuestions !== undefined;

                      return (
                        <div key={q.id} className="p-4 rounded-xl border border-slate-150 bg-slate-50/40 relative space-y-4 text-left hover:border-slate-300/80 transition-all">
                          {/* Q Top Bar */}
                          <div className="flex items-center justify-between border-b pb-2 border-slate-200/50">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-teal-600 font-sans">প্রশ্ন নং:</span>
                              <input
                                type="text"
                                value={q.number}
                                onChange={(e) => updateQuestionNumber(secIdx, qIdx, e.target.value)}
                                className="w-10 text-center text-xs font-black text-teal-700 bg-white border border-slate-200 rounded-lg py-1 focus:outline-teal-500"
                              />
                              <span className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md font-bold">
                                {isMCQ ? "বহুনির্বাচনী" : isCQ ? "সৃজনশীল" : "সাধারণ প্রশ্ন"}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {/* Reorder questions */}
                              <button
                                type="button"
                                onClick={() => moveQuestion(secIdx, qIdx, "up")}
                                disabled={qIdx === 0}
                                className="p-1 text-slate-400 hover:text-teal-600 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveQuestion(secIdx, qIdx, "down")}
                                disabled={qIdx === sec.questions.length - 1}
                                className="p-1 text-slate-400 hover:text-teal-600 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeQuestion(secIdx, qIdx)}
                                className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Q Body edit field */}
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 mb-1">
                              {isCQ ? "উদ্দীপক / দৃশ্যকল্প" : "প্রশ্ন বিবরণ"}
                            </label>
                            <textarea
                              rows={isCQ ? 3 : 2}
                              value={q.text}
                              onChange={(e) => updateQuestionText(secIdx, qIdx, e.target.value)}
                              className="w-full bg-white border border-slate-200 text-xs px-3 py-2 rounded-xl focus:outline-teal-600 text-slate-800 leading-relaxed font-bold"
                              placeholder={isCQ ? "সৃজনশীল উদ্দীপক গল্পটি এখানে লিখুন..." : "প্রশ্নপত্র বিবরণ..."}
                            />
                          </div>

                          {/* MCQ Specific: Options editor */}
                          {isMCQ && q.options && (
                            <div className="space-y-2">
                              <span className="block text-[10px] font-bold text-slate-550">বিকল্প উত্তরসমূহ (ক, খ, গ, ঘ) এবং সঠিক উত্তর নির্ধারণ:</span>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {q.options.map((opt, optIdx) => {
                                  const letters = ["ক", "খ", "গ", "ঘ"];
                                  const isCorrect = q.answer === opt;
                                  return (
                                    <div key={optIdx} className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setCorrectOption(secIdx, qIdx, opt)}
                                        className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] border cursor-pointer select-none ${
                                          isCorrect 
                                            ? "bg-emerald-500 text-white border-emerald-500" 
                                            : "bg-white text-slate-400 border-slate-200 hover:bg-slate-50"
                                        }`}
                                        title="সঠিক উত্তর হিসেবে চিহ্নিত করুন"
                                      >
                                        {isCorrect ? "✓" : letters[optIdx]}
                                      </button>
                                      <input
                                        type="text"
                                        value={opt}
                                        onChange={(e) => updateOptionText(secIdx, qIdx, optIdx, e.target.value)}
                                        className="flex-1 bg-white border border-slate-200 text-xs px-2.5 py-1.5 rounded-xl focus:outline-teal-500 text-slate-700"
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Creative CQ Specific: Sub-questions list */}
                          {isCQ && q.subQuestions && (
                            <div className="space-y-3.5 border-t border-slate-200/50 pt-3">
                              <span className="block text-[10px] font-extrabold text-teal-700">সৃজনশীল সাব-প্রশ্নসমূহ (ক, খ, গ, ঘ):</span>
                              <div className="space-y-3">
                                {q.subQuestions.map((sub, subIdx) => {
                                  return (
                                    <div key={subIdx} className="flex flex-col sm:flex-row sm:items-center gap-3 bg-white p-2.5 rounded-xl border border-slate-150">
                                      <div className="flex items-center gap-1.5">
                                        <span className="w-5 h-5 rounded-lg bg-teal-50 border border-teal-100 text-teal-700 font-extrabold text-xs flex items-center justify-center font-sans">
                                          {sub.mark}
                                        </span>
                                        <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap">নম্বর:</span>
                                        <input
                                          type="number"
                                          value={sub.marks}
                                          onChange={(e) => updateSubQuestionMarks(secIdx, qIdx, subIdx, Number(e.target.value))}
                                          className="w-10 text-center text-xs font-bold text-slate-700 bg-slate-50/50 border border-slate-200 rounded-lg py-1 focus:outline-teal-500 font-sans"
                                        />
                                      </div>
                                      <input
                                        type="text"
                                        value={sub.text}
                                        onChange={(e) => updateSubQuestionText(secIdx, qIdx, subIdx, e.target.value)}
                                        className="flex-1 bg-transparent border-b border-dashed border-slate-200 text-xs py-1 hover:border-slate-400 focus:border-teal-500 focus:outline-none"
                                        placeholder={`প্রশ্নপত্রের '${sub.mark}' এর অংশ টাইপ করুন...`}
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* General / Broad Questions Specific */}
                          {!isMCQ && !isCQ && (
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                              <div className="sm:col-span-10">
                                <label className="block text-[10px] font-bold text-slate-500 mb-1">আদর্শ উত্তর বা সমাধান চাবি (ঐচ্ছিক)</label>
                                <input
                                  type="text"
                                  value={q.answer || ""}
                                  onChange={(e) => {
                                    const updated = [...sections];
                                    updated[secIdx].questions[qIdx].answer = e.target.value;
                                    setSections(updated);
                                  }}
                                  placeholder="সরাসরি উত্তর কি লিখুন..."
                                  className="w-full bg-white border border-slate-200 text-xs px-3 py-2 rounded-xl focus:outline-teal-600 text-slate-650"
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <label className="block text-[10px] font-bold text-slate-500 mb-1">মার্কস</label>
                                <input
                                  type="number"
                                  value={q.marks || 1}
                                  onChange={(e) => updateQuestionMarks(secIdx, qIdx, Number(e.target.value))}
                                  className="w-full bg-white border border-slate-200 text-xs px-3 py-2 rounded-xl text-center focus:outline-teal-600 font-sans font-bold"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Section bottom buttons - Add Question */}
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <span className="text-[10px] font-extrabold text-slate-400">প্রশ্ন যোগ করুন:</span>
                  <button
                    type="button"
                    onClick={() => addQuestion(secIdx, "mcq")}
                    className="px-3 py-1.5 bg-teal-50 hover:bg-teal-100/80 border border-teal-100 text-teal-700 rounded-xl text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ বহুনির্বাচনী (MCQ)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addQuestion(secIdx, "cq")}
                    className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-150 text-emerald-700 rounded-xl text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ সৃজনশীল (CQ)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addQuestion(secIdx, "general")}
                    className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100/80 border border-amber-150 text-amber-700 rounded-xl text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ সাধারণ প্রশ্ন</span>
                  </button>
                </div>
              </div>
            );
          })}

          {/* Builder footer buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-3 justify-between pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={addSection}
              className="w-full sm:w-auto px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-3xs transition-all border border-slate-200"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন বিভাগ (Section) যোগ করুন</span>
            </button>

            <button
              type="button"
              onClick={handleCompileAndPreview}
              className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-teal-600 to-violet-600 hover:from-teal-700 hover:to-violet-700 text-white font-black text-xs sm:text-sm rounded-2xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer border border-teal-500/10"
            >
              <CheckCircle2 className="w-5 h-5 text-teal-100" />
              <span>প্রশ্নপত্র তৈরি করুন ও প্রিভিউ দেখুন</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
