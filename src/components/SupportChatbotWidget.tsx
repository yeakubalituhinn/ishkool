import React, { useEffect, useRef, useState } from "react";
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  Phone,
  Mail,
  Loader2,
  RotateCcw,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

export interface SupportFaq {
  id: number;
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: "faq" | "ai";
  isError?: boolean;
}

interface SupportChatbotWidgetProps {
  isOpen: boolean;
  onToggle: (open: boolean) => void;
}

const WELCOME_MSG: ChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "আসসালামু আলাইকুম! আমি ইশকুল ২৪/৭ AI সহায়ক। নিচের নির্দিষ্ট প্রশ্নগুলোতে ক্লিক করুন অথবা সরাসরি আপনার প্রশ্ন লিখুন।",
  source: "faq",
};

export default function SupportChatbotWidget({
  isOpen,
  onToggle,
}: SupportChatbotWidgetProps) {
  const [faqs, setFaqs] = useState<SupportFaq[]>([]);
  const [showFaqChips, setShowFaqChips] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MSG]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetch("/api/support/faqs")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.faqs)) {
          setFaqs(data.faqs);
        }
      })
      .catch(() => {});
    window.setTimeout(() => inputRef.current?.focus(), 120);
  }, [isOpen]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (rawText: string, presetFaq?: SupportFaq) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      text,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setShowFaqChips(false);

    if (presetFaq) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          text: presetFaq.answer,
          source: "faq",
        },
      ]);
      return;
    }

    setLoading(true);
    try {
      const historyPayload = messages
        .filter((m) => m.id !== "welcome" && !m.isError)
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch("/api/support/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history: historyPayload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.reply) {
        throw new Error(data?.error || "উত্তর আনতে সমস্যা হয়েছে।");
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          text: String(data.reply),
          source: data.source === "faq" ? "faq" : "ai",
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: "assistant",
          text:
            err instanceof Error
              ? err.message
              : "AI চ্যাটবট সাময়িকভাবে অনুপলব্ধ। ০১৪০০ ১০৯৩১০ নম্বরে যোগাযোগ করুন।",
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setMessages([WELCOME_MSG]);
    setShowFaqChips(true);
  };

  return (
    <div className="print:hidden">
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => onToggle(true)}
          aria-label="ইশকুল ২৪/৭ AI চ্যাটবট খুলুন"
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 group flex items-center gap-2 p-3 sm:pl-3.5 sm:pr-4 sm:py-3 rounded-full bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white shadow-lg shadow-teal-700/30 border border-teal-400/30 cursor-pointer transition-all hover:scale-[1.03]"
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-300 opacity-80" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-300" />
          </span>
          <MessageSquare className="w-4 h-4 shrink-0" />
          <span className="text-xs font-extrabold hidden sm:inline">২৪/৭ AI সহায়ক</span>
        </button>
      )}

      {/* Chatbot Panel */}
      {isOpen && (
        <div className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-50 w-[min(calc(100vw-24px),380px)] h-[min(82vh,540px)] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden font-sans text-left">
          {/* Header */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-teal-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-amber-300" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-black tracking-tight truncate">
                  ইশকুল ২৪/৭ AI সহায়ক
                </h3>
                <p className="text-[10px] text-emerald-200 font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                  সক্রিয় • তাৎক্ষণিক প্রশ্নোত্তর ও সহায়তা
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                title="চ্যাট রিসেট"
                className="p-1.5 rounded-lg hover:bg-white/15 text-teal-100 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onToggle(false)}
                title="বন্ধ করুন"
                className="p-1.5 rounded-lg hover:bg-white/15 text-teal-100 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Predefined Quick FAQ Chips */}
          {faqs.length > 0 && (
            <div className="border-b border-slate-100 bg-teal-50/50 px-3 py-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowFaqChips((v) => !v)}
                className="w-full flex items-center justify-between text-[11px] font-extrabold text-teal-900 cursor-pointer"
              >
                <span>নির্দিষ্ট প্রশ্ন ও উত্তর ({faqs.length})</span>
                {showFaqChips ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              {showFaqChips && (
                <div className="mt-2 flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-0.5">
                  {faqs.map((faq) => (
                    <button
                      key={faq.id}
                      type="button"
                      onClick={() => void sendMessage(faq.question, faq)}
                      className="text-left text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-white hover:bg-teal-600 hover:text-white border border-teal-200 text-teal-900 transition-colors cursor-pointer leading-snug"
                    >
                      {faq.question}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Chat Transcript */}
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 bg-slate-50/60">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-teal-600 text-white rounded-br-sm font-medium"
                      : msg.isError
                      ? "bg-rose-50 border border-rose-200 text-rose-800 rounded-bl-sm font-medium"
                      : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-2xs"
                  }`}
                >
                  <p>{msg.text}</p>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-3.5 py-2 text-xs text-slate-500 flex items-center gap-2 shadow-2xs">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                  <span>উত্তর তৈরি হচ্ছে...</span>
                </div>
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="আপনার প্রশ্ন লিখুন..."
              disabled={loading}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:border-teal-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="p-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white cursor-pointer transition-colors shrink-0"
              aria-label="পাঠান"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          {/* Direct Contact Strip */}
          <div className="bg-slate-50 border-t border-slate-100 px-3 py-1.5 flex items-center justify-between text-[10px] font-bold text-slate-500 shrink-0">
            <a
              href="tel:+8801400109310"
              className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
            >
              <Phone className="w-3 h-3 text-teal-600" />
              <span>০১৪০০ ১০৯৩১০</span>
            </a>
            <a
              href="mailto:ishkooladmin@gmail.com"
              className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
            >
              <Mail className="w-3 h-3 text-pink-600" />
              <span>ishkooladmin@gmail.com</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
