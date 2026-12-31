import type {
  CertificateSettings,
  CertificateTypeId,
  FrameStyleId,
  PatternId,
  StudentCertData,
  TitleStyleId,
} from "../types/certificate";

export const EMPTY_STUDENT: StudentCertData = {
  serialNo: "",
  name: "",
  father: "",
  mother: "",
  village: "",
  postOffice: "",
  upazila: "",
  district: "",
  dob: "",
  className: "",
  roll: "",
  regNo: "",
  session: "",
  group: "",
  examName: "",
  board: "",
  passingYear: "",
  gpa: "",
  grade: "",
  admissionDate: "",
  leavingDate: "",
  paidTill: "",
  tcReason: "",
  eventName: "",
  position: "",
};

export interface CertificateTemplateMeta {
  id: CertificateTypeId;
  label: string;
  title: string;
  defaultFrame: FrameStyleId;
  defaultPrimary: string;
  defaultSecondary: string;
  defaultPaper: string;
  defaultTitleStyle: TitleStyleId;
  defaultCounterfoil: boolean;
  defaultGradingTable: boolean;
  govHeader?: string[];
  isPrimary?: boolean;
  isSecondary?: boolean;
  counterfoilLabel: string;
  body: string;
  tokens: string[];
  counterfoilFields: Array<{ label: string; key: keyof StudentCertData }>;
}

export const CERTIFICATE_TEMPLATES: Record<CertificateTypeId, CertificateTemplateMeta> = {
  primary_testimonial: {
    id: "primary_testimonial",
    label: "প্রাথমিক প্রত্যয়নপত্র",
    title: "প্রত্যয়নপত্র",
    defaultFrame: "prathomik",
    defaultPrimary: "#0f5c63",
    defaultSecondary: "#15803d",
    defaultPaper: "#ffffff",
    defaultTitleStyle: "underline",
    defaultCounterfoil: false,
    defaultGradingTable: true,
    govHeader: [
      "গণপ্রজাতন্ত্রী বাংলাদেশ সরকার",
      "প্রাথমিক ও গণশিক্ষা মন্ত্রণালয়",
      "প্রাথমিক শিক্ষা অধিদপ্তর",
    ],
    isPrimary: true,
    counterfoilLabel: "প্রাথমিক প্রত্যয়নপত্র (অফিস কপি)",
    body: "এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, নাম: {নাম}\nপিতা: {পিতা} মাতা: {মাতা}\nগ্রাম: {গ্রাম} ডাকঘর: {ডাকঘর} উপজেলা: {উপজেলা} জেলা: {জেলা}\nতার জন্ম তারিখ: {জন্ম তারিখ} রোল নম্বর: {রোল}। সে এই বিদ্যালয়ে {শিক্ষাবর্ষ} শিক্ষাবর্ষে\n{শ্রেণি} শ্রেণিতে {পরীক্ষা} পরীক্ষায় অংশগ্রহণ করে {গ্রেড} গ্রেড অর্জন করেছে।\nতার শিখনের অর্জিত মাত্রা {জিপিএ}। সে পরবর্তী শ্রেণিতে উন্নীত হয়েছে।\nআমি তার সর্বাঙ্গীণ সাফল্য কামনা করি।",
    tokens: [
      "{নাম}",
      "{পিতা}",
      "{মাতা}",
      "{গ্রাম}",
      "{ডাকঘর}",
      "{উপজেলা}",
      "{জেলা}",
      "{জন্ম তারিখ}",
      "{রোল}",
      "{শিক্ষাবর্ষ}",
      "{শ্রেণি}",
      "{পরীক্ষা}",
      "{গ্রেড}",
      "{জিপিএ}",
    ],
    counterfoilFields: [
      { label: "শিক্ষার্থীর নাম", key: "name" },
      { label: "পিতার নাম", key: "father" },
      { label: "মাতার নাম", key: "mother" },
      { label: "শিক্ষাবর্ষ", key: "session" },
      { label: "রোল নম্বর", key: "roll" },
      { label: "গ্রেড", key: "grade" },
    ],
  },
  secondary_testimonial: {
    id: "secondary_testimonial",
    label: "মাধ্যমিক প্রত্যয়নপত্র",
    title: "প্রত্যয়নপত্র",
    defaultFrame: "madhyamik",
    defaultPrimary: "#0f4c5c",
    defaultSecondary: "#1d4ed8",
    defaultPaper: "#ffffff",
    defaultTitleStyle: "underline",
    defaultCounterfoil: false,
    defaultGradingTable: true,
    govHeader: [
      "গণপ্রজাতন্ত্রী বাংলাদেশ সরকার",
      "শিক্ষা মন্ত্রণালয়",
      "মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর",
    ],
    isSecondary: true,
    counterfoilLabel: "মাধ্যমিক প্রত্যয়নপত্র (অফিস কপি)",
    body: "এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, নাম: {নাম}\nপিতা: {পিতা} মাতা: {মাতা}\nগ্রাম: {গ্রাম} ডাকঘর: {ডাকঘর} উপজেলা: {উপজেলা} জেলা: {জেলা}\nতার জন্ম তারিখ: {জন্ম তারিখ} রোল নম্বর: {রোল} রেজিস্ট্রেশন নম্বর: {রেজিস্ট্রেশন}।\nসে এই বিদ্যালয়ে {শিক্ষাবর্ষ} শিক্ষাবর্ষে {শ্রেণি} শ্রেণির {বিভাগ} শাখায় অধ্যয়ন করেছে এবং\n{পরীক্ষা} পরীক্ষায় জিপিএ {জিপিএ} ও লেটার গ্রেড {গ্রেড} অর্জন করেছে।\nআমি তার সর্বাঙ্গীণ সাফল্য কামনা করি।",
    tokens: [
      "{নাম}",
      "{পিতা}",
      "{মাতা}",
      "{গ্রাম}",
      "{ডাকঘর}",
      "{উপজেলা}",
      "{জেলা}",
      "{জন্ম তারিখ}",
      "{রোল}",
      "{রেজিস্ট্রেশন}",
      "{শিক্ষাবর্ষ}",
      "{শ্রেণি}",
      "{বিভাগ}",
      "{পরীক্ষা}",
      "{জিপিএ}",
      "{গ্রেড}",
    ],
    counterfoilFields: [
      { label: "শিক্ষার্থীর নাম", key: "name" },
      { label: "পিতার নাম", key: "father" },
      { label: "মাতার নাম", key: "mother" },
      { label: "শিক্ষাবর্ষ", key: "session" },
      { label: "রোল নম্বর", key: "roll" },
      { label: "জিপিএ", key: "gpa" },
    ],
  },
  tc: {
    id: "tc",
    label: "ছাড়পত্র",
    title: "ছাড়পত্র",
    defaultFrame: "charpotro",
    defaultPrimary: "#1e3a8a",
    defaultSecondary: "#0284c7",
    defaultPaper: "#ffffff",
    defaultTitleStyle: "outline",
    defaultCounterfoil: true,
    defaultGradingTable: false,
    counterfoilLabel: "ছাড়পত্র (অফিস কপি)",
    body: "এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, নাম: {নাম}\nপিতা: {পিতা} মাতা: {মাতা}\nগ্রাম: {গ্রাম} ডাকঘর: {ডাকঘর} উপজেলা: {উপজেলা} জেলা: {জেলা}\nভর্তি বই অনুযায়ী তার জন্ম তারিখ: {জন্ম তারিখ} ভর্তির তারিখ: {ভর্তির তারিখ}\nসে এই প্রতিষ্ঠানে {শেষ তারিখ} তারিখ পর্যন্ত অধ্যয়ন করেছে।\nসর্বশেষ শ্রেণি: {শ্রেণি} রোল নম্বর: {রোল} শিক্ষাবর্ষ: {শিক্ষাবর্ষ}\nপ্রতিষ্ঠানের যাবতীয় পাওনা {পরিশোধ} মাস পর্যন্ত পরিশোধ করা হয়েছে।\nছাড়পত্র নেওয়ার কারণ: {কারণ}\nতার আচরণ সন্তোষজনক ছিল। আমি তার উজ্জ্বল ভবিষ্যৎ কামনা করি।",
    tokens: [
      "{নাম}",
      "{পিতা}",
      "{মাতা}",
      "{গ্রাম}",
      "{ডাকঘর}",
      "{উপজেলা}",
      "{জেলা}",
      "{জন্ম তারিখ}",
      "{শ্রেণি}",
      "{রোল}",
      "{শিক্ষাবর্ষ}",
      "{ভর্তির তারিখ}",
      "{শেষ তারিখ}",
      "{পরিশোধ}",
      "{কারণ}",
    ],
    counterfoilFields: [
      { label: "শিক্ষার্থীর নাম", key: "name" },
      { label: "পিতার নাম", key: "father" },
      { label: "মাতার নাম", key: "mother" },
      { label: "শ্রেণি", key: "className" },
      { label: "রোল নম্বর", key: "roll" },
      { label: "শিক্ষাবর্ষ", key: "session" },
      { label: "শেষ অধ্যয়নের তারিখ", key: "leavingDate" },
      { label: "ছাড়পত্র নেওয়ার কারণ", key: "tcReason" },
    ],
  },
  commendation: {
    id: "commendation",
    label: "প্রশংসাপত্র",
    title: "প্রশংসাপত্র",
    defaultFrame: "proshongsa",
    defaultPrimary: "#1e3a6d",
    defaultSecondary: "#b8860b",
    defaultPaper: "#fffef9",
    defaultTitleStyle: "diamond_line",
    defaultCounterfoil: true,
    defaultGradingTable: true,
    counterfoilLabel: "প্রশংসাপত্র (অফিস কপি)",
    body: "এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, {নাম}, পিতা: {পিতা}, মাতা: {মাতা}, গ্রাম: {গ্রাম}, ডাকঘর: {ডাকঘর}, উপজেলা: {উপজেলা}, জেলা: {জেলা}। সে এই প্রতিষ্ঠান থেকে {সাল} সালে {বোর্ড} শিক্ষা বোর্ডের অধীনে {পরীক্ষা} পরীক্ষায় {বিভাগ} বিভাগে অংশগ্রহণ করে জিপিএ {জিপিএ} (লেটার গ্রেড {গ্রেড}) পেয়ে উত্তীর্ণ হয়েছে। তার রোল নম্বর {রোল}, রেজিস্ট্রেশন নম্বর {রেজিস্ট্রেশন} এবং জন্ম তারিখ {জন্ম তারিখ}।\nআমার জানামতে সে মেধাবী, বিনয়ী ও উত্তম চরিত্রের অধিকারী এবং রাষ্ট্র বা প্রতিষ্ঠানের শৃঙ্খলাবিরোধী কোনো কাজে জড়িত ছিল না। আমি তার উজ্জ্বল ভবিষ্যৎ কামনা করি।",
    tokens: [
      "{নাম}",
      "{পিতা}",
      "{মাতা}",
      "{গ্রাম}",
      "{ডাকঘর}",
      "{উপজেলা}",
      "{জেলা}",
      "{সাল}",
      "{বোর্ড}",
      "{পরীক্ষা}",
      "{বিভাগ}",
      "{জিপিএ}",
      "{গ্রেড}",
      "{রোল}",
      "{রেজিস্ট্রেশন}",
      "{জন্ম তারিখ}",
    ],
    counterfoilFields: [
      { label: "শিক্ষার্থীর নাম", key: "name" },
      { label: "পিতার নাম", key: "father" },
      { label: "মাতার নাম", key: "mother" },
      { label: "শিক্ষাবর্ষ", key: "session" },
      { label: "রোল নম্বর", key: "roll" },
      { label: "জিপিএ", key: "gpa" },
    ],
  },
  character: {
    id: "character",
    label: "চারিত্রিক সনদ",
    title: "চারিত্রিক সনদপত্র",
    defaultFrame: "madhyamik",
    defaultPrimary: "#0f5c63",
    defaultSecondary: "#047857",
    defaultPaper: "#ffffff",
    defaultTitleStyle: "underline",
    defaultCounterfoil: false,
    defaultGradingTable: false,
    counterfoilLabel: "চারিত্রিক সনদ (অফিস কপি)",
    body: "এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, {নাম}, পিতা: {পিতা}, মাতা: {মাতা}, গ্রাম: {গ্রাম}, ডাকঘর: {ডাকঘর}, উপজেলা: {উপজেলা}, জেলা: {জেলা}। সে {শিক্ষাবর্ষ} শিক্ষাবর্ষে এই প্রতিষ্ঠানের {শ্রেণি} শ্রেণিতে অধ্যয়ন করেছে এবং তার রোল নম্বর {রোল}।\nআমার জানামতে সে উত্তম চরিত্রের অধিকারী এবং প্রতিষ্ঠানের শৃঙ্খলাবিরোধী কোনো কাজে জড়িত ছিল না। আমি তার উজ্জ্বল ভবিষ্যৎ কামনা করি।",
    tokens: ["{নাম}", "{পিতা}", "{মাতা}", "{গ্রাম}", "{ডাকঘর}", "{উপজেলা}", "{জেলা}", "{শিক্ষাবর্ষ}", "{শ্রেণি}", "{রোল}"],
    counterfoilFields: [
      { label: "শিক্ষার্থীর নাম", key: "name" },
      { label: "পিতার নাম", key: "father" },
      { label: "শ্রেণি", key: "className" },
      { label: "রোল নম্বর", key: "roll" },
      { label: "শিক্ষাবর্ষ", key: "session" },
    ],
  },
  study: {
    id: "study",
    label: "অধ্যয়ন সনদ",
    title: "অধ্যয়ন সনদপত্র",
    defaultFrame: "madhyamik",
    defaultPrimary: "#0f5c63",
    defaultSecondary: "#0369a1",
    defaultPaper: "#ffffff",
    defaultTitleStyle: "underline",
    defaultCounterfoil: false,
    defaultGradingTable: false,
    counterfoilLabel: "অধ্যয়ন সনদ (অফিস কপি)",
    body: "এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, {নাম}, পিতা: {পিতা}, মাতা: {মাতা}, গ্রাম: {গ্রাম}, ডাকঘর: {ডাকঘর}, উপজেলা: {উপজেলা}, জেলা: {জেলা}, এই প্রতিষ্ঠানে {শিক্ষাবর্ষ} শিক্ষাবর্ষে {শ্রেণি} শ্রেণিতে অধ্যয়নরত। তার রোল নম্বর {রোল}, রেজিস্ট্রেশন নম্বর {রেজিস্ট্রেশন} এবং প্রতিষ্ঠানের নথি অনুযায়ী জন্ম তারিখ {জন্ম তারিখ}।\nআমি তার সার্বিক সাফল্য কামনা করি।",
    tokens: ["{নাম}", "{পিতা}", "{মাতা}", "{গ্রাম}", "{ডাকঘর}", "{উপজেলা}", "{জেলা}", "{শিক্ষাবর্ষ}", "{শ্রেণি}", "{রোল}", "{রেজিস্ট্রেশন}", "{জন্ম তারিখ}"],
    counterfoilFields: [
      { label: "শিক্ষার্থীর নাম", key: "name" },
      { label: "পিতার নাম", key: "father" },
      { label: "শ্রেণি", key: "className" },
      { label: "রোল নম্বর", key: "roll" },
      { label: "শিক্ষাবর্ষ", key: "session" },
    ],
  },
  merit: {
    id: "merit",
    label: "কৃতিত্ব সনদ",
    title: "কৃতিত্ব সনদ",
    defaultFrame: "madhyamik",
    defaultPrimary: "#0f5c63",
    defaultSecondary: "#b45309",
    defaultPaper: "#ffffff",
    defaultTitleStyle: "underline",
    defaultCounterfoil: false,
    defaultGradingTable: false,
    counterfoilLabel: "কৃতিত্ব সনদ (অফিস কপি)",
    body: "অত্যন্ত আনন্দের সঙ্গে এই সনদ প্রদান করা হচ্ছে\n{নাম}\n{শ্রেণি} শ্রেণি, রোল {রোল}\n{সাল} সালের {অনুষ্ঠান}-এ {স্থান} স্থান অর্জন করায় তাকে আন্তরিক অভিনন্দন। তার এই সাফল্যের ধারা অব্যাহত থাকুক।",
    tokens: ["{নাম}", "{শ্রেণি}", "{রোল}", "{সাল}", "{অনুষ্ঠান}", "{স্থান}"],
    counterfoilFields: [
      { label: "শিক্ষার্থীর নাম", key: "name" },
      { label: "শ্রেণি", key: "className" },
      { label: "রোল নম্বর", key: "roll" },
      { label: "অনুষ্ঠান", key: "eventName" },
      { label: "অর্জিত স্থান", key: "position" },
    ],
  },
  participation: {
    id: "participation",
    label: "অংশগ্রহণ সনদ",
    title: "অংশগ্রহণ সনদ",
    defaultFrame: "madhyamik",
    defaultPrimary: "#0f5c63",
    defaultSecondary: "#0284c7",
    defaultPaper: "#ffffff",
    defaultTitleStyle: "underline",
    defaultCounterfoil: false,
    defaultGradingTable: false,
    counterfoilLabel: "অংশগ্রহণ সনদ (অফিস কপি)",
    body: "এই সনদ প্রদান করা হচ্ছে\n{নাম}\n{শ্রেণি} শ্রেণি, রোল {রোল}\n{সাল} সালের {অনুষ্ঠান}-এ সক্রিয়ভাবে অংশগ্রহণের স্বীকৃতিস্বরূপ। আমরা তার উত্তরোত্তর সাফল্য কামনা করি।",
    tokens: ["{নাম}", "{শ্রেণি}", "{রোল}", "{সাল}", "{অনুষ্ঠান}"],
    counterfoilFields: [
      { label: "শিক্ষার্থীর নাম", key: "name" },
      { label: "শ্রেণি", key: "className" },
      { label: "রোল নম্বর", key: "roll" },
      { label: "অনুষ্ঠান", key: "eventName" },
    ],
  },
};

export const CERTIFICATE_TYPE_ORDER: CertificateTypeId[] = [
  "primary_testimonial",
  "secondary_testimonial",
  "tc",
  "commendation",
  "character",
  "study",
  "merit",
  "participation",
];

export const FRAME_OPTIONS: Array<{
  id: FrameStyleId;
  label: string;
  previewPrimary: string;
  previewSecondary: string;
  previewBg: string;
}> = [
  { id: "prathomik", label: "প্রাথমিক সনদ", previewPrimary: "#0f5c63", previewSecondary: "#0284c7", previewBg: "#ffffff" },
  { id: "madhyamik", label: "মাধ্যমিক সনদ", previewPrimary: "#1e5b73", previewSecondary: "#64748b", previewBg: "#ffffff" },
  { id: "charpotro", label: "ছাড়পত্র", previewPrimary: "#1e3a8a", previewSecondary: "#60a5fa", previewBg: "#ffffff" },
  { id: "proshongsa", label: "প্রশংসাপত্র", previewPrimary: "#1e3a6d", previewSecondary: "#b8860b", previewBg: "#fffef9" },
  { id: "alpona_sonod", label: "আলপনা সনদ", previewPrimary: "#047857", previewSecondary: "#dc2626", previewBg: "#ffffff" },
  { id: "chhapa_kagoj", label: "ছাপা কাগজ", previewPrimary: "#334155", previewSecondary: "#94a3b8", previewBg: "#fffdf7" },
  { id: "rajmukut", label: "রাজমুকুট", previewPrimary: "#1e295d", previewSecondary: "#c59d2f", previewBg: "#fffdf5" },
  { id: "swarnamala", label: "স্বর্ণমালা", previewPrimary: "#14532d", previewSecondary: "#a18a2e", previewBg: "#fffef6" },
  { id: "swarnalata", label: "স্বর্ণলতা", previewPrimary: "#7f1d1d", previewSecondary: "#b8860b", previewBg: "#fffdf7" },
  { id: "royal_navy", label: "রয়্যাল নেভি", previewPrimary: "#1e3a8a", previewSecondary: "#d4a017", previewBg: "#ffffff" },
  { id: "emerald", label: "এমারেল্ড", previewPrimary: "#047857", previewSecondary: "#ca8a04", previewBg: "#fdfdf7" },
  { id: "shapla_sonod", label: "শাপলা সনদ", previewPrimary: "#047857", previewSecondary: "#be123c", previewBg: "#ffffff" },
  { id: "nokshikantha", label: "নকশিকাঁথা", previewPrimary: "#0f766e", previewSecondary: "#047857", previewBg: "#f9fffc" },
  { id: "jamdani", label: "জামদানি", previewPrimary: "#15803d", previewSecondary: "#84cc16", previewBg: "#ffffff" },
  { id: "poddar_dheu", label: "পদ্মার ঢেউ", previewPrimary: "#0f766e", previewSecondary: "#0284c7", previewBg: "#ffffff" },
  { id: "shitalpati", label: "শীতলপাটি", previewPrimary: "#14532d", previewSecondary: "#65a30d", previewBg: "#fcfdf9" },
  { id: "dhaner_shish", label: "ধানের শীষ", previewPrimary: "#3f6212", previewSecondary: "#ca8a04", previewBg: "#fffef8" },
  { id: "joymalya", label: "জয়মাল্য", previewPrimary: "#1e3a8a", previewSecondary: "#d4af37", previewBg: "#ffffff" },
  { id: "madhabilata", label: "মাধবীলতা", previewPrimary: "#065f46", previewSecondary: "#16a34a", previewBg: "#ffffff" },
  { id: "shapla", label: "শাপলা", previewPrimary: "#047857", previewSecondary: "#0d9488", previewBg: "#ffffff" },
  { id: "ekush", label: "একুশ", previewPrimary: "#1f2937", previewSecondary: "#991b1b", previewBg: "#ffffff" },
  { id: "smritisoudho", label: "স্মৃতিসৌধ", previewPrimary: "#047857", previewSecondary: "#0f766e", previewBg: "#ffffff" },
  { id: "alpona", label: "আলপনা", previewPrimary: "#7f1d1d", previewSecondary: "#b91c1c", previewBg: "#ffffff" },
  { id: "none", label: "ফ্রেম ছাড়া", previewPrimary: "#065f46", previewSecondary: "#94a3b8", previewBg: "#ffffff" },
];

export const PRIMARY_SWATCHES = [
  "#0f5c63",
  "#065f46",
  "#14532d",
  "#0f766e",
  "#0369a1",
  "#1e3a8a",
  "#7f1d1d",
  "#92400e",
  "#581c87",
  "#334155",
];

export const SECONDARY_SWATCHES = [
  "#ca8a04",
  "#059669",
  "#0284c7",
  "#be123c",
  "#64748b",
];

export const PAPER_SWATCHES = [
  "#ffffff",
  "#fffdf7",
  "#fef7e6",
  "#f0fdf4",
  "#f0f9ff",
  "#fff1f2",
];

export const PATTERN_OPTIONS: Array<{ id: PatternId; label: string }> = [
  { id: "plain", label: "প্লেইন" },
  { id: "grid", label: "সূক্ষ্ম গ্রাফ" },
  { id: "wave", label: "ঢেউ" },
  { id: "diamond", label: "ডায়মন্ড জাল" },
  { id: "ruled", label: "খাতার রুল" },
  { id: "dots", label: "বিন্দু" },
  { id: "honeycomb", label: "মৌচাক" },
  { id: "woven", label: "পাটি বোনা" },
  { id: "jamdani", label: "জামদানি বুটি" },
];

export const TITLE_STYLE_OPTIONS: Array<{ id: TitleStyleId; label: string }> = [
  { id: "underline", label: "আন্ডারলাইন" },
  { id: "ribbon", label: "রিবন" },
  { id: "pill", label: "পিল" },
  { id: "outline", label: "আউটলাইন" },
  { id: "line", label: "রেখা" },
  { id: "plaque", label: "নামফলক" },
  { id: "hexagon", label: "ষড়ভুজ" },
  { id: "diamond_line", label: "বুটি রেখা" },
  { id: "plain", label: "সাধারণ" },
];

export function getPatternBg(patternId: PatternId, colorHex: string, opacityBoost = 1): string {
  const c = encodeURIComponent(colorHex);
  const a = (base: number) => Math.min(0.45, +(base * opacityBoost).toFixed(2));
  switch (patternId) {
    case "grid":
      return `url("data:image/svg+xml,%3Csvg width='16' height='16' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M 16 0 L 0 0 0 16' fill='none' stroke='${c}' stroke-opacity='${a(0.12)}' stroke-width='0.8'/%3E%3C/svg%3E")`;
    case "wave":
      return `url("data:image/svg+xml,%3Csvg width='40' height='14' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 7 Q 10 1 20 7 T 40 7' fill='none' stroke='${c}' stroke-opacity='${a(0.16)}' stroke-width='1'/%3E%3C/svg%3E")`;
    case "diamond":
      return `url("data:image/svg+xml,%3Csvg width='22' height='22' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M11 0 L22 11 L11 22 L0 11 Z' fill='none' stroke='${c}' stroke-opacity='${a(0.13)}' stroke-width='0.85'/%3E%3C/svg%3E")`;
    case "ruled":
      return `url("data:image/svg+xml,%3Csvg width='20' height='18' xmlns='http://www.w3.org/2000/svg'%3E%3Cline x1='0' y1='17' x2='20' y2='17' stroke='${c}' stroke-opacity='${a(0.16)}' stroke-width='0.95'/%3E%3C/svg%3E")`;
    case "dots":
      return `url("data:image/svg+xml,%3Csvg width='12' height='12' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='6' cy='6' r='1.05' fill='${c}' fill-opacity='${a(0.24)}'/%3E%3C/svg%3E")`;
    case "honeycomb":
      return `url("data:image/svg+xml,%3Csvg width='26' height='22' xmlns='http://www.w3.org/2000/svg'%3E%3Cpolygon points='13,1 25,6 25,16 13,21 1,16 1,6' fill='none' stroke='${c}' stroke-opacity='${a(0.14)}' stroke-width='0.85'/%3E%3C/svg%3E")`;
    case "woven":
      return `url("data:image/svg+xml,%3Csvg width='20' height='20' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 4 H10 M10 14 H20 M4 10 V20 M14 0 V10 M0 8 H10 M10 18 H20 M8 10 V20 M18 0 V10' stroke='${c}' stroke-opacity='${a(0.16)}' stroke-width='1.1'/%3E%3C/svg%3E")`;
    case "jamdani":
      return `url("data:image/svg+xml,%3Csvg width='30' height='30' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M15 7 L22 15 L15 23 L8 15 Z' fill='none' stroke='${c}' stroke-opacity='${a(0.17)}' stroke-width='1'/%3E%3Ccircle cx='15' cy='15' r='1.6' fill='${c}' fill-opacity='${a(0.2)}'/%3E%3Cpath d='M0 0 L3 3 M30 0 L27 3 M0 30 L3 27 M30 30 L27 27' stroke='${c}' stroke-opacity='${a(0.15)}' stroke-width='1'/%3E%3C/svg%3E")`;
    default:
      return "none";
  }
}

export function getCertFontFamily(fontId: CertificateSettings["certFont"]): string {
  switch (fontId) {
    case "serif":
      return '"Noto Serif Bengali", "SolaimanLipi", Georgia, serif';
    case "handwriting":
      return '"Atma", "Galada", "SolaimanLipi", cursive';
    case "bangla":
      return '"Hind Siliguri", "Noto Sans Bengali", "SolaimanLipi", sans-serif';
    case "solaimanlipi":
    default:
      return '"SolaimanLipi", "Noto Sans Bengali", "Hind Siliguri", sans-serif';
  }
}

export function getInstituteFontFamily(
  instFont: CertificateSettings["instituteFont"],
  certFont: CertificateSettings["certFont"]
): string {
  if (instFont === "solaimanlipi") {
    return '"SolaimanLipi", "Noto Sans Bengali", "Hind Siliguri", sans-serif';
  }
  if (instFont === "serif") return '"Noto Serif Bengali", "SolaimanLipi", Georgia, serif';
  if (instFont === "bold") return '"Mina", "SolaimanLipi", "Hind Siliguri", sans-serif';
  return getCertFontFamily(certFont);
}

export function getStudentFontFamily(studentFont: CertificateSettings["studentFont"]): string {
  if (studentFont === "handwriting") {
    return '"Atma", "Galada", "SolaimanLipi", cursive';
  }
  if (studentFont === "bangla") {
    return '"Hind Siliguri", "Noto Sans Bengali", "SolaimanLipi", sans-serif';
  }
  return '"SolaimanLipi", "Noto Sans Bengali", "Hind Siliguri", sans-serif';
}

export const DEFAULT_CERT_SETTINGS: CertificateSettings = {
  typeId: "secondary_testimonial",
  issueDate: "",
  blankMode: false,

  frameId: "madhyamik",
  primaryColor: "#0c4a6e",
  secondaryColor: "#b45309",
  paperColor: "#ffffff",
  patternId: "plain",
  titleStyle: "diamond_line",

  customTitle: CERTIFICATE_TEMPLATES.secondary_testimonial.title,
  customBody: CERTIFICATE_TEMPLATES.secondary_testimonial.body,
  certFont: "solaimanlipi",
  instituteFont: "same",
  studentFont: "solaimanlipi",
  instituteFontSize: 27,
  titleFontSize: 22,
  bodyFontSize: 13.5,
  lineHeight: 1.85,

  showCounterfoil: false,
  showCutLine: true,
  showLogo: true,
  showGradingTable: true,
  showSerial: true,
  showDate: true,
  watermarkMode: "none",
  watermarkOpacity: 12,

  instituteName: "ইশকুল আদর্শ উচ্চ বিদ্যালয়",
  instituteAddress: "জগন্নাথপুর, সুনামগঞ্জ",
  instituteMobile: "০১৭০০০০০০০০",
  establishedYear: "",
  eiinCode: "",
  logoUrl: "",
  showLeftSign: true,
  leftSignTitle: "শ্রেণি শিক্ষক",
  leftSignName: "",
  leftSignImg: "",
  showRightSign: true,
  rightSignTitle: "প্রধান শিক্ষক",
  rightSignName: "",
  rightSignImg: "",
  showSeal: true,
};
