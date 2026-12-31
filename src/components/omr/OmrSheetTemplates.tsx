import React from "react";
import { Check } from "lucide-react";
import { OmrTemplateKind, toBnDigits } from "../../types/omrTokens";

interface OmrSheetProps {
  schoolName: string;
  schoolAddress: string;
  schoolNameSize: number;
  addressSize: number;
  totalQuestions?: number;
}

const TIMING_TOP_BLOCKS = [
  "solid-sq",
  "hollow-sq",
  "solid-c",
  "hollow-c",
  "solid-c",
  "hollow-c",
  "solid-c",
  "hollow-c",
  "solid-c",
  "hollow-c",
  "solid-c",
  "hollow-c",
  "solid-c",
  "hollow-c",
  "solid-c",
  "hollow-c",
  "solid-c",
  "hollow-c",
  "solid-sq",
];

const SET_LABELS = ["ক", "খ", "গ", "ঘ", "ঙ", "চ"];
const CLASS_LABELS = ["৬", "৭", "৮", "৯", "১০", "১১", "১২"];
const DIGITS_BN = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
const OPTIONS_BN = ["ক", "খ", "গ", "ঘ"];

/**
 * Pixel-faithful Signature OMR (100 MCQ, crimson-rose grid, corner fiducial & timing bars).
 */
export function SignatureOmrSheet({
  schoolName,
  schoolAddress,
  schoolNameSize,
  addressSize,
  totalQuestions = 100,
}: OmrSheetProps) {
  const safeTotal = Math.max(1, Math.min(100, Math.floor(totalQuestions) || 100));
  const numCols = safeTotal <= 25 ? 2 : safeTotal <= 60 ? 3 : 4;
  const perCol = Math.ceil(safeTotal / numCols);
  const columns = Array.from({ length: numCols }, (_, i) => {
    const start = i * perCol + 1;
    const end = Math.min(safeTotal, (i + 1) * perCol);
    return { start, end };
  }).filter((c) => c.start <= c.end);

  return (
    <div className="bg-white text-slate-900 mx-auto w-full max-w-[760px] shadow-md print:shadow-none border border-slate-200 print:border-0 p-3 sm:p-5 select-none font-sans">
      <div className="relative border border-transparent px-4 sm:px-7 py-2">
        {/* Corner Fiducial Calibration Markers */}
        {/* Top Left Solid Square */}
        <div className="absolute top-0 left-0 w-7 h-7 bg-black flex items-center justify-center">
          <div className="w-1.5 h-1.5 bg-white" />
        </div>
        {/* Top Right Inverted L Marker */}
        <div className="absolute top-0 right-0 w-7 h-7 border-t-[6px] border-r-[6px] border-black" />
        {/* Bottom Left L Marker */}
        <div className="absolute bottom-0 left-0 w-7 h-7 border-b-[6px] border-l-[6px] border-black" />
        {/* Bottom Right Dotted Calibration Block */}
        <div className="absolute bottom-0 right-0 w-7 h-7 bg-black flex items-center justify-center">
          <div className="grid grid-cols-2 gap-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-white" />
            <span className="w-1.5 h-1.5 rounded-full bg-white" />
            <span className="w-1.5 h-1.5 rounded-full bg-white" />
            <span className="w-1.5 h-1.5 rounded-full bg-white" />
          </div>
        </div>

        {/* Left & Right Vertical Timing Bars */}
        <div className="hidden sm:flex flex-col justify-between absolute left-0.5 top-64 bottom-12 w-3.5 py-1">
          {Array.from({ length: 25 }).map((_, i) => (
            <div key={`lt_${i}`} className="w-3.5 h-2.5 bg-black rounded-[1px]" />
          ))}
        </div>
        <div className="hidden sm:flex flex-col justify-between absolute right-0.5 top-64 bottom-12 w-3.5 py-1">
          {Array.from({ length: 25 }).map((_, i) => (
            <div key={`rt_${i}`} className="w-3.5 h-2.5 bg-black rounded-[1px]" />
          ))}
        </div>

        {/* Top Warning & Timing Strip */}
        <div className="flex flex-col items-center gap-1 pt-0.5 pb-2">
          <div className="bg-[#e63956] text-white text-[10px] sm:text-[11px] font-bold px-3 py-0.5 rounded-[2px] tracking-wide">
            এই বক্সে কোনো দাগ দেয়া যাবে না।
          </div>
          <div className="flex items-center justify-center gap-1 sm:gap-1.5 py-0.5">
            {TIMING_TOP_BLOCKS.map((type, idx) => {
              if (type === "solid-sq") {
                return <span key={idx} className="w-2.5 h-2.5 sm:w-3 sm:h-3 bg-black inline-block" />;
              }
              if (type === "hollow-sq") {
                return <span key={idx} className="w-2.5 h-2.5 sm:w-3 sm:h-3 border border-black inline-block" />;
              }
              if (type === "solid-c") {
                return <span key={idx} className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-black inline-block" />;
              }
              return <span key={idx} className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border border-black inline-block" />;
            })}
          </div>
        </div>

        {/* Branding Header */}
        <div className="text-center pb-2.5">
          <h2
            className="font-black text-slate-950 leading-tight"
            style={{ fontSize: `${Math.max(12, Math.min(28, schoolNameSize + 4))}px` }}
          >
            {schoolName || "উদয়ন উচ্চ বিদ্যালয়"}
          </h2>
          <p
            className="font-bold text-slate-800 leading-tight mt-0.5"
            style={{ fontSize: `${Math.max(9, Math.min(20, addressSize - 2))}px` }}
          >
            {schoolAddress || "জগন্নাথপুর, সুনামগঞ্জ"}
          </p>
        </div>

        {/* Top Pink/Crimson Metadata Grid */}
        <div className="grid grid-cols-12 gap-1.5 items-stretch mb-2">
          {/* 1. শ্রেণি */}
          <div className="col-span-2 border border-[#d6336c] rounded-[3px] flex flex-col overflow-hidden">
            <div className="bg-[#d6336c]/10 border-b border-[#d6336c] text-[#b81d52] text-[9px] sm:text-[10px] font-black text-center py-0.5">
              শ্রেণি
            </div>
            <div className="flex-1 flex flex-col items-center justify-around py-1.5 gap-1">
              {CLASS_LABELS.map((cls) => (
                <span
                  key={cls}
                  className="w-4 h-4 sm:w-[17px] sm:h-[17px] rounded-full border border-[#d6336c] text-[#b81d52] text-[8px] font-bold flex items-center justify-center leading-none"
                >
                  {cls}
                </span>
              ))}
            </div>
          </div>

          {/* 2. রোল নম্বর (6 columns x 0-9) */}
          <div className="col-span-4 border border-[#d6336c] rounded-[3px] flex flex-col overflow-hidden">
            <div className="bg-[#d6336c]/10 border-b border-[#d6336c] text-[#b81d52] text-[9px] sm:text-[10px] font-black text-center py-0.5">
              রোল নম্বর
            </div>
            <div className="grid grid-cols-6 border-b border-[#d6336c] h-5">
              {Array.from({ length: 6 }).map((_, c) => (
                <div key={c} className={c < 5 ? "border-r border-[#d6336c]/50" : ""} />
              ))}
            </div>
            <div className="grid grid-cols-6 flex-1 py-1 px-0.5 gap-y-0.5">
              {DIGITS_BN.map((d) =>
                Array.from({ length: 6 }).map((_, c) => (
                  <div key={`${c}_${d}`} className="flex justify-center items-center">
                    <span className="w-3.5 h-3.5 rounded-full border border-[#d6336c]/90 text-[#b81d52] text-[7px] font-bold flex items-center justify-center leading-none">
                      {d}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 3. বিষয় কোড (3 columns x 0-9) */}
          <div className="col-span-2 border border-[#d6336c] rounded-[3px] flex flex-col overflow-hidden">
            <div className="bg-[#d6336c]/10 border-b border-[#d6336c] text-[#b81d52] text-[9px] sm:text-[10px] font-black text-center py-0.5">
              বিষয় কোড
            </div>
            <div className="grid grid-cols-3 border-b border-[#d6336c] h-5">
              <div className="border-r border-[#d6336c]/50" />
              <div className="border-r border-[#d6336c]/50" />
              <div />
            </div>
            <div className="grid grid-cols-3 flex-1 py-1 px-0.5 gap-y-0.5">
              {DIGITS_BN.map((d) =>
                Array.from({ length: 3 }).map((_, c) => (
                  <div key={`sub_${c}_${d}`} className="flex justify-center items-center">
                    <span className="w-3.5 h-3.5 rounded-full border border-[#d6336c]/90 text-[#b81d52] text-[7px] font-bold flex items-center justify-center leading-none">
                      {d}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 4. সেট কোড */}
          <div className="col-span-1 border border-[#d6336c] rounded-[3px] flex flex-col overflow-hidden">
            <div className="bg-[#d6336c]/10 border-b border-[#d6336c] text-[#b81d52] text-[8px] sm:text-[9px] font-black text-center py-0.5 leading-tight px-0.5">
              সেট কোড
            </div>
            <div className="flex-1 flex flex-col items-center justify-around py-1.5 gap-1">
              {SET_LABELS.map((s) => (
                <span
                  key={s}
                  className="w-4 h-4 rounded-full border border-[#d6336c] text-[#b81d52] text-[8px] font-bold flex items-center justify-center leading-none"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>

          {/* 5. নিয়মাবলী & স্বাক্ষর */}
          <div className="col-span-3 flex flex-col gap-1.5">
            <div className="border border-[#d6336c] rounded-[3px] overflow-hidden flex-1">
              <div className="bg-[#e63956] text-white text-[9px] sm:text-[10px] font-black text-center py-0.5">
                নিয়মাবলী
              </div>
              <ol className="text-[7px] sm:text-[7.5px] leading-snug text-slate-800 p-1.5 space-y-0.5 font-medium">
                <li>১। বৃত্তাকার ঘরগুলো এমনভাবে ভরাট করতে হবে যাতে ভেতরের লেখাটি দেখা না যায়।</li>
                <li>২। উত্তরপত্রে অনাকাঙ্ক্ষিত দাগ দেয়া যাবে না।</li>
                <li>৩। উত্তরপত্র ভাঁজ করা যাবে না।</li>
                <li>৪। সেট কোডবিহীন উত্তরপত্র বাতিল হবে।</li>
              </ol>
            </div>
            <div className="border border-[#d6336c] rounded-[3px] h-16 flex flex-col justify-end items-center pb-1 px-1">
              <span className="text-[7.5px] sm:text-[8px] font-bold text-slate-800 text-center">
                কক্ষ পরিদর্শকের স্বাক্ষর তারিখসহ
              </span>
            </div>
          </div>
        </div>

        {/* Section Heading */}
        <div className="text-center py-1.5">
          <h3 className="text-xs sm:text-sm font-black text-slate-900 tracking-wide">
            বহুনির্বাচনি অভীক্ষার উত্তরপত্র
          </h3>
        </div>

        {/* Dynamic MCQ Grid */}
        <div
          className={`grid gap-1.5 ${
            numCols === 2
              ? "grid-cols-2"
              : numCols === 3
              ? "grid-cols-2 sm:grid-cols-3"
              : "grid-cols-2 sm:grid-cols-4"
          }`}
        >
          {columns.map((col, colIdx) => (
            <div
              key={colIdx}
              className="border border-[#d6336c] rounded-[3px] overflow-hidden bg-white"
            >
              <div className="grid grid-cols-12 bg-[#d6336c]/10 border-b border-[#d6336c] text-[#b81d52] text-[8.5px] font-black py-0.5">
                <div className="col-span-3 text-center border-r border-[#d6336c]/50">প্রশ্ন</div>
                <div className="col-span-9 text-center">উত্তর</div>
              </div>
              <div className="divide-y divide-[#d6336c]/15">
                {Array.from({ length: col.end - col.start + 1 }).map((_, rowIdx) => {
                  const qNum = col.start + rowIdx;
                  return (
                    <div
                      key={qNum}
                      className="grid grid-cols-12 items-center py-[2.5px] hover:bg-rose-50/40"
                    >
                      <div className="col-span-3 text-center text-[8px] font-bold text-slate-800 border-r border-[#d6336c]/40 leading-none">
                        {toBnDigits(qNum)}
                      </div>
                      <div className="col-span-9 flex items-center justify-around px-1">
                        {OPTIONS_BN.map((opt) => (
                          <span
                            key={opt}
                            className="w-[15px] h-[15px] rounded-full border border-[#d6336c] text-[#b81d52] text-[7.5px] font-bold flex items-center justify-center leading-none"
                          >
                            {opt}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Clean compact classic General OMR sheet (30 MCQ, black/gray style matching PDF right thumbnail).
 */
export function GeneralOmrSheet({
  schoolName,
  schoolAddress,
  schoolNameSize,
  addressSize,
  totalQuestions = 30,
}: OmrSheetProps) {
  const safeTotal = Math.max(1, Math.min(100, Math.floor(totalQuestions) || 30));
  const numCols = safeTotal <= 50 ? 2 : safeTotal <= 75 ? 3 : 4;
  const perCol = Math.ceil(safeTotal / numCols);
  const columns = Array.from({ length: numCols }, (_, i) => {
    const start = i * perCol + 1;
    const end = Math.min(safeTotal, (i + 1) * perCol);
    return { start, end };
  }).filter((c) => c.start <= c.end);

  return (
    <div className="bg-white text-slate-900 mx-auto w-full max-w-[680px] shadow-md print:shadow-none border border-slate-300 print:border-slate-800 p-5 sm:p-7 select-none font-sans">
      <div className="relative border-2 border-slate-800 p-4 sm:p-6">
        {/* Corner Registration Squares */}
        <span className="w-3.5 h-3.5 bg-black absolute top-1.5 left-1.5" />
        <span className="w-3.5 h-3.5 bg-black absolute top-1.5 right-1.5" />
        <span className="w-3.5 h-3.5 bg-black absolute bottom-1.5 left-1.5" />
        <span className="w-3.5 h-3.5 bg-black absolute bottom-1.5 right-1.5" />

        <div className="text-center border-b-2 border-slate-800 pb-3 mb-4">
          <h2
            className="font-black text-slate-950"
            style={{ fontSize: `${Math.max(13, Math.min(28, schoolNameSize + 4))}px` }}
          >
            {schoolName || "উদয়ন উচ্চ বিদ্যালয়"}
          </h2>
          <p
            className="font-bold text-slate-700 mt-0.5"
            style={{ fontSize: `${Math.max(10, Math.min(20, addressSize - 1))}px` }}
          >
            {schoolAddress || "জগন্নাথপুর, সুনামগঞ্জ"}
          </p>
          <p className="text-[11px] font-bold text-slate-600 mt-1">
            সাধারণ বহুনির্বাচনি উত্তরপত্র ({toBnDigits(safeTotal)} প্রশ্ন)
          </p>
        </div>

        {/* Student Info Lines */}
        <div className="grid grid-cols-12 gap-3 text-xs font-bold mb-5">
          <div className="col-span-6 border-b border-dotted border-slate-500 pb-1">নাম:</div>
          <div className="col-span-3 border-b border-dotted border-slate-500 pb-1">রোল:</div>
          <div className="col-span-3 border-b border-dotted border-slate-500 pb-1">বিভাগ:</div>
          <div className="col-span-5 border-b border-dotted border-slate-500 pb-1">বিষয়:</div>
          <div className="col-span-4 border-b border-dotted border-slate-500 pb-1">শ্রেণি:</div>
          <div className="col-span-3 border-b border-dotted border-slate-500 pb-1">সেট:</div>
        </div>

        {/* Dynamic MCQ Grid */}
        <div
          className={`grid gap-3 ${
            numCols === 2
              ? "grid-cols-1 sm:grid-cols-2"
              : numCols === 3
              ? "grid-cols-1 sm:grid-cols-3"
              : "grid-cols-2 sm:grid-cols-4"
          }`}
        >
          {columns.map((col, colIdx) => (
            <div key={colIdx} className="border border-slate-800 rounded-md overflow-hidden">
              <div className="grid grid-cols-12 bg-slate-100 border-b border-slate-800 text-[10px] font-black py-1">
                <div className="col-span-3 text-center border-r border-slate-400">প্রশ্ন</div>
                <div className="col-span-9 text-center">উত্তর</div>
              </div>
              <div className="divide-y divide-slate-200">
                {Array.from({ length: col.end - col.start + 1 }).map((_, idx) => {
                  const q = col.start + idx;
                  return (
                    <div key={q} className="grid grid-cols-12 items-center py-1.5">
                      <div className="col-span-3 text-center text-xs font-bold border-r border-slate-300">
                        {toBnDigits(q)}
                      </div>
                      <div className="col-span-9 flex items-center justify-around px-2">
                        {OPTIONS_BN.map((opt) => (
                          <span
                            key={opt}
                            className="w-5 h-5 rounded-full border border-slate-700 text-[10px] font-bold flex items-center justify-center"
                          >
                            {opt}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Miniature preview card for selecting Signature vs General OMR template.
 */
export function OmrTemplateThumbnail({
  kind,
  selected,
  onClick,
  label,
  compact = false,
}: {
  kind: OmrTemplateKind;
  selected?: boolean;
  onClick?: () => void;
  label: string;
  compact?: boolean;
}) {
  const isSig = kind === "signature";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative rounded-xl border-2 p-2 transition-all bg-white text-center flex flex-col items-center gap-1.5 ${
        onClick ? "cursor-pointer" : "cursor-default"
      } ${
        selected
          ? "border-emerald-500 ring-2 ring-emerald-100 shadow-sm"
          : "border-slate-200 hover:border-slate-300"
      }`}
    >
      {selected && (
        <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs z-10">
          <Check className="w-2.5 h-2.5 stroke-[3]" />
        </span>
      )}

      {/* Mini sheet illustration */}
      <div
        className={`w-full ${
          compact ? "h-20" : "h-24"
        } rounded border border-slate-200 bg-white p-1.5 flex flex-col justify-between relative overflow-hidden`}
      >
        {/* Corner squares */}
        <span className="w-1.5 h-1.5 bg-black absolute top-1 left-1" />
        <span className="w-1.5 h-1.5 bg-black absolute top-1 right-1" />
        <span className="w-1.5 h-1.5 bg-black absolute bottom-1 left-1" />
        <span className="w-1.5 h-1.5 bg-black absolute bottom-1 right-1" />

        {isSig ? (
          <>
            <div className="mx-auto w-3/5 h-1 bg-[#e63956] rounded-full mt-0.5" />
            <div className="mx-auto w-1/2 h-1 bg-slate-800 rounded-full" />
            <div className="grid grid-cols-5 gap-0.5 px-1 my-0.5">
              <div className="h-4 border border-[#d6336c] bg-rose-50/60" />
              <div className="col-span-2 h-4 border border-[#d6336c] bg-rose-50/60" />
              <div className="h-4 border border-[#d6336c] bg-rose-50/60" />
              <div className="h-4 border border-[#d6336c] bg-rose-50/40" />
            </div>
            <div className="grid grid-cols-4 gap-0.5 px-1 flex-1 pb-0.5">
              {Array.from({ length: 4 }).map((_, c) => (
                <div
                  key={c}
                  className="border border-[#d6336c]/80 bg-rose-100/50 flex flex-col justify-around py-0.5 px-0.5"
                >
                  {Array.from({ length: 6 }).map((__, r) => (
                    <div key={r} className="flex justify-between gap-[1px]">
                      <span className="w-1 h-1 rounded-full bg-[#d6336c]/50" />
                      <span className="w-1 h-1 rounded-full bg-[#d6336c]/50" />
                      <span className="w-1 h-1 rounded-full bg-[#d6336c]/50" />
                      <span className="w-1 h-1 rounded-full bg-[#d6336c]/50" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto w-3/5 h-1 bg-slate-700 rounded-full mt-1" />
            <div className="mx-auto w-2/5 h-0.5 bg-slate-400 rounded-full" />
            <div className="space-y-0.5 px-2 my-1">
              <div className="h-0.5 bg-slate-300 rounded" />
              <div className="h-0.5 bg-slate-300 rounded" />
            </div>
            <div className="grid grid-cols-2 gap-1 px-2 flex-1 pb-1">
              {[0, 1].map((c) => (
                <div key={c} className="flex flex-col justify-around py-0.5">
                  {Array.from({ length: 5 }).map((__, r) => (
                    <div key={r} className="flex items-center justify-between gap-0.5">
                      <span className="w-1.5 h-1 bg-slate-400 rounded-sm" />
                      <span className="w-1.5 h-1.5 rounded-full border border-slate-500" />
                      <span className="w-1.5 h-1.5 rounded-full border border-slate-500" />
                      <span className="w-1.5 h-1.5 rounded-full border border-slate-500" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <span className="text-[11px] font-bold text-slate-700 leading-tight">{label}</span>
    </button>
  );
}
