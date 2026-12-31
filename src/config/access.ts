// বর্তমানে সবার জন্য সকল ফিচার সম্পূর্ণ উন্মুক্ত ও লিমিটবিহীন।
// পরবর্তীতে নির্দিষ্ট কিছু ফিচার প্রিমিয়াম করতে চাইলে FREE_ACCESS_MODE = false
// করে নিচের premiumFeatures অবজেক্টে সেই ফিচারগুলো true করে দিন।
export const FREE_ACCESS_MODE = true;

export const PREMIUM_FEATURES = {
  unlimitedQuestionGeneration: false,
  classAllAccess: false,
  omrEvaluation: false,
  bulkImport: false,
  onlineExamPortal: false,
} as const;

export const DEMO_SCHOOL_NAME = "ডেমো আদর্শ উচ্চ বিদ্যালয়";

export const LOGIN_REQUIRED_TABS: ReadonlySet<string> = new Set([
  // অ্যাডমিন প্যানেল
  "admin_panel",
  "ai_extractor",
  "bulk_import",
  "auto_seed",
  // ব্যবস্থাপনা
  "history",
  "online_exam",
  "online_portal",
  "certificate",
  "student_mgt",
  // প্রতিষ্ঠান সংক্রান্ত
  "institution",
  "settings",
  "subscription",
  // OMR সংক্রান্ত
  "omr_tutorial",
  "omr_create",
  "omr_quick",
  "omr_token",
  "omr_eval",
]);

export function requiresInstitutionLogin(tab: string): boolean {
  return LOGIN_REQUIRED_TABS.has(tab);
}
