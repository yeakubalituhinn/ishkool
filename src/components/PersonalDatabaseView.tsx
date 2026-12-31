import React, { useState, useEffect } from "react";
import {
  Database, Plus, Search, Trash2, Edit3, Check, X, Filter,
  ArrowRight, BookOpen, Tag, Layers, Download, Sparkles
} from "lucide-react";
import { GeneratorParams } from "../types";
import { SidebarTab } from "./Sidebar";

export interface PersonalQuestion {
  id: string;
  text: string;
  type: "mcq" | "cq" | "short" | "broad";
  classLevel: string;
  subject: string;
  chapter: string;
  difficulty: "Easy" | "Medium" | "Hard";
  outcome: "জ্ঞান" | "অনুধাবন" | "প্রয়োগ" | "দক্ষতা";
  options?: string[];
  answer?: string;
  marks: number;
  tags: string[];
  createdAt: string;
}

interface PersonalDatabaseViewProps {
  onLoadParams: (params: Partial<GeneratorParams>) => void;
  onTabChange: (tab: SidebarTab) => void;
}

const STORAGE_KEY = "qp_personal_database";

const INITIAL_QUESTIONS: PersonalQuestion[] = [
  {
    id: "pq-1",
    text: "কোন কোষীয় অঙ্গাণুকে কোষের 'পাওয়ার হাউস' বলা হয়?",
    type: "mcq",
    classLevel: "নবম শ্রেণী",
    subject: "জীববিজ্ঞান",
    chapter: "অধ্যায় ২: জীবকোষ ও টিস্যু",
    difficulty: "Easy",
    outcome: "জ্ঞান",
    options: ["ক) রাইবোসোম", "খ) মাইটোকন্ড্রিয়া", "গ) গলজি বডি", "ঘ) লাইসোসোম"],
    answer: "খ) মাইটোকন্ড্রিয়া",
    marks: 1,
    tags: ["বোর্ড প্রশ্ন", "তত্ত্বীয়"],
    createdAt: new Date().toISOString()
  },
  {
    id: "pq-2",
    text: "একটি গাড়ি স্থির অবস্থান থেকে 2 m/s² সুষম ত্বরণে 10 সেকেন্ড চললে অতিক্রান্ত দূরত্ব কত হবে?",
    type: "short",
    classLevel: "দশম শ্রেণী",
    subject: "পদার্থবিজ্ঞান",
    chapter: "অধ্যায় ২: গতি",
    difficulty: "Medium",
    outcome: "প্রয়োগ",
    answer: "s = ut + ½at² = 0 + ½ × 2 × 10² = 100 মিটার",
    marks: 2,
    tags: ["গাণিতিক", "রিপিটেড"],
    createdAt: new Date().toISOString()
  },
  {
    id: "pq-3",
    text: "বাংলাদেশের মুক্তিযুদ্ধে ৭ই মার্চের ভাষণের ঐতিহাসিক গুরুত্ব বিশ্লেষণ করো।",
    type: "broad",
    classLevel: "অষ্টম শ্রেণী",
    subject: "বাংলাদেশ ও বিশ্বপরিচয়",
    chapter: "অধ্যায় ২: বাংলাদেশের মুক্তিযুদ্ধ",
    difficulty: "Hard",
    outcome: "দক্ষতা",
    answer: "৭ই মার্চের ভাষণ ছিল স্বাধীনতার অনানুষ্ঠানিক ঘোষণা যা সমগ্র জাতিকে ঐক্যবদ্ধ করেছিল...",
    marks: 5,
    tags: ["বোর্ড প্রশ্ন", "গুরুত্বপূর্ণ"],
    createdAt: new Date().toISOString()
  }
];

export default function PersonalDatabaseView({ onLoadParams, onTabChange }: PersonalDatabaseViewProps) {
  const [questions, setQuestions] = useState<PersonalQuestion[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : INITIAL_QUESTIONS;
    } catch {
      return INITIAL_QUESTIONS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(questions));
    } catch {
      // ignore storage quota errors
    }
  }, [questions]);

  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState<string>("All");
  const [filterDifficulty, setFilterDifficulty] = useState<string>("All");
  const [filterOutcome, setFilterOutcome] = useState<string>("All");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form fields
  const [text, setText] = useState("");
  const [type, setType] = useState<PersonalQuestion["type"]>("mcq");
  const [classLevel, setClassLevel] = useState("নবম শ্রেণী");
  const [subject, setSubject] = useState("বিজ্ঞান");
  const [chapter, setChapter] = useState("");
  const [difficulty, setDifficulty] = useState<PersonalQuestion["difficulty"]>("Medium");
  const [outcome, setOutcome] = useState<PersonalQuestion["outcome"]>("জ্ঞান");
  const [marks, setMarks] = useState(1);
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");
  const [optC, setOptC] = useState("");
  const [optD, setOptD] = useState("");
  const [answer, setAnswer] = useState("");
  const [tagsText, setTagsText] = useState("");

  const resetForm = () => {
    setText("");
    setType("mcq");
    setClassLevel("নবম শ্রেণী");
    setSubject("বিজ্ঞান");
    setChapter("");
    setDifficulty("Medium");
    setOutcome("জ্ঞান");
    setMarks(1);
    setOptA("");
    setOptB("");
    setOptC("");
    setOptD("");
    setAnswer("");
    setTagsText("");
    setEditingId(null);
  };

  const handleOpenEdit = (q: PersonalQuestion) => {
    setEditingId(q.id);
    setText(q.text);
    setType(q.type);
    setClassLevel(q.classLevel);
    setSubject(q.subject);
    setChapter(q.chapter);
    setDifficulty(q.difficulty);
    setOutcome(q.outcome);
    setMarks(q.marks);
    setOptA(q.options?.[0] || "");
    setOptB(q.options?.[1] || "");
    setOptC(q.options?.[2] || "");
    setOptD(q.options?.[3] || "");
    setAnswer(q.answer || "");
    setTagsText(q.tags.join(", "));
    setIsFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;

    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const options =
      type === "mcq"
        ? [optA, optB, optC, optD].filter(Boolean)
        : undefined;

    if (editingId) {
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === editingId
            ? {
                ...q,
                text,
                type,
                classLevel,
                subject,
                chapter: chapter || "সাধারণ",
                difficulty,
                outcome,
                marks: Number(marks) || 1,
                options,
                answer,
                tags
              }
            : q
        )
      );
    } else {
      const newQ: PersonalQuestion = {
        id: `pq-${Date.now()}`,
        text,
        type,
        classLevel,
        subject,
        chapter: chapter || "সাধারণ",
        difficulty,
        outcome,
        marks: Number(marks) || 1,
        options,
        answer,
        tags,
        createdAt: new Date().toISOString()
      };
      setQuestions((prev) => [newQ, ...prev]);
    }

    resetForm();
    setIsFormOpen(false);
  };

  const handleDelete = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    setSelectedIds((prev) => prev.filter((i) => i !== id));
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleMergeToGenerator = () => {
    const picked = questions.filter((q) => selectedIds.includes(q.id));
    if (picked.length === 0) return;
    const topics = Array.from(new Set<string>(picked.map((q) => q.chapter))).join(", ");
    const qTypes: string[] = Array.from(new Set<string>(picked.map((q) => q.type)));
    const combinedInstructions = picked
      .map((q, i) => `${i + 1}. ${q.text}`)
      .join(" | ");

    onLoadParams({
      classLevel: picked[0].classLevel,
      subject: picked[0].subject,
      topics,
      questionTypes: qTypes,
      customInstructions: `নিজস্ব প্রশ্নভান্ডার থেকে নিচের প্রশ্নগুলো অবশ্যই অন্তর্ভুক্ত করুন: ${combinedInstructions}`
    });
    onTabChange("generator");
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(questions, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "personal-question-bank.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredQuestions = questions.filter((q) => {
    const qLower = searchTerm.toLowerCase();
    const matchesSearch =
      !searchTerm ||
      q.text.toLowerCase().includes(qLower) ||
      q.subject.toLowerCase().includes(qLower) ||
      q.chapter.toLowerCase().includes(qLower) ||
      q.tags.some((t) => t.toLowerCase().includes(qLower));
    const matchesType = filterType === "All" || q.type === filterType;
    const matchesDiff = filterDifficulty === "All" || q.difficulty === filterDifficulty;
    const matchesOutcome = filterOutcome === "All" || q.outcome === filterOutcome;
    return matchesSearch && matchesType && matchesDiff && matchesOutcome;
  });

  const typeLabelMap: Record<PersonalQuestion["type"], string> = {
    mcq: "বহুনির্বাচনী (MCQ)",
    cq: "সৃজনশীল (CQ)",
    short: "সংক্ষিপ্ত",
    broad: "রচনামূলক"
  };

  const diffLabelMap: Record<PersonalQuestion["difficulty"], string> = {
    Easy: "সহজ",
    Medium: "মধ্যম",
    Hard: "কঠিন"
  };

  return (
    <div className="space-y-6 font-sans text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
        <div>
          <h2 className="text-xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <Database className="w-5 h-5 text-teal-600" />
            <span>পার্সোনাল ডেটাবেজ (নিজস্ব প্রশ্নভান্ডার)</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            আপনার প্রতিষ্ঠানের নিজস্ব প্রশ্ন সংরক্ষণ, সম্পাদনা ও পরবর্তীতে মূল প্রশ্নপত্রের সাথে একসাথে যুক্ত করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJSON}
            className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>ব্যাকআপ ডাউনলোড</span>
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setIsFormOpen(!isFormOpen);
            }}
            className="flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs"
          >
            {isFormOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{isFormOpen ? "ফর্ম বন্ধ করুন" : "নতুন প্রশ্ন যোগ করুন"}</span>
          </button>
        </div>
      </div>

      {/* Add / Edit Form */}
      {isFormOpen && (
        <form onSubmit={handleSave} className="bg-white p-5 rounded-2xl border border-teal-200 shadow-sm space-y-4">
          <h3 className="text-xs font-extrabold text-teal-900 uppercase tracking-wider border-b border-slate-100 pb-2">
            {editingId ? "প্রশ্ন সম্পাদনা করুন" : "নতুন নিজস্ব প্রশ্ন যুক্ত করুন"}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">প্রশ্নের ধরন</label>
              <select
                value={type}
                onChange={(e) => {
                  const val = e.target.value as PersonalQuestion["type"];
                  setType(val);
                  setMarks(val === "mcq" ? 1 : val === "cq" ? 10 : val === "short" ? 2 : 5);
                }}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50/50 focus:outline-none focus:border-teal-500"
              >
                <option value="mcq">বহুনির্বাচনী (MCQ)</option>
                <option value="cq">সৃজনশীল (CQ)</option>
                <option value="short">সংক্ষিপ্ত প্রশ্ন</option>
                <option value="broad">রচনামূলক প্রশ্ন</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">শ্রেণি</label>
              <select
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50/50 focus:outline-none focus:border-teal-500"
              >
                {["৩য় শ্রেণী", "৪র্থ শ্রেণী", "৫ম শ্রেণী", "ষষ্ঠ শ্রেণী", "সপ্তম শ্রেণী", "অষ্টম শ্রেণী", "নবম শ্রেণী", "দশম শ্রেণী", "একাদশ শ্রেণী", "দ্বাদশ শ্রেণী"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">বিষয়</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50/50 focus:outline-none focus:border-teal-500"
                placeholder="যেমন: গণিত, পদার্থবিজ্ঞান"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">অধ্যায় / টপিক</label>
              <input
                type="text"
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50/50 focus:outline-none focus:border-teal-500"
                placeholder="যেমন: অধ্যায় ২: গতি"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">কাঠিন্যের মাত্রা</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as PersonalQuestion["difficulty"])}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50/50 focus:outline-none focus:border-teal-500"
              >
                <option value="Easy">সহজ</option>
                <option value="Medium">মধ্যম</option>
                <option value="Hard">কঠিন</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">শিখনফল</label>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value as PersonalQuestion["outcome"])}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50/50 focus:outline-none focus:border-teal-500"
              >
                <option value="জ্ঞান">জ্ঞান</option>
                <option value="অনুধাবন">অনুধাবন</option>
                <option value="প্রয়োগ">প্রয়োগ</option>
                <option value="দক্ষতা">দক্ষতা</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">মান (Marks)</label>
              <input
                type="number"
                min={1}
                max={20}
                value={marks}
                onChange={(e) => setMarks(Number(e.target.value))}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-mono font-bold bg-slate-50/50 focus:outline-none focus:border-teal-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">ট্যাগ (কমা দিয়ে)</label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="বোর্ড প্রশ্ন, গাণিতিক"
                className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50/50 focus:outline-none focus:border-teal-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">মূল প্রশ্ন / উদ্দীপক <span className="text-rose-500">*</span></label>
            <textarea
              required
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="প্রশ্নটি এখানে লিখুন..."
              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50/50 focus:outline-none focus:border-teal-500"
            />
          </div>

          {type === "mcq" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <input type="text" value={optA} onChange={(e) => setOptA(e.target.value)} placeholder="ক) অপশন ১" className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50/50" />
              <input type="text" value={optB} onChange={(e) => setOptB(e.target.value)} placeholder="খ) অপশন ২" className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50/50" />
              <input type="text" value={optC} onChange={(e) => setOptC(e.target.value)} placeholder="গ) অপশন ৩" className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50/50" />
              <input type="text" value={optD} onChange={(e) => setOptD(e.target.value)} placeholder="ঘ) অপশন ৪" className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50/50" />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">সঠিক উত্তর / সমাধান (ঐচ্ছিক)</label>
            <input
              type="text"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="উত্তরপত্রের জন্য সংক্ষিপ্ত সমাধান লিখুন..."
              className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50/50 focus:outline-none focus:border-teal-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setIsFormOpen(false);
              }}
              className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="px-5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{editingId ? "আপডেট করুন" : "প্রশ্ন সংরক্ষণ করুন"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Filter & Action Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-3xs space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="প্রশ্ন, বিষয়, অধ্যায় বা ট্যাগ লিখুন..."
              className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50/50 focus:outline-none focus:border-teal-500"
            />
          </div>

          <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 text-slate-700 cursor-pointer">
            <option value="All">সব ধরন</option>
            <option value="mcq">MCQ</option>
            <option value="cq">সৃজনশীল</option>
            <option value="short">সংক্ষিপ্ত</option>
            <option value="broad">রচনামূলক</option>
          </select>

          <select value={filterDifficulty} onChange={(e) => setFilterDifficulty(e.target.value)} className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 text-slate-700 cursor-pointer">
            <option value="All">সব কাঠিন্য</option>
            <option value="Easy">সহজ</option>
            <option value="Medium">মধ্যম</option>
            <option value="Hard">কঠিন</option>
          </select>

          <select value={filterOutcome} onChange={(e) => setFilterOutcome(e.target.value)} className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 text-slate-700 cursor-pointer">
            <option value="All">সব শিখনফল</option>
            <option value="জ্ঞান">জ্ঞান</option>
            <option value="অনুধাবন">অনুধাবন</option>
            <option value="প্রয়োগ">প্রয়োগ</option>
            <option value="দক্ষতা">দক্ষতা</option>
          </select>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
            <span className="text-xs font-bold text-teal-800">
              {selectedIds.length}টি নিজস্ব প্রশ্ন নির্বাচিত হয়েছে
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleMergeToGenerator}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>মূল প্রশ্নপত্রে যুক্ত করুন</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Question List */}
      <div className="space-y-3">
        <div className="text-xs font-bold text-slate-500">
          মোট সংরক্ষিত: <strong className="text-slate-800">{filteredQuestions.length}</strong> / {questions.length}টি প্রশ্ন
        </div>

        {filteredQuestions.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center space-y-2">
            <Layers className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-600">এই ফিল্টারে কোনো নিজস্ব প্রশ্ন পাওয়া যায়নি</p>
          </div>
        ) : (
          filteredQuestions.map((q) => {
            const isSelected = selectedIds.includes(q.id);
            return (
              <div
                key={q.id}
                className={`bg-white p-4 rounded-2xl border transition-all flex items-start gap-3 ${
                  isSelected ? "border-teal-500 bg-teal-50/20" : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleSelect(q.id)}
                  className="mt-1 w-4 h-4 accent-teal-600 cursor-pointer shrink-0"
                />

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <span className="bg-teal-50 text-teal-700 px-2 py-0.5 rounded-md">{typeLabelMap[q.type]}</span>
                    <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">{q.classLevel}</span>
                    <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md flex items-center gap-1">
                      <BookOpen className="w-3 h-3" /> {q.subject}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md ${
                      q.difficulty === "Easy"
                        ? "bg-emerald-50 text-emerald-700"
                        : q.difficulty === "Medium"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-rose-50 text-rose-700"
                    }`}>
                      {diffLabelMap[q.difficulty]}
                    </span>
                    <span className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded-md">{q.outcome}</span>
                    <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-mono">মান: {q.marks}</span>
                  </div>

                  <p className="text-sm font-bold text-slate-800 leading-relaxed">{q.text}</p>

                  {q.options && q.options.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs text-slate-600">
                      {q.options.map((opt, idx) => (
                        <div key={idx} className="bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                          {opt}
                        </div>
                      ))}
                    </div>
                  )}

                  {q.answer && (
                    <div className="text-[11px] text-emerald-700 bg-emerald-50/60 border border-emerald-100 px-3 py-1.5 rounded-lg">
                      <strong>উত্তর:</strong> {q.answer}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                    <span>{q.chapter}</span>
                    {q.tags.map((tag, tIdx) => (
                      <span key={tIdx} className="inline-flex items-center gap-0.5 bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                        <Tag className="w-2.5 h-2.5" /> {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(q)}
                    className="p-1.5 text-slate-500 hover:text-teal-600 hover:bg-teal-50 rounded-lg cursor-pointer"
                    title="সম্পাদনা"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(q.id)}
                    className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                    title="মুছে ফেলুন"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
