import React, { useState } from "react";
import * as XLSX from "xlsx";
import MathRenderer from "./MathRenderer";
import {
  Upload,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  Loader2,
  AlertCircle,
  LogIn,
} from "lucide-react";
import { authFetch } from "../lib/firebase";

interface ParsedRow {
  className: string;
  subject: string;
  chapter?: string;
  type?: string;
  nature?: string;
  sourceTag?: string;
  stem: string;
  optA?: string;
  optB?: string;
  optC?: string;
  optD?: string;
  correctIndex?: string | number;
  explanation?: string;
}

interface BulkQuestionImportViewProps {
  authUser?: { uid: string; email: string | null; displayName: string | null } | null;
  onOpenAuth?: () => void;
}

export default function BulkQuestionImportView({
  authUser,
  onOpenAuth,
}: BulkQuestionImportViewProps) {
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );

  const downloadSampleTemplate = () => {
    const sampleData = [
      {
        className: "নবম",
        subject: "পদার্থবিজ্ঞান",
        chapter: "গতি",
        type: "MCQ",
        nature: "গাণিতিক",
        sourceTag: "ঢাকা বোর্ড ২০২৪",
        stem: "যদি $u = 0$, $a = 4\\,m/s^2$ এবং $t = 5\\,s$ হয়, তবে $v = ?$",
        optA: "10 m/s",
        optB: "20 m/s",
        optC: "25 m/s",
        optD: "30 m/s",
        correctIndex: "খ",
        explanation: "$v = u + at = 0 + 4 \\times 5 = 20\\,m/s$",
      },
      {
        className: "দশম",
        subject: "সাধারণ গণিত",
        chapter: "ত্রিকোণমিতি",
        type: "MCQ",
        nature: "গাণিতিক",
        sourceTag: "কুমিল্লা বোর্ড ২০২৪",
        stem: "$\\sin \\theta = \\frac{1}{2}$ হলে $\\cos \\theta$ এর মান কত?",
        optA: "$\\frac{1}{2}$",
        optB: "$\\frac{\\sqrt{3}}{2}$",
        optC: "$\\frac{1}{\\sqrt{2}}$",
        optD: "$\\sqrt{3}$",
        correctIndex: "খ",
        explanation: "$\\theta = 30^\\circ$, তাই $\\cos 30^\\circ = \\frac{\\sqrt{3}}{2}$",
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Questions");
    XLSX.writeFile(workbook, "ishkool_sample_template.xlsx");
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json<ParsedRow>(firstSheet);
      if (!Array.isArray(jsonData) || jsonData.length === 0) {
        setStatusMsg({ type: "error", text: "ফাইলে কোনো প্রশ্ন পাওয়া যায়নি।" });
        setRows([]);
        return;
      }
      setRows(jsonData);
    } catch {
      setStatusMsg({ type: "error", text: "ফাইল পড়া যায়নি। বৈধ Excel (.xlsx) বা CSV ফাইল দিন।" });
      setRows([]);
    }
  };

  const handleUploadToDB = async () => {
    if (rows.length === 0) return;
    if (!authUser) {
      setStatusMsg({
        type: "error",
        text: "ডেটাবেজে আপলোড করতে প্রথমে শিক্ষক অ্যাকাউন্টে লগইন করুন।",
      });
      return;
    }

    setUploading(true);
    setStatusMsg(null);

    try {
      const res = await authFetch("/api/questions/bulk", {
        method: "POST",
        body: JSON.stringify({ questions: rows }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setStatusMsg({ type: "success", text: data.message });
        setRows([]);
      } else {
        setStatusMsg({ type: "error", text: data.error || "আপলোড সম্পন্ন করা যায়নি।" });
      }
    } catch {
      setStatusMsg({ type: "error", text: "সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।" });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5 max-w-5xl mx-auto font-sans text-left">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-emerald-600" />
            Excel / CSV বাল্ক প্রশ্ন আপলোড
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            এক ক্লিকে শত শত বা হাজার হাজার প্রশ্ন (বাংলা ও LaTeX সমীকরণসহ) ডেটাবেজে আপলোড করুন।
          </p>
        </div>
        <button
          type="button"
          onClick={downloadSampleTemplate}
          className="flex items-center gap-1.5 border border-teal-600 text-teal-600 hover:bg-teal-50 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
        >
          <Download className="w-4 h-4" /> স্যাম্পল Excel টেমপ্লেট ডাউনলোড
        </button>
      </div>

      {!authUser && onOpenAuth && (
        <div className="flex items-center justify-between gap-3 p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <span className="font-semibold">প্রশ্ন আপলোড করে সংরক্ষণ করতে লগইন করুন।</span>
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white px-3 py-1.5 rounded-lg font-bold cursor-pointer shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" /> লগইন করুন
          </button>
        </div>
      )}

      <label className="border-2 border-dashed border-slate-300 hover:border-teal-500 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer bg-slate-50 transition">
        <Upload className="w-10 h-10 text-teal-600 mb-2" />
        <span className="font-semibold text-sm text-slate-700">
          Excel (.xlsx) অথবা CSV (.csv) ফাইল সিলেক্ট করুন
        </span>
        <span className="text-xs text-slate-400 mt-1">
          সমীকরণের জন্য টেক্সটের মধ্যে $...$ অথবা $$...$$ ব্যবহার করুন
        </span>
        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleFileChange}
          className="hidden"
        />
      </label>

      {statusMsg && (
        <div
          className={`p-3 rounded-lg border flex items-center gap-2 text-xs sm:text-sm font-medium ${
            statusMsg.type === "success"
              ? "bg-emerald-50 border-emerald-300 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {statusMsg.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {rows.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-700">
              মোট শনাক্তকৃত প্রশ্ন: {rows.length}টি (প্রথম ৫টি প্রিভিউ)
            </p>
            <button
              type="button"
              onClick={handleUploadToDB}
              disabled={uploading}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
              {uploading ? "আপলোড হচ্ছে..." : `${rows.length}টি প্রশ্ন ডেটাবেজে সেভ করুন`}
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="p-2.5 border border-slate-200">শ্রেণি ও বিষয়</th>
                  <th className="p-2.5 border border-slate-200">
                    প্রশ্ন (LaTeX রেন্ডার প্রিভিউ)
                  </th>
                  <th className="p-2.5 border border-slate-200 text-center">সঠিক উত্তর</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((r, i) => (
                  <tr key={i} className="border-t border-slate-200">
                    <td className="p-2.5 border border-slate-200 align-top">
                      <span className="font-semibold block">{r.className}</span>
                      <span className="text-slate-500">
                        {r.subject} {r.chapter ? `(${r.chapter})` : ""}
                      </span>
                    </td>
                    <td className="p-2.5 border border-slate-200">
                      <MathRenderer text={String(r.stem || "")} className="font-medium block mb-1" />
                      {r.type !== "CQ" && (
                        <div className="text-[11px] text-slate-600 grid grid-cols-2 gap-1">
                          <span>
                            ক) <MathRenderer text={String(r.optA || "")} />
                          </span>
                          <span>
                            খ) <MathRenderer text={String(r.optB || "")} />
                          </span>
                          <span>
                            গ) <MathRenderer text={String(r.optC || "")} />
                          </span>
                          <span>
                            ঘ) <MathRenderer text={String(r.optD || "")} />
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="p-2.5 border border-slate-200 font-bold text-emerald-700 text-center">
                      {r.correctIndex ?? "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
