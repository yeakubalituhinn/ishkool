export type VersionType = "bn" | "en";
export type DurationMonths = 6 | 12;

export interface ClassPackageRow {
  id: string;
  label: string;
  perSubjectPrice: number | null; // null = only all-subjects available
  allSubjectsPrice: number;
  allSubjectsPriceSixMonth?: number;
  allowSubjectPick: boolean;
  popular?: boolean;
  subjects: string[];
  bonusTitle?: string;
}

export interface BundlePackage {
  id: string;
  category: "academic" | "coaching";
  label: string;
  scope: string;
  price: number;
  originalPrice?: number;
  highlight?: string;
  popular?: boolean;
  description: string;
  includedGrades: string[];
}

export interface SubjectTeacherPack {
  id: string;
  subject: string;
  gradeRange: string;
  price: number;
  description: string;
}

export interface VolumeTier {
  min: number;
  max: number | null;
  label: string;
  pricePerSubject: number;
}

export interface CouponOffer {
  code: string;
  label: string;
  discountPercent: number;
  minAmount: number;
  description: string;
}

export interface PricingFaqItem {
  question: string;
  answer: string;
}

export const VOLUME_TIERS: VolumeTier[] = [
  { min: 1, max: 2, label: "১–২ টি বিষয়", pricePerSubject: 249 },
  { min: 3, max: 4, label: "৩–৪ টি বিষয়", pricePerSubject: 199 },
  { min: 5, max: 10, label: "৫–১০ টি বিষয়", pricePerSubject: 149 },
  { min: 11, max: null, label: "১০+ টি বিষয়", pricePerSubject: 99 },
];

export const AVAILABLE_COUPONS: CouponOffer[] = [
  {
    code: "ISHKOOL10",
    label: "১০% নিশ্চিত ছাড়",
    discountPercent: 10,
    minAmount: 0,
    description: "যেকোনো প্যাকেজে প্রযোজ্য",
  },
  {
    code: "GRAND20",
    label: "২০% গ্র্যান্ড অফার",
    discountPercent: 20,
    minAmount: 1000,
    description: "৳১,০০০ বা তদূর্ধ্ব অর্ডারে",
  },
  {
    code: "SCHOOL25",
    label: "২৫% প্রতিষ্ঠান ছাড়",
    discountPercent: 25,
    minAmount: 2400,
    description: "৳২,৪০০ বা তদূর্ধ্ব বান্ডেল/প্রতিষ্ঠান প্যাকেজে",
  },
];

const SUBJECTS_SIX_TO_EIGHT_BN = [
  "বাংলা (১ম + ২য়)",
  "English (1st + 2nd Paper)",
  "গণিত",
  "বিজ্ঞান",
  "তথ্য ও যোগাযোগ প্রযুক্তি",
  "বাংলাদেশ ও বিশ্বপরিচয়",
  "ইসলাম ও নৈতিক শিক্ষা",
  "হিন্দুধর্ম শিক্ষা",
  "কৃষি শিক্ষা",
  "গার্হস্থ্য বিজ্ঞান",
];

const SUBJECTS_NINE_TEN_BN = [
  "বাংলা ১ম পত্র",
  "বাংলা ২য় পত্র",
  "তথ্য ও যোগাযোগ প্রযুক্তি",
  "গণিত",
  "পদার্থবিজ্ঞান",
  "রসায়ন",
  "জীববিজ্ঞান",
  "উচ্চতর গণিত",
  "বাংলাদেশ ও বিশ্বপরিচয়",
  "বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা",
  "বিজ্ঞান",
  "ভূগোল ও পরিবেশ",
  "পৌরনীতি ও নাগরিকতা",
  "ইসলাম ও নৈতিক শিক্ষা",
  "English First Paper",
  "English Second Paper",
  "ব্যবসায় উদ্যোগ",
  "ফিন্যান্স ও ব্যাংকিং",
  "হিসাববিজ্ঞান",
  "কৃষিশিক্ষা",
  "অর্থনীতি",
  "গার্হস্থ্য বিজ্ঞান",
  "হিন্দুধর্ম শিক্ষা",
];

const SUBJECTS_HSC_BN = [
  "বাংলা (১ম + ২য়)",
  "English (1st + 2nd Paper)",
  "তথ্য ও যোগাযোগ প্রযুক্তি",
  "পদার্থবিজ্ঞান (১ম + ২য়)",
  "রসায়ন (১ম + ২য়)",
  "জীববিজ্ঞান (১ম + ২য়)",
  "উচ্চতর গণিত (১ম + ২য়)",
  "হিসাববিজ্ঞান (১ম + ২য়)",
  "ফিন্যান্স, ব্যাংকিং ও বিমা",
  "ব্যবসায় সংগঠন ও ব্যবস্থাপনা",
  "অর্থনীতি (১ম + ২য়)",
  "পৌরনীতি ও সুশাসন",
  "সমাজবিজ্ঞান",
  "ইতিহাস ও সংস্কৃতি",
  "ভূগোল (১ম + ২য়)",
  "মনোবিজ্ঞান",
];

const SUBJECTS_ENGLISH_VERSION = [
  "Bangla (1st + 2nd Paper)",
  "English (1st + 2nd Paper)",
  "General Mathematics",
  "Information & Communication Tech",
  "Islam & Moral Education",
  "Hindu Religion",
  "Agriculture Studies",
  "Physics",
  "Chemistry",
  "Biology",
  "Higher Mathematics",
  "Bangladesh & Global Studies",
  "General Science",
  "Economics",
  "Accounting",
  "Finance & Banking",
  "Business Entrepreneurship",
];

export const CLASS_PACKAGES: ClassPackageRow[] = [
  {
    id: "class_3",
    label: "তৃতীয়",
    perSubjectPrice: null,
    allSubjectsPrice: 499,
    allSubjectsPriceSixMonth: 499,
    allowSubjectPick: false,
    subjects: ["বাংলা", "ইংরেজি", "গণিত", "বিজ্ঞান", "বাংলাদেশ ও বিশ্বপরিচয়", "ধর্ম শিক্ষা"],
  },
  {
    id: "class_4",
    label: "চতুর্থ",
    perSubjectPrice: null,
    allSubjectsPrice: 599,
    allSubjectsPriceSixMonth: 599,
    allowSubjectPick: false,
    subjects: ["বাংলা", "ইংরেজি", "গণিত", "বিজ্ঞান", "বাংলাদেশ ও বিশ্বপরিচয়", "ধর্ম শিক্ষা"],
  },
  {
    id: "class_5",
    label: "পঞ্চম",
    perSubjectPrice: null,
    allSubjectsPrice: 699,
    allSubjectsPriceSixMonth: 699,
    allowSubjectPick: false,
    subjects: ["বাংলা", "ইংরেজি", "গণিত", "বিজ্ঞান", "বাংলাদেশ ও বিশ্বপরিচয়", "ধর্ম শিক্ষা"],
  },
  {
    id: "class_6",
    label: "ষষ্ঠ",
    perSubjectPrice: 249,
    allSubjectsPrice: 999,
    allSubjectsPriceSixMonth: 999,
    allowSubjectPick: true,
    subjects: SUBJECTS_SIX_TO_EIGHT_BN,
  },
  {
    id: "class_7",
    label: "সপ্তম",
    perSubjectPrice: 249,
    allSubjectsPrice: 999,
    allSubjectsPriceSixMonth: 999,
    allowSubjectPick: true,
    subjects: SUBJECTS_SIX_TO_EIGHT_BN,
  },
  {
    id: "class_8",
    label: "অষ্টম",
    perSubjectPrice: 249,
    allSubjectsPrice: 999,
    allSubjectsPriceSixMonth: 999,
    allowSubjectPick: true,
    subjects: SUBJECTS_SIX_TO_EIGHT_BN,
  },
  {
    id: "class_9",
    label: "নবম",
    perSubjectPrice: 249,
    allSubjectsPrice: 1499,
    allSubjectsPriceSixMonth: 1499,
    allowSubjectPick: true,
    popular: true,
    subjects: SUBJECTS_NINE_TEN_BN,
    bonusTitle: "নবম শ্রেণির জন্য প্রতি বিষয়ে সেরা ৫০০ প্রশ্ন (ফ্রি বোনাস)",
  },
  {
    id: "class_10",
    label: "দশম",
    perSubjectPrice: 249,
    allSubjectsPrice: 1499,
    allSubjectsPriceSixMonth: 1499,
    allowSubjectPick: true,
    popular: true,
    subjects: SUBJECTS_NINE_TEN_BN,
    bonusTitle: "এসএসসি ২০২৭ এর জন্য প্রতি বিষয়ে সেরা ৫০০ প্রশ্ন (ফ্রি বোনাস)",
  },
  {
    id: "class_11_12",
    label: "একাদশ/দ্বাদশ",
    perSubjectPrice: 249,
    allSubjectsPrice: 1299,
    allSubjectsPriceSixMonth: 1299,
    allowSubjectPick: true,
    subjects: SUBJECTS_HSC_BN,
    bonusTitle: "এইচএসসি ২০২৭ এর জন্য প্রতি বিষয়ে বাছাইকৃত ৫০০ প্রশ্ন (ফ্রি বোনাস)",
  },
];

export const BUNDLE_PACKAGES: BundlePackage[] = [
  {
    id: "bundle_3_5",
    category: "academic",
    label: "তৃতীয়–পঞ্চম",
    scope: "সকল বিষয়",
    price: 1499,
    originalPrice: 1797,
    description: "প্রাথমিক পর্যায়ের সকল শ্রেণি ও বিষয়ের আনলিমিটেড প্রশ্নপত্র ও উত্তরপত্র।",
    includedGrades: ["তৃতীয়", "চতুর্থ", "পঞ্চম"],
  },
  {
    id: "bundle_6_8",
    category: "academic",
    label: "ষষ্ঠ–অষ্টম",
    scope: "সকল বিষয়",
    price: 2499,
    originalPrice: 2997,
    description: "নিম্ন মাধ্যমিকের ৩টি শ্রেণির সকল বিষয়ের সম্পূর্ণ প্রশ্নব্যাংক অ্যাক্সেস।",
    includedGrades: ["ষষ্ঠ", "সপ্তম", "অষ্টম"],
  },
  {
    id: "bundle_3_8",
    category: "academic",
    label: "তৃতীয়–অষ্টম",
    scope: "সকল বিষয়",
    price: 2999,
    originalPrice: 4794,
    description: "তৃতীয় থেকে অষ্টম পর্যন্ত ৬টি শ্রেণির সমন্বিত সাশ্রয়ী বান্ডেল প্যাক।",
    includedGrades: ["তৃতীয়", "চতুর্থ", "পঞ্চম", "ষষ্ঠ", "সপ্তম", "অষ্টম"],
  },
  {
    id: "bundle_6_10",
    category: "academic",
    label: "ষষ্ঠ–দশম",
    scope: "সকল বিষয়",
    price: 3499,
    originalPrice: 4496,
    highlight: "সবচেয়ে জনপ্রিয়",
    popular: true,
    description: "উচ্চ বিদ্যালয়ের জন্য সেরা প্যাকেজ—ষষ্ঠ থেকে এসএসসি পর্যন্ত সকল বিষয়।",
    includedGrades: ["ষষ্ঠ", "সপ্তম", "অষ্টম", "নবম", "দশম"],
  },
  {
    id: "bundle_3_10",
    category: "academic",
    label: "তৃতীয়–দশম",
    scope: "সকল বিষয়",
    price: 3999,
    originalPrice: 6293,
    highlight: "সর্বোচ্চ সাশ্রয়",
    description: "প্রাথমিক থেকে মাধ্যমিক সম্পূর্ণ ক্যাম্পাস কভারেজ এক প্যাকেজেই।",
    includedGrades: ["তৃতীয়", "চতুর্থ", "পঞ্চম", "ষষ্ঠ", "সপ্তম", "অষ্টম", "নবম", "দশম"],
  },
  {
    id: "coach_5_8",
    category: "coaching",
    label: "পঞ্চম–অষ্টম",
    scope: "সকল বিষয়",
    price: 2699,
    originalPrice: 3696,
    description: "কোচিং ব্যাচ ও একাডেমিক কেয়ারের জন্য আদর্শ শুরু।",
    includedGrades: ["পঞ্চম", "ষষ্ঠ", "সপ্তম", "অষ্টম"],
  },
  {
    id: "coach_5_10",
    category: "coaching",
    label: "পঞ্চম–দশম",
    scope: "সকল বিষয়",
    price: 3699,
    originalPrice: 5195,
    description: "মাধ্যমিক কোচিং সেন্টারের জন্য পূর্ণাঙ্গ সৃজনশীল ও MCQ সমাধান।",
    includedGrades: ["পঞ্চম", "ষষ্ঠ", "সপ্তম", "অষ্টম", "নবম", "দশম"],
  },
  {
    id: "coach_3_10",
    category: "coaching",
    label: "তৃতীয়–দশম",
    scope: "সকল বিষয়",
    price: 3999,
    originalPrice: 6293,
    description: "বড় স্কুল ও কোচিং সেন্টারের মাল্টি-ব্যাচ প্রশ্ন প্রস্তুতি।",
    includedGrades: ["তৃতীয়–দশম"],
  },
  {
    id: "coach_6_12",
    category: "coaching",
    label: "ষষ্ঠ–দ্বাদশ",
    scope: "সকল বিষয়",
    price: 4499,
    originalPrice: 5795,
    highlight: "স্কুল ও কলেজ",
    popular: true,
    description: "স্কুল ও কলেজ উভয় পর্যায়ের সকল বিভাগ এক লাইসেন্সে।",
    includedGrades: ["ষষ্ঠ–দ্বাদশ"],
  },
  {
    id: "coach_3_12",
    category: "coaching",
    label: "তৃতীয়–দ্বাদশ",
    scope: "সকল বিষয়",
    price: 4999,
    originalPrice: 7592,
    highlight: "অল-ইন-ওয়ান",
    description: "সম্পূর্ণ শিক্ষা প্রতিষ্ঠানের জন্য ৩য় থেকে দ্বাদশ সকল শ্রেণির আনলিমিটেড অ্যাক্সেস।",
    includedGrades: ["তৃতীয়–দ্বাদশ"],
  },
];

export const SUBJECT_TEACHER_PACKS: SubjectTeacherPack[] = [
  {
    id: "sub_bangla",
    subject: "বাংলা",
    gradeRange: "ষষ্ঠ–দশম",
    price: 699,
    description: "১ম ও ২য় পত্রসহ সৃজনশীল ও বহুনির্বাচনী",
  },
  {
    id: "sub_math",
    subject: "গণিত",
    gradeRange: "ষষ্ঠ–দশম",
    price: 699,
    description: "বীজগণিত, জ্যামিতি ও ত্রিকোণমিতি",
  },
  {
    id: "sub_science",
    subject: "বিজ্ঞান",
    gradeRange: "ষষ্ঠ–দশম",
    price: 699,
    description: "সকল অধ্যায়ের চিত্রযুক্ত ও বোর্ড প্রশ্ন",
  },
  {
    id: "sub_english",
    subject: "English",
    gradeRange: "ষষ্ঠ–দশম",
    price: 699,
    description: "1st & 2nd Paper grammar & writing",
  },
  {
    id: "sub_ict",
    subject: "আইসিটি",
    gradeRange: "ষষ্ঠ–দশম",
    price: 699,
    description: "বহুনির্বাচনী ও ব্যবহারিক প্রশ্নব্যাংক",
  },
  {
    id: "sub_bgs",
    subject: "বাংলাদেশ ও বিশ্বপরিচয়",
    gradeRange: "ষষ্ঠ–দশম",
    price: 699,
    description: "অধ্যায়ভিত্তিক সৃজনশীল ও MCQ",
  },
  {
    id: "sub_islam",
    subject: "ইসলাম শিক্ষা",
    gradeRange: "ষষ্ঠ–দশম",
    price: 699,
    description: "আকাইদ, ইবাদত ও আখলাক প্রশ্ন",
  },
  {
    id: "sub_agri",
    subject: "কৃষি শিক্ষা",
    gradeRange: "ষষ্ঠ–দশম",
    price: 699,
    description: "তত্ত্বীয় ও ব্যবহারিক প্রশ্নব্যাংক",
  },
];

export const PRICING_FAQS: PricingFaqItem[] = [
  {
    question: "১ ক্লিকে প্রশ্ন তৈরিতে কি কি কাস্টমাইজ করা যাবে?",
    answer:
      "আপনার প্রতিষ্ঠানের নাম, লোগো, ঠিকানা, পরীক্ষার নাম, সময়, পূর্ণমান, ফন্ট সাইজ, বাংলা ফন্ট (SolaimanLipi, Kalpurush, Nikosh), কলাম লেআউট ও ওয়াটারমার্ক—সবকিছুই লাইভ স্টুডিওতে ইচ্ছামতো কাস্টমাইজ করা যাবে।",
  },
  {
    question: "কি কি উপায়ে প্রশ্ন বাছাই করা যাবে?",
    answer:
      "আপনি ১ ক্লিকে এআই দিয়ে নতুন প্রশ্ন তৈরি করতে পারবেন, অথবা আমাদের সমৃদ্ধ অধ্যায়ভিত্তিক প্রশ্নব্যাংক থেকে পছন্দের প্রশ্ন বেছে নিয়ে প্রশ্নপত্র সাজাতে পারবেন। পাশাপাশি ম্যানুয়ালি প্রশ্ন যোগ করার সুবিধাও রয়েছে।",
  },
  {
    question: "OMR Evaluator Features কি কি?",
    answer:
      "মোবাইল ক্যামেরা বা স্ক্যানার দিয়ে তোলা OMR শিটের ছবি আপলোড করলেই তাৎক্ষণিক সঠিক/ভুল শনাক্তকরণ, নেগেটিভ মার্কিং হিসাব, শিক্ষার্থী প্রতি বিস্তারিত বিশ্লেষণ এবং প্রিন্ট-রেডি ফলাফল শিট তৈরি হয়।",
  },
  {
    question: "বিষয় সংখ্যা বাড়ালে কি ডিসকাউন্ট পাব?",
    answer:
      "হ্যাঁ! ১–২টি বিষয়ে প্রতি বিষয় ৳২৪৯, ৩–৪টি বিষয়ে ৳১৯৯, ৫–১০টি বিষয়ে ৳১৪৯ এবং ১০টির বেশি বিষয়ে প্রতি বিষয় মাত্র ৳৯৯। আর সব বিষয়ের মোট মূল্য বান্ডেল মূল্যের চেয়ে বেশি হলে স্বয়ংক্রিয়ভাবে কম বান্ডেল মূল্যই হিসাব হবে।",
  },
];

export function getSubjectsForClass(pkg: ClassPackageRow, version: VersionType): string[] {
  if (version === "en" && pkg.allowSubjectPick) {
    return SUBJECTS_ENGLISH_VERSION;
  }
  return pkg.subjects;
}

export function getVolumeTier(subjectCount: number): VolumeTier {
  if (subjectCount <= 2) return VOLUME_TIERS[0];
  if (subjectCount <= 4) return VOLUME_TIERS[1];
  if (subjectCount <= 10) return VOLUME_TIERS[2];
  return VOLUME_TIERS[3];
}

export function getNextVolumeTierInfo(subjectCount: number): {
  needed: number;
  nextPrice: number;
  progressPercent: number;
} | null {
  if (subjectCount <= 0) return { needed: 3, nextPrice: 199, progressPercent: 0 };
  if (subjectCount <= 2) {
    return {
      needed: 3 - subjectCount,
      nextPrice: 199,
      progressPercent: Math.round((subjectCount / 3) * 100),
    };
  }
  if (subjectCount <= 4) {
    return {
      needed: 5 - subjectCount,
      nextPrice: 149,
      progressPercent: Math.round(((subjectCount - 2) / 3) * 100),
    };
  }
  if (subjectCount <= 10) {
    return {
      needed: 11 - subjectCount,
      nextPrice: 99,
      progressPercent: Math.round(((subjectCount - 4) / 7) * 100),
    };
  }
  return null;
}

export function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString("bn-BD")}`;
}

export function formatBnCount(value: number): string {
  return value.toLocaleString("bn-BD");
}

export function getExpiryDateLabel(months: DurationMonths): string {
  const date = new Date();
  date.setMonth(date.getMonth() + months);
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}
