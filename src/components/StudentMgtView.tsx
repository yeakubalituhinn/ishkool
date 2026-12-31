import React, { useState } from "react";
import { 
  Users, Plus, Search, Trash2, Edit, Check, GraduationCap, TrendingUp, Filter, AlertCircle, Trophy, ShieldCheck
} from "lucide-react";
import { 
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, BarChart, Bar 
} from "recharts";

interface Student {
  id: string;
  name: string;
  roll: string;
  classLevel: string;
  section: string;
  averageScore: number;
  scienceMark: number;
  mathMark: number;
  englishMark: number;
}

interface Teacher {
  id: string;
  name: string;
  subject: string;
  role: "অ্যাডমিন" | "প্রশ্ন প্রণেতা" | "পরীক্ষক";
  permissions: string[];
}

export default function StudentMgtView() {
  const [activeSubTab, setActiveSubTab] = useState<"students" | "merit" | "teachers">("students");

  const [students, setStudents] = useState<Student[]>(() => {
    try {
      const saved = localStorage.getItem("qp_students");
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      { id: "1", name: "আব্দুল্লাহ আল মামুন", roll: "১০০১", classLevel: "অষ্টম শ্রেণী", section: "ক", averageScore: 82, scienceMark: 85, mathMark: 90, englishMark: 72 },
      { id: "2", name: "ফাতেমা আক্তার তিশা", roll: "১০০২", classLevel: "অষ্টম শ্রেণী", section: "ক", averageScore: 91, scienceMark: 92, mathMark: 96, englishMark: 85 },
      { id: "3", name: "মোঃ সাজ্জাদ হোসেন", roll: "১০০৩", classLevel: "অষ্টম শ্রেণী", section: "খ", averageScore: 74, scienceMark: 70, mathMark: 82, englishMark: 70 },
      { id: "4", name: "সুমাইয়া জাহান সুমি", roll: "১০০৪", classLevel: "নবম শ্রেণী", section: "ক", averageScore: 88, scienceMark: 89, mathMark: 91, englishMark: 84 },
      { id: "5", name: "তাহসিন আহমেদ নিলয়", roll: "১০০৫", classLevel: "নবম শ্রেণী", section: "ক", averageScore: 65, scienceMark: 60, mathMark: 55, englishMark: 80 }
    ];
  });

  const [teachers, setTeachers] = useState<Teacher[]>(() => {
    try {
      const saved = localStorage.getItem("qp_teachers");
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      { id: "t-1", name: "ড. মোঃ রফিকুল ইসলাম", subject: "বিজ্ঞান", role: "অ্যাডমিন", permissions: ["প্রশ্ন তৈরি", "OMR মূল্যায়ন", "ফলাফল প্রকাশ", "শিক্ষক নিয়ন্ত্রণ"] },
      { id: "t-2", name: "নাসরিন সুলতানা", subject: "গণিত", role: "প্রশ্ন প্রণেতা", permissions: ["প্রশ্ন তৈরি", "স্মার্টবোর্ড"] },
      { id: "t-3", name: "মোঃ কামরুল হাসান", subject: "ইংরেজি", role: "পরীক্ষক", permissions: ["OMR মূল্যায়ন", "অনলাইন পরীক্ষা"] }
    ];
  });

  const [newTeacherName, setNewTeacherName] = useState("");
  const [newTeacherSubject, setNewTeacherSubject] = useState("গণিত");
  const [newTeacherRole, setNewTeacherRole] = useState<Teacher["role"]>("প্রশ্ন প্রণেতা");

  React.useEffect(() => {
    try { localStorage.setItem("qp_students", JSON.stringify(students)); } catch {}
  }, [students]);

  React.useEffect(() => {
    try { localStorage.setItem("qp_teachers", JSON.stringify(teachers)); } catch {}
  }, [teachers]);

  // Form states
  const [name, setName] = useState("");
  const [roll, setRoll] = useState("");
  const [classLevel, setClassLevel] = useState("অষ্টম শ্রেণী");
  const [section, setSection] = useState("ক");
  const [scienceMark, setScienceMark] = useState(80);
  const [mathMark, setMathMark] = useState(80);
  const [englishMark, setEnglishMark] = useState(80);
  
  const [searchTerm, setSearchTerm] = useState("");
  const [classFilter, setClassFilter] = useState("All");
  const [showAddForm, setShowAddForm] = useState(false);

  // Chart data
  const chartData = [
    { name: "মিড-টার্ম", অষ্টম: 78, নবম: 81 },
    { name: "অর্ধ-বার্ষিক", অষ্টম: 81, নবম: 84 },
    { name: "প্রাক-নির্বাচনী", অষ্টম: 83, নবম: 85 },
    { name: "বার্ষিক পরীক্ষা", অষ্টম: 85, নবম: 89 }
  ];

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !roll.trim()) {
      alert("দয়া করে নাম ও রোল নম্বর লিখুন!");
      return;
    }

    const avg = Math.round((Number(scienceMark) + Number(mathMark) + Number(englishMark)) / 3);
    const newStudent: Student = {
      id: Date.now().toString(),
      name,
      roll,
      classLevel,
      section,
      averageScore: avg,
      scienceMark: Number(scienceMark),
      mathMark: Number(mathMark),
      englishMark: Number(englishMark)
    };

    setStudents(prev => [...prev, newStudent]);
    setName("");
    setRoll("");
    setScienceMark(80);
    setMathMark(80);
    setEnglishMark(80);
    setShowAddForm(false);
  };

  const handleDeleteStudent = (id: string) => {
    setStudents(prev => prev.filter(s => s.id !== id));
  };

  const filteredStudents = students.filter(s => {
    const matchSearch = s.name.toLowerCase().includes(searchTerm.toLowerCase()) || s.roll.includes(searchTerm);
    const matchFilter = classFilter === "All" || s.classLevel === classFilter;
    return matchSearch && matchFilter;
  });

  const handleAddTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeacherName.trim()) return;
    const rolePerms: Record<Teacher["role"], string[]> = {
      "অ্যাডমিন": ["প্রশ্ন তৈরি", "OMR মূল্যায়ন", "ফলাফল প্রকাশ", "শিক্ষক নিয়ন্ত্রণ"],
      "প্রশ্ন প্রণেতা": ["প্রশ্ন তৈরি", "স্মার্টবোর্ড"],
      "পরীক্ষক": ["OMR মূল্যায়ন", "অনলাইন পরীক্ষা"]
    };
    setTeachers((prev) => [
      ...prev,
      {
        id: `t-${Date.now()}`,
        name: newTeacherName.trim(),
        subject: newTeacherSubject,
        role: newTeacherRole,
        permissions: rolePerms[newTeacherRole]
      }
    ]);
    setNewTeacherName("");
  };

  const meritList = [...filteredStudents].sort((a, b) => b.averageScore - a.averageScore);

  const getGrade = (score: number) => {
    if (score >= 80) return "A+ (5.00)";
    if (score >= 70) return "A (4.00)";
    if (score >= 60) return "A- (3.50)";
    if (score >= 50) return "B (3.00)";
    if (score >= 40) return "C (2.00)";
    return "F (0.00)";
  };

  return (
    <div className="space-y-6 font-sans text-left">
      {/* 1. Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200/80 gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">শিক্ষার্থী, শিক্ষক ও মেধা তালিকা ব্যবস্থাপনা</h2>
          <p className="text-xs text-slate-500 font-sans mt-0.5">ফলাফল বিশ্লেষণ চার্ট, মেধা তালিকা, শিক্ষক ও পারমিশন নিয়ন্ত্রণ।</p>
        </div>
        {activeSubTab === "students" && (
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs py-2 px-4 rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showAddForm ? "ফর্ম বন্ধ করুন" : "নতুন শিক্ষার্থী যোগ করুন"}
          </button>
        )}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 w-fit">
        <button
          type="button"
          onClick={() => setActiveSubTab("students")}
          className={`px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
            activeSubTab === "students" ? "bg-teal-600 text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Users className="w-3.5 h-3.5" /> শিক্ষার্থী ও রিপোর্ট
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab("merit")}
          className={`px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
            activeSubTab === "merit" ? "bg-teal-600 text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Trophy className="w-3.5 h-3.5" /> মেধা তালিকা (Merit List)
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab("teachers")}
          className={`px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
            activeSubTab === "teachers" ? "bg-teal-600 text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" /> শিক্ষক ও পারমিশন
        </button>
      </div>

      {activeSubTab === "merit" && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
          <div className="flex items-center justify-between border-b pb-2.5">
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-500" />
              স্বয়ংক্রিয় মেধা তালিকা (Merit Ranking)
            </h3>
            <span className="text-[10px] font-bold text-slate-500">মোট {meritList.length} জন</span>
          </div>
          <div className="overflow-x-auto border border-slate-150 rounded-xl">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b text-slate-500 font-bold">
                  <th className="py-2.5 px-4">মেধাক্রম</th>
                  <th className="py-2.5 px-4">রোল</th>
                  <th className="py-2.5 px-4">শিক্ষার্থীর নাম</th>
                  <th className="py-2.5 px-4">শ্রেণি ও শাখা</th>
                  <th className="py-2.5 px-4 text-center">মোট নম্বর (৩০০ এ)</th>
                  <th className="py-2.5 px-4 text-center">গড় %</th>
                  <th className="py-2.5 px-4 text-center">গ্রেড (GPA)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {meritList.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 font-black text-teal-700">#{idx + 1}</td>
                    <td className="py-3 px-4 font-mono font-bold">{s.roll}</td>
                    <td className="py-3 px-4 font-bold text-slate-800">{s.name}</td>
                    <td className="py-3 px-4">{s.classLevel} ({s.section})</td>
                    <td className="py-3 px-4 text-center font-mono font-bold">{s.scienceMark + s.mathMark + s.englishMark}</td>
                    <td className="py-3 px-4 text-center font-mono font-extrabold text-emerald-700">{s.averageScore}%</td>
                    <td className="py-3 px-4 text-center font-bold">{getGrade(s.averageScore)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === "teachers" && (
        <div className="space-y-5">
          <form onSubmit={handleAddTeacher} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-3">
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">নতুন শিক্ষক যুক্ত করুন ও পারমিশন দিন</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={newTeacherName}
                onChange={(e) => setNewTeacherName(e.target.value)}
                placeholder="শিক্ষকের নাম"
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50/50"
              />
              <input
                type="text"
                value={newTeacherSubject}
                onChange={(e) => setNewTeacherSubject(e.target.value)}
                placeholder="বিষয়"
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50/50"
              />
              <select
                value={newTeacherRole}
                onChange={(e) => setNewTeacherRole(e.target.value as Teacher["role"])}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 cursor-pointer"
              >
                <option value="অ্যাডমিন">অ্যাডমিন (সকল অনুমতি)</option>
                <option value="প্রশ্ন প্রণেতা">প্রশ্ন প্রণেতা</option>
                <option value="পরীক্ষক">পরীক্ষক (OMR ও অনলাইন)</option>
              </select>
              <button
                type="submit"
                className="bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold py-2 px-4 cursor-pointer flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" /> যুক্ত করুন
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {teachers.map((t) => (
              <div key={t.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-3xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-black text-slate-800">{t.name}</h4>
                    <p className="text-[11px] text-slate-500">বিষয়: {t.subject}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTeachers((prev) => prev.filter((item) => item.id !== t.id))}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-100">
                  পদবি: {t.role}
                </span>
                <div className="flex flex-wrap gap-1">
                  {t.permissions.map((perm) => (
                    <span key={perm} className="text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-100 font-bold px-2 py-0.5 rounded">
                      ✓ {perm}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSubTab === "students" && (<>

      {/* 2. Add Student Collapsible Form */}
      {showAddForm && (
        <form onSubmit={handleAddStudent} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest border-b pb-2">নতুন শিক্ষার্থীর তথ্য</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">শিক্ষার্থীর পূর্ণ নাম <span className="text-rose-500">*</span></label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="উদা: রিফাত হাসান"
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">রোল নম্বর <span className="text-rose-500">*</span></label>
              <input
                type="text"
                required
                value={roll}
                onChange={(e) => setRoll(e.target.value)}
                placeholder="উদা: ১০০৬"
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">শ্রেণী</label>
              <select
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value)}
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50"
              >
                <option value="অষ্টম শ্রেণী">অষ্টম শ্রেণী</option>
                <option value="নবম শ্রেণী">নবম শ্রেণী</option>
                <option value="দশম শ্রেণী">দশম শ্রেণী</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">শাখা / সেকশন</label>
              <input
                type="text"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="উদা: ক"
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">বিজ্ঞান প্রাপ্ত নম্বর (১০০ এ)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={scienceMark}
                onChange={(e) => setScienceMark(Number(e.target.value))}
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">গণিত প্রাপ্ত নম্বর (১০০ এ)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={mathMark}
                onChange={(e) => setMathMark(Number(e.target.value))}
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">ইংরেজি প্রাপ্ত নম্বর (১০০ এ)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={englishMark}
                onChange={(e) => setEnglishMark(Number(e.target.value))}
                className="w-full px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50"
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end pt-2">
            <button
              type="submit"
              className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs transition-all cursor-pointer shadow-3xs"
            >
              সংরক্ষণ করুন
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-1.5 bg-slate-105 hover:bg-slate-200 text-slate-600 rounded-xl text-xs transition-all cursor-pointer"
            >
              বাতিল
            </button>
          </div>
        </form>
      )}

      {/* 3. Analysis Graph Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Class Averages Over Time linechart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
          <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-teal-600" />
            শ্রেণীভিত্তিক গড় ফলাফলের অগ্রগতি চার্ট
          </h3>
          <div className="h-64 font-sans text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" stroke="#94a3b8" />
                <YAxis domain={[50, 100]} stroke="#94a3b8" />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="অষ্টম" stroke="#4f46e5" strokeWidth={3} activeDot={{ r: 8 }} name="অষ্টম শ্রেণী গড়" />
                <Line type="monotone" dataKey="নবম" stroke="#10b981" strokeWidth={3} name="নবম শ্রেণী গড়" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Subject wise average comparison barchart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
          <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-teal-600" />
            সাম্প্রতিক কুইজে বিষয়ভিত্তিক গড় নম্বর
          </h3>
          <div className="h-64 font-sans text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[
                { subject: "বিজ্ঞান", গড়: 81 },
                { subject: "গণিত", গড়: 78 },
                { subject: "ইংরেজি", গড়: 76 }
              ]} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="subject" stroke="#94a3b8" />
                <YAxis domain={[0, 100]} stroke="#94a3b8" />
                <Tooltip />
                <Bar dataKey="গড়" fill="#6366f1" radius={[8, 8, 0, 0]} maxBarSize={45} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 4. Student List Filters & Directory */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-xs font-extrabold text-slate-800 tracking-wider uppercase">শিক্ষার্থী তালিকা</h3>
          
          <div className="flex flex-wrap gap-2 items-center">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="রোল বা নাম খুঁজুন..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-3.5 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 bg-slate-50/50 w-full sm:w-48 font-medium font-sans"
              />
            </div>

            {/* Class Level Selector Filter */}
            <div className="flex items-center gap-1 border border-slate-200 rounded-xl bg-slate-50/50 px-2 py-1">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="text-xs font-bold bg-transparent focus:outline-none cursor-pointer text-slate-600"
              >
                <option value="All">সকল শ্রেণী</option>
                <option value="অষ্টম শ্রেণী">অষ্টম শ্রেণী</option>
                <option value="নবম শ্রেণী">নবম শ্রেণী</option>
                <option value="দশম শ্রেণী">দশম শ্রেণী</option>
              </select>
            </div>
          </div>
        </div>

        {/* Directory Table */}
        <div className="overflow-x-auto border border-slate-150 rounded-xl">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-150 text-slate-500 font-bold font-sans">
                <th className="py-2.5 px-4">রোল নম্বর</th>
                <th className="py-2.5 px-4">শিক্ষার্থীর নাম</th>
                <th className="py-2.5 px-4">শ্রেণী ও সেকশন</th>
                <th className="py-2.5 px-4 text-center">বিজ্ঞান</th>
                <th className="py-2.5 px-4 text-center">গণিত</th>
                <th className="py-2.5 px-4 text-center">ইংরেজি</th>
                <th className="py-2.5 px-4 text-center">গড় নম্বর</th>
                <th className="py-2.5 px-4 text-center">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sans font-medium text-slate-700 bg-white">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 font-medium">
                    কোনো শিক্ষার্থীর রেকর্ড পাওয়া যায়নি!
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/40 transition-colors">
                    <td className="py-3 px-4 font-bold text-teal-900">{student.roll}</td>
                    <td className="py-3 px-4 font-bold text-slate-800">{student.name}</td>
                    <td className="py-3 px-4">{student.classLevel} ({student.section})</td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-slate-600">{student.scienceMark}</td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-slate-600">{student.mathMark}</td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-slate-600">{student.englishMark}</td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        student.averageScore >= 80 
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-150" 
                          : student.averageScore >= 60 
                          ? "bg-teal-50 text-teal-850 border border-teal-100" 
                          : "bg-rose-50 text-rose-800 border border-rose-150"
                      }`}>
                        {student.averageScore}%
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => handleDeleteStudent(student.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="রিমুভ করুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>)}
    </div>
  );
}
