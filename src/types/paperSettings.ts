export type SelectedQuestionType =
  | "বহুনির্বাচনী"
  | "সৃজনশীল"
  | "সংক্ষিপ্ত"
  | "সংক্ষিপ্ত + সৃজনশীল"
  | "সমন্বিত প্রশ্ন";

export interface WizardConfig {
  examName: string;
  className: string;
  group?: string;
  subject: string;
  chapters: string[];
  questionType: SelectedQuestionType;
  shortCount: number;
  shortMark: number;
  cqCount: number;
  cqMark: number;
  mcqCount: number;
  mcqMark: number;
  targetCount: number;
  duration: string;
  fullMarks: number;
  instituteName: string;
  instituteAddress: string;
}

export const GROUP_OPTIONS = [
  "বিজ্ঞান বিভাগ",
  "মানবিক বিভাগ",
  "ব্যবসায় শিক্ষা বিভাগ",
] as const;

export function requiresGroupSelection(className: string): boolean {
  const normalized = (className || "").trim();
  return (
    normalized.includes("নবম") ||
    normalized.includes("দশম") ||
    normalized.includes("একাদশ") ||
    normalized.includes("দ্বাদশ") ||
    normalized.toUpperCase().includes("SSC") ||
    normalized.toUpperCase().includes("HSC")
  );
}

export function getAllowedQuestionKinds(
  questionType: SelectedQuestionType
): ("বহুনির্বাচনী" | "সৃজনশীল" | "সংক্ষিপ্ত")[] {
  if (questionType === "বহুনির্বাচনী") return ["বহুনির্বাচনী"];
  if (questionType === "সৃজনশীল") return ["সৃজনশীল"];
  if (questionType === "সংক্ষিপ্ত") return ["সংক্ষিপ্ত"];
  if (questionType === "সংক্ষিপ্ত + সৃজনশীল") return ["সংক্ষিপ্ত", "সৃজনশীল"];
  return ["বহুনির্বাচনী", "সৃজনশীল", "সংক্ষিপ্ত"];
}

export function calcConfiguredTotalMarks(config: WizardConfig): number {
  const allowed = getAllowedQuestionKinds(config.questionType);
  let total = 0;
  if (allowed.includes("সংক্ষিপ্ত")) {
    total += (config.shortCount || 0) * (config.shortMark || 0);
  }
  if (allowed.includes("সৃজনশীল")) {
    total += (config.cqCount || 0) * (config.cqMark || 0);
  }
  if (allowed.includes("বহুনির্বাচনী")) {
    total += (config.mcqCount || 0) * (config.mcqMark || 0);
  }
  return total;
}

export function calcConfiguredTotalCount(config: WizardConfig): number {
  const allowed = getAllowedQuestionKinds(config.questionType);
  let total = 0;
  if (allowed.includes("সংক্ষিপ্ত")) total += config.shortCount || 0;
  if (allowed.includes("সৃজনশীল")) total += config.cqCount || 0;
  if (allowed.includes("বহুনির্বাচনী")) total += config.mcqCount || 0;
  return total;
}

export interface PaperInspectorSettings {
  // প্রশ্নের সংযুক্তি
  showAnswerSheet: boolean;
  attachOMR: boolean;
  highlightImportant: boolean;
  highlightColor: string;
  showQuestionInfo: boolean;
  infoColor: string;
  showStudentInfo: boolean;
  showSubjectCode: boolean;
  subjectCode: string;
  showMarksBox: boolean;

  // প্রশ্নের মেটাডাটা (হেডার)
  headerFontSize: number;
  headerBold: boolean;
  showClassName: boolean;
  showSubjectName: boolean;
  showChapterName: boolean;
  showSetCode: boolean;
  setCode: string;
  showProgramName: boolean;
  showInstructions: boolean;
  instructionsText: string;

  // ডকুমেন্ট কাস্টমাইজেশন
  editingMode: boolean;
  textAlign: "left" | "center" | "right" | "justify";
  pageViewMode: boolean;
  paperSize: "A4" | "Letter" | "Legal" | "A5";
  pageMarginMm: number;
  showPageNumber: boolean;
  optionStyle: "circle" | "paren" | "dot" | "rparen";
  optionLayout: "Auto" | "compact" | "1x4" | "2x2" | "4x1";
  fontFamily:
    | "SolaimanLipi"
    | "Kalpurush"
    | "Nikosh"
    | "Noto Sans Bengali"
    | "Hind Siliguri"
    | "Noto Serif Bengali"
    | "Plus Jakarta Sans"
    | "SutonnyMJ"
    | "Custom";
  fontSize: number;
  fontWeight: "normal" | "medium" | "semibold" | "bold";
  letterSpacing: number;
  columns: 1 | 2 | 3;
  shortColumns: 1 | 2;
  columnDivider: boolean;
  questionGap: number;
  optionGap: number;
  sectionGap: number;
  lineHeight: number;
  columnGap: number;

  // সহায়ক টুলস
  copiesPerPage: 1 | 2 | 3;
  differentSetPerCopy: boolean;
  detectDuplicates: boolean;
  sheetMode: boolean;

  // ব্র্যান্ডিং
  showLogo: boolean;
  showHeader: boolean;
  showFooter: boolean;
  showWatermark: boolean;
  watermarkType: "text" | "logo" | "both";
  watermarkText: string;
  watermarkOpacity: number;
  watermarkSize: number;
  watermarkAngle: number;
  watermarkColor: string;
  watermarkRepeat: boolean;
}

export const DEFAULT_INSPECTOR_SETTINGS: PaperInspectorSettings = {
  showAnswerSheet: false,
  attachOMR: false,
  highlightImportant: false,
  highlightColor: "#fef3c7",
  showQuestionInfo: false,
  infoColor: "#64748b",
  showStudentInfo: false,
  showSubjectCode: false,
  subjectCode: "১০১",
  showMarksBox: false,

  headerFontSize: 18,
  headerBold: true,
  showClassName: true,
  showSubjectName: true,
  showChapterName: false,
  showSetCode: true,
  setCode: "ক",
  showProgramName: false,
  showInstructions: true,
  instructionsText: "প্রশ্নপত্রে কোনো প্রকার দাগ/চিহ্ন দেয়া যাবেনা।",

  editingMode: false,
  textAlign: "justify",
  pageViewMode: true,
  paperSize: "A4",
  pageMarginMm: 10,
  showPageNumber: false,
  optionStyle: "paren",
  optionLayout: "Auto",
  fontFamily: "SolaimanLipi",
  fontSize: 11.5,
  fontWeight: "normal",
  letterSpacing: 0,
  columns: 1,
  shortColumns: 1,
  columnDivider: true,
  questionGap: 6,
  optionGap: 2,
  sectionGap: 10,
  lineHeight: 1.35,
  columnGap: 22,

  copiesPerPage: 1,
  differentSetPerCopy: false,
  detectDuplicates: false,
  sheetMode: false,

  showLogo: false,
  showHeader: true,
  showFooter: false,
  showWatermark: false,
  watermarkType: "text",
  watermarkText: "",
  watermarkOpacity: 8,
  watermarkSize: 56,
  watermarkAngle: -35,
  watermarkColor: "#0f172a",
  watermarkRepeat: false,
};
