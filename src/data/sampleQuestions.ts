export type SampleQuestionType = "MCQ" | "CQ";
export type SampleQuestionNature = "গাণিতিক" | "তত্ত্বীয়";

export interface SampleQuestion {
  id: string;
  className: string;
  subject: string;
  chapter: string;
  type: SampleQuestionType;
  nature: SampleQuestionNature;
  sourceTag: string;
  stem: string;
  options?: string[];
  correctIndex?: number; // 0=ক, 1=খ, 2=গ, 3=ঘ
  cqParts?: { k: string; kh: string; g: string; gh: string };
  cqAnswers?: { k?: string; kh?: string; g?: string; gh?: string };
  explanation?: string;
}

export const BANGLA_LABELS = ["ক", "খ", "গ", "ঘ"];

export const SAMPLE_QUESTIONS: SampleQuestion[] = [
  {
    id: "q1",
    className: "নবম-দশম (SSC)",
    subject: "পদার্থবিজ্ঞান",
    chapter: "গতি",
    type: "MCQ",
    nature: "গাণিতিক",
    sourceTag: "ঢাকা বোর্ড ২০২৪",
    stem: "স্থির অবস্থান থেকে যাত্রা শুরু করে একটি গাড়ি 4 m/s² সুষম ত্বরণে চললে 5 সেকেন্ড পর বেগ কত হবে?",
    options: ["10 m/s", "20 m/s", "25 m/s", "40 m/s"],
    correctIndex: 1,
    explanation: "v = u + at = 0 + 4 × 5 = 20 m/s",
  },
  {
    id: "q2",
    className: "নবম-দশম (SSC)",
    subject: "পদার্থবিজ্ঞান",
    chapter: "বল",
    type: "MCQ",
    nature: "তত্ত্বীয়",
    sourceTag: "রাজশাহী বোর্ড ২০২৩",
    stem: "বলের পরিমাপ নিউটনের কোন সূত্র থেকে পাওয়া যায়?",
    options: ["প্রথম সূত্র", "দ্বিতীয় সূত্র", "তৃতীয় সূত্র", "মহাকর্ষ সূত্র"],
    correctIndex: 1,
    explanation: "নিউটনের গতির দ্বিতীয় সূত্র (F = ma) থেকে বলের পরিমাপ পাওয়া যায়।",
  },
  {
    id: "q3",
    className: "নবম-দশম (SSC)",
    subject: "পদার্থবিজ্ঞান",
    chapter: "কাজ, ক্ষমতা ও শক্তি",
    type: "MCQ",
    nature: "গাণিতিক",
    sourceTag: "চট্টগ্রাম বোর্ড ২০২৪",
    stem: "5 kg ভরের একটি বস্তুকে ভূপৃষ্ঠ থেকে 10 m উচ্চতায় তুললে এর বিভব শক্তি কত হবে? (g = 9.8 m/s²)",
    options: ["50 J", "98 J", "490 J", "980 J"],
    correctIndex: 2,
    explanation: "Ep = mgh = 5 × 9.8 × 10 = 490 J",
  },
  {
    id: "q4",
    className: "একাদশ-দ্বাদশ (HSC)",
    subject: "রসায়ন",
    chapter: "গুণগত রসায়ন",
    type: "MCQ",
    nature: "তত্ত্বীয়",
    sourceTag: "মেডিকেল ২০২৪",
    stem: "কোন কোয়ান্টাম সংখ্যাটি অরবিটালের ত্রিমাত্রিক দিকবিন্যাস নির্দেশ করে?",
    options: ["প্রধান (n)", "সহকারী (l)", "চৌম্বকীয় (m)", "ঘূর্ণন (s)"],
    correctIndex: 2,
    explanation: "চৌম্বকীয় কোয়ান্টাম সংখ্যা (m) ত্রিমাত্রিক স্থানে অরবিটালের দিকবিন্যাস নির্দেশ করে।",
  },
  {
    id: "q5",
    className: "নবম-দশম (SSC)",
    subject: "সাধারণ গণিত",
    chapter: "ত্রিকোণমিতি",
    type: "MCQ",
    nature: "গাণিতিক",
    sourceTag: "কুমিল্লা বোর্ড ২০২৪",
    stem: "sin θ = 1/2 হলে cos θ এর মান কত? (যেখানে θ সূক্ষ্মকোণ)",
    options: ["1/2", "√3/2", "1/√2", "√3"],
    correctIndex: 1,
    explanation: "sin θ = 1/2 ⇒ θ = 30°, সুতরাং cos 30° = √3/2।",
  },
  {
    id: "q6",
    className: "নবম-দশম (SSC)",
    subject: "পদার্থবিজ্ঞান",
    chapter: "গতি",
    type: "CQ",
    nature: "গাণিতিক",
    sourceTag: "সিলেট বোর্ড ২০২৪",
    stem: "একটি বাঘ একটি হরিণের 20 m পেছন থেকে স্থির অবস্থা থেকে 2 m/s² সুষম ত্বরণে দৌড়ানো শুরু করল। একই সময়ে হরিণটি 8 m/s সমবেগে দৌড়াতে থাকল।",
    cqParts: {
      k: "সুষম ত্বরণ কাকে বলে?",
      kh: "স্থির অবস্থান থেকে গতিশীল বস্তুর বেগ-সময় লেখচিত্র মূলবিন্দুগামী সরলরেখা হয় কেন?",
      g: "5 সেকেন্ড পর বাঘটির অতিক্রান্ত দূরত্ব নির্ণয় কর।",
      gh: "বাঘটি কত সময় পর হরিণটিকে ধরতে পারবে? গাণিতিকভাবে বিশ্লেষণ কর।",
    },
    cqAnswers: {
      k: "কোনো বস্তুর বেগ যদি নির্দিষ্ট দিকে সমান সময়ে সমান হারে বৃদ্ধি পায়, তবে সেই ত্বরণকে সুষম ত্বরণ বলে।",
      kh: "স্থির অবস্থান থেকে সুষম ত্বরণে গতিশীল বস্তুর ক্ষেত্রে u = 0 এবং v = at। এখানে a ধ্রুবক হওয়ায় v ∝ t। অর্থাৎ সময় বৃদ্ধির সাথে বেগ সমানুপাতিকভাবে বাড়ে বলে বেগ-সময় লেখচিত্রটি মূলবিন্দুগামী সরলরেখা হয়।",
      g: "দেওয়া আছে, আদিবেগ u = 0, ত্বরণ a = 2 m/s² এবং সময় t = 5 s। সূত্রানুসারে, অতিক্রান্ত দূরত্ব s = ut + ½at² = 0 + ½ × 2 × 5² = 25 m।",
      gh: "ধরি, t সময় পর বাঘটি হরিণটিকে ধরতে পারবে। t সময়ে হরিণের দূরত্ব s₁ = 8t এবং বাঘের দূরত্ব s₂ = ½ × 2 × t² = t²। শর্তমতে, s₂ = s₁ + 20 ⇒ t² - 8t - 20 = 0 ⇒ (t - 10)(t + 2) = 0। সময় ঋণাত্মক হতে পারে না, তাই t = 10 s। অর্থাৎ ১০ সেকেন্ড পর বাঘটি হরিণটিকে ধরতে পারবে।",
    },
    explanation: "গ: s = ½at² = 25 m; ঘ: t² - 8t - 20 = 0 ⇒ t = 10 s।",
  },
  {
    id: "q7",
    className: "একাদশ-দ্বাদশ (HSC)",
    subject: "জীববিজ্ঞান",
    chapter: "কোষ বিভাজন",
    type: "MCQ",
    nature: "তত্ত্বীয়",
    sourceTag: "মেডিকেল ২০২৩",
    stem: "মিয়োসিস-১ এর কোন উপ-পর্যায়ে ক্রসিং ওভার ঘটে?",
    options: ["লেপ্টোটিন", "জাইগোটিন", "প্যাকাইটিন", "ডিপ্লোটিন"],
    correctIndex: 2,
    explanation: "মিয়োসিস-১ এর প্রোফেজ-১ এর প্যাকাইটিন উপ-পর্যায়ে নন-সিস্টার ক্রোমাটিডের মধ্যে ক্রসিং ওভার ঘটে।",
  },
];
