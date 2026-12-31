import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BankQuestion,
  BANGLA_LETTERS,
  normalizeBnText,
  toBanglaNum,
} from "../data/banglaQuestions";
import {
  WizardConfig,
  PaperInspectorSettings,
  DEFAULT_INSPECTOR_SETTINGS,
  getAllowedQuestionKinds,
} from "../types/paperSettings";
import MathRenderer from "./MathRenderer";
import PaperWatermarkOverlay, {
  WatermarkControlsPanel,
} from "./PaperWatermarkOverlay";
import {
  Download,
  Plus,
  Shuffle,
  Trash2,
  ArrowLeftRight,
  Pencil,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  X,
  AlertTriangle,
  Settings,
  SlidersHorizontal,
  Palette,
  Copy,
  Presentation,
  RotateCcw,
  Printer,
  Lock,
} from "lucide-react";
import { DEMO_SCHOOL_NAME } from "../config/access";
import { exportElementToPdf, getPaperPixelDimensions } from "../utils/pdfExport";
import { printElementCleanly } from "../utils/printPaper";
import { packFlowItemsIntoPages, PaginatedPage } from "../utils/paperPagination";
import {
  FONT_UPDATED_EVENT,
  FontSettings,
  loadFontSettings,
  saveFontSettings,
  resolveFontCssStack,
} from "../utils/customFont";

interface Props {
  config: WizardConfig;
  setConfig: React.Dispatch<React.SetStateAction<WizardConfig>>;
  allQuestions: BankQuestion[];
  selectedIds: string[];
  setSelectedIds: React.Dispatch<React.SetStateAction<string[]>>;
  onAddMoreQuestions: () => void;
  schoolLogo?: string | null;
  isSchoolNameLocked?: boolean;
}

const HIGHLIGHT_SWATCHES = ["#fef3c7", "#d1fae5", "#e0f2fe", "#fce7f3"];
const INFO_SWATCHES = ["#64748b", "#0f766e", "#b45309", "#be123c"];

export default function Step4PaperStudio({
  config,
  setConfig,
  allQuestions,
  selectedIds,
  setSelectedIds,
  onAddMoreQuestions,
  schoolLogo,
  isSchoolNameLocked = false,
}: Props) {
  const [questionsMap, setQuestionsMap] = useState<Record<string, BankQuestion>>(() => {
    const map: Record<string, BankQuestion> = {};
    allQuestions.forEach((q) => (map[q.id] = q));
    return map;
  });

  useEffect(() => {
    setQuestionsMap((prev) => {
      const next = { ...prev };
      allQuestions.forEach((q) => {
        if (!next[q.id]) next[q.id] = q;
      });
      return next;
    });
  }, [allQuestions]);

  const mapGlobalToStudioFont = (df: FontSettings["defaultFont"]): PaperInspectorSettings["fontFamily"] => {
    if (df === "custom") return "Custom";
    if (df === "kalpurush") return "Kalpurush";
    if (df === "nikosh") return "Nikosh";
    if (df === "notoserif") return "Noto Serif Bengali";
    if (df === "hindsiliguri") return "Hind Siliguri";
    if (df === "notosans") return "Noto Sans Bengali";
    if (df === "sutonnymj") return "SutonnyMJ";
    return "SolaimanLipi";
  };

  const [s, setS] = useState<PaperInspectorSettings>(() => {
    const fs = loadFontSettings();
    return {
      ...DEFAULT_INSPECTOR_SETTINGS,
      showLogo: schoolLogo ? true : DEFAULT_INSPECTOR_SETTINGS.showLogo,
      fontFamily: mapGlobalToStudioFont(fs.defaultFont),
    };
  });
  const [editingQuestion, setEditingQuestion] = useState<BankQuestion | null>(null);
  const [showPageSetup, setShowPageSetup] = useState(false);
  const [showHighlightPalette, setShowHighlightPalette] = useState(false);
  const [showInfoPalette, setShowInfoPalette] = useState(false);
  const [showResetBar, setShowResetBar] = useState(false);
  const [expandedBranding, setExpandedBranding] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [globalFontSettings, setGlobalFontSettings] = useState<FontSettings>(() => loadFontSettings());
  const [paginatedPages, setPaginatedPages] = useState<PaginatedPage[]>([
    { pageIndex: 0, columns: [[]] },
  ]);

  const paperStackRef = useRef<HTMLDivElement | null>(null);
  const measureHostRef = useRef<HTMLDivElement | null>(null);

  const paperDims = useMemo(
    () =>
      getPaperPixelDimensions(
        s.paperSize.toLowerCase() as "a4" | "letter" | "legal" | "a5",
        "portrait"
      ),
    [s.paperSize]
  );

  useEffect(() => {
    const syncFont = (settings: FontSettings) => {
      setGlobalFontSettings(settings);
      setS((prev) => ({
        ...prev,
        fontFamily: mapGlobalToStudioFont(settings.defaultFont),
      }));
    };
    const onFontUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<FontSettings>).detail;
      if (detail) syncFont(detail);
    };
    window.addEventListener(FONT_UPDATED_EVENT, onFontUpdated);
    return () => window.removeEventListener(FONT_UPDATED_EVENT, onFontUpdated);
  }, []);

  const totalPageCount = paginatedPages.length;
  const fitsSinglePage = totalPageCount === 1 && s.copiesPerPage === 1;

  // ঐচ্ছিক ১-পেইজে অটো-ফিট প্রিসেট (ডান পাশের গ্যাপ প্যানেল থেকে ব্যবহারযোগ্য)
  const handleAutoFitOnePage = () => {
    setS((prev) => ({
      ...prev,
      questionGap: Math.max(0, prev.questionGap - 2),
      optionGap: Math.max(0, prev.optionGap - 1),
      sectionGap: Math.max(2, prev.sectionGap - 3),
      lineHeight: Math.max(1.12, Number((prev.lineHeight - 0.08).toFixed(2))),
      pageMarginMm: Math.max(5, prev.pageMarginMm - 2),
      fontSize: Math.max(10, Number((prev.fontSize - 0.5).toFixed(1))),
    }));
  };

  const executePdfExport = async () => {
    if (!paperStackRef.current) return;
    setIsExportingPdf(true);
    setExportError(null);
    try {
      const safeName = `${config.subject || "question"}_${config.className || "paper"}`.replace(/\s+/g, "_");
      await exportElementToPdf({
        element: paperStackRef.current,
        filename: `${safeName}_প্রশ্নপত্র.pdf`,
        orientation: "portrait",
        paperFormat: s.paperSize.toLowerCase() as "a4" | "letter" | "legal" | "a5",
        pagebreak: { mode: ["css", "legacy"] },
        exactPageCount: fitsSinglePage ? 1 : undefined,
      });
    } catch (err) {
      console.error("Studio PDF Export Error:", err);
      setExportError("PDF ডাউনলোডে সমস্যা হয়েছে। ‘প্রিন্ট’ বাটন থেকে Save as PDF নির্বাচন করুন।");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const executeBrowserPrint = async () => {
    setExportError(null);
    if (!paperStackRef.current) {
      try {
        window.print();
      } catch {
        setExportError("প্রিন্ট ডায়ালগ খোলা যায়নি। ‘ডাউনলোড (PDF)’ বাটন থেকে PDF নামিয়ে প্রিন্ট করুন।");
      }
      return;
    }

    setIsPrinting(true);
    try {
      const ok = await printElementCleanly({
        element: paperStackRef.current,
        paperSize: s.paperSize,
        pageMarginMm: s.pageMarginMm,
        title: `${config.subject || "প্রশ্নপত্র"} - ${config.className || ""}`.trim(),
      });
      if (!ok) {
        // Fallback: synchronous direct print with exact @page margin
        const existing = document.getElementById("ishkool-dynamic-page-style");
        if (existing) existing.remove();
        const styleEl = document.createElement("style");
        styleEl.id = "ishkool-dynamic-page-style";
        styleEl.media = "print";
        styleEl.textContent = `@page { size: ${s.paperSize} portrait; margin: 0mm; } .question-paper-sheet[data-exact-print="true"] { padding: ${s.pageMarginMm}mm !important; }`;
        document.head.appendChild(styleEl);
        const cleanup = () => {
          styleEl.remove();
          window.removeEventListener("afterprint", cleanup);
        };
        window.addEventListener("afterprint", cleanup);
        window.print();
        window.setTimeout(cleanup, 3000);
      }
    } catch {
      setExportError("প্রিন্ট ডায়ালগ খোলা যায়নি। ‘ডাউনলোড (PDF)’ বাটন থেকে PDF নামিয়ে প্রিন্ট করুন।");
    } finally {
      setIsPrinting(false);
    }
  };

  const handleDownloadPdf = () => {
    void executePdfExport();
  };

  const handlePrintClick = () => {
    void executeBrowserPrint();
  };

  useEffect(() => {
    if (schoolLogo) {
      setS((prev) => (prev.showLogo ? prev : { ...prev, showLogo: true }));
    }
  }, [schoolLogo]);

  const toggle = (key: keyof PaperInspectorSettings) => {
    setS((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const selectedQuestions = selectedIds
    .map((id) => questionsMap[id])
    .filter(Boolean);

  const duplicateStems = useMemo(() => {
    if (!s.detectDuplicates) return new Set<string>();
    const counts = new Map<string, number>();
    for (const q of selectedQuestions) {
      const norm = q.stem.trim().toLowerCase();
      counts.set(norm, (counts.get(norm) || 0) + 1);
    }
    const dups = new Set<string>();
    counts.forEach((cnt, stem) => {
      if (cnt > 1) dups.add(stem);
    });
    return dups;
  }, [s.detectDuplicates, selectedQuestions]);

  const mcqList = selectedQuestions.filter((q) => q.kind === "বহুনির্বাচনী");
  const cqList = selectedQuestions.filter((q) => q.kind === "সৃজনশীল");
  const shortList = selectedQuestions.filter((q) => q.kind === "সংক্ষিপ্ত");
  const hasOnlyShort = shortList.length > 0 && cqList.length === 0 && mcqList.length === 0;
  const effectiveColumns: 1 | 2 | 3 = hasOnlyShort ? s.shortColumns : s.columns;

  // প্রকৃত নির্বাচিত প্রশ্ন অনুযায়ী পূর্ণমান স্বয়ংক্রিয় হিসাব
  const totalPaperMarks =
    shortList.length * (config.shortMark || 0) +
    cqList.length * (config.cqMark || 0) +
    mcqList.length * (config.mcqMark || 0);

  // প্রকৃত পেজ সংখ্যা
  const estimatedPages = totalPageCount;

  // হোভার টুলবার: Auto প্রশ্ন বদল (বর্তমান বিষয়/টাইপ লকের মধ্যেই)
  const handleAutoReplace = (id: string) => {
    const allowed = getAllowedQuestionKinds(config.questionType);
    const targetSub = normalizeBnText(config.subject);
    const targetChapters = config.chapters.map(normalizeBnText);
    const current = questionsMap[id];
    const strictUnused = allQuestions.filter((q) => {
      if (selectedIds.includes(q.id)) return false;
      if (normalizeBnText(q.subject) !== targetSub) return false;
      if (targetChapters.length > 0 && !targetChapters.includes(normalizeBnText(q.chapter))) {
        return false;
      }
      if (!allowed.includes(q.kind)) return false;
      if (current && q.kind !== current.kind) return false;
      return true;
    });
    const fallbackUnused =
      strictUnused.length > 0
        ? strictUnused
        : allQuestions.filter(
            (q) =>
              !selectedIds.includes(q.id) &&
              normalizeBnText(q.subject) === targetSub &&
              allowed.includes(q.kind)
          );
    if (fallbackUnused.length === 0) return;
    const randomQ = fallbackUnused[Math.floor(Math.random() * fallbackUnused.length)];
    setSelectedIds((prev) => prev.map((x) => (x === id ? randomQ.id : x)));
  };

  // হোভার টুলবার: Exchange (পরের প্রশ্নের সাথে স্থান বদল)
  const handleExchange = (id: string) => {
    const idx = selectedIds.indexOf(id);
    if (idx === -1 || selectedIds.length < 2) return;
    const nextIdx = (idx + 1) % selectedIds.length;
    const copy = [...selectedIds];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    setSelectedIds(copy);
  };

  // সেট কোড শাফল
  const handleShuffle = () => {
    const sets = ["ক", "খ", "গ", "ঘ"];
    setS((prev) => ({
      ...prev,
      setCode: sets[(sets.indexOf(prev.setCode) + 1) % sets.length],
    }));
    setSelectedIds((prev) => [...prev].sort(() => Math.random() - 0.5));
  };

  // অপশন লেবেল ফরম্যাটার
  const renderOptionLabel = (letter: string) => {
    if (s.optionStyle === "circle") {
      return (
        <span className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-slate-800 text-[10px] shrink-0">
          {letter}
        </span>
      );
    }
    if (s.optionStyle === "dot") return <span className="shrink-0">{letter}.</span>;
    if (s.optionStyle === "rparen") return <span className="shrink-0">{letter})</span>;
    return <span className="shrink-0">({letter})</span>;
  };

  // অপশন কলাম ক্লাস (Auto / compact / 1x4 / 2x2 / 4x1)
  const getOptionGridClass = (options: string[]) => {
    if (s.optionLayout === "1x4") return "grid grid-cols-1";
    if (s.optionLayout === "2x2") return "grid grid-cols-2";
    if (s.optionLayout === "4x1") return "grid grid-cols-4";
    if (s.optionLayout === "compact") return "flex flex-wrap gap-x-3 gap-y-0.5";
    const maxLen = Math.max(...options.map((o) => o.length));
    return maxLen > 24 ? "grid grid-cols-1" : "grid grid-cols-2";
  };

  const paperWidthClass =
    s.paperSize === "A5"
      ? "max-w-[559px]"
      : s.paperSize === "A4"
      ? "max-w-[794px]"
      : "max-w-[816px]";

  const fontCss = resolveFontCssStack(
    s.fontFamily === "Custom" ? "custom" : s.fontFamily,
    globalFontSettings
  );

  const copiesArray = Array.from({ length: s.copiesPerPage });
  const copySetCodes = ["ক", "খ", "গ"];

  const renderSwitch = (active: boolean, onClick: () => void, ariaLabel: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label={ariaLabel}
      onClick={onClick}
      className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full border-2 border-transparent transition-colors cursor-pointer ${
        active ? "bg-teal-600" : "bg-slate-200"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
          active ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );

  const renderSectionHeader = (title: string) => (
    <div className="bg-teal-50/90 border-l-4 border-teal-500 px-3 py-2 rounded-xs">
      <h4 className="text-[13px] font-extrabold text-slate-900 tracking-tight">{title}</h4>
    </div>
  );

  const renderRowCard = (
    key: keyof PaperInspectorSettings,
    label: string,
    extraRight?: React.ReactNode
  ) => (
    <div
      key={key}
      className="bg-slate-50/90 border border-slate-200/80 rounded-lg px-3 py-2 flex items-center justify-between gap-2"
    >
      <span className="font-semibold text-slate-800 text-[12px] truncate">{label}</span>
      <div className="flex items-center gap-2 shrink-0">
        {extraRight}
        {renderSwitch(s[key] as boolean, () => toggle(key), label)}
      </div>
    </div>
  );

  // প্রতিটি পেজ-কার্ড ও অফ-স্ক্রিন মেজারারে হুবহু একই হেডার/ফুটার ব্যবহার
  const renderHeaderBlock = (currentSetCode: string, interactive: boolean) => {
    if (!s.showHeader && !s.showStudentInfo && !s.showMarksBox && !s.showInstructions) {
      return null;
    }
    return (
      <div>
        {s.showHeader && (
          <div className="border-b border-slate-400 pb-1.5 mb-2 relative">
            <div className="flex items-center justify-center gap-2.5">
              {s.showLogo && schoolLogo && (
                <img
                  src={schoolLogo}
                  alt="Logo"
                  className="w-10 h-10 object-contain"
                  referrerPolicy="no-referrer"
                />
              )}
              <div className="text-center leading-snug">
                <h1
                  className={`leading-tight ${s.headerBold ? "font-bold" : "font-semibold"}`}
                  style={{ fontSize: `${s.headerFontSize}px` }}
                  contentEditable={interactive && s.editingMode && !isSchoolNameLocked}
                  suppressContentEditableWarning
                >
                  {isSchoolNameLocked ? DEMO_SCHOOL_NAME : config.instituteName}
                </h1>
                {config.instituteAddress && (
                  <p
                    className="text-[11px] text-slate-600 font-medium"
                    contentEditable={interactive && s.editingMode}
                    suppressContentEditableWarning
                  >
                    {config.instituteAddress}
                  </p>
                )}
                {s.showProgramName && (
                  <p className="text-[12.5px] font-semibold">{config.examName}</p>
                )}
                {s.showClassName && (
                  <p className="text-[13px] font-semibold">{config.className}</p>
                )}
                {s.showSubjectName && (
                  <p className="text-[12.5px] font-medium">{config.subject}</p>
                )}
                {s.showChapterName && (
                  <p className="text-[11px] text-slate-600">
                    {config.chapters.join(", ")}
                  </p>
                )}
                {s.sheetMode && (
                  <span className="inline-block mt-1 px-2.5 pt-[3px] pb-[5px] bg-slate-900 text-white text-[10px] font-bold leading-[1.35] rounded align-middle">
                    লেকচার / অনুশীলন শিট
                  </span>
                )}
                {s.showAnswerSheet && (
                  <span className="inline-block mt-1 ml-1 px-3 pt-[3px] pb-[5px] border border-slate-900 bg-slate-100 text-slate-900 text-[10px] font-bold leading-[1.35] rounded align-middle">
                    উত্তরসহ সমাধান শিট (গাইড ফরম্যাট)
                  </span>
                )}
              </div>
            </div>

            {s.showSetCode && (
              <div className="sm:absolute right-0 top-1 flex justify-center mt-1 sm:mt-0 items-center gap-1.5 text-[12px] font-bold">
                <span className="leading-[1.4]">সেট কোড:</span>
                <span className="inline-block min-w-[26px] px-2 pt-[2px] pb-[4px] border-[1.5px] border-slate-900 text-center leading-[1.35] align-middle bg-white">
                  {currentSetCode}
                </span>
              </div>
            )}

            {s.showSubjectCode && (
              <div className="sm:absolute left-0 top-1 text-[11.5px] font-bold text-center sm:text-left">
                বিষয় কোড: [{toBanglaNum(s.subjectCode)}]
              </div>
            )}

            <div className="flex justify-between text-[12px] font-semibold mt-1">
              <span>সময়— {config.duration}</span>
              <span>পূর্ণমান— {toBanglaNum(selectedQuestions.length > 0 ? totalPaperMarks : config.fullMarks)}</span>
            </div>
          </div>
        )}

        {(s.showStudentInfo || s.showMarksBox) && (
          <div className="border border-slate-800 p-2 mb-2.5 text-[0.85em] flex flex-wrap items-center gap-3">
            {s.showStudentInfo && (
              <div className="flex-1 min-w-0 grid grid-cols-12 gap-3 items-baseline">
                <div className="col-span-6 flex items-baseline gap-1.5 min-w-0">
                  <span className="font-semibold shrink-0">নাম:</span>
                  <span className="flex-1 border-b border-dotted border-slate-800 min-w-[40px]" />
                </div>
                <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
                  <span className="font-semibold shrink-0">রোল:</span>
                  <span className="flex-1 border-b border-dotted border-slate-800 min-w-[24px]" />
                </div>
                <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
                  <span className="font-semibold shrink-0">বিভাগ:</span>
                  <span className="flex-1 border-b border-dotted border-slate-800 min-w-[24px] text-center font-medium truncate">
                    {config.group ? config.group.replace(/\s*বিভাগ$/, "") : ""}
                  </span>
                </div>
              </div>
            )}
            {s.showMarksBox && (
              <span className="font-bold border border-slate-800 px-2 py-0.5 shrink-0">
                প্রাপ্ত নম্বর: ______
              </span>
            )}
          </div>
        )}

        {s.showInstructions && (
          <p
            className="text-center text-[11.5px] font-bold mb-2"
            contentEditable={interactive && s.editingMode}
            suppressContentEditableWarning
          >
            {s.instructionsText}
          </p>
        )}
      </div>
    );
  };

  const renderFooterBlock = (pageNum: number) => {
    if (!s.showFooter && !s.showPageNumber) return null;
    return (
      <div className="mt-auto pt-3">
        <div className="pt-2 border-t border-slate-200 flex justify-between text-[10px] text-slate-500">
          <span>{s.showFooter ? "প্রস্তুতকৃত: ইশকুল (Ishkool)" : ""}</span>
          {s.showPageNumber && <span>পৃষ্ঠা — {toBanglaNum(pageNum)}</span>}
        </div>
      </div>
    );
  };

  const renderHoverActions = (q: BankQuestion) => (
    <div className="hidden group-hover:flex print:hidden items-center gap-1 absolute -top-8 right-0 bg-white border border-slate-200 shadow-xl rounded-md px-1.5 py-1 z-30 text-[11px] font-bold whitespace-nowrap">
      <button
        type="button"
        onClick={() => handleAutoReplace(q.id)}
        className="px-2 py-0.5 hover:bg-slate-100 rounded text-slate-800 cursor-pointer"
      >
        Auto
      </button>
      <button
        type="button"
        title="মুছে ফেলুন"
        onClick={() => setSelectedIds((prev) => prev.filter((x) => x !== q.id))}
        className="p-1 hover:bg-rose-50 text-slate-800 hover:text-rose-600 rounded cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => handleExchange(q.id)}
        className="flex items-center gap-1 px-2 py-0.5 bg-slate-600 hover:bg-slate-700 text-white rounded cursor-pointer"
      >
        <ArrowLeftRight className="w-3 h-3" /> Exchange
      </button>
      <button
        type="button"
        onClick={() => setEditingQuestion(q)}
        className="flex items-center gap-1 px-2 py-0.5 bg-amber-100 hover:bg-amber-200 text-slate-900 rounded cursor-pointer"
      >
        <Pencil className="w-3 h-3" /> Edit
      </button>
    </div>
  );

  // সকল প্রশ্ন, হেডার, উত্তরমালা ও OMR-কে আলাদা পরিমাপযোগ্য ফ্লো-আইটেমে ভাগ
  const flowEntries: Array<{
    key: string;
    kind: "short-header" | "short" | "cq-header" | "cq" | "mcq-header" | "mcq" | "mcq-key" | "omr";
    isHeader?: boolean;
    render: (copyIdx: number, interactive: boolean) => React.ReactNode;
  }> = [];

  const hasAnySectionAfterShort = cqList.length > 0 || mcqList.length > 0;
  const hasAnySectionAfterCq = mcqList.length > 0;

  if (shortList.length > 0) {
    flowEntries.push({
      key: "short-header",
      kind: "short-header",
      isHeader: true,
      render: () => (
        <div
          data-pdf-section-header="true"
          className="flex justify-between items-center text-[12.5px] font-bold pb-1.5"
        >
          <span>সংক্ষিপ্ত প্রশ্ন গুলোর উত্তর লিখ:</span>
          <span className="shrink-0">
            {toBanglaNum(shortList.length)} × {toBanglaNum(config.shortMark || 0)} ={" "}
            {toBanglaNum(shortList.length * (config.shortMark || 0))}
          </span>
        </div>
      ),
    });

    const renderShortItemCard = (q: BankQuestion, idx: number, copyIdx: number, interactive: boolean, bottomPad: number) => {
      const isDup = duplicateStems.has(q.stem.trim().toLowerCase());
      return (
        <div
          key={`${copyIdx}-short-${q.id}-${idx}`}
          style={{ paddingBottom: `${bottomPad}px` }}
        >
          <div
            className={`group relative break-inside-avoid print-avoid-break rounded-sm transition-colors ${
              isDup ? "bg-amber-100 px-1" : interactive ? "hover:bg-slate-50" : ""
            }`}
            style={{
              backgroundColor:
                !isDup && s.highlightImportant && q.isImportant
                  ? s.highlightColor
                  : undefined,
            }}
          >
            {interactive && renderHoverActions(q)}
            <p
              className="leading-snug"
              contentEditable={interactive && s.editingMode}
              suppressContentEditableWarning
            >
              <span className="font-semibold">
                {toBanglaNum(String(idx + 1).padStart(2, "0"))}।{" "}
              </span>
              <MathRenderer text={q.stem} />
              {s.showQuestionInfo && q.board && (
                <span
                  className="text-[0.76em] ml-1 font-medium"
                  style={{ color: s.infoColor }}
                >
                  [{q.board} {q.year || ""}]
                </span>
              )}
            </p>
            {(s.showAnswerSheet || s.sheetMode) && (
              <div className="mt-1 pl-2.5 border-l-2 border-slate-800 text-[0.9em] leading-snug text-slate-800">
                <span className="inline-block bg-slate-900 text-white px-1.5 py-[1px] text-[0.82em] font-bold mr-1.5">
                  উত্তর
                </span>
                {q.explanation ? (
                  <MathRenderer text={q.explanation} />
                ) : (
                  interactive && (
                    <button
                      type="button"
                      onClick={() => setEditingQuestion(q)}
                      className="italic text-teal-700 hover:underline print:hidden cursor-pointer text-[0.88em]"
                    >
                      + উত্তর যুক্ত করতে এখানে ক্লিক করুন
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      );
    };

    const usePairedShortRows = !hasOnlyShort && effectiveColumns === 1 && s.shortColumns === 2;
    if (usePairedShortRows) {
      for (let i = 0; i < shortList.length; i += 2) {
        const leftQ = shortList[i];
        const rightQ = shortList[i + 1];
        const isLastRow = i + 2 >= shortList.length;
        const bottomPad =
          isLastRow && hasAnySectionAfterShort ? Math.max(s.questionGap, s.sectionGap) : s.questionGap;
        flowEntries.push({
          key: `short-pair-${leftQ.id}-${i}`,
          kind: "short",
          render: (copyIdx, interactive) => (
            <div
              key={`${copyIdx}-short-pair-${i}`}
              className="grid grid-cols-2 items-start"
              style={{
                columnGap: s.columnDivider ? "0px" : `${s.columnGap}px`,
              }}
            >
              <div
                style={{
                  minWidth: 0,
                  borderRight: s.columnDivider ? "1px solid #9ca3af" : undefined,
                  paddingRight: s.columnDivider ? `${Math.ceil(s.columnGap / 2)}px` : undefined,
                }}
              >
                {renderShortItemCard(leftQ, i, copyIdx, interactive, bottomPad)}
              </div>
              <div
                style={{
                  minWidth: 0,
                  paddingLeft: s.columnDivider ? `${Math.floor(s.columnGap / 2)}px` : undefined,
                }}
              >
                {rightQ ? renderShortItemCard(rightQ, i + 1, copyIdx, interactive, bottomPad) : null}
              </div>
            </div>
          ),
        });
      }
    } else {
      shortList.forEach((q, idx) => {
        const isLast = idx === shortList.length - 1;
        const bottomPad = isLast && hasAnySectionAfterShort ? Math.max(s.questionGap, s.sectionGap) : s.questionGap;
        flowEntries.push({
          key: `short-${q.id}-${idx}`,
          kind: "short",
          render: (copyIdx, interactive) => renderShortItemCard(q, idx, copyIdx, interactive, bottomPad),
        });
      });
    }
  }

  if (cqList.length > 0) {
    flowEntries.push({
      key: "cq-header",
      kind: "cq-header",
      isHeader: true,
      render: () => (
        <div
          data-pdf-section-header="true"
          className="flex justify-between items-center text-[12.5px] font-bold pb-1.5"
        >
          <span>সৃজনশীল অংশ:</span>
          <span className="shrink-0">
            {toBanglaNum(cqList.length)} × {toBanglaNum(config.cqMark || 0)} ={" "}
            {toBanglaNum(cqList.length * (config.cqMark || 0))}
          </span>
        </div>
      ),
    });

    cqList.forEach((q, idx) => {
      const isLast = idx === cqList.length - 1;
      const bottomPad =
        isLast && hasAnySectionAfterCq
          ? Math.max(s.questionGap + 1, s.sectionGap)
          : Math.max(0, s.questionGap + 1);
      const isDup = duplicateStems.has(q.stem.trim().toLowerCase());
      const ca = q.cqAnswers;
      const hasCqAnswers = Boolean(ca && (ca.k || ca.kh || ca.g || ca.gh));
      const showAnsBox = s.showAnswerSheet || s.sheetMode;
      const cqNum = toBanglaNum(String(idx + 1).padStart(2, "0"));

      // সৃজনশীল প্রশ্ন ও গাইড-উত্তর বক্স আলাদা ফ্লো-আইটেম রাখায় কলামের নিচে বিশাল ফাঁকা জায়গা থাকে না এবং বক্সও কখনো ভেঙে যায় না
      flowEntries.push({
        key: `cq-${q.id}-${idx}`,
        kind: "cq",
        render: (copyIdx, interactive) => (
          <div
            key={`${copyIdx}-cq-${q.id}-${idx}`}
            style={{ paddingBottom: `${showAnsBox ? 4 : bottomPad}px` }}
          >
            <div
              className={`group relative break-inside-avoid print-avoid-break rounded-sm transition-colors ${
                isDup ? "bg-amber-100 px-1" : interactive ? "hover:bg-slate-50" : ""
              }`}
              style={{
                backgroundColor:
                  !isDup && s.highlightImportant && q.isImportant
                    ? s.highlightColor
                    : undefined,
              }}
            >
              {interactive && renderHoverActions(q)}
              <p
                className="mb-1 leading-snug"
                contentEditable={interactive && s.editingMode}
                suppressContentEditableWarning
              >
                <span className="font-semibold">{cqNum}। </span>
                <MathRenderer text={q.stem} />
                {s.showQuestionInfo && q.board && (
                  <span
                    className="text-[0.76em] ml-1 font-medium"
                    style={{ color: s.infoColor }}
                  >
                    [{q.board} {q.year || ""}]
                  </span>
                )}
              </p>
              {q.cqParts && (
                <div className="pl-4 space-y-0.5 text-[0.94em]">
                  <div className="flex justify-between items-baseline gap-2 break-inside-avoid print-avoid-break">
                    <span>(ক) <MathRenderer text={q.cqParts.k} /></span>
                    <span className="font-semibold shrink-0">১</span>
                  </div>
                  <div className="flex justify-between items-baseline gap-2 break-inside-avoid print-avoid-break">
                    <span>(খ) <MathRenderer text={q.cqParts.kh} /></span>
                    <span className="font-semibold shrink-0">২</span>
                  </div>
                  <div className="flex justify-between items-baseline gap-2 break-inside-avoid print-avoid-break">
                    <span>(গ) <MathRenderer text={q.cqParts.g} /></span>
                    <span className="font-semibold shrink-0">৩</span>
                  </div>
                  <div className="flex justify-between items-baseline gap-2 break-inside-avoid print-avoid-break">
                    <span>(ঘ) <MathRenderer text={q.cqParts.gh} /></span>
                    <span className="font-semibold shrink-0">৪</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        ),
      });

      if (showAnsBox) {
        const hasPrintableAnswer = hasCqAnswers || Boolean(q.explanation);
        flowEntries.push({
          key: `cq-ans-${q.id}-${idx}`,
          kind: "cq",
          render: (copyIdx, interactive) => {
            if (!interactive && !hasPrintableAnswer) return null;
            return (
              <div
                key={`${copyIdx}-cq-ans-${q.id}-${idx}`}
                style={{ paddingBottom: `${bottomPad}px` }}
                className={hasPrintableAnswer ? "" : "print:hidden"}
              >
                <div className="ml-1.5 p-2.5 border border-slate-800 bg-slate-50 text-slate-900 text-[0.89em] leading-snug space-y-1 break-inside-avoid print-avoid-break box-border">
                  <div className="flex items-center justify-between border-b border-slate-400 pb-1 mb-1">
                    <span className="font-extrabold text-slate-950">
                      {cqNum} নং প্রশ্নের উত্তর
                    </span>
                    {interactive && (
                      <button
                        type="button"
                        onClick={() => setEditingQuestion(q)}
                        className="text-[0.8em] font-bold text-teal-700 hover:underline print:hidden cursor-pointer"
                      >
                        {hasPrintableAnswer ? "উত্তর সম্পাদনা" : "+ উত্তর লিখুন"}
                      </button>
                    )}
                  </div>

                  {hasCqAnswers ? (
                    <div className="space-y-1">
                      {ca?.k && (
                        <p>
                          <span className="font-extrabold text-slate-950 mr-1">(ক)</span>
                          <MathRenderer text={ca.k} />
                        </p>
                      )}
                      {ca?.kh && (
                        <p>
                          <span className="font-extrabold text-slate-950 mr-1">(খ)</span>
                          <MathRenderer text={ca.kh} />
                        </p>
                      )}
                      {ca?.g && (
                        <p>
                          <span className="font-extrabold text-slate-950 mr-1">(গ)</span>
                          <MathRenderer text={ca.g} />
                        </p>
                      )}
                      {ca?.gh && (
                        <p>
                          <span className="font-extrabold text-slate-950 mr-1">(ঘ)</span>
                          <MathRenderer text={ca.gh} />
                        </p>
                      )}
                      {q.explanation && (
                        <p className="pt-1 border-t border-slate-300 text-[0.92em]">
                          <span className="font-extrabold text-slate-900 mr-1">নোট:</span>
                          <MathRenderer text={q.explanation} />
                        </p>
                      )}
                    </div>
                  ) : q.explanation ? (
                    <p>
                      <span className="font-extrabold text-slate-950 mr-1">উত্তর:</span>
                      <MathRenderer text={q.explanation} />
                    </p>
                  ) : (
                    <p className="italic text-slate-500 print:hidden">
                      (ক), (খ), (গ), (ঘ) প্রশ্নের উত্তর যুক্ত করতে ডান পাশের “+ উত্তর লিখুন” বাটনে ক্লিক করুন।
                    </p>
                  )}
                </div>
              </div>
            );
          },
        });
      }
    });
  }

  if (mcqList.length > 0) {
    flowEntries.push({
      key: "mcq-header",
      kind: "mcq-header",
      isHeader: true,
      render: () => (
        <div
          data-pdf-section-header="true"
          className="flex justify-between items-center text-[12.5px] font-bold pb-1.5"
        >
          <span>বহুনির্বাচনী অংশ:</span>
          <span className="shrink-0">
            {toBanglaNum(mcqList.length)} × {toBanglaNum(config.mcqMark || 0)} ={" "}
            {toBanglaNum(mcqList.length * (config.mcqMark || 0))}
          </span>
        </div>
      ),
    });

    mcqList.forEach((q, idx) => {
      const isDup = duplicateStems.has(q.stem.trim().toLowerCase());
      const showAns = s.showAnswerSheet || s.sheetMode;
      const numStr = String(idx + 1).padStart(2, "0");
      flowEntries.push({
        key: `mcq-${q.id}-${idx}`,
        kind: "mcq",
        render: (copyIdx, interactive) => (
          <div
            key={`${copyIdx}-mcq-${q.id}-${idx}`}
            style={{ paddingBottom: `${s.questionGap}px` }}
          >
            <div
              className={`group relative break-inside-avoid print-avoid-break rounded-sm transition-colors ${
                isDup ? "bg-amber-100 px-1" : interactive ? "hover:bg-slate-50" : ""
              }`}
              style={{
                backgroundColor:
                  !isDup && s.highlightImportant && q.isImportant
                    ? s.highlightColor
                    : undefined,
              }}
            >
              {interactive && renderHoverActions(q)}
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <p
                    className="leading-snug"
                    contentEditable={interactive && s.editingMode}
                    suppressContentEditableWarning
                  >
                    <span className="font-semibold">{toBanglaNum(numStr)}।</span>{" "}
                    <MathRenderer text={q.stem} />
                    {s.showQuestionInfo && q.board && (
                      <span
                        className="text-[0.76em] ml-1 font-medium"
                        style={{ color: s.infoColor }}
                      >
                        [{q.board} {q.year || ""}]
                      </span>
                    )}
                  </p>

                  {q.statements && (
                    <div className="pl-5 text-[0.94em] my-0.5 leading-snug">
                      {q.statements.map((st, i) => (
                        <p key={i}>{st}</p>
                      ))}
                      <p>নিচের কোনটি সঠিক?</p>
                    </div>
                  )}

                  {q.options && (
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <div
                        className={`${getOptionGridClass(
                          q.options
                        )} gap-x-2.5 pl-5 text-[0.94em] flex-1 min-w-0`}
                        style={{ rowGap: `${s.optionGap}px` }}
                      >
                        {q.options.map((opt, oIdx) => {
                          const isRight = showAns && q.correctIndex === oIdx;
                          return (
                            <div
                              key={oIdx}
                              className={`flex items-baseline gap-1 min-w-0 ${
                                isRight
                                  ? "font-extrabold text-slate-950 underline decoration-slate-700 underline-offset-2"
                                  : ""
                              }`}
                            >
                              {isRight ? (
                                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-slate-900 text-white text-[0.82em] font-bold shrink-0">
                                  {BANGLA_LETTERS[oIdx]}
                                </span>
                              ) : (
                                renderOptionLabel(BANGLA_LETTERS[oIdx])
                              )}
                              <MathRenderer text={opt} className="break-words" />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {showAns && q.correctIndex !== undefined && (
                    <div className="mt-1 pl-2.5 border-l-2 border-slate-800 text-[0.88em] leading-snug space-y-0.5">
                      <p>
                        <span className="inline-block bg-slate-900 text-white px-1.5 py-[1px] text-[0.82em] font-bold mr-1.5">
                          উত্তর
                        </span>
                        <span className="font-extrabold text-slate-950">
                          ({BANGLA_LETTERS[q.correctIndex]})
                        </span>{" "}
                        {q.options?.[q.correctIndex] ? (
                          <MathRenderer text={q.options[q.correctIndex]} />
                        ) : null}
                      </p>
                      {q.explanation && (
                        <p>
                          <span className="font-extrabold text-slate-900 mr-1">
                            ব্যাখ্যা:
                          </span>
                          <MathRenderer text={q.explanation} />
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ),
      });
    });

    if (s.showAnswerSheet || s.sheetMode) {
      flowEntries.push({
        key: "mcq-key",
        kind: "mcq-key",
        render: () => (
          <div className="pt-2">
            <div className="p-2.5 border border-slate-800 bg-slate-50 text-slate-900 break-inside-avoid print-avoid-break">
              <p className="text-[11px] font-extrabold text-slate-950 border-b border-slate-400 pb-1 mb-1.5 text-center">
                বহুনির্বাচনী উত্তরমালা (এক নজরে)
              </p>
              <div className="grid grid-cols-5 sm:grid-cols-6 gap-1 text-[10.5px] font-bold">
                {mcqList.map((q, i) => (
                  <div
                    key={`anskey-${q.id}-${i}`}
                    className="border border-slate-400 bg-white px-1.5 py-0.5 text-center"
                  >
                    <span>{toBanglaNum(String(i + 1).padStart(2, "0"))}.</span>{" "}
                    <span className="text-slate-950">
                      {q.correctIndex !== undefined ? BANGLA_LETTERS[q.correctIndex] : "—"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ),
      });
    }
  }

  if (s.attachOMR && mcqList.length > 0) {
    flowEntries.push({
      key: "omr",
      kind: "omr",
      render: () => (
        <div className="pt-4">
          <div className="pt-3 border-t-2 border-slate-900 break-inside-avoid print-avoid-break">
            <p className="text-[0.85em] font-bold mb-2">সংযুক্ত OMR উত্তরপত্র:</p>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-[10px]">
              {mcqList.map((_, i) => (
                <div key={i} className="flex items-center gap-1">
                  <span className="w-4 font-bold">{toBanglaNum(i + 1)}.</span>
                  {BANGLA_LETTERS.map((l) => (
                    <span
                      key={l}
                      className="w-4 h-4 rounded-full border border-slate-800 flex items-center justify-center"
                    >
                      {l}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      ),
    });
  }

  const flowEntryMap = new Map(flowEntries.map((entry) => [entry.key, entry]));
  const flowMetaRef = useRef<Array<{ key: string; kind: typeof flowEntries[number]["kind"]; isHeader?: boolean }>>([]);
  flowMetaRef.current = flowEntries.map(({ key, kind, isHeader }) => ({ key, kind, isHeader }));

  const marginPx = (s.pageMarginMm / 25.4) * 96;
  const hasColumnRule = s.columnDivider && effectiveColumns > 1;
  const innerSheetWidthPx = Math.max(200, paperDims.widthPx - marginPx * 2);
  const measureColumnWidthPx =
    effectiveColumns > 1
      ? Math.max(
          100,
          (innerSheetWidthPx - (effectiveColumns - 1) * s.columnGap - (hasColumnRule ? effectiveColumns - 1 : 0)) /
            effectiveColumns
        )
      : innerSheetWidthPx;

  const measureSignature = JSON.stringify({
    keys: flowEntries.map((e) => e.key),
    paperSize: s.paperSize,
    pageMarginMm: s.pageMarginMm,
    columns: effectiveColumns,
    shortColumns: s.shortColumns,
    columnGap: s.columnGap,
    columnDivider: s.columnDivider,
    fontSize: s.fontSize,
    fontWeight: s.fontWeight,
    letterSpacing: s.letterSpacing,
    lineHeight: s.lineHeight,
    fontFamily: s.fontFamily,
    headerFontSize: s.headerFontSize,
    headerBold: s.headerBold,
    showHeader: s.showHeader,
    showLogo: s.showLogo,
    hasLogo: Boolean(schoolLogo),
    showProgramName: s.showProgramName,
    showClassName: s.showClassName,
    showSubjectName: s.showSubjectName,
    showChapterName: s.showChapterName,
    showSetCode: s.showSetCode,
    showSubjectCode: s.showSubjectCode,
    showStudentInfo: s.showStudentInfo,
    showMarksBox: s.showMarksBox,
    showInstructions: s.showInstructions,
    instructionsText: s.instructionsText,
    showAnswerSheet: s.showAnswerSheet,
    sheetMode: s.sheetMode,
    attachOMR: s.attachOMR,
    showFooter: s.showFooter,
    showPageNumber: s.showPageNumber,
    showQuestionInfo: s.showQuestionInfo,
    optionLayout: s.optionLayout,
    optionGap: s.optionGap,
    questionGap: s.questionGap,
    sectionGap: s.sectionGap,
    instituteName: config.instituteName,
    instituteAddress: config.instituteAddress,
    qVersion: selectedQuestions.map((q) => `${q.id}:${q.stem.length}:${q.explanation?.length || 0}:${q.cqAnswers ? `${q.cqAnswers.k.length}${q.cqAnswers.kh.length}${q.cqAnswers.g.length}${q.cqAnswers.gh.length}` : ""}`).join("|"),
  });

  useEffect(() => {
    const runMeasure = () => {
      const host = measureHostRef.current;
      if (!host) return;
      const meta = flowMetaRef.current;
      if (meta.length === 0) {
        setPaginatedPages((prev) => {
          const empty = [{ pageIndex: 0, columns: Array.from({ length: Math.max(1, effectiveColumns) }, () => []) }];
          return JSON.stringify(prev) === JSON.stringify(empty) ? prev : empty;
        });
        return;
      }

      const headerEl = host.querySelector<HTMLElement>('[data-measure-header="true"]');
      const footerEl = host.querySelector<HTMLElement>('[data-measure-footer="true"]');
      const headerH = headerEl ? Math.ceil(headerEl.getBoundingClientRect().height) : 0;
      const footerH = footerEl ? Math.ceil(footerEl.getBoundingClientRect().height) : 0;

      const usableBodyH = Math.max(140, Math.floor(paperDims.heightPx - marginPx * 2 - footerH - 6));
      const firstPageColH = Math.max(120, usableBodyH - headerH);

      const items = meta.map((m) => {
        const el = host.querySelector<HTMLElement>(`[data-measure-key="${CSS.escape(m.key)}"]`);
        const h = el ? Math.ceil(el.getBoundingClientRect().height) : 0;
        return {
          key: m.key,
          kind: m.kind,
          isHeader: m.isHeader,
          height: h,
        };
      });

      const nextPages = packFlowItemsIntoPages({
        items,
        columnCount: effectiveColumns,
        firstPageColHeight: firstPageColH,
        otherPageColHeight: usableBodyH,
      });

      setPaginatedPages((prev) =>
        JSON.stringify(prev) === JSON.stringify(nextPages) ? prev : nextPages
      );
    };

    const rafId = window.requestAnimationFrame(runMeasure);
    const timerId = window.setTimeout(runMeasure, 140);
    let cancelled = false;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) runMeasure();
      });
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [measureSignature, paperDims.heightPx, marginPx, effectiveColumns]);

  const totalAllPages = copiesArray.length * paginatedPages.length;

  return (
    <div className="flex flex-col lg:flex-row gap-4 xl:gap-5 items-start text-left print:block print:gap-0">
      {/* বাম ও মাঝ অংশ: কুইক সেটিংস + এলিভেটেড পেপার ক্যানভাস */}
      <div className="flex-1 min-w-0 w-full space-y-3.5 print:w-full print:space-y-0">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs print:hidden">
          <div className="bg-teal-50/70 py-1.5 text-center border-b border-teal-100/70">
            <span className="text-[13px] font-extrabold text-slate-800">কুইক সেটিংস</span>
          </div>
          <div className="p-2.5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onAddMoreQuestions}
              className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white px-4 py-1.5 rounded-md text-xs font-bold cursor-pointer transition"
            >
              <Plus className="w-3.5 h-3.5" /> আরও প্রশ্ন যুক্ত করুন
            </button>
            <button
              type="button"
              onClick={() => setS((prev) => ({ ...prev, sheetMode: !prev.sheetMode }))}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-bold cursor-pointer transition ${
                s.sheetMode
                  ? "bg-emerald-700 text-white"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              }`}
            >
              <Presentation className="w-3.5 h-3.5" /> {s.sheetMode ? "শীট মোড চালু" : "স্মার্টবোর্ডে নিন"}
            </button>
          </div>
        </div>

        {s.detectDuplicates && duplicateStems.size > 0 && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 print:hidden">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {toBanglaNum(duplicateStems.size)}টি পুনরাবৃত্ত প্রশ্ন শনাক্ত হয়েছে (হলুদ হাইলাইট করা আছে)।
            </span>
          </div>
        )}

        {/* পেপার ডেস্ক কন্টেইনার (বাস্তবে যত পেইজ হবে ঠিক ততগুলো আলাদা A4 শিট প্রিভিউ হবে) */}
        <div
          className={`${
            s.pageViewMode ? "bg-slate-200/60 p-2 sm:p-4 lg:p-5 rounded-xl" : ""
          } overflow-x-auto print:bg-white print:p-0 print:overflow-visible`}
        >
          <div
            ref={paperStackRef}
            className={`print-container ${paperWidthClass} mx-auto flex flex-col gap-6 print:gap-0`}
          >
            {copiesArray.map((_, copyIdx) => {
              const currentSetCode = s.differentSetPerCopy
                ? copySetCodes[copyIdx]
                : s.setCode;

              return paginatedPages.map((page) => {
                const globalPageNum = copyIdx * paginatedPages.length + page.pageIndex + 1;
                const isLastAllPage = globalPageNum === totalAllPages;

                return (
                  <div
                    key={`${copyIdx}-page-${page.pageIndex}`}
                    data-page-wrapper="true"
                    className="w-full"
                  >
                    {totalAllPages > 1 && (
                      <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-500 px-1 print:hidden">
                        <span>
                          পৃষ্ঠা {toBanglaNum(globalPageNum)} / {toBanglaNum(totalAllPages)}
                          {copiesArray.length > 1 ? ` · সেট ${currentSetCode}` : ""}
                        </span>
                        <span>{s.paperSize}</span>
                      </div>
                    )}

                    <div
                      data-exact-print="true"
                      data-font-family={s.fontFamily}
                      data-single-page={totalAllPages === 1 ? "true" : "false"}
                      data-page-break={isLastAllPage ? "false" : "true"}
                      data-last-page={isLastAllPage ? "true" : "false"}
                      className={`question-paper-sheet print-bw-sheet relative bg-white text-slate-900 print:shadow-none print:border-none ${
                        s.pageViewMode
                          ? "shadow-lg border border-slate-200"
                          : "border border-slate-200"
                      }`}
                      style={{
                        fontSize: `${s.fontSize}px`,
                        fontWeight:
                          s.fontWeight === "bold"
                            ? 700
                            : s.fontWeight === "semibold"
                            ? 600
                            : s.fontWeight === "medium"
                            ? 500
                            : 400,
                        letterSpacing: `${s.letterSpacing}px`,
                        lineHeight: s.lineHeight,
                        textAlign: s.textAlign,
                        fontFamily: fontCss,
                        padding: `${s.pageMarginMm}mm`,
                        minHeight: `${paperDims.heightPx}px`,
                      }}
                    >
                      {/* কাস্টম প্রাতিষ্ঠানিক জলছাপ (Watermark) */}
                      <PaperWatermarkOverlay
                        config={{
                          enabled: s.showWatermark,
                          mode: s.watermarkType,
                          text: s.watermarkText,
                          opacity: s.watermarkOpacity,
                          size: s.watermarkSize,
                          angle: s.watermarkAngle,
                          color: s.watermarkColor,
                          repeat: s.watermarkRepeat,
                        }}
                        fallbackText={config.instituteName}
                        schoolLogo={schoolLogo}
                      />

                      <div
                        className="relative z-10 flex flex-col"
                        style={{
                          minHeight: `calc(${paperDims.heightPx}px - ${s.pageMarginMm * 2}mm)`,
                        }}
                      >
                        {/* প্রতিটি সেটের শুধু ১ম পৃষ্ঠায় হেডার */}
                        {page.pageIndex === 0 && renderHeaderBlock(currentSetCode, true)}

                        {selectedQuestions.length === 0 && page.pageIndex === 0 && (
                          <div className="py-12 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-xl">
                            এখনো কোনো প্রশ্ন নির্বাচন করা হয়নি। <strong>“আরও প্রশ্ন যুক্ত করুন”</strong> বাটনে ক্লিক করুন।
                          </div>
                        )}

                        {/* বাস্তব কলাম লেআউট (Flex columns — প্রিভিউ ও PDF উভয়েই একদম নিখুঁত) */}
                        {selectedQuestions.length > 0 && (
                          <div
                            className="flex-1"
                            style={{
                              display: "flex",
                              flexDirection: "row",
                              alignItems: "flex-start",
                              gap: hasColumnRule ? "0px" : `${s.columnGap}px`,
                              lineHeight: s.lineHeight,
                            }}
                          >
                            {page.columns.map((colKeys, cIdx) => (
                              <div
                                key={cIdx}
                                style={{
                                  flex: "1 1 0%",
                                  minWidth: 0,
                                  boxSizing: "border-box",
                                  borderRight:
                                    hasColumnRule && cIdx < page.columns.length - 1
                                      ? "1px solid #9ca3af"
                                      : undefined,
                                  paddingRight:
                                    hasColumnRule && cIdx < page.columns.length - 1
                                      ? `${Math.ceil(s.columnGap / 2)}px`
                                      : undefined,
                                  paddingLeft:
                                    hasColumnRule && cIdx > 0
                                      ? `${Math.floor(s.columnGap / 2)}px`
                                      : undefined,
                                }}
                              >
                                {colKeys.map((key) => {
                                  const entry = flowEntryMap.get(key);
                                  if (!entry) return null;
                                  return (
                                    <React.Fragment key={key}>
                                      {entry.render(copyIdx, true)}
                                    </React.Fragment>
                                  );
                                })}
                              </div>
                            ))}
                          </div>
                        )}

                        {renderFooterBlock(globalPageNum)}
                      </div>
                    </div>
                  </div>
                );
              });
            })}
          </div>
        </div>

        {/* অদৃশ্য অফ-স্ক্রিন পরিমাপ হোস্ট: বাস্তব পেপার প্রস্থ ও ফন্টে প্রতিটি ব্লকের সঠিক উচ্চতা মেপে পেজ সংখ্যা নির্ধারণ করে */}
        <div
          ref={measureHostRef}
          aria-hidden="true"
          className="fixed -left-[99999px] top-0 pointer-events-none opacity-0 bg-white text-slate-900 print:hidden"
          style={{
            width: `${paperDims.widthPx}px`,
            padding: `${s.pageMarginMm}mm`,
            fontSize: `${s.fontSize}px`,
            fontWeight:
              s.fontWeight === "bold"
                ? 700
                : s.fontWeight === "semibold"
                ? 600
                : s.fontWeight === "medium"
                ? 500
                : 400,
            letterSpacing: `${s.letterSpacing}px`,
            lineHeight: s.lineHeight,
            textAlign: s.textAlign,
            fontFamily: fontCss,
            boxSizing: "border-box",
          }}
        >
          <div data-measure-header="true" className="flow-root">
            {renderHeaderBlock(s.setCode, false)}
          </div>
          <div
            style={{
              width: `${measureColumnWidthPx}px`,
              lineHeight: s.lineHeight,
            }}
          >
            {flowEntries.map((entry) => (
              <div
                key={`measure-${entry.key}`}
                data-measure-key={entry.key}
                className="flow-root"
              >
                {entry.render(0, false)}
              </div>
            ))}
          </div>
          <div data-measure-footer="true" className="flow-root">
            {renderFooterBlock(1)}
          </div>
        </div>
      </div>

      {/* ডান পাশ: প্রিভিউ-এর পাশে স্থির (Sticky) সেটিংস ও কাস্টমাইজেশন প্যানেল */}
      <aside className="w-full lg:w-[300px] xl:w-[345px] shrink-0 bg-white border border-slate-200 rounded-xl p-3 space-y-2.5 text-xs lg:sticky lg:top-20 lg:max-h-[calc(100vh-5.75rem)] overflow-y-auto shadow-xs print:hidden">
        {/* শীর্ষ বাটন: সেটিংস + ডাউনলোড */}
        <button
          type="button"
          onClick={() => setShowResetBar((v) => !v)}
          className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 py-2 rounded-lg font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition"
        >
          <Settings className="w-4 h-4 text-slate-500" /> সেটিংস
        </button>

        {showResetBar && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-600">ডিফল্ট সেটিংসে ফিরুন</span>
            <button
              type="button"
              onClick={() => {
                setS(DEFAULT_INSPECTOR_SETTINGS);
                setShowResetBar(false);
              }}
              className="flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> রিসেট
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isExportingPdf}
            onClick={handleDownloadPdf}
            className="bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 disabled:opacity-60 text-white py-2.5 rounded-lg font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition"
          >
            {isExportingPdf ? (
              <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>{isExportingPdf ? "তৈরি হচ্ছে..." : "ডাউনলোড (PDF)"}</span>
          </button>
          <button
            type="button"
            disabled={isPrinting}
            onClick={handlePrintClick}
            className="bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white py-2.5 rounded-lg font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition"
          >
            {isPrinting ? (
              <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Printer className="w-4 h-4" />
            )}
            <span>{isPrinting ? "প্রস্তুত হচ্ছে..." : "প্রিন্ট"}</span>
          </button>
        </div>
        {exportError && (
          <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-medium flex items-start justify-between gap-2">
            <span>{exportError}</span>
            <button
              type="button"
              onClick={() => setExportError(null)}
              className="text-rose-600 font-bold cursor-pointer shrink-0"
            >
              ×
            </button>
          </div>
        )}

        {/* ১. প্রশ্নে সংযুক্তি */}
        <div className="space-y-1.5 pt-1">
          {renderSectionHeader("প্রশ্নে সংযুক্তি")}
          {renderRowCard("showAnswerSheet", "উত্তরপত্র")}
          {renderRowCard("attachOMR", "OMR সংযুক্ত")}
          {renderRowCard(
            "highlightImportant",
            "গুরুত্বপূর্ণ প্রশ্ন",
            <button
              type="button"
              title="হাইলাইট কালার"
              onClick={() => setShowHighlightPalette((v) => !v)}
              className="text-slate-600 hover:text-teal-700 cursor-pointer"
            >
              <Palette className="w-4 h-4" />
            </button>
          )}
          {showHighlightPalette && (
            <div className="flex items-center justify-end gap-2 px-2 py-1">
              {HIGHLIGHT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setS({ ...s, highlightColor: hex, highlightImportant: true })}
                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                    s.highlightColor === hex ? "border-teal-600 ring-2 ring-teal-200" : "border-slate-300"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          )}
          {renderRowCard(
            "showQuestionInfo",
            "প্রশ্নের তথ্য",
            <button
              type="button"
              title="তথ্যের রঙ"
              onClick={() => setShowInfoPalette((v) => !v)}
              className="text-amber-500 hover:text-amber-600 cursor-pointer"
            >
              <Palette className="w-4 h-4" />
            </button>
          )}
          {showInfoPalette && (
            <div className="flex items-center justify-end gap-2 px-2 py-1">
              {INFO_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setS({ ...s, infoColor: hex, showQuestionInfo: true })}
                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                    s.infoColor === hex ? "border-slate-900 ring-2 ring-teal-200" : "border-slate-300"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          )}
          {renderRowCard("showStudentInfo", "শিক্ষার্থীর তথ্য")}
          {renderRowCard("showSubjectCode", "বিষয় কোড")}
          {s.showSubjectCode && (
            <input
              value={s.subjectCode}
              onChange={(e) => setS({ ...s, subjectCode: e.target.value })}
              placeholder="বিষয় কোড (যেমন: ১০১)"
              className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs bg-white"
            />
          )}
          {renderRowCard("showMarksBox", "প্রাপ্ত নম্বর ঘর")}
        </div>

        {/* ২. প্রশ্নের মেটাডাটা (হেডার) */}
        <div className="space-y-1.5 pt-2">
          {renderSectionHeader("প্রশ্নের মেটাডাটা (হেডার)")}
          <div className="flex items-center gap-2 pt-0.5">
            <span className="text-[11px] font-semibold text-slate-600 shrink-0">প্রতিষ্ঠানের নাম</span>
            <input
              value={isSchoolNameLocked ? DEMO_SCHOOL_NAME : config.instituteName}
              readOnly={isSchoolNameLocked}
              disabled={isSchoolNameLocked}
              title={isSchoolNameLocked ? "লগইন ছাড়া প্রতিষ্ঠানের নাম পরিবর্তন করা যাবে না" : undefined}
              onChange={(e) => {
                if (isSchoolNameLocked) return;
                setConfig({ ...config, instituteName: e.target.value });
              }}
              className={`flex-1 min-w-0 border rounded-lg px-2 py-1.5 text-[11px] font-medium ${
                isSchoolNameLocked
                  ? "border-amber-200 bg-amber-50/50 text-slate-700 cursor-not-allowed"
                  : "border-slate-200 bg-white"
              }`}
            />
            {isSchoolNameLocked && (
              <span
                title="লগইন ছাড়া পরিবর্তনযোগ্য নয়"
                className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 shrink-0"
              >
                <Lock className="w-3.5 h-3.5" />
              </span>
            )}
            <button
              type="button"
              title="বোল্ড পরিবর্তন"
              onClick={() => toggle("headerBold")}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center text-xs shrink-0 cursor-pointer ${
                s.headerBold
                  ? "bg-teal-600 text-white border-teal-600 font-black"
                  : "bg-white text-slate-700 border-slate-200 font-medium"
              }`}
            >
              A
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-600 shrink-0">ঠিকানা</span>
            <input
              value={config.instituteAddress}
              onChange={(e) => setConfig({ ...config, instituteAddress: e.target.value })}
              placeholder="জগন্নাথপুর, সুনামগঞ্জ, সিলেট"
              className="flex-1 min-w-0 border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-medium bg-white"
            />
          </div>
          <div className="flex items-center gap-2 py-1">
            <span className="text-[11px] font-semibold text-slate-600 shrink-0">লেখার আকার</span>
            <input
              type="range"
              min={14}
              max={28}
              value={s.headerFontSize}
              onChange={(e) => setS({ ...s, headerFontSize: Number(e.target.value) })}
              className="accent-teal-600 flex-1"
            />
            <span className="text-[11px] font-bold border border-slate-200 bg-slate-50 rounded px-2 py-0.5 shrink-0">
              {s.headerFontSize}px
            </span>
          </div>
          {renderRowCard("showClassName", "শ্রেণির নাম")}
          {renderRowCard("showSubjectName", "বিষয়ের নাম")}
          {renderRowCard("showChapterName", "অধ্যায়ের নাম")}
          {renderRowCard("showSetCode", "সেট কোড")}
          {s.showSetCode && (
            <div className="grid grid-cols-4 gap-1 px-0.5">
              {["ক", "খ", "গ", "ঘ"].map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setS({ ...s, setCode: sc })}
                  className={`py-1 rounded-md border font-bold text-[11px] cursor-pointer ${
                    s.setCode === sc
                      ? "bg-teal-600 text-white border-teal-600"
                      : "bg-white border-slate-200 text-slate-700"
                  }`}
                >
                  {sc}
                </button>
              ))}
            </div>
          )}
          {renderRowCard("showProgramName", "প্রোগ্রাম/পরীক্ষার নাম")}
          {renderRowCard("showInstructions", "নির্দেশনা")}
          {s.showInstructions && (
            <input
              value={s.instructionsText}
              onChange={(e) => setS({ ...s, instructionsText: e.target.value })}
              className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs bg-white"
            />
          )}
        </div>

        {/* ৩. ডকুমেন্ট কাস্টমাইজেশন */}
        <div className="space-y-2 pt-2">
          {renderSectionHeader("ডকুমেন্ট কাস্টমাইজেশন")}
          {renderRowCard("editingMode", "এডিটিং মোড")}

          <div className="space-y-1.5 pt-0.5">
            <span className="block font-semibold text-slate-700 text-[12px]">টেক্সট এলাইনমেন্ট</span>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  ["left", AlignLeft],
                  ["center", AlignCenter],
                  ["right", AlignRight],
                  ["justify", AlignJustify],
                ] as const
              ).map(([align, Icon]) => (
                <button
                  key={align}
                  type="button"
                  onClick={() => setS({ ...s, textAlign: align })}
                  className={`py-2 rounded-lg border flex justify-center cursor-pointer transition ${
                    s.textAlign === align
                      ? "bg-teal-600 text-white border-teal-600 shadow-xs"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>

          {/* হাইলাইট কার্ড: পৃষ্ঠা আকারে দেখাও (স্ক্রিনশট ২-৩ অনুযায়ী) */}
          <div className="bg-gradient-to-r from-rose-600 to-pink-600 text-white rounded-xl p-3 flex items-center justify-between gap-2 shadow-sm">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-[12px]">পৃষ্ঠা আকারে দেখাও</span>
                <span className="bg-amber-300 text-slate-900 text-[9px] font-black px-1.5 py-0.5 rounded-full">
                  নতুন
                </span>
              </div>
              <p className="text-[10px] text-rose-50 font-medium">
                মোট {toBanglaNum(estimatedPages)} পৃষ্ঠা — যেভাবে দেখছেন, ঠিক সেভাবেই প্রিন্ট হবে।
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={s.pageViewMode}
              onClick={() => toggle("pageViewMode")}
              className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full border-2 border-white/30 transition-colors cursor-pointer ${
                s.pageViewMode ? "bg-rose-900/50" : "bg-white/25"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                  s.pageViewMode ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* পেপার সাইজ ভিজ্যুয়াল কার্ড */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-slate-500">পেপার সাইজ</span>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  ["A4", "h-8 w-6"],
                  ["Letter", "h-7 w-6"],
                  ["Legal", "h-9 w-6"],
                  ["A5", "h-6 w-5"],
                ] as const
              ).map(([sz, box]) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setS({ ...s, paperSize: sz })}
                  className={`py-2 px-1 rounded-lg border flex flex-col items-center justify-end gap-1.5 cursor-pointer transition ${
                    s.paperSize === sz
                      ? "border-teal-500 bg-teal-50/70 text-teal-800 shadow-2xs"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span
                    className={`${box} bg-white border ${
                      s.paperSize === sz ? "border-teal-500" : "border-slate-300"
                    } rounded-[2px] block`}
                  />
                  <span className="text-[11px] font-bold">{sz}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Page Setup */}
          <button
            type="button"
            onClick={() => setShowPageSetup((v) => !v)}
            className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-lg px-3 py-2 flex items-center justify-between cursor-pointer"
          >
            <span className="font-semibold text-slate-800 text-[12px]">Page Setup</span>
            <SlidersHorizontal className="w-4 h-4 text-slate-600" />
          </button>

          {showPageSetup && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1.5">
              <div className="flex justify-between text-[11px] font-semibold text-slate-700">
                <span>পৃষ্ঠার মার্জিন</span>
                <span>{s.pageMarginMm}mm</span>
              </div>
              <input
                type="range"
                min={6}
                max={24}
                value={s.pageMarginMm}
                onChange={(e) => setS({ ...s, pageMarginMm: Number(e.target.value) })}
                className="w-full accent-teal-600"
              />
            </div>
          )}

          {/* পৃষ্ঠা নম্বর */}
          {renderRowCard(
            "showPageNumber",
            "পৃষ্ঠা নম্বর",
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
          )}

          {/* অপশন স্টাইল */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-2.5 space-y-1.5">
            <span className="block font-semibold text-slate-700 text-[12px]">অপশন স্টাইল</span>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  ["circle", "◯"],
                  ["paren", "()"],
                  ["dot", "."],
                  ["rparen", ")"],
                ] as const
              ).map(([st, lbl]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setS({ ...s, optionStyle: st })}
                  className={`py-1.5 rounded-md border font-bold text-xs cursor-pointer transition ${
                    s.optionStyle === st
                      ? "bg-teal-600 text-white border-teal-600"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {/* MCQ অপশন সাজানো (সারি × কলাম) */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-2.5 space-y-1.5">
            <span className="block font-semibold text-slate-700 text-[12px]">
              MCQ অপশন সাজানো (সারি × কলাম)
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(["Auto", "compact"] as const).map((lay) => (
                <button
                  key={lay}
                  type="button"
                  onClick={() => setS({ ...s, optionLayout: lay })}
                  className={`py-1.5 rounded-md border font-bold text-[11px] cursor-pointer transition ${
                    s.optionLayout === lay
                      ? "bg-teal-600 text-white border-teal-600"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {lay === "compact" ? "পেজ সাশ্রয়ী" : "Auto"}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["1x4", "1 × 4"],
                  ["2x2", "2 × 2"],
                  ["4x1", "4 × 1"],
                ] as const
              ).map(([lay, lbl]) => (
                <button
                  key={lay}
                  type="button"
                  onClick={() => setS({ ...s, optionLayout: lay })}
                  className={`py-1.5 rounded-md border font-bold text-[11px] cursor-pointer transition ${
                    s.optionLayout === lay
                      ? "bg-teal-600 text-white border-teal-600"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-500">
              অপশন বুঝে ২ বা ৪ সারি (কমপক্ষে ২ × ২)
            </p>
          </div>

          {/* ফন্ট পরিবর্তন */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700 text-[12px] shrink-0">ফন্ট পরিবর্তন</span>
              <select
                value={s.fontFamily}
                onChange={(e) =>
                  setS({
                    ...s,
                    fontFamily: e.target.value as PaperInspectorSettings["fontFamily"],
                  })
                }
                className="border border-slate-200 rounded-md px-2 py-1 text-xs bg-white font-medium max-w-[190px]"
              >
                <option value="SolaimanLipi">SolaimanLipi / Noto (Unicode)</option>
                <option value="Kalpurush">Kalpurush (কালপুরুষ Unicode)</option>
                <option value="Nikosh">Nikosh (নিকোশ সরকারি Unicode)</option>
                <option value="Noto Sans Bengali">Noto Sans Bengali (Unicode)</option>
                <option value="Hind Siliguri">Hind Siliguri (বাংলা)</option>
                <option value="Noto Serif Bengali">ক্লাসিক সেরিফ</option>
                <option value="Plus Jakarta Sans">মডার্ন স্যান্স</option>
                <option value="SutonnyMJ">SutonnyMJ (Bijoy ANSI)</option>
                <option value="Custom">কাস্টম ফন্ট</option>
              </select>
            </div>
            {s.fontFamily === "Custom" && (
              <input
                type="text"
                value={globalFontSettings.customFontName}
                onChange={(e) => {
                  const updated: FontSettings = {
                    ...globalFontSettings,
                    defaultFont: "custom",
                    customFontName: e.target.value,
                  };
                  setGlobalFontSettings(updated);
                  saveFontSettings(updated);
                }}
                placeholder="ফন্টের নাম (উদা: Nikosh, Kalpurush)"
                className="w-full border border-teal-300 rounded-md px-2.5 py-1.5 text-[11px] font-semibold bg-white focus:outline-teal-600"
              />
            )}
          </div>

          {/* লাইভ ফন্ট সাইজ ও স্টাইল স্লাইডার কার্ড */}
          <div className="bg-gradient-to-br from-teal-50/70 to-emerald-50/60 border border-teal-200/90 rounded-xl p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-slate-900 text-[12px]">
                লাইভ ফন্ট সাইজ ও স্টাইল
              </span>
              <button
                type="button"
                onClick={() =>
                  setS((prev) => ({
                    ...prev,
                    fontSize: DEFAULT_INSPECTOR_SETTINGS.fontSize,
                    headerFontSize: DEFAULT_INSPECTOR_SETTINGS.headerFontSize,
                    fontWeight: DEFAULT_INSPECTOR_SETTINGS.fontWeight,
                    letterSpacing: DEFAULT_INSPECTOR_SETTINGS.letterSpacing,
                    lineHeight: DEFAULT_INSPECTOR_SETTINGS.lineHeight,
                  }))
                }
                className="text-[10px] font-bold text-teal-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> রিসেট
              </button>
            </div>

            {/* বডি ফন্ট সাইজ স্লাইডার + প্রিসেট */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-700">প্রশ্নের ফন্ট সাইজ</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="w-5 h-5 rounded border border-slate-200 bg-white font-bold cursor-pointer hover:bg-slate-100 leading-none"
                    onClick={() =>
                      setS((prev) => ({
                        ...prev,
                        fontSize: Math.max(9, Number((prev.fontSize - 0.5).toFixed(1))),
                      }))
                    }
                  >
                    −
                  </button>
                  <span className="font-mono font-extrabold text-teal-800 bg-white border border-teal-200 rounded px-1.5 py-0.5 min-w-[44px] text-center">
                    {s.fontSize}px
                  </span>
                  <button
                    type="button"
                    className="w-5 h-5 rounded border border-slate-200 bg-white font-bold cursor-pointer hover:bg-slate-100 leading-none"
                    onClick={() =>
                      setS((prev) => ({
                        ...prev,
                        fontSize: Math.min(20, Number((prev.fontSize + 0.5).toFixed(1))),
                      }))
                    }
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={9}
                max={20}
                step={0.5}
                value={s.fontSize}
                onChange={(e) => setS((prev) => ({ ...prev, fontSize: Number(e.target.value) }))}
                className="w-full accent-teal-600 cursor-pointer"
              />
              <div className="grid grid-cols-5 gap-1">
                {[10, 11.5, 12.5, 14, 16].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setS((prev) => ({ ...prev, fontSize: sz }))}
                    className={`py-1 rounded border text-[10px] font-bold cursor-pointer transition ${
                      s.fontSize === sz
                        ? "bg-teal-600 text-white border-teal-600"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-teal-50"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            {/* শিরোনাম ফন্ট সাইজ স্লাইডার */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-700">শিরোনামের (হেডার) সাইজ</span>
                <span className="font-mono font-bold text-slate-800 bg-white border border-slate-200 rounded px-1.5 py-0.5">
                  {s.headerFontSize}px
                </span>
              </div>
              <input
                type="range"
                min={14}
                max={32}
                step={1}
                value={s.headerFontSize}
                onChange={(e) => setS((prev) => ({ ...prev, headerFontSize: Number(e.target.value) }))}
                className="w-full accent-teal-600 cursor-pointer"
              />
            </div>

            {/* অক্ষরের ফাঁকা (Letter Spacing) স্লাইডার */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-700">অক্ষরের ফাঁকা (Spacing)</span>
                <span className="font-mono font-bold text-slate-800 bg-white border border-slate-200 rounded px-1.5 py-0.5">
                  {s.letterSpacing.toFixed(1)}px
                </span>
              </div>
              <input
                type="range"
                min={-0.5}
                max={2.5}
                step={0.1}
                value={s.letterSpacing}
                onChange={(e) => setS((prev) => ({ ...prev, letterSpacing: Number(e.target.value) }))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>

            {/* ফন্ট ওজন / স্টাইল */}
            <div className="space-y-1">
              <span className="block font-semibold text-slate-700 text-[11px]">ফন্ট স্টাইল (ওজন)</span>
              <div className="grid grid-cols-4 gap-1">
                {([
                  ["normal", "সাধারণ"],
                  ["medium", "মাঝারি"],
                  ["semibold", "সেমি"],
                  ["bold", "বোল্ড"],
                ] as const).map(([w, lbl]) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setS((prev) => ({ ...prev, fontWeight: w }))}
                    className={`py-1 rounded-md border text-[10px] font-bold cursor-pointer transition ${
                      s.fontWeight === w
                        ? "bg-teal-600 text-white border-teal-600 shadow-2xs"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* সংক্ষিপ্ত প্রশ্নের কলাম (শুধুমাত্র সিংগেল / ডাবল কলাম) */}
          {shortList.length > 0 && (
            <div className="bg-teal-50/50 border border-teal-200/80 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-800 text-[12px] shrink-0">
                সংক্ষিপ্ত প্রশ্ন কলাম
              </span>
              <div className="flex items-center gap-1.5">
                {([
                  { value: 1, label: "সিংগেল" },
                  { value: 2, label: "ডাবল" },
                ] as const).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    title={`সংক্ষিপ্ত প্রশ্ন ${opt.label} কলাম`}
                    onClick={() => setS({ ...s, shortColumns: opt.value })}
                    className={`h-8 px-2.5 rounded-md border flex items-center gap-1.5 cursor-pointer transition text-[11px] font-bold ${
                      s.shortColumns === opt.value
                        ? "border-teal-600 bg-white text-teal-700 ring-1 ring-teal-500"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span className="flex items-center gap-0.5">
                      {Array.from({ length: opt.value }).map((_, i) => (
                        <span
                          key={i}
                          className={`w-2 h-4 rounded-[1px] ${
                            s.shortColumns === opt.value ? "bg-teal-500/80" : "bg-slate-300"
                          }`}
                        />
                      ))}
                    </span>
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* কলাম (অন্যান্য প্রশ্নের জন্য সাধারণ ১/২/৩ কলাম) */}
          {!hasOnlyShort && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700 text-[12px] shrink-0">কলাম</span>
              <div className="flex items-center gap-1.5">
                {([1, 2, 3] as const).map((col) => (
                  <button
                    key={col}
                    type="button"
                    title={`${toBanglaNum(col)} কলাম`}
                    onClick={() => setS({ ...s, columns: col })}
                    className={`h-8 px-2 rounded-md border flex items-center gap-0.5 cursor-pointer transition ${
                      s.columns === col
                        ? "border-teal-600 bg-white ring-1 ring-teal-500"
                        : "border-slate-200 bg-white hover:bg-slate-100"
                    }`}
                  >
                    {Array.from({ length: col }).map((_, i) => (
                      <span
                        key={i}
                        className={`w-3 h-5 rounded-[1px] ${
                          s.columns === col ? "bg-teal-500/70" : "bg-slate-300"
                        }`}
                      />
                    ))}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* কলাম ডিভাইডার */}
          {renderRowCard("columnDivider", "কলাম ডিভাইডার")}

          {/* গ্যাপ স্লাইডার বক্স */}
          <div className="border rounded-lg p-3 space-y-3 bg-slate-50 border-slate-200/80">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-slate-800">
                প্রশ্নের গ্যাপ ও পেজ-ফিট সেটিংস
              </span>
              {totalPageCount > 1 && (
                <button
                  type="button"
                  onClick={handleAutoFitOnePage}
                  className="text-[10px] font-bold text-teal-700 hover:underline cursor-pointer"
                >
                  কম্প্যাক্ট করুন
                </button>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-semibold text-slate-700">
                <span>প্রশ্নের নিচের গ্যাপ</span>
                <span>{s.questionGap}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={24}
                value={s.questionGap}
                onChange={(e) => setS({ ...s, questionGap: Number(e.target.value) })}
                className="w-full accent-teal-600"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-semibold text-slate-700">
                <span>অপশনের মাঝের গ্যাপ</span>
                <span>{s.optionGap}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                value={s.optionGap}
                onChange={(e) => setS({ ...s, optionGap: Number(e.target.value) })}
                className="w-full accent-teal-600"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-semibold text-slate-700">
                <span>অংশগুলোর মাঝের গ্যাপ</span>
                <span>{s.sectionGap}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={28}
                value={s.sectionGap}
                onChange={(e) => setS({ ...s, sectionGap: Number(e.target.value) })}
                className="w-full accent-teal-600"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-semibold text-slate-700">
                <span>লাইনের উচ্চতা (Line Height)</span>
                <span>{s.lineHeight}</span>
              </div>
              <input
                type="range"
                min={1.1}
                max={1.75}
                step={0.02}
                value={s.lineHeight}
                onChange={(e) => setS({ ...s, lineHeight: Number(e.target.value) })}
                className="w-full accent-teal-600"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-semibold text-slate-700">
                <span>কলামের গ্যাপ</span>
                <span>{s.columnGap}px</span>
              </div>
              <input
                type="range"
                min={8}
                max={40}
                value={s.columnGap}
                onChange={(e) => setS({ ...s, columnGap: Number(e.target.value) })}
                className="w-full accent-teal-600"
              />
            </div>
          </div>
        </div>

        {/* ৪. সহায়ক টুলস */}
        <div className="space-y-2 pt-2">
          {renderSectionHeader("সহায়ক টুলস")}

          {/* ডার্ক Teal-Emerald কার্ড: এক পাতায় একাধিক কপি (স্ক্রিনশট ৪-৫ অনুযায়ী) */}
          <div className="bg-gradient-to-br from-teal-700 to-emerald-800 rounded-xl p-3 space-y-2.5 shadow-sm">
            <div className="flex items-center justify-between text-white">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-[12px]">এক পাতায় একাধিক কপি</span>
                <span className="bg-amber-300 text-slate-900 text-[9px] font-black px-1.5 py-0.5 rounded-full">
                  নতুন
                </span>
              </div>
              <Copy className="w-4 h-4 text-teal-100" />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {([1, 2, 3] as const).map((cp) => (
                <button
                  key={cp}
                  type="button"
                  onClick={() => setS({ ...s, copiesPerPage: cp })}
                  className={`py-1.5 rounded-md font-extrabold text-[11px] cursor-pointer transition ${
                    s.copiesPerPage === cp
                      ? "bg-white text-teal-900 shadow-xs"
                      : "bg-white/15 text-white hover:bg-white/25"
                  }`}
                >
                  {toBanglaNum(cp)} কপি
                </button>
              ))}
            </div>

            <div className="bg-white rounded-lg p-2 space-y-1 text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer text-[11px] font-semibold">
                <input
                  type="checkbox"
                  checked={s.differentSetPerCopy}
                  onChange={() => toggle("differentSetPerCopy")}
                  className="accent-teal-600"
                />
                <span>প্রতি কপিতে আলাদা সেট (ক, খ, গ)</span>
              </label>
              {s.copiesPerPage > 1 && mcqList.length > 10 && (
                <p className="text-[10px] text-amber-700 font-medium">
                  প্রশ্ন বেশি — এই প্রশ্নপত্র এক পাতায় একাধিক কপি আঁটবে না।
                </p>
              )}
            </div>
          </div>

          {/* পুনরাবৃত্ত প্রশ্ন শনাক্ত */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-800 text-[12px]">পুনরাবৃত্ত প্রশ্ন শনাক্ত</span>
              {renderSwitch(s.detectDuplicates, () => toggle("detectDuplicates"), "পুনরাবৃত্ত প্রশ্ন শনাক্ত")}
            </div>
            <p className="bg-white border border-slate-200/70 rounded-md p-2 text-[10px] text-slate-500 text-center">
              একই প্রশ্ন একাধিকবার নির্বাচিত হলে সহজে শনাক্ত ও পরিবর্তন করা যাবে।
            </p>
          </div>

          {renderRowCard(
            "sheetMode",
            "শীট",
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
          )}

          <button
            type="button"
            onClick={handleShuffle}
            className="w-full bg-slate-50 hover:bg-teal-50/70 border border-slate-200/80 rounded-lg px-3 py-2 flex items-center justify-between cursor-pointer"
          >
            <span className="font-semibold text-slate-800 text-[12px]">শাফল (সেট কোড তৈরী)</span>
            <Shuffle className="w-4 h-4 text-slate-700" />
          </button>
        </div>

        {/* ৫. ব্র্যান্ডিং */}
        <div className="space-y-1.5 pt-2 pb-1">
          {renderSectionHeader("ব্র্যান্ডিং")}
          {(
            [
              ["showLogo", "লোগো"],
              ["showHeader", "হেডার"],
              ["showFooter", "ফুটার"],
              ["showWatermark", "জলছাপ"],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="space-y-1">
              {renderRowCard(
                key,
                label,
                <button
                  type="button"
                  onClick={() => setExpandedBranding(expandedBranding === key ? null : key)}
                  className="text-slate-500 hover:text-teal-700 cursor-pointer"
                  aria-label={`${label} সেটিংস`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
              )}
              {(key === "showWatermark" && (s.showWatermark || expandedBranding === "showWatermark")) && (
                <WatermarkControlsPanel
                  config={{
                    enabled: s.showWatermark,
                    mode: s.watermarkType,
                    text: s.watermarkText,
                    opacity: s.watermarkOpacity,
                    size: s.watermarkSize,
                    angle: s.watermarkAngle,
                    color: s.watermarkColor,
                    repeat: s.watermarkRepeat,
                  }}
                  fallbackText={config.instituteName}
                  schoolLogo={schoolLogo}
                  onChange={(patch) =>
                    setS((prev) => ({
                      ...prev,
                      ...(patch.enabled !== undefined ? { showWatermark: patch.enabled } : {}),
                      ...(patch.mode !== undefined ? { watermarkType: patch.mode } : {}),
                      ...(patch.text !== undefined ? { watermarkText: patch.text } : {}),
                      ...(patch.opacity !== undefined ? { watermarkOpacity: patch.opacity } : {}),
                      ...(patch.size !== undefined ? { watermarkSize: patch.size } : {}),
                      ...(patch.angle !== undefined ? { watermarkAngle: patch.angle } : {}),
                      ...(patch.color !== undefined ? { watermarkColor: patch.color } : {}),
                      ...(patch.repeat !== undefined ? { watermarkRepeat: patch.repeat } : {}),
                    }))
                  }
                />
              )}
              {expandedBranding === key && key === "showLogo" && !schoolLogo && (
                <p className="text-[10px] text-slate-500 px-2">
                  “আমার প্রতিষ্ঠান” পাতা থেকে লোগো আপলোড করুন।
                </p>
              )}
            </div>
          ))}
        </div>
      </aside>

      {/* প্রশ্ন এডিট মডাল */}
      {editingQuestion && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
          onClick={() => setEditingQuestion(null)}
        >
          <div
            className="bg-white text-slate-900 w-full max-w-xl max-h-[86vh] overflow-y-auto rounded-2xl p-5 space-y-3 text-xs shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center border-b pb-2 sticky top-0 bg-white">
              <h4 className="font-bold text-sm">প্রশ্ন ও উত্তর এডিট করুন ({editingQuestion.kind})</h4>
              <button
                type="button"
                onClick={() => setEditingQuestion(null)}
                className="p-1 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1">
              <span className="font-bold text-slate-700">প্রশ্ন / উদ্দীপক</span>
              <textarea
                value={editingQuestion.stem}
                onChange={(e) =>
                  setEditingQuestion({ ...editingQuestion, stem: e.target.value })
                }
                className="w-full border border-slate-200 rounded-xl p-2.5 min-h-[80px]"
              />
            </label>

            {editingQuestion.kind === "বহুনির্বাচনী" && editingQuestion.options && (
              <div className="space-y-2">
                <span className="font-bold text-slate-700 block">অপশন ও সঠিক উত্তর</span>
                <div className="grid grid-cols-2 gap-2">
                  {editingQuestion.options.map((opt, idx) => (
                    <input
                      key={idx}
                      value={opt}
                      onChange={(e) => {
                        const opts = [...(editingQuestion.options || [])];
                        opts[idx] = e.target.value;
                        setEditingQuestion({ ...editingQuestion, options: opts });
                      }}
                      placeholder={`অপশন ${BANGLA_LETTERS[idx]}`}
                      className="border border-slate-200 rounded-lg p-2"
                    />
                  ))}
                </div>
                <select
                  value={editingQuestion.correctIndex ?? 0}
                  onChange={(e) =>
                    setEditingQuestion({
                      ...editingQuestion,
                      correctIndex: Number(e.target.value),
                    })
                  }
                  className="border border-slate-200 rounded-lg p-2 font-bold w-full bg-slate-50"
                >
                  {BANGLA_LETTERS.map((l, idx) => (
                    <option key={l} value={idx}>
                      সঠিক উত্তর: ({l}) {editingQuestion.options?.[idx] || ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {editingQuestion.kind === "সৃজনশীল" && (
              <div className="space-y-2 border-t pt-2">
                <span className="font-bold text-slate-800 block">
                  সৃজনশীল প্রশ্নের অংশ ও গাইড উত্তর (ক, খ, গ, ঘ)
                </span>
                {(["k", "kh", "g", "gh"] as const).map((key, idx) => (
                  <div key={key} className="space-y-1 p-2 rounded-xl bg-slate-50 border border-slate-200">
                    <input
                      value={editingQuestion.cqParts?.[key] ?? ""}
                      onChange={(e) =>
                        setEditingQuestion({
                          ...editingQuestion,
                          cqParts: {
                            k: editingQuestion.cqParts?.k ?? "",
                            kh: editingQuestion.cqParts?.kh ?? "",
                            g: editingQuestion.cqParts?.g ?? "",
                            gh: editingQuestion.cqParts?.gh ?? "",
                            [key]: e.target.value,
                          },
                        })
                      }
                      placeholder={`(${BANGLA_LETTERS[idx]}) প্রশ্ন লিখুন`}
                      className="w-full border border-slate-200 bg-white rounded-lg p-1.5 font-medium"
                    />
                    <textarea
                      value={editingQuestion.cqAnswers?.[key] ?? ""}
                      onChange={(e) =>
                        setEditingQuestion({
                          ...editingQuestion,
                          cqAnswers: {
                            ...editingQuestion.cqAnswers,
                            [key]: e.target.value,
                          },
                        })
                      }
                      placeholder={`(${BANGLA_LETTERS[idx]}) উত্তর লিখুন (উত্তরপত্র অন থাকলে দেখাবে)`}
                      className="w-full border border-teal-200 bg-white rounded-lg p-1.5 min-h-[48px]"
                    />
                  </div>
                ))}
              </div>
            )}

            <label className="block space-y-1">
              <span className="font-bold text-slate-700">
                {editingQuestion.kind === "সংক্ষিপ্ত"
                  ? "উত্তর (উত্তরপত্র অন থাকলে দেখাবে)"
                  : editingQuestion.kind === "বহুনির্বাচনী"
                  ? "ব্যাখ্যা (ঐচ্ছিক)"
                  : "অতিরিক্ত সমাধান নোট (ঐচ্ছিক)"}
              </span>
              <textarea
                value={editingQuestion.explanation ?? ""}
                onChange={(e) =>
                  setEditingQuestion({ ...editingQuestion, explanation: e.target.value })
                }
                placeholder="উত্তর বা সংক্ষিপ্ত ব্যাখ্যা লিখুন..."
                className="w-full border border-slate-200 rounded-xl p-2.5 min-h-[68px]"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setQuestionsMap((prev) => ({
                  ...prev,
                  [editingQuestion.id]: editingQuestion,
                }));
                setEditingQuestion(null);
              }}
              className="w-full bg-teal-600 hover:bg-teal-700 text-white py-2.5 rounded-xl font-bold cursor-pointer"
            >
              আপডেট সেভ করুন
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
