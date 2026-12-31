import React from "react";
import { Scissors } from "lucide-react";
import { toBanglaNum } from "../../data/banglaQuestions";
import type { CertificateSettings, StudentCertData } from "../../types/certificate";
import {
  CERTIFICATE_TEMPLATES,
  getCertFontFamily,
  getInstituteFontFamily,
  getPatternBg,
  getStudentFontFamily,
} from "../../data/certificateTemplates";
import { CertificateFrameOverlay } from "./CertificateFrames";

interface CertificateSheetProps {
  student: StudentCertData;
  settings: CertificateSettings;
  sheetRef?: React.Ref<HTMLDivElement>;
  className?: string;
  forPrint?: boolean;
}

export default function CertificateSheet({
  student,
  settings: s,
  sheetRef,
  className = "",
  forPrint = false,
}: CertificateSheetProps) {
  const tpl = CERTIFICATE_TEMPLATES[s.typeId];

  // Issue date DD / MM / YYYY in Bangla digits
  const now = new Date();
  const dateParts = s.issueDate
    ? s.issueDate.split("-")
    : [
        String(now.getFullYear()),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
      ];
  const dd = toBanglaNum(dateParts[2] || "31");
  const mm = toBanglaNum(dateParts[1] || "12");
  const yyyy = toBanglaNum(dateParts[0] || "2026");

  const baseFont = getCertFontFamily(s.certFont);
  const instFont = getInstituteFontFamily(s.instituteFont, s.certFont);
  const studFont = getStudentFontFamily(s.studentFont);

  const isFieldFilled = (val: string) => !s.blankMode && Boolean(val && val.trim());

  const tokenValue = (val: string) => (!s.blankMode && val && val.trim() ? val.trim() : "");

  const tokenKeyMap: Record<string, keyof StudentCertData> = {
    "{নাম}": "name",
    "{পিতা}": "father",
    "{মাতা}": "mother",
    "{গ্রাম}": "village",
    "{ডাকঘর}": "postOffice",
    "{উপজেলা}": "upazila",
    "{জেলা}": "district",
    "{জন্ম তারিখ}": "dob",
    "{শ্রেণি}": "className",
    "{রোল}": "roll",
    "{রেজিস্ট্রেশন}": "regNo",
    "{শিক্ষাবর্ষ}": "session",
    "{বিভাগ}": "group",
    "{পরীক্ষা}": "examName",
    "{বোর্ড}": "board",
    "{সাল}": "passingYear",
    "{জিপিএ}": "gpa",
    "{গ্রেড}": "grade",
    "{ভর্তির তারিখ}": "admissionDate",
    "{শেষ তারিখ}": "leavingDate",
    "{পরিশোধ}": "paidTill",
    "{কারণ}": "tcReason",
    "{অনুষ্ঠান}": "eventName",
    "{স্থান}": "position",
  };

  /**
   * Elastic full-width dotted field — stretches seamlessly from label to margin
   * like an authentic printed Bangladesh school certificate.
   */
  const renderElasticField = (
    key: string,
    rawVal: string,
    minWidthPx = 64,
    grow = 1
  ) => {
    const filled = rawVal.length > 0;
    return (
      <span
        key={key}
        className="inline-flex items-baseline justify-center border-b border-dotted border-slate-700 px-1.5 mx-1 leading-[1.35]"
        style={{
          flexGrow: grow,
          flexBasis: `${minWidthPx}px`,
          minWidth: `${minWidthPx}px`,
          fontFamily: filled ? studFont : baseFont,
          color: filled ? s.primaryColor : "transparent",
        }}
      >
        <span className={filled ? "font-bold whitespace-nowrap" : "select-none"}>
          {filled ? rawVal : "\u00A0"}
        </span>
      </span>
    );
  };

  /**
   * Renders each line of the certificate body as a crisp full-width justified row
   * with elastic dotted blanks stretching smoothly to the exact right edge.
   */
  const renderStructuredBody = () => {
    const isCenteredType = s.typeId === "merit" || s.typeId === "participation";
    const lines = s.customBody.split("\n");

    return (
      <div className="w-full space-y-2">
        {lines.map((line, lIdx) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={lIdx} className="h-2" />;

          const tokens = line.split(/(\{[^}]+\})/g).filter((t) => t !== "");
          const hasTokens = tokens.some((tk) => tk in tokenKeyMap);

          if (isCenteredType) {
            return (
              <div
                key={lIdx}
                className="flex flex-wrap items-baseline justify-center text-center gap-y-1.5"
              >
                {tokens.map((tk, tIdx) => {
                  if (tk in tokenKeyMap) {
                    const raw = tokenValue(student[tokenKeyMap[tk]]);
                    const isName = tk === "{নাম}";
                    return (
                      <span
                        key={tIdx}
                        className="inline-flex items-baseline justify-center border-b border-dotted border-slate-700 px-3 mx-1 leading-[1.35]"
                        style={{
                          minWidth: isName ? "280px" : "90px",
                          fontFamily: raw ? studFont : baseFont,
                          color: raw ? s.primaryColor : "transparent",
                          fontSize: isName ? "1.18em" : "1em",
                        }}
                      >
                        <span className={raw ? "font-bold" : "select-none"}>
                          {raw || "\u00A0"}
                        </span>
                      </span>
                    );
                  }
                  return (
                    <span key={tIdx} className="whitespace-pre-wrap">
                      {tk}
                    </span>
                  );
                })}
              </div>
            );
          }

          // Closing pure-text line without blanks
          if (!hasTokens) {
            return (
              <p
                key={lIdx}
                className={
                  lIdx === lines.length - 1
                    ? "text-center font-bold text-slate-900 pt-2"
                    : "text-left text-slate-900"
                }
              >
                {trimmed}
              </p>
            );
          }

          // Official full-width justified row with elastic dotted blanks
          return (
            <div
              key={lIdx}
              className="flex flex-nowrap items-baseline w-full text-slate-900 leading-normal"
            >
              {tokens.map((tk, tIdx) => {
                if (tk in tokenKeyMap) {
                  const fieldKey = tokenKeyMap[tk];
                  const raw = tokenValue(student[fieldKey]);
                  const weight =
                    tk === "{নাম}" || tk === "{কারণ}"
                      ? 3
                      : tk === "{পিতা}" || tk === "{মাতা}"
                      ? 2
                      : tk === "{পরীক্ষা}" || tk === "{রেজিস্ট্রেশন}" || tk === "{পরিশোধ}"
                      ? 1.5
                      : 1;
                  const minW =
                    tk === "{নাম}"
                      ? 160
                      : tk === "{পিতা}" || tk === "{মাতা}" || tk === "{কারণ}"
                      ? 110
                      : tk === "{গ্রাম}" || tk === "{ডাকঘর}" || tk === "{উপজেলা}" || tk === "{জেলা}"
                      ? 62
                      : tk === "{রোল}" || tk === "{জিপিএ}" || tk === "{গ্রেড}" || tk === "{সাল}"
                      ? 48
                      : 66;
                  return renderElasticField(`${lIdx}-${tIdx}`, raw, minW, weight);
                }
                return (
                  <span key={tIdx} className="shrink-0 whitespace-pre">
                    {tk}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  };

  /**
   * For prose-heavy certificates (commendation / character / study), keep smooth wrapping
   * with crisp justified paragraphs and clean underlined inline fills.
   */
  const renderProseBody = () => {
    const lines = s.customBody.split("\n");
    return (
      <div className="w-full space-y-2.5 text-justify">
        {lines.map((line, lIdx) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={lIdx} className="h-1" />;
          const tokens = line.split(/(\{[^}]+\})/g);
          const isClosingOnly = !tokens.some((tk) => tk in tokenKeyMap) && lIdx === lines.length - 1;
          return (
            <p
              key={lIdx}
              className={
                isClosingOnly
                  ? "text-center font-bold text-slate-900 pt-2"
                  : "text-justify text-slate-900"
              }
            >
              {tokens.map((tk, tIdx) => {
                if (tk in tokenKeyMap) {
                  const val = tokenValue(student[tokenKeyMap[tk]]);
                  const filled = isFieldFilled(student[tokenKeyMap[tk]]);
                  const dashLen =
                    tk === "{নাম}"
                      ? 28
                      : tk === "{পিতা}" || tk === "{মাতা}" || tk === "{কারণ}"
                      ? 22
                      : tk === "{গ্রাম}" || tk === "{ডাকঘর}" || tk === "{উপজেলা}" || tk === "{জেলা}"
                      ? 14
                      : tk === "{রেজিস্ট্রেশন}" || tk === "{জন্ম তারিখ}"
                      ? 15
                      : 10;
                  return (
                    <span
                      key={tIdx}
                      className="inline-block border-b border-dotted border-slate-700 px-1.5 mx-0.5 text-center leading-[1.2]"
                      style={{
                        minWidth: `${dashLen * 5.2}px`,
                        fontFamily: filled ? studFont : baseFont,
                        color: filled ? s.primaryColor : "transparent",
                      }}
                    >
                      <span className={filled ? "font-bold" : "select-none"}>
                        {filled ? val : "\u00A0"}
                      </span>
                    </span>
                  );
                }
                return <span key={tIdx}>{tk}</span>;
              })}
            </p>
          );
        })}
      </div>
    );
  };

  const renderTitle = () => {
    const titleText = s.customTitle || tpl.title;
    const baseStyle: React.CSSProperties = {
      fontSize: `${s.titleFontSize}px`,
      color: s.primaryColor,
      fontFamily: instFont,
    };

    switch (s.titleStyle) {
      case "ribbon":
        return (
          <div className="flex justify-center my-2">
            <span
              className="px-10 py-1 font-bold text-white shadow-xs"
              style={{
                fontSize: `${s.titleFontSize}px`,
                backgroundColor: s.primaryColor,
                fontFamily: instFont,
                clipPath: "polygon(0 0, 100% 0, 93% 50%, 100% 100%, 0 100%, 7% 50%)",
              }}
            >
              {titleText}
            </span>
          </div>
        );
      case "pill":
        return (
          <div className="flex justify-center my-2">
            <span
              className="px-8 py-1 rounded-full font-bold text-white"
              style={{
                fontSize: `${s.titleFontSize}px`,
                backgroundColor: s.primaryColor,
                fontFamily: instFont,
              }}
            >
              {titleText}
            </span>
          </div>
        );
      case "outline":
        return (
          <div className="flex justify-center my-2">
            <span
              className="px-7 py-0.5 rounded-lg border-2 font-bold"
              style={{ ...baseStyle, borderColor: s.primaryColor }}
            >
              {titleText}
            </span>
          </div>
        );
      case "line":
        return (
          <div className="flex items-center justify-center gap-4 my-2">
            <span className="h-[1.5px] w-24" style={{ backgroundColor: s.secondaryColor }} />
            <span className="font-bold" style={baseStyle}>
              {titleText}
            </span>
            <span className="h-[1.5px] w-24" style={{ backgroundColor: s.secondaryColor }} />
          </div>
        );
      case "diamond_line":
        return (
          <div className="flex items-center justify-center gap-3 my-2">
            <span className="h-[1.5px] w-20" style={{ backgroundColor: s.secondaryColor }} />
            <span className="text-[11px] leading-none" style={{ color: s.secondaryColor }}>
              ◆
            </span>
            <span className="font-bold" style={baseStyle}>
              {titleText}
            </span>
            <span className="text-[11px] leading-none" style={{ color: s.secondaryColor }}>
              ◆
            </span>
            <span className="h-[1.5px] w-20" style={{ backgroundColor: s.secondaryColor }} />
          </div>
        );
      case "plaque":
        return (
          <div className="flex justify-center my-2">
            <span
              className="px-9 py-1 font-bold text-white"
              style={{
                fontSize: `${s.titleFontSize}px`,
                backgroundColor: s.primaryColor,
                fontFamily: instFont,
                clipPath: "polygon(7% 0%, 93% 0%, 100% 50%, 93% 100%, 7% 100%, 0% 50%)",
              }}
            >
              {titleText}
            </span>
          </div>
        );
      case "hexagon":
        return (
          <div className="flex justify-center my-2">
            <span
              className="px-9 py-1 font-bold text-white"
              style={{
                fontSize: `${s.titleFontSize}px`,
                backgroundColor: s.primaryColor,
                fontFamily: instFont,
                clipPath: "polygon(10% 0%, 90% 0%, 100% 50%, 90% 100%, 10% 100%, 0% 50%)",
              }}
            >
              {titleText}
            </span>
          </div>
        );
      case "plain":
        return (
          <h2 className="text-center font-bold my-2" style={baseStyle}>
            {titleText}
          </h2>
        );
      case "underline":
      default:
        return (
          <div className="text-center my-2">
            <span
              className="inline-block font-bold border-b-2 pb-0.5 px-3"
              style={{ ...baseStyle, borderColor: s.primaryColor }}
            >
              {titleText}
            </span>
          </div>
        );
    }
  };

  // Only show user-uploaded logo (never default fake vector emblems)
  const hasUploadedLogo = s.showLogo && Boolean(s.logoUrl);
  // Balance header symmetrically when either logo or grading table is shown
  const showHeaderSideSlots = hasUploadedLogo || s.showGradingTable;
  const useProseLayout =
    s.typeId === "commendation" || s.typeId === "character" || s.typeId === "study";

  return (
    <div
      ref={sheetRef}
      className={`certificate-sheet bg-white shadow-xl flex select-none box-border overflow-hidden ${
        forPrint
          ? "w-full max-w-[285mm] min-h-[188mm] shadow-none"
          : "w-[960px] min-h-[620px] shrink-0"
      } ${className}`}
      style={{
        backgroundColor: s.paperColor,
        fontFamily: baseFont,
      }}
    >
      {/* LEFT COUNTERFOIL (মুড়ি / অফিস কপি) */}
      {s.showCounterfoil && (
        <div
          className={`w-[192px] shrink-0 p-3.5 text-[10px] flex flex-col justify-between relative box-border ${
            s.showCutLine
              ? "border-r-2 border-dashed border-slate-400"
              : "border-r border-slate-200"
          }`}
          style={{ backgroundColor: s.paperColor }}
        >
          {s.showCutLine && (
            <span
              className="absolute -right-[10px] top-1/2 -translate-y-1/2 bg-white text-slate-500 p-0.5 rounded-full"
              aria-hidden="true"
            >
              <Scissors className="w-3.5 h-3.5 -rotate-90" />
            </span>
          )}

          <div className="space-y-2">
            <div className="text-center border-b border-slate-200 pb-2">
              {hasUploadedLogo && (
                <img
                  src={s.logoUrl}
                  alt="Logo"
                  className="w-9 h-9 object-contain mx-auto mb-1"
                />
              )}
              <p
                className="font-bold text-[11.5px] leading-tight"
                style={{ color: s.primaryColor, fontFamily: instFont }}
              >
                {s.instituteName || "প্রতিষ্ঠানের নাম"}
              </p>
              <p className="text-[9.5px] font-bold text-slate-600 mt-0.5">
                {s.customTitle || tpl.title} (অফিস কপি)
              </p>
            </div>

            <div className="space-y-1.5 text-slate-700 leading-snug">
              <div className="flex items-end gap-1">
                <span className="font-bold shrink-0">ক্রমিক নং:</span>
                <span className="flex-1 border-b border-dotted border-slate-600 text-[9.5px] min-h-[13px] font-bold">
                  {student.serialNo}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="font-bold shrink-0">তারিখ:</span>
                <span className="font-bold text-slate-900">
                  {dd}/{mm}/{yyyy}
                </span>
              </div>

              {tpl.counterfoilFields.map((field) => {
                const rawVal = !s.blankMode ? student[field.key] : "";
                return (
                  <div key={field.key} className="space-y-0.5">
                    <span className="text-[9.5px] text-slate-600 block">{field.label}:</span>
                    <div
                      className="border-b border-dotted border-slate-600 min-h-[13px] font-bold text-[9.5px]"
                      style={{ color: s.primaryColor, fontFamily: rawVal ? studFont : baseFont }}
                    >
                      {rawVal}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="text-center pt-4">
            <div className="border-t border-slate-500 pt-1 text-[9.5px] font-bold text-slate-700">
              গ্রহীতার স্বাক্ষর
            </div>
          </div>
        </div>
      )}

      {/* MAIN CERTIFICATE CANVAS */}
      <div
        className="flex-1 min-w-0 p-3 relative flex flex-col box-border"
        style={{
          backgroundColor: s.paperColor,
          backgroundImage: getPatternBg(s.patternId, s.primaryColor, 1),
        }}
      >
        {/* Safe inner margin clears all ornate scalloped SVG frames on all 4 sides */}
        <div className="flex-1 relative px-12 py-9 flex flex-col justify-between box-border overflow-hidden">
          {/* Ornate SVG Frame Border */}
          <CertificateFrameOverlay
            frameId={s.frameId}
            primaryColor={s.primaryColor}
            secondaryColor={s.secondaryColor}
          />

          {/* Explicit User-Selected Watermark ONLY */}
          {s.watermarkMode === "logo" && s.logoUrl ? (
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
              style={{ opacity: s.watermarkOpacity / 100 }}
            >
              <img
                src={s.logoUrl}
                alt="Watermark"
                className="w-56 h-56 object-contain"
              />
            </div>
          ) : s.watermarkMode === "name" ? (
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
              style={{ opacity: s.watermarkOpacity / 100 }}
            >
              <span
                className="text-4xl font-bold -rotate-24 text-center px-10"
                style={{ color: s.primaryColor, fontFamily: instFont }}
              >
                {s.instituteName || "প্রতিষ্ঠানের নাম"}
              </span>
            </div>
          ) : null}

          {/* HEADER BLOCK (Cleanly Inset & Symmetrically Centered) */}
          <div className="relative z-10 flex items-start justify-between gap-3 pt-1 w-full">
            {showHeaderSideSlots && (
              <div className="w-[122px] shrink-0 flex items-center justify-start pt-0.5">
                {hasUploadedLogo && (
                  <img
                    src={s.logoUrl}
                    alt="Institute Logo"
                    className="w-16 h-16 object-contain rounded-lg border border-slate-200/80 bg-white/90 p-1 shadow-xs"
                  />
                )}
              </div>
            )}

            <div className="flex-1 min-w-0 text-center leading-snug px-1">
              {tpl.govHeader && (
                <div className="text-[11px] font-bold text-slate-800 leading-[1.3] mb-1">
                  {tpl.govHeader.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
              )}
              <h1
                className="font-bold tracking-normal break-words"
                style={{
                  fontSize: `${s.instituteFontSize}px`,
                  color: s.primaryColor,
                  fontFamily: instFont,
                  lineHeight: 1.2,
                }}
              >
                {s.instituteName || "প্রতিষ্ঠানের নাম"}
              </h1>
              <p className="text-[11.5px] font-medium text-slate-700 mt-0.5">
                {s.instituteAddress}
              </p>
              <p className="text-[10.5px] text-slate-600">
                মোবাইল: {s.instituteMobile}
                {s.establishedYear ? ` • স্থাপিত: ${s.establishedYear}` : ""}
                {s.eiinCode ? ` • কোড: ${s.eiinCode}` : ""}
              </p>
            </div>

            {showHeaderSideSlots && (
              <div className="w-[122px] shrink-0 flex justify-end pt-0.5">
                {s.showGradingTable && (
                  <table className="w-full text-[7.5px] border border-slate-700 text-center bg-white/95 border-collapse table-fixed">
                    <thead className="font-bold bg-slate-100/90" style={{ color: s.primaryColor }}>
                      <tr>
                        <th className="border border-slate-700 px-0.5 py-0.5 w-[38%]">নম্বর</th>
                        <th className="border border-slate-700 px-0.5 py-0.5 w-[22%]">গ্রেড</th>
                        <th className="border border-slate-700 px-0.5 py-0.5 w-[40%]">
                          {tpl.isPrimary ? "মাত্রা" : "পয়েন্ট"}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="text-slate-800 font-medium">
                      {tpl.isPrimary ? (
                        <>
                          <tr>
                            <td className="border border-slate-700 py-[1px]">৮০-১০০%</td>
                            <td className="border border-slate-700 font-bold">ক</td>
                            <td className="border border-slate-700">অতি উত্তম</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 py-[1px]">৬০-৭৯%</td>
                            <td className="border border-slate-700 font-bold">খ</td>
                            <td className="border border-slate-700">উত্তম</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 py-[1px]">৪০-৫৯%</td>
                            <td className="border border-slate-700 font-bold">গ</td>
                            <td className="border border-slate-700">সন্তোষজনক</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 py-[1px]">৪০%-এর কম</td>
                            <td className="border border-slate-700 font-bold">ঘ</td>
                            <td className="border border-slate-700">অগ্রগতি</td>
                          </tr>
                        </>
                      ) : (
                        <>
                          <tr>
                            <td className="border border-slate-700 py-[0.5px]">৮০-১০০</td>
                            <td className="border border-slate-700 font-bold">A+</td>
                            <td className="border border-slate-700">৫.০০</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 py-[0.5px]">৭০-৭৯</td>
                            <td className="border border-slate-700 font-bold">A</td>
                            <td className="border border-slate-700">৪.০০</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 py-[0.5px]">৬০-৬৯</td>
                            <td className="border border-slate-700 font-bold">A-</td>
                            <td className="border border-slate-700">৩.৫০</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 py-[0.5px]">৫০-৫৯</td>
                            <td className="border border-slate-700 font-bold">B</td>
                            <td className="border border-slate-700">৩.০০</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 py-[0.5px]">৪০-৪৯</td>
                            <td className="border border-slate-700 font-bold">C</td>
                            <td className="border border-slate-700">২.০০</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 py-[0.5px]">৩৩-৩৯</td>
                            <td className="border border-slate-700 font-bold">D</td>
                            <td className="border border-slate-700">১.০০</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 py-[0.5px]">০-৩২</td>
                            <td className="border border-slate-700 font-bold">F</td>
                            <td className="border border-slate-700">০.০০</td>
                          </tr>
                        </>
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>

          {/* SERIAL & DATE ROW */}
          <div className="relative z-10 flex items-center justify-between text-[11px] font-bold mt-2">
            {s.showSerial ? (
              <div className="flex items-center gap-1.5">
                <span style={{ color: s.primaryColor }}>ক্রমিক নং:</span>
                <span
                  className="inline-flex items-center justify-center min-w-[74px] h-6 rounded px-2 border bg-white/95"
                  style={{ borderColor: s.primaryColor, color: s.primaryColor }}
                >
                  {student.serialNo}
                </span>
              </div>
            ) : (
              <span />
            )}

            {s.showDate && (
              <div className="flex items-center gap-1">
                <span style={{ color: s.primaryColor }}>তারিখ:</span>
                <span
                  className="border rounded px-1.5 py-0.5 bg-white/95 text-slate-900"
                  style={{ borderColor: s.primaryColor }}
                >
                  {dd}
                </span>
                <span
                  className="border rounded px-1.5 py-0.5 bg-white/95 text-slate-900"
                  style={{ borderColor: s.primaryColor }}
                >
                  {mm}
                </span>
                <span
                  className="border rounded px-1.5 py-0.5 bg-white/95 text-slate-900"
                  style={{ borderColor: s.primaryColor }}
                >
                  {yyyy}
                </span>
              </div>
            )}
          </div>

          {/* TITLE */}
          <div className="relative z-10">{renderTitle()}</div>

          {/* MAIN BODY (Elastic Full-Width Official Format) */}
          <div
            className="relative z-10 text-slate-900 my-1.5 w-full"
            style={{
              fontSize: `${s.bodyFontSize}px`,
              lineHeight: s.lineHeight,
            }}
          >
            {useProseLayout ? renderProseBody() : renderStructuredBody()}
          </div>

          {/* FOOTER: SIGNATURES & SEAL */}
          <div className="relative z-10 flex items-end justify-between pt-5 pb-1 text-[10.5px]">
            <div className="w-40 text-center">
              {s.showLeftSign && (
                <>
                  {s.leftSignImg && (
                    <img
                      src={s.leftSignImg}
                      alt="Left Signature"
                      className="h-9 mx-auto object-contain mb-0.5"
                    />
                  )}
                  <div className="h-5 border-b border-slate-600/80 w-32 mx-auto mb-1" />
                  <p className="font-bold text-slate-800">{s.leftSignTitle}</p>
                  {s.leftSignName && (
                    <p className="text-[9.5px] text-slate-600">{s.leftSignName}</p>
                  )}
                </>
              )}
            </div>

            {s.showSeal ? (
              <div className="w-12 h-12 rounded-full border border-dashed border-slate-400/70 flex items-center justify-center text-[10px] text-slate-400">
                সীল
              </div>
            ) : (
              <div className="w-12" />
            )}

            <div className="w-44 text-center">
              {s.showRightSign && (
                <>
                  {s.rightSignImg ? (
                    <img
                      src={s.rightSignImg}
                      alt="Right Signature"
                      className="h-9 mx-auto object-contain mb-0.5"
                    />
                  ) : (
                    <div className="h-5 border-b border-slate-600/80 w-36 mx-auto mb-1" />
                  )}
                  <p className="font-bold text-slate-800">{s.rightSignTitle}</p>
                  {s.rightSignName && (
                    <p className="text-[9.5px] text-slate-600">{s.rightSignName}</p>
                  )}
                  {(tpl.isPrimary || tpl.isSecondary) && (
                    <>
                      <p className="text-[9px] text-slate-600">{s.instituteName}</p>
                      <p className="text-[8.5px] text-slate-500">
                        মোবাইল: {s.instituteMobile}
                      </p>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
