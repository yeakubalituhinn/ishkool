import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ShieldCheck,
  Users,
  BookOpen,
  Crown,
  ScanText,
  FileSpreadsheet,
  Sparkles,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  Search,
  Save,
  X,
  RefreshCw,
  AlertCircle,
  Building2,
  Loader2,
  ToggleLeft,
  ToggleRight,
  MessageSquare,
  CreditCard,
  HardDriveDownload,
} from "lucide-react";
import { authFetch } from "../lib/firebase";
import { SchoolProfile } from "../types";
import AiQuestionExtractorView from "./AiQuestionExtractorView";
import UniversalQuestionUploader from "./UniversalQuestionUploader";
import BulkQuestionImportView from "./BulkQuestionImportView";
import NctbAutoSeedPanel from "./NctbAutoSeedPanel";
import AdminFaqManager from "./AdminFaqManager";
import AdminBillingOffers from "./AdminBillingOffers";
import AdminBackupRestore from "./AdminBackupRestore";

export type AdminSubTab =
  | "users"
  | "billing"
  | "syllabus"
  | "plans"
  | "faqs"
  | "ai_extractor"
  | "bulk_import"
  | "auto_seed"
  | "backup";

interface AdminOverviewStats {
  totalUsers: number;
  approvedUsers: number;
  pendingUsers: number;
  totalQuestions: number;
  totalClasses: number;
  totalSubjects: number;
  totalChapters: number;
  totalPlans: number;
  enabledPlans: number;
}

interface AdminUserRow {
  id: number;
  uid: string;
  name: string;
  email: string;
  institute: string | null;
  role: "ADMIN" | "TEACHER" | "STUDENT";
  plan: string;
  classLimit: string | null;
  approved: boolean;
  statusNote: string | null;
  createdAt: string;
}

interface SyllabusRow {
  id: number;
  className: string;
  subject: string;
  chapter: string;
  sortOrder: number;
  isActive: boolean;
}

interface PlanPermissions {
  allowPdfExport: boolean;
  allowOmr: boolean;
  allowOnlineExam: boolean;
  allowWatermark: boolean;
  allowSmartboard: boolean;
  allowUnlimitedQuestions: boolean;
}

interface PlanRow {
  id: string;
  nameBn: string;
  description: string;
  priceBdt: number;
  periodLabel: string;
  durationDays: number;
  classLimit: string;
  isEnabled: boolean;
  features: string[];
  permissions: PlanPermissions;
  sortOrder: number;
}

interface AdminPanelViewProps {
  initialTab?: AdminSubTab;
  userRole: string | null;
  schoolProfile: SchoolProfile | null;
  schoolLogo: string | null;
  authUser?: { uid: string; email: string | null; displayName: string | null } | null;
  onSignIn?: () => void;
  onUpdateSchoolInfo?: (name: string, address: string) => void;
}

const PERMISSION_LABELS: Array<{ key: keyof PlanPermissions; label: string }> = [
  { key: "allowPdfExport", label: "PDF এক্সপোর্ট" },
  { key: "allowOmr", label: "OMR তৈরি ও মূল্যায়ন" },
  { key: "allowOnlineExam", label: "অনলাইন পরীক্ষা" },
  { key: "allowWatermark", label: "কাস্টম ওয়াটারমার্ক" },
  { key: "allowSmartboard", label: "স্মার্টবোর্ড ও স্লাইড" },
  { key: "allowUnlimitedQuestions", label: "আনলিমিটেড প্রশ্ন" },
];

const DEFAULT_PERMS: PlanPermissions = {
  allowPdfExport: true,
  allowOmr: true,
  allowOnlineExam: false,
  allowWatermark: true,
  allowSmartboard: false,
  allowUnlimitedQuestions: true,
};

export default function AdminPanelView({
  initialTab = "users",
  userRole,
  schoolProfile,
  schoolLogo,
  authUser,
  onSignIn,
  onUpdateSchoolInfo,
}: AdminPanelViewProps) {
  const [activeTab, setActiveTab] = useState<AdminSubTab>(initialTab);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [usersList, setUsersList] = useState<AdminUserRow[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [savingUser, setSavingUser] = useState(false);

  const [syllabusList, setSyllabusList] = useState<SyllabusRow[]>([]);
  const [loadingSyllabus, setLoadingSyllabus] = useState(false);
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>("ALL");
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>("ALL");
  const [newClassName, setNewClassName] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [newChapter, setNewChapter] = useState("");
  const [editingSyllabus, setEditingSyllabus] = useState<SyllabusRow | null>(null);
  const [renameTarget, setRenameTarget] = useState<{
    scope: "class" | "subject";
    className: string;
    oldValue: string;
    newValue: string;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: "syllabus_item" | "syllabus_class" | "syllabus_subject" | "plan";
    id?: number | string;
    className?: string;
    subject?: string;
    label: string;
  } | null>(null);

  const [plansList, setPlansList] = useState<PlanRow[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanRow | null>(null);
  const [isNewPlan, setIsNewPlan] = useState(false);
  const [newFeatureText, setNewFeatureText] = useState("");
  const [savingPlan, setSavingPlan] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const loadOverview = useCallback(async () => {
    const res = await authFetch("/api/admin/overview");
    if (res.ok) {
      const data = await res.json();
      setStats(data.stats || null);
    }
  }, []);

  const loadUsers = useCallback(async (search = "") => {
    setLoadingUsers(true);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const res = await authFetch(`/api/admin/users${q}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "ব্যবহারকারী তালিকা লোড হয়নি।");
      setUsersList(Array.isArray(data.users) ? data.users : []);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    } finally {
      setLoadingUsers(false);
    }
  }, [showNotice]);

  const loadSyllabus = useCallback(async () => {
    setLoadingSyllabus(true);
    try {
      const res = await authFetch("/api/admin/syllabus");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "সিলেবাস লোড হয়নি।");
      setSyllabusList(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    } finally {
      setLoadingSyllabus(false);
    }
  }, [showNotice]);

  const loadPlans = useCallback(async () => {
    setLoadingPlans(true);
    try {
      const res = await authFetch("/api/admin/plans");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "প্যাকেজ তালিকা লোড হয়নি।");
      setPlansList(Array.isArray(data.plans) ? data.plans : []);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    } finally {
      setLoadingPlans(false);
    }
  }, [showNotice]);

  useEffect(() => {
    if (userRole !== "ADMIN") return;
    loadOverview().catch(() => {});
    loadUsers("").catch(() => {});
    loadSyllabus().catch(() => {});
    loadPlans().catch(() => {});
  }, [userRole, loadOverview, loadUsers, loadSyllabus, loadPlans]);

  const classOptions = useMemo(() => {
    return Array.from(new Set(syllabusList.map((r) => r.className)));
  }, [syllabusList]);

  const subjectOptions = useMemo(() => {
    const filtered =
      selectedClassFilter === "ALL"
        ? syllabusList
        : syllabusList.filter((r) => r.className === selectedClassFilter);
    return Array.from(new Set(filtered.map((r) => r.subject)));
  }, [syllabusList, selectedClassFilter]);

  const filteredSyllabus = useMemo(() => {
    return syllabusList.filter((r) => {
      if (selectedClassFilter !== "ALL" && r.className !== selectedClassFilter) return false;
      if (selectedSubjectFilter !== "ALL" && r.subject !== selectedSubjectFilter) return false;
      return true;
    });
  }, [syllabusList, selectedClassFilter, selectedSubjectFilter]);

  if (userRole !== "ADMIN") {
    return (
      <div className="max-w-lg mx-auto bg-white border border-rose-200 rounded-2xl p-8 text-center space-y-3 shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h2 className="text-base font-black text-slate-800">অ্যাডমিন প্রবেশাধিকার সংরক্ষিত</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          এই প্যানেলটি শুধুমাত্র অনুমোদিত অ্যাডমিন অ্যাকাউন্ট থেকে ব্যবহারযোগ্য। অনুগ্রহ করে অ্যাডমিন ইমেইল দিয়ে লগইন করুন।
        </p>
        {!authUser && onSignIn && (
          <button
            type="button"
            onClick={onSignIn}
            className="mt-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
          >
            লগইন করুন
          </button>
        )}
      </div>
    );
  }

  const handleToggleApprove = async (user: AdminUserRow) => {
    try {
      const res = await authFetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        body: JSON.stringify({ approved: !user.approved }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "আপডেট ব্যর্থ হয়েছে।");
      setUsersList((prev) => prev.map((u) => (u.id === user.id ? data.user : u)));
      loadOverview().catch(() => {});
      showNotice(
        "success",
        data.user.approved
          ? `${data.user.name || data.user.email} অনুমোদিত হয়েছে।`
          : `${data.user.name || data.user.email} স্থগিত করা হয়েছে।`
      );
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    }
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingUser(true);
    try {
      const res = await authFetch(`/api/admin/users/${editingUser.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editingUser.name,
          institute: editingUser.institute || null,
          role: editingUser.role,
          plan: editingUser.plan,
          classLimit: editingUser.classLimit || null,
          approved: editingUser.approved,
          statusNote: editingUser.statusNote || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "প্রোফাইল সংরক্ষণ করা যায়নি।");
      setUsersList((prev) => prev.map((u) => (u.id === editingUser.id ? data.user : u)));
      setEditingUser(null);
      loadOverview().catch(() => {});
      showNotice("success", "স্কুল ও প্রোফাইল তথ্য সফলভাবে আপডেট হয়েছে।");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    } finally {
      setSavingUser(false);
    }
  };

  const handleAddSyllabus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim() || !newSubject.trim() || !newChapter.trim()) {
      showNotice("error", "শ্রেণি, বিষয় ও অধ্যায়ের নাম লিখুন।");
      return;
    }
    try {
      const res = await authFetch("/api/admin/syllabus", {
        method: "POST",
        body: JSON.stringify({
          className: newClassName.trim(),
          subject: newSubject.trim(),
          chapter: newChapter.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "যুক্ত করা যায়নি।");
      setSyllabusList((prev) => [...prev, data.item]);
      setNewChapter("");
      loadOverview().catch(() => {});
      showNotice("success", "নতুন শ্রেণি/বিষয়/অধ্যায় সফলভাবে যুক্ত হয়েছে।");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    }
  };

  const handleSaveSyllabusEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSyllabus) return;
    try {
      const res = await authFetch(`/api/admin/syllabus/${editingSyllabus.id}`, {
        method: "PUT",
        body: JSON.stringify({
          className: editingSyllabus.className,
          subject: editingSyllabus.subject,
          chapter: editingSyllabus.chapter,
          isActive: editingSyllabus.isActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "সম্পাদনা ব্যর্থ হয়েছে।");
      setSyllabusList((prev) => prev.map((r) => (r.id === editingSyllabus.id ? data.item : r)));
      setEditingSyllabus(null);
      showNotice("success", "সিলেবাস তথ্য আপডেট হয়েছে।");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    }
  };

  const handleBulkRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameTarget.newValue.trim()) return;
    try {
      const res = await authFetch("/api/admin/syllabus/bulk-rename", {
        method: "PUT",
        body: JSON.stringify(renameTarget),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "নাম পরিবর্তন করা যায়নি।");
      await loadSyllabus();
      setRenameTarget(null);
      if (renameTarget.scope === "class") {
        setSelectedClassFilter(renameTarget.newValue.trim());
      } else {
        setSelectedSubjectFilter(renameTarget.newValue.trim());
      }
      showNotice("success", `${data.updatedCount}টি এন্ট্রির নাম পরিবর্তন করা হয়েছে।`);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    }
  };

  const handleExecuteDelete = async () => {
    if (!confirmDelete) return;
    try {
      if (confirmDelete.kind === "syllabus_item") {
        const res = await authFetch(`/api/admin/syllabus/${confirmDelete.id}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error("মুছে ফেলা যায়নি।");
        setSyllabusList((prev) => prev.filter((r) => r.id !== confirmDelete.id));
      } else if (confirmDelete.kind === "syllabus_class") {
        const res = await authFetch("/api/admin/syllabus/bulk-delete", {
          method: "DELETE",
          body: JSON.stringify({ scope: "class", className: confirmDelete.className }),
        });
        if (!res.ok) throw new Error("শ্রেণি মুছে ফেলা যায়নি।");
        setSelectedClassFilter("ALL");
        setSelectedSubjectFilter("ALL");
        await loadSyllabus();
      } else if (confirmDelete.kind === "syllabus_subject") {
        const res = await authFetch("/api/admin/syllabus/bulk-delete", {
          method: "DELETE",
          body: JSON.stringify({
            scope: "subject",
            className: confirmDelete.className,
            subject: confirmDelete.subject,
          }),
        });
        if (!res.ok) throw new Error("বিষয় মুছে ফেলা যায়নি।");
        setSelectedSubjectFilter("ALL");
        await loadSyllabus();
      } else if (confirmDelete.kind === "plan") {
        const res = await authFetch(`/api/admin/plans/${confirmDelete.id}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "প্যাকেজ মুছে ফেলা যায়নি।");
        setPlansList((prev) => prev.filter((p) => p.id !== confirmDelete.id));
      }
      loadOverview().catch(() => {});
      showNotice("success", `"${confirmDelete.label}" সফলভাবে মুছে ফেলা হয়েছে।`);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    } finally {
      setConfirmDelete(null);
    }
  };

  const handleTogglePlanEnabled = async (plan: PlanRow) => {
    try {
      const res = await authFetch(`/api/admin/plans/${plan.id}`, {
        method: "PUT",
        body: JSON.stringify({ ...plan, isEnabled: !plan.isEnabled }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "স্ট্যাটাস পরিবর্তন করা যায়নি।");
      setPlansList((prev) => prev.map((p) => (p.id === plan.id ? data.plan : p)));
      loadOverview().catch(() => {});
      showNotice(
        "success",
        `${data.plan.nameBn} এখন ${data.plan.isEnabled ? "চালু (ON)" : "বন্ধ (OFF)"}।`
      );
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    setSavingPlan(true);
    try {
      const url = isNewPlan ? "/api/admin/plans" : `/api/admin/plans/${editingPlan.id}`;
      const method = isNewPlan ? "POST" : "PUT";
      const res = await authFetch(url, {
        method,
        body: JSON.stringify(editingPlan),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "প্যাকেজ সংরক্ষণ ব্যর্থ হয়েছে।");
      await loadPlans();
      await loadOverview();
      setEditingPlan(null);
      setIsNewPlan(false);
      setNewFeatureText("");
      showNotice("success", "প্যাকেজ ও সুবিধাসমূহ সফলভাবে সংরক্ষিত হয়েছে।");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    } finally {
      setSavingPlan(false);
    }
  };

  const tabs: Array<{ id: AdminSubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "users", label: "স্কুল ও প্রোফাইল", icon: Users },
    { id: "billing", label: "অফার, প্রমো ও পেমেন্ট", icon: CreditCard },
    { id: "syllabus", label: "শ্রেণি, বিষয় ও অধ্যায়", icon: BookOpen },
    { id: "plans", label: "প্যাক ও সুবিধা", icon: Crown },
    { id: "faqs", label: "চ্যাটবট Q&A", icon: MessageSquare },
    { id: "ai_extractor", label: "AI এক্সট্র্যাক্টর (ছবি/PDF)", icon: ScanText },
    { id: "bulk_import", label: "আপলোড (PDF/ছবি/TXT/Excel/JSON)", icon: FileSpreadsheet },
    { id: "auto_seed", label: "NCTB অটো-সিড", icon: Sparkles },
    { id: "backup", label: "ব্যাকআপ ও ইমপোর্ট", icon: HardDriveDownload },
  ];

  return (
    <div className="space-y-5 font-sans text-left">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-teal-900 text-white p-5 sm:p-6 shadow-md border border-slate-700/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-black tracking-wide">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>সেন্ট্রাল অ্যাডমিন কন্ট্রোল প্যানেল</span>
          </div>
          <h2 className="text-lg sm:text-xl font-black tracking-tight">
            সম্পূর্ণ প্ল্যাটফর্ম ও কনটেন্ট ব্যবস্থাপনা
          </h2>
          <p className="text-xs text-teal-100/85">
            শ্রেণি/বিষয়/অধ্যায়, স্কুল অনুমোদন, সাবস্ক্রিপশন প্যাক, AI এক্সট্র্যাক্টর ও বাল্ক আপলোড — সবকিছু এখান থেকে নিয়ন্ত্রণ করুন।
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            loadOverview().catch(() => {});
            loadUsers(userSearch).catch(() => {});
            loadSyllabus().catch(() => {});
            loadPlans().catch(() => {});
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold cursor-pointer shrink-0 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>রিফ্রেশ</span>
        </button>
      </div>

      {/* Overview Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard label="মোট রেজিস্টার্ড স্কুল/প্রোফাইল" value={stats.totalUsers} sub={`${stats.approvedUsers} অনুমোদিত • ${stats.pendingUsers} স্থগিত`} accent="teal" />
          <StatCard label="শ্রেণি ও বিষয়" value={`${stats.totalClasses} / ${stats.totalSubjects}`} sub={`মোট ${stats.totalChapters}টি অধ্যায়`} accent="emerald" />
          <StatCard label="সক্রিয় প্যাকেজ" value={`${stats.enabledPlans} / ${stats.totalPlans}`} sub="ON/OFF নিয়ন্ত্রণযোগ্য" accent="amber" />
          <StatCard label="মোট প্রশ্নব্যাংক" value={stats.totalQuestions} sub="PostgreSQL ডেটাবেজ" accent="slate" />
        </div>
      )}

      {/* Notice Banner */}
      {notice && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
            notice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-3xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                active
                  ? "bg-teal-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Inline Delete Confirm Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-800">মুছে ফেলার নিশ্চিতকরণ</h3>
                <p className="text-xs text-slate-600 mt-1">
                  আপনি কি নিশ্চিত যে <strong>{confirmDelete.label}</strong> স্থায়ীভাবে মুছে ফেলতে চান?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleExecuteDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                হ্যাঁ, মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 1: USERS & SCHOOLS ==================== */}
      {activeTab === "users" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-3xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-teal-600" />
                <span>রেজিস্ট্রেশনকৃত স্কুল ও শিক্ষক প্রোফাইল</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                প্রোফাইল সম্পাদনা, অনুমোদন/স্থগিত, রোল পরিবর্তন এবং সাবস্ক্রিপশন প্যাক নির্ধারণ করুন।
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && loadUsers(userSearch)}
                  placeholder="নাম, ইমেইল বা স্কুল খুঁজুন..."
                  className="pl-8 pr-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:outline-none focus:border-teal-500 w-56"
                />
              </div>
              <button
                type="button"
                onClick={() => loadUsers(userSearch)}
                className="px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
              >
                খুঁজুন
              </button>
            </div>
          </div>

          {loadingUsers ? (
            <div className="py-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
              <span>প্রোফাইল তালিকা লোড হচ্ছে...</span>
            </div>
          ) : usersList.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
              কোনো রেজিস্টার্ড প্রোফাইল পাওয়া যায়নি।
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th className="text-left p-2.5 font-bold">নাম ও ইমেইল</th>
                    <th className="text-left p-2.5 font-bold">প্রতিষ্ঠান / স্কুল</th>
                    <th className="text-left p-2.5 font-bold">রোল</th>
                    <th className="text-left p-2.5 font-bold">প্যাকেজ</th>
                    <th className="text-left p-2.5 font-bold">অবস্থা</th>
                    <th className="text-right p-2.5 font-bold">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usersList.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="p-2.5">
                        <p className="font-bold text-slate-800">{u.name || "নাম দেওয়া হয়নি"}</p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                      </td>
                      <td className="p-2.5 text-slate-700">
                        {u.institute || <span className="text-slate-400">উল্লেখ নেই</span>}
                        {u.statusNote && (
                          <p className="text-[10px] text-amber-700 mt-0.5">{u.statusNote}</p>
                        )}
                      </td>
                      <td className="p-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                            u.role === "ADMIN"
                              ? "bg-amber-100 text-amber-800"
                              : u.role === "TEACHER"
                              ? "bg-teal-100 text-teal-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="p-2.5">
                        <span className="font-bold text-slate-700">{u.plan}</span>
                        {u.classLimit && (
                          <p className="text-[10px] text-slate-500">{u.classLimit}</p>
                        )}
                      </td>
                      <td className="p-2.5">
                        {u.approved ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" /> অনুমোদিত
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[10px] font-bold">
                            <XCircle className="w-3 h-3" /> স্থগিত
                          </span>
                        )}
                      </td>
                      <td className="p-2.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleApprove(u)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                              u.approved
                                ? "bg-rose-50 hover:bg-rose-100 text-rose-700"
                                : "bg-emerald-600 hover:bg-emerald-700 text-white"
                            }`}
                          >
                            {u.approved ? "স্থগিত" : "অনুমোদন"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingUser({ ...u })}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            title="সম্পাদনা করুন"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Edit User Modal */}
          {editingUser && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
              <form
                onSubmit={handleSaveUserEdit}
                className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 space-y-4 shadow-xl"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="text-sm font-black text-slate-800">প্রোফাইল ও স্কুল সম্পাদনা</h4>
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">শিক্ষকের নাম</label>
                    <input
                      type="text"
                      value={editingUser.name}
                      onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">রোল</label>
                    <select
                      value={editingUser.role}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          role: e.target.value as "ADMIN" | "TEACHER" | "STUDENT",
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                    >
                      <option value="TEACHER">TEACHER (শিক্ষক)</option>
                      <option value="ADMIN">ADMIN (অ্যাডমিন)</option>
                      <option value="STUDENT">STUDENT (শিক্ষার্থী)</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-600 mb-1">প্রতিষ্ঠান / স্কুলের নাম</label>
                    <input
                      type="text"
                      value={editingUser.institute || ""}
                      onChange={(e) => setEditingUser({ ...editingUser, institute: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">প্যাকেজ</label>
                    <select
                      value={editingUser.plan}
                      onChange={(e) => setEditingUser({ ...editingUser, plan: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                    >
                      {plansList.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nameBn} ({p.id})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">শ্রেণি সীমা</label>
                    <input
                      type="text"
                      value={editingUser.classLimit || ""}
                      onChange={(e) => setEditingUser({ ...editingUser, classLimit: e.target.value })}
                      placeholder="যেমন: সকল শ্রেণি"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-600 mb-1">অ্যাডমিন নোট (ঐচ্ছিক)</label>
                    <input
                      type="text"
                      value={editingUser.statusNote || ""}
                      onChange={(e) => setEditingUser({ ...editingUser, statusNote: e.target.value })}
                      placeholder="যেমন: স্কুল ভেরিফিকেশন সম্পন্ন"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                    />
                  </div>
                  <label className="sm:col-span-2 flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingUser.approved}
                      onChange={(e) => setEditingUser({ ...editingUser, approved: e.target.checked })}
                      className="w-4 h-4 accent-teal-600"
                    />
                    <span>অ্যাকাউন্ট অনুমোদিত (Approved)</span>
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    disabled={savingUser}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingUser ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: SYLLABUS CRUD ==================== */}
      {activeTab === "syllabus" && (
        <div className="space-y-4">
          {/* Add New Class/Subject/Chapter */}
          <form
            onSubmit={handleAddSyllabus}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-3xs"
          >
            <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
              <Plus className="w-4 h-4 text-teal-600" />
              <span>নতুন শ্রেণি, বিষয় বা অধ্যায় যুক্ত করুন</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">শ্রেণি</label>
                <input
                  list="admin-class-options"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="যেমন: নবম"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50"
                />
                <datalist id="admin-class-options">
                  {classOptions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">বিষয়</label>
                <input
                  list="admin-subject-options"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="যেমন: বাংলা ১ম পত্র"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50"
                />
                <datalist id="admin-subject-options">
                  {Array.from(new Set(syllabusList.map((r) => r.subject))).map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">অধ্যায়ের নাম</label>
                <input
                  type="text"
                  value={newChapter}
                  onChange={(e) => setNewChapter(e.target.value)}
                  placeholder="যেমন: অধ্যায় ১ - সুভা"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full py-2 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>যুক্ত করুন</span>
                </button>
              </div>
            </div>
          </form>

          {/* Filter & Bulk Controls */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-3xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedClassFilter}
                  onChange={(e) => {
                    setSelectedClassFilter(e.target.value);
                    setSelectedSubjectFilter("ALL");
                  }}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50"
                >
                  <option value="ALL">সকল শ্রেণি</option>
                  {classOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedSubjectFilter}
                  onChange={(e) => setSelectedSubjectFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50"
                >
                  <option value="ALL">সকল বিষয়</option>
                  {subjectOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] font-bold text-slate-500">
                  মোট {filteredSyllabus.length}টি অধ্যায়
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {selectedClassFilter !== "ALL" && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setRenameTarget({
                          scope: "class",
                          className: selectedClassFilter,
                          oldValue: selectedClassFilter,
                          newValue: selectedClassFilter,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3 h-3" /> শ্রেণির নাম বদলান
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          kind: "syllabus_class",
                          className: selectedClassFilter,
                          label: `${selectedClassFilter} শ্রেণির সব বিষয় ও অধ্যায়`,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> শ্রেণি মুছুন
                    </button>
                  </>
                )}
                {selectedClassFilter !== "ALL" && selectedSubjectFilter !== "ALL" && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setRenameTarget({
                          scope: "subject",
                          className: selectedClassFilter,
                          oldValue: selectedSubjectFilter,
                          newValue: selectedSubjectFilter,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3 h-3" /> বিষয়ের নাম বদলান
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          kind: "syllabus_subject",
                          className: selectedClassFilter,
                          subject: selectedSubjectFilter,
                          label: `${selectedClassFilter} — ${selectedSubjectFilter}`,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> বিষয় মুছুন
                    </button>
                  </>
                )}
              </div>
            </div>

            {renameTarget && (
              <form
                onSubmit={handleBulkRename}
                className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center gap-2 text-xs"
              >
                <span className="font-bold text-amber-900">
                  "{renameTarget.oldValue}" এর নতুন নাম:
                </span>
                <input
                  type="text"
                  value={renameTarget.newValue}
                  onChange={(e) => setRenameTarget({ ...renameTarget, newValue: e.target.value })}
                  className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white flex-1 min-w-[180px]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  সংরক্ষণ
                </button>
                <button
                  type="button"
                  onClick={() => setRenameTarget(null)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold cursor-pointer"
                >
                  বাতিল
                </button>
              </form>
            )}

            {loadingSyllabus ? (
              <div className="py-10 text-center text-xs text-slate-500">সিলেবাস লোড হচ্ছে...</div>
            ) : (
              <div className="overflow-x-auto max-h-[480px] overflow-y-auto border border-slate-100 rounded-xl">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-600 sticky top-0 z-10">
                    <tr>
                      <th className="text-left p-2.5 font-bold">শ্রেণি</th>
                      <th className="text-left p-2.5 font-bold">বিষয়</th>
                      <th className="text-left p-2.5 font-bold">অধ্যায়</th>
                      <th className="text-left p-2.5 font-bold">অবস্থা</th>
                      <th className="text-right p-2.5 font-bold">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSyllabus.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-bold text-slate-700 whitespace-nowrap">{row.className}</td>
                        <td className="p-2.5 text-slate-700">{row.subject}</td>
                        <td className="p-2.5 text-slate-800 font-medium">{row.chapter}</td>
                        <td className="p-2.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              row.isActive
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {row.isActive ? "চালু" : "লুকানো"}
                          </span>
                        </td>
                        <td className="p-2.5">
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingSyllabus({ ...row })}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  kind: "syllabus_item",
                                  id: row.id,
                                  label: `${row.subject} — ${row.chapter}`,
                                })
                              }
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {editingSyllabus && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
              <form
                onSubmit={handleSaveSyllabusEdit}
                className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl text-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <h4 className="text-sm font-black text-slate-800">অধ্যায় সম্পাদনা</h4>
                  <button type="button" onClick={() => setEditingSyllabus(null)} className="cursor-pointer text-slate-400">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">শ্রেণি</label>
                  <input
                    type="text"
                    value={editingSyllabus.className}
                    onChange={(e) => setEditingSyllabus({ ...editingSyllabus, className: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">বিষয়</label>
                  <input
                    type="text"
                    value={editingSyllabus.subject}
                    onChange={(e) => setEditingSyllabus({ ...editingSyllabus, subject: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">অধ্যায়</label>
                  <input
                    type="text"
                    value={editingSyllabus.chapter}
                    onChange={(e) => setEditingSyllabus({ ...editingSyllabus, chapter: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingSyllabus.isActive}
                    onChange={(e) => setEditingSyllabus({ ...editingSyllabus, isActive: e.target.checked })}
                    className="w-4 h-4 accent-teal-600"
                  />
                  <span>সকল ব্যবহারকারীর জন্য সক্রিয় রাখুন</span>
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingSyllabus(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-teal-600 text-white font-bold cursor-pointer"
                  >
                    সংরক্ষণ করুন
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: PACKAGES & FEATURES ==================== */}
      {activeTab === "plans" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black text-slate-800">প্যাকেজ অন/অফ ও সুবিধাসমূহ নির্ধারণ</h3>
              <p className="text-[11px] text-slate-500">
                এখানে কোনো প্যাক চালু বা বন্ধ করলে এবং সুবিধা বদলালে সাবস্ক্রিপশন পেজে তা সরাসরি আপডেট হবে।
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsNewPlan(true);
                setNewFeatureText("");
                setEditingPlan({
                  id: `plan_${Date.now().toString().slice(-4)}`,
                  nameBn: "",
                  description: "",
                  priceBdt: 500,
                  periodLabel: "প্রতি মাস",
                  durationDays: 30,
                  classLimit: "সকল শ্রেণি",
                  isEnabled: true,
                  features: [],
                  permissions: { ...DEFAULT_PERMS },
                  sortOrder: plansList.length + 1,
                });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন প্যাক যোগ করুন</span>
            </button>
          </div>

          {loadingPlans ? (
            <div className="py-10 text-center text-xs text-slate-500">প্যাকেজ লোড হচ্ছে...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {plansList.map((plan) => (
                <div
                  key={plan.id}
                  className={`bg-white rounded-2xl border p-5 space-y-3 shadow-3xs transition-all ${
                    plan.isEnabled ? "border-teal-200" : "border-slate-200 opacity-75"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-black text-slate-800">{plan.nameBn}</h4>
                        <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                          {plan.id}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{plan.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTogglePlanEnabled(plan)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer shrink-0 ${
                        plan.isEnabled
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-500 border border-slate-200"
                      }`}
                    >
                      {plan.isEnabled ? (
                        <>
                          <ToggleRight className="w-4 h-4" /> ON
                        </>
                      ) : (
                        <>
                          <ToggleLeft className="w-4 h-4" /> OFF
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-baseline gap-2 border-y border-slate-100 py-2">
                    <span className="text-xl font-black text-teal-900">৳{plan.priceBdt}</span>
                    <span className="text-[11px] text-slate-500 font-semibold">/ {plan.periodLabel}</span>
                    <span className="ml-auto text-[10px] font-bold bg-amber-50 text-amber-800 px-2 py-0.5 rounded">
                      {plan.classLimit}
                    </span>
                  </div>

                  <ul className="space-y-1 text-[11px] text-slate-600">
                    {plan.features.map((f, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {PERMISSION_LABELS.map((item) => (
                      <span
                        key={item.key}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          plan.permissions?.[item.key]
                            ? "bg-teal-50 text-teal-800 border border-teal-100"
                            : "bg-slate-50 text-slate-400 line-through"
                        }`}
                      >
                        {item.label}
                      </span>
                    ))}
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    {!["free", "monthly", "annual", "school"].includes(plan.id) && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            kind: "plan",
                            id: plan.id,
                            label: plan.nameBn,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> মুছুন
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewPlan(false);
                        setNewFeatureText("");
                        setEditingPlan({
                          ...plan,
                          features: [...(plan.features || [])],
                          permissions: { ...DEFAULT_PERMS, ...(plan.permissions || {}) },
                        });
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3 h-3" /> সুবিধা সম্পাদনা
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {editingPlan && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
              <form
                onSubmit={handleSavePlan}
                className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-xl text-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="text-sm font-black text-slate-800">
                    {isNewPlan ? "নতুন প্যাকেজ তৈরি করুন" : `প্যাকেজ সম্পাদনা: ${editingPlan.nameBn}`}
                  </h4>
                  <button type="button" onClick={() => setEditingPlan(null)} className="cursor-pointer text-slate-400">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">প্যাকেজ আইডি (ইংরেজি)</label>
                    <input
                      type="text"
                      required
                      disabled={!isNewPlan}
                      value={editingPlan.id}
                      onChange={(e) => setEditingPlan({ ...editingPlan, id: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">প্যাকেজের নাম (বাংলা)</label>
                    <input
                      type="text"
                      required
                      value={editingPlan.nameBn}
                      onChange={(e) => setEditingPlan({ ...editingPlan, nameBn: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-600 mb-1">সংক্ষিপ্ত বিবরণ</label>
                    <input
                      type="text"
                      value={editingPlan.description}
                      onChange={(e) => setEditingPlan({ ...editingPlan, description: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">মূল্য (টাকা)</label>
                    <input
                      type="number"
                      min={0}
                      value={editingPlan.priceBdt}
                      onChange={(e) => setEditingPlan({ ...editingPlan, priceBdt: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">সময়কাল লেবেল</label>
                    <input
                      type="text"
                      value={editingPlan.periodLabel}
                      onChange={(e) => setEditingPlan({ ...editingPlan, periodLabel: e.target.value })}
                      placeholder="যেমন: প্রতি মাস / প্রতি বছর"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">মেয়াদ (দিন)</label>
                    <input
                      type="number"
                      min={1}
                      value={editingPlan.durationDays}
                      onChange={(e) => setEditingPlan({ ...editingPlan, durationDays: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">শ্রেণি সীমা</label>
                    <input
                      type="text"
                      value={editingPlan.classLimit}
                      onChange={(e) => setEditingPlan({ ...editingPlan, classLimit: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                    />
                  </div>
                </div>

                {/* Permission Flags */}
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <p className="font-black text-slate-700">প্যাকেজে কী কী সুবিধা চালু থাকবে:</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PERMISSION_LABELS.map((item) => (
                      <label
                        key={item.key}
                        className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer font-bold text-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(editingPlan.permissions?.[item.key])}
                          onChange={(e) =>
                            setEditingPlan({
                              ...editingPlan,
                              permissions: {
                                ...editingPlan.permissions,
                                [item.key]: e.target.checked,
                              },
                            })
                          }
                          className="w-4 h-4 accent-teal-600"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Features Bullet List */}
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <p className="font-black text-slate-700">প্যাকেজ কার্ডে প্রদর্শিত সুবিধার তালিকা:</p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newFeatureText}
                      onChange={(e) => setNewFeatureText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newFeatureText.trim()) {
                          e.preventDefault();
                          setEditingPlan({
                            ...editingPlan,
                            features: [...editingPlan.features, newFeatureText.trim()],
                          });
                          setNewFeatureText("");
                        }
                      }}
                      placeholder="নতুন সুবিধা লিখুন..."
                      className="flex-1 px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newFeatureText.trim()) return;
                        setEditingPlan({
                          ...editingPlan,
                          features: [...editingPlan.features, newFeatureText.trim()],
                        });
                        setNewFeatureText("");
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-800 text-white font-bold cursor-pointer"
                    >
                      যোগ
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {editingPlan.features.map((f, idx) => (
                      <div key={idx} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
                        <span className="flex-1 text-slate-700">{f}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingPlan({
                              ...editingPlan,
                              features: editingPlan.features.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-rose-500 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingPlan.isEnabled}
                    onChange={(e) => setEditingPlan({ ...editingPlan, isEnabled: e.target.checked })}
                    className="w-4 h-4 accent-teal-600"
                  />
                  <span>প্যাকেজ চালু (ON) রাখুন</span>
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingPlan(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    disabled={savingPlan}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingPlan ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4: AI EXTRACTOR ==================== */}
      {activeTab === "ai_extractor" && (
        <AiQuestionExtractorView
          schoolProfile={schoolProfile}
          schoolLogo={schoolLogo}
          authUser={authUser}
          onSignIn={onSignIn}
          onUpdateSchoolInfo={onUpdateSchoolInfo}
        />
      )}

      {/* ==================== TAB 5: BULK UPLOAD ==================== */}
      {activeTab === "bulk_import" && (
        <div className="space-y-5">
          <UniversalQuestionUploader authUser={authUser} onOpenAuth={onSignIn} />
          <details className="bg-white rounded-2xl border border-slate-200 p-4 shadow-3xs">
            <summary className="text-xs font-bold text-slate-600 hover:text-teal-700 cursor-pointer">
              পুরনো Excel / CSV বাল্ক ইমপোর্ট প্যানেল খুলুন
            </summary>
            <div className="pt-4">
              <BulkQuestionImportView authUser={authUser} onOpenAuth={onSignIn} />
            </div>
          </details>
        </div>
      )}

      {/* ==================== TAB: BILLING, OFFERS & PROMOS ==================== */}
      {activeTab === "billing" && <AdminBillingOffers />}

      {/* ==================== TAB: CHATBOT FAQ ==================== */}
      {activeTab === "faqs" && <AdminFaqManager />}

      {/* ==================== TAB 6: NCTB AUTO-SEED ==================== */}
      {activeTab === "auto_seed" && <NctbAutoSeedPanel userRole={userRole} />}

      {/* ==================== TAB 7: BACKUP & RESTORE ==================== */}
      {activeTab === "backup" && <AdminBackupRestore />}
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string | number;
  sub: string;
  accent: "teal" | "emerald" | "amber" | "slate";
}) {
  const styles = {
    teal: "bg-teal-50 border-teal-200 text-teal-900",
    emerald: "bg-emerald-50 border-emerald-200 text-emerald-900",
    amber: "bg-amber-50 border-amber-200 text-amber-900",
    slate: "bg-slate-50 border-slate-200 text-slate-900",
  }[accent];

  return (
    <div className={`rounded-2xl border p-4 space-y-1 ${styles}`}>
      <p className="text-[11px] font-bold opacity-80">{label}</p>
      <p className="text-2xl font-black tracking-tight">{value}</p>
      <p className="text-[10px] font-semibold opacity-70">{sub}</p>
    </div>
  );
}
