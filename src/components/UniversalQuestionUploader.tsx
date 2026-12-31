import React, { useState } from "react";
import * as XLSX from "xlsx";
import { parsePlainTextQuestions, ExtractedQuestion } from "../utils/parseBanglaText";
import { authFetch } from "../lib/firebase";
import MathRenderer from "./MathRenderer";
import {
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  FileJson,
  Upload,
  Sparkles,
  Download,
  CheckCircle2,
  Trash2,
  Loader2,
  AlertCircle,
  LogIn,
} from "lucide-react";

interface UniversalQuestionUploaderProps {
  authUser?: { uid: string; email: string | null; displayName: string | null } | null;
  onOpenAuth?: () => void;
}

export default function UniversalQuestionUploader({
  authUser,
  onOpenAuth,
}: UniversalQuestionUploaderProps) {
  const [uploadMode, setUploadMode] = useState<"media" | "text" | "sheet" | "json">("media");

  // ডিফল্ট মেটাডাটা (PDF/ছবি/টেক্সটের জন্য)
  const [className, setClassName] = useState("নবম");
  const [subject, setSubject] = useState("বাংলা ১ম পত্র");
  const [chapter, setChapter] = useState("গদ্য ১ - প্রত্যুপকার");
  const [sourceTag, setSourceTag] = useState("ফাইল ইমপোর্ট");

  // স্টেট
  const [rawText, setRawText] = useState("");
  const [rawJson, setRawJson] = useState("");
  const [extracted, setExtracted] = useState<ExtractedQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [fillingCq, setFillingCq] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // ১. PDF, JPG, PNG, WebP আপলোড হ্যান্ডলার
  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!authUser) {
      setMessage({ type: "err", text: "PDF বা ছবি থেকে AI এক্সট্র্যাক্ট করতে প্রথমে লগইন করুন।" });
      e.target.value = "";
      return;
    }
    if (file.size > 7 * 1024 * 1024) {
      setMessage({ type: "err", text: "ফাইলের সাইজ সর্বোচ্চ ৭ MB হতে পারবে।" });
      e.target.value = "";
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      const fileDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") resolve(reader.result);
          else reject(new Error("ফাইল পড়া যায়নি।"));
        };
        reader.onerror = () => reject(new Error("ফাইল পড়া যায়নি।"));
        reader.readAsDataURL(file);
      });

      const res = await authFetch("/api/admin/extract-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileDataUrl,
          className,
          subject,
          chapter,
          sourceTag,
        }),
      });
      const data = await res.json();

      if (res.ok && data.success && Array.isArray(data.questions)) {
        setExtracted(data.questions);
        setMessage({
          type: "ok",
          text: `${file.name} থেকে ${data.questions.length}টি প্রশ্ন শনাক্ত হয়েছে! নিচে যাচাই করে সেভ করুন।`,
        });
      } else {
        setMessage({ type: "err", text: data.error || "ফাইল থেকে প্রশ্ন বের করা যায়নি।" });
      }
    } catch {
      setMessage({ type: "err", text: "সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে।" });
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  };

  // ২. Text (.txt ফাইল বা পেস্ট) হ্যান্ডলার
  const handleTxtFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    e.target.value = "";
  };

  const handleParseText = async (useAI = false) => {
    if (!rawText.trim()) return;
    setMessage(null);

    if (!useAI) {
      const parsed = parsePlainTextQuestions(rawText, {
        className,
        subject,
        chapter,
        sourceTag,
      });
      if (parsed.length === 0) {
        setMessage({
          type: "err",
          text: "টেক্সট ফরম্যাট বোঝা যায়নি। 'AI দিয়ে স্মার্ট পার্স' বাটনটি চেষ্টা করুন।",
        });
      } else {
        setExtracted(parsed);
        setMessage({ type: "ok", text: `টেক্সট থেকে ${parsed.length}টি প্রশ্ন আলাদা করা হয়েছে!` });
      }
      return;
    }

    if (!authUser) {
      setMessage({ type: "err", text: "AI দিয়ে স্মার্ট পার্স করতে প্রথমে লগইন করুন।" });
      return;
    }

    setLoading(true);
    try {
      const res = await authFetch("/api/admin/extract-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText,
          className,
          subject,
          chapter,
          sourceTag,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.questions)) {
        setExtracted(data.questions);
        setMessage({
          type: "ok",
          text: `AI দ্বারা ${data.questions.length}টি প্রশ্ন প্রস্তুত হয়েছে!`,
        });
      } else {
        setMessage({ type: "err", text: data.error || "পার্স ব্যর্থ হয়েছে।" });
      }
    } catch {
      setMessage({ type: "err", text: "সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে।" });
    } finally {
      setLoading(false);
    }
  };

  // ৩. Excel / CSV হ্যান্ডলার
  const handleSheetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMessage(null);

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]]);

      const mapped: ExtractedQuestion[] = rows
        .map((r) => ({
          className: String(r.className || className),
          subject: String(r.subject || subject),
          chapter: String(r.chapter || chapter),
          type: (String(r.type || "").toUpperCase() === "CQ" ? "CQ" : "MCQ") as "MCQ" | "CQ",
          nature: (String(r.nature || "").includes("গাণিতিক") ? "গাণিতিক" : "তত্ত্বীয়") as
            | "গাণিতিক"
            | "তত্ত্বীয়",
          sourceTag: String(r.sourceTag || sourceTag),
          stem: String(r.stem || "").trim(),
          optA: String(r.optA || ""),
          optB: String(r.optB || ""),
          optC: String(r.optC || ""),
          optD: String(r.optD || ""),
          correctIndex: String(r.correctIndex || "ক"),
          explanation: String(r.explanation || ""),
        }))
        .filter((q) => q.stem);

      setExtracted(mapped);
      setMessage({ type: "ok", text: `${file.name} থেকে ${mapped.length}টি প্রশ্ন লোড হয়েছে!` });
    } catch {
      setMessage({ type: "err", text: "Excel বা CSV ফাইলটি পড়া যায়নি।" });
    } finally {
      e.target.value = "";
    }
  };

  const downloadExcelTemplate = () => {
    const sample = [
      {
        className: "নবম",
        subject: "পদার্থবিজ্ঞান",
        chapter: "গতি",
        type: "MCQ",
        nature: "গাণিতিক",
        sourceTag: "ঢাকা বোর্ড ২০২৪",
        stem: "যদি $u = 0$, $a = 4\\,m/s^2$ এবং $t = 5\\,s$ হয়, তবে $v = ?$",
        optA: "10 m/s",
        optB: "20 m/s",
        optC: "25 m/s",
        optD: "30 m/s",
        correctIndex: "খ",
        explanation: "$v = u + at = 20\\,m/s$",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Questions");
    XLSX.writeFile(wb, "ishkool_question_template.xlsx");
  };

  // ৪. JSON ফাইল ও পেস্ট হ্যান্ডলার (MCQ / CQ / SHORT)
  const normalizeAnswerLetter = (raw: unknown): string => {
    if (typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw <= 3) {
      return ["ক", "খ", "গ", "ঘ"][raw];
    }
    const val = String(raw ?? "").trim();
    const map: Record<string, string> = {
      "0": "ক",
      "1": "খ",
      "2": "গ",
      "3": "ঘ",
      A: "ক",
      B: "খ",
      C: "গ",
      D: "ঘ",
      a: "ক",
      b: "খ",
      c: "গ",
      d: "ঘ",
      "ক": "ক",
      "খ": "খ",
      "গ": "গ",
      "ঘ": "ঘ",
    };
    return map[val] || "ক";
  };

  const parseJsonContent = (text: string, sourceLabel: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      setMessage({ type: "err", text: "অনুগ্রহ করে JSON ফাইল নির্বাচন করুন অথবা JSON পেস্ট করুন।" });
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      setMessage({
        type: "err",
        text: "JSON ফরম্যাটটি সঠিক নয়। কমা, কোটেশন বা ব্র্যাকেট ঠিক আছে কিনা যাচাই করুন।",
      });
      return;
    }

    let list: unknown[] | null = null;
    if (Array.isArray(parsed)) {
      list = parsed;
    } else if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.questions)) list = obj.questions;
      else if (Array.isArray(obj.items)) list = obj.items;
      else if (Array.isArray(obj.data)) list = obj.data;
    }

    if (!list || list.length === 0) {
      setMessage({
        type: "err",
        text: 'JSON ফাইলে কোনো প্রশ্নের অ্যারে পাওয়া যায়নি। "[ { ... } ]" অথবা "{ \\"questions\\": [ ... ] }" ফরম্যাট ব্যবহার করুন।',
      });
      return;
    }

    const mapped: ExtractedQuestion[] = list
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((r) => {
        const rawType = String(r.type ?? "MCQ").trim();
        const upperType = rawType.toUpperCase();
        const type: "MCQ" | "CQ" | "SHORT" =
          upperType === "CQ" || rawType.includes("সৃজনশীল")
            ? "CQ"
            : upperType === "SHORT" || rawType.includes("সংক্ষিপ্ত")
            ? "SHORT"
            : "MCQ";

        const rawNature = String(r.nature ?? "").trim();
        const nature: "গাণিতিক" | "তত্ত্বীয়" =
          rawNature.toUpperCase() === "MATHEMATICAL" || rawNature.includes("গাণিতিক")
            ? "গাণিতিক"
            : "তত্ত্বীয়";

        const optionsArr = Array.isArray(r.options)
          ? r.options.map((o) => String(o ?? "").trim())
          : [];

        const rawCq =
          r.cqParts && typeof r.cqParts === "object"
            ? (r.cqParts as Record<string, unknown>)
            : null;
        const cqParts =
          type === "CQ"
            ? {
                k: String(rawCq?.k ?? r.k ?? "").trim(),
                kh: String(rawCq?.kh ?? r.kh ?? "").trim(),
                g: String(rawCq?.g ?? r.g ?? "").trim(),
                gh: String(rawCq?.gh ?? r.gh ?? "").trim(),
              }
            : undefined;

        const rawCqAns =
          r.cqAnswers && typeof r.cqAnswers === "object"
            ? (r.cqAnswers as Record<string, unknown>)
            : r.answers && typeof r.answers === "object"
            ? (r.answers as Record<string, unknown>)
            : r.solutionParts && typeof r.solutionParts === "object"
            ? (r.solutionParts as Record<string, unknown>)
            : null;
        const cqAnswers =
          type === "CQ"
            ? {
                k: String(
                  rawCqAns?.k ?? rawCqAns?.ansK ?? rawCqAns?.answerK ?? rawCqAns?.answer_k ?? r.ansK ?? r.kAns ?? r.answerK ?? r.answer_k ?? "",
                ).trim(),
                kh: String(
                  rawCqAns?.kh ?? rawCqAns?.ansKh ?? rawCqAns?.answerKh ?? rawCqAns?.answer_kh ?? r.ansKh ?? r.khAns ?? r.answerKh ?? r.answer_kh ?? "",
                ).trim(),
                g: String(
                  rawCqAns?.g ?? rawCqAns?.ansG ?? rawCqAns?.answerG ?? rawCqAns?.answer_g ?? r.ansG ?? r.gAns ?? r.answerG ?? r.answer_g ?? "",
                ).trim(),
                gh: String(
                  rawCqAns?.gh ?? rawCqAns?.ansGh ?? rawCqAns?.answerGh ?? rawCqAns?.answer_gh ?? r.ansGh ?? r.ghAns ?? r.answerGh ?? r.answer_gh ?? "",
                ).trim(),
              }
            : undefined;

        return {
          className: String(r.className ?? r.class ?? className).trim() || className,
          subject: String(r.subject ?? subject).trim() || subject,
          chapter: String(r.chapter ?? chapter).trim() || chapter,
          type,
          nature,
          sourceTag: String(r.sourceTag ?? sourceTag).trim() || sourceTag,
          stem: String(r.stem ?? r.question ?? r.text ?? "").trim(),
          optA: String(r.optA ?? optionsArr[0] ?? "").trim(),
          optB: String(r.optB ?? optionsArr[1] ?? "").trim(),
          optC: String(r.optC ?? optionsArr[2] ?? "").trim(),
          optD: String(r.optD ?? optionsArr[3] ?? "").trim(),
          correctIndex: normalizeAnswerLetter(
            r.correctIndex !== undefined && r.correctIndex !== "" ? r.correctIndex : r.correctAns,
          ),
          explanation: String(r.explanation ?? r.solution ?? r.answer ?? "").trim(),
          cqParts,
          cqAnswers,
        };
      })
      .filter((q) => q.stem);

    if (mapped.length === 0) {
      setMessage({
        type: "err",
        text: 'কোনো বৈধ প্রশ্ন পাওয়া যায়নি। প্রতিটি প্রশ্নে "stem" (বা "question") ফিল্ড থাকা আবশ্যক।',
      });
      return;
    }

    setExtracted(mapped);
    setMessage({
      type: "ok",
      text: `${sourceLabel} থেকে ${mapped.length}টি প্রশ্ন লোড হয়েছে! নিচে যাচাই করে ডেটাবেজে সেভ করুন।`,
    });
  };

  const handleJsonFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMessage(null);
    try {
      const text = await file.text();
      setRawJson(text);
      parseJsonContent(text, file.name);
    } catch {
      setMessage({ type: "err", text: "JSON ফাইলটি পড়া যায়নি।" });
    } finally {
      e.target.value = "";
    }
  };

  const downloadJsonTemplate = () => {
    const sample = {
      questions: [
        {
          className: "নবম",
          subject: "পদার্থবিজ্ঞান",
          chapter: "গতি",
          type: "MCQ",
          nature: "গাণিতিক",
          sourceTag: "ঢাকা বোর্ড ২০২৪",
          stem: "যদি $u = 0$, $a = 4\\,m/s^2$ এবং $t = 5\\,s$ হয়, তবে $v = ?$",
          options: ["10 m/s", "20 m/s", "25 m/s", "30 m/s"],
          correctAns: 1,
          explanation: "$v = u + at = 0 + 4 \\times 5 = 20\\,m/s$",
        },
        {
          className: "নবম",
          subject: "বাংলা ১ম পত্র",
          chapter: "গদ্য ৩ - সুভা",
          type: "CQ",
          nature: "তত্ত্বীয়",
          sourceTag: "রাজশাহী বোর্ড ২০২৪",
          stem: "রবীন্দ্রনাথ ঠাকুরের ‘সুভা’ গল্পে বাক্‌প্রতিবন্ধী সুভার সঙ্গে প্রকৃতির গভীর সম্পর্ক ফুটে উঠেছে।",
          cqParts: {
            k: "সুভার বড় দুই বোনের নাম কী?",
            kh: "সুভার প্রতি তার মায়ের বিরূপ আচরণের কারণ ব্যাখ্যা করো।",
            g: "উদ্দীপকের আলোকে সুভার প্রকৃতিপ্রেমের স্বরূপ বিশ্লেষণ করো।",
            gh: "সুভার নীরব ভাষা কীভাবে মানুষের চেয়ে প্রকৃতির কাছে বেশি গ্রহণযোগ্য হয়েছিল তা মূল্যায়ন করো।",
          },
          cqAnswers: {
            k: "সুভার বড় দুই বোনের নাম সুকেশিনী ও সুহাসিনী।",
            kh: "সুভা কথা বলতে পারত না বলে তার মা তাকে নিজের গর্ভের কলঙ্ক মনে করতেন। সন্তানের প্রতি মায়ের এমন বৈরী আচরণ ও পরিবারের অসহযোগিতার কারণেই সুভা মানসিকভাবে নিঃসঙ্গ ও কোণঠাসা হয়ে পড়েছিল।",
            g: "উদ্দীপকের সুভা মানুষের কাছ থেকে সহানুভূতি ও ভাষা না পেয়ে প্রকৃতির নিবিড় সান্নিধ্যে আশ্রয় নেয়। ‘সুভা’ গল্পে দেখা যায়, সে নদীর কলধ্বনি, পাখির ডাক এবং পোষা গাভী সর্বশী ও পাঙ্গুলির সাথে হৃদয়ের এক নিবিড় মেলবন্ধন গড়ে তুলেছিল। উদ্দীপকের বর্ণনাতেও নির্বাক সুভার সেই গভীর প্রকৃতিপ্রেমের স্বরূপই হুবহু ফুটে উঠেছে।",
            gh: "মানুষের সমাজে ভাষা ছাড়া অনুভূতির মূল্যায়ন কঠিন হলেও প্রকৃতির কোনো তাচ্ছিল্য বা অহংকার নেই। ‘সুভা’ গল্পে পরিবার ও প্রতিবেশীদের অবহেলা সুভার একাকিত্বকে আরও তীব্র করেছিল, অথচ নির্বাক প্রকৃতি ও পোষা প্রাণীরা তাকে কোনো শর্ত ছাড়াই আপন করে নিয়েছিল। তাই বলা যায়, মানুষের চেয়ে নিঃস্বার্থ প্রকৃতির কাছেই সুভার নীরব ভাষা বেশি গভীরভাবে গ্রহণযোগ্য হয়েছিল।",
          },
        },
        {
          className: "দশম",
          subject: "বাংলা ১ম পত্র",
          chapter: "গদ্য ৩ - সুভা",
          type: "SHORT",
          nature: "তত্ত্বীয়",
          sourceTag: "NCTB স্যাম্পল",
          stem: "‘সুভা’ গল্পের লেখক কে?",
          explanation: "রবীন্দ্রনাথ ঠাকুর।",
        },
      ],
    };
    const blob = new Blob([JSON.stringify(sample, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ishkool_question_template.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // চূড়ান্তভাবে ডেটাবেজে সেভ করা
  const handleSaveAllToDB = async () => {
    if (extracted.length === 0) return;
    if (!authUser) {
      setMessage({ type: "err", text: "ডেটাবেসে সেভ করতে প্রথমে লগইন করুন।" });
      return;
    }
    setSaving(true);
    try {
      const res = await authFetch("/api/questions/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions: extracted }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMessage({ type: "ok", text: data.message });
        setExtracted([]);
        setRawText("");
        setRawJson("");
      } else {
        setMessage({ type: "err", text: data.error || "সেভ করতে সমস্যা হয়েছে।" });
      }
    } catch {
      setMessage({ type: "err", text: "ডেটাবেজ কানেকশন ত্রুটি!" });
    } finally {
      setSaving(false);
    }
  };

  const updateRow = (idx: number, field: keyof ExtractedQuestion, val: string) => {
    setExtracted((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  const updateCqPart = (idx: number, part: "k" | "kh" | "g" | "gh", val: string) => {
    setExtracted((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              cqParts: {
                k: item.cqParts?.k ?? "",
                kh: item.cqParts?.kh ?? "",
                g: item.cqParts?.g ?? "",
                gh: item.cqParts?.gh ?? "",
                [part]: val,
              },
            }
          : item,
      ),
    );
  };

  const updateCqAnswer = (idx: number, part: "k" | "kh" | "g" | "gh", val: string) => {
    setExtracted((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              cqAnswers: {
                k: item.cqAnswers?.k ?? "",
                kh: item.cqAnswers?.kh ?? "",
                g: item.cqAnswers?.g ?? "",
                gh: item.cqAnswers?.gh ?? "",
                [part]: val,
              },
            }
          : item,
      ),
    );
  };

  const handleExportExtractedJson = () => {
    if (extracted.length === 0) return;
    const payload = {
      questions: extracted.map((q) => ({
        className: q.className,
        subject: q.subject,
        chapter: q.chapter,
        type: q.type,
        nature: q.nature === "গাণিতিক" ? "MATHEMATICAL" : "THEORETICAL",
        sourceTag: q.sourceTag,
        stem: q.stem,
        ...(q.type === "MCQ"
          ? {
              options: [q.optA, q.optB, q.optC, q.optD],
              correctIndex: q.correctIndex,
            }
          : {}),
        ...(q.type === "CQ"
          ? {
              cqParts: q.cqParts || { k: "", kh: "", g: "", gh: "" },
              cqAnswers: q.cqAnswers || { k: "", kh: "", g: "", gh: "" },
            }
          : {}),
        explanation: q.explanation || "",
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ishkool_questions_with_answers.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const isCqAnswerIncomplete = (q: ExtractedQuestion): boolean => {
    if (q.type !== "CQ") return false;
    const ca = q.cqAnswers;
    if (!ca) return true;
    return (
      !ca.k?.trim() ||
      !ca.kh?.trim() ||
      !ca.g?.trim() ||
      !ca.gh?.trim() ||
      ca.kh.trim().length < 25 ||
      ca.g.trim().length < 50 ||
      ca.gh.trim().length < 70
    );
  };

  const incompleteCqIndices = extracted
    .map((q, idx) => (isCqAnswerIncomplete(q) ? idx : -1))
    .filter((idx) => idx >= 0);

  const handleFillIncompleteCqAnswers = async () => {
    if (incompleteCqIndices.length === 0) return;
    if (!authUser) {
      setMessage({ type: "err", text: "পূর্ণাঙ্গ সৃজনশীল উত্তর তৈরি করতে প্রথমে লগইন করুন।" });
      return;
    }
    setFillingCq(true);
    setMessage(null);
    try {
      const targetItems = incompleteCqIndices.map((idx) => extracted[idx]);
      const res = await authFetch("/api/admin/fill-cq-answers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: targetItems }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.answers)) {
        throw new Error(data.error || "উত্তর তৈরি করা যায়নি।");
      }

      setExtracted((prev) => {
        const next = [...prev];
        for (const ans of data.answers as Array<{
          index: number;
          k?: string;
          kh?: string;
          g?: string;
          gh?: string;
        }>) {
          const targetIdx = incompleteCqIndices[ans.index];
          if (targetIdx === undefined || !next[targetIdx]) continue;
          const existing = next[targetIdx].cqAnswers;
          next[targetIdx] = {
            ...next[targetIdx],
            cqAnswers: {
              k: String(ans.k || existing?.k || "").trim(),
              kh: String(ans.kh || existing?.kh || "").trim(),
              g: String(ans.g || existing?.g || "").trim(),
              gh: String(ans.gh || existing?.gh || "").trim(),
            },
          };
        }
        return next;
      });
      setMessage({
        type: "ok",
        text: `${incompleteCqIndices.length}টি সৃজনশীল প্রশ্নের পূর্ণাঙ্গ গাইড-বই উত্তর (ক–ঘ) যুক্ত হয়েছে!`,
      });
    } catch (err: unknown) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "উত্তর তৈরিতে সমস্যা হয়েছে।",
      });
    } finally {
      setFillingCq(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-3xs p-5 sm:p-6 space-y-5 text-left font-sans">
      {/* হেডার ও ডিফল্ট মেটাডাটা */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900">
            মাল্টি-ফরম্যাট প্রশ্ন আপলোড সেন্টার
          </h2>
          <p className="text-xs text-slate-500">
            PDF, JPG, PNG, Text (.txt), CSV, Excel অথবা JSON — যেকোনো ফরম্যাট থেকে ১ ক্লিকে প্রশ্ন আপলোড করুন
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
          <button
            type="button"
            onClick={() => setUploadMode("media")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition cursor-pointer ${
              uploadMode === "media"
                ? "bg-slate-900 text-white shadow-3xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" /> PDF / ছবি (JPG, PNG)
          </button>
          <button
            type="button"
            onClick={() => setUploadMode("text")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition cursor-pointer ${
              uploadMode === "text"
                ? "bg-slate-900 text-white shadow-3xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FileText className="w-3.5 h-3.5" /> Text / .TXT
          </button>
          <button
            type="button"
            onClick={() => setUploadMode("sheet")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition cursor-pointer ${
              uploadMode === "sheet"
                ? "bg-slate-900 text-white shadow-3xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Excel / CSV
          </button>
          <button
            type="button"
            onClick={() => setUploadMode("json")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition cursor-pointer ${
              uploadMode === "json"
                ? "bg-slate-900 text-white shadow-3xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FileJson className="w-3.5 h-3.5" /> JSON (.json)
          </button>
        </div>
      </div>

      {/* লগইন নোট (সাইন-আউট অবস্থায়) */}
      {!authUser && onOpenAuth && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
          <span>
            AI এক্সট্র্যাক্ট ও ডেটাবেসে সংরক্ষণের জন্য লগইন প্রয়োজন (অফলাইন টেক্সট ও Excel প্রিভিউ লগইন ছাড়াও দেখা যাবে)।
          </span>
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white font-bold px-3.5 py-1.5 rounded-xl cursor-pointer shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>লগইন করুন</span>
          </button>
        </div>
      )}

      {/* ডিফল্ট শ্রেণি/বিষয়/অধ্যায় ইনপুট */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <input
          value={className}
          onChange={(e) => setClassName(e.target.value)}
          placeholder="শ্রেণি (যেমন: নবম বা দশম)"
          className="border border-slate-200 rounded-xl p-2.5 font-medium"
        />
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="বিষয়"
          className="border border-slate-200 rounded-xl p-2.5 font-medium"
        />
        <input
          value={chapter}
          onChange={(e) => setChapter(e.target.value)}
          placeholder="অধ্যায়"
          className="border border-slate-200 rounded-xl p-2.5 font-medium"
        />
        <input
          value={sourceTag}
          onChange={(e) => setSourceTag(e.target.value)}
          placeholder="উৎস/বোর্ড ট্যাগ"
          className="border border-slate-200 rounded-xl p-2.5 font-medium"
        />
      </div>

      {/* মোড ১: PDF / JPG / PNG */}
      {uploadMode === "media" && (
        <label className="border-2 border-dashed border-teal-300 hover:border-teal-500 bg-teal-50/40 rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer transition text-center">
          {loading ? (
            <Loader2 className="w-10 h-10 text-teal-600 animate-spin mb-2" />
          ) : (
            <Upload className="w-10 h-10 text-teal-600 mb-2" />
          )}
          <span className="font-bold text-sm text-slate-800">
            {loading
              ? "AI দিয়ে প্রশ্ন ও অপশন পড়া হচ্ছে..."
              : "PDF, JPG, PNG অথবা WebP ফাইল নির্বাচন করুন"}
          </span>
          <span className="text-xs text-slate-500 mt-1">
            বইয়ের পাতার ছবি, স্ক্যানকৃত প্রশ্নপত্র বা PDF থেকে স্বয়ংক্রিয়ভাবে বাংলা ও সমীকরণ আলাদা হবে (সর্বোচ্চ ৭ MB)
          </span>
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
            onChange={handleMediaUpload}
            disabled={loading}
            className="hidden"
          />
        </label>
      )}

      {/* মোড ২: Text / .TXT */}
      {uploadMode === "text" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="cursor-pointer bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 text-slate-700">
              <Upload className="w-3.5 h-3.5" /> .TXT ফাইল লোড করুন
              <input type="file" accept=".txt,text/plain" onChange={handleTxtFile} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() =>
                setRawText(
                  `১. বাংলাদেশের জাতীয় কবির নাম কী?\n(ক) রবীন্দ্রনাথ ঠাকুর (খ) কাজী নজরুল ইসলাম (গ) জসীমউদ্দীন (ঘ) জীবনানন্দ দাশ\nউত্তর: খ\nব্যাখ্যা: কাজী নজরুল ইসলাম বাংলাদেশের জাতীয় কবি।\n\n২. নিচের কোনটি মৌলিক সংখ্যা?\n(ক) ৪ (খ) ৬ (গ) ৭ (ঘ) ৯\nউত্তর: গ`
                )
              }
              className="text-teal-700 font-bold hover:underline cursor-pointer"
            >
              স্যাম্পল ফরম্যাট বসান
            </button>
          </div>

          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="এখানে প্রশ্নগুলো পেস্ট করুন..."
            className="w-full border border-slate-200 rounded-2xl p-3.5 text-xs min-h-[160px] focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleParseText(false)}
              className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
            >
              দ্রুত টেক্সট পার্স করুন (অফলাইন)
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleParseText(true)}
              className="bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {loading ? "প্রসেসিং..." : "এলোমেলো টেক্সট হলে AI দিয়ে পার্স করুন"}
            </button>
          </div>
        </div>
      )}

      {/* মোড ৩: Excel / CSV */}
      {uploadMode === "sheet" && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={downloadExcelTemplate}
              className="flex items-center gap-1.5 border border-emerald-600 text-emerald-700 px-3 py-1.5 rounded-xl text-xs font-bold hover:bg-emerald-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> স্যাম্পল Excel টেমপ্লেট ডাউনলোড
            </button>
          </div>

          <label className="border-2 border-dashed border-emerald-300 hover:border-emerald-500 bg-emerald-50/30 rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer transition text-center">
            <FileSpreadsheet className="w-10 h-10 text-emerald-600 mb-2" />
            <span className="font-bold text-sm text-slate-800">
              Excel (.xlsx, .xls) অথবা CSV (.csv) ফাইল আপলোড করুন
            </span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleSheetUpload}
              className="hidden"
            />
          </label>
        </div>
      )}

      {/* মোড ৪: JSON (.json) */}
      {uploadMode === "json" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              MCQ, সৃজনশীল (CQ) ও সংক্ষিপ্ত (SHORT) প্রশ্নসহ <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 font-bold">.json</code> ফাইল আপলোড করুন বা নিচে পেস্ট করুন।
            </span>
            <button
              type="button"
              onClick={downloadJsonTemplate}
              className="flex items-center gap-1.5 border border-teal-600 text-teal-700 px-3 py-1.5 rounded-xl text-xs font-bold hover:bg-teal-50 cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> স্যাম্পল JSON টেমপ্লেট ডাউনলোড
            </button>
          </div>

          <label className="border-2 border-dashed border-teal-300 hover:border-teal-500 bg-teal-50/30 rounded-2xl p-7 flex flex-col items-center justify-center cursor-pointer transition text-center">
            <FileJson className="w-10 h-10 text-teal-600 mb-2" />
            <span className="font-bold text-sm text-slate-800">
              JSON (.json) ফাইল নির্বাচন করুন
            </span>
            <span className="text-xs text-slate-500 mt-1">
              সরাসরি অ্যারে <code>[ ... ]</code> অথবা <code>{`{ "questions": [ ... ] }`}</code> দুটি ফরম্যাটই সাপোর্ট করে (সর্বোচ্চ ২,০০০টি প্রশ্ন)
            </span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleJsonFileUpload}
              className="hidden"
            />
          </label>

          <textarea
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            placeholder={`অথবা এখানে সরাসরি JSON পেস্ট করুন...\n[\n  {\n    "type": "MCQ",\n    "stem": "বাংলাদেশের রাজধানী কোনটি?",\n    "options": ["ঢাকা", "চট্টগ্রাম", "খুলনা", "রাজশাহী"],\n    "correctAns": 0\n  }\n]`}
            className="w-full font-mono border border-slate-200 rounded-2xl p-3.5 text-xs min-h-[150px] focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => parseJsonContent(rawJson, "JSON টেক্সট")}
              className="bg-slate-900 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>JSON যাচাই ও লোড করুন</span>
            </button>
          </div>
        </div>
      )}

      {/* স্ট্যাটাস মেসেজ */}
      {message && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            message.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {message.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* ইউনিফাইড এডিটেবল প্রিভিউ ও ডেটাবেজ সেভ */}
      {extracted.length > 0 && (
        <div className="space-y-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-extrabold text-sm text-slate-900">
              এক্সট্র্যাক্টকৃত প্রশ্ন প্রিভিউ ({extracted.length}টি) — প্রয়োজনে এডিট করুন
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              {incompleteCqIndices.length > 0 && (
                <button
                  type="button"
                  onClick={handleFillIncompleteCqAnswers}
                  disabled={fillingCq}
                  className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer shadow-xs"
                >
                  {fillingCq ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {fillingCq
                      ? "উত্তর তৈরি হচ্ছে..."
                      : `${incompleteCqIndices.length}টি CQ উত্তর পূর্ণ করুন (AI)`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={handleExportExtractedJson}
                className="flex items-center gap-1.5 border border-teal-600 text-teal-700 hover:bg-teal-50 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>JSON ডাউনলোড (উত্তরসহ)</span>
              </button>
              <button
                type="button"
                onClick={handleSaveAllToDB}
                disabled={saving}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-5 py-2.5 rounded-xl text-xs font-extrabold shadow-sm cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? "সেভ হচ্ছে..." : `সবগুলো (${extracted.length}টি) ডেটাবেজে সেভ করুন`}
              </button>
            </div>
          </div>

          <div className="space-y-3 max-h-[450px] overflow-y-auto pr-1">
            {extracted.map((q, idx) => (
              <div
                key={idx}
                className="border border-slate-200 rounded-2xl p-3.5 bg-slate-50/70 space-y-2 text-xs"
              >
                <div className="flex justify-between items-center gap-2">
                  <span className="font-bold text-teal-700">
                    প্রশ্ন #{idx + 1} ({q.type}) • {q.nature}
                  </span>
                  <button
                    type="button"
                    onClick={() => setExtracted((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                    title="প্রশ্নটি মুছুন"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <textarea
                  value={q.stem}
                  onChange={(e) => updateRow(idx, "stem", e.target.value)}
                  className="w-full border border-slate-200 bg-white rounded-xl p-2 font-medium"
                />
                <div className="text-[11px] text-slate-600">
                  <strong>প্রিভিউ:</strong> <MathRenderer text={q.stem} />
                </div>

                {q.type === "MCQ" && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <input
                      value={q.optA}
                      onChange={(e) => updateRow(idx, "optA", e.target.value)}
                      placeholder="ক"
                      className="border border-slate-200 bg-white rounded-lg p-1.5"
                    />
                    <input
                      value={q.optB}
                      onChange={(e) => updateRow(idx, "optB", e.target.value)}
                      placeholder="খ"
                      className="border border-slate-200 bg-white rounded-lg p-1.5"
                    />
                    <input
                      value={q.optC}
                      onChange={(e) => updateRow(idx, "optC", e.target.value)}
                      placeholder="গ"
                      className="border border-slate-200 bg-white rounded-lg p-1.5"
                    />
                    <input
                      value={q.optD}
                      onChange={(e) => updateRow(idx, "optD", e.target.value)}
                      placeholder="ঘ"
                      className="border border-slate-200 bg-white rounded-lg p-1.5"
                    />
                    <select
                      value={q.correctIndex}
                      onChange={(e) => updateRow(idx, "correctIndex", e.target.value)}
                      className="border border-slate-200 bg-white rounded-lg p-1.5 font-bold"
                    >
                      <option value="ক">উত্তর: ক</option>
                      <option value="খ">উত্তর: খ</option>
                      <option value="গ">উত্তর: গ</option>
                      <option value="ঘ">উত্তর: ঘ</option>
                    </select>
                  </div>
                )}

                {q.type === "CQ" && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        value={q.cqParts?.k ?? ""}
                        onChange={(e) => updateCqPart(idx, "k", e.target.value)}
                        placeholder="(ক) জ্ঞানমূলক প্রশ্ন (১ নম্বর)"
                        className="border border-slate-200 bg-white rounded-lg p-1.5"
                      />
                      <input
                        value={q.cqParts?.kh ?? ""}
                        onChange={(e) => updateCqPart(idx, "kh", e.target.value)}
                        placeholder="(খ) অনুধাবনমূলক প্রশ্ন (২ নম্বর)"
                        className="border border-slate-200 bg-white rounded-lg p-1.5"
                      />
                      <input
                        value={q.cqParts?.g ?? ""}
                        onChange={(e) => updateCqPart(idx, "g", e.target.value)}
                        placeholder="(গ) প্রয়োগমূলক প্রশ্ন (৩ নম্বর)"
                        className="border border-slate-200 bg-white rounded-lg p-1.5"
                      />
                      <input
                        value={q.cqParts?.gh ?? ""}
                        onChange={(e) => updateCqPart(idx, "gh", e.target.value)}
                        placeholder="(ঘ) উচ্চতর দক্ষতামূলক প্রশ্ন (৪ নম্বর)"
                        className="border border-slate-200 bg-white rounded-lg p-1.5"
                      />
                    </div>
                    <div className="p-2.5 rounded-xl border border-teal-200 bg-teal-50/40 space-y-1.5">
                      <span className="text-[11px] font-bold text-teal-800 block">
                        সৃজনশীল উত্তরসমূহ (ক, খ, গ, ঘ):
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <textarea
                          value={q.cqAnswers?.k ?? ""}
                          onChange={(e) => updateCqAnswer(idx, "k", e.target.value)}
                          placeholder="(ক) এর উত্তর..."
                          className="border border-teal-200 bg-white rounded-lg p-1.5 min-h-[42px]"
                        />
                        <textarea
                          value={q.cqAnswers?.kh ?? ""}
                          onChange={(e) => updateCqAnswer(idx, "kh", e.target.value)}
                          placeholder="(খ) এর উত্তর..."
                          className="border border-teal-200 bg-white rounded-lg p-1.5 min-h-[42px]"
                        />
                        <textarea
                          value={q.cqAnswers?.g ?? ""}
                          onChange={(e) => updateCqAnswer(idx, "g", e.target.value)}
                          placeholder="(গ) এর উত্তর..."
                          className="border border-teal-200 bg-white rounded-lg p-1.5 min-h-[42px]"
                        />
                        <textarea
                          value={q.cqAnswers?.gh ?? ""}
                          onChange={(e) => updateCqAnswer(idx, "gh", e.target.value)}
                          placeholder="(ঘ) এর উত্তর..."
                          className="border border-teal-200 bg-white rounded-lg p-1.5 min-h-[42px]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <input
                  value={q.explanation}
                  onChange={(e) => updateRow(idx, "explanation", e.target.value)}
                  placeholder={q.type === "SHORT" ? "সংক্ষিপ্ত উত্তর / ব্যাখ্যা (ঐচ্ছিক)" : "ব্যাখ্যা (ঐচ্ছিক)"}
                  className="w-full border border-slate-200 bg-white rounded-lg p-1.5 text-[11px]"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
