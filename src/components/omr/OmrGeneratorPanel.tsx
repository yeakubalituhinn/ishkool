import React, { useState } from "react";
import { Download, SlidersHorizontal, CheckCircle2, Sparkles, Printer } from "lucide-react";
import { OmrTemplateKind, toBnDigits } from "../../types/omrTokens";
import { GeneralOmrSheet, OmrTemplateThumbnail, SignatureOmrSheet } from "./OmrSheetTemplates";

interface OmrGeneratorPanelProps {
  defaultSchoolName: string;
  defaultSchoolAddress: string;
}

const QUESTION_PRESETS = [20, 25, 30, 40, 50, 100];

export default function OmrGeneratorPanel({
  defaultSchoolName,
  defaultSchoolAddress,
}: OmrGeneratorPanelProps) {
  const [schoolName, setSchoolName] = useState(defaultSchoolName || "উদয়ন উচ্চ বিদ্যালয়");
  const [schoolAddress, setSchoolAddress] = useState(defaultSchoolAddress || "জগন্নাথপুর, সুনামগঞ্জ");
  const [schoolNameSize, setSchoolNameSize] = useState(14);
  const [addressSize, setAddressSize] = useState(14);
  const [template, setTemplate] = useState<OmrTemplateKind>("signature");

  // Draft input vs applied count with explicit Submit/Apply button
  const [questionInput, setQuestionInput] = useState<string>("100");
  const [appliedQuestions, setAppliedQuestions] = useState<number>(100);
  const [applyNotice, setApplyNotice] = useState<string | null>(null);

  const applyQuestionCount = (count: number, nextTemplate?: OmrTemplateKind) => {
    const safe = Math.max(1, Math.min(100, Math.floor(count) || 30));
    setQuestionInput(String(safe));
    setAppliedQuestions(safe);
    const tplLabel = (nextTemplate ?? template) === "signature" ? "সিগনেচার" : "সাধারণ";
    setApplyNotice(`${tplLabel} টেমপ্লেটে ${toBnDigits(safe)} প্রশ্নের OMR শিট প্রস্তুত হয়েছে।`);
    window.setTimeout(() => {
      setApplyNotice(null);
    }, 3000);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    applyQuestionCount(Number(questionInput));
  };

  const handleTemplateChange = (next: OmrTemplateKind) => {
    setTemplate(next);
    const suggested = next === "signature" ? 100 : 30;
    if (
      (next === "signature" && appliedQuestions === 30) ||
      (next === "general" && appliedQuestions === 100)
    ) {
      applyQuestionCount(suggested, next);
    }
  };

  const handleDownload = () => {
    window.print();
  };

  return (
    <div className="space-y-4 font-sans text-left">
      {/* Top Ocean Sapphire Banner */}
      <div className="print:hidden rounded-2xl bg-gradient-to-r from-[#0f2942] via-[#0c4a6e] to-[#0284c7] text-white p-4 sm:p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>ইশকুল OMR স্টুডিও</span>
          </div>
          <h2 className="text-base sm:text-lg font-black tracking-tight">
            কাস্টম OMR শিট তৈরি ও ডাউনলোড
          </h2>
          <p className="text-[11px] sm:text-xs text-sky-100/90">
            প্রশ্নের সংখ্যা ও প্রতিষ্ঠানের নাম নির্ধারণ করে <strong>“OMR শিট তৈরি করুন”</strong> বাটনে ক্লিক করুন।
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownload}
          className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:to-amber-500 text-slate-950 font-extrabold text-xs sm:text-sm shadow-md transition-all cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>প্রিন্ট / PDF ডাউনলোড</span>
        </button>
      </div>

      <div className="flex flex-col xl:flex-row gap-5 items-start">
        {/* Left Main A4 OMR Sheet Preview */}
        <div className="flex-1 w-full bg-[#eef2f6] print:bg-white rounded-2xl border border-slate-200 print:border-0 p-3 sm:p-6 overflow-x-auto shadow-inner">
          <div className="min-w-[320px]">
            {template === "signature" ? (
              <SignatureOmrSheet
                schoolName={schoolName}
                schoolAddress={schoolAddress}
                schoolNameSize={schoolNameSize}
                addressSize={addressSize}
                totalQuestions={appliedQuestions}
              />
            ) : (
              <GeneralOmrSheet
                schoolName={schoolName}
                schoolAddress={schoolAddress}
                schoolNameSize={schoolNameSize}
                addressSize={addressSize}
                totalQuestions={appliedQuestions}
              />
            )}
          </div>
        </div>

        {/* Right Settings Panel — Ishkool Ocean Sapphire + Amber + Emerald */}
        <aside className="w-full xl:w-[320px] shrink-0 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden print:hidden xl:sticky xl:top-20">
          <div className="bg-gradient-to-r from-[#0f2942] via-[#0c4a6e] to-[#0369a1] text-white py-3 px-4 flex items-center justify-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-amber-300" />
            <h3 className="text-sm font-extrabold tracking-wide">OMR সেটিংস ও নিয়ন্ত্রণ</h3>
          </div>

          <form onSubmit={handleSubmitForm} className="p-4 space-y-5">
            {/* 1. Question Count Input + Presets + Submit Button */}
            <div className="space-y-2.5 bg-sky-50/60 border border-sky-200/80 rounded-xl p-3.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="omr-question-count"
                  className="text-xs font-extrabold text-[#0f2942]"
                >
                  প্রশ্নের সংখ্যা নির্ধারণ করুন
                </label>
                <span className="px-2 py-0.5 rounded-full bg-[#0c4a6e] text-white text-[10px] font-black">
                  সক্রিয়: {toBnDigits(appliedQuestions)}টি
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {QUESTION_PRESETS.map((num) => {
                  const active = Number(questionInput) === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => applyQuestionCount(num)}
                      className={`py-1.5 rounded-lg text-xs font-extrabold border transition-all cursor-pointer ${
                        active
                          ? "bg-[#0c4a6e] border-[#0c4a6e] text-white shadow-xs"
                          : "bg-white border-sky-200 text-slate-700 hover:border-[#0284c7] hover:text-[#0c4a6e]"
                      }`}
                    >
                      {toBnDigits(num)}টি
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2 pt-1">
                <input
                  id="omr-question-count"
                  type="number"
                  min={1}
                  max={100}
                  value={questionInput}
                  onChange={(e) => setQuestionInput(e.target.value)}
                  placeholder="যেমন: 20, 30, 50 বা 100"
                  className="w-full px-3 py-2 rounded-xl border border-sky-300 bg-white text-sm font-black text-center text-[#0f2942] focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0f2942] via-[#0c4a6e] to-[#0284c7] hover:from-[#0c4a6e] hover:to-[#0369a1] text-white text-xs font-extrabold shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>OMR শিট তৈরি করুন</span>
                </button>
              </div>

              {applyNotice && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{applyNotice}</span>
                </div>
              )}
            </div>

            {/* 2. Branding Inputs + Sliders */}
            <div className="space-y-3.5">
              <h4 className="text-xs font-extrabold text-[#0f2942] border-b border-slate-100 pb-1.5">
                প্রতিষ্ঠানের ব্র্যান্ডিং
              </h4>

              <div className="space-y-1.5">
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="প্রতিষ্ঠানের নাম"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <div className="flex items-center gap-3 px-0.5">
                  <span className="text-[11px] font-semibold text-slate-500 w-8 shrink-0">Size</span>
                  <input
                    type="range"
                    min={10}
                    max={24}
                    value={schoolNameSize}
                    onChange={(e) => setSchoolNameSize(Number(e.target.value))}
                    className="flex-1 accent-[#0284c7] cursor-pointer"
                  />
                  <span className="text-xs font-extrabold text-[#0c4a6e] w-6 text-right tabular-nums">
                    {schoolNameSize}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <input
                  type="text"
                  value={schoolAddress}
                  onChange={(e) => setSchoolAddress(e.target.value)}
                  placeholder="ঠিকানা"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <div className="flex items-center gap-3 px-0.5">
                  <span className="text-[11px] font-semibold text-slate-500 w-8 shrink-0">Size</span>
                  <input
                    type="range"
                    min={10}
                    max={22}
                    value={addressSize}
                    onChange={(e) => setAddressSize(Number(e.target.value))}
                    className="flex-1 accent-[#0284c7] cursor-pointer"
                  />
                  <span className="text-xs font-extrabold text-[#0c4a6e] w-6 text-right tabular-nums">
                    {addressSize}
                  </span>
                </div>
              </div>
            </div>

            {/* 3. Template Picker */}
            <div className="space-y-2.5 pt-1">
              <h4 className="text-xs font-extrabold text-[#0f2942] border-b border-slate-100 pb-1.5">
                টেম্পলেট নির্বাচন করুন
              </h4>
              <div className="grid grid-cols-2 gap-2.5">
                <OmrTemplateThumbnail
                  kind="signature"
                  label="ইশকুল সিগনেচার"
                  selected={template === "signature"}
                  onClick={() => handleTemplateChange("signature")}
                  compact
                />
                <OmrTemplateThumbnail
                  kind="general"
                  label="সাধারণ"
                  selected={template === "general"}
                  onClick={() => handleTemplateChange("general")}
                  compact
                />
              </div>
            </div>

            {/* 4. Download Button */}
            <button
              type="button"
              onClick={handleDownload}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-sm font-extrabold shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>ডাউনলোড (PDF / প্রিন্ট)</span>
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
