import React, { useState, useEffect } from "react";
import { QuestionPaper, PaperSection, Question } from "../types";
import { Check, ArrowRight, ArrowLeft, CheckSquare, Square, FileText, HelpCircle, Award, ListFilter } from "lucide-react";

interface QuestionPickerProps {
  rawPaper: QuestionPaper;
  onConfirm: (filteredPaper: QuestionPaper) => void;
  onBack: () => void;
}

export default function QuestionPicker({ rawPaper, onConfirm, onBack }: QuestionPickerProps) {
  // Track selected question IDs
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Initialize with all questions selected
  useEffect(() => {
    const ids = new Set<string>();
    rawPaper.sections.forEach((section) => {
      section.questions.forEach((q) => {
        if (q.id) ids.add(q.id);
      });
    });
    setSelectedIds(ids);
  }, [rawPaper]);

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const selectAllInSection = (section: PaperSection) => {
    const next = new Set(selectedIds);
    section.questions.forEach((q) => {
      if (q.id) next.add(q.id);
    });
    setSelectedIds(next);
  };

  const deselectAllInSection = (section: PaperSection) => {
    const next = new Set(selectedIds);
    section.questions.forEach((q) => {
      if (q.id) next.delete(q.id);
    });
    setSelectedIds(next);
  };

  const handleConfirm = () => {
    // Filter questions in each section based on selected IDs
    const filteredSections = rawPaper.sections
      .map((section) => {
        const questions = section.questions.filter((q) => q.id && selectedIds.has(q.id));
        // Calculate new section marks
        const sectionMarks = questions.reduce((sum, q) => {
          if (q.subQuestions && q.subQuestions.length > 0) {
            return sum + q.subQuestions.reduce((sSum, sq) => sSum + sq.marks, 0);
          }
          return sum + (q.marks || 1);
        }, 0);

        return {
          ...section,
          questions,
          sectionMarks,
        };
      })
      .filter((section) => section.questions.length > 0);

    // Calculate total marks of selected questions
    const totalMarks = filteredSections.reduce((sum, s) => sum + s.sectionMarks, 0);

    const filteredPaper: QuestionPaper = {
      ...rawPaper,
      sections: filteredSections,
      totalMarks,
    };

    onConfirm(filteredPaper);
  };

  // Stats calculation
  const totalQuestionsCount = rawPaper.sections.reduce((sum, s) => sum + s.questions.length, 0);
  const selectedQuestionsCount = Array.from(selectedIds).length;

  return (
    <div className="space-y-6 font-sans text-left animate-fadeIn">
      {/* Step Header */}
      <div className="bg-gradient-to-r from-teal-50 to-purple-50 p-6 rounded-2xl border border-teal-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="bg-teal-600 text-white text-[10px] font-black px-2 py-0.5 rounded-md uppercase">ধাপ ৬</span>
            <h2 className="text-base font-black text-slate-800">প্রশ্ন বাছাই করুন (Question Selection)</h2>
          </div>
          <p className="text-xs text-slate-500 font-sans">
            নিচের তালিকা থেকে আপনার পছন্দসই প্রশ্নগুলো টিক মার্ক দিয়ে বাছাই করুন। বাছাইকৃত প্রশ্ন দিয়েই চূড়ান্ত প্রশ্নপত্র তৈরি হবে।
          </p>
        </div>

        {/* Real-time stats */}
        <div className="bg-white px-4 py-2.5 rounded-xl border border-teal-200/60 shadow-3xs flex gap-4 text-xs font-sans">
          <div>
            <span className="block text-[9px] text-slate-400 font-bold uppercase">মোট জেনারেটেড</span>
            <strong className="text-slate-700 text-sm">{totalQuestionsCount}টি প্রশ্ন</strong>
          </div>
          <div className="border-l border-slate-200 pl-4">
            <span className="block text-[9px] text-teal-500 font-bold uppercase">বাছাইকৃত প্রশ্ন</span>
            <strong className="text-teal-700 text-sm">{selectedQuestionsCount}টি প্রশ্ন</strong>
          </div>
        </div>
      </div>

      {/* Selector Container */}
      <div className="space-y-6">
        {rawPaper.sections.map((section, sIdx) => {
          const sectionSelectedCount = section.questions.filter(q => q.id && selectedIds.has(q.id)).length;
          const isAllSelected = sectionSelectedCount === section.questions.length;

          return (
            <div key={sIdx} className="bg-white rounded-2xl border border-slate-200 shadow-3xs overflow-hidden">
              {/* Section Title Bar */}
              <div className="bg-slate-50 px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ListFilter className="w-4 h-4 text-teal-600" />
                  <h3 className="text-xs font-black text-slate-800">{section.sectionTitle}</h3>
                  <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full font-bold">
                    {sectionSelectedCount}/{section.questions.length} বাছাইকৃত
                  </span>
                </div>

                <div className="flex gap-2 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => selectAllInSection(section)}
                    className="text-teal-700 hover:text-teal-800 cursor-pointer"
                  >
                    সবগুলো সিলেক্ট
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => deselectAllInSection(section)}
                    className="text-rose-600 hover:text-rose-800 cursor-pointer"
                  >
                    সবগুলো ডিসিলেক্ট
                  </button>
                </div>
              </div>

              {/* Questions List */}
              <div className="divide-y divide-slate-150">
                {section.questions.map((question, qIdx) => {
                  const isChecked = question.id ? selectedIds.has(question.id) : false;

                  return (
                    <div
                      key={question.id || qIdx}
                      onClick={() => question.id && toggleSelect(question.id)}
                      className={`p-5 flex gap-4 cursor-pointer transition-all ${
                        isChecked 
                          ? "bg-red-50/70 border-l-4 border-l-red-600" 
                          : "bg-white hover:bg-slate-50 border-l-4 border-l-transparent"
                      }`}
                    >
                      {/* Custom Checkbox/Tick mark */}
                      <div className="shrink-0 pt-0.5">
                        {isChecked ? (
                          <div className="w-6 h-6 rounded-full bg-red-600 border-2 border-red-600 flex items-center justify-center text-white shadow-xs">
                            <Check className="w-3.5 h-3.5 stroke-[3.2]" />
                          </div>
                        ) : (
                          <div className="w-6 h-6 rounded-full border-2 border-slate-300 bg-white"></div>
                        )}
                      </div>

                      {/* Question Content Details */}
                      <div className="space-y-3.5 flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`text-xs font-extrabold ${isChecked ? "text-red-700" : "text-slate-800"}`}>
                              প্রশ্ন {question.number || (qIdx + 1)}
                            </span>
                            {isChecked && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-red-600 text-white px-2 py-0.5 rounded-full">
                                <Check className="w-2.5 h-2.5 stroke-[3]" /> নির্বাচিত
                              </span>
                            )}
                          </div>
                          <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${isChecked ? "bg-red-100 text-red-700" : "bg-teal-50 text-teal-700"}`}>
                            মান: {question.marks || 1}
                          </span>
                        </div>

                        <p className="text-xs text-slate-800 font-bold leading-relaxed">
                          {question.text}
                        </p>

                        {/* MCQ Options */}
                        {question.options && question.options.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-2">
                            {question.options.map((opt, oIdx) => (
                              <div key={oIdx} className="text-xs text-slate-650 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-150">
                                {opt}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Creative Sub-questions */}
                        {question.subQuestions && question.subQuestions.length > 0 && (
                          <div className="space-y-1.5 pl-4 border-l-2 border-slate-200">
                            {question.subQuestions.map((sq, sIdx) => (
                              <div key={sIdx} className="text-xs text-slate-700 flex justify-between gap-3 bg-slate-50/50 p-1.5 rounded-lg">
                                <span><strong>{sq.mark})</strong> {sq.text}</span>
                                <span className="text-[10px] text-slate-400 font-medium shrink-0">({sq.marks} নম্বর)</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Ideal Answer Key Display */}
                        {question.answer && (
                          <div className="bg-emerald-50/50 border border-emerald-100 p-2.5 rounded-xl text-[11px] text-emerald-800 font-medium">
                            <strong className="text-emerald-900 block mb-0.5">সঠিক উত্তর / সমাধান সূত্র:</strong>
                            {question.answer}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Action Buttons */}
      <div className="flex justify-between items-center bg-white p-4 rounded-2xl border border-slate-200 shadow-3xs">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-950 bg-slate-50 hover:bg-slate-100 px-4 py-2 rounded-xl border border-slate-200 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>পিছনে যান</span>
        </button>

        <button
          type="button"
          disabled={selectedQuestionsCount === 0}
          onClick={handleConfirm}
          className="bg-teal-600 hover:bg-teal-700 text-white font-bold py-2.5 px-5 rounded-xl text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
        >
          <span>চূড়ান্ত প্রশ্নপত্র তৈরি করুন</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
