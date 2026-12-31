import { BANGLA_LETTERS, toBanglaNum } from "../data/banglaQuestions";
import { BuilderQuestionInput } from "./studioAdapter";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface PrintHtmlOptions {
  schoolName: string;
  schoolAddress: string;
  examTitle: string;
  className: string;
  subject: string;
  setCode?: string;
  duration?: string;
  fullMarks?: number;
  questions: BuilderQuestionInput[];
  watermark?: {
    enabled: boolean;
    text?: string;
    opacity?: number;
    angle?: number;
    fontSize?: number;
    color?: string;
    repeat?: boolean;
  };
  paperSize?: "A4" | "Letter" | "Legal" | "A5";
  pageMarginMm?: number;
  fontSize?: number;
  lineHeight?: number;
  questionGap?: number;
}

function safeHexColor(color: string | undefined, fallback = "#0f172a"): string {
  if (!color) return fallback;
  return /^#[0-9a-fA-F]{6}$/.test(color.trim()) ? color.trim() : fallback;
}

export function downloadBoardPrintHtml(opts: PrintHtmlOptions): void {
  const {
    schoolName,
    schoolAddress,
    examTitle,
    className,
    subject,
    setCode = "ক",
    duration = "৪০ মিনিট",
    fullMarks,
    questions,
    watermark,
    paperSize = "A4",
    pageMarginMm = 10,
    fontSize = 12.5,
    lineHeight = 1.4,
    questionGap = 6,
  } = opts;

  const wmEnabled = watermark ? watermark.enabled : true;
  const wmText = (watermark?.text || "").trim() || schoolName || "ishkool.ai.studio";
  const wmOpacity = Math.max(0.02, Math.min(0.4, (watermark?.opacity ?? 6) / 100));
  const wmAngle = Math.max(-75, Math.min(75, watermark?.angle ?? -32));
  const wmFontSize = Math.max(20, Math.min(120, watermark?.fontSize ?? 46));
  const wmColor = safeHexColor(watermark?.color, "#0d9488");
  const wmRepeat = Boolean(watermark?.repeat);
  const wmHtml = !wmEnabled
    ? ""
    : wmRepeat
    ? `<div class="watermark-grid">${Array.from({ length: 12 })
        .map(() => `<div class="watermark-tile">${escapeHtml(wmText)}</div>`)
        .join("")}</div>`
    : `<div class="watermark">${escapeHtml(wmText)}</div>`;

  const mcqs = questions.filter((q) => q.type === "MCQ");
  const cqs = questions.filter((q) => q.type === "CQ");
  const totalMarks = fullMarks ?? mcqs.length + cqs.length * 10;

  const mcqHtml = mcqs
    .map((q, idx) => {
      const optionsHtml = (q.options || [])
        .slice(0, 4)
        .map(
          (opt, i) =>
            `<div>(${BANGLA_LETTERS[i]}) ${escapeHtml(opt || "")}</div>`
        )
        .join("");
      return `<div class="question-item">
        <div class="q-title">${toBanglaNum(idx + 1)}। ${escapeHtml(q.stem)}</div>
        <div class="options-grid">${optionsHtml}</div>
      </div>`;
    })
    .join("\n");

  const cqHtml = cqs
    .map((q, idx) => {
      const parts = q.cqParts;
      return `<div class="cq-item">
        <div class="q-title">${toBanglaNum(idx + 1)}। ${escapeHtml(q.stem)}</div>
        ${
          parts
            ? `<div class="cq-parts">
                <div><strong>ক)</strong> ${escapeHtml(parts.k)}</div>
                <div><strong>খ)</strong> ${escapeHtml(parts.kh)}</div>
                <div><strong>গ)</strong> ${escapeHtml(parts.g)}</div>
                <div><strong>ঘ)</strong> ${escapeHtml(parts.gh)}</div>
              </div>`
            : ""
        }
      </div>`;
    })
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(examTitle)} - ${escapeHtml(subject)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js"
    onload="renderMathInElement(document.body, { delimiters: [{left: '$$', right: '$$', display: true}, {left: '$', right: '$', display: false}] });">
  </script>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: 'Noto Sans Bengali', sans-serif;
      font-size: ${Math.max(9, Math.min(22, fontSize))}px;
      line-height: ${Math.max(1.05, Math.min(2, lineHeight))};
      color: #111;
      margin: 0;
      padding: 20px;
      background: #f1f5f9;
    }
    .paper-sheet {
      width: ${paperSize === "A5" ? "148mm" : paperSize === "Letter" || paperSize === "Legal" ? "215.9mm" : "210mm"};
      min-height: ${paperSize === "A5" ? "210mm" : paperSize === "Letter" ? "279.4mm" : paperSize === "Legal" ? "355.6mm" : "297mm"};
      margin: auto;
      background: #fff;
      padding: ${Math.max(4, Math.min(24, pageMarginMm))}mm;
      position: relative;
      box-shadow: 0 4px 20px rgba(0,0,0,0.08);
    }
    .watermark {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(${wmAngle}deg);
      font-size: ${wmFontSize}px;
      font-weight: 700;
      color: ${wmColor};
      opacity: ${wmOpacity};
      pointer-events: none;
      z-index: 0;
      white-space: nowrap;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .watermark-grid {
      position: fixed;
      inset: 0;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      place-items: center;
      padding: 24px;
      gap: 48px 16px;
      pointer-events: none;
      z-index: 0;
      overflow: hidden;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .watermark-tile {
      transform: rotate(${wmAngle}deg);
      font-size: ${Math.round(wmFontSize * 0.45)}px;
      font-weight: 700;
      color: ${wmColor};
      opacity: ${wmOpacity};
      white-space: nowrap;
    }
    .paper-header {
      text-align: center;
      border-bottom: 1.5px solid #111;
      padding-bottom: 8px;
      margin-bottom: 12px;
      position: relative;
      z-index: 1;
    }
    .set-box {
      position: absolute;
      right: 0;
      top: 4px;
      font-size: 12px;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .set-code {
      display: inline-block;
      min-width: 24px;
      padding: 2px 6px;
      border: 1.5px solid #111;
      text-align: center;
      line-height: 1.25;
    }
    .paper-header h1 { margin: 0; font-size: 18px; font-weight: 700; }
    .paper-header .addr { margin: 1px 0 3px; font-size: 11px; color: #475569; }
    .paper-header h2 { margin: 2px 0; font-size: 13.5px; font-weight: 600; }
    .meta-row {
      display: flex;
      justify-content: space-between;
      font-weight: 600;
      margin-top: 6px;
      font-size: 12px;
    }
    .section-title {
      font-weight: 700;
      font-size: 13px;
      margin: 10px 0 6px;
      position: relative;
      z-index: 1;
    }
    .two-column-mcq {
      column-count: 2;
      column-gap: 22px;
      column-rule: 1px solid #cbd5e1;
      position: relative;
      z-index: 1;
    }
    .question-item {
      break-inside: avoid;
      margin-bottom: ${Math.max(0, Math.min(24, questionGap))}px;
    }
    .q-title { font-weight: 600; margin-bottom: 3px; }
    .options-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 2px 10px;
      padding-left: 14px;
    }
    .cq-section { margin-top: 12px; position: relative; z-index: 1; }
    .cq-item { break-inside: avoid; margin-bottom: ${Math.max(2, Math.min(24, questionGap + 2))}px; }
    .cq-parts { padding-left: 16px; margin-top: 4px; }
    .print-btn {
      display: block;
      margin: 0 auto 14px;
      padding: 9px 22px;
      background: #0d9488;
      color: #fff;
      border: none;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    @page { size: ${paperSize} portrait; margin: 0; }
    @media print {
      body { background: none; padding: 0; margin: 0; }
      .print-btn { display: none; }
      .paper-sheet { box-shadow: none; width: 100%; min-height: auto; padding: ${Math.max(4, Math.min(24, pageMarginMm))}mm; margin: 0; }
    }
  </style>
</head>
<body>
  <button class="print-btn" onclick="window.print()">প্রশ্নপত্র প্রিন্ট / PDF সেভ করুন</button>
  <div class="paper-sheet">
    ${wmHtml}
    <div class="paper-header">
      <div class="set-box">সেট কোড: <span class="set-code">${escapeHtml(setCode)}</span></div>
      <h1>${escapeHtml(schoolName)}</h1>
      <div class="addr">${escapeHtml(schoolAddress)}</div>
      <h2>${escapeHtml(examTitle)} | শ্রেণি: ${escapeHtml(className)} | বিষয়: ${escapeHtml(subject)}</h2>
      <div class="meta-row">
        <span>সময়: ${escapeHtml(duration)}</span>
        <span>পূর্ণমান: ${toBanglaNum(totalMarks)}</span>
      </div>
    </div>
    ${
      mcqs.length > 0
        ? `<div class="section-title">বহুনির্বাচনী অংশ: (${toBanglaNum(mcqs.length)} × ১ = ${toBanglaNum(mcqs.length)})</div>
           <div class="two-column-mcq">${mcqHtml}</div>`
        : ""
    }
    ${
      cqs.length > 0
        ? `<div class="cq-section">
             <div class="section-title">সৃজনশীল অংশ: (${toBanglaNum(cqs.length)} × ১০ = ${toBanglaNum(cqs.length * 10)})</div>
             ${cqHtml}
           </div>`
        : ""
    }
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${subject || "question-paper"}-ishkool.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
