export interface ExtractedQuestion {
  className: string;
  subject: string;
  chapter: string;
  type: "MCQ" | "CQ" | "SHORT";
  nature: "গাণিতিক" | "তত্ত্বীয়";
  sourceTag: string;
  stem: string;
  optA: string;
  optB: string;
  optC: string;
  optD: string;
  correctIndex: string; // "ক" | "খ" | "গ" | "ঘ"
  explanation: string;
  cqParts?: {
    k: string;
    kh: string;
    g: string;
    gh: string;
  };
  cqAnswers?: {
    k?: string;
    kh?: string;
    g?: string;
    gh?: string;
  };
}

export function parsePlainTextQuestions(
  rawText: string,
  defaults: { className: string; subject: string; chapter: string; sourceTag: string }
): ExtractedQuestion[] {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  // প্রশ্নের নম্বর দিয়ে ব্লক আলাদা করা (যেমন: ১., 1., ০১।, Q1., প্রশ্ন ১:)
  const blocks = normalized
    .split(/\n(?=(?:[০-৯0-9]+[.)।]|প্রশ্ন\s*[০-৯0-9]+[:.]))/g)
    .map((b) => b.trim())
    .filter(Boolean);

  const results: ExtractedQuestion[] = [];

  for (const block of blocks) {
    // উত্তর ও ব্যাখ্যা আলাদা করা
    let answer = "ক";
    const ansMatch = block.match(/(?:উত্তর|সঠিক উত্তর|Ans|Answer)\s*[:ঃ-]\s*\(?([কখগঘABCDa-d])\)?/i);
    if (ansMatch) {
      const map: Record<string, string> = {
        A: "ক",
        B: "খ",
        C: "গ",
        D: "ঘ",
        a: "ক",
        b: "খ",
        c: "গ",
        d: "ঘ",
      };
      answer = map[ansMatch[1]] || ansMatch[1];
    }

    let explanation = "";
    const expMatch = block.match(/(?:ব্যাখ্যা|Explanation)\s*[:ঃ-]\s*([\s\S]+)$/i);
    if (expMatch) {
      explanation = expMatch[1].trim();
    }

    // উত্তর ও ব্যাখ্যার লাইন বাদ দিয়ে মূল প্রশ্ন + অপশন অংশ নেওয়া
    const bodyOnly = block
      .replace(/(?:উত্তর|সঠিক উত্তর|Ans|Answer)\s*[:ঃ-][\s\S]*/i, "")
      .replace(/(?:ব্যাখ্যা|Explanation)\s*[:ঃ-][\s\S]*/i, "")
      .trim();

    // ক, খ, গ, ঘ অপশন খোঁজা — (ক) বা ক) বা ক. ফরম্যাটে
    const optRegex =
      /(?:\(ক\)|ক[.)]|(?:\(A\)|A[.)]))\s*([\s\S]*?)(?=(?:\(খ\)|খ[.)]|\(B\)|B[.)]))[\s\S]*?(?:\(খ\)|খ[.)]|\(B\)|B[.)])\s*([\s\S]*?)(?=(?:\(গ\)|গ[.)]|\(C\)|C[.)]))[\s\S]*?(?:\(গ\)|গ[.)]|\(C\)|C[.)])\s*([\s\S]*?)(?=(?:\(ঘ\)|ঘ[.)]|\(D\)|D[.)]))[\s\S]*?(?:\(ঘ\)|ঘ[.)]|\(D\)|D[.)])\s*([\s\S]*)$/i;

    const optMatch = bodyOnly.match(optRegex);

    let stem = bodyOnly
      .replace(/^(?:[০-৯0-9]+[.)।]|প্রশ্ন\s*[০-৯0-9]+[:.])\s*/, "")
      .trim();
    let optA = "";
    let optB = "";
    let optC = "";
    let optD = "";

    if (optMatch) {
      const firstOptIndex = bodyOnly.search(/(?:\(ক\)|ক[.)]|\(A\)|A[.)])/i);
      stem = bodyOnly
        .slice(0, firstOptIndex)
        .replace(/^(?:[০-৯0-9]+[.)।]|প্রশ্ন\s*[০-৯0-9]+[:.])\s*/, "")
        .trim();
      optA = optMatch[1].trim();
      optB = optMatch[2].trim();
      optC = optMatch[3].trim();
      optD = optMatch[4].trim();
    }

    if (stem) {
      results.push({
        className: defaults.className,
        subject: defaults.subject,
        chapter: defaults.chapter,
        type: optA ? "MCQ" : "CQ",
        nature: /[\$=\\]|m\/s|kg|cm/.test(stem) ? "গাণিতিক" : "তত্ত্বীয়",
        sourceTag: defaults.sourceTag,
        stem,
        optA,
        optB,
        optC,
        optD,
        correctIndex: answer,
        explanation,
      });
    }
  }

  return results;
}
