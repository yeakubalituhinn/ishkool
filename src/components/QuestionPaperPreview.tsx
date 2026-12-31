import React, { useState, useRef, useEffect } from "react";
import { QuestionPaper, Question, PaperSection, SubQuestion } from "../types";
import { 
  Printer, Download, Eye, EyeOff, Trash2, Plus, Edit3, Check, RefreshCw, AlertCircle, FileText,
  Layers, CheckSquare, Sparkles, Layout, Info, Type, Settings, Shuffle, Award, ImagePlus, Image
} from "lucide-react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { exportElementToPdf } from "../utils/pdfExport";
import {
  FONT_UPDATED_EVENT,
  FontSettings,
  loadFontSettings,
  saveFontSettings,
  resolveFontCssStack,
} from "../utils/customFont";
import PaperWatermarkOverlay, {
  DEFAULT_WATERMARK_CONFIG,
  WatermarkConfig,
  WatermarkControlsPanel,
} from "./PaperWatermarkOverlay";

// Pure JavaScript mathematical converter from OKLCH to sRGB (extremely fast, zero dependencies)
function oklchToRgb(l: number, c: number, h: number): [number, number, number] {
  // Convert hue from degrees to radians
  const hRad = (h * Math.PI) / 180;
  
  // OKLCH to OKLAB
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);
  
  // OKLAB to LMS cone responses
  const l_lms = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_lms = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_lms = l - 0.0894841775 * a - 1.2914855480 * b;
  
  // Cube LMS cone responses
  const l_cube = l_lms * l_lms * l_lms;
  const m_cube = m_lms * m_lms * m_lms;
  const s_cube = s_lms * s_lms * s_lms;
  
  // LMS cubed to linear RGB
  const r_lin = +4.0767416621 * l_cube - 3.3077115913 * m_cube + 0.2309699292 * s_cube;
  const g_lin = -1.2684380046 * l_cube + 2.6097574011 * m_cube - 0.3413193965 * s_cube;
  const b_lin = -0.0041960863 * l_cube - 0.7034186147 * m_cube + 1.7076147010 * s_cube;
  
  // Linear RGB to sRGB gamma correction
  const gamma = (val: number) => {
    if (val <= 0.0031308) {
      return val * 12.92;
    }
    return 1.055 * Math.pow(val, 1 / 2.4) - 0.055;
  };
  
  const r = Math.min(255, Math.max(0, Math.round(gamma(r_lin) * 255)));
  const g = Math.min(255, Math.max(0, Math.round(gamma(g_lin) * 255)));
  const b_srgb = Math.min(255, Math.max(0, Math.round(gamma(b_lin) * 255)));
  
  return [r, g, b_srgb];
}

// Parses oklch(L C H) or oklch(L C H / alpha) from CSS string and replaces with standard rgb/rgba
function parseOklchString(str: string): string {
  // Support standard oklch(L C H) or oklch(L C H / alpha) patterns
  const oklchRegex = /oklch\(\s*([0-9.]+%?)\s+([0-9.]+)\s+([0-9.]+)(?:\s*\/\s*([0-9.]+%?))?\s*\)/gi;
  
  return str.replace(oklchRegex, (match, lStr, cStr, hStr, aStr) => {
    try {
      const l = lStr.endsWith('%') ? parseFloat(lStr) / 100 : parseFloat(lStr);
      const c = parseFloat(cStr);
      const h = parseFloat(hStr);
      
      const [r, g, b] = oklchToRgb(l, c, h);
      
      if (aStr) {
        const a = aStr.endsWith('%') ? parseFloat(aStr) / 100 : parseFloat(aStr);
        return `rgba(${r}, ${g}, ${b}, ${a})`;
      }
      return `rgb(${r}, ${g}, ${b})`;
    } catch (e) {
      return match;
    }
  });
}

// Helper function to sanitize any styles containing oklch colors before html2canvas/html2pdf parsing
async function sanitizeOklchStylesheets(): Promise<() => void> {
  const tempStyleElements: HTMLStyleElement[] = [];
  const disabledSheets: CSSStyleSheet[] = [];

  try {
    const sheets = Array.from(document.styleSheets);
    const cache = new Map<string, string>();
    const oklchRegex = /oklch\([^)]+\)/g;

    const resolveOklch = (match: string) => {
      if (cache.has(match)) {
        return cache.get(match)!;
      }
      try {
        const resolved = parseOklchString(match);
        cache.set(match, resolved);
        return resolved;
      } catch (e) {
        return match;
      }
    };

    for (const sheet of sheets) {
      try {
        let cssText = '';
        let accessible = false;

        try {
          const rules = sheet.cssRules || (sheet as any).rules;
          if (rules) {
            cssText = Array.from(rules).map((r: any) => r.cssText).join('\n');
            accessible = true;
          }
        } catch (e) {
          // Cross-origin stylesheet security exception
        }

        if (!accessible && sheet.ownerNode) {
          cssText = sheet.ownerNode.textContent || '';
          accessible = true;
        }

        if (cssText && cssText.includes('oklch')) {
          const convertedCssText = cssText.replace(oklchRegex, resolveOklch);

          const newStyle = document.createElement('style');
          newStyle.textContent = convertedCssText;
          newStyle.setAttribute('data-sanitized-pdf', 'true');
          document.head.appendChild(newStyle);
          tempStyleElements.push(newStyle);

          sheet.disabled = true;
          disabledSheets.push(sheet);
        }
      } catch (err) {
        console.warn('Error processing style sheet:', sheet, err);
      }
    }
  } catch (err) {
    console.error('Error during styles sanitization:', err);
  }

  return () => {
    tempStyleElements.forEach(el => el.remove());
    disabledSheets.forEach(sheet => {
      try {
        sheet.disabled = false;
      } catch (e) {}
    });
  };
}

interface QuestionPaperPreviewProps {
  paper: QuestionPaper;
  setPaper: React.Dispatch<React.SetStateAction<QuestionPaper | null>>;
  schoolLogo: string | null;
  onLogoChange: (base64: string | null) => void;
  isSchoolNameLocked?: boolean;
}

type PaperTheme = "simple" | "formal" | "boxed";

export default function QuestionPaperPreview({ 
  paper, 
  setPaper,
  schoolLogo,
  onLogoChange,
  isSchoolNameLocked = false,
}: QuestionPaperPreviewProps) {
  const [showAnswers, setShowAnswers] = useState(false);
  const [isContentEditable, setIsContentEditable] = useState(false);
  const [theme, setTheme] = useState<PaperTheme>("formal");
  const [textSize, setTextSize] = useState<"sm" | "md" | "lg">("md");
  const [marginSize, setMarginSize] = useState<"narrow" | "normal" | "wide" | "custom">("normal");
  const [customMarginMm, setCustomMarginMm] = useState<number>(18);
  const [layout, setLayout] = useState<"single" | "double">("single");
  const [showQRCode, setShowQRCode] = useState(true);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  // New customization states matching the settings panel screenshots
  const [showOMRAttachment, setShowOMRAttachment] = useState(false);
  const [showImportantTag, setShowImportantTag] = useState(false);
  const [showQuestionInfo, setShowQuestionInfo] = useState(false);
  const [showStudentInfo, setShowStudentInfo] = useState(true);
  const [showMarksBox, setShowMarksBox] = useState(false);

  // Advanced customization states matching the screenshots
  const [showSubjectCode, setShowSubjectCode] = useState(false);
  const [showHeaderClass, setShowHeaderClass] = useState(true);
  const [showHeaderSubject, setShowHeaderSubject] = useState(true);
  const [showHeaderChapter, setShowHeaderChapter] = useState(true);
  const [showSetCode, setShowSetCode] = useState(false);
  const [showHeaderExamName, setShowHeaderExamName] = useState(true);
  const [showHeaderInstructions, setShowHeaderInstructions] = useState(true);
  
  const [textAlignment, setTextAlignment] = useState<"left" | "center" | "right" | "justify">("justify");
  const [paperSize, setPaperSize] = useState<"a4" | "letter" | "legal" | "a5">("a4");
  const [showPageNumber, setShowPageNumber] = useState(true);
  const [pdfPageNumbering, setPdfPageNumbering] = useState(true);
  const [pdfOrientation, setPdfOrientation] = useState<"portrait" | "landscape">("portrait");
  const [pdfIncludeAnswerKey, setPdfIncludeAnswerKey] = useState(true);
  const [pdfIncludeQuestionPaper, setPdfIncludeQuestionPaper] = useState(true);
  const [optionStyle, setOptionStyle] = useState<"circle" | "parentheses" | "dot" | "bracket">("parentheses");
  const [globalFontSettings, setGlobalFontSettings] = useState<FontSettings>(() => loadFontSettings());
  const [fontType, setFontType] = useState<string>(() => loadFontSettings().defaultFont || "solaimanlipi");
  const [questionNumberFormat, setQuestionNumberFormat] = useState<
    "bangla-leading-zero" | "bangla-normal" | "bangla-parentheses" | "bangla-bracket" | "english-normal" | "bengali-letters-parentheses" | "bengali-letters-dot" | "bengali-letters-bracket"
  >("bangla-leading-zero");
  const [fontFamily, setFontFamily] = useState<"sutonnymj" | "custom" | "serif" | "sans" | "mono" | "default">(() => {
    const saved = loadFontSettings().defaultFont;
    if (saved === "custom") return "custom";
    return paper?.fontFamily && paper.fontFamily !== "sutonnymj" ? paper.fontFamily : "default";
  });

  // AI Image Generator states
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [selectedQuestionForImage, setSelectedQuestionForImage] = useState<{ sectionIndex: number; question: Question } | null>(null);
  const [imagePrompt, setImagePrompt] = useState("");
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [generatedPreviewUrl, setGeneratedPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (paper?.fontFamily) {
      setFontFamily(paper.fontFamily);
    }
  }, [paper]);

  useEffect(() => {
    const onFontUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<FontSettings>).detail;
      if (detail) {
        setGlobalFontSettings(detail);
        setFontType(detail.defaultFont || "sutonnymj");
      }
    };
    window.addEventListener(FONT_UPDATED_EVENT, onFontUpdated);
    return () => window.removeEventListener(FONT_UPDATED_EVENT, onFontUpdated);
  }, []);

  // Helper to convert all Western Arabic numerals to Bengali numerals recursively
  const convertPaperNumeralsToBengali = (obj: any): any => {
    if (obj === null || obj === undefined) return obj;
    if (typeof obj === "string") {
      const map: { [key: string]: string } = {
        "0": "০", "1": "১", "2": "২", "3": "৩", "4": "৪",
        "5": "৫", "6": "৬", "7": "৭", "8": "৮", "9": "৯"
      };
      return obj.replace(/[0-9]/g, (match) => map[match]);
    }
    if (Array.isArray(obj)) {
      return obj.map(item => convertPaperNumeralsToBengali(item));
    }
    if (typeof obj === "object") {
      const res: any = {};
      for (const key in obj) {
        if (key === "id" || key === "image" || key === "schoolLogo") {
          res[key] = obj[key];
        } else {
          res[key] = convertPaperNumeralsToBengali(obj[key]);
        }
      }
      return res;
    }
    return obj;
  };

  // Auto-convert Western Arabic numerals to Bengali numerals for non-English papers
  useEffect(() => {
    if (!paper) return;

    const hasWesternArabic = (obj: any): boolean => {
      if (obj === null || obj === undefined) return false;
      if (typeof obj === "string") {
        return /[0-9]/.test(obj);
      }
      if (Array.isArray(obj)) {
        return obj.some(hasWesternArabic);
      }
      if (typeof obj === "object") {
        for (const key in obj) {
          if (key !== "id" && key !== "image" && key !== "schoolLogo") {
            if (hasWesternArabic(obj[key])) return true;
          }
        }
      }
      return false;
    };

    const englishRegex = /^[a-zA-Z0-9\s\-\:\(\)]+$/;
    const isEnglish = (paper.subject && englishRegex.test(paper.subject)) || false;

    if (!isEnglish && hasWesternArabic(paper)) {
      const converted = convertPaperNumeralsToBengali(paper);
      setPaper(converted);
    }
  }, [paper, setPaper]);
  const [userFontSizePx, setUserFontSizePx] = useState<number>(() => {
    const saved = localStorage.getItem("qp_user_font_size");
    return saved ? Number(saved) : 14;
  });
  const [headerSpacing, setHeaderSpacing] = useState<number>(() => {
    const saved = localStorage.getItem("qp_header_spacing");
    return saved ? Number(saved) : 16;
  });
  const [userQuestionGap, setUserQuestionGap] = useState<number>(() => {
    const saved = localStorage.getItem("qp_user_question_gap");
    return saved ? Number(saved) : 12;
  });
  const [marginTopMm, setMarginTopMm] = useState<number>(() => {
    const saved = localStorage.getItem("qp_margin_top");
    return saved ? Number(saved) : 18;
  });
  const [marginBottomMm, setMarginBottomMm] = useState<number>(() => {
    const saved = localStorage.getItem("qp_margin_bottom");
    return saved ? Number(saved) : 18;
  });
  const [marginSideMm, setMarginSideMm] = useState<number>(() => {
    const saved = localStorage.getItem("qp_margin_side");
    return saved ? Number(saved) : 18;
  });
  const [marginLeftMm, setMarginLeftMm] = useState<number>(() => {
    const saved = localStorage.getItem("qp_margin_left");
    return saved ? Number(saved) : (localStorage.getItem("qp_margin_side") ? Number(localStorage.getItem("qp_margin_side")) : 18);
  });
  const [marginRightMm, setMarginRightMm] = useState<number>(() => {
    const saved = localStorage.getItem("qp_margin_right");
    return saved ? Number(saved) : (localStorage.getItem("qp_margin_side") ? Number(localStorage.getItem("qp_margin_side")) : 18);
  });
  const [smartResizing, setSmartResizing] = useState<boolean>(() => {
    const saved = localStorage.getItem("qp_smart_resizing");
    return saved === "false" ? false : true;
  });
  const [smartResizingMode, setSmartResizingMode] = useState<"prevent_overflow" | "force_one_page">(() => {
    const saved = localStorage.getItem("qp_smart_resizing_mode");
    return saved === "force_one_page" ? "force_one_page" : "prevent_overflow";
  });

  const resizeCountRef = useRef<number>(0);

  const [fontSizePx, setFontSizePx] = useState<number>(14);
  const [lineHeight, setLineHeight] = useState<number>(1.5);
  const [letterSpacing, setLetterSpacing] = useState<number>(0);
  const [showColumnDivider, setShowColumnDivider] = useState(true);
  const [questionGap, setQuestionGap] = useState<number>(12); // px
  const [columnGap, setColumnGap] = useState<number>(24); // px

  // Sync settings to localStorage
  useEffect(() => {
    localStorage.setItem("qp_user_font_size", userFontSizePx.toString());
  }, [userFontSizePx]);

  useEffect(() => {
    localStorage.setItem("qp_header_spacing", headerSpacing.toString());
  }, [headerSpacing]);

  useEffect(() => {
    localStorage.setItem("qp_user_question_gap", userQuestionGap.toString());
  }, [userQuestionGap]);

  useEffect(() => {
    localStorage.setItem("qp_margin_size", marginSize);
  }, [marginSize]);

  useEffect(() => {
    localStorage.setItem("qp_margin_top", marginTopMm.toString());
  }, [marginTopMm]);

  useEffect(() => {
    localStorage.setItem("qp_margin_bottom", marginBottomMm.toString());
  }, [marginBottomMm]);

  useEffect(() => {
    localStorage.setItem("qp_margin_side", marginSideMm.toString());
  }, [marginSideMm]);

  useEffect(() => {
    localStorage.setItem("qp_margin_left", marginLeftMm.toString());
  }, [marginLeftMm]);

  useEffect(() => {
    localStorage.setItem("qp_margin_right", marginRightMm.toString());
  }, [marginRightMm]);

  useEffect(() => {
    localStorage.setItem("qp_smart_resizing", smartResizing.toString());
  }, [smartResizing]);

  useEffect(() => {
    localStorage.setItem("qp_smart_resizing_mode", smartResizingMode);
  }, [smartResizingMode]);

  // Reset rendering state to preferred settings on input changes to restart resizing check
  useEffect(() => {
    resizeCountRef.current = 0;
    setFontSizePx(userFontSizePx);
    setQuestionGap(userQuestionGap);
  }, [paper, userFontSizePx, userQuestionGap, smartResizing, smartResizingMode]);
  
  const [detectDuplicates, setDetectDuplicates] = useState(false);
  const [showSheet, setShowSheet] = useState(false);
  
  const [showLogo, setShowLogo] = useState(true);
  const [showHeader, setShowHeader] = useState(true);
  const [showFooter, setShowFooter] = useState(false);
  const [showWatermark, setShowWatermark] = useState(false);
  const [watermarkConfig, setWatermarkConfig] = useState<WatermarkConfig>(
    DEFAULT_WATERMARK_CONFIG
  );
  const [showAddress, setShowAddress] = useState(true);
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editType, setEditType] = useState<"title" | "instruction" | "question" | "option" | "subquestion" | "answer" | null>(null);
  const [editField, setEditField] = useState<{
    sectionIndex?: number;
    questionId?: string;
    optionIndex?: number;
    subQuestionIndex?: number;
    instructionIndex?: number;
    value: string;
    marks?: number;
  } | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);

  // Pagination states and helper renderers for simulated A4 printing
  const [pages, setPages] = useState<any[]>([]);
  const [previewMode, setPreviewMode] = useState<"paginated" | "continuous">("paginated");

  const renderHeaderBlockContent = () => {
    return (
      <>
        {theme === "simple" && (
          <div className={`text-center space-y-1.5 pb-4 mb-5 border-b border-slate-300 ${showQRCode ? "pr-16 md:pr-20" : ""}`}>
            {showHeader && (paper.academicYearPlacement || "right") === "top" && (
              <div className="text-[10px] uppercase font-bold tracking-wider text-teal-600 mb-1">
                শিক্ষাবর্ষ: ২০২৬ (Academic Year)
              </div>
            )}
            {showHeader && schoolLogo && showLogo && (
              <div className="flex justify-center mb-2">
                <img src={schoolLogo} alt="School Logo" className="h-12 w-12 object-contain" referrerPolicy="no-referrer" />
              </div>
            )}
            {showHeader && (
              <h1 className="text-xl font-bold tracking-tight text-slate-900 font-sans leading-snug">
                {paper.schoolName}
              </h1>
            )}
            {showHeader && showAddress && paper.schoolAddress && (
              <p className="text-xs font-semibold text-slate-500">{paper.schoolAddress}</p>
            )}
            {showHeaderClass && (
              <p className="text-sm font-semibold text-slate-700">{paper.classLevel}</p>
            )}
            {showHeaderSubject && (
              <p className="text-sm font-semibold text-slate-700">{paper.subject}</p>
            )}
            {showHeaderExamName && (
              <p className="text-sm font-semibold text-slate-700">{paper.examName}</p>
            )}
            {(showHeaderChapter || showSetCode || showSubjectCode) && (
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-semibold text-teal-900 my-1 font-sans">
                {showHeaderChapter && (
                  <div className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-100">অধ্যায়: প্রথম ও দ্বিতীয় অধ্যায়</div>
                )}
                {showSubjectCode && (
                  <div className="bg-slate-50 text-slate-700 px-2 py-0.5 rounded border border-slate-200">বিষয় কোড: ১০১</div>
                )}
                {showSetCode && (
                  <div className="bg-teal-50 text-teal-800 px-2 py-0.5 rounded border border-teal-100 font-bold">সেট: ক (Set A)</div>
                )}
              </div>
            )}
            <div className="flex justify-between items-center text-xs font-semibold text-slate-700 pt-3 border-t border-slate-200 mt-2">
              <div>সময়— {paper.duration}</div>
              <div>পূর্ণমান— {paper.totalMarks}</div>
            </div>
          </div>
        )}

        {theme === "formal" && (
          <div className={`text-center space-y-1.5 pb-4 mb-5 border-b border-slate-800 ${showQRCode ? "pr-16 md:pr-20" : ""}`}>
            {showHeader && (paper.academicYearPlacement || "right") === "top" && (
              <div className="text-[10px] uppercase font-bold tracking-wider text-teal-600 mb-1">
                শিক্ষাবর্ষ: ২০২৬ (Academic Year)
              </div>
            )}
            {showHeader && schoolLogo && showLogo && (
              <div className="flex justify-center mb-2.5">
                <img src={schoolLogo} alt="School Logo" className="h-14 w-14 object-contain rounded-lg border border-slate-100 p-1 bg-white" referrerPolicy="no-referrer" />
              </div>
            )}
            {showHeader && (
              <h1 className="text-xl font-bold tracking-wide text-slate-900 font-serif leading-snug">
                {paper.schoolName}
              </h1>
            )}
            {showHeader && showAddress && paper.schoolAddress && (
              <p className="text-xs font-semibold text-slate-500 italic">{paper.schoolAddress}</p>
            )}
            {showHeaderClass && (
              <p className="text-sm font-bold text-slate-850">{paper.classLevel}</p>
            )}
            {showHeaderSubject && (
              <p className="text-sm font-bold text-slate-850">{paper.subject}</p>
            )}
            {showHeaderExamName && (
              <p className="text-sm font-bold text-slate-850">{paper.examName}</p>
            )}
            {(showHeaderChapter || showSetCode || showSubjectCode) && (
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-semibold text-teal-800 my-1 font-sans">
                {showHeaderChapter && (
                  <div className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-100">অধ্যায়: প্রথম ও দ্বিতীয় অধ্যায়</div>
                )}
                {showSubjectCode && (
                  <div className="bg-slate-50 text-slate-700 px-2 py-0.5 rounded border border-slate-200">বিষয় কোড: ১০১</div>
                )}
                {showSetCode && (
                  <div className="bg-teal-50 text-teal-800 px-2 py-0.5 rounded border border-teal-100 font-bold">সেট: ক (Set A)</div>
                )}
              </div>
            )}
            <div className="flex justify-between items-center text-xs font-bold text-slate-800 pt-3 w-full border-t border-slate-300 mt-2 font-serif">
              <div>সময়— {paper.duration}</div>
              <div>পূর্ণমান— {paper.totalMarks}</div>
            </div>
          </div>
        )}

        {theme === "boxed" && (
          <div className={`bg-slate-50 p-5 rounded-xl border border-slate-200 text-center space-y-1.5 mb-6 font-sans ${showQRCode ? "pr-16 md:pr-20" : ""}`}>
            {showHeader && (paper.academicYearPlacement || "right") === "top" && (
              <div className="text-xs uppercase font-black tracking-wider text-slate-500 mb-1">
                শিক্ষাবর্ষ: ২০২৬
              </div>
            )}
            {showHeader && schoolLogo && showLogo && (
              <div className={`flex ${
                (paper.logoAlignment || "center") === "left" 
                  ? "justify-start" 
                  : (paper.logoAlignment || "center") === "right" 
                  ? "justify-end" 
                  : "justify-center"
              } mb-2.5`}>
                <img src={schoolLogo} alt="School Logo" className="h-12 w-12 object-contain rounded-full border border-teal-100 p-0.5 bg-white shadow-2xs" referrerPolicy="no-referrer" />
              </div>
            )}
            {showHeader && (
              <h1 className="text-lg font-black text-slate-900 tracking-tight font-sans">{paper.schoolName}</h1>
            )}
            {showHeader && showAddress && paper.schoolAddress && (
              <p className="text-xs font-extrabold text-teal-800">📍 {paper.schoolAddress}</p>
            )}
            {showHeaderExamName && (
              <p className="text-xs font-bold text-slate-700 tracking-wide">📖 {paper.examName}</p>
            )}
            {(showHeaderChapter || showSetCode || showSubjectCode) && (
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-semibold text-teal-800 my-1 font-sans">
                {showHeaderChapter && (
                  <div className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-100">অধ্যায়: প্রথম ও দ্বিতীয় অধ্যায়</div>
                )}
                {showSubjectCode && (
                  <div className="bg-slate-50 text-slate-700 px-2 py-0.5 rounded border border-slate-200">বিষয় কোড: ১০১</div>
                )}
                {showSetCode && (
                  <div className="bg-teal-50 text-teal-800 px-2 py-0.5 rounded border border-teal-100 font-bold">সেট: ক (Set A)</div>
                )}
              </div>
            )}
            <div className="grid grid-cols-4 gap-2 text-xs font-bold text-slate-600 pt-3 border-t border-slate-200/80 mt-2">
              <div className="bg-white p-2 rounded-lg border border-slate-150">
                <div className="text-[10px] text-slate-400">বিষয়</div>
                <div className="truncate text-slate-800 font-extrabold">{showHeaderSubject ? paper.subject : "-"}</div>
              </div>
              <div className="bg-white p-2 rounded-lg border border-slate-150">
                <div className="text-[10px] text-slate-400">শ্রেণী</div>
                <div className="truncate text-slate-800 font-extrabold">{showHeaderClass ? paper.classLevel : "-"}</div>
              </div>
              <div className="bg-white p-2 rounded-lg border border-slate-150">
                <div className="text-[10px] text-slate-400">সময়</div>
                <div className="truncate text-slate-800 font-extrabold">{paper.duration}</div>
              </div>
              <div className="bg-teal-600 p-2 rounded-lg border border-teal-600 text-white">
                <div className="text-[10px] text-teal-200">পূর্ণমান</div>
                <div className="font-mono text-sm font-black leading-tight">{paper.totalMarks}</div>
              </div>
            </div>
          </div>
        )}

        {showMarksBox && (
          <div className="flex justify-end mb-4">
            <table className="border-collapse border border-slate-400 text-xs font-bold font-sans w-36 text-center">
              <thead>
                <tr>
                  <th className="border border-slate-400 p-1 bg-slate-50">বিভাগ / অংশ</th>
                  <th className="border border-slate-400 p-1 bg-slate-50">প্রাপ্ত নম্বর</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-slate-400 p-2 text-slate-700">মোট প্রাপ্তি</td>
                  <td className="border border-slate-400 p-2"></td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {showStudentInfo && theme === "simple" && (
          <div className="grid grid-cols-12 gap-3 text-xs pb-3 mb-5 border-b border-slate-100 font-sans text-slate-600 text-left items-baseline">
            <div className="col-span-6 flex items-baseline gap-1.5 min-w-0">
              <span className="shrink-0 font-semibold">নাম:</span>
              <span className="flex-1 border-b border-dotted border-slate-400" />
            </div>
            <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
              <span className="shrink-0 font-semibold">রোল:</span>
              <span className="flex-1 border-b border-dotted border-slate-400" />
            </div>
            <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
              <span className="shrink-0 font-semibold">বিভাগ:</span>
              <span className="flex-1 border-b border-dotted border-slate-400" />
            </div>
          </div>
        )}

        {showStudentInfo && theme === "formal" && (
          <div className="grid grid-cols-12 gap-3 text-xs border-b border-dashed border-slate-300 pb-3 mb-5 font-sans text-slate-600 text-left items-baseline">
            <div className="col-span-6 flex items-baseline gap-1.5 min-w-0">
              <span className="shrink-0 font-semibold">নাম:</span>
              <span className="flex-1 border-b border-dotted border-slate-400" />
            </div>
            <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
              <span className="shrink-0 font-semibold">রোল:</span>
              <span className="flex-1 border-b border-dotted border-slate-400" />
            </div>
            <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
              <span className="shrink-0 font-semibold">বিভাগ:</span>
              <span className="flex-1 border-b border-dotted border-slate-400" />
            </div>
          </div>
        )}

        {showStudentInfo && theme === "boxed" && (
          <div className="grid grid-cols-12 gap-3 text-xs border border-slate-250 rounded-xl p-3 mb-6 font-sans bg-white text-slate-600 shadow-3xs text-left items-baseline">
            <div className="col-span-6 flex items-baseline gap-1.5 min-w-0 border-r border-slate-200 pr-3">
              <span className="shrink-0 font-semibold">নাম:</span>
              <span className="flex-1 border-b border-dotted border-slate-400" />
            </div>
            <div className="col-span-3 flex items-baseline gap-1.5 min-w-0 border-r border-slate-200 pr-3">
              <span className="shrink-0 font-semibold">রোল:</span>
              <span className="flex-1 border-b border-dotted border-slate-400" />
            </div>
            <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
              <span className="shrink-0 font-semibold">বিভাগ:</span>
              <span className="flex-1 border-b border-dotted border-slate-400" />
            </div>
          </div>
        )}

        {paper.instructions && paper.instructions.length > 0 && showHeaderInstructions && (
          <div className="text-center mb-5 text-xs font-sans max-w-4xl mx-auto leading-relaxed text-slate-700">
            <p className="inline-block text-center">
              {paper.instructions.map((inst, idx) => (
                <span key={idx} className={`${idx === 1 ? "font-bold text-black" : "text-slate-850"} inline`}>
                  {idx > 0 ? " " : ""}{inst}
                </span>
              ))}
            </p>
          </div>
        )}
      </>
    );
  };

  const renderSectionHeaderContent = (section: any, sIdx: number) => {
    if (theme === "boxed") {
      return (
        <div key={`sec-head-${sIdx}`} className="flex justify-between items-center border-b border-slate-150 pb-3 text-left mb-4">
          <h3 className="text-sm font-black text-teal-950 tracking-tight flex items-center gap-2 font-sans">
            <span className="w-1.5 h-3.5 bg-teal-600 rounded"></span>
            {section.sectionTitle}
          </h3>
          <span className="text-xs font-black bg-teal-50 border border-teal-100 text-teal-800 px-2.5 py-0.5 rounded-lg font-sans">
            পূর্ণমান: {section.sectionMarks}
          </span>
        </div>
      );
    }

    if (theme === "simple") {
      return (
        <div key={`sec-head-${sIdx}`} className="border-b border-slate-200 pb-1.5 flex justify-between items-center text-left mb-4">
          <h3 className="text-sm font-extrabold text-slate-800 font-sans tracking-tight">
            {section.sectionTitle}
          </h3>
          <span className="text-xs font-bold font-sans text-slate-500">
            [মান: {section.sectionMarks}]
          </span>
        </div>
      );
    }

    return (
      <div key={`sec-head-${sIdx}`} className="flex justify-between items-center bg-slate-100 px-3 py-1.5 rounded print:bg-slate-200 print:rounded-none text-left font-sans mb-4">
        <h3 className="text-sm font-bold text-slate-800">
          {section.sectionTitle}
        </h3>
        <span className="text-xs font-bold text-slate-600 font-sans">
          [পূর্ণমান: <span className="font-mono">{section.sectionMarks}</span>]
        </span>
      </div>
    );
  };

  const renderQuestionContent = (q: any, section: any, sIdx: number) => {
    const isMCQ = q.options && q.options.length > 0;
    const isCQ = q.subQuestions && q.subQuestions.length > 0;

    return (
      <div 
        key={q.id} 
        className={`relative text-left break-inside-avoid question-item ${
          layout === "double" ? "inline-block w-full mb-4" : ""
        } ${
          (theme === "boxed" && !isCQ) 
            ? "pl-4 pr-4 py-3 bg-slate-50/30 border border-slate-150/50 rounded-xl" 
            : "pl-1 pr-1 py-1"
        }`}
        style={{ marginBottom: `${questionGap}px` }}
      >
        <div className="flex items-start text-sm text-slate-850 leading-relaxed text-justify w-full">
          <span className="font-extrabold text-black shrink-0 w-8 select-none font-serif text-[15px] text-left question-number-fixed">
            {formatQuestionNumber(q.number)}
          </span>
          <div className="flex-1">
            <span>{q.text}</span>
          </div>
          {!isCQ && q.marks !== undefined && (
            <span className="text-sm font-bold text-slate-900 shrink-0 font-serif select-none pl-4 text-right">
              {toBanglaNumeral(q.marks)}
            </span>
          )}
        </div>

        {isMCQ && q.options && (
          <>
            {theme === "boxed" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3 ml-8 pl-1 text-xs">
                {q.options.map((opt, oIdx) => (
                  <div key={oIdx} className="flex gap-2 items-center bg-white px-3 py-2 rounded-lg border border-slate-200/80">
                    {getOptionPrefix(oIdx)}
                    <div className="flex-1 text-slate-800 font-sans">
                      {opt}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 ml-8 pl-1 text-xs">
                {q.options.map((opt, oIdx) => (
                  <div key={oIdx} className="flex gap-2 items-center">
                    {getOptionPrefix(oIdx)}
                    <div className="flex-1">{opt}</div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {isCQ && q.subQuestions && (
          <div className="mt-3.5 pl-8 space-y-2.5">
            {q.subQuestions.map((sub, subIdx) => (
              <div key={subIdx} className="flex items-start justify-between text-sm w-full gap-4">
                <div className="flex items-start flex-1 text-left leading-relaxed">
                  <span className="font-bold text-black shrink-0 w-8 select-none">
                    {formatSubMark(sub.mark)}
                  </span>
                  <div className="flex-1 text-justify">
                    <span>{sub.text}</span>
                  </div>
                </div>
                <span className="text-sm font-bold text-black shrink-0 select-none pl-4 text-right">
                  {toBanglaNumeral(sub.marks)}
                </span>
              </div>
            ))}
          </div>
        )}

        {showAnswers && q.answer && (
          <div className="mt-3 ml-4 p-2.5 bg-teal-50/40 rounded-xl border border-teal-100 text-xs text-teal-950 font-sans">
            <span className="font-extrabold text-[10px] bg-teal-100 border border-teal-200 text-teal-800 px-1.5 py-0.5 rounded font-sans uppercase tracking-wider mr-1.5">সমাধান / উত্তর নির্দেশিকা:</span>
            <div className="inline leading-relaxed">{q.answer}</div>
          </div>
        )}
      </div>
    );
  };

  const renderAnswerKeyContent = () => {
    return (
      <div className="mt-10 pt-6 border-t-2 border-dashed border-teal-200 font-sans text-left space-y-4">
        <div className="flex items-center gap-2 border-b border-teal-100 pb-2">
          <CheckSquare className="w-5 h-5 text-teal-600" />
          <h3 className="text-sm font-extrabold text-slate-800 tracking-tight">উত্তরমালা ও সমাধান নির্দেশিকা (Answer Key & Solutions)</h3>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-1">
          {paper.sections.map((sec, sIdx) => {
            const mcqs = sec.questions.filter(q => q.options && q.options.length > 0);
            const nonMcqs = sec.questions.filter(q => !q.options || q.options.length === 0);
            
            if (mcqs.length === 0 && nonMcqs.length === 0) return null;

            return (
              <div key={sIdx} className="space-y-3 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                <h4 className="text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1.5 rounded-lg font-sans border border-slate-200/50">{sec.sectionTitle}</h4>
                
                {mcqs.length > 0 && (
                  <div className="space-y-1.5 pl-1.5">
                    <span className="text-[10px] text-slate-450 uppercase tracking-wider block font-black">বহুনির্বাচনী সঠিক উত্তরসমূহ (MCQ Correct Keys):</span>
                    <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                      {mcqs.map((q) => (
                        <div key={q.id} className="text-xs font-semibold">
                          <span className="font-bold text-slate-400 font-sans">{formatQuestionNumber(q.number)} </span>
                          <span className="font-extrabold text-teal-600 bg-teal-50 border border-teal-100 px-2 py-0.5 rounded font-sans">{q.answer || "ক"}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {nonMcqs.length > 0 && (
                  <div className="space-y-2 pl-1.5 pt-1 border-t border-slate-200/40 mt-2">
                    <span className="text-[10px] text-slate-450 uppercase tracking-wider block font-black">সৃজনশীল/অন্যান্য সমাধান নির্দেশিকা:</span>
                    {nonMcqs.map((q) => (
                      <div key={q.id} className="text-xs leading-normal space-y-1">
                        <div className="font-bold text-slate-755 font-sans">{formatQuestionNumber(q.number)} নং প্রশ্নের সমাধান:</div>
                        <p className="text-slate-600 bg-white p-2 border border-slate-150 rounded-lg text-[11px] leading-relaxed italic">{q.answer || "আদর্শ সমাধান ও মূল্যায়ন নির্দেশিকা প্রশ্নপত্রের সাথে যুক্ত রয়েছে।"}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const recalculatePagination = () => {
    const scratchpad = document.getElementById("measuring-scratchpad");
    if (!scratchpad) return;

    const measureItems = scratchpad.querySelectorAll(".measure-item");
    const headerItems: any[] = [];
    const contentItems: any[] = [];

    measureItems.forEach((item: any) => {
      const type = item.getAttribute("data-type");
      const height = item.offsetHeight || item.getBoundingClientRect().height;
      const sIdxAttr = item.getAttribute("data-sidx");
      const sIdx = sIdxAttr !== null && sIdxAttr !== "" ? parseInt(sIdxAttr) : null;
      const qId = item.getAttribute("data-qid");

      const itemData = { type, height, sIdx, qId };
      if (type === "header") {
        headerItems.push(itemData);
      } else {
        contentItems.push(itemData);
      }
    });

    const topPaddingPx = (() => {
      if (marginSize === "narrow") return 24;
      if (marginSize === "wide") return 72;
      if (marginSize === "normal") return 48;
      return Math.round(marginTopMm * 2.6);
    })();
    const bottomPaddingPx = (() => {
      if (marginSize === "narrow") return 24;
      if (marginSize === "wide") return 72;
      if (marginSize === "normal") return 48;
      return Math.round(marginBottomMm * 2.6);
    })();
    const pageHeight = 1123;
    const footerSpace = 40;
    const pageContentMaxHeight = pageHeight - topPaddingPx - bottomPaddingPx - footerSpace;

    const newPages: any[][] = [];
    let currentPage: any[] = [];
    let currentHeight = 0;

    const headerBlock = headerItems[0] || { type: "header", height: 0 };
    currentPage.push(headerBlock);
    currentHeight += headerBlock.height;

    contentItems.forEach((item) => {
      if (currentHeight + item.height > pageContentMaxHeight) {
        if (currentPage.length > 0) {
          newPages.push(currentPage);
        }
        currentPage = [item];
        currentHeight = item.height;
      } else {
        currentPage.push(item);
        currentHeight += item.height;
      }
    });

    if (currentPage.length > 0) {
      newPages.push(currentPage);
    }

    setPages(newPages);

    // Smart Resizing check
    if (smartResizing) {
      let shouldShrink = false;
      if (smartResizingMode === "force_one_page" && newPages.length > 1) {
        shouldShrink = true;
      } else if (smartResizingMode === "prevent_overflow" && newPages.length > 1) {
        // If the last page has less than 160px of content height, pull it back to the previous page(s)
        if (currentHeight < 160) {
          shouldShrink = true;
        }
      }

      if (shouldShrink && (fontSizePx > 10 || questionGap > 4)) {
        if (resizeCountRef.current < 5) {
          resizeCountRef.current += 1;
          if (fontSizePx > 10) {
            setFontSizePx(prev => Math.max(10, prev - 1));
          } else if (questionGap > 4) {
            setQuestionGap(prev => Math.max(4, prev - 2));
          }
        }
      }
    }
  };

  // Recalculate pagination whenever parameters change
  useEffect(() => {
    const handler = setTimeout(() => {
      recalculatePagination();
    }, 150);

    return () => clearTimeout(handler);
  }, [
    paper,
    fontSizePx,
    lineHeight,
    marginSize,
    customMarginMm,
    marginTopMm,
    marginBottomMm,
    marginSideMm,
    marginLeftMm,
    marginRightMm,
    smartResizing,
    smartResizingMode,
    userFontSizePx,
    userQuestionGap,
    layout,
    questionGap,
    showAnswers,
    showQRCode,
    showMarksBox,
    showStudentInfo,
    theme,
    fontType,
    fontFamily
  ]);

  useEffect(() => {
    if (showPrintPreview) {
      recalculatePagination();
    }
  }, [showPrintPreview]);

  const getMarginCSSValue = () => {
    if (marginSize === "narrow") return "10mm 10mm 10mm 10mm";
    if (marginSize === "wide") return "25mm 25mm 25mm 25mm";
    if (marginSize === "normal") return "18mm 18mm 18mm 18mm";
    return `${marginTopMm}mm ${marginRightMm}mm ${marginBottomMm}mm ${marginLeftMm}mm`;
  };

  const getPDFMarginValue = () => {
    if (marginSize === "narrow") return [10, 10, 10, 10];
    if (marginSize === "wide") return [25, 25, 25, 25];
    if (marginSize === "normal") return [18, 18, 18, 18];
    return [marginTopMm, marginRightMm, marginBottomMm, marginLeftMm];
  };

  const getClonePadding = () => {
    if (marginSize === "narrow") return "24px 24px 24px 24px";
    if (marginSize === "wide") return "72px 72px 72px 72px";
    if (marginSize === "normal") return "48px 48px 48px 48px";
    return `${Math.round(marginTopMm * 2.6)}px ${Math.round(marginRightMm * 2.6)}px ${Math.round(marginBottomMm * 2.6)}px ${Math.round(marginLeftMm * 2.6)}px`;
  };

  const getQRCodePosition = () => {
    if (marginSize === "narrow") return { top: "16px", right: "16px" };
    if (marginSize === "wide") return { top: "40px", right: "40px" };
    if (marginSize === "normal") return { top: "28px", right: "28px" };
    const topPx = `${Math.round(marginTopMm * 1.5 + 8)}px`;
    const rightPx = `${Math.round(marginRightMm * 1.5 + 8)}px`;
    return { top: topPx, right: rightPx };
  };

  // Trigger Print Preview Modal first
  const handlePrint = () => {
    setShowPrintPreview(true);
  };

  // Actual Browser Print Trigger (close preview modal first so full A4 sheet prints cleanly)
  const triggerNativePrint = () => {
    setShowPrintPreview(false);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  // Export to A4 PDF using safe html2pdf wrapper (no Illegal invocation / oklch crash)
  const handleExportPDF = async () => {
    if (!paperRef.current) return;
    setIsExporting(true);
    setPdfError(null);

    try {
      const isPaginated = previewMode === "paginated";
      const originalElement =
        isPaginated && document.getElementById("simulated-paginated-area")
          ? document.getElementById("simulated-paginated-area")!
          : paperRef.current!;

      const fileName = `${paper.subject.replace(/\s+/g, "_")}_${paper.classLevel.replace(/\s+/g, "_")}_প্রশ্নপত্র.pdf`;

      const paginatedPageCount = isPaginated
        ? originalElement.querySelectorAll(".simulated-page-container").length
        : 0;
      const estimatedSingleHeight =
        paperSize === "a5" ? 794 : paperSize === "letter" ? 1056 : paperSize === "legal" ? 1344 : 1123;
      const fitsOne = isPaginated
        ? paginatedPageCount === 1
        : originalElement.scrollHeight <=
          (pdfOrientation === "landscape" ? 794 : estimatedSingleHeight) + 6;

      await exportElementToPdf({
        element: originalElement,
        filename: fileName,
        orientation: pdfOrientation,
        paperFormat: paperSize,
        exactPageCount: fitsOne ? 1 : isPaginated ? paginatedPageCount : undefined,
        pagebreak: isPaginated
          ? { mode: ["css", "legacy"] }
          : { mode: ["avoid-all", "css", "legacy"] },
        prepareClone: (clone) => {
          clone.style.padding = getClonePadding();

          if (isPaginated) {
            const pagesInClone = clone.querySelectorAll(".simulated-page-container");
            pagesInClone.forEach((pageEl: any) => {
              pageEl.style.width = pdfOrientation === "landscape" ? "1123px" : "794px";
              pageEl.style.height = pdfOrientation === "landscape" ? "794px" : "1123px";
              pageEl.style.minHeight = pdfOrientation === "landscape" ? "794px" : "1123px";
              pageEl.style.boxShadow = "none";
              pageEl.style.border = "none";
              pageEl.style.margin = "0";
              pageEl.style.pageBreakAfter = "always";
              pageEl.style.breakAfter = "page";
              pageEl.style.boxSizing = "border-box";
              pageEl.style.background = "#ffffff";
              pageEl.style.color = "#000000";
            });
          }

          if (!pdfIncludeQuestionPaper) {
            const questionContent = clone.querySelector("#pdf-question-content");
            if (questionContent) questionContent.remove();
            const qrCodeEl = clone.querySelector('[style*="width: 74px"]');
            if (qrCodeEl) qrCodeEl.remove();
          }

          const answerKeyInClone = clone.querySelector("#pdf-answer-key") as HTMLElement | null;
          if (answerKeyInClone) {
            if (pdfIncludeAnswerKey) {
              answerKeyInClone.style.display = "block";
            } else {
              answerKeyInClone.remove();
            }
          }
        },
      });
    } catch (error) {
      console.error("PDF Export Error:", error);
      setPdfError(
        "সরাসরি পিডিএফ ডাউনলোডে সমস্যা হয়েছে। অনুগ্রহ করে ‘প্রিন্ট করুন’ বাটন ব্যবহার করে Save as PDF বেছে নিন।"
      );
    } finally {
      setIsExporting(false);
    }
  };

  // Shuffle function to randomly reorder questions in each section (Set Code generation)
  const handleShuffleQuestions = () => {
    setPaper(prev => {
      if (!prev) return null;
      const updatedSections = prev.sections.map(sec => {
        // Shuffle helper
        const questionsCopy = [...sec.questions];
        for (let i = questionsCopy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [questionsCopy[i], questionsCopy[j]] = [questionsCopy[j], questionsCopy[i]];
        }
        
        // Re-assign correct sequential question numbers
        const numbers = ["১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯", "১০", "১১", "১২", "১৩", "১৪", "১৫", "১৬", "১৭", "১৮", "১৯", "২০"];
        const updatedQuestions = questionsCopy.map((q, qIdx) => ({
          ...q,
          number: numbers[qIdx] || String(qIdx + 1)
        }));

        return {
          ...sec,
          questions: updatedQuestions
        };
      });

      return {
        ...prev,
        sections: updatedSections
      };
    });
  };
  const handleStartEdit = (
    type: "title" | "instruction" | "question" | "option" | "subquestion" | "answer",
    payload: any
  ) => {
    setEditType(type);
    setEditField(payload);
    setEditingId(payload.questionId || payload.id || "edit");
  };

  // Save blur/editable updates instantly
  const handleBlurUpdate = (
    type: "title" | "instruction" | "question" | "option" | "subquestion" | "answer",
    payload: any,
    newValue: string,
    isNumeric: boolean = false
  ) => {
    setPaper((prev) => {
      if (!prev) return prev;
      const updated = { ...prev };

      if (type === "title") {
        const fieldName = payload.questionId as keyof QuestionPaper;
        if (fieldName === "schoolName" && isSchoolNameLocked) {
          return prev;
        }
        if (fieldName in updated) {
          (updated as any)[fieldName] = newValue;
        }
      } else if (type === "instruction" && payload.instructionIndex !== undefined) {
        updated.instructions[payload.instructionIndex] = newValue;
      } else if (type === "question" && payload.sectionIndex !== undefined && payload.questionId) {
        const section = updated.sections[payload.sectionIndex];
        section.questions = section.questions.map((q) => {
          if (q.id === payload.questionId) {
            if (isNumeric) {
              const parsedMarks = parseInt(newValue) || 0;
              return { ...q, marks: parsedMarks };
            }
            return { ...q, text: newValue };
          }
          return q;
        });
      } else if (type === "option" && payload.sectionIndex !== undefined && payload.questionId && payload.optionIndex !== undefined) {
        const section = updated.sections[payload.sectionIndex];
        section.questions = section.questions.map((q) => {
          if (q.id === payload.questionId && q.options) {
            const updatedOptions = [...q.options];
            updatedOptions[payload.optionIndex] = newValue;
            return { ...q, options: updatedOptions };
          }
          return q;
        });
      } else if (type === "subquestion" && payload.sectionIndex !== undefined && payload.questionId && payload.subQuestionIndex !== undefined) {
        const section = updated.sections[payload.sectionIndex];
        section.questions = section.questions.map((q) => {
          if (q.id === payload.questionId && q.subQuestions) {
            const updatedSubs = [...q.subQuestions];
            if (isNumeric) {
              const parsedMarks = parseInt(newValue) || 0;
              updatedSubs[payload.subQuestionIndex] = {
                ...updatedSubs[payload.subQuestionIndex],
                marks: parsedMarks,
              };
            } else {
              updatedSubs[payload.subQuestionIndex] = {
                ...updatedSubs[payload.subQuestionIndex],
                text: newValue,
              };
            }
            return { ...q, subQuestions: updatedSubs };
          }
          return q;
        });
      } else if (type === "answer" && payload.sectionIndex !== undefined && payload.questionId) {
        const section = updated.sections[payload.sectionIndex];
        section.questions = section.questions.map((q) => {
          if (q.id === payload.questionId) {
            return { ...q, answer: newValue };
          }
          return q;
        });
      }

      // Recalculate section marks and total marks when marks are updated
      if (isNumeric) {
        updated.sections.forEach((section) => {
          section.sectionMarks = section.questions.reduce((sum, q) => {
            if (q.subQuestions) {
              return sum + q.subQuestions.reduce((subSum, s) => subSum + s.marks, 0);
            }
            return sum + (q.marks || 0);
          }, 0);
        });
        updated.totalMarks = updated.sections.reduce((sum, s) => sum + s.sectionMarks, 0);
      }

      return updated;
    });
  };

  const handleSaveEdit = () => {
    if (!editField || !editType) return;

    handleBlurUpdate(editType, editField, editField.value, editField.marks !== undefined);

    setEditingId(null);
    setEditType(null);
    setEditField(null);
  };

  // Delete a question
  const handleDeleteQuestion = (sectionIndex: number, questionId: string) => {
    setPaper((prev) => {
      if (!prev) return prev;
      const updated = { ...prev };
      const section = updated.sections[sectionIndex];
      section.questions = section.questions.filter((q) => q.id !== questionId);
      
      // Recalculate section marks based on remaining questions
      section.sectionMarks = section.questions.reduce((sum, q) => {
        if (q.subQuestions) {
          return sum + q.subQuestions.reduce((subSum, s) => subSum + s.marks, 0);
        }
        return sum + (q.marks || 0);
      }, 0);

      // Recalculate total marks
      updated.totalMarks = updated.sections.reduce((sum, s) => sum + s.sectionMarks, 0);
      
      return updated;
    });
  };

  // Add a blank question to a section
  const handleAddQuestion = (sectionIndex: number) => {
    setPaper((prev) => {
      if (!prev) return prev;
      const updated = { ...prev };
      const section = updated.sections[sectionIndex];
      
      const newId = `q_added_${Date.now()}`;
      const newNum = String(section.questions.length + 1);
      
      const isMCQSection = section.sectionTitle.toLowerCase().includes("mcq") || 
                           section.sectionTitle.toLowerCase().includes("বহুনির্বাচনী");
      const isCQSection = section.sectionTitle.toLowerCase().includes("সৃজনশীল") || 
                          section.sectionTitle.toLowerCase().includes("creative");

      const newQuestion: Question = {
        id: newId,
        number: newNum,
        text: isCQSection 
          ? "উদ্দীপক: নিচের উদ্দীপকটি পড়ো এবং প্রশ্নগুলোর উত্তর দাও।" 
          : "নতুন যোগ করা প্রশ্নটির বিবরণ এখানে লিখুন।",
        marks: isMCQSection ? 1 : isCQSection ? 10 : 5,
        options: isMCQSection ? ["ক) অপশন ১", "খ) অপশন ২", "গ) অপশন ৩", "ঘ) অপশন ৪"] : undefined,
        answer: "সঠিক উত্তর বা সমাধান নির্দেশিকা এখানে লিখুন।",
        subQuestions: isCQSection ? [
          { mark: "ক", text: "জ্ঞানমূলক প্রশ্নের বিবরণ লিখুন।", marks: 1 },
          { mark: "খ", text: "অনুধাবনমূলক প্রশ্নের বিবরণ লিখুন।", marks: 2 },
          { mark: "গ", text: "প্রয়োগমূলক প্রশ্নের বিবরণ লিখুন।", marks: 3 },
          { mark: "ঘ", text: "উচ্চতর দক্ষতামূলক প্রশ্নের বিবরণ লিখুন।", marks: 4 }
        ] : undefined
      };

      section.questions.push(newQuestion);
      
      // Recalculate section marks
      section.sectionMarks = section.questions.reduce((sum, q) => {
        if (q.subQuestions) {
          return sum + q.subQuestions.reduce((subSum, s) => subSum + s.marks, 0);
        }
        return sum + (q.marks || 0);
      }, 0);

      // Recalculate total marks
      updated.totalMarks = updated.sections.reduce((sum, s) => sum + s.sectionMarks, 0);
      
      return updated;
    });
  };

  // Open AI Image Attachment Modal
  const handleOpenImageModal = (sectionIndex: number, question: Question) => {
    // Generate a default descriptive prompt in English for better Imagen generation quality
    let suggestedPrompt = `A detailed, realistic school textbook educational illustration representing the concept of: ${question.text.slice(0, 100)}`;
    
    // Check if the prompt/subject looks like a science/math topic to customize prompt style
    if (paper?.subject?.toLowerCase().includes("বিজ্ঞান") || paper?.subject?.toLowerCase().includes("science")) {
      suggestedPrompt = `A clean, precise, labeled educational diagram of scientific concept: ${question.text.slice(0, 100)}, white background, simple lines, textbook style`;
    } else if (paper?.subject?.toLowerCase().includes("ইতিহাস") || paper?.subject?.toLowerCase().includes("history")) {
      suggestedPrompt = `A historical textbook illustration depicting: ${question.text.slice(0, 100)}, classic monochrome or light wash style`;
    } else if (paper?.subject?.toLowerCase().includes("ভূগোল") || paper?.subject?.toLowerCase().includes("geography")) {
      suggestedPrompt = `A clean geographic map or cartographic diagram showing: ${question.text.slice(0, 100)}, clear colors, textbook style`;
    }

    setSelectedQuestionForImage({ sectionIndex, question });
    setImagePrompt(suggestedPrompt);
    setGeneratedPreviewUrl(question.image || null);
    setIsImageModalOpen(true);
  };

  // Generate stimulus image using backend API
  const handleGenerateStimulusImage = async () => {
    if (!imagePrompt) return;
    setIsGeneratingImage(true);
    try {
      const response = await fetch("/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: imagePrompt }),
      });
      if (!response.ok) throw new Error("Image generation failed");
      const data = await response.json();
      setGeneratedPreviewUrl(data.imageUrl);
    } catch (err) {
      console.error("Failed to generate image:", err);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  // Save the generated image to the question paper state
  const handleSaveAttachedImage = () => {
    if (!selectedQuestionForImage || !generatedPreviewUrl) return;
    const { sectionIndex, question } = selectedQuestionForImage;
    
    setPaper((prev) => {
      if (!prev) return null;
      const updated = { ...prev };
      updated.sections = updated.sections.map((sec, sIdx) => {
        if (sIdx !== sectionIndex) return sec;
        return {
          ...sec,
          questions: sec.questions.map((q) => {
            if (q.id !== question.id) return q;
            return { ...q, image: generatedPreviewUrl };
          }),
        };
      });
      return updated;
    });
    
    setIsImageModalOpen(false);
    setSelectedQuestionForImage(null);
    setGeneratedPreviewUrl(null);
  };

  // Remove the attached image from a question
  const handleRemoveImage = (sectionIndex: number, questionId: string) => {
    setPaper((prev) => {
      if (!prev) return null;
      const updated = { ...prev };
      updated.sections = updated.sections.map((sec, sIdx) => {
        if (sIdx !== sectionIndex) return sec;
        return {
          ...sec,
          questions: sec.questions.map((q) => {
            if (q.id !== questionId) return q;
            const { image, ...rest } = q;
            return rest;
          }),
        };
      });
      return updated;
    });
  };

  // Helper for inline input/contentEditable renderer
  const renderEditableText = (
    value: string,
    onSavePayload: any,
    type: "title" | "instruction" | "question" | "option" | "subquestion" | "answer",
    isNumeric: boolean = false,
    additionalProps: any = {}
  ) => {
    if (type === "title" && onSavePayload?.questionId === "schoolName" && isSchoolNameLocked) {
      return <span>{value}</span>;
    }
    if (isContentEditable) {
      return (
        <span
          contentEditable={true}
          suppressContentEditableWarning={true}
          onBlur={(e) => {
            const newValue = e.currentTarget.innerText || e.currentTarget.textContent || "";
            handleBlurUpdate(type, onSavePayload, newValue, isNumeric);
          }}
          className="outline-none focus:bg-amber-100 focus:ring-2 focus:ring-amber-500 rounded px-1.5 -mx-1 border-b border-dashed border-amber-400 bg-amber-50/20 hover:bg-amber-50/40 transition-all cursor-text inline-block min-w-[20px]"
          title="সরাসরি টাইপ করুন"
        >
          {value}
        </span>
      );
    }

    const isEditing = editingId === (onSavePayload.questionId || onSavePayload.id || "edit") && editType === type && 
                     (onSavePayload.optionIndex === undefined || editField?.optionIndex === onSavePayload.optionIndex) &&
                     (onSavePayload.subQuestionIndex === undefined || editField?.subQuestionIndex === onSavePayload.subQuestionIndex) &&
                     (onSavePayload.instructionIndex === undefined || editField?.instructionIndex === onSavePayload.instructionIndex);

    if (isEditing && editField) {
      return (
        <span className="flex items-center gap-2 print:hidden w-full">
          {isNumeric ? (
            <input
              type="number"
              value={editField.marks || 0}
              onChange={(e) => setEditField({ ...editField, marks: parseInt(e.target.value) || 0 })}
              className="px-2 py-1 border border-teal-500 rounded bg-teal-50/30 text-xs font-mono w-16 focus:outline-none"
            />
          ) : (
            <textarea
              rows={2}
              value={editField.value}
              onChange={(e) => setEditField({ ...editField, value: e.target.value })}
              className="flex-1 px-2.5 py-1.5 border border-teal-500 rounded-lg bg-teal-50/30 text-sm focus:outline-none focus:ring-1 focus:ring-teal-500 leading-relaxed font-sans w-full"
            />
          )}
          <button
            onClick={handleSaveEdit}
            className="p-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-750 transition-colors cursor-pointer shrink-0"
            title="সংরক্ষণ করুন"
          >
            <Check className="w-4 h-4" />
          </button>
        </span>
      );
    }

    return (
      <span 
        onClick={() => handleStartEdit(type, { ...onSavePayload, value, marks: additionalProps.marks })}
        className="group relative cursor-pointer hover:bg-teal-50/40 rounded px-1 -mx-1 transition-all duration-150 inline-block"
        title="এডিট করতে ক্লিক করুন"
      >
        <span className="leading-relaxed">{value}</span>
        <Edit3 className="w-3.5 h-3.5 text-teal-500 opacity-0 group-hover:opacity-100 absolute -right-5 top-1/2 -translate-y-1/2 transition-opacity duration-150 print:hidden shrink-0" />
      </span>
    );
  };

  // Helper to generate styled option prefixes like (ক), ক), ক. or circled ক
  const getOptionPrefix = (index: number) => {
    const banglaOptions = ["ক", "খ", "গ", "ঘ"];
    const englishOptions = ["ক", "খ", "গ", "ঘ"]; // Keep Bangla as requested in standard, fallback to English if chosen
    const optText = fontType === "english" ? ["a", "b", "c", "d"][index] : banglaOptions[index];

    if (optionStyle === "circle") {
      return (
        <span className="w-5 h-5 rounded-full border border-slate-300 flex items-center justify-center text-[9px] font-bold shrink-0 bg-slate-50 print:border-slate-500 font-sans">
          {optText}
        </span>
      );
    } else if (optionStyle === "parentheses") {
      return (
        <span className="font-bold shrink-0 text-slate-700 font-sans mr-0.5">
          ({optText})
        </span>
      );
    } else if (optionStyle === "dot") {
      return (
        <span className="font-bold shrink-0 text-slate-700 font-sans">
          {optText}.
        </span>
      );
    } else if (optionStyle === "bracket") {
      return (
        <span className="font-bold shrink-0 text-slate-700 font-sans">
          {optText})
        </span>
      );
    }
    return `(${optText})`;
  };

  const toBanglaNumeral = (num: string | number): string => {
    const numStr = String(num);
    const map: { [key: string]: string } = {
      "0": "০", "1": "১", "2": "২", "3": "৩", "4": "৪",
      "5": "৫", "6": "৬", "7": "৭", "8": "৮", "9": "৯"
    };
    return numStr.replace(/[0-9]/g, (match) => map[match] || match);
  };

  const toEnglishNumeral = (num: string | number): string => {
    const numStr = String(num);
    const map: { [key: string]: string } = {
      "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
      "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9"
    };
    return numStr.replace(/[০-৯]/g, (match) => map[match] || match);
  };

  const formatQuestionNumber = (num: string): string => {
    let cleaned = num.trim().replace(/[().]/g, "");
    let engStr = toEnglishNumeral(cleaned);
    let parsed = parseInt(engStr, 10);

    if (isNaN(parsed)) {
      if (questionNumberFormat.includes("parentheses")) return `(${num})`;
      if (questionNumberFormat.includes("bracket")) return `${num})`;
      return `${num}.`;
    }

    if (questionNumberFormat === "bangla-leading-zero") {
      const bangla = toBanglaNumeral(parsed);
      return parsed < 10 ? "০" + bangla + "." : bangla + ".";
    }
    if (questionNumberFormat === "bangla-normal") {
      return toBanglaNumeral(parsed) + ".";
    }
    if (questionNumberFormat === "bangla-parentheses") {
      return `(${toBanglaNumeral(parsed)})`;
    }
    if (questionNumberFormat === "bangla-bracket") {
      return `${toBanglaNumeral(parsed)})`;
    }
    if (questionNumberFormat === "english-normal") {
      return `${parsed}.`;
    }
    
    // Bengali letters indexing format
    const banglaAlphabet = ["ক", "খ", "গ", "ঘ", "ঙ", "চ", "ছ", "জ", "ঝ", "ঞ", "ট", "ঠ", "ড", "ঢ", "ণ", "ত", "থ", "দ", "ধ", "ন", "প", "ফ", "ব", "ভ", "ম", "য", "র", "ল", "শ", "ষ", "স", "হ"];
    const letter = banglaAlphabet[(parsed - 1) % banglaAlphabet.length] || "ক";
    
    if (questionNumberFormat === "bengali-letters-parentheses") {
      return `(${letter})`;
    }
    if (questionNumberFormat === "bengali-letters-bracket") {
      return `${letter})`;
    }
    return `${letter}.`;
  };

  const formatSubMark = (mark: string): string => {
    const cleaned = mark.replace(/[()]/g, "").trim();
    return `(${cleaned})`;
  };

  // Generate QR Code that redirects to the online exam
  const qrCodeRedirectUrl = `${window.location.origin}/?tab=online_exam&paper_id=${paper.id || Date.now()}&exam=${encodeURIComponent(paper.examName)}&subject=${encodeURIComponent(paper.subject)}&class=${encodeURIComponent(paper.classLevel)}`;
  const qrCodeDataUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(qrCodeRedirectUrl)}&ecc=M&margin=4`;

  const getFontFamilyCSS = () => {
    return resolveFontCssStack(fontType || fontFamily, globalFontSettings);
  };

  // Build the outer container class wrapper to resemble a realistic, pristine physical A4 paper page
  const containerClass = `
    bg-white mx-auto text-slate-900 transition-all duration-300 relative rounded-none
    shadow-[0_16px_48px_rgba(0,0,0,0.1)] border border-slate-200/60
  `.replace(/\s+/g, " ").trim();

  return (
    <>
      <div className="flex flex-col lg:flex-row gap-6 items-start w-full">
      {/* Left Main Workspace (A4 Sheet + Top Panel) */}
      <div className="flex-1 w-full space-y-6 min-w-0">

      {/* Interactive Toolbar for Quick Actions & Font selection */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-teal-50 text-teal-600 rounded-xl border border-teal-100">
            <Type className="w-4 h-4" />
          </div>
          <div className="text-left">
            <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">ডকুমেন্ট টুলবার (Document Toolbar)</h4>
            <p className="text-[10px] text-slate-450 mt-0.5">পছন্দসই পেশাদার ফন্ট নির্বাচন করুন</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-xs font-extrabold text-slate-550">বাংলা ফন্ট (Font Face):</span>
          <select
            value={fontType}
            onChange={(e) => setFontType(e.target.value)}
            className="bg-slate-50 hover:bg-slate-100 border border-slate-250 rounded-xl px-3 py-1.5 text-xs font-extrabold text-slate-750 focus:outline-teal-600 focus:border-teal-600 cursor-pointer transition-all"
            id="toolbar-font-selector"
          >
            <option value="solaimanlipi">SolaimanLipi / Noto Sans (ডিফল্ট Unicode)</option>
            <option value="notosans">Noto Sans Bengali (ক্লিন Unicode)</option>
            <option value="hindsiliguri">Hind Siliguri (মডার্ন স্যান্স)</option>
            <option value="notoserif">Noto Serif Bengali (ক্লাসিক সেরিফ)</option>
            <option value="kalpurush">Kalpurush (কালপুরুষ)</option>
            <option value="sutonnymj">SutonnyMJ (Bijoy ANSI)</option>
            <option value="custom">কাস্টম ফন্ট{globalFontSettings.customFontName ? ` (${globalFontSettings.customFontName})` : ""}</option>
          </select>
        </div>
      </div>

      {/* Edit Mode Active Banner Notification */}
      {isContentEditable && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-emerald-800 text-xs font-semibold flex items-start gap-3 animate-pulse print:hidden text-left shadow-3xs">
          <Info className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>ডাইরেক্ট টাইপিং মোড সক্রিয় রয়েছে:</strong> আপনি এখন প্রশ্নপত্রের যেকোনো টেক্সট (যেমন: স্কুলের নাম, পরীক্ষার শিরোনাম, প্রশ্ন, অপশন ও সমাধান) এর ওপর সরাসরি মাউস দিয়ে ক্লিক করে টাইপ করতে পারবেন। সংশোধন শেষ করে বাইরে যেকোনো জায়গায় ক্লিক (Blur) করলেই ডেটা সেভ হয়ে যাবে।
          </p>
        </div>
      )}

      {/* Main A4 Styled Sheet Representation */}
      <div className="relative">
        <div 
          ref={paperRef}
          id="question-paper-print-area"
          className={`question-paper-sheet ${containerClass}`}
          style={{ 
            maxWidth: "800px", 
            minHeight: "1000px",
            textAlign: textAlignment,
            fontFamily: getFontFamilyCSS(),
            padding: getMarginCSSValue()
          }}
        >
          <PaperWatermarkOverlay
            config={{ ...watermarkConfig, enabled: showWatermark }}
            fallbackText={paper.schoolName || "ইশকুল"}
            schoolLogo={schoolLogo}
          />
          {/* Dynamic Relative Font-Size & Print Styling Injection */}
          <style dangerouslySetInnerHTML={{__html: `
            /* Fixed Question Number Font Size */
            .question-number-fixed,
            #question-paper-print-area .question-number-fixed,
            #simulated-print-area .question-number-fixed {
              font-size: 15px !important;
            }

            /* Screen font scaling rules */
            #question-paper-print-area, #simulated-print-area {
              font-family: ${getFontFamilyCSS()} !important;
              font-size: ${fontSizePx}px !important;
              text-align: ${textAlignment} !important;
              line-height: ${lineHeight} !important;
              letter-spacing: ${letterSpacing}px !important;
            }
            #question-paper-print-area .text-sm, #simulated-print-area .text-sm {
              font-size: ${fontSizePx}px !important;
              line-height: ${lineHeight} !important;
              letter-spacing: ${letterSpacing}px !important;
            }
            #question-paper-print-area .text-xs, #simulated-print-area .text-xs {
              font-size: ${fontSizePx - 2}px !important;
              line-height: ${lineHeight} !important;
              letter-spacing: ${letterSpacing}px !important;
            }
            #question-paper-print-area p, #simulated-print-area p,
            #question-paper-print-area span, #simulated-print-area span,
            #question-paper-print-area div, #simulated-print-area div {
              line-height: ${lineHeight} !important;
              letter-spacing: ${letterSpacing}px !important;
            }
            #question-paper-print-area .question-item, #simulated-print-area .question-item {
              padding-left: 0 !important;
              padding-right: 0 !important;
              margin-bottom: ${questionGap}px !important;
            }

            /* Layout Column rules */
            #question-paper-print-area .layout-double-columns, #simulated-print-area .layout-double-columns {
              column-count: 2 !important;
              column-gap: ${columnGap}px !important;
              column-rule: ${showColumnDivider ? "1px dashed #cbd5e1" : "none"} !important;
              column-fill: auto;
            }
            #question-paper-print-area .layout-double-columns > *, #simulated-print-area .layout-double-columns > * {
              break-inside: avoid-column !important;
              page-break-inside: avoid !important;
              margin-bottom: ${questionGap}px !important;
              display: inline-block;
              width: 100%;
            }

            @media print {
              @page {
                size: A4 ${pdfOrientation || "portrait"} !important;
                margin: 0 !important;
              }

              /* Hide print preview modal overlay */
              .print-preview-modal {
                display: none !important;
              }

              /* Ensure pure white paper bg and proper font */
              body {
                background: white !important;
                color: black !important;
                margin: 0 !important;
                padding: 0 !important;
                font-family: ${getFontFamilyCSS()} !important;
              }

              /* Hide all headers, footers, buttons, and sidebars completely from printing */
              header, nav, footer, aside, .print\\:hidden, .print-hide-btn, button, .sidebar {
                display: none !important;
              }

              /* Position print area at the absolute top-left corner of the page to eliminate blank margins */
              #question-paper-print-area {
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                max-width: 100% !important;
                border: none !important;
                box-shadow: none !important;
                padding: ${getMarginCSSValue()} !important;
                margin: 0 !important;
                background: white !important;
                font-family: ${getFontFamilyCSS()} !important;
                font-size: ${fontSizePx}px !important;
                line-height: ${lineHeight} !important;
                letter-spacing: ${letterSpacing}px !important;
              }

              #question-paper-print-area .text-sm {
                font-size: ${fontSizePx}px !important;
                line-height: ${lineHeight} !important;
                letter-spacing: ${letterSpacing}px !important;
              }

              #question-paper-print-area .text-xs {
                font-size: ${fontSizePx - 2}px !important;
                line-height: ${lineHeight} !important;
                letter-spacing: ${letterSpacing}px !important;
              }

              #question-paper-print-area p, 
              #question-paper-print-area span, 
              #question-paper-print-area div {
                line-height: ${lineHeight} !important;
                letter-spacing: ${letterSpacing}px !important;
              }

              #question-paper-print-area .layout-double-columns {
                column-count: 2 !important;
                column-gap: ${columnGap}px !important;
              }
              #question-paper-print-area .layout-double-columns > * {
                break-inside: avoid-column !important;
                page-break-inside: avoid !important;
                margin-bottom: ${questionGap}px !important;
              }
              #question-paper-print-area .question-item {
                padding-left: 0 !important;
                padding-right: 0 !important;
                margin-bottom: ${questionGap}px !important;
              }
            }
          `}} />

          <div id="pdf-question-content" className="w-full">
          {/* QR Code Block absolute positioned at the top right of the sheet */}
          {showQRCode && (
            <div 
              className="absolute flex flex-col items-center text-center gap-1 bg-white p-1.5 border border-slate-200 rounded-xl shadow-3xs shrink-0 select-none z-10"
              style={{ 
                top: getQRCodePosition().top, 
                right: getQRCodePosition().right,
                width: "74px"
              }}
            >
              <img 
                src={qrCodeDataUrl} 
                alt="Exam QR Code" 
                className="w-14 h-14 object-contain"
                referrerPolicy="no-referrer"
              />
              <span className="text-[6px] font-bold text-slate-400 font-sans tracking-tight leading-none uppercase">ONLINE EXAM</span>
            </div>
          )}

          {theme === "simple" && (
            <div className={`text-center space-y-1.5 border-b border-slate-300 ${showQRCode ? "pr-16 md:pr-20" : ""}`} style={{ marginBottom: `${headerSpacing}px`, paddingBottom: `${headerSpacing * 0.8}px` }}>
              {showHeader && (paper.academicYearPlacement || "right") === "top" && (
                <div className="text-[10px] uppercase font-bold tracking-wider text-teal-600 mb-1">
                  শিক্ষাবর্ষ: ২০২৬ (Academic Year)
                </div>
              )}
              {showHeader && schoolLogo && showLogo && (
                <div className="flex justify-center mb-2">
                  <img 
                    src={schoolLogo} 
                    alt="School Logo" 
                    className="h-12 w-12 object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}
              {showHeader && (
                <h1 className={`text-xl font-bold tracking-tight text-slate-900 ${
                  (paper.schoolNameFontStyle || "serif") === "serif" ? "font-serif" :
                  (paper.schoolNameFontStyle || "serif") === "sans" ? "font-sans" :
                  (paper.schoolNameFontStyle || "serif") === "mono" ? "font-mono" :
                  "font-serif italic"
                }`}>
                  {renderEditableText(paper.schoolName, { questionId: "schoolName" }, "title")}
                </h1>
              )}
              {showHeader && showAddress && paper.schoolAddress && (
                <p className="text-xs font-semibold text-slate-500">
                  {renderEditableText(paper.schoolAddress, { questionId: "schoolAddress" }, "title")}
                </p>
              )}
              {showHeaderClass && (
                <p className="text-sm font-semibold text-slate-700">
                  {renderEditableText(paper.classLevel, { questionId: "classLevel" }, "title")}
                </p>
              )}
              {showHeaderSubject && (
                <p className="text-sm font-semibold text-slate-700">
                  {renderEditableText(paper.subject, { questionId: "subject" }, "title")}
                </p>
              )}
              {showHeaderExamName && (
                <p className="text-sm font-semibold text-slate-700">
                  {renderEditableText(paper.examName, { questionId: "examName" }, "title")}
                </p>
              )}

              {/* Optional Section Chapter & Set Code & Subject Code */}
              {(showHeaderChapter || showSetCode || showSubjectCode) && (
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-semibold text-teal-900 my-1 font-sans">
                  {showHeaderChapter && (
                    <div className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-100">অধ্যায়: প্রথম ও দ্বিতীয় অধ্যায়</div>
                  )}
                  {showSubjectCode && (
                    <div className="bg-slate-50 text-slate-700 px-2 py-0.5 rounded border border-slate-200">বিষয় কোড: ১০১</div>
                  )}
                  {showSetCode && (
                    <div className="bg-teal-50 text-teal-800 px-2 py-0.5 rounded border border-teal-100 font-bold">সেট: ক (Set A)</div>
                  )}
                </div>
              )}
              
              <div className="flex justify-between items-center text-xs font-semibold text-slate-750 pt-3 border-t border-slate-200 mt-2">
                <div>সময়— {renderEditableText(paper.duration, { questionId: "duration" }, "title")}</div>
                <div>পূর্ণমান— <span className="font-mono font-bold">{paper.totalMarks}</span></div>
              </div>
            </div>
          )}

          {theme === "formal" && (
            <div className={`text-center space-y-1.5 border-b border-slate-800 ${showQRCode ? "pr-16 md:pr-20" : ""}`} style={{ marginBottom: `${headerSpacing}px`, paddingBottom: `${headerSpacing * 0.8}px` }}>
              {showHeader && (paper.academicYearPlacement || "right") === "top" && (
                <div className="text-[10px] uppercase font-bold tracking-wider text-teal-600 mb-1">
                  শিক্ষাবর্ষ: ২০২৬ (Academic Year)
                </div>
              )}
              {showHeader && schoolLogo && showLogo && (
                <div className="flex justify-center mb-2.5">
                  <img 
                    src={schoolLogo} 
                    alt="School Logo" 
                    className="h-14 w-14 object-contain rounded-lg border border-slate-100 p-1 bg-white"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}
              {showHeader && (
                <h1 className={`text-xl font-bold tracking-wide text-slate-900 ${
                  (paper.schoolNameFontStyle || "serif") === "serif" ? "font-serif font-bold" :
                  (paper.schoolNameFontStyle || "serif") === "sans" ? "font-sans font-extrabold" :
                  (paper.schoolNameFontStyle || "serif") === "mono" ? "font-mono font-bold" :
                  "font-serif italic font-bold"
                }`}>
                  {renderEditableText(paper.schoolName, { questionId: "schoolName" }, "title")}
                </h1>
              )}
              {showHeader && showAddress && paper.schoolAddress && (
                <p className="text-xs font-semibold text-slate-500 italic">
                  {renderEditableText(paper.schoolAddress, { questionId: "schoolAddress" }, "title")}
                </p>
              )}
              {showHeaderClass && (
                <p className="text-sm font-bold text-slate-850">
                  {renderEditableText(paper.classLevel, { questionId: "classLevel" }, "title")}
                </p>
              )}
              {showHeaderSubject && (
                <p className="text-sm font-bold text-slate-850">
                  {renderEditableText(paper.subject, { questionId: "subject" }, "title")}
                </p>
              )}
              {showHeaderExamName && (
                <p className="text-sm font-bold text-slate-850">
                  {renderEditableText(paper.examName, { questionId: "examName" }, "title")}
                </p>
              )}

              {/* Optional Section Chapter & Set Code & Subject Code */}
              {(showHeaderChapter || showSetCode || showSubjectCode) && (
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-semibold text-teal-800 my-1 font-sans">
                  {showHeaderChapter && (
                    <div className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-100">অধ্যায়: প্রথম ও দ্বিতীয় অধ্যায়</div>
                  )}
                  {showSubjectCode && (
                    <div className="bg-slate-50 text-slate-700 px-2 py-0.5 rounded border border-slate-200">বিষয় কোড: ১০১</div>
                  )}
                  {showSetCode && (
                    <div className="bg-teal-50 text-teal-800 px-2 py-0.5 rounded border border-teal-100 font-bold">সেট: ক (Set A)</div>
                  )}
                </div>
              )}
              
              <div className="flex justify-between items-center text-xs font-bold text-slate-800 pt-3 w-full border-t border-slate-300 mt-2 font-serif">
                <div>সময়— {renderEditableText(paper.duration, { questionId: "duration" }, "title")}</div>
                <div>পূর্ণমান— <span className="font-mono">{paper.totalMarks}</span></div>
              </div>
            </div>
          )}

          {theme === "boxed" && (
            <div className={`bg-slate-50 p-5 rounded-xl border border-slate-200 text-center space-y-1.5 font-sans ${showQRCode ? "pr-16 md:pr-20" : ""}`} style={{ marginBottom: `${headerSpacing}px` }}>
              {showHeader && (paper.academicYearPlacement || "right") === "top" && (
                <div className="text-xs uppercase font-black tracking-wider text-slate-500 mb-1">
                  শিক্ষাবর্ষ: ২০২৬
                </div>
              )}
              {showHeader && schoolLogo && showLogo && (
                <div className={`flex ${
                  (paper.logoAlignment || "center") === "left" 
                    ? "justify-start" 
                    : (paper.logoAlignment || "center") === "right" 
                    ? "justify-end" 
                    : "justify-center"
                } mb-2.5`}>
                  <img 
                    src={schoolLogo} 
                    alt="School Logo" 
                    className="h-14 w-14 object-contain rounded-full border-2 border-teal-100 p-0.5 bg-white shadow-2xs"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}
              {showHeader && (
                <h1 className={`text-xl sm:text-2xl font-black text-slate-900 tracking-tight ${
                  (paper.schoolNameFontStyle || "serif") === "serif" ? "font-serif" :
                  (paper.schoolNameFontStyle || "serif") === "sans" ? "font-sans" :
                  (paper.schoolNameFontStyle || "serif") === "mono" ? "font-mono" :
                  "font-serif italic"
                }`}>
                  {renderEditableText(paper.schoolName, { questionId: "schoolName" }, "title")}
                </h1>
              )}
              {showHeader && showAddress && paper.schoolAddress && (
                <p className="text-xs font-extrabold text-teal-800">
                  📍 {renderEditableText(paper.schoolAddress, { questionId: "schoolAddress" }, "title")}
                </p>
              )}
              {showHeaderExamName && (
                <p className="text-sm font-bold text-slate-700 tracking-wide">
                  📖 {renderEditableText(paper.examName, { questionId: "examName" }, "title")}
                </p>
              )}

              {/* Optional Section Chapter & Set Code & Subject Code */}
              {(showHeaderChapter || showSetCode || showSubjectCode) && (
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-semibold text-teal-800 my-1 font-sans">
                  {showHeaderChapter && (
                    <div className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-100">অধ্যায়: প্রথম ও দ্বিতীয় অধ্যায়</div>
                  )}
                  {showSubjectCode && (
                    <div className="bg-slate-50 text-slate-700 px-2 py-0.5 rounded border border-slate-200">বিষয় কোড: ১০১</div>
                  )}
                  {showSetCode && (
                    <div className="bg-teal-50 text-teal-800 px-2 py-0.5 rounded border border-teal-100 font-bold">সেট: ক (Set A)</div>
                  )}
                </div>
              )}
              
              <div className="grid grid-cols-5 gap-2 text-xs font-bold text-slate-600 pt-3 border-t border-slate-200/80 mt-2">
                <div className="bg-white p-2 rounded-lg border border-slate-150">
                  <div className="text-[10px] text-slate-400">বিষয়</div>
                  <div className="truncate text-slate-800 font-extrabold">
                    {showHeaderSubject ? renderEditableText(paper.subject, { questionId: "subject" }, "title") : "-"}
                  </div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-150">
                  <div className="text-[10px] text-slate-400">শ্রেণী</div>
                  <div className="truncate text-slate-800 font-extrabold">
                    {showHeaderClass ? renderEditableText(paper.classLevel, { questionId: "classLevel" }, "title") : "-"}
                  </div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-150">
                  <div className="text-[10px] text-slate-400">সময়</div>
                  <div className="truncate text-slate-800 font-extrabold">{renderEditableText(paper.duration, { questionId: "duration" }, "title")}</div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-150">
                  <div className="text-[10px] text-slate-400">শিক্ষাবর্ষ</div>
                  <div className="truncate text-slate-850 font-black">
                    {showHeader && (paper.academicYearPlacement || "right") !== "none" ? "২০২৬" : "-"}
                  </div>
                </div>
                <div className="bg-teal-600 p-2 rounded-lg border border-teal-600 text-white">
                  <div className="text-[10px] text-teal-200">পূর্ণমান</div>
                  <div className="font-mono text-base font-black leading-tight">{paper.totalMarks}</div>
                </div>
              </div>
            </div>
          )}

          {/* Marks Grading Box if enabled */}
          {showMarksBox && (
            <div className="flex justify-end print:block mb-4">
              <table className="border-collapse border border-slate-400 text-xs font-bold font-sans w-36 text-center">
                <thead>
                  <tr>
                    <th className="border border-slate-400 p-1 bg-slate-50">বিভাগ / অংশ</th>
                    <th className="border border-slate-400 p-1 bg-slate-50">প্রাপ্ত নম্বর</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-400 p-2 text-slate-700">মোট প্রাপ্তি</td>
                    <td className="border border-slate-400 p-2"></td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* Student details line dynamic by theme */}
          {showStudentInfo && theme === "simple" && (
            <div className="grid grid-cols-12 gap-3 text-xs pb-3 mb-5 border-b border-slate-100 font-sans text-slate-600 text-left items-baseline">
              <div className="col-span-6 flex items-baseline gap-1.5 min-w-0">
                <span className="shrink-0 font-semibold">নাম:</span>
                <span className="flex-1 border-b border-dotted border-slate-400" />
              </div>
              <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
                <span className="shrink-0 font-semibold">রোল:</span>
                <span className="flex-1 border-b border-dotted border-slate-400" />
              </div>
              <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
                <span className="shrink-0 font-semibold">বিভাগ:</span>
                <span className="flex-1 border-b border-dotted border-slate-400" />
              </div>
            </div>
          )}

          {showStudentInfo && theme === "formal" && (
            <div className="grid grid-cols-12 gap-3 text-xs border-b border-dashed border-slate-300 pb-3 mb-5 font-sans text-slate-600 text-left items-baseline">
              <div className="col-span-6 flex items-baseline gap-1.5 min-w-0">
                <span className="shrink-0 font-semibold">নাম:</span>
                <span className="flex-1 border-b border-dotted border-slate-400" />
              </div>
              <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
                <span className="shrink-0 font-semibold">রোল:</span>
                <span className="flex-1 border-b border-dotted border-slate-400" />
              </div>
              <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
                <span className="shrink-0 font-semibold">বিভাগ:</span>
                <span className="flex-1 border-b border-dotted border-slate-400" />
              </div>
            </div>
          )}

          {showStudentInfo && theme === "boxed" && (
            <div className="grid grid-cols-12 gap-3 text-xs border border-slate-250 rounded-xl p-3 mb-6 font-sans bg-white text-slate-600 shadow-3xs text-left items-baseline">
              <div className="col-span-6 flex items-baseline gap-1.5 min-w-0 border-r border-slate-200 pr-3">
                <span className="shrink-0 font-semibold">নাম:</span>
                <span className="flex-1 border-b border-dotted border-slate-400" />
              </div>
              <div className="col-span-3 flex items-baseline gap-1.5 min-w-0 border-r border-slate-200 pr-3">
                <span className="shrink-0 font-semibold">রোল:</span>
                <span className="flex-1 border-b border-dotted border-slate-400" />
              </div>
              <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
                <span className="shrink-0 font-semibold">বিভাগ:</span>
                <span className="flex-1 border-b border-dotted border-slate-400" />
              </div>
            </div>
          )}

          {paper.instructions && paper.instructions.length > 0 && showHeaderInstructions && (
            <div className="text-center mb-5 text-xs font-sans max-w-4xl mx-auto leading-relaxed text-slate-700">
              <p className="inline-block text-center">
                {paper.instructions.map((inst, idx) => (
                  <span key={idx} className={`${idx === 1 ? "font-bold text-black" : "text-slate-850"} inline`}>
                    {idx > 0 ? " " : ""}{renderEditableText(inst, { instructionIndex: idx }, "instruction")}
                  </span>
                ))}
              </p>
            </div>
          )}

          {/* Sections of Questions */}
          <div className="space-y-8">
            {paper.sections.map((section, sIdx) => {
              if (section.questions.length === 0) return null;

              // Render questions list based on active theme
              const renderQuestionsList = () => {
                return (
                  <div className={`${layout === "double" ? "layout-double-columns" : ""}`}>
                    {section.questions.map((q, qIdx) => {
                      const isMCQ = q.options && q.options.length > 0;
                      const isCQ = q.subQuestions && q.subQuestions.length > 0;

                      return (
                        <div 
                          key={q.id} 
                          className={`relative group/question text-left break-inside-avoid question-item ${
                            layout === "double" ? "inline-block w-full mb-4" : ""
                          } ${
                            (theme === "boxed" && !isCQ) 
                              ? "pl-4 pr-12 py-3 bg-slate-50/30 hover:bg-slate-50/60 border border-slate-150/50 rounded-xl transition-all duration-150" 
                              : "pl-1 pr-1 py-1"
                          }`}
                          style={{ marginBottom: `${questionGap}px` }}
                        >
                          {/* Trash Delete & AI Image Buttons for questions */}
                          <div className="absolute right-2 top-2 flex gap-1 opacity-0 group-hover/question:opacity-100 transition-opacity duration-150 print:hidden">
                            <button
                              type="button"
                              onClick={() => handleOpenImageModal(sIdx, q)}
                              className="p-1 text-teal-600 hover:bg-teal-50 rounded transition-colors cursor-pointer"
                              title="উদ্দীপক ছবি তৈরি করুন (Attach AI Image)"
                            >
                              <ImagePlus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuestion(sIdx, q.id)}
                              className="p-1 text-red-500 hover:bg-red-50 rounded transition-colors cursor-pointer"
                              title="প্রশ্নটি মুছে ফেলুন"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Question Number & Text */}
                          <div className="flex items-start text-sm text-slate-850 leading-relaxed text-justify w-full">
                            <span className="font-extrabold text-black shrink-0 w-8 select-none font-serif text-[15px] text-left question-number-fixed">
                              {formatQuestionNumber(q.number)}
                            </span>
                            <div className="flex-1">
                              {renderEditableText(
                                q.text, 
                                { sectionIndex: sIdx, questionId: q.id }, 
                                "question",
                                false,
                                { marks: q.marks }
                              )}
                            </div>
                            {!isCQ && q.marks !== undefined && (
                              <span className="text-sm font-bold text-slate-900 shrink-0 font-serif select-none pl-4 text-right">
                                {toBanglaNumeral(q.marks)}
                              </span>
                            )}
                          </div>

                          {/* MCQ Options Rendering */}
                          {isMCQ && q.options && (
                            <>
                              {theme === "boxed" ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3 ml-8 pl-1 text-xs">
                                  {q.options.map((opt, oIdx) => (
                                    <div key={oIdx} className="flex gap-2 items-center bg-white px-3 py-2 rounded-lg border border-slate-200/80 hover:bg-teal-50/10 hover:border-teal-100 transition-colors">
                                      {getOptionPrefix(oIdx)}
                                      <div className="flex-1 text-slate-800 font-sans">
                                        {renderEditableText(
                                          opt,
                                          { sectionIndex: sIdx, questionId: q.id, optionIndex: oIdx },
                                          "option"
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 ml-8 pl-1 text-xs">
                                  {q.options.map((opt, oIdx) => (
                                    <div key={oIdx} className="flex gap-2 items-center">
                                      {getOptionPrefix(oIdx)}
                                      <div className="flex-1">
                                        {renderEditableText(
                                          opt,
                                          { sectionIndex: sIdx, questionId: q.id, optionIndex: oIdx },
                                          "option"
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </>
                          )}

                          {/* CQ Subquestions Rendering */}
                          {isCQ && q.subQuestions && (
                            <div className="mt-3.5 pl-8 space-y-2.5">
                              {q.subQuestions.map((sub, subIdx) => (
                                <div key={subIdx} className="flex items-start justify-between text-sm w-full gap-4">
                                  <div className="flex items-start flex-1 text-left leading-relaxed">
                                    <span className="font-bold text-black shrink-0 w-8 select-none">
                                      {formatSubMark(sub.mark)}
                                    </span>
                                    <div className="flex-1 text-justify">
                                      {renderEditableText(
                                        sub.text,
                                        { sectionIndex: sIdx, questionId: q.id, subQuestionIndex: subIdx },
                                        "subquestion",
                                        false,
                                        { marks: sub.marks }
                                      )}
                                    </div>
                                  </div>
                                  <span className="text-sm font-bold text-black shrink-0 select-none pl-4 text-right">
                                    {toBanglaNumeral(sub.marks)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Attached Stimulus / Uddipok image */}
                          {q.image && (
                            <div className="mt-3 ml-8 max-w-xs rounded-xl overflow-hidden border border-slate-250 shadow-3xs relative group/image bg-white print:max-w-md">
                              <img 
                                src={q.image} 
                                alt={`Uddipok Stimulus for Question ${q.number}`} 
                                className="w-full object-contain max-h-48"
                                referrerPolicy="no-referrer"
                              />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveImage(sIdx, q.id);
                                }}
                                className="absolute top-2 right-2 p-1.5 bg-red-600 hover:bg-red-700 text-white rounded-full opacity-0 group-hover/image:opacity-100 transition-opacity cursor-pointer print:hidden shadow-sm"
                                title="ছবি মুছে ফেলুন"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}

                          {/* Action helper to add image if empty (visible on hover) */}
                          {!q.image && (
                            <div className="ml-8 mt-1.5 opacity-0 group-hover/question:opacity-100 transition-opacity duration-150 print:hidden">
                              <button
                                type="button"
                                onClick={() => handleOpenImageModal(sIdx, q)}
                                className="text-[10px] text-teal-700 bg-teal-50 border border-teal-100 border-dashed rounded-lg px-2.5 py-1 hover:bg-teal-100 hover:border-teal-300 transition-all flex items-center gap-1 cursor-pointer font-bold font-sans"
                              >
                                <ImagePlus className="w-3 h-3 text-teal-500" />
                                উদ্দীপক চিত্র (AI Stimulus Image) যুক্ত করুন
                              </button>
                            </div>
                          )}

                          {/* Solution Key display (Answer key mode) */}
                          {showAnswers && q.answer && (
                            <div className="mt-3 ml-4 p-2.5 bg-teal-50/40 rounded-xl border border-teal-100 text-xs text-teal-950 font-sans">
                              <span className="font-extrabold text-[10px] bg-teal-100 border border-teal-200 text-teal-800 px-1.5 py-0.5 rounded font-sans uppercase tracking-wider mr-1.5">সমাধান / উত্তর নির্দেশিকা:</span>
                              <div className="inline leading-relaxed">
                                {renderEditableText(
                                  q.answer,
                                  { sectionIndex: sIdx, questionId: q.id },
                                  "answer"
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              };

              // Wrap section header and list depending on selected theme
              if (theme === "boxed") {
                return (
                  <div key={sIdx} className="bg-white rounded-2xl border border-slate-250 p-5 sm:p-6 shadow-3xs space-y-5">
                    <div className="flex justify-between items-center border-b border-slate-150 pb-3 text-left">
                      <h3 className="text-sm font-black text-teal-950 tracking-tight flex items-center gap-2 font-sans">
                        <span className="w-1.5 h-3.5 bg-teal-600 rounded"></span>
                        {section.sectionTitle}
                      </h3>
                      <span className="text-xs font-black bg-teal-50 border border-teal-100 text-teal-800 px-2.5 py-0.5 rounded-lg font-sans">
                        পূর্ণমান: {section.sectionMarks}
                      </span>
                    </div>

                    {renderQuestionsList()}

                    {/* Add Question Button below each section */}
                    <div className="pt-2 pl-4 print:hidden text-left">
                      <button
                        type="button"
                        onClick={() => handleAddQuestion(sIdx)}
                        className="inline-flex items-center gap-1.5 text-xs text-teal-600 hover:text-teal-700 font-bold hover:underline cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>এই বিভাগে নতুন প্রশ্ন যুক্ত করুন</span>
                      </button>
                    </div>
                  </div>
                );
              }

              if (theme === "simple") {
                return (
                  <div key={sIdx} className="space-y-4">
                    <div className="border-b border-slate-200 pb-1.5 flex justify-between items-center text-left">
                      <h3 className="text-sm font-extrabold text-slate-800 font-sans tracking-tight">
                        {section.sectionTitle}
                      </h3>
                      <span className="text-xs font-bold font-sans text-slate-500">
                        [মান: {section.sectionMarks}]
                      </span>
                    </div>

                    {renderQuestionsList()}

                    {/* Add Question Button below each section */}
                    <div className="pt-2 pl-6 print:hidden text-left">
                      <button
                        type="button"
                        onClick={() => handleAddQuestion(sIdx)}
                        className="inline-flex items-center gap-1 text-xs text-teal-600 hover:text-teal-755 font-semibold hover:underline cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>এই বিভাগে নতুন প্রশ্ন যুক্ত করুন</span>
                      </button>
                    </div>
                  </div>
                );
              }

              // Default: formal theme
              return (
                <div key={sIdx} className="space-y-4">
                  {/* Section Title Banner */}
                  <div className="flex justify-between items-center bg-slate-100 px-3 py-1.5 rounded print:bg-slate-200 print:rounded-none text-left">
                    <h3 className="text-sm font-bold text-slate-800 font-sans">
                      {section.sectionTitle}
                    </h3>
                    <span className="text-xs font-bold font-sans text-slate-600">
                      [পূর্ণমান: <span className="font-mono">{section.sectionMarks}</span>]
                    </span>
                  </div>

                  {renderQuestionsList()}

                  {/* Add Question Button below each section */}
                  <div className="pt-2 pl-6 print:hidden text-left">
                    <button
                      type="button"
                      onClick={() => handleAddQuestion(sIdx)}
                      className="inline-flex items-center gap-1 text-xs text-teal-600 hover:text-teal-700 font-semibold hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>এই বিভাগে নতুন প্রশ্ন যুক্ত করুন</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* OMR bubble sheet attachment if enabled */}
          {showOMRAttachment && (
            <div className="mt-10 pt-6 border-t-2 border-dashed border-slate-200 font-sans text-left space-y-4">
              <div className="text-center">
                <h3 className="text-xs font-bold text-slate-800 tracking-wider">OMR উত্তরপত্র সংযুক্তি (OMR Answer Sheet Attachment)</h3>
                <p className="text-[10px] text-slate-400">বক্সে সঠিক বৃত্তটি বলপয়েন্ট কলম দিয়ে ভরাট করো।</p>
              </div>
              
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-3 max-w-xl mx-auto pt-2">
                {Array.from({ length: 20 }).map((_, idx) => (
                  <div key={idx} className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <span className="w-5 text-right font-mono text-slate-400">{idx + 1}.</span>
                    <div className="flex gap-1">
                      {["ক", "খ", "গ", "ঘ"].map((option, oIdx) => (
                        <div 
                          key={oIdx} 
                          className="w-5 h-5 rounded-full border border-slate-300 flex items-center justify-center text-[8px] font-bold text-slate-600 select-none print:border-slate-500"
                        >
                          {option}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          </div>

          {/* Compiled Answer Key at the bottom of the question paper */}
          {(showAnswers || isExporting) && (
            <div 
              id="pdf-answer-key"
              className="mt-10 pt-6 border-t-2 border-dashed border-teal-200 font-sans text-left space-y-4 break-before-page"
              style={{ display: showAnswers ? "block" : (isExporting && pdfIncludeAnswerKey) ? "block" : "none" }}
            >
              <div className="flex items-center gap-2 border-b border-teal-100 pb-2">
                <CheckSquare className="w-5 h-5 text-teal-600" />
                <h3 className="text-sm font-extrabold text-slate-800 tracking-tight">উত্তরমালা ও সমাধান নির্দেশিকা (Answer Key & Solutions - শিক্ষক নির্দেশিকা)</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
                {paper.sections.map((sec, sIdx) => {
                  const mcqs = sec.questions.filter(q => q.options && q.options.length > 0);
                  const nonMcqs = sec.questions.filter(q => !q.options || q.options.length === 0);
                  
                  if (mcqs.length === 0 && nonMcqs.length === 0) return null;

                  return (
                    <div key={sIdx} className="space-y-3 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                      <h4 className="text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1.5 rounded-lg font-sans border border-slate-200/50">{sec.sectionTitle}</h4>
                      
                      {mcqs.length > 0 && (
                        <div className="space-y-1.5 pl-1.5">
                          <span className="text-[10px] text-slate-450 uppercase tracking-wider block font-black">বহুনির্বাচনী সঠিক উত্তরসমূহ (MCQ Correct Keys):</span>
                          <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                            {mcqs.map((q) => (
                              <div key={q.id} className="text-xs font-semibold">
                                <span className="font-bold text-slate-400 font-sans">{formatQuestionNumber(q.number)} </span>
                                <span className="font-extrabold text-teal-600 bg-teal-50 border border-teal-100 px-2 py-0.5 rounded font-sans">{q.answer || "ক"}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {nonMcqs.length > 0 && (
                        <div className="space-y-2 pl-1.5 pt-1 border-t border-slate-200/40 mt-2">
                          <span className="text-[10px] text-slate-450 uppercase tracking-wider block font-black">সৃজনশীল/অন্যান্য সমাধান নির্দেশিকা (Answer Guides):</span>
                          {nonMcqs.map((q) => (
                            <div key={q.id} className="text-xs leading-normal space-y-1">
                              <div className="font-bold text-slate-755 font-sans">{formatQuestionNumber(q.number)} নং প্রশ্নের সমাধান:</div>
                              <p className="text-slate-600 bg-white p-2 border border-slate-150 rounded-lg text-[11px] leading-relaxed italic">{q.answer || "আদর্শ সমাধান ও মূল্যায়ন নির্দেশিকা প্রশ্নপত্রের সাথে যুক্ত রয়েছে।"}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Professional Footer watermark */}
          {showFooter && (
            <div className="mt-12 pt-4 border-t border-slate-200 text-center text-[10px] text-slate-400 font-sans flex justify-between items-center">
              <span>১ ক্লিকে তৈরি প্রশ্নপত্র</span>
              {pdfPageNumbering && <span className="font-mono">পৃষ্ঠা ১/১</span>}
              <span>ইশকুল - ১ ক্লিকে প্রশ্ন তৈরির প্ল্যাটফর্ম</span>
            </div>
          )}
        </div>
      </div>
      </div>

       {/* Right Sidebar: Interactive Settings Dashboard (matching user settings screenshots!) */}
      <div className="w-full lg:w-[360px] shrink-0 bg-white rounded-2xl border border-slate-200 p-4 space-y-4 print:hidden text-left shadow-sm self-start sticky top-6 max-h-[90vh] overflow-y-auto font-sans">
        
        {/* Settings Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-teal-50 text-teal-600 rounded-lg border border-teal-100">
              <Settings className="w-4 h-4 text-teal-600 animate-spin-slow" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-slate-850">সেটিংস (Settings)</h3>
              <p className="text-[10px] text-slate-400 mt-0.5">রিয়েল-টাইমে প্রশ্নপত্রের বিন্যাস পরিবর্তন করুন</p>
            </div>
          </div>
        </div>

        {/* Action Buttons: Download & Print */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={isExporting}
            className="py-2 px-3 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-3xs border border-teal-600 disabled:opacity-50"
            title="পিডিএফ ফাইল সরাসরি জেনারেট করে ডাউনলোড করুন"
          >
            {isExporting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span className="text-[10px]">ডাউনলোড...</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>ডাউনলোড (PDF)</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-3xs border border-slate-900"
            title="প্রশ্নপত্র প্রিন্ট করুন"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>প্রিন্ট করুন (Print)</span>
          </button>
        </div>
        {pdfError && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-medium flex items-start justify-between gap-2">
            <span>{pdfError}</span>
            <button
              type="button"
              onClick={() => setPdfError(null)}
              className="text-rose-600 font-bold hover:text-rose-800 cursor-pointer shrink-0"
            >
              ×
            </button>
          </div>
        )}

        {/* Section 1: প্রশ্ন সংযুক্তি */}
        <div className="border border-slate-150 rounded-xl p-3 bg-slate-50/20 space-y-2.5">
          <h4 className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 flex items-center gap-1 border-b border-slate-100 pb-1.5">
            <Layers className="w-3.5 h-3.5 text-teal-500" />
            <span>প্রশ্ন সংযুক্তি (Inclusions)</span>
          </h4>
          
          <div className="space-y-2">
            {/* উত্তরপত্র */}
            <div 
              onClick={() => setShowAnswers(!showAnswers)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">উত্তরমালা (Answer sheet)</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showAnswers ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showAnswers ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* OMR সংযুক্ত */}
            <div 
              onClick={() => setShowOMRAttachment(!showOMRAttachment)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">OMR সংযুক্ত</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showOMRAttachment ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showOMRAttachment ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* গুরুত্বপূর্ণ প্রশ্ন */}
            <div 
              onClick={() => setShowImportantTag(!showImportantTag)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">গুরুত্বপূর্ণ প্রশ্ন</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showImportantTag ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showImportantTag ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* প্রশ্নের তথ্য */}
            <div 
              onClick={() => setShowQuestionInfo(!showQuestionInfo)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">প্রশ্নের তথ্য (Chapter info)</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showQuestionInfo ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showQuestionInfo ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* শিক্ষার্থীর তথ্য */}
            <div 
              onClick={() => setShowStudentInfo(!showStudentInfo)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">শিক্ষার্থীর তথ্য</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showStudentInfo ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showStudentInfo ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* প্রাপ্ত নম্বর ঘর */}
            <div 
              onClick={() => setShowMarksBox(!showMarksBox)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">প্রাপ্ত নম্বর ঘর</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showMarksBox ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showMarksBox ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* বিষয় কোড */}
            <div 
              onClick={() => setShowSubjectCode(!showSubjectCode)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">বিষয় কোড</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showSubjectCode ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showSubjectCode ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: প্রশ্নের মেটাডাটা (হেডার) */}
        <div className="border border-slate-150 rounded-xl p-3 bg-slate-50/20 space-y-2.5">
          <h4 className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 flex items-center gap-1 border-b border-slate-100 pb-1.5">
            <FileText className="w-3.5 h-3.5 text-teal-500" />
            <span>প্রশ্নের মেটাডাটা (হেডার)</span>
          </h4>
          
          <div className="space-y-2">
            {/* শ্রেণির নাম */}
            <div 
              onClick={() => setShowHeaderClass(!showHeaderClass)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">শ্রেণির নাম</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showHeaderClass ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showHeaderClass ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* বিষয়ের নাম */}
            <div 
              onClick={() => setShowHeaderSubject(!showHeaderSubject)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">বিষয়ের নাম</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showHeaderSubject ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showHeaderSubject ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* অধ্যায়ের নাম */}
            <div 
              onClick={() => setShowHeaderChapter(!showHeaderChapter)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">অধ্যায়ের নাম</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showHeaderChapter ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showHeaderChapter ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* সেট কোড */}
            <div 
              onClick={() => setShowSetCode(!showSetCode)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">সেট কোড</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showSetCode ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showSetCode ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* প্রোগ্রাম/পরীক্ষার নাম */}
            <div 
              onClick={() => setShowHeaderExamName(!showHeaderExamName)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">প্রোগ্রাম/পরীক্ষার নাম</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showHeaderExamName ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showHeaderExamName ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* নির্দেশনা */}
            <div 
              onClick={() => setShowHeaderInstructions(!showHeaderInstructions)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">নির্দেশনা</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showHeaderInstructions ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showHeaderInstructions ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: ডকুমেন্ট কাস্টমাইজেশন */}
        <div className="border border-slate-150 rounded-xl p-3 bg-slate-50/20 space-y-3">
          <h4 className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 flex items-center gap-1 border-b border-slate-100 pb-1.5">
            <Layout className="w-3.5 h-3.5 text-teal-500" />
            <span>ডকুমেন্ট কাস্টমাইজেশন</span>
          </h4>
          
          <div className="space-y-3">
            {/* এডিটিং মোড */}
            <div 
              onClick={() => setIsContentEditable(!isContentEditable)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">সরাসরি টাইপিং সংশোধন মোড</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  isContentEditable ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  isContentEditable ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* টেমপ্লেট অ্যালাইনমেন্ট */}
            <div className="space-y-1">
              <span className="block text-[11px] font-bold text-slate-500">টেমপ্লেট অ্যালাইনমেন্ট:</span>
              <div className="grid grid-cols-4 gap-1 bg-white p-1 rounded-lg border border-slate-200">
                {(["left", "center", "right", "justify"] as const).map((align) => (
                  <button
                    key={align}
                    type="button"
                    onClick={() => setTextAlignment(align)}
                    className="py-1 rounded text-[10px] font-bold transition-all cursor-pointer capitalize text-center text-slate-500 hover:text-slate-850 hover:bg-slate-50"
                  >
                    {align === "left" ? "Left" : align === "center" ? "Center" : align === "right" ? "Right" : "Justify"}
                  </button>
                ))}
              </div>
            </div>

            {/* পেপার সাইজ */}
            <div className="space-y-1">
              <span className="block text-[11px] font-bold text-slate-500">পেপার সাইজ:</span>
              <div className="grid grid-cols-4 gap-1 bg-white p-1 rounded-lg border border-slate-200">
                {(["a4", "letter", "legal", "a5"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPaperSize(sz)}
                    className="py-1 rounded text-[10px] font-bold transition-all cursor-pointer uppercase text-center text-slate-500 hover:text-slate-850 hover:bg-slate-50"
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            {/* পৃষ্ঠা নম্বর */}
            <div 
              onClick={() => setShowPageNumber(!showPageNumber)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">পৃষ্ঠা নম্বর দেখান</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showPageNumber ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showPageNumber ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* অপশন স্টাইল */}
            <div className="space-y-1">
              <span className="block text-[11px] font-bold text-slate-500">অপশন স্টাইল (Option Prefixes):</span>
              <div className="grid grid-cols-4 gap-1 bg-white p-1 rounded-lg border border-slate-200">
                {(["circle", "parentheses", "dot", "bracket"] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setOptionStyle(style)}
                    className="py-1 rounded text-[10px] font-bold transition-all cursor-pointer text-center text-slate-500 hover:text-slate-850 hover:bg-slate-50"
                  >
                    {style === "circle" ? "◯" : style === "parentheses" ? "(ক)" : style === "dot" ? "ক." : "Bracket"}
                  </button>
                ))}
              </div>
            </div>

            {/* প্রশ্ন নম্বরিং ফরম্যাট */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold text-slate-500">প্রশ্ন নম্বরিং ফরম্যাট (Question Numbering):</span>
              <select
                value={questionNumberFormat}
                onChange={(e) => setQuestionNumberFormat(e.target.value as any)}
                className="w-full bg-white border border-slate-250 rounded-lg p-1.5 text-xs font-bold text-slate-750 focus:outline-teal-600 cursor-pointer"
              >
                <option value="bangla-leading-zero">০১. ০২. ০৩. (বাংলা জিরো সহ)</option>
                <option value="bangla-normal">১. ২. ৩. (বাংলা নরমাল)</option>
                <option value="bangla-parentheses">(১) (২) (৩) (বাংলা বন্ধনী)</option>
                <option value="bangla-bracket">১) ২) ৩) (বাংলা ব্র্যাকেট)</option>
                <option value="english-normal">1. 2. 3. (ইংরেজি নরমাল)</option>
                <option value="bengali-letters-parentheses">(ক) (খ) (গ) (বাংলা বর্ণমালা)</option>
                <option value="bengali-letters-dot">ক. খ. গ. (বাংলা বর্ণমালা ডট)</option>
                <option value="bengali-letters-bracket">ক) খ) গ) (বাংলা বর্ণমালা ব্র্যাকেট)</option>
              </select>
            </div>

            {/* ফন্ট ফেস পরিবর্তন */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold text-slate-500">ফন্ট ফেস পরিবর্তন (Bengali Fonts):</span>
              <select
                value={fontType}
                onChange={(e) => setFontType(e.target.value as any)}
                className="w-full bg-white border border-slate-250 rounded-lg p-1.5 text-xs font-bold text-slate-750 focus:outline-teal-600 cursor-pointer"
              >
                <option value="solaimanlipi">SolaimanLipi / Noto Sans (ডিফল্ট Unicode)</option>
                <option value="notosans">Noto Sans Bengali (Modern Unicode)</option>
                <option value="hindsiliguri">Hind Siliguri (Professional Sans-Serif)</option>
                <option value="notoserif">Noto Serif Bengali (Professional Serif)</option>
                <option value="kalpurush">Kalpurush (Classic Bengali Serif)</option>
                <option value="mina">Mina (Standard Clean Sans)</option>
                <option value="atma">Atma (Playful/Casual)</option>
                <option value="galada">Galada (Artistic Cursive)</option>
                <option value="english">English (Inter Sans)</option>
                <option value="sutonnymj">SutonnyMJ (Bijoy ANSI — সতর্কতা)</option>
                <option value="custom">কাস্টম ফন্ট (নিজস্ব ফন্ট)</option>
              </select>
              {fontType === "custom" && (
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
                  placeholder="ফন্টের নাম (উদা: SutonnyMJ, Nikosh)"
                  className="w-full bg-white border border-teal-300 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 focus:outline-teal-600"
                />
              )}
            </div>

            {/* ফন্ট সাইজ (Increment/Decrement) */}
            <div className="flex items-center justify-between bg-white border border-slate-200 p-2 rounded-xl">
              <span className="text-xs text-slate-700 font-bold">ফন্ট সাইজ</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUserFontSizePx(prev => Math.max(10, prev - 1))}
                  className="w-7 h-7 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg flex items-center justify-center font-black text-slate-700 cursor-pointer select-none"
                >
                  -
                </button>
                <span className="font-mono font-bold text-xs w-6 text-center" title={fontSizePx !== userFontSizePx ? `Preferred: ${userFontSizePx}px, Active: ${fontSizePx}px` : `Font Size: ${fontSizePx}px`}>{fontSizePx}</span>
                <button
                  type="button"
                  onClick={() => setUserFontSizePx(prev => Math.min(24, prev + 1))}
                  className="w-7 h-7 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg flex items-center justify-center font-black text-slate-700 cursor-pointer select-none"
                >
                  +
                </button>
              </div>
            </div>

            {/* কাস্টম মার্জিন স্লাইডার - Top */}
            <div className="space-y-1 bg-slate-100/40 p-2 rounded-xl border border-slate-150/50">
              <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                <span>উপরের মার্জিন (Top):</span>
                <span className="font-mono text-teal-600 bg-teal-50 px-1.5 py-0.2 rounded">{marginTopMm}mm</span>
              </div>
              <input 
                type="range" 
                min="5" 
                max="40" 
                value={marginTopMm} 
                onChange={(e) => {
                  setMarginTopMm(Number(e.target.value));
                  setMarginSize("custom");
                }}
                className="w-full accent-teal-700 cursor-pointer h-1 bg-slate-200 rounded-lg appearance-none"
              />
            </div>

            {/* কাস্টম মার্জিন স্লাইডার - Bottom */}
            <div className="space-y-1 bg-slate-100/40 p-2 rounded-xl border border-slate-150/50">
              <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                <span>নিচের মার্জিন (Bottom):</span>
                <span className="font-mono text-teal-600 bg-teal-50 px-1.5 py-0.2 rounded">{marginBottomMm}mm</span>
              </div>
              <input 
                type="range" 
                min="5" 
                max="40" 
                value={marginBottomMm} 
                onChange={(e) => {
                  setMarginBottomMm(Number(e.target.value));
                  setMarginSize("custom");
                }}
                className="w-full accent-teal-700 cursor-pointer h-1 bg-slate-200 rounded-lg appearance-none"
              />
            </div>

            {/* কাস্টম মার্জিন স্লাইডার - Left */}
            <div className="space-y-1 bg-slate-100/40 p-2 rounded-xl border border-slate-150/50">
              <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                <span>বাম মার্জিন (Left):</span>
                <span className="font-mono text-teal-600 bg-teal-50 px-1.5 py-0.2 rounded">{marginLeftMm}mm</span>
              </div>
              <input 
                type="range" 
                min="5" 
                max="40" 
                value={marginLeftMm} 
                onChange={(e) => {
                  setMarginLeftMm(Number(e.target.value));
                  setMarginSize("custom");
                }}
                className="w-full accent-teal-700 cursor-pointer h-1 bg-slate-200 rounded-lg appearance-none"
              />
            </div>

            {/* কাস্টম মার্জিন স্লাইডার - Right */}
            <div className="space-y-1 bg-slate-100/40 p-2 rounded-xl border border-slate-150/50">
              <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                <span>ডান মার্জিন (Right):</span>
                <span className="font-mono text-teal-600 bg-teal-50 px-1.5 py-0.2 rounded">{marginRightMm}mm</span>
              </div>
              <input 
                type="range" 
                min="5" 
                max="40" 
                value={marginRightMm} 
                onChange={(e) => {
                  setMarginRightMm(Number(e.target.value));
                  setMarginSize("custom");
                }}
                className="w-full accent-teal-700 cursor-pointer h-1 bg-slate-200 rounded-lg appearance-none"
              />
            </div>

            {/* হেডারের স্পেস স্লাইডার */}
            <div className="space-y-1 bg-slate-100/40 p-2 rounded-xl border border-slate-150/50">
              <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                <span>হেডারের স্পেস (Header Spacing):</span>
                <span className="font-mono text-teal-600 bg-teal-50 px-1.5 py-0.2 rounded">{headerSpacing}px</span>
              </div>
              <input 
                type="range" 
                min="5" 
                max="60" 
                value={headerSpacing} 
                onChange={(e) => setHeaderSpacing(Number(e.target.value))}
                className="w-full accent-teal-700 cursor-pointer h-1 bg-slate-200 rounded-lg appearance-none"
              />
            </div>

            {/* কলাম বিন্যাস */}
            <div className="space-y-1">
              <span className="block text-[11px] font-bold text-slate-500">কলাম বিন্যাস:</span>
              <div className="grid grid-cols-2 gap-1 bg-white p-1 rounded-lg border border-slate-200">
                {(["single", "double"] as const).map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setLayout(col)}
                    className="py-1 rounded text-[10px] font-bold transition-all cursor-pointer text-center"
                  >
                    {col === "single" ? "১ কলাম" : "২ কলাম (MCQ)"}
                  </button>
                ))}
              </div>
            </div>

            {/* কলাম ডিভাইডার */}
            {layout === "double" && (
              <div 
                onClick={() => setShowColumnDivider(!showColumnDivider)}
                className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
              >
                <span className="text-xs text-slate-700 font-bold">কলাম ডিভাইডার রেখা</span>
                <div
                  className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-250 ease-in-out ${
                    showColumnDivider ? "bg-emerald-500" : "bg-slate-200"
                  }`}
                >
                  <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-250 ease-in-out ${
                    showColumnDivider ? "translate-x-4" : "translate-x-0.5"
                  }`} />
                </div>
              </div>
            )}

            {/* প্রশ্নের নিচের গ্যাপ */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                <span>প্রশ্নের নিচের গ্যাপ (Gap):</span>
                <span className="font-mono text-teal-600 bg-teal-50 px-1.5 py-0.2 rounded" title={questionGap !== userQuestionGap ? `Preferred: ${userQuestionGap}px, Active: ${questionGap}px` : `Gap: ${questionGap}px`}>{questionGap}px</span>
              </div>
              <input 
                type="range" 
                min="6" 
                max="30" 
                value={userQuestionGap} 
                onChange={(e) => setUserQuestionGap(Number(e.target.value))}
                className="w-full accent-teal-700 cursor-pointer h-1 bg-slate-200 rounded-lg appearance-none"
              />
            </div>

            {/* কলামের গ্যাপ */}
            {layout === "double" && (
              <div className="space-y-1">
                <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                  <span>কলামের দূরত্ব:</span>
                  <span className="font-mono text-teal-600 bg-teal-50 px-1.5 py-0.2 rounded">{columnGap}px</span>
                </div>
                <input 
                  type="range" 
                  min="12" 
                  max="40" 
                  value={columnGap} 
                  onChange={(e) => setColumnGap(Number(e.target.value))}
                  className="w-full accent-teal-700 cursor-pointer h-1 bg-slate-200 rounded-lg appearance-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* Section 4: সহায়ক টুলস */}
        <div className="border border-slate-150 rounded-xl p-3 bg-slate-50/20 space-y-2.5">
          <h4 className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 flex items-center gap-1 border-b border-slate-100 pb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-teal-500" />
            <span>সহায়ক টুলস</span>
          </h4>
          
          <div className="space-y-2">
            {/* পুনরাবৃত্ত প্রশ্ন সনাক্ত */}
            <div 
              onClick={() => setDetectDuplicates(!detectDuplicates)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">পুনরাবৃত্ত প্রশ্ন সনাক্ত</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  detectDuplicates ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  detectDuplicates ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* শীট */}
            <div 
              onClick={() => setShowSheet(!showSheet)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">শীট (Sheet layout)</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showSheet ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showSheet ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* শাফেল */}
            <button
              onClick={handleShuffleQuestions}
              className="w-full py-2 bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-700 font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              title="প্রশ্নের ক্রম উলটপালট করে নতুন সেট তৈরি করুন"
            >
              <span>শাফেল (সেট কোড তৈরী)</span>
            </button>
          </div>
        </div>

        {/* Section 5: ব্র্যান্ডিং ও দৃশ্যমানতা */}
        <div className="border border-slate-150 rounded-xl p-3 bg-slate-50/20 space-y-2.5">
          <h4 className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 flex items-center gap-1 border-b border-slate-100 pb-1.5">
            <Award className="w-3.5 h-3.5 text-teal-500" />
            <span>ব্র্যান্ডিং ও দৃশ্যমানতা</span>
          </h4>
          
          <div className="space-y-2">
            {/* লোগো */}
            <div 
              onClick={() => setShowLogo(!showLogo)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">লোগো প্রদর্শন করুন</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showLogo ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showLogo ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* হেডার */}
            <div 
              onClick={() => setShowHeader(!showHeader)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">সম্পূর্ণ হেডার দেখান</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showHeader ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showHeader ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* ফুটার */}
            <div 
              onClick={() => setShowFooter(!showFooter)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">ফুটার দেখান</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showFooter ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showFooter ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* জলছাপ */}
            <div className="space-y-2">
              <div
                onClick={() => setShowWatermark(!showWatermark)}
                className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
              >
                <span className="text-xs text-slate-700 font-bold">জলছাপ (Watermark)</span>
                <div
                  className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                    showWatermark ? "bg-emerald-500" : "bg-slate-200"
                  }`}
                >
                  <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                    showWatermark ? "translate-x-4" : "translate-x-0.5"
                  }`} />
                </div>
              </div>
              {showWatermark && (
                <WatermarkControlsPanel
                  config={{ ...watermarkConfig, enabled: showWatermark }}
                  fallbackText={paper.schoolName || "ইশকুল"}
                  schoolLogo={schoolLogo}
                  onChange={(patch) => {
                    if (patch.enabled !== undefined) setShowWatermark(patch.enabled);
                    setWatermarkConfig((prev) => ({ ...prev, ...patch }));
                  }}
                />
              )}
            </div>

            {/* ঠিকানা */}
            <div 
              onClick={() => setShowAddress(!showAddress)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="text-xs text-slate-700 font-bold">প্রতিষ্ঠানের ঠিকানা</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  showAddress ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  showAddress ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>
          </div>
        </div>

        {/* PDF এক্সপোর্ট সেটিংস (PDF Export Settings) */}
        <div className="border border-slate-150 rounded-xl p-3 bg-slate-50/20 space-y-2.5">
          <h4 className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 flex items-center gap-1 border-b border-slate-100 pb-1.5">
            <FileText className="w-3.5 h-3.5 text-teal-500" />
            <span>PDF এক্সপোর্ট সেটিংস (PDF Export Settings)</span>
          </h4>
          
          <div className="space-y-2.5 text-xs text-slate-700">
            {/* পৃষ্ঠা নম্বর */}
            <div 
              onClick={() => setPdfPageNumbering(!pdfPageNumbering)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="font-bold">পৃষ্ঠা নম্বর দিন (Page Numbering)</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  pdfPageNumbering ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  pdfPageNumbering ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* অরিয়েন্টেশন */}
            <div className="space-y-1 px-2">
              <span className="block text-[10px] font-bold text-slate-500">পেজ অরিয়েন্টেশন (Orientation):</span>
              <div className="grid grid-cols-2 gap-1 bg-white p-1 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPdfOrientation("portrait")}
                  className={`py-1 rounded text-[10px] font-bold transition-all cursor-pointer text-center ${
                    pdfOrientation === "portrait" ? "bg-teal-600 text-white" : "text-slate-500 hover:text-slate-800 hover:bg-slate-55"
                  }`}
                >
                  Portrait (লম্বালম্বি)
                </button>
                <button
                  type="button"
                  onClick={() => setPdfOrientation("landscape")}
                  className={`py-1 rounded text-[10px] font-bold transition-all cursor-pointer text-center ${
                    pdfOrientation === "landscape" ? "bg-teal-600 text-white" : "text-slate-500 hover:text-slate-800 hover:bg-slate-55"
                  }`}
                >
                  Landscape (আড়াআড়ি)
                </button>
              </div>
            </div>

            {/* উত্তরমালা অন্তর্ভুক্তি */}
            <div 
              onClick={() => setPdfIncludeAnswerKey(!pdfIncludeAnswerKey)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="font-bold">উত্তরমালা যুক্ত করুন (Include Answer Key)</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  pdfIncludeAnswerKey ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  pdfIncludeAnswerKey ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>

            {/* প্রশ্নপত্র অন্তর্ভুক্তি */}
            <div 
              onClick={() => setPdfIncludeQuestionPaper(!pdfIncludeQuestionPaper)}
              className="flex items-center justify-between cursor-pointer select-none py-1.5 px-2 hover:bg-slate-100/60 rounded-xl transition-all border border-transparent hover:border-slate-150/40"
            >
              <span className="font-bold">প্রশ্নপত্র যুক্ত করুন (Include Questions)</span>
              <div
                className={`relative inline-flex h-4.5 w-8.5 shrink-0 rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                  pdfIncludeQuestionPaper ? "bg-emerald-500" : "bg-slate-200"
                }`}
              >
                <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  pdfIncludeQuestionPaper ? "translate-x-4" : "translate-x-0.5"
                }`} />
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>

      {/* Print Preview Modal overlay */}
      {showPrintPreview && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-xs z-50 flex items-center justify-center p-4 md:p-8 print-preview-modal select-none animate-in fade-in duration-200 print:hidden">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-6xl h-[90vh] flex flex-col md:flex-row overflow-hidden shadow-2xl">
            
            {/* Left controls panel */}
            <div className="w-full md:w-80 bg-slate-950 p-5 flex flex-col justify-between shrink-0 overflow-y-auto border-r border-slate-800 text-left">
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-100 flex items-center gap-2">
                    <Printer className="w-5 h-5 text-teal-500" />
                    <span>প্রিন্ট ও পৃষ্ঠা বিন্যাস সেটিংস</span>
                  </h3>
                  <p className="text-[10px] text-slate-400 font-medium mt-1">প্রিন্ট করার পূর্বে মার্জিন ও লেআউট মিলিয়ে নিন</p>
                </div>

                {/* Print Margins */}
                <div className="space-y-2 border-t border-slate-800/60 pt-3">
                  <span className="block text-xs font-bold text-slate-300">পৃষ্ঠার মার্জিন (Margins):</span>
                  <div className="grid grid-cols-4 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
                    {(["narrow", "normal", "wide", "custom"] as const).map((m) => {
                      const label = m === "narrow" ? "Narrow" : m === "normal" ? "Normal" : m === "wide" ? "Wide" : "Custom";
                      const isSelected = marginSize === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMarginSize(m)}
                          className={`px-1 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer text-center ${
                            isSelected 
                              ? "bg-teal-600 text-white shadow-sm" 
                              : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  {marginSize === "custom" && (
                    <div className="mt-2.5 bg-slate-950/40 p-2.5 rounded-xl border border-slate-800/60 space-y-3 animate-in slide-in-from-top-1 duration-150 text-left">
                      {/* টপ মার্জিন */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                          <span>উপরের মার্জিন (Top):</span>
                          <span className="font-mono text-teal-400 bg-teal-950/50 px-1.5 py-0.5 rounded border border-teal-900/40">{marginTopMm}mm</span>
                        </div>
                        <input 
                          type="range" 
                          min="5" 
                          max="40" 
                          value={marginTopMm} 
                          onChange={(e) => setMarginTopMm(Number(e.target.value))}
                          className="w-full accent-teal-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
                        />
                      </div>

                      {/* বটম মার্জিন */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                          <span>নিচের মার্জিন (Bottom):</span>
                          <span className="font-mono text-teal-400 bg-teal-950/50 px-1.5 py-0.5 rounded border border-teal-900/40">{marginBottomMm}mm</span>
                        </div>
                        <input 
                          type="range" 
                          min="5" 
                          max="40" 
                          value={marginBottomMm} 
                          onChange={(e) => setMarginBottomMm(Number(e.target.value))}
                          className="w-full accent-teal-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
                        />
                      </div>

                      {/* বাম মার্জিন */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                          <span>বাম মার্জিন (Left):</span>
                          <span className="font-mono text-teal-400 bg-teal-950/50 px-1.5 py-0.5 rounded border border-teal-900/40">{marginLeftMm}mm</span>
                        </div>
                        <input 
                          type="range" 
                          min="5" 
                          max="40" 
                          value={marginLeftMm} 
                          onChange={(e) => setMarginLeftMm(Number(e.target.value))}
                          className="w-full accent-teal-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
                        />
                      </div>

                      {/* ডান মার্জিন */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                          <span>ডান মার্জিন (Right):</span>
                          <span className="font-mono text-teal-400 bg-teal-950/50 px-1.5 py-0.5 rounded border border-teal-900/40">{marginRightMm}mm</span>
                        </div>
                        <input 
                          type="range" 
                          min="5" 
                          max="40" 
                          value={marginRightMm} 
                          onChange={(e) => setMarginRightMm(Number(e.target.value))}
                          className="w-full accent-teal-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
                        />
                      </div>
                    </div>
                  )}
                  <span className="block text-[10px] text-slate-500 leading-tight">
                    {marginSize === "narrow" 
                      ? "১০ মিমি (Narrow) মার্জিন - বেশি প্রশ্ন ধারণে আদর্শ।" 
                      : marginSize === "wide" 
                      ? "২৫ মিমি (Wide) মার্জিন - ফাকা বিন্যাস।" 
                      : marginSize === "normal" 
                      ? "১৮ মিমি (Normal) স্ট্যান্ডার্ড মার্জিন।" 
                      : `উপর ${marginTopMm}মিমি, নিচে ${marginBottomMm}মিমি, বাম ${marginLeftMm}মিমি, ডান ${marginRightMm}মিমি কাস্টম মার্জিন।`}
                  </span>
                </div>

                {/* Print Layout */}
                <div className="space-y-2">
                  <span className="block text-xs font-bold text-slate-300">কলাম লেআউট (Columns):</span>
                  <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
                    {(["single", "double"] as const).map((l) => {
                      const label = l === "single" ? "১ কলাম" : "২ কলাম (MCQ)";
                      const isSelected = layout === l;
                      return (
                        <button
                          key={l}
                          type="button"
                          onClick={() => setLayout(l)}
                          className={`px-2 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer text-center ${
                            isSelected 
                              ? "bg-teal-600 text-white shadow-sm" 
                              : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* স্মার্ট রিসাইজিং (Smart Resizing) */}
                <div className="space-y-2 pt-3 border-t border-slate-800/60">
                  <div className="flex items-center justify-between">
                    <span className="block text-xs font-bold text-slate-300">স্মার্ট রিসাইজিং (Smart Resizing):</span>
                    <button
                      type="button"
                      onClick={() => setSmartResizing(!smartResizing)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        smartResizing ? "bg-teal-600" : "bg-slate-800"
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        smartResizing ? "translate-x-4" : "translate-x-0"
                      }`} />
                    </button>
                  </div>

                  {smartResizing && (
                    <div className="space-y-1.5 bg-slate-900 p-2.5 rounded-xl border border-slate-800 animate-in slide-in-from-top-1 duration-150">
                      <label className="flex items-center gap-2 cursor-pointer select-none text-[10px] text-slate-300 hover:text-slate-100 py-1 font-bold">
                        <input
                          type="radio"
                          name="smartResizingMode"
                          checked={smartResizingMode === "prevent_overflow"}
                          onChange={() => setSmartResizingMode("prevent_overflow")}
                          className="accent-teal-500"
                        />
                        <span>সামান্য ওভারফ্লো এড়ান (Avoid Tiny Overflows)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer select-none text-[10px] text-slate-300 hover:text-slate-100 py-1 font-bold">
                        <input
                          type="radio"
                          name="smartResizingMode"
                          checked={smartResizingMode === "force_one_page"}
                          onChange={() => setSmartResizingMode("force_one_page")}
                          className="accent-teal-500"
                        />
                        <span>১ পৃষ্ঠায় সীমাবদ্ধ করুন (Force 1 Page)</span>
                      </label>
                    </div>
                  )}

                  {/* Status Indicator inside Left controls panel */}
                  {smartResizing && (
                    <div className={`p-2.5 rounded-xl border text-[10px] leading-relaxed space-y-1 ${
                      fontSizePx < userFontSizePx || questionGap < userQuestionGap
                        ? "bg-teal-950/40 border-teal-500/30 text-teal-200"
                        : "bg-slate-900/40 border-slate-800 text-slate-400"
                    }`}>
                      <div className="flex items-center gap-1 font-bold text-teal-400">
                        <Sparkles className="w-3 h-3 text-teal-400" />
                        <span>রিসাইজিং স্ট্যাটাস (Status):</span>
                      </div>
                      {fontSizePx < userFontSizePx || questionGap < userQuestionGap ? (
                        <p>
                          ✨ পৃষ্ঠা সীমা বজায় রাখতে লেখার সাইজ{" "}
                          <span className="font-mono text-amber-400 line-through">{userFontSizePx}px</span> →{" "}
                          <span className="font-mono font-bold text-emerald-400">{fontSizePx}px</span> এবং গ্যাপ{" "}
                          <span className="font-mono text-amber-400 line-through">{userQuestionGap}px</span> →{" "}
                          <span className="font-mono font-bold text-emerald-400">{questionGap}px</span> করা হয়েছে।
                        </p>
                      ) : (
                        <p>প্রশ্নপত্রটি পৃষ্ঠা সীমার মধ্যে রয়েছে। ডাউন-স্কেলিং প্রয়োজন হয়নি।</p>
                      )}
                    </div>
                  )}
                </div>

                {/* সূক্ষ্ম টিউনিং (Fine-tuning) */}
                <div className="space-y-4 pt-3 border-t border-slate-800/60">
                  <span className="block text-xs font-bold text-slate-300">সূক্ষ্ম টিউনিং (Fine-Tuning Slider):</span>
                  
                  {/* ফন্ট সাইজ (Px) */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                      <span>লেখার সাইজ (Font Size):</span>
                      <span className="font-mono text-teal-400 bg-teal-950/50 px-1.5 py-0.5 rounded border border-teal-900/40">
                        {fontSizePx !== userFontSizePx ? `${userFontSizePx}px → ${fontSizePx}px` : `${userFontSizePx}px`}
                      </span>
                    </div>
                    <input 
                      type="range" 
                      min="10" 
                      max="24" 
                      value={userFontSizePx} 
                      onChange={(e) => setUserFontSizePx(Number(e.target.value))}
                      className="w-full accent-teal-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
                    />
                  </div>

                  {/* প্রশ্নের নিচের গ্যাপ */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                      <span>প্রশ্নের মধ্যবর্তী গ্যাপ (Gap):</span>
                      <span className="font-mono text-teal-400 bg-teal-950/50 px-1.5 py-0.5 rounded border border-teal-900/40">
                        {questionGap !== userQuestionGap ? `${userQuestionGap}px → ${questionGap}px` : `${userQuestionGap}px`}
                      </span>
                    </div>
                    <input 
                      type="range" 
                      min="6" 
                      max="30" 
                      value={userQuestionGap} 
                      onChange={(e) => setUserQuestionGap(Number(e.target.value))}
                      className="w-full accent-teal-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
                    />
                  </div>

                  {/* লাইনের ব্যবধান */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                      <span>লাইন স্পেসিং (Line Height):</span>
                      <span className="font-mono text-teal-400 bg-teal-950/50 px-1.5 py-0.5 rounded border border-teal-900/40">{lineHeight}</span>
                    </div>
                    <input 
                      type="range" 
                      min="1.2" 
                      max="2.2" 
                      step="0.1"
                      value={lineHeight} 
                      onChange={(e) => setLineHeight(Number(e.target.value))}
                      className="w-full accent-teal-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
                    />
                  </div>

                  {/* হেডারের স্পেস */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                      <span>হেডারের স্পেস (Header Spacing):</span>
                      <span className="font-mono text-teal-400 bg-teal-950/50 px-1.5 py-0.5 rounded border border-teal-900/40">{headerSpacing}px</span>
                    </div>
                    <input 
                      type="range" 
                      min="5" 
                      max="60" 
                      value={headerSpacing} 
                      onChange={(e) => setHeaderSpacing(Number(e.target.value))}
                      className="w-full accent-teal-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
                    />
                  </div>
                </div>

                {/* QR Code and Answers */}
                <div className="space-y-3 pt-3 border-t border-slate-800/60">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-300">অনলাইন পরীক্ষার QR কোড</span>
                    <button
                      type="button"
                      onClick={() => setShowQRCode(!showQRCode)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        showQRCode ? "bg-teal-600" : "bg-slate-800"
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        showQRCode ? "translate-x-4" : "translate-x-0"
                      }`} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-300">সমাধান/উত্তরমালা সহ প্রিন্ট</span>
                    <button
                      type="button"
                      onClick={() => setShowAnswers(!showAnswers)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        showAnswers ? "bg-teal-600" : "bg-slate-800"
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        showAnswers ? "translate-x-4" : "translate-x-0"
                      }`} />
                    </button>
                  </div>
                </div>

                {/* PDF Export Settings (PDF এক্সপোর্ট সেটিংস) */}
                <div className="space-y-3 pt-3 border-t border-slate-800/60 text-slate-300">
                  <span className="block text-xs font-bold text-slate-200 uppercase tracking-wider">PDF এক্সপোর্ট সেটিংস (PDF Export Settings):</span>
                  
                  {/* পৃষ্ঠা নম্বর */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400">পৃষ্ঠা নম্বর দিন (Page Numbering)</span>
                    <button
                      type="button"
                      onClick={() => setPdfPageNumbering(!pdfPageNumbering)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        pdfPageNumbering ? "bg-teal-600" : "bg-slate-800"
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        pdfPageNumbering ? "translate-x-4" : "translate-x-0"
                      }`} />
                    </button>
                  </div>

                  {/* অরিয়েন্টেশন */}
                  <div className="space-y-1.5">
                    <span className="block text-[10px] font-bold text-slate-500">পেজ অরিয়েন্টেশন (Orientation):</span>
                    <div className="grid grid-cols-2 gap-1 bg-slate-955 p-1 rounded-lg border border-slate-800">
                      <button
                        type="button"
                        onClick={() => setPdfOrientation("portrait")}
                        className={`py-1 rounded text-[10px] font-bold transition-all cursor-pointer text-center ${
                          pdfOrientation === "portrait" ? "bg-teal-600 text-white" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                        }`}
                      >
                        Portrait (লম্বালম্বি)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPdfOrientation("landscape")}
                        className={`py-1 rounded text-[10px] font-bold transition-all cursor-pointer text-center ${
                          pdfOrientation === "landscape" ? "bg-teal-600 text-white" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                        }`}
                      >
                        Landscape (আড়াআড়ি)
                      </button>
                    </div>
                  </div>

                  {/* উত্তরমালা অন্তর্ভুক্তি */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400">উত্তরমালা যুক্ত করুন (Include Answers)</span>
                    <button
                      type="button"
                      onClick={() => setPdfIncludeAnswerKey(!pdfIncludeAnswerKey)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        pdfIncludeAnswerKey ? "bg-teal-600" : "bg-slate-800"
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        pdfIncludeAnswerKey ? "translate-x-4" : "translate-x-0"
                      }`} />
                    </button>
                  </div>

                  {/* প্রশ্নপত্র অন্তর্ভুক্তি */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400">প্রশ্নপত্র যুক্ত করুন (Include Questions)</span>
                    <button
                      type="button"
                      onClick={() => setPdfIncludeQuestionPaper(!pdfIncludeQuestionPaper)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        pdfIncludeQuestionPaper ? "bg-teal-600" : "bg-slate-800"
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        pdfIncludeQuestionPaper ? "translate-x-4" : "translate-x-0"
                      }`} />
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-amber-950/20 border border-amber-900/30 rounded-2xl text-[10px] text-amber-300 leading-relaxed space-y-1">
                  <p className="font-extrabold flex items-center gap-1 text-xs">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                    <span>প্রিন্ট পূর্ববর্তী গাইডলাইন:</span>
                  </p>
                  <p>১. মার্জিন ও পৃষ্ঠা বিন্যাস চেক করতে ডানের উইন্ডো স্ক্রোল করে নিচে দেখুন।</p>
                  <p>২. ব্রাউজার প্রিন্ট উইন্ডো ওপেন হলে মার্জিন <strong>'None' বা 'Default'</strong> রাখবেন।</p>
                  <p>৩. জলছাপ ও থিম ব্যাকগ্রাউন্ড কালার ঠিক রাখতে <strong>'Background graphics'</strong> অন রাখুন।</p>
                </div>
              </div>

              <div className="space-y-2 pt-4 border-t border-slate-800/80">
                {pdfError && (
                  <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-[11px] font-medium flex items-start justify-between gap-2">
                    <span>{pdfError}</span>
                    <button
                      type="button"
                      onClick={() => setPdfError(null)}
                      className="text-rose-300 font-bold cursor-pointer shrink-0"
                    >
                      ×
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={triggerNativePrint}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg hover:shadow-emerald-900/35"
                >
                  <Printer className="w-4 h-4" />
                  <span>প্রিন্ট নিশ্চিত করুন (Confirm Print)</span>
                </button>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleExportPDF}
                  className="w-full py-3 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg disabled:opacity-50"
                >
                  {isExporting ? (
                    <>
                      <div className="w-4.5 h-4.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>ডাউনলোড হচ্ছে...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>পিডিএফ ডাউনলোড করুন (Download PDF)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowPrintPreview(false)}
                  className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <span>বন্ধ করুন (Cancel)</span>
                </button>
              </div>
            </div>

            {/* Right Scrollable Live A4 page canvas */}
            <div className="flex-1 bg-slate-950 p-4 md:p-8 overflow-y-auto flex justify-center items-start relative select-text">
              <div className="absolute top-3 left-4 text-[9px] text-slate-500 font-mono font-bold">
                A4 SHEET LIVE SCREEN SIMULATION (স্ক্রিন সিমুলেশন)
              </div>
              
              {/* Center Page Frame */}
              <div 
                id="simulated-print-area"
                className={`bg-white text-slate-900 shadow-2xl border border-slate-300 rounded-sm text-left relative w-full transition-all duration-300 ${
                  pdfOrientation === "landscape" ? "max-w-[1123px] aspect-[1.414/1]" : "max-w-[800px] aspect-[1/1.414]"
                } ${
                  theme === "simple" ? "font-sans leading-relaxed" : ""
                } ${
                  theme === "formal" ? "font-serif leading-normal" : ""
                } ${
                  theme === "boxed" ? "font-sans leading-normal bg-slate-50/5" : ""
                }`}
                style={{ 
                  padding: getMarginCSSValue()
                }}
              >
                {/* Watermark in simulated sheet */}
                <PaperWatermarkOverlay
                  config={{ ...watermarkConfig, enabled: showWatermark }}
                  fallbackText={paper.schoolName || "ইশকুল"}
                  schoolLogo={schoolLogo}
                />

                <div id="pdf-simulated-question-content" className="relative z-10 w-full" style={{ display: pdfIncludeQuestionPaper ? "block" : "none" }}>
                {/* QR Code block in simulated sheet */}
                {showQRCode && (
                  <div 
                    className="absolute flex flex-col items-center text-center gap-1 bg-white p-1.5 border border-slate-200 rounded-xl shadow-3xs shrink-0 select-none z-10"
                    style={{ 
                      top: getQRCodePosition().top, 
                      right: getQRCodePosition().right,
                      width: "74px"
                    }}
                  >
                    <img 
                      src={qrCodeDataUrl} 
                      alt="Exam QR Code" 
                      className="w-14 h-14 object-contain animate-pulse"
                      referrerPolicy="no-referrer"
                    />
                    <span className="text-[6px] font-bold text-slate-400 font-sans tracking-tight leading-none uppercase">ONLINE EXAM</span>
                  </div>
                )}

                {/* Render Simulated Header */}
                {theme === "simple" && (
                  <div className={`text-center space-y-1.5 border-b border-slate-300 ${showQRCode ? "pr-16" : ""}`} style={{ marginBottom: `${headerSpacing}px`, paddingBottom: `${headerSpacing * 0.8}px` }}>
                    {schoolLogo && showLogo && (
                      <div className="flex justify-center mb-2">
                        <img src={schoolLogo} alt="School Logo" className="h-12 w-12 object-contain" referrerPolicy="no-referrer" />
                      </div>
                    )}
                    <h1 className="text-xl font-bold tracking-tight text-slate-900 font-sans leading-snug">{paper.schoolName}</h1>
                    {paper.schoolAddress && <p className="text-xs font-semibold text-slate-500">{paper.schoolAddress}</p>}
                    {showHeaderClass && <p className="text-sm font-semibold text-slate-700">{paper.classLevel}</p>}
                    {showHeaderSubject && <p className="text-sm font-semibold text-slate-700">{paper.subject}</p>}
                    {showHeaderExamName && <p className="text-sm font-semibold text-slate-700">{paper.examName}</p>}
                    <div className="flex justify-between items-center text-xs font-semibold text-slate-700 pt-3 border-t border-slate-200 mt-2">
                      <div>সময়— {paper.duration}</div>
                      <div>পূর্ণমান— {paper.totalMarks}</div>
                    </div>
                  </div>
                )}

                {theme === "formal" && (
                  <div className={`text-center space-y-1.5 border-b border-slate-800 ${showQRCode ? "pr-16" : ""}`} style={{ marginBottom: `${headerSpacing}px`, paddingBottom: `${headerSpacing * 0.8}px` }}>
                    {schoolLogo && showLogo && (
                      <div className="flex justify-center mb-2.5">
                        <img src={schoolLogo} alt="School Logo" className="h-14 w-14 object-contain rounded-lg border border-slate-100 p-1 bg-white" referrerPolicy="no-referrer" />
                      </div>
                    )}
                    <h1 className="text-xl font-bold tracking-wide text-slate-900 font-serif leading-snug">{paper.schoolName}</h1>
                    {paper.schoolAddress && <p className="text-xs font-semibold text-slate-500 italic">{paper.schoolAddress}</p>}
                    {showHeaderClass && <p className="text-sm font-bold text-slate-850">{paper.classLevel}</p>}
                    {showHeaderSubject && <p className="text-sm font-bold text-slate-850">{paper.subject}</p>}
                    {showHeaderExamName && <p className="text-sm font-bold text-slate-850">{paper.examName}</p>}
                    <div className="flex justify-between items-center text-xs font-bold text-slate-800 pt-3 w-full border-t border-slate-300 mt-2 font-serif">
                      <div>সময়— {paper.duration}</div>
                      <div>পূর্ণমান— {paper.totalMarks}</div>
                    </div>
                  </div>
                )}

                {theme === "boxed" && (
                  <div className={`bg-slate-50 p-5 rounded-xl border border-slate-200 text-center space-y-1.5 font-sans ${showQRCode ? "pr-16" : ""}`} style={{ marginBottom: `${headerSpacing}px` }}>
                    {schoolLogo && showLogo && (
                      <div className="flex justify-center mb-2.5">
                        <img src={schoolLogo} alt="School Logo" className="h-12 w-12 object-contain rounded-full border border-teal-100 p-0.5 bg-white shadow-2xs" referrerPolicy="no-referrer" />
                      </div>
                    )}
                    <h1 className="text-lg font-black text-slate-900 tracking-tight">{paper.schoolName}</h1>
                    {paper.schoolAddress && <p className="text-xs font-extrabold text-teal-800">📍 {paper.schoolAddress}</p>}
                    <p className="text-xs font-bold text-slate-700 tracking-wide">📖 {paper.examName}</p>
                    <div className="grid grid-cols-4 gap-2 text-xs font-bold text-slate-600 pt-3 border-t border-slate-200/80 mt-2">
                      <div className="bg-white p-2 rounded-lg border border-slate-150">
                        <div className="text-[10px] text-slate-400">বিষয়</div>
                        <div className="truncate text-slate-800 font-extrabold">{paper.subject}</div>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-slate-150">
                        <div className="text-[10px] text-slate-400">শ্রেণী</div>
                        <div className="truncate text-slate-800 font-extrabold">{paper.classLevel}</div>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-slate-150">
                        <div className="text-[10px] text-slate-400">সময়</div>
                        <div className="truncate text-slate-800 font-extrabold">{paper.duration}</div>
                      </div>
                      <div className="bg-teal-600 p-2 rounded-lg border border-teal-600 text-white">
                        <div className="text-[10px] text-teal-200">পূর্ণমান</div>
                        <div className="font-mono text-sm font-black leading-tight">{paper.totalMarks}</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Marks Grading Box in simulated sheet if enabled */}
                {showMarksBox && (
                  <div className="flex justify-end mb-4">
                    <table className="border-collapse border border-slate-400 text-xs font-bold font-sans w-36 text-center">
                      <thead>
                        <tr>
                          <th className="border border-slate-400 p-1 bg-slate-50">বিভাগ / অংশ</th>
                          <th className="border border-slate-400 p-1 bg-slate-50">প্রাপ্ত নম্বর</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border border-slate-400 p-2 text-slate-700">মোট প্রাপ্তি</td>
                          <td className="border border-slate-400 p-2"></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Student Details in simulated sheet */}
                {showStudentInfo && theme === "simple" && (
                  <div className="grid grid-cols-12 gap-3 text-xs pb-3 mb-5 border-b border-slate-100 font-sans text-slate-600 text-left items-baseline">
                    <div className="col-span-6 flex items-baseline gap-1.5 min-w-0">
                      <span className="shrink-0 font-semibold">নাম:</span>
                      <span className="flex-1 border-b border-dotted border-slate-400" />
                    </div>
                    <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
                      <span className="shrink-0 font-semibold">রোল:</span>
                      <span className="flex-1 border-b border-dotted border-slate-400" />
                    </div>
                    <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
                      <span className="shrink-0 font-semibold">বিভাগ:</span>
                      <span className="flex-1 border-b border-dotted border-slate-400" />
                    </div>
                  </div>
                )}

                {showStudentInfo && theme === "formal" && (
                  <div className="grid grid-cols-12 gap-3 text-xs border-b border-dashed border-slate-300 pb-3 mb-5 font-sans text-slate-600 text-left items-baseline">
                    <div className="col-span-6 flex items-baseline gap-1.5 min-w-0">
                      <span className="shrink-0 font-semibold">নাম:</span>
                      <span className="flex-1 border-b border-dotted border-slate-400" />
                    </div>
                    <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
                      <span className="shrink-0 font-semibold">রোল:</span>
                      <span className="flex-1 border-b border-dotted border-slate-400" />
                    </div>
                    <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
                      <span className="shrink-0 font-semibold">বিভাগ:</span>
                      <span className="flex-1 border-b border-dotted border-slate-400" />
                    </div>
                  </div>
                )}

                {showStudentInfo && theme === "boxed" && (
                  <div className="grid grid-cols-12 gap-3 text-xs border border-slate-250 rounded-xl p-3 mb-6 font-sans bg-white text-slate-600 shadow-3xs text-left items-baseline">
                    <div className="col-span-6 flex items-baseline gap-1.5 min-w-0 border-r border-slate-200 pr-3">
                      <span className="shrink-0 font-semibold">নাম:</span>
                      <span className="flex-1 border-b border-dotted border-slate-400" />
                    </div>
                    <div className="col-span-3 flex items-baseline gap-1.5 min-w-0 border-r border-slate-200 pr-3">
                      <span className="shrink-0 font-semibold">রোল:</span>
                      <span className="flex-1 border-b border-dotted border-slate-400" />
                    </div>
                    <div className="col-span-3 flex items-baseline gap-1.5 min-w-0">
                      <span className="shrink-0 font-semibold">বিভাগ:</span>
                      <span className="flex-1 border-b border-dotted border-slate-400" />
                    </div>
                  </div>
                )}

                {/* Instructions in simulated sheet */}
                {paper.instructions && paper.instructions.length > 0 && showHeaderInstructions && (
                  <div className="text-center mb-5 text-xs font-sans max-w-4xl mx-auto leading-relaxed text-slate-700">
                    <p className="inline-block text-center">
                      {paper.instructions.map((inst, idx) => (
                        <span key={idx} className={`${idx === 1 ? "font-bold text-black" : "text-slate-850"} inline`}>
                          {idx > 0 ? " " : ""}{inst}
                        </span>
                      ))}
                    </p>
                  </div>
                )}

                {/* Sections and Questions in simulated sheet */}
                <div className="space-y-8">
                  {paper.sections.map((section, sIdx) => {
                    if (section.questions.length === 0) return null;

                    const renderSimulatedQuestionsList = () => {
                      return (
                        <div className={`${layout === "double" ? "layout-double-columns" : ""}`}>
                          {section.questions.map((q) => {
                            const isMCQ = q.options && q.options.length > 0;
                            const isCQ = q.subQuestions && q.subQuestions.length > 0;

                            return (
                              <div 
                                key={q.id} 
                                className={`relative text-left break-inside-avoid question-item ${
                                  layout === "double" ? "inline-block w-full mb-4" : ""
                                } ${
                                  (theme === "boxed" && !isCQ) 
                                    ? "pl-4 pr-4 py-3 bg-slate-50/30 border border-slate-150/50 rounded-xl" 
                                    : "pl-1 pr-1 py-1"
                                }`}
                                style={{ marginBottom: `${questionGap}px` }}
                              >
                                {/* Question Number & Text */}
                                <div className="flex items-start text-sm text-slate-850 leading-relaxed text-justify w-full">
                                  <span className="font-extrabold text-black shrink-0 w-8 select-none font-serif text-[15px] text-left question-number-fixed">
                                    {formatQuestionNumber(q.number)}
                                  </span>
                                  <div className="flex-1">
                                    <span>{q.text}</span>
                                  </div>
                                  {!isCQ && q.marks !== undefined && (
                                    <span className="text-sm font-bold text-slate-900 shrink-0 font-serif select-none pl-4 text-right">
                                      {toBanglaNumeral(q.marks)}
                                    </span>
                                  )}
                                </div>

                                {/* MCQ Options Rendering */}
                                {isMCQ && q.options && (
                                  <>
                                    {theme === "boxed" ? (
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3 ml-8 pl-1 text-xs">
                                        {q.options.map((opt, oIdx) => (
                                          <div key={oIdx} className="flex gap-2 items-center bg-white px-3 py-2 rounded-lg border border-slate-200/80">
                                            {getOptionPrefix(oIdx)}
                                            <div className="flex-1 text-slate-800 font-sans">
                                              {opt}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 ml-8 pl-1 text-xs">
                                        {q.options.map((opt, oIdx) => (
                                          <div key={oIdx} className="flex gap-2 items-center">
                                            {getOptionPrefix(oIdx)}
                                            <div className="flex-1">{opt}</div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </>
                                )}

                                {/* CQ Subquestions Rendering */}
                                {isCQ && q.subQuestions && (
                                  <div className="mt-3.5 pl-8 space-y-2.5">
                                    {q.subQuestions.map((sub, subIdx) => (
                                      <div key={subIdx} className="flex items-start justify-between text-sm w-full gap-4">
                                        <div className="flex items-start flex-1 text-left leading-relaxed">
                                          <span className="font-bold text-black shrink-0 w-8 select-none">
                                            {formatSubMark(sub.mark)}
                                          </span>
                                          <div className="flex-1 text-justify">
                                            <span>{sub.text}</span>
                                          </div>
                                        </div>
                                        <span className="text-sm font-bold text-black shrink-0 select-none pl-4 text-right">
                                          {toBanglaNumeral(sub.marks)}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {/* Attached Stimulus / Uddipok image in print sheet */}
                                {q.image && (
                                  <div className="mt-3 ml-8 max-w-xs rounded-xl overflow-hidden border border-slate-200 bg-white">
                                    <img 
                                      src={q.image} 
                                      alt={`Uddipok Stimulus for Question ${q.number}`} 
                                      className="w-full object-contain max-h-48"
                                      referrerPolicy="no-referrer"
                                    />
                                  </div>
                                )}

                                {/* Solution Key display (Answer key mode) */}
                                {showAnswers && q.answer && (
                                  <div className="mt-3 ml-4 p-2.5 bg-teal-50/40 rounded-xl border border-teal-100 text-xs text-teal-950 font-sans">
                                    <span className="font-extrabold text-[10px] bg-teal-100 border border-teal-200 text-teal-800 px-1.5 py-0.5 rounded font-sans uppercase tracking-wider mr-1.5">সমাধান / উত্তর নির্দেশিকা:</span>
                                    <div className="inline leading-relaxed">{q.answer}</div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                            </div>
                          );
                        };

                        if (theme === "boxed") {
                          return (
                            <div key={sIdx} className="bg-white rounded-2xl border border-slate-250 p-5 sm:p-6 shadow-3xs space-y-5">
                              <div className="flex justify-between items-center border-b border-slate-150 pb-3 text-left">
                                <h3 className="text-sm font-black text-teal-950 tracking-tight flex items-center gap-2 font-sans">
                                  <span className="w-1.5 h-3.5 bg-teal-600 rounded"></span>
                                  {section.sectionTitle}
                                </h3>
                                <span className="text-xs font-black bg-teal-50 border border-teal-100 text-teal-800 px-2.5 py-0.5 rounded-lg font-sans">
                                  পূর্ণমান: {section.sectionMarks}
                                </span>
                              </div>
                              {renderSimulatedQuestionsList()}
                            </div>
                          );
                        }

                        if (theme === "simple") {
                          return (
                            <div key={sIdx} className="space-y-4">
                              <div className="border-b border-slate-200 pb-1.5 flex justify-between items-center text-left">
                                <h3 className="text-sm font-extrabold text-slate-800 font-sans tracking-tight">
                                  {section.sectionTitle}
                                </h3>
                                <span className="text-xs font-bold font-sans text-slate-500">
                                  [মান: {section.sectionMarks}]
                                </span>
                              </div>
                              {renderSimulatedQuestionsList()}
                            </div>
                          );
                        }

                        // Default: formal theme
                        return (
                          <div key={sIdx} className="space-y-4">
                            <div className="flex justify-between items-center bg-slate-100 px-3 py-1.5 rounded print:bg-slate-200 print:rounded-none text-left font-sans">
                              <h3 className="text-sm font-bold text-slate-800">
                                {section.sectionTitle}
                              </h3>
                              <span className="text-xs font-bold text-slate-600">
                                [পূর্ণমান: <span className="font-mono">{section.sectionMarks}</span>]
                              </span>
                            </div>
                            {renderSimulatedQuestionsList()}
                          </div>
                        );
                      })}
                    </div>
                </div>

                {/* Compiled Answer Key in simulated sheet */}
                {pdfIncludeAnswerKey && (
                  <div className="mt-10 pt-6 border-t-2 border-dashed border-teal-200 font-sans text-left space-y-4">
                    <div className="flex items-center gap-2 border-b border-teal-100 pb-2">
                      <CheckSquare className="w-5 h-5 text-teal-600" />
                      <h3 className="text-sm font-extrabold text-slate-800 tracking-tight">উত্তরমালা ও সমাধান নির্দেশিকা (Answer Key & Solutions - শিক্ষক নির্দেশিকা)</h3>
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-1">
                      {paper.sections.map((sec, sIdx) => {
                        const mcqs = sec.questions.filter(q => q.options && q.options.length > 0);
                        const nonMcqs = sec.questions.filter(q => !q.options || q.options.length === 0);
                        
                        if (mcqs.length === 0 && nonMcqs.length === 0) return null;

                        return (
                          <div key={sIdx} className="space-y-3 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                            <h4 className="text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1.5 rounded-lg font-sans border border-slate-200/50">{sec.sectionTitle}</h4>
                            
                            {mcqs.length > 0 && (
                              <div className="space-y-1.5 pl-1.5">
                                <span className="text-[10px] text-slate-450 uppercase tracking-wider block font-black">বহুনির্বাচনী সঠিক উত্তরসমূহ (MCQ Correct Keys):</span>
                                <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                                  {mcqs.map((q) => (
                                    <div key={q.id} className="text-xs font-semibold">
                                      <span className="font-bold text-slate-400 font-sans">{formatQuestionNumber(q.number)} </span>
                                      <span className="font-extrabold text-teal-600 bg-teal-50 border border-teal-100 px-2 py-0.5 rounded font-sans">{q.answer || "ক"}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                            
                            {nonMcqs.length > 0 && (
                              <div className="space-y-2 pl-1.5 pt-1 border-t border-slate-200/40 mt-2">
                                <span className="text-[10px] text-slate-450 uppercase tracking-wider block font-black">সৃজনশীল/অন্যান্য সমাধান নির্দেশিকা (Answer Guides):</span>
                                {nonMcqs.map((q) => (
                                  <div key={q.id} className="text-xs leading-normal space-y-1">
                                    <div className="font-bold text-slate-755 font-sans">{formatQuestionNumber(q.number)} নং প্রশ্নের সমাধান:</div>
                                    <p className="text-slate-600 bg-white p-2 border border-slate-150 rounded-lg text-[11px] leading-relaxed italic">{q.answer || "আদর্শ সমাধান ও মূল্যায়ন নির্দেশিকা প্রশ্নপত্রের সাথে যুক্ত রয়েছে।"}</p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Simulated Footer */}
                {showFooter && (
                  <div className="mt-10 pt-3 border-t border-slate-200 text-center text-[8px] text-slate-400 font-sans flex justify-between items-center z-10 relative">
                    <span>১ ক্লিকে তৈরি প্রশ্নপত্র</span>
                    {pdfPageNumbering && <span className="font-mono">পৃষ্ঠা ১/১</span>}
                    <span>ইশকুল - ১ ক্লিকে প্রশ্ন তৈরির প্ল্যাটফর্ম</span>
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* AI Image Stimulus Modal (উদ্দীপক চিত্র প্রস্তুতকারক) */}
      {isImageModalOpen && selectedQuestionForImage && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200 print:hidden select-none">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-5 border-b border-slate-150 bg-slate-50 flex justify-between items-center text-left shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-teal-50 text-teal-700 rounded-xl">
                  <ImagePlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 font-sans">উদ্দীপক চিত্র প্রস্তুতকারক (AI Stimulus Creator)</h3>
                  <p className="text-[10px] text-slate-500 font-medium">প্রশ্নপত্রের জন্য প্রাসঙ্গিক উদ্দীপক ছবি বা ডায়াগ্রাম তৈরি করুন</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsImageModalOpen(false);
                  setSelectedQuestionForImage(null);
                  setGeneratedPreviewUrl(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-5 text-left flex-1 font-sans">
              {/* Question Context */}
              <div className="bg-slate-50/70 border border-slate-150 p-4 rounded-2xl space-y-2 text-sans">
                <span className="text-[9px] bg-teal-50 border border-teal-100 text-teal-700 px-2 py-0.5 rounded-full font-black uppercase tracking-wider font-sans">প্রশ্নের বিষয়বস্তু:</span>
                <p className="text-xs font-bold text-slate-800 leading-relaxed font-sans">{selectedQuestionForImage.question.text}</p>
              </div>

              {/* Prompt Input */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">ছবি তৈরির বিবরণ (Prompt - English Recommended):</label>
                <textarea
                  value={imagePrompt}
                  onChange={(e) => setImagePrompt(e.target.value)}
                  placeholder="Describe the scientific concept, diagram, map or line illustration you want to generate..."
                  rows={3}
                  className="w-full rounded-xl border border-slate-250 p-3 text-xs text-slate-800 shadow-3xs focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-all font-sans outline-none leading-relaxed"
                />
                <span className="block text-[10px] text-slate-500 leading-normal">
                  * Imagen 3 মডেল ইংরেজিতে লেখা বিবরণ সবচেয়ে ভালো বুঝতে পারে। উদ্দীপক হিসেবে পরিষ্কার কার্টুন, ডায়াগ্রাম, ডট-আর্ট বা স্কেচ ভালো কাজ করে।
                </span>
              </div>

              {/* Image Preview Window */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">ছবির প্রিভিউ (Preview):</label>
                <div className="w-full aspect-[4/3] bg-slate-50 border border-slate-200 rounded-2xl flex flex-col items-center justify-center overflow-hidden shadow-3xs relative">
                  {generatedPreviewUrl ? (
                    <img
                      src={generatedPreviewUrl}
                      alt="Generated Stimulus Preview"
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  ) : isGeneratingImage ? (
                    <div className="flex flex-col items-center gap-3">
                      <RefreshCw className="w-8 h-8 text-teal-600 animate-spin" />
                      <div className="text-center">
                        <span className="block text-xs font-black text-slate-800 animate-pulse">উদ্দীপক ছবি তৈরি হচ্ছে...</span>
                        <span className="block text-[10px] text-slate-500 mt-1">দয়া করে কয়েক সেকেন্ড অপেক্ষা করুন</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center p-6 space-y-2">
                      <Image className="w-10 h-10 text-slate-300 mx-auto" />
                      <div className="text-slate-400">
                        <span className="block text-xs font-bold">কোনো উদ্দীপক ছবি এখনও তৈরি করা হয়নি</span>
                        <span className="block text-[10px] mt-1">উপরের বাটন চেপে কৃত্রিম বুদ্ধিমত্তা দিয়ে ছবি প্রস্তুত করুন</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-150 flex justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsImageModalOpen(false);
                  setSelectedQuestionForImage(null);
                  setGeneratedPreviewUrl(null);
                }}
                className="px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-50 transition-colors shadow-3xs cursor-pointer"
              >
                বাতিল (Cancel)
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleGenerateStimulusImage}
                  disabled={isGeneratingImage || !imagePrompt}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-3xs transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isGeneratingImage ? "তৈরি হচ্ছে..." : "ছবি তৈরি করুন (AI Generate)"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveAttachedImage}
                  disabled={!generatedPreviewUrl || isGeneratingImage}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-3xs transition-all disabled:opacity-50 cursor-pointer"
                >
                  যুক্ত করুন (Apply to Paper)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
