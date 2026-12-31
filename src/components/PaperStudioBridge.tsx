import React, { useEffect, useMemo, useRef, useState } from "react";
import { QuestionPaper } from "../types";
import { WizardConfig } from "../types/paperSettings";
import { questionPaperToStudioData } from "../utils/studioAdapter";
import { DEMO_SCHOOL_NAME } from "../config/access";
import Step4PaperStudio from "./Step4PaperStudio";

interface PaperStudioBridgeProps {
  paper: QuestionPaper;
  schoolLogo?: string | null;
  defaultInstitute?: string;
  defaultAddress?: string;
  onBackToEditor: () => void;
  onUpdateSchoolInfo?: (name: string, address: string) => void;
  isSchoolNameLocked?: boolean;
}

export default function PaperStudioBridge({
  paper,
  schoolLogo,
  defaultInstitute,
  defaultAddress,
  onBackToEditor,
  onUpdateSchoolInfo,
  isSchoolNameLocked = false,
}: PaperStudioBridgeProps) {
  const effectiveDefaultInstitute = isSchoolNameLocked ? DEMO_SCHOOL_NAME : defaultInstitute;

  const converted = useMemo(
    () => questionPaperToStudioData(paper, effectiveDefaultInstitute, defaultAddress),
    [paper, effectiveDefaultInstitute, defaultAddress]
  );

  const [config, setConfig] = useState<WizardConfig>(() =>
    isSchoolNameLocked
      ? { ...converted.config, instituteName: DEMO_SCHOOL_NAME }
      : converted.config
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(converted.selectedIds);
  const configRef = useRef(config);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    setConfig((prev) => ({
      ...converted.config,
      instituteName: isSchoolNameLocked
        ? DEMO_SCHOOL_NAME
        : effectiveDefaultInstitute || converted.config.instituteName || prev.instituteName,
      instituteAddress: defaultAddress || converted.config.instituteAddress || prev.instituteAddress,
    }));
    setSelectedIds(converted.selectedIds);
  }, [converted, effectiveDefaultInstitute, defaultAddress, isSchoolNameLocked]);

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

  return (
    <Step4PaperStudio
      config={config}
      setConfig={handleSetConfig}
      allQuestions={converted.questions}
      selectedIds={selectedIds}
      setSelectedIds={setSelectedIds}
      onAddMoreQuestions={onBackToEditor}
      schoolLogo={schoolLogo}
      isSchoolNameLocked={isSchoolNameLocked}
    />
  );
}
