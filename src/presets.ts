import { GeneratorParams } from "./types";

export interface PresetItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  params: GeneratorParams;
}

export const PRESETS: PresetItem[] = [
  {
    id: "class8_science",
    title: "৮ম শ্রেণী - বিজ্ঞান (বিজ্ঞান ও পরিবেশ)",
    description: "১ ক্লিকে MCQ ও সৃজনশীল বিজ্ঞানের প্রশ্ন তৈরি করুন",
    icon: "Atom",
    params: {
      schoolName: "আদর্শ উচ্চ বিদ্যালয়",
      examName: "বার্ষিক পরীক্ষা - ২০২৬",
      subject: "বিজ্ঞান",
      classLevel: "অষ্টম শ্রেণী",
      duration: "২ ঘণ্টা ৩০ মিনিট",
      totalMarks: 70,
      language: "Bangla",
      difficulty: "Medium",
      questionTypes: ["mcq", "cq"],
      topics: "অধ্যায় ১: প্রাণিজগতের শ্রেণিবিন্যাস, অধ্যায় ২: জীবের বৃদ্ধি ও বংশগতি, অধ্যায় ৩: ব্যাপন, অভিস্রবণ ও প্রস্বেদন",
      customInstructions: "১০টি বহুনির্বাচনী প্রশ্ন এবং ৬টি সৃজনশীল প্রশ্ন (যেকোনো ৫টির উত্তর দাও) রাখুন।"
    }
  },
  {
    id: "class10_math",
    title: "১০ম শ্রেণী - গণিত (বীজগণিত ও জ্যামিতি)",
    description: "বীজগণিত ও জ্যামিতির সমন্বয়ে সৃজনশীল প্রশ্নপত্র",
    icon: "Calculator",
    params: {
      schoolName: "ইশকুল আদর্শ উচ্চ বিদ্যালয়",
      examName: "প্রাক-নির্বাচনী পরীক্ষা - ২০২৬",
      subject: "গণিত",
      classLevel: "দশম শ্রেণী",
      duration: "৩ ঘণ্টা",
      totalMarks: 100,
      language: "Bangla",
      difficulty: "Hard",
      questionTypes: ["cq", "broad"],
      topics: "অধ্যায় ৩: বীজগণিতীয় রাশি, অধ্যায় ৪: সূচক ও লগারিদম, অধ্যায় ৮: বৃত্ত সংক্রান্ত উপপাদ্য",
      customInstructions: "ক বিভাগে ৪টি বীজগণিতীয় সৃজনশীল ও খ বিভাগে ৩টি জ্যামিতিক সৃজনশীল প্রশ্ন অন্তর্ভুক্ত করুন।"
    }
  },
  {
    id: "class5_english",
    title: "Class 5 - English (Short Qs & Fill Blanks)",
    description: "Generate 50-mark standard English test with short answers",
    icon: "BookOpen",
    params: {
      schoolName: "Model Primary School",
      examName: "Second Term Examination - 2026",
      subject: "English",
      classLevel: "Class 5",
      duration: "1 Hour 30 Minutes",
      totalMarks: 50,
      language: "English",
      difficulty: "Medium",
      questionTypes: ["short", "fillIn", "trueFalse"],
      topics: "Unit 1-10: Leisure Time, My Home District, A Firefighter",
      customInstructions: "Include 5 Fill-in-the-blanks, 5 True/False, and 10 short question answers based on textbook comprehension."
    }
  },
  {
    id: "class6_bengali",
    title: "৬ষ্ঠ শ্রেণী - বাংলা ১ম পত্র (কবিতা ও গল্প)",
    description: "বাংলা কবিতা ও গল্পভিত্তিক সৃজনশীল ও সংক্ষিপ্ত প্রশ্ন",
    icon: "PenTool",
    params: {
      schoolName: "সরকারি পাইলট উচ্চ বিদ্যালয়",
      examName: "১ম সাময়িক পরীক্ষা - ২০২৬",
      subject: "বাংলা ১ম পত্র",
      classLevel: "ষষ্ঠ শ্রেণী",
      duration: "২ ঘণ্টা",
      totalMarks: 60,
      language: "Bangla",
      difficulty: "Medium",
      questionTypes: ["mcq", "cq", "short"],
      topics: "গল্প: মিনু, সৎপাত্র; কবিতা: জন্মভূমি, সুখ",
      customInstructions: "সৃজনশীল প্রশ্নগুলোর উদ্দীপকগুলো খুব বাস্তবসম্মত ও আকর্ষণীয় বাংলা গল্পের আলোকে তৈরি করুন।"
    }
  },
  {
    id: "class7_ict",
    title: "৭ম শ্রেণী - তথ্য ও যোগাযোগ প্রযুক্তি",
    description: "আইসিটি বহুনির্বাচনী ও সংক্ষিপ্ত প্রশ্নোত্তর শীট",
    icon: "Laptop",
    params: {
      schoolName: "জিলা স্কুল",
      examName: "অর্ধ-বার্ষিক পরীক্ষা - ২০২৬",
      subject: "তথ্য ও যোগাযোগ প্রযুক্তি",
      classLevel: "সপ্তম শ্রেণী",
      duration: "১ ঘণ্টা ৩০ মিনিট",
      totalMarks: 50,
      language: "Bangla",
      difficulty: "Easy",
      questionTypes: ["mcq", "short"],
      topics: "অধ্যায় ১: প্রাত্যহিক জীবনে তথ্য ও যোগাযোগ প্রযুক্তি, অধ্যায় ২: কম্পিউটার সংশ্লিষ্ট যন্ত্রপাতি",
      customInstructions: "২৫টি বহুনির্বাচনী প্রশ্ন এবং ৫টি সংক্ষিপ্ত প্রশ্ন অন্তর্ভুক্ত করুন।"
    }
  },
  {
    id: "class9_gk",
    title: "৯ম শ্রেণী - বাংলাদেশ ও বিশ্বপরিচয়",
    description: "ইতিহাস ও ভূগোলের উপর সত্য-মিথ্যা ও বর্ণনামূলক পরীক্ষা",
    icon: "Globe",
    params: {
      schoolName: "হলি ক্রস বালিকা উচ্চ বিদ্যালয়",
      examName: "নির্বাচনী পরীক্ষা - ২০২৬",
      subject: "বাংলাদেশ ও বিশ্বপরিচয়",
      classLevel: "নবম শ্রেণী",
      duration: "২ ঘণ্টা ৩০ মিনিট",
      totalMarks: 100,
      language: "Bangla",
      difficulty: "Medium",
      questionTypes: ["broad", "short", "trueFalse"],
      topics: "অধ্যায় ১: পূর্ব বাংলার আন্দোলন ও জাতীয়তাবাদের উত্থান, অধ্যায় ৩: সৌরজগৎ ও ভূমণ্ডল",
      customInstructions: "পূর্ব বাংলার ভাষা আন্দোলন ও সৌরজগতের গ্রহগুলোর বিশদ আলোচনার ওপর বর্ণনামূলক প্রশ্ন রাখুন।"
    }
  }
];
