import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { WizardConfig } from "../types/paperSettings";
import {
  BANK_QUESTIONS,
  BankQuestion,
  enrichQuestionClassification,
  extractDistinctYears,
  isSchoolCollegeSource,
  normalizeBnText,
} from "../data/banglaQuestions";
import { DEMO_SCHOOL_NAME } from "../config/access";
import Step1WizardModal, { StudioUserPlan } from "./Step1WizardModal";
import Step3QuestionPicker from "./Step3QuestionPicker";
import Step4PaperStudio from "./Step4PaperStudio";

interface ApiQuestionRow {
  id: string;
  className: string;
  subject: string;
  chapter: string;
  type: "MCQ" | "CQ" | "SHORT";
  sourceTag?: string | null;
  stem: string;
  options?: string[] | null;
  correctAns?: number | null;
  cqParts?: { k: string; kh: string; g: string; gh: string } | null;
  cqAnswers?: { k?: string; kh?: string; g?: string; gh?: string } | null;
  explanation?: string | null;
}

interface QuestionStudioFlowProps {
  defaultInstitute?: string;
  defaultAddress?: string;
  schoolLogo?: string | null;
  onUpdateSchoolInfo?: (name: string, address: string) => void;
  isSchoolNameLocked?: boolean;
  userPlan?: StudioUserPlan;
  onOpenPricing?: () => void;
}

type StudioPhase = "wizard" | "picker" | "editor";

const PHASE_ORDER: Record<StudioPhase, number> = {
  wizard: 0,
  picker: 1,
  editor: 2,
};

const FALLBACK_INSTITUTE = "ইশকুল আদর্শ উচ্চ বিদ্যালয়";
const FALLBACK_ADDRESS = "জগন্নাথপুর, সুনামগঞ্জ, সিলেট";

const tabPanelVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 28 : -28,
    y: 6,
  }),
  center: {
    opacity: 1,
    x: 0,
    y: 0,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -28 : 28,
    y: -6,
  }),
};

export default function QuestionStudioFlow({
  defaultInstitute,
  defaultAddress,
  schoolLogo,
  onUpdateSchoolInfo,
  isSchoolNameLocked = false,
  userPlan = "FREE",
  onOpenPricing,
}: QuestionStudioFlowProps) {
  const [phase, setPhase] = useState<StudioPhase>("wizard");
  const [direction, setDirection] = useState<number>(1);
  const [dbQuestions, setDbQuestions] = useState<BankQuestion[]>([]);

  const goToPhase = (nextPhase: StudioPhase) => {
    if (nextPhase === phase) return;
    setDirection(PHASE_ORDER[nextPhase] >= PHASE_ORDER[phase] ? 1 : -1);
    setPhase(nextPhase);
  };

  const resolvedInstitute = isSchoolNameLocked
    ? DEMO_SCHOOL_NAME
    : defaultInstitute || FALLBACK_INSTITUTE;

  const [config, setConfig] = useState<WizardConfig>({
    examName: "বার্ষিক পরীক্ষা",
    className: "নবম",
    group: "",
    subject: "বাংলা ১ম পত্র",
    chapters: ["গদ্য ১ - প্রত্যুপকার"],
    questionType: "বহুনির্বাচনী",
    shortCount: 15,
    shortMark: 2,
    cqCount: 8,
    cqMark: 10,
    mcqCount: 30,
    mcqMark: 1,
    targetCount: 30,
    duration: "৪০ মিনিট",
    fullMarks: 30,
    instituteName: resolvedInstitute,
    instituteAddress: defaultAddress || FALLBACK_ADDRESS,
  });

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const configRef = useRef(config);
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    setConfig((prev) => {
      const nextName = isSchoolNameLocked
        ? DEMO_SCHOOL_NAME
        : defaultInstitute || prev.instituteName;
      const nextAddress = defaultAddress || prev.instituteAddress;
      if (nextName === prev.instituteName && nextAddress === prev.instituteAddress) {
        return prev;
      }
      return {
        ...prev,
        instituteName: nextName,
        instituteAddress: nextAddress,
      };
    });
  }, [defaultInstitute, defaultAddress, isSchoolNameLocked]);

  const handleSetConfig: React.Dispatch<React.SetStateAction<WizardConfig>> = (updater) => {
    const prev = configRef.current;
    const rawNext = typeof updater === "function" ? updater(prev) : updater;
    const next: WizardConfig = isSchoolNameLocked
      ? { ...rawNext, instituteName: DEMO_SCHOOL_NAME }
      : rawNext;
    configRef.current = next;
    setConfig(next);
    if (
      onUpdateSchoolInfo &&
      ((!isSchoolNameLocked && next.instituteName !== prev.instituteName) ||
        next.instituteAddress !== prev.instituteAddress)
    ) {
      onUpdateSchoolInfo(next.instituteName, next.instituteAddress);
    }
  };

  // PostgreSQL প্রশ্নব্যাংক থেকে লাইভ প্রশ্ন লোড করে স্টুডিওতে যুক্ত করা
  useEffect(() => {
    let active = true;
    fetch("/api/questions")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.questions || !Array.isArray(data.questions)) return;
        const mapped: BankQuestion[] = (data.questions as ApiQuestionRow[]).map((q) => {
          const sourceTag = (q.sourceTag || "").trim();
          const years = extractDistinctYears(sourceTag);
          const boardMatch = sourceTag
            .replace(/[০-৯0-9]{4}/g, "")
            .replace(/[,\s]+/g, " ")
            .trim();
          const kind: BankQuestion["kind"] =
            q.type === "CQ" ? "সৃজনশীল" : q.type === "SHORT" ? "সংক্ষিপ্ত" : "বহুনির্বাচনী";
          const initialTags: BankQuestion["tags"] = [];
          if (isSchoolCollegeSource(sourceTag)) {
            initialTags.push("নির্বাচনী প্রশ্ন");
          } else if (!sourceTag) {
            initialTags.push("অনুশীলনী");
          }
          return {
            id: q.id,
            className: q.className,
            subject: q.subject,
            chapter: q.chapter,
            kind,
            board: boardMatch || undefined,
            year: years[years.length - 1],
            years: years.length > 0 ? years : undefined,
            sourceTagRaw: sourceTag || undefined,
            source: "mine",
            tags: initialTags,
            stem: q.stem,
            options: Array.isArray(q.options) ? q.options : undefined,
            correctIndex: typeof q.correctAns === "number" ? q.correctAns : undefined,
            cqParts: q.cqParts || undefined,
            cqAnswers: q.cqAnswers || undefined,
            explanation: q.explanation || undefined,
          };
        });
        setDbQuestions(mapped);
      })
      .catch(() => {
        // fallback gracefully to built-in BANK_QUESTIONS
      });
    return () => {
      active = false;
    };
  }, []);

  const allQuestions = useMemo(() => {
    const seen = new Set<string>();
    const combined: BankQuestion[] = [];
    for (const q of [...BANK_QUESTIONS, ...dbQuestions]) {
      if (!seen.has(q.id)) {
        seen.add(q.id);
        combined.push(q);
      }
    }
    return enrichQuestionClassification(combined);
  }, [dbQuestions]);

  // Strict Subject / Chapter / Type Lock: ফিল্টার বদলালে আগের নির্বাচিত প্রশ্ন রিসেট হবে (স্বয়ংক্রিয়ভাবে সব সিলেক্ট হবে না)
  const filterKey = useMemo(() => {
    return `${normalizeBnText(config.className)}|${normalizeBnText(config.subject)}|${config.chapters
      .map(normalizeBnText)
      .sort()
      .join(",")}|${config.questionType}`;
  }, [config.className, config.subject, config.chapters, config.questionType]);

  const lastFilterKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (lastFilterKeyRef.current === filterKey) return;
    lastFilterKeyRef.current = filterKey;
    setSelectedIds([]);
  }, [filterKey]);

  const steps: ReadonlyArray<{ id: StudioPhase; label: string }> = [
    { id: "wizard", label: "১. সেটআপ ও বিষয়" },
    { id: "picker", label: "২. প্রশ্ন বাছাই ও ফিল্টার" },
    { id: "editor", label: "৩. কাস্টমাইজ ও প্রিন্ট" },
  ];

  return (
    <div className="space-y-4 font-sans overflow-x-clip">
      {/* স্টেপ প্রগ্রেস বার — মসৃণ স্লাইডিং অ্যাক্টিভ ট্যাব অ্যানিমেশনসহ */}
      <div className="flex justify-center print:hidden">
        <div
          role="tablist"
          aria-label="প্রশ্ন স্টুডিও ধাপসমূহ"
          className="inline-flex flex-wrap justify-center gap-1 p-1 sm:p-1.5 rounded-2xl border border-slate-200 bg-white shadow-sm text-[11px] sm:text-xs font-bold relative max-w-full"
        >
          {steps.map((st) => {
            const isActive = phase === st.id;
            const isCompleted = PHASE_ORDER[st.id] < PHASE_ORDER[phase];
            return (
              <button
                key={st.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => goToPhase(st.id)}
                className={`relative px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl transition-colors duration-200 cursor-pointer flex items-center gap-1 sm:gap-1.5 ${
                  isActive
                    ? "text-white"
                    : isCompleted
                    ? "text-teal-700 hover:bg-teal-50/70"
                    : "text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="studio-step-indicator"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 shadow-xs"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {isCompleted && !isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                  )}
                  <span>{st.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* মসৃণ দিক-নির্ভরশীল ট্রানজিশনসহ ট্যাব কন্টেন্ট */}
      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={phase}
          custom={direction}
          variants={tabPanelVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          {phase === "wizard" && (
            <Step1WizardModal
              config={config}
              setConfig={handleSetConfig}
              onProceedToPicker={() => goToPhase("picker")}
              schoolLogo={schoolLogo}
              allQuestions={allQuestions}
              isSchoolNameLocked={isSchoolNameLocked}
              userPlan={userPlan}
              onOpenPricing={onOpenPricing}
            />
          )}

          {phase === "picker" && (
            <Step3QuestionPicker
              config={config}
              allQuestions={allQuestions}
              selectedIds={selectedIds}
              setSelectedIds={setSelectedIds}
              onGoToEditor={() => goToPhase("editor")}
            />
          )}

          {phase === "editor" && (
            <Step4PaperStudio
              config={config}
              setConfig={handleSetConfig}
              allQuestions={allQuestions}
              selectedIds={selectedIds}
              setSelectedIds={setSelectedIds}
              onAddMoreQuestions={() => goToPhase("picker")}
              schoolLogo={schoolLogo}
              isSchoolNameLocked={isSchoolNameLocked}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
