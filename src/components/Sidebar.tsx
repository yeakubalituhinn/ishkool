import React from "react";
import { 
  Home, LayoutGrid, Sparkles, BookOpen, History, Users, School, Crown,
  HelpCircle, CircleDot, Key, CheckCircle, Phone, MessageSquare, Menu, X, Landmark,
  PlusCircle, Database, Presentation, Award, LogIn, LogOut, ScanLine, Laptop, ListChecks, FileSpreadsheet, SlidersHorizontal, Settings, ScanText, ShieldCheck, Lock
} from "lucide-react";
import { SchoolProfile } from "../types";
import IshkoolLogo from "./IshkoolLogo";
import { requiresInstitutionLogin } from "../config/access";

export type SidebarTab = 
  | "home"
  | "dashboard"
  | "generator"
  | "question_studio"
  | "question_builder"
  | "manual_creator"
  | "tutorial"
  | "question_bank"
  | "admin_panel"
  | "ai_extractor"
  | "auto_seed"
  | "bulk_import"
  | "personal_db"
  | "smartboard"
  | "certificate"
  | "history"
  | "online_exam"
  | "online_portal"
  | "student_mgt"
  | "institution"
  | "settings"
  | "subscription"
  | "omr_tutorial"
  | "omr_create"
  | "omr_quick"
  | "omr_token"
  | "omr_eval"
  | "contact"
  | "feedback";

interface SidebarProps {
  currentTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  schoolProfile: SchoolProfile | null;
  schoolLogo: string | null;
  isOpen: boolean;
  onClose: () => void;
  authUser?: { uid: string; email: string | null; displayName: string | null; photoURL: string | null } | null;
  userRole?: string | null;
  onSignIn?: () => void;
  onSignOut?: () => void;
}

interface SidebarItem {
  id: SidebarTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface SidebarGroup {
  title: string;
  items: SidebarItem[];
}

export default function Sidebar({
  currentTab,
  onTabChange,
  schoolProfile,
  schoolLogo,
  isOpen,
  onClose,
  authUser,
  userRole,
  onSignIn,
  onSignOut
}: SidebarProps) {

  const sidebarGroups: SidebarGroup[] = [
    {
      title: "সার্বিক চিত্র",
      items: [
        { id: "home", label: "হোমপেইজ", icon: Home },
        { id: "dashboard", label: "ড্যাশবোর্ড", icon: LayoutGrid },
        { id: "generator", label: "এআই দিয়ে ১ ক্লিকে প্রশ্ন তৈরি", icon: Sparkles },
        { id: "question_studio", label: "প্রশ্নব্যাংক থেকে প্রশ্ন তৈরি", icon: SlidersHorizontal },
        { id: "question_builder", label: "ব্যাচ প্রশ্ন তৈরি", icon: ListChecks },
        { id: "manual_creator", label: "ম্যানুয়াল প্রশ্ন তৈরি", icon: PlusCircle },
        { id: "tutorial", label: "টিউটোরিয়াল", icon: BookOpen },
        { id: "personal_db", label: "পার্সোনাল ডেটাবেজ", icon: Database },
        { id: "smartboard", label: "স্মার্টবোর্ড ও স্লাইড", icon: Presentation },
      ]
    },
    ...(!authUser || userRole === "ADMIN"
      ? [
          {
            title: "অ্যাডমিন প্যানেল",
            items: [
              { id: "admin_panel" as SidebarTab, label: "অ্যাডমিন কন্ট্রোল প্যানেল", icon: ShieldCheck },
              { id: "ai_extractor" as SidebarTab, label: "AI এক্সট্র্যাক্টর (ছবি/PDF)", icon: ScanText },
              { id: "bulk_import" as SidebarTab, label: "আপলোড (PDF/ছবি/TXT/Excel/JSON)", icon: FileSpreadsheet },
              { id: "auto_seed" as SidebarTab, label: "NCTB অটো-সিড", icon: Sparkles },
            ],
          },
        ]
      : []),
    {
      title: "ব্যবস্থাপনা",
      items: [
        { id: "history", label: "আমার তৈরি প্রশ্ন", icon: History },
        { id: "online_exam", label: "অনলাইন পরীক্ষা", icon: AwardIcon }, // custom helper below
        { id: "online_portal", label: "ব্যাচ ও কুইক পরীক্ষা", icon: Laptop },
        { id: "certificate", label: "সনদপত্র তৈরি", icon: Award },
        { id: "student_mgt", label: "শিক্ষার্থী ও রিপোর্ট", icon: Users },
      ]
    },
    {
      title: "প্রতিষ্ঠান সংক্রান্ত",
      items: [
        { id: "institution", label: "আমার প্রতিষ্ঠান", icon: School },
        { id: "settings", label: "সেটিংস ও ফন্ট", icon: Settings },
        { id: "subscription", label: "আমার সাবস্ক্রিপশন", icon: Crown },
      ]
    },
    {
      title: "OMR সংক্রান্ত",
      items: [
        { id: "omr_tutorial", label: "OMR টিউটোরিয়াল", icon: HelpCircle },
        { id: "omr_create", label: "OMR তৈরি", icon: CircleDot },
        { id: "omr_quick", label: "OMR শিট ও Evaluator", icon: ScanLine },
        { id: "omr_token", label: "OMR টোকেন", icon: Key },
        { id: "omr_eval", label: "OMR মূল্যায়ন", icon: CheckCircle },
      ]
    },
    {
      title: "হেল্প লাইন",
      items: [
        { id: "contact", label: "যোগাযোগ", icon: Phone },
        { id: "feedback", label: "মতামত", icon: MessageSquare },
      ]
    }
  ];

  const handleItemClick = (tabId: SidebarTab) => {
    onTabChange(tabId);
    onClose();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-[#14532d]/55 z-40 lg:hidden backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container: Turf Green + Olive */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-[min(85vw,17rem)] lg:w-60 xl:w-64 bg-gradient-to-b from-[#14532d] via-[#1b5e2e] to-[#3f4f16] text-white flex flex-col h-full border-r border-lime-200/20 shadow-xl
        transition-transform duration-300 transform lg:translate-x-0 lg:static lg:h-screen lg:shrink-0
        ${isOpen ? "translate-x-0" : "-translate-x-full"}
      `}>
        {/* Header/Brand Section */}
        <div className="p-4 border-b border-lime-100/15 flex items-center justify-between shrink-0 bg-[#0f3f22]/60">
          <button
            type="button"
            onClick={() => {
              handleItemClick("home");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="text-left rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-lime-300/70 hover:opacity-90 transition cursor-pointer"
            title="হোমপেইজে যান"
          >
            <IshkoolLogo size="md" dark />
          </button>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 text-lime-100 hover:text-white lg:hidden cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sidebar Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5 scrollbar-thin scrollbar-thumb-lime-200/25">
          {sidebarGroups.map((group, gIdx) => (
            <div key={gIdx} className="space-y-1.5">
              <h3 className="px-3 text-[10px] font-bold text-lime-200/75 uppercase tracking-widest mb-1 font-sans">
                {group.title}
              </h3>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentTab === item.id;
                  const isLocked = !authUser && requiresInstitutionLogin(item.id);
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(item.id)}
                      title={isLocked ? "অ্যাক্সেস নিতে প্রতিষ্ঠান প্রোফাইলে লগইন করুন" : undefined}
                      className={`
                        w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold font-sans transition-all cursor-pointer text-left
                        ${isActive 
                          ? "bg-gradient-to-r from-[#4d7c0f]/60 to-[#15803d]/45 text-white ring-1 ring-lime-300/45 shadow-sm" 
                          : "text-lime-50/90 hover:bg-lime-100/12 hover:text-white"
                        }
                      `}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-lime-200" : "text-lime-100/75"}`} />
                      <span className="flex-1 min-w-0 truncate">{item.label}</span>
                      {isLocked && (
                        <Lock className="w-3.5 h-3.5 shrink-0 text-lime-200/90" aria-label="লগইন প্রয়োজন" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Account & School Profile Footer */}
        <div className="p-3 bg-[#2b380f]/65 border-t border-lime-100/15 shrink-0 space-y-2.5">
          {authUser ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 rounded-xl bg-white/10 border border-lime-100/20 p-2 backdrop-blur-xs">
                {authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt={authUser.displayName || "Teacher"}
                    className="w-9 h-9 rounded-lg object-cover border border-lime-200/50 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-lg bg-lime-200 text-[#14532d] flex items-center justify-center font-bold text-sm shrink-0">
                    {(authUser.displayName || authUser.email || "T").substring(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-lime-300 shrink-0" />
                    <p className="text-[11px] font-bold text-white truncate leading-tight">
                      {authUser.displayName || schoolProfile?.teacherName || "শিক্ষক অ্যাকাউন্ট"}
                    </p>
                    {userRole === "ADMIN" && (
                      <span className="px-1.5 py-0.5 rounded bg-lime-300/25 border border-lime-200/50 text-lime-100 text-[8px] font-extrabold shrink-0 leading-none">
                        অ্যাডমিন
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-lime-100/80 truncate leading-tight mt-0.5">
                    {authUser.email || schoolProfile?.schoolName}
                  </p>
                </div>
              </div>
              {onSignOut && (
                <button
                  type="button"
                  onClick={() => {
                    onSignOut();
                    onClose();
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-[#881337] border border-lime-100/20 hover:border-rose-400/60 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>লগ আউট করুন</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 px-1">
                {schoolLogo ? (
                  <img
                    src={schoolLogo}
                    alt="School logo"
                    className="w-8 h-8 rounded-lg object-contain bg-white border border-lime-100/40 p-0.5 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-[#4d7c0f]/55 flex items-center justify-center font-bold text-xs shrink-0 text-white border border-lime-200/35">
                    ডে
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-white truncate leading-tight">
                    ডেমো আদর্শ উচ্চ বিদ্যালয়
                  </p>
                  <p className="text-[9px] text-lime-100/80 truncate leading-tight mt-0.5">
                    অতিথি মোড • লগইন করা নেই
                  </p>
                </div>
              </div>
              {onSignIn && (
                <button
                  type="button"
                  onClick={() => {
                    onSignIn();
                    onClose();
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-lime-200 to-emerald-200 hover:from-lime-100 hover:to-emerald-100 text-[#14532d] text-[11px] font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>লগইন / অ্যাকাউন্ট</span>
                </button>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

// Award helper for Online Exam
function AwardIcon({ className }: { className?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="24" 
      height="24" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="M12 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />
      <path d="M12 2v3" />
      <path d="M12 19v3" />
      <path d="M18 12h3" />
      <path d="M3 12h3" />
      <path d="M18.36 5.64l-2.12 2.12" />
      <path d="M7.76 16.24l-2.12 2.12" />
      <path d="M18.36 18.36l-2.12-2.12" />
      <path d="M7.76 7.76L5.64 5.64" />
    </svg>
  );
}
