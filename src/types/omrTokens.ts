export type OmrTemplateKind = "signature" | "general";
export type OmrOption = "ক" | "খ" | "গ" | "ঘ";

export interface OmrToken {
  id: string;
  title: string;
  template: OmrTemplateKind;
  totalQuestions: number;
  negativeMarking: number; // 0, 0.25, 0.5, 1
  answers: Record<number, OmrOption>;
  createdBy: string;
  createdAt: string; // ISO string
}

export const OMR_OPTIONS: OmrOption[] = ["ক", "খ", "গ", "ঘ"];
export const OMR_STORAGE_KEY = "ishkool_omr_tokens_v1";

export function toBnDigits(input: number | string): string {
  const map = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return String(input).replace(/\d/g, (d) => map[Number(d)] ?? d);
}

export function formatOmrTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  let hh = d.getHours();
  const min = String(d.getMinutes()).padStart(2, "0");
  const ampm = hh >= 12 ? "PM" : "AM";
  hh = hh % 12;
  if (hh === 0) hh = 12;
  return `${dd}-${mm}-${yyyy} ${String(hh).padStart(2, "0")}:${min} ${ampm}`;
}

export function countAnswered(token: OmrToken): number {
  let count = 0;
  for (let i = 1; i <= token.totalQuestions; i++) {
    if (token.answers[i]) count++;
  }
  return count;
}

export function isTokenComplete(token: OmrToken): boolean {
  return token.totalQuestions > 0 && countAnswered(token) >= token.totalQuestions;
}

export function loadOmrTokens(defaultCreator = "শিক্ষক"): OmrToken[] {
  try {
    const raw = localStorage.getItem(OMR_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }

  // Provide 1 clean starter token so teachers can test immediately
  const starterAnswers: Record<number, OmrOption> = {};
  const samplePattern: OmrOption[] = ["ক", "খ", "গ", "ঘ", "খ", "ক", "ঘ", "গ"];
  for (let i = 1; i <= 30; i++) {
    starterAnswers[i] = samplePattern[(i - 1) % samplePattern.length];
  }
  return [
    {
      id: "tok_annual_demo",
      title: "Annual Exam",
      template: "signature",
      totalQuestions: 30,
      negativeMarking: 0,
      answers: starterAnswers,
      createdBy: defaultCreator,
      createdAt: new Date().toISOString(),
    },
  ];
}

export function saveOmrTokens(tokens: OmrToken[]): void {
  try {
    localStorage.setItem(OMR_STORAGE_KEY, JSON.stringify(tokens));
  } catch {
    // ignore quota errors
  }
}
