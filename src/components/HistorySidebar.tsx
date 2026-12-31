import React, { useRef, useState, useEffect } from "react";
import { 
  History, Upload, Trash2, Eye, Edit3, Image, FileText, Check, AlertCircle, X, Download,
  User, MapPin, School, Save, Edit2
} from "lucide-react";
import { GeneratorParams, QuestionPaper, SchoolProfile } from "../types";

interface HistoryItem {
  id: string;
  timestamp: string;
  params: GeneratorParams;
  paper: QuestionPaper;
}

interface HistorySidebarProps {
  history: HistoryItem[];
  onSelectHistory: (item: HistoryItem) => void;
  onReEditHistory: (item: HistoryItem) => void;
  onDeleteHistory: (id: string) => void;
  schoolLogo: string | null;
  onLogoChange: (base64: string | null) => void;
  schoolProfile: SchoolProfile | null;
  onProfileSave: (profile: SchoolProfile) => void;
}

export default function HistorySidebar({
  history,
  onSelectHistory,
  onReEditHistory,
  onDeleteHistory,
  schoolLogo,
  onLogoChange,
  schoolProfile,
  onProfileSave
}: HistorySidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  // Profile Edit State
  const [isEditingProfile, setIsEditingProfile] = useState(!schoolProfile);
  const [profileForm, setProfileForm] = useState<SchoolProfile>({
    schoolName: schoolProfile?.schoolName || "",
    schoolAddress: schoolProfile?.schoolAddress || "",
    teacherName: schoolProfile?.teacherName || ""
  });

  // Sync profile form state when prop changes
  useEffect(() => {
    if (schoolProfile) {
      setProfileForm(schoolProfile);
      setIsEditingProfile(false);
    } else {
      setIsEditingProfile(true);
    }
  }, [schoolProfile]);

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileForm.schoolName.trim()) return;
    onProfileSave(profileForm);
    setIsEditingProfile(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    setLogoError(null);
    if (!file.type.startsWith("image/")) {
      setLogoError("দয়া করে একটি সঠিক ইমেজ ফাইল (PNG, JPG) নির্বাচন করুন।");
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      setLogoError("ফাইলের সাইজ ১.৫ মেগাবাইটের কম হতে হবে।");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        onLogoChange(event.target.result as string);
      }
    };
    reader.onerror = () => {
      setLogoError("ফাইলটি লোড করতে সমস্যা হয়েছে।");
    };
    reader.readAsDataURL(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* 0. Teacher & School Profile Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center justify-between mb-3.5 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-teal-50 text-teal-700 shrink-0">
              <School className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-800">শিক্ষক ও স্কুল প্রোফাইল</h3>
              <p className="text-[10px] text-slate-400">প্রশ্নপত্রে স্বয়ংক্রিয়ভাবে তথ্য যুক্ত করতে</p>
            </div>
          </div>
          {schoolProfile && !isEditingProfile && (
            <button
              onClick={() => setIsEditingProfile(true)}
              className="p-1 text-teal-600 hover:text-teal-800 transition-colors rounded hover:bg-slate-100 cursor-pointer"
              title="প্রোফাইল এডিট করুন"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isEditingProfile ? (
          <form onSubmit={handleProfileSubmit} className="space-y-3.5">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">শিক্ষকের নাম (ঐচ্ছিক)</label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={profileForm.teacherName}
                  onChange={(e) => setProfileForm(prev => ({ ...prev, teacherName: e.target.value }))}
                  placeholder="উদা: আব্দুল করিম"
                  className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500/10 bg-slate-50/50"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">প্রতিষ্ঠানের নাম <span className="text-rose-500">*</span></label>
              <div className="relative">
                <School className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  required
                  value={profileForm.schoolName}
                  onChange={(e) => setProfileForm(prev => ({ ...prev, schoolName: e.target.value }))}
                  placeholder="উদা: ইশকুল আদর্শ উচ্চ বিদ্যালয়"
                  className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500/10 bg-slate-50/50"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">প্রতিষ্ঠানের ঠিকানা / সাব-হেডার</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={profileForm.schoolAddress}
                  onChange={(e) => setProfileForm(prev => ({ ...prev, schoolAddress: e.target.value }))}
                  placeholder="উদা: জগন্নাথপুর, সুনামগঞ্জ, সিলেট"
                  className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500/10 bg-slate-50/50"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={!profileForm.schoolName.trim()}
                className="flex-1 py-1.5 bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1 transition-all cursor-pointer shadow-3xs"
              >
                <Save className="w-3.5 h-3.5" />
                সংরক্ষণ করুন
              </button>
              {schoolProfile && (
                <button
                  type="button"
                  onClick={() => {
                    setProfileForm(schoolProfile);
                    setIsEditingProfile(false);
                  }}
                  className="px-2.5 py-1.5 bg-slate-105 hover:bg-slate-200 text-slate-600 rounded-xl text-xs transition-all cursor-pointer"
                >
                  বাতিল
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="p-3 bg-teal-50/40 rounded-xl border border-teal-100/60 space-y-2.5">
              {schoolProfile?.teacherName && (
                <div className="flex items-center gap-2 text-xs">
                  <User className="w-4 h-4 text-teal-600 shrink-0" />
                  <div>
                    <span className="text-[10px] block text-slate-400 font-semibold leading-none mb-0.5">শিক্ষক</span>
                    <span className="font-bold text-slate-800 leading-normal">{schoolProfile.teacherName}</span>
                  </div>
                </div>
              )}
              
              <div className="flex items-center gap-2 text-xs">
                <School className="w-4 h-4 text-teal-600 shrink-0" />
                <div>
                  <span className="text-[10px] block text-slate-400 font-semibold leading-none mb-0.5">প্রতিষ্ঠানের নাম</span>
                  <span className="font-bold text-slate-800 leading-normal">{schoolProfile?.schoolName}</span>
                </div>
              </div>

              {schoolProfile?.schoolAddress && (
                <div className="flex items-center gap-2 text-xs">
                  <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
                  <div>
                    <span className="text-[10px] block text-slate-400 font-semibold leading-none mb-0.5">ঠিকানা / সাব-হেডার</span>
                    <span className="font-medium text-slate-600 leading-normal">{schoolProfile.schoolAddress}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="text-[10px] text-slate-450 flex items-center gap-1 bg-slate-50 p-2 rounded-lg border border-slate-150">
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>প্রশ্নপত্র তৈরি করার সময় এই তথ্যসমূহ স্বয়ংক্রিয়ভাবে যুক্ত হয়ে যাবে।</span>
            </div>
          </div>
        )}
      </div>

      {/* 1. School Logo Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-2 mb-3.5 pb-2.5 border-b border-slate-100">
          <div className="p-1.5 rounded-lg bg-teal-50 text-teal-700 shrink-0">
            <Image className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-800">প্রতিষ্ঠানের লোগো (School Logo)</h3>
            <p className="text-[10px] text-slate-400">পিডিএফ ও প্রশ্নপত্রের হেডারে যুক্ত হবে</p>
          </div>
        </div>

        {logoError && (
          <div className="mb-3 p-2 bg-rose-50 border border-rose-150 rounded-lg text-[10px] text-rose-700 flex items-start gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{logoError}</span>
          </div>
        )}

        {schoolLogo ? (
          <div className="space-y-3">
            <div className="relative group w-24 h-24 mx-auto bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center p-2 shadow-2xs">
              <img 
                src={schoolLogo} 
                alt="School Logo" 
                className="max-w-full max-h-full object-contain"
                referrerPolicy="no-referrer"
              />
              <button
                type="button"
                onClick={() => onLogoChange(null)}
                className="absolute -top-1.5 -right-1.5 p-1 bg-rose-600 hover:bg-rose-700 text-white rounded-full shadow-md transition-colors cursor-pointer"
                title="লোগো মুছে ফেলুন"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <p className="text-[10px] text-slate-500 text-center">লোগো সফলভাবে আপলোড হয়েছে। এখন প্রশ্নপত্র তৈরি বা ডাউনলোড করলে স্বয়ংক্রিয়ভাবে এটি যুক্ত হয়ে যাবে।</p>
          </div>
        ) : (
          <div
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-2 ${
              dragActive 
                ? "border-teal-500 bg-teal-50/30" 
                : "border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300"
            }`}
          >
            <input 
              ref={fileInputRef}
              type="file" 
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="p-2 rounded-full bg-white border border-slate-150 text-slate-500 shadow-3xs group-hover:text-teal-700">
              <Upload className="w-4 h-4 text-slate-400" />
            </div>
            <div className="space-y-0.5">
              <span className="block text-[11px] font-bold text-slate-700">লোগো ফাইল আপলোড করুন</span>
              <span className="block text-[9px] text-slate-400">ক্লিক করুন অথবা ড্র্যাগ করে আনুন</span>
            </div>
          </div>
        )}
      </div>

      {/* 2. History Section Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center justify-between mb-3.5 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-teal-50 text-teal-700 shrink-0">
              <History className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-800">প্রশ্নপত্র তৈরির ইতিহাস</h3>
              <p className="text-[10px] text-slate-400">পূর্বে জেনারেট করা প্রশ্নসমূহের তালিকা</p>
            </div>
          </div>
          {history.length > 0 && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-teal-50 text-teal-700 font-sans">
              {history.length}টি
            </span>
          )}
        </div>

        {history.length === 0 ? (
          <div className="py-8 px-4 text-center space-y-2 border border-dashed border-slate-150 rounded-xl">
            <FileText className="w-7 h-7 text-slate-350 mx-auto" />
            <p className="text-[11px] text-slate-400 leading-normal">
              এখনো কোনো প্রশ্নপত্র তৈরি করা হয়নি। প্রশ্ন তৈরি করলে স্বয়ংক্রিয়ভাবে এখানে সংরক্ষিত হবে।
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {history.map((item) => (
              <div 
                key={item.id}
                className="p-3 rounded-xl border border-slate-150 hover:border-slate-300 bg-slate-50/30 hover:bg-slate-50/70 transition-all space-y-2 relative group"
              >
                <div className="space-y-0.5">
                  <div className="flex justify-between items-start gap-2">
                    <span className="text-xs font-bold text-slate-850 truncate max-w-[120px]">
                      {item.paper.subject} ({item.paper.classLevel})
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteHistory(item.id)}
                      className="text-slate-300 hover:text-rose-600 transition-colors p-1 rounded hover:bg-slate-100/80 cursor-pointer shrink-0"
                      title="মুছে ফেলুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="block text-[9px] text-slate-450 font-sans">
                    {item.timestamp}
                  </span>
                </div>

                <div className="text-[10px] text-slate-500 font-sans truncate">
                  <span className="font-semibold text-slate-600">স্কুল:</span> {item.paper.schoolName}
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-150/60">
                  <button
                    type="button"
                    onClick={() => onSelectHistory(item)}
                    className="w-full py-1.5 px-2 bg-teal-600 text-white font-bold rounded-lg text-[10px] flex items-center justify-center gap-1 cursor-pointer transition-colors hover:bg-teal-700 bg-teal-600"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    দেখুন/প্রিন্ট
                  </button>
                  <button
                    type="button"
                    onClick={() => onReEditHistory(item)}
                    className="w-full py-1.5 px-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold rounded-lg text-[10px] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                    পুনরায় এডিট
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
