import React, { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import * as XLSX from "xlsx";
import { toJpeg } from "html-to-image";
import { jsPDF } from "jspdf";
import {
  Award,
  BookOpen,
  Building2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Keyboard,
  Landmark,
  ArrowLeftRight,
  Paintbrush,
  Palette,
  Plus,
  Printer,
  Puzzle,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Star,
  Trash2,
  Trophy,
  Type,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import { toBanglaNum } from "../data/banglaQuestions";
import type { SchoolProfile } from "../types";
import type {
  CertFontId,
  CertificateSettings,
  CertificateTypeId,
  InstituteFontId,
  PatternId,
  StudentCertData,
  StudentFontId,
  TitleStyleId,
} from "../types/certificate";
import {
  CERTIFICATE_TEMPLATES,
  CERTIFICATE_TYPE_ORDER,
  DEFAULT_CERT_SETTINGS,
  EMPTY_STUDENT,
  FRAME_OPTIONS,
  PAPER_SWATCHES,
  PATTERN_OPTIONS,
  PRIMARY_SWATCHES,
  SECONDARY_SWATCHES,
  TITLE_STYLE_OPTIONS,
  getPatternBg,
} from "../data/certificateTemplates";
import { FrameThumbnailPreview } from "./certificate/CertificateFrames";
import CertificateSheet from "./certificate/CertificateSheet";

const STORAGE_SETTINGS_KEY = "ishkool_cert_studio_settings_v3";
const STORAGE_STUDENTS_KEY = "ishkool_cert_studio_students_v1";

interface CertificateStudioProps {
  schoolProfile: SchoolProfile | null;
  schoolLogo: string | null;
}

type DrawerTab = "student" | "design" | "text" | "parts" | "institute";

const TYPE_ICONS: Record<CertificateTypeId, React.ElementType> = {
  primary_testimonial: GraduationCap,
  secondary_testimonial: Landmark,
  tc: ArrowLeftRight,
  commendation: Star,
  character: UserCheck,
  study: BookOpen,
  merit: Trophy,
  participation: Award,
};

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200/70 transition cursor-pointer"
    >
      <span className="text-xs font-bold text-slate-800">{label}</span>
      <span
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
          checked ? "bg-[#0c4a6e]" : "bg-slate-300"
        }`}
      >
        <span
          className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform duration-200 mt-[3px] ${
            checked ? "translate-x-[22px]" : "translate-x-[3px]"
          }`}
        />
      </span>
    </button>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  onReset,
}: {
  icon: React.ElementType;
  title: string;
  onReset?: () => void;
}) {
  return (
    <div className="flex items-center justify-between px-3 py-2 -mx-4 bg-sky-50/85 border-y border-sky-100">
      <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#0f2942]">
        <Icon className="w-3.5 h-3.5 text-[#0284c7]" />
        <span>{title}</span>
      </span>
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-[#0c4a6e] transition cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>রিসেট</span>
        </button>
      )}
    </div>
  );
}

export default function CertificateStudio({
  schoolProfile,
  schoolLogo,
}: CertificateStudioProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const [canvasScale, setCanvasScale] = useState(1);
  const [sheetNaturalHeight, setSheetNaturalHeight] = useState(620);

  const [students, setStudents] = useState<StudentCertData[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_STUDENTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [{ ...EMPTY_STUDENT }];
  });

  const [s, setS] = useState<CertificateSettings>(() => {
    const base: CertificateSettings = {
      ...DEFAULT_CERT_SETTINGS,
      instituteName: schoolProfile?.schoolName || DEFAULT_CERT_SETTINGS.instituteName,
      instituteAddress: schoolProfile?.schoolAddress || DEFAULT_CERT_SETTINGS.instituteAddress,
      logoUrl: schoolLogo || "",
    };
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...base,
          ...parsed,
          logoUrl: parsed.logoUrl || schoolLogo || "",
        };
      }
    } catch {}
    return base;
  });

  const [currentIdx, setCurrentIdx] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<DrawerTab>("student");
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [printMode, setPrintMode] = useState<"single" | "batch">("single");
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [exportingJpg, setExportingJpg] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Sync institute profile if updated globally and user hasn't customized it away
  useEffect(() => {
    if (schoolLogo && !s.logoUrl) {
      setS((prev) => ({ ...prev, logoUrl: schoolLogo }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolLogo]);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(s));
    } catch {}
  }, [s]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_STUDENTS_KEY, JSON.stringify(students));
    } catch {}
  }, [students]);

  // Responsive canvas scaling so 960px sheet fits neatly in mobile/tablet/desktop
  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el) return;
    const updateScale = () => {
      const avail = el.clientWidth - 28;
      if (avail > 0) {
        setCanvasScale(Math.min(1, Math.max(0.3, avail / 960)));
      }
      if (sheetRef.current) {
        setSheetNaturalHeight(Math.max(620, sheetRef.current.offsetHeight));
      }
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    if (sheetRef.current) ro.observe(sheetRef.current);
    return () => ro.disconnect();
  }, [drawerOpen, s.typeId, s.showCounterfoil, s.bodyFontSize, s.lineHeight, s.customBody]);

  // Auto-dismiss inline status notification
  const notify = (msg: string) => {
    setStatusNote(msg);
    window.setTimeout(() => {
      setStatusNote((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") {
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight") {
        setCurrentIdx((i) => Math.min(students.length - 1, i + 1));
      } else if (e.key.toLowerCase() === "b") {
        setS((p) => ({ ...p, blankMode: !p.blankMode }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [students.length]);

  const currentStudent = students[currentIdx] || EMPTY_STUDENT;
  const tpl = CERTIFICATE_TEMPLATES[s.typeId];

  const printableCount = useMemo(() => {
    if (s.blankMode) return 1;
    const filled = students.filter((st) => st.name.trim().length > 0).length;
    return filled;
  }, [students, s.blankMode]);

  const updateStudent = (field: keyof StudentCertData, value: string) => {
    setStudents((prev) =>
      prev.map((st, idx) => (idx === currentIdx ? { ...st, [field]: value } : st))
    );
  };

  const handleAddStudent = () => {
    setStudents((prev) => [...prev, { ...EMPTY_STUDENT }]);
    setCurrentIdx(students.length);
    notify("নতুন শিক্ষার্থী যোগ হয়েছে।");
  };

  const handleRemoveStudent = () => {
    if (students.length <= 1) {
      setStudents([{ ...EMPTY_STUDENT }]);
      notify("তথ্য খালি করা হয়েছে।");
      return;
    }
    setStudents((prev) => prev.filter((_, idx) => idx !== currentIdx));
    setCurrentIdx((i) => Math.max(0, i - 1));
  };

  const handleSelectType = (typeId: CertificateTypeId) => {
    const nextTpl = CERTIFICATE_TEMPLATES[typeId];
    setS((prev) => ({
      ...prev,
      typeId,
      frameId: nextTpl.defaultFrame,
      primaryColor: nextTpl.defaultPrimary,
      secondaryColor: nextTpl.defaultSecondary,
      paperColor: nextTpl.defaultPaper,
      titleStyle: nextTpl.defaultTitleStyle,
      showCounterfoil: nextTpl.defaultCounterfoil,
      showGradingTable: nextTpl.defaultGradingTable,
      customTitle: nextTpl.title,
      customBody: nextTpl.body,
    }));
  };

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    key: "logoUrl" | "leftSignImg" | "rightSignImg"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === "string") {
        setS((prev) => ({ ...prev, [key]: ev.target?.result as string }));
        notify("ছবি আপলোড সফল হয়েছে।");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        wb.Sheets[wb.SheetNames[0]]
      );
      if (rows.length > 0) {
        const pick = (row: Record<string, unknown>, keys: string[]) => {
          for (const k of keys) {
            if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== "") {
              return String(row[k]).trim();
            }
          }
          return "";
        };
        const mapped: StudentCertData[] = rows.map((r, i) => ({
          ...EMPTY_STUDENT,
          serialNo: pick(r, ["serialNo", "serial", "ক্রমিক", "ক্রমিক নং"]) || String(i + 1),
          name: pick(r, ["name", "studentName", "নাম", "শিক্ষার্থীর নাম"]),
          father: pick(r, ["father", "fatherName", "পিতা", "পিতার নাম"]),
          mother: pick(r, ["mother", "motherName", "মাতা", "মাতার নাম"]),
          village: pick(r, ["village", "গ্রাম"]),
          postOffice: pick(r, ["postOffice", "post", "ডাকঘর"]),
          upazila: pick(r, ["upazila", "উপজেলা"]),
          district: pick(r, ["district", "জেলা"]),
          dob: pick(r, ["dob", "birthDate", "জন্ম তারিখ"]),
          className: pick(r, ["className", "class", "শ্রেণি"]),
          roll: pick(r, ["roll", "রোল", "রোল নম্বর"]),
          regNo: pick(r, ["regNo", "registration", "রেজিস্ট্রেশন"]),
          session: pick(r, ["session", "শিক্ষাবর্ষ"]),
          group: pick(r, ["group", "বিভাগ", "শাখা"]),
          examName: pick(r, ["examName", "exam", "পরীক্ষা"]),
          board: pick(r, ["board", "বোর্ড"]),
          passingYear: pick(r, ["passingYear", "year", "সাল"]),
          gpa: pick(r, ["gpa", "জিপিএ"]),
          grade: pick(r, ["grade", "গ্রেড", "লেটার গ্রেড"]),
          admissionDate: pick(r, ["admissionDate", "ভর্তির তারিখ"]),
          leavingDate: pick(r, ["leavingDate", "শেষ তারিখ"]),
          paidTill: pick(r, ["paidTill", "পরিশোধ"]),
          tcReason: pick(r, ["tcReason", "reason", "কারণ"]),
          eventName: pick(r, ["eventName", "event", "অনুষ্ঠান"]),
          position: pick(r, ["position", "স্থান"]),
        }));
        setStudents(mapped);
        setCurrentIdx(0);
        setS((p) => ({ ...p, blankMode: false }));
        notify(`${toBanglaNum(mapped.length)} জন শিক্ষার্থীর তথ্য লোড হয়েছে।`);
      }
    } catch {
      notify("ফাইলটি পড়া যায়নি। সঠিক Excel বা CSV ফাইল দিন।");
    }
    e.target.value = "";
  };

  const handleDownloadJpg = async () => {
    if (!sheetRef.current || exportingJpg) return;
    setExportingJpg(true);
    try {
      const dataUrl = await toJpeg(sheetRef.current, {
        quality: 0.96,
        pixelRatio: 2,
        backgroundColor: s.paperColor,
        cacheBust: true,
      });
      const link = document.createElement("a");
      link.download = `ishkool-${s.typeId}-${currentIdx + 1}.jpg`;
      link.href = dataUrl;
      link.click();
      notify("JPG সনদ ডাউনলোড হয়েছে।");
    } catch {
      notify("JPG ডাউনলোড করতে সমস্যা হয়েছে। প্রিন্ট থেকে Save as PDF ব্যবহার করুন।");
    } finally {
      setExportingJpg(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!sheetRef.current || exportingPdf) return;
    setExportingPdf(true);
    try {
      const dataUrl = await toJpeg(sheetRef.current, {
        quality: 0.96,
        pixelRatio: 2,
        backgroundColor: s.paperColor,
        cacheBust: true,
      });
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 6;
      const imgProps = pdf.getImageProperties(dataUrl);
      const ratio = Math.min(
        (pageW - margin * 2) / imgProps.width,
        (pageH - margin * 2) / imgProps.height
      );
      const renderW = imgProps.width * ratio;
      const renderH = imgProps.height * ratio;
      pdf.addImage(
        dataUrl,
        "JPEG",
        (pageW - renderW) / 2,
        (pageH - renderH) / 2,
        renderW,
        renderH
      );
      pdf.save(`ishkool-${s.typeId}-${currentIdx + 1}.pdf`);
      notify("A4 Landscape PDF ডাউনলোড সম্পন্ন হয়েছে।");
    } catch {
      notify("PDF তৈরি করতে সমস্যা হয়েছে। প্রিন্ট বাটন থেকে Save as PDF চেষ্টা করুন।");
    } finally {
      setExportingPdf(false);
    }
  };

  const triggerLandscapePrint = (mode: "single" | "batch") => {
    flushSync(() => {
      setPrintMode(mode);
    });
    const prevTitle = document.title;
    document.title = `ishkool-${s.typeId}-${mode === "batch" ? "batch" : currentIdx + 1}`;
    try {
      window.print();
      notify('প্রিন্ট উইন্ডো খোলা হয়েছে। PDF চাইলে "Save as PDF" ও Landscape নির্বাচন করুন।');
    } catch {
      notify("ব্রাউজার প্রিন্ট ব্লক করেছে। পাশের “PDF” বাটন দিয়ে সরাসরি ডাউনলোড করুন।");
    } finally {
      document.title = prevTitle;
    }
  };

  const sheetsToPrint = printMode === "batch" ? students : [currentStudent];

  const renderTitleMiniPreview = (tid: TitleStyleId, label: string) => {
    const color = s.primaryColor;
    const isActive = s.titleStyle === tid;
    return (
      <button
        key={tid}
        type="button"
        onClick={() => setS((p) => ({ ...p, titleStyle: tid }))}
        className={`rounded-xl border-2 p-2 flex flex-col items-center justify-between gap-2 min-h-[78px] transition cursor-pointer bg-white ${
          isActive
            ? "border-emerald-600 ring-1 ring-emerald-500/20 shadow-xs"
            : "border-slate-200 hover:border-slate-300"
        }`}
      >
        <div className="flex-1 flex items-center justify-center w-full">
          {tid === "underline" && (
            <span className="text-[11px] font-extrabold border-b-2 pb-0.5 px-1" style={{ color, borderColor: color }}>
              সনদপত্র
            </span>
          )}
          {tid === "ribbon" && (
            <span
              className="text-[10px] font-extrabold text-white px-4 py-1"
              style={{
                backgroundColor: color,
                clipPath: "polygon(0 0, 100% 0, 88% 50%, 100% 100%, 0 100%, 12% 50%)",
              }}
            >
              সনদপত্র
            </span>
          )}
          {tid === "pill" && (
            <span className="text-[10px] font-extrabold text-white px-3.5 py-1 rounded-full" style={{ backgroundColor: color }}>
              সনদপত্র
            </span>
          )}
          {tid === "outline" && (
            <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded border" style={{ color, borderColor: color }}>
              সনদপত্র
            </span>
          )}
          {tid === "line" && (
            <div className="w-full flex flex-col items-center gap-1">
              <span className="h-[1px] w-full" style={{ backgroundColor: color, opacity: 0.4 }} />
              <span className="text-[11px] font-extrabold" style={{ color }}>সনদপত্র</span>
              <span className="h-[1px] w-full" style={{ backgroundColor: color, opacity: 0.4 }} />
            </div>
          )}
          {tid === "plaque" && (
            <span
              className="text-[10px] font-extrabold text-white px-3.5 py-1"
              style={{
                backgroundColor: color,
                clipPath: "polygon(10% 0%, 90% 0%, 100% 50%, 90% 100%, 10% 100%, 0% 50%)",
              }}
            >
              সনদপত্র
            </span>
          )}
          {tid === "hexagon" && (
            <span
              className="text-[10px] font-extrabold text-white px-3.5 py-1"
              style={{
                backgroundColor: color,
                clipPath: "polygon(14% 0%, 86% 0%, 100% 50%, 86% 100%, 14% 100%, 0% 50%)",
              }}
            >
              সনদপত্র
            </span>
          )}
          {tid === "diamond_line" && (
            <div className="flex items-center gap-1 w-full justify-center">
              <span className="h-[1px] w-3" style={{ backgroundColor: color }} />
              <span className="text-[7px]" style={{ color }}>◆</span>
              <span className="text-[10px] font-extrabold" style={{ color }}>সনদপত্র</span>
              <span className="text-[7px]" style={{ color }}>◆</span>
              <span className="h-[1px] w-3" style={{ backgroundColor: color }} />
            </div>
          )}
          {tid === "plain" && (
            <span className="text-[11px] font-extrabold" style={{ color }}>সনদপত্র</span>
          )}
        </div>
        <span className="text-[10px] font-bold text-slate-600">{label}</span>
      </button>
    );
  };

  return (
    <div className="space-y-4 font-sans">
      {/* TOP ACTION BAR (Ishkool Ocean Sapphire + Amber + Emerald) */}
      <div className="bg-gradient-to-r from-[#0f2942] via-[#0c4a6e] to-[#0369a1] rounded-2xl border border-[#0c4a6e]/40 shadow-md px-3 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center shadow-xs shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="leading-tight">
            <span className="font-extrabold text-sm sm:text-base text-white block">
              সনদপত্র স্টুডিও
            </span>
            <span className="text-[10px] text-sky-200 hidden sm:block">
              সোলেমানি লিপি • A4 Landscape প্রিন্ট
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-white pl-2.5 border-l border-white/20">
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              disabled={currentIdx === 0}
              className="p-1 rounded-lg hover:bg-white/15 disabled:opacity-35 cursor-pointer"
              title="আগের সনদ"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="min-w-[44px] text-center tabular-nums">
              {toBanglaNum(currentIdx + 1)} / {toBanglaNum(students.length)}
            </span>
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.min(students.length - 1, i + 1))}
              disabled={currentIdx >= students.length - 1}
              className="p-1 rounded-lg hover:bg-white/15 disabled:opacity-35 cursor-pointer"
              title="পরের সনদ"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setShowShortcuts((v) => !v)}
            className="p-2 rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            title="কীবোর্ড শর্টকাট"
          >
            <Keyboard className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setS((p) => ({ ...p, blankMode: !p.blankMode }))}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-full border transition cursor-pointer ${
              s.blankMode
                ? "bg-amber-400 text-[#0f2942] border-amber-300 shadow-xs"
                : "bg-white/10 text-white border-white/25 hover:bg-white/20"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{s.blankMode ? "✓ ফাঁকা সনদ" : "ফাঁকা সনদ"}</span>
          </button>

          <button
            type="button"
            onClick={() => triggerLandscapePrint("single")}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-full border border-white/25 bg-white text-[#0f2942] hover:bg-sky-50 transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#0c4a6e]" />
            <span>এই সনদ</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadJpg}
            disabled={exportingJpg}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-full border border-white/25 bg-white text-[#0f2942] hover:bg-sky-50 disabled:opacity-60 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#0c4a6e]" />
            <span>{exportingJpg ? "হচ্ছে..." : "JPG"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white shadow-sm disabled:opacity-60 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportingPdf ? "হচ্ছে..." : "PDF"}</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-white/30 bg-white/15 hover:bg-white/25 text-white font-extrabold transition cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>সেটিংস</span>
          </button>

          <button
            type="button"
            onClick={() => triggerLandscapePrint("batch")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold shadow-sm transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>প্রিন্ট ({toBanglaNum(printableCount)})</span>
          </button>
        </div>
      </div>

      {/* Optional shortcut guide & status toast */}
      {showShortcuts && (
        <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-2.5 text-xs text-[#0c4a6e] flex flex-wrap items-center justify-between gap-2 print:hidden">
          <span className="font-bold">
            শর্টকাট: <kbd className="px-1.5 py-0.5 bg-white border rounded">←</kbd> আগের সনদ •{" "}
            <kbd className="px-1.5 py-0.5 bg-white border rounded">→</kbd> পরের সনদ •{" "}
            <kbd className="px-1.5 py-0.5 bg-white border rounded">B</kbd> ফাঁকা সনদ চালু/বন্ধ
          </span>
          <button type="button" onClick={() => setShowShortcuts(false)} className="text-sky-700 hover:underline font-bold cursor-pointer">
            বন্ধ করুন
          </button>
        </div>
      )}

      {statusNote && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2 text-xs font-bold text-emerald-800 print:hidden">
          {statusNote}
        </div>
      )}

      {/* WORKSPACE: LEFT LIVE CANVAS + RIGHT CUSTOMIZER DRAWER */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start print:hidden">
        {/* LIVE PREVIEW CANVAS */}
        <div className={drawerOpen ? "xl:col-span-8 min-w-0" : "xl:col-span-12 min-w-0"}>
          <div
            ref={canvasWrapRef}
            className="bg-[#f1f5f9] rounded-2xl border border-slate-200/80 p-3.5 sm:p-5 flex flex-col items-center overflow-hidden"
          >
            <div
              className="relative flex justify-center w-full overflow-hidden"
              style={{
                height: `${Math.round(sheetNaturalHeight * canvasScale)}px`,
              }}
            >
              <div
                className="shrink-0"
                style={{
                  transform: `scale(${canvasScale})`,
                  transformOrigin: "top center",
                  width: "960px",
                }}
              >
                <CertificateSheet
                  sheetRef={sheetRef}
                  student={currentStudent}
                  settings={s}
                />
              </div>
            </div>

            <p className="text-center text-xs text-slate-500 mt-3.5 font-medium">
              PDF পেতে প্রিন্ট উইন্ডোতে “Save as PDF” বাছুন। তথ্য শুধু এই ডিভাইসে সেভ থাকে।
            </p>
          </div>
        </div>

        {/* RIGHT DRAWER: "সনদ সাজান" */}
        {drawerOpen && (
          <aside className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            {/* Drawer Header */}
            <div className="p-4 flex items-center justify-between gap-2 bg-gradient-to-r from-[#0f2942] to-[#0c4a6e] text-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
                  <Paintbrush className="w-5 h-5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-extrabold text-base text-white leading-tight">
                    সনদ সাজান
                  </h3>
                  <p className="text-[11px] text-sky-200 truncate">
                    যা বদলাবেন, সনদে সাথে সাথে দেখবেন
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="w-8 h-8 rounded-full border border-white/25 hover:bg-white/15 flex items-center justify-center text-white cursor-pointer shrink-0"
                title="প্যানেল বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Warm Sunset Amber accent stripe */}
            <div className="h-[3px] w-full bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500" />

            {/* 5 TAB BUTTONS */}
            <div className="grid grid-cols-5 gap-1.5 p-3 bg-slate-50/70 border-b border-slate-100">
              {(
                [
                  ["student", "শিক্ষার্থী", GraduationCap],
                  ["design", "ডিজাইন", Palette],
                  ["text", "লেখা", Type],
                  ["parts", "অংশ", Puzzle],
                  ["institute", "প্রতিষ্ঠান", Building2],
                ] as const
              ).map(([id, label, Icon]) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${
                      active
                        ? "bg-gradient-to-br from-[#0f2942] to-[#0284c7] text-white shadow-sm shadow-sky-900/20"
                        : "bg-white text-slate-700 hover:bg-sky-50 border border-slate-200/70"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="truncate max-w-full">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB CONTENT BODY */}
            <div className="px-4 pb-5 space-y-4 max-h-[600px] overflow-y-auto text-xs text-slate-800">
              {/* TAB 1: শিক্ষার্থী & সনদের ধরন */}
              {activeTab === "student" && (
                <div className="space-y-4">
                  <SectionHeader icon={Star} title="সনদের ধরন" />

                  <div className="grid grid-cols-2 gap-2">
                    {CERTIFICATE_TYPE_ORDER.map((tid) => {
                      const meta = CERTIFICATE_TEMPLATES[tid];
                      const Icon = TYPE_ICONS[tid];
                      const active = s.typeId === tid;
                      return (
                        <button
                          key={tid}
                          type="button"
                          onClick={() => handleSelectType(tid)}
                          className={`flex items-center gap-2 p-2 rounded-xl border-2 text-left transition cursor-pointer ${
                            active
                              ? "border-[#0284c7] bg-sky-50/50 text-[#0f2942] shadow-xs"
                              : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                          }`}
                        >
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              active
                                ? "bg-gradient-to-br from-[#0f2942] to-[#0284c7] text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <span className="text-[11px] font-bold leading-tight">
                            {meta.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Issue Date */}
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-600">
                      প্রদানের তারিখ (খালি রাখলে আজকের তারিখ)
                    </label>
                    <input
                      type="date"
                      value={s.issueDate}
                      onChange={(e) => setS({ ...s, issueDate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Student Management Controls */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900">
                        শিক্ষার্থীর তথ্য ({toBanglaNum(currentIdx + 1)}/{toBanglaNum(students.length)})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0c4a6e] border border-sky-200 text-[11px] font-bold cursor-pointer">
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          <span>Excel লোড</span>
                          <input
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            onChange={handleExcelUpload}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={handleAddStudent}
                          className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer"
                          title="নতুন শিক্ষার্থী যোগ করুন"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveStudent}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 cursor-pointer"
                          title="এই শিক্ষার্থী মুছুন"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={currentStudent.serialNo}
                        onChange={(e) => updateStudent("serialNo", e.target.value)}
                        placeholder="ক্রমিক নং"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        value={currentStudent.session}
                        onChange={(e) => updateStudent("session", e.target.value)}
                        placeholder="শিক্ষাবর্ষ (২০২৬)"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        value={currentStudent.name}
                        onChange={(e) => updateStudent("name", e.target.value)}
                        placeholder="শিক্ষার্থীর নাম"
                        className="col-span-2 px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold"
                      />
                      <input
                        value={currentStudent.father}
                        onChange={(e) => updateStudent("father", e.target.value)}
                        placeholder="পিতার নাম"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        value={currentStudent.mother}
                        onChange={(e) => updateStudent("mother", e.target.value)}
                        placeholder="মাতার নাম"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        value={currentStudent.village}
                        onChange={(e) => updateStudent("village", e.target.value)}
                        placeholder="গ্রাম"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        value={currentStudent.postOffice}
                        onChange={(e) => updateStudent("postOffice", e.target.value)}
                        placeholder="ডাকঘর"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        value={currentStudent.upazila}
                        onChange={(e) => updateStudent("upazila", e.target.value)}
                        placeholder="উপজেলা"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        value={currentStudent.district}
                        onChange={(e) => updateStudent("district", e.target.value)}
                        placeholder="জেলা"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        value={currentStudent.dob}
                        onChange={(e) => updateStudent("dob", e.target.value)}
                        placeholder="জন্ম তারিখ"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        value={currentStudent.className}
                        onChange={(e) => updateStudent("className", e.target.value)}
                        placeholder="শ্রেণি"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        value={currentStudent.roll}
                        onChange={(e) => updateStudent("roll", e.target.value)}
                        placeholder="রোল নম্বর"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        value={currentStudent.regNo}
                        onChange={(e) => updateStudent("regNo", e.target.value)}
                        placeholder="রেজিস্ট্রেশন নম্বর"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        value={currentStudent.gpa}
                        onChange={(e) => updateStudent("gpa", e.target.value)}
                        placeholder="জিপিএ / মাত্রা"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        value={currentStudent.grade}
                        onChange={(e) => updateStudent("grade", e.target.value)}
                        placeholder="লেটার গ্রেড (A+)"
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />

                      {s.typeId === "tc" && (
                        <>
                          <input
                            value={currentStudent.admissionDate}
                            onChange={(e) => updateStudent("admissionDate", e.target.value)}
                            placeholder="ভর্তির তারিখ"
                            className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                          />
                          <input
                            value={currentStudent.leavingDate}
                            onChange={(e) => updateStudent("leavingDate", e.target.value)}
                            placeholder="শেষ অধ্যয়নের তারিখ"
                            className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                          />
                          <input
                            value={currentStudent.paidTill}
                            onChange={(e) => updateStudent("paidTill", e.target.value)}
                            placeholder="পাওনা পরিশোধ (মাস)"
                            className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                          />
                          <input
                            value={currentStudent.tcReason}
                            onChange={(e) => updateStudent("tcReason", e.target.value)}
                            placeholder="ছাড়পত্রের কারণ"
                            className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                          />
                        </>
                      )}

                      {(s.typeId === "commendation" ||
                        s.typeId === "secondary_testimonial" ||
                        s.typeId === "primary_testimonial") && (
                        <>
                          <input
                            value={currentStudent.examName}
                            onChange={(e) => updateStudent("examName", e.target.value)}
                            placeholder="পরীক্ষার নাম"
                            className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                          />
                          <input
                            value={currentStudent.group}
                            onChange={(e) => updateStudent("group", e.target.value)}
                            placeholder="বিভাগ / শাখা"
                            className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                          />
                        </>
                      )}

                      {s.typeId === "commendation" && (
                        <>
                          <input
                            value={currentStudent.board}
                            onChange={(e) => updateStudent("board", e.target.value)}
                            placeholder="শিক্ষা বোর্ড"
                            className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                          />
                          <input
                            value={currentStudent.passingYear}
                            onChange={(e) => updateStudent("passingYear", e.target.value)}
                            placeholder="পাসের সাল"
                            className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                          />
                        </>
                      )}

                      {(s.typeId === "merit" || s.typeId === "participation") && (
                        <>
                          <input
                            value={currentStudent.passingYear}
                            onChange={(e) => updateStudent("passingYear", e.target.value)}
                            placeholder="সাল"
                            className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                          />
                          <input
                            value={currentStudent.eventName}
                            onChange={(e) => updateStudent("eventName", e.target.value)}
                            placeholder="অনুষ্ঠানের নাম"
                            className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                          />
                          {s.typeId === "merit" && (
                            <input
                              value={currentStudent.position}
                              onChange={(e) => updateStudent("position", e.target.value)}
                              placeholder="অর্জিত স্থান (প্রথম)"
                              className="col-span-2 px-3 py-2 border border-slate-200 rounded-xl text-xs"
                            />
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: ডিজাইন */}
              {activeTab === "design" && (
                <div className="space-y-4">
                  <SectionHeader
                    icon={Palette}
                    title="ফ্রেম"
                    onReset={() =>
                      setS((p) => ({
                        ...p,
                        frameId: tpl.defaultFrame,
                        primaryColor: tpl.defaultPrimary,
                        secondaryColor: tpl.defaultSecondary,
                      }))
                    }
                  />

                  <div className="grid grid-cols-3 gap-2">
                    {FRAME_OPTIONS.map((fr) => {
                      const active = s.frameId === fr.id;
                      return (
                        <button
                          key={fr.id}
                          type="button"
                          onClick={() =>
                            setS((p) => ({
                              ...p,
                              frameId: fr.id,
                              primaryColor: fr.id === "none" ? p.primaryColor : fr.previewPrimary,
                              secondaryColor: fr.id === "none" ? p.secondaryColor : fr.previewSecondary,
                              paperColor: fr.id === "none" ? p.paperColor : fr.previewBg,
                            }))
                          }
                          className={`rounded-xl border-2 p-1.5 flex flex-col items-center gap-1 transition cursor-pointer bg-white ${
                            active
                              ? "border-emerald-600 ring-1 ring-emerald-500/20 shadow-xs"
                              : "border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <FrameThumbnailPreview
                            frameId={fr.id}
                            primary={fr.previewPrimary}
                            secondary={fr.previewSecondary}
                            bg={fr.previewBg}
                          />
                          <span className="text-[10.5px] font-bold text-slate-800 truncate w-full text-center">
                            {fr.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Color & Paper */}
                  <SectionHeader
                    icon={Paintbrush}
                    title="রং ও কাগজ"
                    onReset={() =>
                      setS((p) => ({
                        ...p,
                        primaryColor: tpl.defaultPrimary,
                        secondaryColor: tpl.defaultSecondary,
                        paperColor: tpl.defaultPaper,
                        patternId: "plain",
                      }))
                    }
                  />

                  <div className="space-y-3">
                    <div>
                      <span className="block text-[11px] font-bold text-slate-600 mb-1.5">মূল রং</span>
                      <div className="flex flex-wrap gap-2">
                        {PRIMARY_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setS((p) => ({ ...p, primaryColor: hex }))}
                            className={`w-7 h-7 rounded-lg cursor-pointer transition ${
                              s.primaryColor === hex
                                ? "ring-2 ring-slate-900 ring-offset-1 scale-105"
                                : "border border-slate-200"
                            }`}
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                        ))}
                        <label
                          className="w-7 h-7 rounded-lg border border-slate-200 cursor-pointer overflow-hidden flex items-center justify-center bg-gradient-to-tr from-amber-400 via-pink-500 to-cyan-400"
                          title="কাস্টম মূল রং"
                        >
                          <input
                            type="color"
                            value={s.primaryColor}
                            onChange={(e) => setS((p) => ({ ...p, primaryColor: e.target.value }))}
                            className="opacity-0 w-0 h-0"
                          />
                        </label>
                      </div>
                    </div>

                    <div>
                      <span className="block text-[11px] font-bold text-slate-600 mb-1.5">দ্বিতীয় রং</span>
                      <div className="flex flex-wrap gap-2">
                        {SECONDARY_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setS((p) => ({ ...p, secondaryColor: hex }))}
                            className={`w-7 h-7 rounded-lg cursor-pointer transition ${
                              s.secondaryColor === hex
                                ? "ring-2 ring-slate-900 ring-offset-1 scale-105"
                                : "border border-slate-200"
                            }`}
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                        ))}
                        <label
                          className="w-7 h-7 rounded-lg border border-slate-200 cursor-pointer overflow-hidden flex items-center justify-center bg-gradient-to-tr from-indigo-500 via-rose-500 to-amber-300"
                          title="কাস্টম দ্বিতীয় রং"
                        >
                          <input
                            type="color"
                            value={s.secondaryColor}
                            onChange={(e) => setS((p) => ({ ...p, secondaryColor: e.target.value }))}
                            className="opacity-0 w-0 h-0"
                          />
                        </label>
                      </div>
                    </div>

                    <div>
                      <span className="block text-[11px] font-bold text-slate-600 mb-1.5">কাগজের রং</span>
                      <div className="flex flex-wrap gap-2">
                        {PAPER_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setS((p) => ({ ...p, paperColor: hex }))}
                            className={`w-7 h-7 rounded-lg cursor-pointer transition ${
                              s.paperColor === hex
                                ? "ring-2 ring-slate-900 ring-offset-1 scale-105"
                                : "border border-slate-300"
                            }`}
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                        ))}
                        <label
                          className="w-7 h-7 rounded-lg border border-slate-200 cursor-pointer overflow-hidden flex items-center justify-center bg-gradient-to-tr from-emerald-300 via-sky-300 to-rose-300"
                          title="কাস্টম কাগজের রং"
                        >
                          <input
                            type="color"
                            value={s.paperColor}
                            onChange={(e) => setS((p) => ({ ...p, paperColor: e.target.value }))}
                            className="opacity-0 w-0 h-0"
                          />
                        </label>
                      </div>
                    </div>

                    <div>
                      <span className="block text-[11px] font-bold text-slate-600 mb-2">কাগজের নকশা</span>
                      <div className="grid grid-cols-3 gap-2">
                        {PATTERN_OPTIONS.map((pt) => {
                          const active = s.patternId === pt.id;
                          return (
                            <button
                              key={pt.id}
                              type="button"
                              onClick={() => setS((p) => ({ ...p, patternId: pt.id as PatternId }))}
                              className={`rounded-xl border-2 h-16 p-1.5 flex flex-col justify-end items-center transition cursor-pointer bg-white overflow-hidden ${
                                active
                                  ? "border-emerald-600 ring-1 ring-emerald-500/20 shadow-xs"
                                  : "border-slate-200 hover:border-slate-300"
                              }`}
                              style={{
                                backgroundImage: getPatternBg(pt.id, s.primaryColor, 2.2),
                              }}
                            >
                              <span className="text-[10px] font-bold text-slate-800 bg-white/85 px-1.5 rounded">
                                {pt.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Title Style Picker */}
                  <SectionHeader
                    icon={Type}
                    title="শিরোনামের ধরন"
                    onReset={() => setS((p) => ({ ...p, titleStyle: tpl.defaultTitleStyle }))}
                  />
                  <div className="grid grid-cols-3 gap-2">
                    {TITLE_STYLE_OPTIONS.map((opt) =>
                      renderTitleMiniPreview(opt.id, opt.label)
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: লেখা */}
              {activeTab === "text" && (
                <div className="space-y-4">
                  <SectionHeader
                    icon={Type}
                    title={`${tpl.label}: লেখা`}
                    onReset={() =>
                      setS((p) => ({
                        ...p,
                        customTitle: tpl.title,
                        customBody: tpl.body,
                      }))
                    }
                  />

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-600">শিরোনাম</label>
                    <input
                      value={s.customTitle}
                      onChange={(e) => setS({ ...s, customTitle: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-600">মূল বিবরণ</label>
                    <textarea
                      value={s.customBody}
                      onChange={(e) => setS({ ...s, customBody: e.target.value })}
                      rows={6}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-xs leading-relaxed focus:outline-none focus:border-emerald-500"
                    />
                    <p className="text-[10.5px] text-slate-500 leading-relaxed">
                      ব্র্যাকেটের জায়গায় শিক্ষার্থীর তথ্য বসবে। ব্যবহার করা যাবে:{" "}
                      <span className="font-semibold text-slate-700">
                        {tpl.tokens.join(" ")}
                      </span>
                    </p>
                  </div>

                  <SectionHeader
                    icon={SlidersHorizontal}
                    title="ফন্ট ও আকার"
                    onReset={() =>
                      setS((p) => ({
                        ...p,
                        certFont: "solaimanlipi",
                        instituteFont: "same",
                        studentFont: "solaimanlipi",
                        instituteFontSize: 27,
                        titleFontSize: 22,
                        bodyFontSize: 13.5,
                        lineHeight: 1.85,
                      }))
                    }
                  />

                  <div className="space-y-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        সনদের ফন্ট
                      </label>
                      <select
                        value={s.certFont}
                        onChange={(e) => setS({ ...s, certFont: e.target.value as CertFontId })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white cursor-pointer"
                      >
                        <option value="solaimanlipi">সোলেমানি লিপি (ডিফল্ট)</option>
                        <option value="bangla">হিন্দ শিলিগুড়ি</option>
                        <option value="serif">বাংলা (সেরিফ)</option>
                        <option value="handwriting">কর্ণফুলি (হাতের লেখা)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        প্রতিষ্ঠানের নামের ফন্ট
                      </label>
                      <select
                        value={s.instituteFont}
                        onChange={(e) =>
                          setS({ ...s, instituteFont: e.target.value as InstituteFontId })
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white cursor-pointer"
                      >
                        <option value="same">সনদের ফন্টের মতো</option>
                        <option value="solaimanlipi">সোলেমানি লিপি</option>
                        <option value="serif">বাংলা (সেরিফ)</option>
                        <option value="bold">বোল্ড হেডিং</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        শিক্ষার্থীর তথ্যের ফন্ট
                      </label>
                      <select
                        value={s.studentFont}
                        onChange={(e) =>
                          setS({ ...s, studentFont: e.target.value as StudentFontId })
                        }
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white cursor-pointer"
                      >
                        <option value="solaimanlipi">সোলেমানি লিপি (ডিফল্ট)</option>
                        <option value="bangla">হিন্দ শিলিগুড়ি</option>
                        <option value="handwriting">কর্ণফুলি (হাতের লেখা)</option>
                      </select>
                    </div>

                    <div className="space-y-2.5 pt-1">
                      <div>
                        <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                          <span>প্রতিষ্ঠানের নাম</span>
                          <span>{s.instituteFontSize}px</span>
                        </div>
                        <input
                          type="range"
                          min={20}
                          max={40}
                          value={s.instituteFontSize}
                          onChange={(e) => setS({ ...s, instituteFontSize: Number(e.target.value) })}
                          className="w-full accent-emerald-600 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                          <span>শিরোনাম</span>
                          <span>{s.titleFontSize}px</span>
                        </div>
                        <input
                          type="range"
                          min={16}
                          max={36}
                          value={s.titleFontSize}
                          onChange={(e) => setS({ ...s, titleFontSize: Number(e.target.value) })}
                          className="w-full accent-emerald-600 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                          <span>মূল বিবরণ</span>
                          <span>{s.bodyFontSize}px</span>
                        </div>
                        <input
                          type="range"
                          min={11}
                          max={21}
                          step={0.5}
                          value={s.bodyFontSize}
                          onChange={(e) => setS({ ...s, bodyFontSize: Number(e.target.value) })}
                          className="w-full accent-emerald-600 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                          <span>লাইনের দূরত্ব</span>
                          <span>{s.lineHeight}</span>
                        </div>
                        <input
                          type="range"
                          min={1.35}
                          max={2.4}
                          step={0.05}
                          value={s.lineHeight}
                          onChange={(e) => setS({ ...s, lineHeight: Number(e.target.value) })}
                          className="w-full accent-emerald-600 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: অংশ */}
              {activeTab === "parts" && (
                <div className="space-y-4">
                  <SectionHeader
                    icon={Scissors}
                    title="মুড়ি (অফিস কপি)"
                    onReset={() =>
                      setS((p) => ({
                        ...p,
                        showCounterfoil: tpl.defaultCounterfoil,
                        showCutLine: true,
                      }))
                    }
                  />
                  <div className="space-y-2">
                    <ToggleSwitch
                      checked={s.showCounterfoil}
                      onChange={() => setS((p) => ({ ...p, showCounterfoil: !p.showCounterfoil }))}
                      label="বাম পাশে মুড়ি অংশ"
                    />
                    {s.showCounterfoil && (
                      <ToggleSwitch
                        checked={s.showCutLine}
                        onChange={() => setS((p) => ({ ...p, showCutLine: !p.showCutLine }))}
                        label="কাটার দাগ"
                      />
                    )}
                  </div>

                  <SectionHeader
                    icon={Puzzle}
                    title="সনদের অংশ"
                    onReset={() =>
                      setS((p) => ({
                        ...p,
                        showLogo: true,
                        showGradingTable: tpl.defaultGradingTable,
                        showSerial: true,
                        showDate: true,
                        watermarkMode: "none",
                        watermarkOpacity: 14,
                      }))
                    }
                  />

                  <div className="space-y-2">
                    <ToggleSwitch
                      checked={s.showLogo}
                      onChange={() => setS((p) => ({ ...p, showLogo: !p.showLogo }))}
                      label="লোগো"
                    />
                    <ToggleSwitch
                      checked={s.showGradingTable}
                      onChange={() => setS((p) => ({ ...p, showGradingTable: !p.showGradingTable }))}
                      label="গ্রেডিং ছক"
                    />
                    <ToggleSwitch
                      checked={s.showSerial}
                      onChange={() => setS((p) => ({ ...p, showSerial: !p.showSerial }))}
                      label="ক্রমিক নং"
                    />
                    <ToggleSwitch
                      checked={s.showDate}
                      onChange={() => setS((p) => ({ ...p, showDate: !p.showDate }))}
                      label="তারিখ"
                    />
                  </div>

                  <div className="space-y-2 pt-1">
                    <span className="block text-[11px] font-bold text-slate-600">জলছাপ</span>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ["none", "নেই"],
                          ["logo", "নিজের লোগো"],
                          ["name", "নাম"],
                        ] as const
                      ).map(([wm, label]) => {
                        const active = s.watermarkMode === wm;
                        return (
                          <button
                            key={wm}
                            type="button"
                            onClick={() => setS((p) => ({ ...p, watermarkMode: wm }))}
                            className={`rounded-xl border-2 p-2 flex flex-col items-center gap-1.5 transition cursor-pointer bg-white ${
                              active
                                ? "border-emerald-600 ring-1 ring-emerald-500/20 shadow-xs"
                                : "border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            <div className="w-full h-11 rounded border border-amber-200/70 bg-amber-50/40 relative flex items-center justify-center overflow-hidden">
                              {wm === "none" && (
                                <div className="w-10 space-y-1 opacity-40">
                                  <div className="h-0.5 bg-slate-500" />
                                  <div className="h-0.5 bg-slate-500 w-7" />
                                  <div className="h-0.5 bg-slate-500" />
                                </div>
                              )}
                              {wm === "logo" && (
                                <span className="text-[10px] font-bold text-slate-400">
                                  {s.logoUrl ? (
                                    <img src={s.logoUrl} alt="Logo" className="w-7 h-7 object-contain opacity-60" />
                                  ) : (
                                    "লোগো"
                                  )}
                                </span>
                              )}
                              {wm === "name" && (
                                <span className="text-[7.5px] font-black -rotate-12 text-slate-500/70 truncate px-1">
                                  {s.instituteName}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-bold text-slate-800">{label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {s.watermarkMode === "logo" && !s.logoUrl && (
                      <p className="text-[11px] font-bold text-amber-700">
                        লোগো দেওয়া নেই। “প্রতিষ্ঠান” ট্যাব থেকে লোগো দিন।
                      </p>
                    )}

                    <div className="pt-1">
                      <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>জলছাপের গাঢ়ত্ব</span>
                        <span>{s.watermarkOpacity}%</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={35}
                        value={s.watermarkOpacity}
                        onChange={(e) => setS({ ...s, watermarkOpacity: Number(e.target.value) })}
                        className="w-full accent-emerald-600 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: প্রতিষ্ঠান */}
              {activeTab === "institute" && (
                <div className="space-y-4">
                  <SectionHeader
                    icon={Building2}
                    title="প্রতিষ্ঠানের তথ্য"
                    onReset={() =>
                      setS((p) => ({
                        ...p,
                        instituteName:
                          schoolProfile?.schoolName || DEFAULT_CERT_SETTINGS.instituteName,
                        instituteAddress:
                          schoolProfile?.schoolAddress || DEFAULT_CERT_SETTINGS.instituteAddress,
                        instituteMobile: DEFAULT_CERT_SETTINGS.instituteMobile,
                        establishedYear: "",
                        eiinCode: "",
                      }))
                    }
                  />

                  <p className="text-[11px] text-slate-500">
                    খালি রাখলে আপনার প্রতিষ্ঠানের প্রোফাইল থেকে নেওয়া হবে।
                  </p>

                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        প্রতিষ্ঠানের নাম
                      </label>
                      <input
                        value={s.instituteName}
                        onChange={(e) => setS({ ...s, instituteName: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        ঠিকানা
                      </label>
                      <input
                        value={s.instituteAddress}
                        onChange={(e) => setS({ ...s, instituteAddress: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        মোবাইল
                      </label>
                      <input
                        value={s.instituteMobile}
                        onChange={(e) => setS({ ...s, instituteMobile: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          স্থাপিত (সাল)
                        </label>
                        <input
                          value={s.establishedYear}
                          onChange={(e) => setS({ ...s, establishedYear: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          প্রতিষ্ঠান কোড
                        </label>
                        <input
                          value={s.eiinCode}
                          onChange={(e) => setS({ ...s, eiinCode: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="font-bold text-slate-800">লোগো</span>
                      <div className="flex items-center gap-2">
                        {s.logoUrl && (
                          <button
                            type="button"
                            onClick={() => setS({ ...s, logoUrl: "" })}
                            className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title="লোগো সরান"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 hover:border-emerald-400 text-[11px] font-bold cursor-pointer">
                          <Upload className="w-3 h-3" />
                          <span>আপলোড</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleImageUpload(e, "logoUrl")}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Signatures & Seal */}
                  <SectionHeader
                    icon={Paintbrush}
                    title="স্বাক্ষর ও সীল"
                    onReset={() =>
                      setS((p) => ({
                        ...p,
                        showLeftSign: true,
                        leftSignTitle: "শ্রেণি শিক্ষক",
                        leftSignName: "",
                        leftSignImg: "",
                        showRightSign: true,
                        rightSignTitle: "প্রধান শিক্ষক",
                        rightSignName: "",
                        rightSignImg: "",
                        showSeal: true,
                      }))
                    }
                  />

                  <div className="space-y-3">
                    <ToggleSwitch
                      checked={s.showLeftSign}
                      onChange={() => setS((p) => ({ ...p, showLeftSign: !p.showLeftSign }))}
                      label="বাম পাশের স্বাক্ষর"
                    />
                    {s.showLeftSign && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10.5px] font-bold text-slate-600 mb-1">পদবি</label>
                            <input
                              value={s.leftSignTitle}
                              onChange={(e) => setS({ ...s, leftSignTitle: e.target.value })}
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] font-bold text-slate-600 mb-1">নাম</label>
                            <input
                              value={s.leftSignName}
                              onChange={(e) => setS({ ...s, leftSignName: e.target.value })}
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                          <span className="font-bold text-slate-700">স্বাক্ষরের ছবি</span>
                          <div className="flex items-center gap-1.5">
                            {s.leftSignImg && (
                              <button
                                type="button"
                                onClick={() => setS({ ...s, leftSignImg: "" })}
                                className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <label className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-bold cursor-pointer">
                              <Upload className="w-3 h-3" />
                              <span>আপলোড</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleImageUpload(e, "leftSignImg")}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="px-3 py-2 rounded-xl bg-slate-100 font-bold text-slate-700">
                      ডান পাশের স্বাক্ষর
                    </div>
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10.5px] font-bold text-slate-600 mb-1">পদবি</label>
                          <input
                            value={s.rightSignTitle}
                            onChange={(e) => setS({ ...s, rightSignTitle: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] font-bold text-slate-600 mb-1">নাম</label>
                          <input
                            value={s.rightSignName}
                            onChange={(e) => setS({ ...s, rightSignName: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="font-bold text-slate-700">স্বাক্ষরের ছবি</span>
                        <div className="flex items-center gap-1.5">
                          {s.rightSignImg && (
                            <button
                              type="button"
                              onClick={() => setS({ ...s, rightSignImg: "" })}
                              className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <label className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-bold cursor-pointer">
                            <Upload className="w-3 h-3" />
                            <span>আপলোড</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleImageUpload(e, "rightSignImg")}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    </div>

                    <ToggleSwitch
                      checked={s.showSeal}
                      onChange={() => setS((p) => ({ ...p, showSeal: !p.showSeal }))}
                      label="সীলের জায়গা"
                    />
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* PRINT-ONLY LANDSCAPE CONTAINER */}
      <div className="hidden print:block certificate-print-root">
        {sheetsToPrint.map((st, idx) => (
          <div
            key={idx}
            className="certificate-print-page flex items-center justify-center"
            style={{
              pageBreakAfter: idx < sheetsToPrint.length - 1 ? "always" : "auto",
            }}
          >
            <CertificateSheet
              student={st}
              settings={s}
              forPrint
              className="shadow-none"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
