export interface SubQuestion {
  mark: string; // e.g., "ক", "খ", "গ", "ঘ" or "a", "b", "c", "d"
  text: string;
  marks: number;
}

export interface Question {
  id: string;
  number: string; // e.g., "১", "2"
  text: string;
  marks?: number;
  options?: string[]; // 4 options for MCQ
  answer?: string; // Ideal solution / answer key
  subQuestions?: SubQuestion[]; // sub-questions if CQ (Creative)
  image?: string; // AI-generated stimulus/Uddipok image
}

export interface PaperSection {
  sectionTitle: string; // e.g., "ক বিভাগ: বহুনির্বাচনী প্রশ্ন"
  sectionMarks: number;
  questions: Question[];
}

export interface QuestionPaper {
  id?: string;
  schoolName: string;
  examName: string;
  subject: string;
  classLevel: string;
  duration: string;
  totalMarks: number;
  instructions: string[];
  sections: PaperSection[];
  schoolAddress?: string;
  logoAlignment?: "left" | "center" | "right";
  schoolNameFontStyle?: "serif" | "sans" | "mono" | "italic";
  academicYearPlacement?: "left" | "right" | "top" | "none";
  fontFamily?: "sutonnymj" | "custom" | "serif" | "sans" | "mono" | "default";
}

export interface DifficultyBreakdown {
  easy: number;
  medium: number;
  hard: number;
}

export interface GeneratorParams {
  schoolName: string;
  schoolAddress?: string;
  examName: string;
  subject: string;
  classLevel: string;
  duration: string;
  totalMarks: number;
  language: "Bangla" | "English";
  difficulty: "Easy" | "Medium" | "Hard";
  difficultyBreakdown?: DifficultyBreakdown;
  questionTypes: string[]; // "mcq", "cq", "short", "broad", "fillIn", "trueFalse"
  topics: string;
  customInstructions: string;
  logoAlignment?: "left" | "center" | "right";
  schoolNameFontStyle?: "serif" | "sans" | "mono" | "italic";
  academicYearPlacement?: "left" | "right" | "top" | "none";
  fontFamily?: "sutonnymj" | "custom" | "serif" | "sans" | "mono" | "default";
  numberOfMCQ?: number;
  numberOfCQ?: number;
}

export interface SchoolProfile {
  schoolName: string;
  schoolAddress: string;
  teacherName: string;
}
