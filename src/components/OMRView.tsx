import React, { useEffect, useState } from "react";
import { CheckCircle2, HelpCircle, ShieldCheck, Printer, Key, ScanLine } from "lucide-react";
import { SchoolProfile } from "../types";
import { OmrToken, loadOmrTokens, saveOmrTokens } from "../types/omrTokens";
import OmrGeneratorPanel from "./omr/OmrGeneratorPanel";
import OmrTokenManager from "./omr/OmrTokenManager";
import OmrEvaluator3 from "./omr/OmrEvaluator3";

interface OMRViewProps {
  mode: "tutorial" | "create" | "token" | "eval";
  schoolProfile: SchoolProfile | null;
  creatorName?: string;
  selectedEvalTokenId?: string | null;
  onScanToken?: (tokenId: string) => void;
}

export default function OMRView({
  mode,
  schoolProfile,
  creatorName,
  selectedEvalTokenId,
  onScanToken,
}: OMRViewProps) {
  const schoolName = schoolProfile?.schoolName || "উদয়ন উচ্চ বিদ্যালয়";
  const schoolAddress = schoolProfile?.schoolAddress || "জগন্নাথপুর, সুনামগঞ্জ";
  const effectiveCreator = creatorName || schoolProfile?.schoolName || "শিক্ষক";

  const [tokens, setTokens] = useState<OmrToken[]>(() => loadOmrTokens(effectiveCreator));
  const [localEvalTokenId, setLocalEvalTokenId] = useState<string | null>(selectedEvalTokenId ?? null);

  useEffect(() => {
    saveOmrTokens(tokens);
  }, [tokens]);

  useEffect(() => {
    if (selectedEvalTokenId) {
      setLocalEvalTokenId(selectedEvalTokenId);
    }
  }, [selectedEvalTokenId]);

  const handleScanToken = (tokenId: string) => {
    setLocalEvalTokenId(tokenId);
    onScanToken?.(tokenId);
  };

  return (
    <div className="space-y-5 font-sans text-left">
      {/* MODE: OMR CREATE (PDF 6) */}
      {mode === "create" && (
        <OmrGeneratorPanel
          defaultSchoolName={schoolName}
          defaultSchoolAddress={schoolAddress}
        />
      )}

      {/* MODE: OMR TOKEN (PDFs 2, 3, 4, 5) */}
      {mode === "token" && (
        <OmrTokenManager
          tokens={tokens}
          onChangeTokens={setTokens}
          creatorName={effectiveCreator}
          onScanToken={handleScanToken}
        />
      )}

      {/* MODE: ADVANCED OMR EVALUATOR 3.0 (PDF 1) */}
      {mode === "eval" && (
        <OmrEvaluator3 tokens={tokens} initialTokenId={localEvalTokenId} />
      )}

      {/* MODE: TUTORIAL */}
      {mode === "tutorial" && (
        <div className="max-w-4xl mx-auto space-y-5 print:hidden">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <HelpCircle className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base sm:text-lg font-extrabold text-[#2b3e50]">
                ইশকুল OMR ব্যবহারের সহজ নির্দেশিকা
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <div className="w-9 h-9 rounded-lg bg-[#e63956] text-white flex items-center justify-center">
                  <Printer className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-extrabold text-slate-800">১. OMR তৈরি ও ডাউনলোড</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong>OMR তৈরি</strong> মেনু থেকে প্রতিষ্ঠানের নাম, ঠিকানা ও ফন্ট সাইজ ঠিক করে{" "}
                  <strong>ইশকুল সিগনেচার (১০০ প্রশ্ন)</strong> অথবা <strong>সাধারণ (৩০ প্রশ্ন)</strong>{" "}
                  টেমপ্লেট ডাউনলোড করে প্রিন্ট নিন।
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <div className="w-9 h-9 rounded-lg bg-[#2ecc71] text-white flex items-center justify-center">
                  <Key className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-extrabold text-slate-800">২. OMR টোকেন ও উত্তরপত্র</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong>OMR টোকেন</strong> মেনু থেকে <strong>+ New Token</strong> চাপুন, পরীক্ষার নাম ও
                  টেমপ্লেট বাছাই করুন, তারপর সঠিক উত্তরগুলো নীল বৃত্তে মার্ক করে <strong>Save করুন</strong>।
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <div className="w-9 h-9 rounded-lg bg-[#2563eb] text-white flex items-center justify-center">
                  <ScanLine className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-extrabold text-slate-800">৩. OMR মূল্যায়ন 3.0</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong>Scan Now</strong> অথবা <strong>OMR মূল্যায়ন</strong> মেনুতে গিয়ে খাতার ছবি
                  আপলোড বা ক্যামেরায় তুলুন, টোকেন নির্বাচন করুন এবং <strong>Evaluate Now!</strong> বাটনে
                  ক্লিক করুন।
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2 text-xs text-emerald-950">
              <div className="flex items-center gap-1.5 font-extrabold">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>সঠিক স্ক্যানিংয়ের নিয়মাবলী</span>
              </div>
              <ul className="space-y-1.5 font-medium">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>বৃত্তাকার ঘরগুলো কালো বলপয়েন্ট কলম দিয়ে সম্পূর্ণভাবে ভরাট করুন।</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>চার কোণার কালো মার্কারগুলো ছবি তোলার সময় অবশ্যই ফ্রেমের ভেতরে পরিষ্কার রাখুন।</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>উত্তরপত্র ভাঁজ করবেন না এবং লাল বক্সের ভেতরে কোনো দাগ দেবেন না।</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
