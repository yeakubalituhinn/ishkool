import React, { useState } from "react";
import { History, Search, FileText, Trash2, Calendar, Eye, Info, Check, Scale, X, Sparkles } from "lucide-react";
import { GeneratorParams, QuestionPaper } from "../types";
import { SidebarTab } from "./Sidebar";

interface MyGeneratedQuestionsViewProps {
  history: Array<{
    id: string;
    timestamp: string;
    params: GeneratorParams;
    paper: QuestionPaper;
  }>;
  onSelectHistory: (paper: QuestionPaper) => void;
  onDeleteHistory: (id: string) => void;
  onTabChange: (tab: SidebarTab) => void;
}

export default function MyGeneratedQuestionsView({
  history,
  onSelectHistory,
  onDeleteHistory,
  onTabChange
}: MyGeneratedQuestionsViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isCompareMode, setIsCompareMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const filteredHistory = history.filter((item) => {
    const subjectMatch = item.paper.subject.toLowerCase().includes(searchTerm.toLowerCase());
    const examMatch = item.paper.examName.toLowerCase().includes(searchTerm.toLowerCase());
    const classMatch = item.paper.classLevel.toLowerCase().includes(searchTerm.toLowerCase());
    return subjectMatch || examMatch || classMatch;
  });

  const handleSelectForCompare = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      if (selectedIds.length < 2) {
        setSelectedIds([...selectedIds, id]);
      } else {
        // Replace first selected item
        setSelectedIds([selectedIds[1], id]);
      }
    }
  };

  const selectedItems = history.filter((item) => selectedIds.includes(item.id));

  return (
    <div className="space-y-6 font-sans text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200/80 gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">আমার তৈরি প্রশ্নপত্রের ইতিহাস</h2>
          <p className="text-xs text-slate-500 font-sans mt-0.5">আপনার অ্যাকাউন্টে স্থানীয়ভাবে সংরক্ষিত সকল প্রশ্নপত্রের তালিকা।</p>
        </div>

        {/* Search & Compare Controls */}
        <div className="flex items-center gap-2">
          {filteredHistory.length >= 2 && (
            <button
              onClick={() => {
                setIsCompareMode(!isCompareMode);
                setSelectedIds([]);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                isCompareMode
                  ? "bg-rose-50 border-rose-200 text-rose-700"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>{isCompareMode ? "তুলনা বাতিল করুন" : "সংস্করণ তুলনা করুন"}</span>
            </button>
          )}

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="বিষয় বা পরীক্ষার নাম খুঁজুন..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50 w-full sm:w-56 font-medium"
            />
          </div>
        </div>
      </div>

      {/* Compare helper message */}
      {isCompareMode && (
        <div className="bg-teal-50 border border-teal-100 p-3.5 rounded-2xl flex items-center gap-2.5 text-teal-900 leading-normal text-xs font-medium animate-in fade-in duration-200">
          <Sparkles className="w-4 h-4 text-teal-700 shrink-0" />
          <span>সাইড-বাই-সাইড তুলনা করার জন্য নিচে থেকে <strong>২টি প্রশ্নপত্র সংস্করণ সিলেক্ট করুন</strong>।</span>
        </div>
      )}

      {/* History Grid */}
      {filteredHistory.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4 max-w-md mx-auto">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
            <History className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-slate-850">কোনো প্রশ্নপত্র পাওয়া যায়নি</h4>
            <p className="text-xs text-slate-400">
              {searchTerm ? "আপনার সার্চ টার্মের সাথে মিলছে এমন কোনো রেকর্ড নেই।" : "আপনি এখনো কোনো নতুন প্রশ্ন তৈরি করেননি।"}
            </p>
          </div>
          {!searchTerm && (
            <button
              onClick={() => onTabChange("generator")}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
            >
              ১ ক্লিকে প্রথম প্রশ্ন তৈরি করুন
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredHistory.map((item) => {
            const isSelected = selectedIds.includes(item.id);
            return (
              <div 
                key={item.id} 
                onClick={() => {
                  if (isCompareMode) {
                    handleSelectForCompare(item.id);
                  }
                }}
                className={`bg-white p-5 rounded-2xl border transition-all flex flex-col justify-between gap-4 text-left group relative ${
                  isCompareMode ? "cursor-pointer select-none" : ""
                } ${
                  isSelected 
                    ? "border-teal-700 ring-2 ring-teal-100 shadow-xs" 
                    : "border-slate-200 shadow-3xs hover:border-teal-300 hover:shadow-2xs"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[9px] bg-teal-50 text-teal-700 font-extrabold px-2 py-0.5 rounded-full">
                      {item.paper.classLevel}
                    </span>
                    
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] text-slate-400 font-mono flex items-center gap-1 font-semibold">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(item.timestamp).toLocaleDateString("bn-BD")}
                      </span>

                      {isCompareMode && (
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center border transition-all ${
                          isSelected 
                            ? "bg-teal-600 border-teal-600 text-white" 
                            : "border-slate-350 bg-white"
                        }`}>
                          {isSelected && <Check className="w-2.5 h-2.5 stroke-[3.5]" />}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <h3 className="text-xs font-black text-slate-850 group-hover:text-teal-700 transition-colors leading-normal pr-5">
                    {item.paper.subject} - {item.paper.examName}
                  </h3>
                  
                  <p className="text-[10px] text-slate-500 font-sans leading-relaxed truncate">
                    টপিকস: {item.paper.sections.map(s => s.sectionTitle).join(", ")}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                  <span className="font-semibold">পূর্ণমান: <strong className="text-slate-700 font-mono">{item.paper.totalMarks}</strong> | সময়: <strong className="text-slate-700">{item.paper.duration}</strong></span>
                  
                  {!isCompareMode && (
                    <div className="flex gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectHistory(item.paper);
                          onTabChange("generator");
                        }}
                        className="p-1.5 rounded-lg text-teal-600 hover:bg-teal-50 transition-colors cursor-pointer"
                        title="প্রশ্নপত্রটি দেখুন ও এডিট করুন"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteHistory(item.id);
                        }}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="প্রশ্নপত্রটি মুছুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Local Storage Indicator Banner */}
      <div className="bg-teal-50/40 p-4 rounded-xl border border-teal-100/50 flex items-start gap-2.5 text-teal-800">
        <Info className="w-4.5 h-4.5 shrink-0 text-teal-600 mt-0.5" />
        <p className="text-[11px] leading-relaxed font-sans font-medium">
          <strong>নিরাপত্তা ও গোপনীয়তা তথ্য:</strong> আপনার তৈরি করা প্রশ্নপত্রগুলো সম্পূর্ণ অফলাইন সিকিউরিটির জন্য আপনার ব্রাউজারের লোকাল স্টোরেজে (Local Storage) অত্যন্ত সুরক্ষিত রয়েছে। আপনার অনুমতি ছাড়া কেউ এই প্রশ্নগুলো অ্যাক্সেস করতে পারবে না।
        </p>
      </div>

      {/* Sticky Compare Control Bar */}
      {isCompareMode && (
        <div className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-4 sm:px-5 py-3 sm:py-3.5 rounded-2xl shadow-xl border border-slate-800 z-50 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-5 max-w-lg w-[calc(100vw-24px)] animate-in fade-in slide-in-from-bottom-4 duration-350">
          <div className="flex-1 text-left">
            <h5 className="text-xs font-black">সংস্করণ তুলনা প্যানেল</h5>
            <p className="text-[10px] text-slate-400 mt-0.5">তুলনার জন্য ২টি প্রশ্নপত্র সিলেক্ট করুন। (সিলেক্টড: {selectedIds.length}/২)</p>
          </div>
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => {
                setIsCompareMode(false);
                setSelectedIds([]);
              }}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-[11px] transition-colors cursor-pointer"
            >
              বাতিল
            </button>
            <button
              disabled={selectedIds.length !== 2}
              onClick={() => setShowCompareModal(true)}
              className={`px-4 py-1.5 font-bold rounded-xl text-[11px] transition-all flex items-center gap-1.5 cursor-pointer ${
                selectedIds.length === 2
                  ? "bg-teal-600 hover:bg-teal-500 text-white shadow-md shadow-teal-700/20"
                  : "bg-slate-800 text-slate-500 cursor-not-allowed"
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>তুলনা করুন</span>
            </button>
          </div>
        </div>
      )}

      {/* Side-by-side Compare Modal */}
      {showCompareModal && selectedItems.length === 2 && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 font-sans overflow-hidden">
          <div className="bg-slate-50 rounded-3xl w-full max-w-6xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-150 overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="bg-white px-6 py-4 border-b border-slate-150 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Scale className="text-teal-600 w-5 h-5" />
                  <span>প্রশ্নপত্র সংস্করণ তুলনা</span>
                </h3>
                <p className="text-xs text-slate-500">পারস্পরিক তুলনা ও সেরা প্রশ্নপত্রটি প্রিন্ট করার জন্য সাইড-বাই-সাইড ভিউ।</p>
              </div>
              <button 
                onClick={() => setShowCompareModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Columns Area */}
            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-100/50">
              {selectedItems.map((item, idx) => {
                const paper = item.paper;
                return (
                  <div key={item.id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between shadow-2xs">
                    <div className="space-y-4">
                      {/* Badge & Date */}
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <span className="text-xs font-black text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg">
                          সংস্করণ {idx === 0 ? "ক" : "খ"} ({paper.classLevel})
                        </span>
                        <span className="text-xs text-slate-450 font-mono font-medium">
                          {new Date(item.timestamp).toLocaleDateString("bn-BD")} | {new Date(item.timestamp).toLocaleTimeString("bn-BD")}
                        </span>
                      </div>

                      {/* Title Metadata */}
                      <div className="space-y-1.5 text-left">
                        <h4 className="text-sm font-black text-slate-850 leading-snug">
                          {paper.subject} - {paper.examName}
                        </h4>
                        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600">
                          <span>পূর্ণমান: <strong>{paper.totalMarks}</strong></span>
                          <span>সময়: <strong>{paper.duration}</strong></span>
                          <span>মোট প্রশ্ন: <strong>{paper.sections.reduce((acc, s) => acc + s.questions.length, 0)}টি</strong></span>
                        </div>
                      </div>

                      {/* Topics */}
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-1 text-left">
                        <span className="text-[10px] font-black text-slate-450 uppercase tracking-wider">সিলেবাস / অধ্যায়সমূহ:</span>
                        <p className="text-xs text-slate-700 font-medium">
                          {paper.sections.map(s => s.sectionTitle).join(", ")}
                        </p>
                      </div>

                      {/* Inner list of questions */}
                      <div className="space-y-4 max-h-[42vh] overflow-y-auto pr-1 border border-slate-200 rounded-xl p-3 bg-white">
                        <span className="text-[10px] font-black text-slate-405 block border-b pb-1 text-left uppercase">প্রশ্নপত্রের বিষয়বস্তু ও সমাধান:</span>
                        {paper.sections.map((section, sIdx) => (
                          <div key={sIdx} className="space-y-2 text-left">
                            <div className="text-[11px] font-bold text-teal-900 bg-teal-50/50 px-2 py-1 rounded">
                              {section.sectionTitle} [পূর্ণমান: {section.sectionMarks}]
                            </div>
                            <div className="space-y-3 pl-1">
                              {section.questions.map((q) => {
                                const isMCQ = q.options && q.options.length > 0;
                                const isCQ = q.subQuestions && q.subQuestions.length > 0;
                                return (
                                  <div key={q.id} className="text-xs space-y-1 border-b border-slate-50 pb-2 last:border-0 last:pb-0 text-left">
                                    <div className="font-semibold text-slate-800 leading-relaxed text-justify">
                                      <span className="font-mono text-slate-400 mr-1.5">{q.number}.</span>
                                      {q.text}
                                      {q.marks !== undefined && <span className="font-semibold text-slate-450 ml-1">({q.marks} নম্বর)</span>}
                                    </div>
                                    
                                    {isMCQ && q.options && (
                                      <div className="grid grid-cols-2 gap-1.5 pl-3 pt-1 text-[11px] text-slate-600">
                                        {q.options.map((opt, oIdx) => (
                                          <div key={oIdx} className="flex gap-1.5 items-center">
                                            <span className="text-slate-400 font-bold">({["ক", "খ", "গ", "ঘ"][oIdx]})</span>
                                            <span>{opt}</span>
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    {isCQ && q.subQuestions && (
                                      <div className="pl-3 space-y-1 pt-1 text-[11px]">
                                        {q.subQuestions.map((sub, subIdx) => (
                                          <div key={subIdx} className="text-slate-600 flex justify-between">
                                            <span>{sub.mark} {sub.text}</span>
                                            <span className="text-slate-400">({sub.marks} নম্বর)</span>
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    {q.answer && (
                                      <div className="mt-1 bg-emerald-50/60 p-1.5 rounded border border-emerald-100 text-[10px] text-emerald-900 leading-relaxed">
                                        <span className="font-bold text-emerald-800 mr-1">উত্তর:</span>
                                        {q.answer}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Choose This Version button */}
                    <div className="pt-4 border-t border-slate-100 mt-5">
                      <button
                        onClick={() => {
                          onSelectHistory(paper);
                          onTabChange("generator");
                          setShowCompareModal(false);
                        }}
                        className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs transition-all cursor-pointer shadow-sm flex items-center justify-center gap-1.5"
                      >
                        <FileText className="w-4 h-4" />
                        <span>এটি নির্বাচন ও এডিট করুন (Select Version)</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
