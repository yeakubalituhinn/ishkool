import React, { useCallback, useEffect, useState } from "react";
import {
  MessageSquare,
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  ToggleLeft,
  ToggleRight,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { authFetch } from "../lib/firebase";
import type { SupportFaq } from "./SupportChatbotWidget";

export default function AdminFaqManager() {
  const [faqs, setFaqs] = useState<SupportFaq[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [category, setCategory] = useState("সাধারণ");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [editing, setEditing] = useState<SupportFaq | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SupportFaq | null>(null);
  const [saving, setSaving] = useState(false);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 4000);
  }, []);

  const loadFaqs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch("/api/admin/support-faqs");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "প্রশ্নোত্তর লোড হয়নি।");
      setFaqs(Array.isArray(data.faqs) ? data.faqs : []);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    } finally {
      setLoading(false);
    }
  }, [showNotice]);

  useEffect(() => {
    loadFaqs().catch(() => {});
  }, [loadFaqs]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) {
      showNotice("error", "প্রশ্ন ও উত্তর দুটিই লিখুন।");
      return;
    }
    setSaving(true);
    try {
      const res = await authFetch("/api/admin/support-faqs", {
        method: "POST",
        body: JSON.stringify({
          category: category.trim() || "সাধারণ",
          question: question.trim(),
          answer: answer.trim(),
          sortOrder: faqs.length + 1,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "যুক্ত করা যায়নি।");
      setFaqs((prev) => [...prev, data.faq]);
      setQuestion("");
      setAnswer("");
      showNotice("success", "নতুন চ্যাটবট প্রশ্নোত্তর যুক্ত হয়েছে।");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (faq: SupportFaq) => {
    try {
      const res = await authFetch(`/api/admin/support-faqs/${faq.id}`, {
        method: "PUT",
        body: JSON.stringify({ isActive: !faq.isActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "আপডেট হয়নি।");
      setFaqs((prev) => prev.map((f) => (f.id === faq.id ? data.faq : f)));
      showNotice("success", data.faq.isActive ? "প্রশ্নোত্তর চালু হয়েছে।" : "প্রশ্নোত্তর লুকানো হয়েছে।");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.question.trim() || !editing.answer.trim()) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/admin/support-faqs/${editing.id}`, {
        method: "PUT",
        body: JSON.stringify({
          category: editing.category,
          question: editing.question,
          answer: editing.answer,
          sortOrder: editing.sortOrder,
          isActive: editing.isActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "আপডেট ব্যর্থ হয়েছে।");
      setFaqs((prev) => prev.map((f) => (f.id === editing.id ? data.faq : f)));
      setEditing(null);
      showNotice("success", "প্রশ্নোত্তর সফলভাবে আপডেট হয়েছে।");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      const res = await authFetch(`/api/admin/support-faqs/${confirmDelete.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("মুছে ফেলা যায়নি।");
      setFaqs((prev) => prev.filter((f) => f.id !== confirmDelete.id));
      showNotice("success", "প্রশ্নোত্তর মুছে ফেলা হয়েছে।");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "ত্রুটি ঘটেছে।");
    } finally {
      setConfirmDelete(null);
    }
  };

  return (
    <div className="space-y-4 text-left font-sans">
      {notice && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            notice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Add New Q&A */}
      <form
        onSubmit={handleAdd}
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-3xs"
      >
        <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-teal-600" />
          <span>AI চ্যাটবটের নির্দিষ্ট প্রশ্ন ও উত্তর যুক্ত করুন</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-600 mb-1">বিভাগ</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="যেমন: প্রিন্ট ও PDF"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-bold text-slate-600 mb-1">নির্দিষ্ট প্রশ্ন</label>
            <input
              type="text"
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="যেমন: প্রশ্নপত্র PDF ডাউনলোড করব কীভাবে?"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block font-bold text-slate-600 mb-1">নির্ধারিত উত্তর</label>
            <textarea
              required
              rows={2}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="চ্যাটবট যে উত্তরটি সরাসরি দেখাবে এবং AI কে তথ্যসূত্র হিসেবে দেবে..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          <Plus className="w-4 h-4" />
          <span>প্রশ্নোত্তর যুক্ত করুন</span>
        </button>
      </form>

      {/* List */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-3xs">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-black text-slate-800">
            সংরক্ষিত প্রশ্নোত্তর তালিকা ({faqs.length})
          </h4>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
            <span>লোড হচ্ছে...</span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {faqs.map((faq) => (
              <div
                key={faq.id}
                className={`rounded-xl border p-3.5 space-y-1.5 ${
                  faq.isActive ? "border-slate-200 bg-slate-50/40" : "border-slate-200 bg-slate-100/70 opacity-70"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded bg-teal-50 text-teal-800 text-[10px] font-bold mb-1">
                      {faq.category}
                    </span>
                    <h5 className="text-xs font-black text-slate-800">{faq.question}</h5>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(faq)}
                      className="p-1 rounded-lg hover:bg-slate-200 cursor-pointer"
                      title={faq.isActive ? "লুকান" : "চালু করুন"}
                    >
                      {faq.isActive ? (
                        <ToggleRight className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <ToggleLeft className="w-5 h-5 text-slate-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing({ ...faq })}
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(faq)}
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 space-y-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h4 className="text-sm font-black text-slate-800">প্রশ্নোত্তর সম্পাদনা</h4>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">বিভাগ</label>
              <input
                type="text"
                value={editing.category}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">প্রশ্ন</label>
              <input
                type="text"
                required
                value={editing.question}
                onChange={(e) => setEditing({ ...editing, question: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">উত্তর</label>
              <textarea
                required
                rows={4}
                value={editing.answer}
                onChange={(e) => setEditing({ ...editing, answer: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>সংরক্ষণ করুন</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-4 shadow-xl">
            <h4 className="text-sm font-black text-slate-800">মুছে ফেলার নিশ্চিতকরণ</h4>
            <p className="text-xs text-slate-600">
              আপনি কি নিশ্চিত যে <strong>{confirmDelete.question}</strong> মুছে ফেলতে চান?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
