import React from "react";
import { BookOpen, Video, FileText, ChevronRight, HelpCircle, ExternalLink } from "lucide-react";

export default function TutorialView() {
  const videoTutorials = [
    { title: "১ ক্লিকে বোর্ডের মানসম্পন্ন প্রশ্ন তৈরি করার নিয়ম", duration: "৩ মিনিট ৪৫ সেকেন্ড", desc: "কিভাবে প্রতিষ্ঠানের নাম, লোগো এবং অধ্যায় কাস্টমাইজ করে বোর্ড স্ট্যান্ডার্ড প্রশ্নপত্র তৈরি করবেন।" },
    { title: "এমএস ওয়ার্ড (MS Word) ফাইলে প্রশ্ন এডিট করুন", duration: "২ মিনিট ১০ সেকেন্ড", desc: "তৈরিকৃত প্রশ্নপত্র কিভাবে মাইক্রোসফট ওয়ার্ড ফাইলে কপি এবং কাস্টমাইজ করবেন তার সহজ উপায়।" },
    { title: "এআই ক্যামেরা দিয়ে ওএমআর (OMR) মূল্যায়ন প্রসেস", duration: "৪ মিনিট ১৫ সেকেন্ড", desc: "মোবাইল ফোনের ক্যামেরা ব্যবহার করে সেকেন্ডে ওএমআর শিট নির্ভুলভাবে স্ক্যান ও নম্বর মূল্যায়ন করার গাইড।" },
    { title: "অনলাইন কুইজ এবং রিয়েল-টাইম লাইভ ট্র্যাকার", duration: "২ মিনিট ৫০ সেকেন্ড", desc: "পরীক্ষার জন্য অনলাইন কুইজ তৈরি করা এবং শিক্ষার্থীদের তাৎক্ষণিক জমা দেয়া খাতার রিপোর্ট পর্যবেক্ষণ।" }
  ];

  const nctbBooks2026 = [
    { className: "প্রাথমিক (৩য়–৫ম শ্রেণি)", desc: "২০২৬ শিক্ষাবর্ষের বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও ধর্ম পাঠ্যবই", url: "https://nctb.gov.bd" },
    { className: "মাধ্যমিক (৬ষ্ঠ–৮ম শ্রেণি)", desc: "সকল বিষয়ের ২০২৬ নতুন সংস্করণের PDF পাঠ্যপুস্তক", url: "https://nctb.gov.bd" },
    { className: "এসএসসি / দাখিল (৯ম–১০ম শ্রেণি)", desc: "বিজ্ঞান, মানবিক, ব্যবসায় শিক্ষা ও দাখিল শাখার বই", url: "https://nctb.gov.bd" },
    { className: "উচ্চ মাধ্যমিক ও কারিগরি (১১শ–১২শ)", desc: "এইচএসসি, আলিম ও কারিগরি শিক্ষাক্রমের ২০২৬ পাঠ্যবই", url: "https://nctb.gov.bd" }
  ];

  return (
    <div className="space-y-6 font-sans text-left">
      <div>
        <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">টিউটোরিয়াল ও ২০২৬ NCTB রিসোর্স সেন্টার</h2>
        <p className="text-xs text-slate-500 mt-0.5">ইশকুল প্ল্যাটফর্মের প্রতিটি ফিচারের ভিডিও গাইড এবং ২০২৬ সালের NCTB পাঠ্যবইয়ের PDF লিংক।</p>
      </div>

      {/* NCTB 2026 Textbook PDF Directory */}
      <div className="bg-white p-6 rounded-2xl border border-teal-100 shadow-3xs space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
            <BookOpen className="w-4.5 h-4.5 text-teal-600" />
            ২০২৬ সালের NCTB পাঠ্যবই (PDF লিংক)
          </h3>
          <span className="text-[10px] font-bold bg-teal-50 text-teal-700 px-2.5 py-0.5 rounded-full">অফিসিয়াল সোর্স</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {nctbBooks2026.map((book) => (
            <a
              key={book.className}
              href={book.url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-4 rounded-xl border border-slate-200 hover:border-teal-400 bg-slate-50/50 hover:bg-teal-50/30 transition-all flex flex-col justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-black text-slate-800">
                  <FileText className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>{book.className}</span>
                </div>
                <p className="text-[10px] text-slate-500 leading-relaxed">{book.desc}</p>
              </div>
              <span className="text-[11px] font-bold text-teal-600 flex items-center gap-1">
                PDF দেখুন <ExternalLink className="w-3 h-3" />
              </span>
            </a>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {videoTutorials.map((v, idx) => (
          <div key={idx} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[9px] bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Video className="w-3 h-3" /> ভিডিও গাইড
                </span>
                <span className="text-[9px] text-slate-400 font-mono font-medium">{v.duration}</span>
              </div>
              <h3 className="text-xs font-black text-slate-850 leading-normal">{v.title}</h3>
              <p className="text-[11px] text-slate-500 font-sans leading-relaxed">{v.desc}</p>
            </div>
            
            <button className="w-full py-2 bg-teal-50 hover:bg-teal-100 text-teal-700 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer">
              টিউটোরিয়াল ভিডিও দেখুন
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* FAQs */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-3xs space-y-4">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <HelpCircle className="w-4.5 h-4.5 text-teal-600" />
          সচরাচর জিজ্ঞাসিত প্রশ্নাবলী (FAQ)
        </h3>

        <div className="divide-y divide-slate-100 text-xs">
          <div className="py-3 space-y-1">
            <h4 className="font-bold text-slate-800">প্রশ্ন: তৈরিকৃত প্রশ্নপত্রের ফন্ট বা সাইজ পরিবর্তন করা যাবে কি?</h4>
            <p className="text-slate-500 font-sans leading-relaxed">উত্তর: হ্যাঁ, প্রশ্নপত্র জেনারেট হওয়ার পর যেকোনো লেখা বা প্রশ্নে ক্লিক করে সরাসরি সেখানেই এডিট বা পরিবর্তন করতে পারবেন। এছাড়া পুরো প্রশ্নটি এমএস ওয়ার্ডে নেওয়ার অপশন রয়েছে।</p>
          </div>
          <div className="py-3 space-y-1">
            <h4 className="font-bold text-slate-800">প্রশ্ন: ওএমআর মূল্যায়ন করার জন্য কি আলাদা কোনো স্ক্যানার লাগবে?</h4>
            <p className="text-slate-500 font-sans leading-relaxed">উত্তর: কোনো বিশেষ স্ক্যানার ডিভাইসের প্রয়োজন নেই! আপনার সাধারণ স্মার্টফোনের ক্যামেরায় সরাসরি ছবি তুলেই এই মূল্যায়ন সম্পন্ন করতে পারবেন।</p>
          </div>
          <div className="py-3 space-y-1">
            <h4 className="font-bold text-slate-800">প্রশ্ন: ওএমআর টোকেন কি শেষ হয়ে গেলে পুনরায় কেনা লাগবে?</h4>
            <p className="text-slate-500 font-sans leading-relaxed">উত্তর: বর্তমানে সবার জন্য OMR মূল্যায়নসহ সকল ফিচার সম্পূর্ণ উন্মুক্ত এবং লিমিটবিহীন। পরবর্তীতে কিছু বিশেষ ফিচার প্রিমিয়াম প্যাকেজে যুক্ত করা হবে।</p>
          </div>
        </div>
      </div>
    </div>
  );
}
