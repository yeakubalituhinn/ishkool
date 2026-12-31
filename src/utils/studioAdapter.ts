import { QuestionPaper } from "../types";
import { BankQuestion } from "../data/banglaQuestions";
import { WizardConfig } from "../types/paperSettings";

export interface BuilderQuestionInput {
  id: string;
  className: string;
  subject: string;
  chapter: string;
  type: "MCQ" | "CQ";
  sourceTag?: string | null;
  stem: string;
  options?: string[] | null;
  correctAns?: number | null;
  cqParts?: { k: string; kh: string; g: string; gh: string } | null;
  cqAnswers?: { k?: string; kh?: string; g?: string; gh?: string } | null;
  explanation?: string | null;
}

const BANGLA_LETTER_MAP = ["ক", "খ", "গ", "ঘ"];

function detectCorrectIndex(answer: string | undefined, options: string[] | undefined): number | undefined {
  if (!answer || !options || options.length === 0) return undefined;
  const trimmed = answer.trim();

  // Exact option text match
  const exactIdx = options.findIndex((o) => o.trim() === trimmed);
  if (exactIdx !== -1) return exactIdx;

  // Match Bengali letter prefix e.g. "(ক)", "ক", "খ."
  for (let i = 0; i < BANGLA_LETTER_MAP.length; i++) {
    const ch = BANGLA_LETTER_MAP[i];
    if (
      trimmed === ch ||
      trimmed.startsWith(`(${ch})`) ||
      trimmed.startsWith(`${ch})`) ||
      trimmed.startsWith(`${ch}.`) ||
      trimmed.startsWith(`${ch} `)
    ) {
      return i;
    }
  }

  // Partial containment fallback
  const containedIdx = options.findIndex(
    (o) => o.trim().length > 0 && (trimmed.includes(o.trim()) || o.trim().includes(trimmed))
  );
  return containedIdx !== -1 ? containedIdx : undefined;
}

export function questionPaperToStudioData(
  paper: QuestionPaper,
  fallbackName = "ইশকুল আদর্শ উচ্চ বিদ্যালয়",
  fallbackAddress = "জগন্নাথপুর, সুনামগঞ্জ, সিলেট"
): { config: WizardConfig; questions: BankQuestion[]; selectedIds: string[] } {
  const questions: BankQuestion[] = [];
  const selectedIds: string[] = [];

  paper.sections.forEach((sec, secIdx) => {
    const secTitle = sec.sectionTitle || "";
    const isCQSection =
      secTitle.includes("সৃজনশীল") || secTitle.toUpperCase().includes("CQ");
    const isShortSection =
      secTitle.includes("সংক্ষিপ্ত") || secTitle.toLowerCase().includes("short");

    sec.questions.forEach((q, qIdx) => {
      const id = q.id || `paper-q-${secIdx}-${qIdx}`;
      const hasOptions = Array.isArray(q.options) && q.options.length > 0;
      const hasSubQs = Array.isArray(q.subQuestions) && q.subQuestions.length > 0;

      let kind: BankQuestion["kind"] = "বহুনির্বাচনী";
      if (hasSubQs || (isCQSection && !hasOptions)) kind = "সৃজনশীল";
      else if (isShortSection && !hasOptions) kind = "সংক্ষিপ্ত";
      else if (!hasOptions) kind = "সংক্ষিপ্ত";

      const cqParts = hasSubQs
        ? {
            k: q.subQuestions?.[0]?.text || "",
            kh: q.subQuestions?.[1]?.text || "",
            g: q.subQuestions?.[2]?.text || "",
            gh: q.subQuestions?.[3]?.text || "",
          }
        : undefined;

      questions.push({
        id,
        className: paper.classLevel || "নবম",
        subject: paper.subject || "বাংলা",
        chapter: secTitle || "নির্বাচিত অধ্যায়",
        kind,
        source: "mine",
        tags: [],
        stem: q.text,
        options: hasOptions ? q.options : undefined,
        correctIndex: hasOptions ? detectCorrectIndex(q.answer, q.options) : undefined,
        cqParts,
        explanation: !hasOptions && q.answer ? q.answer : undefined,
      });
      selectedIds.push(id);
    });
  });

  const mcqCount = questions.filter((q) => q.kind === "বহুনির্বাচনী").length;
  const cqCount = questions.filter((q) => q.kind === "সৃজনশীল").length;
  const shortCount = questions.filter((q) => q.kind === "সংক্ষিপ্ত").length;
  const questionType: WizardConfig["questionType"] =
    mcqCount > 0 && (cqCount > 0 || shortCount > 0)
      ? "সমন্বিত প্রশ্ন"
      : shortCount > 0 && cqCount > 0
      ? "সংক্ষিপ্ত + সৃজনশীল"
      : shortCount > 0
      ? "সংক্ষিপ্ত"
      : cqCount > 0
      ? "সৃজনশীল"
      : "বহুনির্বাচনী";

  const config: WizardConfig = {
    examName: paper.examName || "বার্ষিক পরীক্ষা - ২০২৬",
    className: paper.classLevel || "নবম",
    subject: paper.subject || "বাংলা",
    chapters: paper.sections.map((s) => s.sectionTitle).filter(Boolean),
    questionType,
    shortCount,
    shortMark: 2,
    cqCount,
    cqMark: 10,
    mcqCount,
    mcqMark: 1,
    targetCount: questions.length,
    duration: paper.duration || "৪০ মিনিট",
    fullMarks: paper.totalMarks || shortCount * 2 + cqCount * 10 + mcqCount,
    instituteName: paper.schoolName || fallbackName,
    instituteAddress: paper.schoolAddress || fallbackAddress,
  };

  return { config, questions, selectedIds };
}

export function builderQuestionsToBank(rows: BuilderQuestionInput[]): BankQuestion[] {
  return rows.map((q) => {
    const sourceTag = q.sourceTag || "";
    const boardMatch = sourceTag.split(" ").slice(0, 2).join(" ");
    const yearMatch = sourceTag.match(/[০-৯]{4}|[0-9]{4}/)?.[0];
    return {
      id: q.id,
      className: q.className,
      subject: q.subject,
      chapter: q.chapter,
      kind: q.type === "CQ" ? "সৃজনশীল" : "বহুনির্বাচনী",
      board: boardMatch || undefined,
      year: yearMatch || undefined,
      source: "mine",
      tags: sourceTag ? ["রিপিটেড বোর্ড প্রশ্ন"] : ["অনুশীলনী"],
      stem: q.stem,
      options: Array.isArray(q.options) ? q.options : undefined,
      correctIndex: typeof q.correctAns === "number" ? q.correctAns : undefined,
      cqParts: q.cqParts || undefined,
      cqAnswers: q.cqAnswers || undefined,
      explanation: q.explanation || undefined,
    };
  });
}
