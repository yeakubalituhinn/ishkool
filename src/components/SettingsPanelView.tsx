import React, { useEffect, useRef, useState } from "react";
import {
  Settings,
  School,
  MapPin,
  User,
  Upload,
  Trash2,
  Type,
  Save,
  Check,
  AlertCircle,
  RotateCcw,
  FileType,
  Sparkles,
} from "lucide-react";
import { SchoolProfile } from "../types";
import {
  FONT_PRESET_OPTIONS,
  FontPresetId,
  FontSettings,
  DEFAULT_FONT_SETTINGS,
  loadFontSettings,
  saveFontSettings,
  resolveFontCssStack,
} from "../utils/customFont";

interface SettingsPanelViewProps {
  schoolProfile: SchoolProfile | null;
  onProfileSave: (profile: SchoolProfile) => void;
  schoolLogo: string | null;
  onLogoChange: (base64: string | null) => void;
  defaultSchoolName?: string;
  defaultSchoolAddress?: string;
}

const DEFAULT_NAME = "ইশকুল আদর্শ উচ্চ বিদ্যালয়";
const DEFAULT_ADDRESS = "জগন্নাথপুর, সুনামগঞ্জ, সিলেট";

export default function SettingsPanelView({
  schoolProfile,
  onProfileSave,
  schoolLogo,
  onLogoChange,
  defaultSchoolName = DEFAULT_NAME,
  defaultSchoolAddress = DEFAULT_ADDRESS,
}: SettingsPanelViewProps) {
  const logoInputRef = useRef<HTMLInputElement>(null);
  const fontInputRef = useRef<HTMLInputElement>(null);

  const [schoolName, setSchoolName] = useState(
    schoolProfile?.schoolName || defaultSchoolName
  );
  const [schoolAddress, setSchoolAddress] = useState(
    schoolProfile?.schoolAddress || defaultSchoolAddress
  );
  const [teacherName, setTeacherName] = useState(
    schoolProfile?.teacherName || ""
  );

  const [fontSettings, setFontSettings] = useState<FontSettings>(() =>
    loadFontSettings()
  );

  const [logoError, setLogoError] = useState<string | null>(null);
  const [fontError, setFontError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (schoolProfile) {
      setSchoolName(schoolProfile.schoolName || defaultSchoolName);
      setSchoolAddress(schoolProfile.schoolAddress || defaultSchoolAddress);
      setTeacherName(schoolProfile.teacherName || "");
    }
  }, [schoolProfile, defaultSchoolName, defaultSchoolAddress]);

  const showSaved = (msg: string) => {
    setSavedBanner(msg);
    setTimeout(() => setSavedBanner(null), 3500);
  };

  const handleSaveAll = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = schoolName.trim() || defaultSchoolName;
    const cleanedAddress = schoolAddress.trim() || defaultSchoolAddress;

    onProfileSave({
      schoolName: cleanedName,
      schoolAddress: cleanedAddress,
      teacherName: teacherName.trim(),
    });
    saveFontSettings(fontSettings);
    showSaved("স্কুলের তথ্য ও ডিফল্ট ফন্ট সেটিংস সফলভাবে সংরক্ষিত হয়েছে!");
  };

  const handleLogoUpload = (file: File) => {
    setLogoError(null);
    if (!file.type.startsWith("image/")) {
      setLogoError("দয়া করে একটি সঠিক ইমেজ ফাইল (PNG, JPG, WebP) নির্বাচন করুন।");
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      setLogoError("লোগো ফাইলের সাইজ সর্বোচ্চ ১.৫ MB হতে পারবে।");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) {
        onLogoChange(ev.target.result as string);
        showSaved("স্কুলের লোগো আপডেট হয়েছে!");
      }
    };
    reader.onerror = () => setLogoError("লোগো ফাইলটি পড়তে সমস্যা হয়েছে।");
    reader.readAsDataURL(file);
  };

  const handleFontFileUpload = (file: File) => {
    setFontError(null);
    const lower = file.name.toLowerCase();
    if (
      !lower.endsWith(".ttf") &&
      !lower.endsWith(".otf") &&
      !lower.endsWith(".woff") &&
      !lower.endsWith(".woff2")
    ) {
      setFontError("শুধুমাত্র .ttf, .otf, .woff অথবা .woff2 ফন্ট ফাইল আপলোড করা যাবে।");
      return;
    }
    if (file.size > 2.2 * 1024 * 1024) {
      setFontError("ব্রাউজারে সংরক্ষণের জন্য ফন্ট ফাইলের সাইজ সর্বোচ্চ ২.২ MB হতে পারবে।");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === "string") {
        const baseName = file.name.replace(/\.(ttf|otf|woff2?)$/i, "");
        const next: FontSettings = {
          defaultFont: "custom",
          customFontName: fontSettings.customFontName.trim() || baseName,
          customFontDataUrl: ev.target.result,
          customFontFileName: file.name,
        };
        setFontSettings(next);
        saveFontSettings(next);
        showSaved(`কাস্টম ফন্ট “${file.name}” সফলভাবে যুক্ত হয়েছে!`);
      }
    };
    reader.onerror = () => setFontError("ফন্ট ফাইলটি পড়তে সমস্যা হয়েছে।");
    reader.readAsDataURL(file);
  };

  const handleClearCustomFont = () => {
    const next: FontSettings = {
      ...DEFAULT_FONT_SETTINGS,
      defaultFont: "solaimanlipi",
    };
    setFontSettings(next);
    saveFontSettings(next);
    showSaved("ডিফল্ট ফন্ট পুনরায় SolaimanLipi / Noto Sans (Unicode)-এ সেট করা হয়েছে।");
  };

  const previewFontCss = resolveFontCssStack(
    fontSettings.defaultFont,
    fontSettings
  );

  return (
    <div className="space-y-6 font-sans text-left max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white flex items-center justify-center shadow-sm">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              প্রতিষ্ঠান ও ফন্ট সেটিংস
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              স্কুলের নাম, লোগো, ঠিকানা ও ডিফল্ট বাংলা ফন্ট (SutonnyMJ / কাস্টম ফন্ট) এখান থেকে নিয়ন্ত্রণ করুন।
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setSchoolName(defaultSchoolName);
            setSchoolAddress(defaultSchoolAddress);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          ডিফল্ট ঠিকানা বসান
        </button>
      </div>

      {savedBanner && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 shadow-3xs">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      <form onSubmit={handleSaveAll} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left column: School Info + Logo */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2.5 flex items-center gap-2">
              <School className="w-4 h-4 text-teal-600" />
              প্রতিষ্ঠানের তথ্য ও ব্র্যান্ডিং
            </h3>

            <div className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5">
                  <School className="w-3.5 h-3.5 text-teal-600" />
                  স্কুল / প্রতিষ্ঠানের নাম <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="ইশকুল আদর্শ উচ্চ বিদ্যালয়"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-teal-500 focus:outline-none text-sm font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-teal-600" />
                  ঠিকানা (প্রশ্নপত্রের হেডারে দেখাবে)
                </label>
                <input
                  type="text"
                  value={schoolAddress}
                  onChange={(e) => setSchoolAddress(e.target.value)}
                  placeholder="জগন্নাথপুর, সুনামগঞ্জ, সিলেট"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-teal-500 focus:outline-none text-sm font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-teal-600" />
                  প্রধান শিক্ষক / শিক্ষকের নাম
                </label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder="যেমন: প্রধান শিক্ষক"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-teal-500 focus:outline-none text-sm font-medium text-slate-800"
                />
              </div>
            </div>

            {/* Logo uploader */}
            <div className="pt-2 space-y-2">
              <label className="text-xs font-bold text-slate-600 block">
                প্রতিষ্ঠানের লোগো
              </label>
              <div className="flex flex-wrap items-center gap-4 p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/60">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleLogoUpload(f);
                  }}
                />
                {schoolLogo ? (
                  <img
                    src={schoolLogo}
                    alt="স্কুল লোগো"
                    className="w-16 h-16 rounded-xl border border-slate-200 bg-white p-1.5 object-contain shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-400 shrink-0">
                    <School className="w-7 h-7" />
                  </div>
                )}

                <div className="flex-1 min-w-[180px] space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer transition"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {schoolLogo ? "লোগো পরিবর্তন" : "লোগো আপলোড"}
                    </button>
                    {schoolLogo && (
                      <button
                        type="button"
                        onClick={() => {
                          onLogoChange(null);
                          showSaved("লোগো সরানো হয়েছে।");
                        }}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        মুছে ফেলুন
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    PNG, JPG বা WebP (সর্বোচ্চ ১.৫ MB) — সব প্রশ্নপত্র ও সনদপত্রে স্বয়ংক্রিয়ভাবে যুক্ত হবে।
                  </p>
                </div>
              </div>
              {logoError && (
                <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {logoError}
                </div>
              )}
            </div>
          </div>

          {/* Font Settings Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2.5 flex items-center gap-2">
              <Type className="w-4 h-4 text-teal-600" />
              ডিফল্ট বাংলা ফন্ট ও কাস্টম ফন্ট
            </h3>

            <div className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  ডিফল্ট প্রশ্নপত্র ফন্ট নির্বাচন করুন
                </label>
                <select
                  value={fontSettings.defaultFont}
                  onChange={(e) => {
                    const nextFont = e.target.value as FontPresetId;
                    setFontSettings((prev) => ({ ...prev, defaultFont: nextFont }));
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-teal-500 focus:outline-none text-sm font-bold text-slate-800 cursor-pointer"
                >
                  {FONT_PRESET_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Custom Font Name */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/90 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                    <FileType className="w-4 h-4 text-teal-600" />
                    কাস্টম ফন্ট সেটআপ (SutonnyMJ বা যেকোনো বাংলা ফন্ট)
                  </span>
                  {(fontSettings.customFontDataUrl || fontSettings.customFontName) && (
                    <button
                      type="button"
                      onClick={handleClearCustomFont}
                      className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      রিসেট
                    </button>
                  )}
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">
                    ফন্টের নাম লিখুন (যেমন: SutonnyMJ, Nikosh, Kalpurush)
                  </label>
                  <input
                    type="text"
                    value={fontSettings.customFontName}
                    onChange={(e) =>
                      setFontSettings((prev) => ({
                        ...prev,
                        customFontName: e.target.value,
                        defaultFont: e.target.value.trim() ? "custom" : prev.defaultFont,
                      }))
                    }
                    placeholder="উদা: SutonnyMJ বা Nikosh"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:border-teal-500 focus:outline-none text-xs font-semibold text-slate-800"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={fontInputRef}
                    type="file"
                    accept=".ttf,.otf,.woff,.woff2"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFontFileUpload(f);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fontInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold cursor-pointer transition"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    ফন্ট ফাইল আপলোড (.ttf / .otf / .woff2)
                  </button>
                  {fontSettings.customFontFileName && (
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                      সংযুক্ত: {fontSettings.customFontFileName}
                    </span>
                  )}
                </div>

                {fontError && (
                  <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {fontError}
                  </div>
                )}

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  <strong>টিপস:</strong> ডিফল্ট হিসেবে বিশুদ্ধ Unicode ফন্ট <strong>SolaimanLipi / Noto Sans Bengali</strong> সেট করা আছে, যাতে <code className="font-mono">i, ii, iii</code>, <code className="font-mono">—</code>, <code className="font-mono">×</code> ও <code className="font-mono">m/s²</code> কখনো ভেঙে না যায়। Bijoy ANSI ফন্ট (<strong>SutonnyMJ</strong>) Unicode টেক্সটে বসালে অক্ষর ভেঙে যেতে পারে।
                </p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white py-3 rounded-xl text-sm font-extrabold flex items-center justify-center gap-2 shadow-md shadow-teal-600/20 cursor-pointer transition"
          >
            <Save className="w-4 h-4" />
            সব সেটিংস সংরক্ষণ করুন
          </button>
        </div>

        {/* Right column: Live Question Paper Header & Font Preview */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-4 lg:sticky lg:top-20">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                লাইভ প্রশ্নপত্র প্রিভিউ
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                {fontSettings.defaultFont === "custom"
                  ? fontSettings.customFontName || "কাস্টম ফন্ট"
                  : FONT_PRESET_OPTIONS.find((f) => f.id === fontSettings.defaultFont)?.label || "SutonnyMJ"}
              </span>
            </div>

            <div
              className="border border-slate-300 rounded-xl p-5 bg-white text-slate-900 shadow-inner space-y-3"
              style={{ fontFamily: previewFontCss }}
            >
              <div className="border-b-2 border-slate-800 pb-3 text-center space-y-1">
                <div className="flex items-center justify-center gap-2.5">
                  {schoolLogo && (
                    <img
                      src={schoolLogo}
                      alt="Logo"
                      className="w-10 h-10 object-contain"
                    />
                  )}
                  <div>
                    <h4 className="text-lg font-extrabold leading-tight">
                      {schoolName || defaultSchoolName}
                    </h4>
                    <p className="text-xs text-slate-600 font-medium">
                      {schoolAddress || defaultSchoolAddress}
                    </p>
                  </div>
                </div>
                <p className="text-xs font-semibold pt-1">
                  বার্ষিক পরীক্ষা — ২০২৬ • নবম শ্রেণি
                </p>
                <div className="flex justify-between text-[11px] font-bold pt-1">
                  <span>সময়: ৪০ মিনিট</span>
                  <span>পূর্ণমান: ৩০</span>
                </div>
              </div>

              <div className="space-y-1.5 text-sm leading-relaxed">
                <p className="font-semibold">
                  ০১। বাংলা ভাষার প্রথম সার্থক উপন্যাস কোনটি?
                </p>
                <div className="grid grid-cols-2 gap-1 pl-4 text-xs">
                  <span>(ক) দুর্গেশনন্দিনী</span>
                  <span>(খ) কপালকুণ্ডলা</span>
                  <span>(গ) বিষবৃক্ষ</span>
                  <span>(ঘ) কৃষ্ণকান্তের উইল</span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-200 text-center">
                সংখ্যা নমুনা: ০ ১ ২ ৩ ৪ ৫ ৬ ৭ ৮ ৯ • Ishkool
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
