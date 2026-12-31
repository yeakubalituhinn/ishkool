// Usage: SEED_SECRET="your-secret" APP_URL="http://localhost:3000" node scripts/batch-seed-all.mjs

const BASE_URL = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
const SEED_SECRET = process.env.SEED_SECRET;

if (!SEED_SECRET) {
  console.error("Error: SEED_SECRET environment variable is required.");
  process.exit(1);
}

const SYLLABUS = {
  "ষষ্ঠ": [
    { subject: "বাংলা (চারুপাঠ ও ব্যাকরণ)", chapters: ["অধ্যায় ১ - সততার পুরস্কার", "অধ্যায় ২ - মিনু"] },
    { subject: "গণিত", chapters: ["অধ্যায় ১ - স্বাভাবিক সংখ্যা ও ভগ্নাংশ", "অধ্যায় ২ - অনুপাত ও শতকরা"] },
    { subject: "বিজ্ঞান", chapters: ["অধ্যায় ১ - বৈজ্ঞানিক প্রক্রিয়া ও পরিমাপ", "অধ্যায় ২ - জীবজগৎ"] },
  ],
  "সপ্তম": [
    { subject: "বাংলা (সপ্তবর্ণা ও ব্যাকরণ)", chapters: ["অধ্যায় ১ - কাবুলিওয়ালা", "অধ্যায় ২ - লখার একুশে"] },
    { subject: "গণিত", chapters: ["অধ্যায় ১ - মূলদ ও অমূলদ সংখ্যা", "অধ্যায় ২ - সমানুপাত ও লাভ-ক্ষতি"] },
    { subject: "বিজ্ঞান", chapters: ["অধ্যায় ১ - নিম্নশ্রেণির জীব", "অধ্যায় ৭ - শক্তির ব্যবহার"] },
  ],
  "অষ্টম": [
    { subject: "বাংলা (সাহিত্য কণিকা ও ব্যাকরণ)", chapters: ["অধ্যায় ১ - অতিথির স্মৃতি", "অধ্যায় ২ - ভাব ও কাজ"] },
    { subject: "গণিত", chapters: ["অধ্যায় ১ - প্যাটার্ন", "অধ্যায় ২ - মুনাফা"] },
    { subject: "বিজ্ঞান", chapters: ["অধ্যায় ১ - প্রাণিজগতের শ্রেণিবিন্যাস", "অধ্যায় ৬ - পরমাণুর গঠন"] },
  ],
  "নবম/দশম": [
    { subject: "বাংলা ১ম পত্র", chapters: ["গদ্য ১ - প্রত্যুপকার", "গদ্য ৩ - সুভা"] },
    { subject: "পদার্থবিজ্ঞান", chapters: ["অধ্যায় ২ - গতি", "অধ্যায় ৩ - বল"] },
    { subject: "রসায়ন", chapters: ["অধ্যায় ৩ - পদার্থের গঠন", "অধ্যায় ৪ - পর্যায় সারণি"] },
    { subject: "ইসলাম ও নৈতিক শিক্ষা", chapters: ["অধ্যায় ১ - আকাইদ ও নৈতিক জীবন", "অধ্যায় ২ - শরিয়তের উৎস"] },
  ],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runAutoSeed() {
  for (const [className, subjects] of Object.entries(SYLLABUS)) {
    for (const { subject, chapters } of subjects) {
      for (const chapter of chapters) {
        console.log(`সিডিং চলছে: ${className} > ${subject} > ${chapter}...`);
        try {
          const res = await fetch(`${BASE_URL}/api/admin/auto-seed`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-seed-secret": SEED_SECRET,
            },
            body: JSON.stringify({
              className,
              subject,
              chapter,
              shortCount: 5,
              cqCount: 2,
              mcqCount: 10,
            }),
          });
          const data = await res.json();
          console.log("  ফলাফল:", data);
        } catch (err) {
          console.error("  ত্রুটি:", err instanceof Error ? err.message : String(err));
        }
        await sleep(3000);
      }
    }
  }
  console.log("সকল শ্রেণির প্রশ্নব্যাংক সিডিং সম্পন্ন হয়েছে!");
}

runAutoSeed();
