import React, { useState, useRef, useEffect } from "react";
import { 
  School, MapPin, User, Upload, Trash2, Check, AlertCircle, Save, Sparkles, Building2, HelpCircle
} from "lucide-react";
import { SchoolProfile } from "../types";

interface MyInstitutionViewProps {
  schoolProfile: SchoolProfile | null;
  onProfileSave: (profile: SchoolProfile) => void;
  schoolLogo: string | null;
  onLogoChange: (base64: string | null) => void;
}

export default function MyInstitutionView({
  schoolProfile,
  onProfileSave,
  schoolLogo,
  onLogoChange
}: MyInstitutionViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [profileForm, setProfileForm] = useState<SchoolProfile>({
    schoolName: schoolProfile?.schoolName || "",
    schoolAddress: schoolProfile?.schoolAddress || "",
    teacherName: schoolProfile?.teacherName || ""
  });

  useEffect(() => {
    if (schoolProfile) {
      setProfileForm(schoolProfile);
    }
  }, [schoolProfile]);

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileForm.schoolName.trim()) return;
    onProfileSave(profileForm);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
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
    <div className="space-y-6 font-sans text-left">
      <div>
        <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">আমার প্রতিষ্ঠান ও প্রোফাইল</h2>
        <p className="text-xs text-slate-500 mt-0.5">আপনার স্কুল/মাদ্রাসার বিবরণ এবং লোগো সংরক্ষণ করে রাখুন যা স্বয়ংক্রিয়ভাবে প্রশ্নপত্রে যুক্ত হবে।</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        
        {/* Profile Card Form */}
        <div className="md:col-span-7 bg-white p-6 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest border-b pb-2 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-teal-700" />
            প্রতিষ্ঠান বিবরণী
          </h3>

          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1 flex items-center gap-1">
                <School className="w-3.5 h-3.5" />
                প্রতিষ্ঠানের নাম <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={profileForm.schoolName}
                onChange={(e) => setProfileForm({ ...profileForm, schoolName: e.target.value })}
                placeholder="উদা: ইশকুল আদর্শ উচ্চ বিদ্যালয়"
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50 font-sans font-semibold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                প্রতিষ্ঠানের ঠিকানা / সাব-হেডার
              </label>
              <input
                type="text"
                value={profileForm.schoolAddress}
                onChange={(e) => setProfileForm({ ...profileForm, schoolAddress: e.target.value })}
                placeholder="উদা: জগন্নাথপুর, সুনামগঞ্জ, সিলেট"
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50 font-sans font-semibold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1 flex items-center gap-1">
                <User className="w-3.5 h-3.5" />
                শিক্ষকের নাম
              </label>
              <input
                type="text"
                value={profileForm.teacherName}
                onChange={(e) => setProfileForm({ ...profileForm, teacherName: e.target.value })}
                placeholder="উদা: ড. মোঃ রফিকুল ইসলাম"
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50 font-sans font-semibold"
              />
            </div>

            {saveSuccess && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-150 rounded-xl text-emerald-800 text-[10px] font-bold flex items-center gap-1 animate-fade-in">
                <Check className="w-4 h-4 text-emerald-600" />
                আপনার প্রতিষ্ঠানের প্রোফাইল সফলভাবে আপডেট করা হয়েছে!
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs py-2 px-4 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              প্রোফাইল আপডেট করুন
            </button>
          </form>
        </div>

        {/* Logo Upload Card */}
        <div className="md:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-3xs space-y-4 text-center">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest border-b pb-2 text-left">স্কুলের অফিসিয়াল লোগো</h3>

          <div
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl p-6 transition-all relative min-h-[180px] flex flex-col justify-center items-center gap-3 ${
              dragActive 
                ? "border-teal-500 bg-teal-50/40" 
                : schoolLogo 
                ? "border-slate-250 bg-slate-50/30" 
                : "border-slate-200 hover:border-slate-300 bg-slate-50/50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            {schoolLogo ? (
              <div className="space-y-3">
                <img 
                  src={schoolLogo} 
                  alt="School Logo" 
                  className="w-16 h-16 object-contain rounded-xl border border-slate-200 bg-white p-1.5 mx-auto"
                />
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-500 font-bold block">লোগো সংযুক্ত রয়েছে</span>
                  <button
                    type="button"
                    onClick={() => onLogoChange(null)}
                    className="text-[10px] text-rose-500 hover:text-rose-600 font-bold flex items-center gap-1 mx-auto cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> লোগো ডিলিট করুন
                  </button>
                </div>
              </div>
            ) : (
              <div onClick={() => fileInputRef.current?.click()} className="cursor-pointer space-y-2 text-slate-400">
                <Upload className="w-8 h-8 mx-auto" />
                <div className="space-y-0.5">
                  <span className="text-xs text-slate-650 font-bold block">লোগো ড্র্যাগ করুন বা ক্লিক করুন</span>
                  <span className="text-[9px] text-slate-400 block font-sans">সর্বোচ্চ ১.৫ এমবি | JPG, PNG</span>
                </div>
              </div>
            )}
          </div>

          {logoError && (
            <div className="p-2 bg-rose-50 text-rose-700 rounded-xl text-[9px] font-bold flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
              <span>{logoError}</span>
            </div>
          )}

          <div className="bg-teal-50/40 p-3 rounded-xl border border-teal-100 text-teal-900 text-[10px] leading-relaxed flex gap-2 text-left">
            <Sparkles className="w-4 h-4 shrink-0 text-teal-700" />
            <span>লোগো আপলোড করা থাকলে এটি স্বয়ংক্রিয়ভাবে প্রতিটি নতুন পিডিএফ প্রশ্নপত্রের মাথায় স্কুলের নামের সাথে প্রিন্ট হবে।</span>
          </div>
        </div>

      </div>
    </div>
  );
}
