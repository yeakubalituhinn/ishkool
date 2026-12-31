import express from "express";
import crypto from "crypto";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { requireAdmin, requireAuth, type AuthRequest } from "./src/middleware/auth.ts";
import { adminAuth } from "./src/lib/firebase-admin.ts";
import {
  adjustUserOmrTokens,
  bulkDeleteSyllabus,
  bulkInsertQuestions,
  bulkRenameSyllabus,
  createBatchForTeacher,
  createExamSubmission,
  createOffer,
  createOnlineExam,
  createPaymentRecord,
  createPaymentRequest,
  createPromoCode,
  createQuestion,
  createQuestionSet,
  createSupportFaq,
  createSyllabusItem,
  deleteOffer,
  deletePromoCode,
  deleteQuestionSetForTeacher,
  deleteSubscriptionPlan,
  deleteSupportFaq,
  deleteSyllabusItem,
  exportBackupData,
  getAdminOverviewStats,
  getOnlineExamBySlug,
  getOrCreateUser,
  getPaymentById,
  insertSeedQuestionsAvoidingDuplicates,
  listAdminAuditLogs,
  listAllUsers,
  listBatchesForTeacher,
  listOffers,
  listOnlineExamsForTeacher,
  listPaymentRequests,
  listPaymentRequestsForUser,
  listPaymentsForUser,
  listPromoCodes,
  listPublicActivePromos,
  listQuestions,
  listQuestionSetsForTeacher,
  listSubscriptionPlans,
  listSupportFaqs,
  listSyllabusItems,
  markPaymentPaidAndUpgradeUser,
  markPaymentStatus,
  restoreBackupData,
  seedBillingIfEmpty,
  setUserPackageByAdmin,
  toggleOffer,
  togglePromoCode,
  updateSupportFaq,
  updateSyllabusItem,
  updateUserByAdmin,
  updateUserProfile,
  upsertSubscriptionPlan,
  validatePromoCode,
  verifyPaymentRequest,
  type BackupSection,
} from "./src/db/queries.ts";

dotenv.config();

const app = express();
const PORT = 3000;

const defaultJsonParser = express.json({ limit: "10mb" });
const restoreJsonParser = express.json({ limit: "25mb" });

app.use((req, res, next) => {
  if (req.path === "/api/admin/restore") {
    return next();
  }
  return defaultJsonParser(req, res, next);
});
app.use(express.urlencoded({ extended: true }));

// Initialize Gemini SDK securely
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.warn("Warning: GEMINI_API_KEY environment variable is not set.");
}

const ai = new GoogleGenAI({
  apiKey: apiKey || "",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// API endpoint to generate question paper
app.post("/api/generate-questions", async (req, res) => {
  try {
    const {
      schoolName = "আদর্শ উচ্চ বিদ্যালয়",
      schoolAddress = "",
      examName = "অর্ধ-বার্ষিক পরীক্ষা - ২০২৬",
      subject = "সাধারণ বিজ্ঞান",
      classLevel = "অষ্টম শ্রেণী",
      duration = "২ ঘণ্টা ৩০ মিনিট",
      totalMarks = 100,
      language = "Bangla",
      difficulty = "Medium",
      difficultyBreakdown,
      questionTypes = ["mcq", "cq"], // can be mcq, cq, short, broad, fillIn, trueFalse
      topics = "",
      customInstructions = "",
      numberOfMCQ = 10,
      numberOfCQ = 5,
    } = req.body;

    const getDefaultBreakdown = (level: string) => {
      if (level === "Easy") return { easy: 70, medium: 20, hard: 10 };
      if (level === "Hard") return { easy: 20, medium: 30, hard: 50 };
      return { easy: 40, medium: 40, hard: 20 };
    };

    const normalizeBreakdown = (raw: any, fallbackLevel: string) => {
      const fallback = getDefaultBreakdown(fallbackLevel);
      if (!raw || typeof raw !== "object") return fallback;
      const e = Math.max(0, Number(raw.easy));
      const m = Math.max(0, Number(raw.medium));
      const h = Math.max(0, Number(raw.hard));
      if (!Number.isFinite(e) || !Number.isFinite(m) || !Number.isFinite(h)) return fallback;
      const sum = e + m + h;
      if (sum <= 0) return fallback;
      const easy = Math.round((e / sum) * 100);
      const medium = Math.round((m / sum) * 100);
      const hard = Math.max(0, 100 - easy - medium);
      return { easy, medium, hard };
    };

    const breakdown = normalizeBreakdown(difficultyBreakdown, difficulty);

    const languagePrompt = language === "English" 
      ? "English language" 
      : "Bangla language (বাংলা ভাষা). Write all labels, questions, and options in standard Bengali characters with correct grammar and spelling.";

    const systemInstruction = `You are an expert curriculum developer and academic examiner who designs outstanding, standard school and college level question papers. 
Your goal is to generate a comprehensive, highly professional, and ready-to-print question paper in ${languagePrompt}.
Make sure to strictly adhere to the academic standards for the specified class, difficulty level, and question types.

Format instructions:
- Generate a structured JSON response matching the required schema.
- For Creative Questions (CQ / সৃজনশীল প্রশ্ন), provide a stem/stimulus (text/scenarios) as the main question text, and define 'subQuestions' (ক, খ, গ, ঘ or a, b, c, d) with their respective marks (usually 1, 2, 3, 4).
- For MCQs (বহুনির্বাচনী প্রশ্ন), provide 4 distinct 'options' labeled with বাংলা অক্ষর (ক, খ, গ, ঘ) or English letters (a, b, c, d). Provide the correct answer in the 'answer' field.
- Ensure total marks of all sections add up exactly to the requested 'totalMarks' (${totalMarks}).
- Ensure the questions follow the requested difficulty distribution: ${breakdown.easy}% Easy, ${breakdown.medium}% Medium, and ${breakdown.hard}% Hard.
- Ensure the questions cover standard curriculums and syllabus.
- Do not include any meta-commentary in the output. Just return the raw JSON matching the schema.`;

    const prompt = `Create a professional question paper for:
School: ${schoolName}
${schoolAddress ? `School Address / Sub-header: ${schoolAddress}` : ""}
Exam Name: ${examName}
Subject: ${subject}
Class: ${classLevel}
Duration: ${duration}
Total Marks: ${totalMarks}
Overall Difficulty: ${difficulty}
Difficulty Percentage Breakdown: ${breakdown.easy}% Easy, ${breakdown.medium}% Medium, ${breakdown.hard}% Hard
Question Types to include: ${questionTypes.join(", ")}
${questionTypes.includes("mcq") ? `- Exact number of MCQs (Multiple Choice Questions) to generate: ${numberOfMCQ}` : ""}
${questionTypes.includes("cq") ? `- Exact number of CQs (Creative Questions) to generate: ${numberOfCQ}` : ""}
Syllabus / Topics: ${topics || "Standard curriculum syllabus"}
Additional custom requirements: ${customInstructions || "None"}

Please divide the question paper into logical sections based on the selected question types, for example:
- "ক বিভাগ: বহুনির্বাচনী প্রশ্ন (MCQ)" for MCQ question types.
- "খ বিভাগ: সৃজনশীল প্রশ্ন" for CQ question types.
- "গ বিভাগ: সংক্ষিপ্ত উত্তর প্রশ্ন" for Short Answer question types.
- "ঘ বিভাগ: রচনামূলক প্রশ্ন" for Broad/Long question types.
- "ঙ বিভাগ: শূন্যস্থান পূরণ ও সত্য-মিথ্যা" for Fill-in-the-blanks and True/False question types.

Provide clear general instructions for students in the 'instructions' array.
For each question, supply a correct solution key or ideal response in the 'answer' field so the teacher has a complete Answer Key.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["schoolName", "examName", "subject", "classLevel", "duration", "totalMarks", "instructions", "sections"],
          properties: {
            schoolName: { type: Type.STRING },
            schoolAddress: { type: Type.STRING, description: "The school address or sub-header, if provided in request" },
            examName: { type: Type.STRING },
            subject: { type: Type.STRING },
            classLevel: { type: Type.STRING },
            duration: { type: Type.STRING },
            totalMarks: { type: Type.INTEGER },
            instructions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of general instructions for the students, e.g., 'সকল প্রশ্নের উত্তর দাও', 'ডান পাশের সংখ্যা প্রশ্নের পূর্ণমান জ্ঞাপক'."
            },
            sections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ["sectionTitle", "sectionMarks", "questions"],
                properties: {
                  sectionTitle: { type: Type.STRING },
                  sectionMarks: { type: Type.INTEGER },
                  questions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      required: ["id", "number", "text"],
                      properties: {
                        id: { type: Type.STRING, description: "A unique short string ID (e.g. q1, q2)" },
                        number: { type: Type.STRING, description: "Display number of the question, e.g., '১', '২', '৩' or '1', '2'" },
                        text: { type: Type.STRING, description: "Main prompt or stimulus/scenario of the question" },
                        marks: { type: Type.INTEGER, description: "Total marks allocated for this specific question" },
                        options: {
                          type: Type.ARRAY,
                          items: { type: Type.STRING },
                          description: "Exactly 4 options if it's MCQ, e.g., ['ক) ৫', 'খ) ১০', 'গ) ১৫', 'ঘ) ২০']"
                        },
                        answer: { type: Type.STRING, description: "The correct answer key or reference solution for this question" },
                        subQuestions: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            required: ["mark", "text", "marks"],
                            properties: {
                              mark: { type: Type.STRING, description: "Label like 'ক', 'খ', 'গ', 'ঘ' or 'a', 'b', 'c', 'd'" },
                              text: { type: Type.STRING, description: "Sub-question prompt text" },
                              marks: { type: Type.INTEGER, description: "Marks for this sub-question" }
                            }
                          },
                          description: "Sub-questions if CQ/sৃজনশীল, e.g., ক, খ, গ, ঘ parts"
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    const jsonText = response.text?.trim() || "{}";
    const questionPaper = JSON.parse(jsonText);
    res.json(questionPaper);
  } catch (error: any) {
    console.error("Gemini Generation Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate questions." });
  }
});

// Local NCTB Syllabus Chapter Fallback Data
const FALLBACK_NCTB_CHAPTERS = [
  {
    subject: "বিজ্ঞান",
    chapters: [
      "অধ্যায় ১: প্রাণিজগতের শ্রেণিবিন্যাস",
      "অধ্যায় ২: জীবের বৃদ্ধি ও বংশগতি",
      "অধ্যায় ৩: ব্যাপন, অভিস্রবণ ও প্রস্বেদন",
      "অধ্যায় ৪: উদ্ভিদে বংশবৃদ্ধি",
      "অধ্যায় ৫: সমন্বয় ও নিঃসরণ",
      "অধ্যায় ৬: পরমাণুর গঠন",
      "অধ্যায় ৭: পৃথিবী ও মহাকর্ষ",
      "অধ্যায় ৮: রাসায়নিক বিক্রিয়া",
      "অধ্যায় ৯: বর্তনী ও চলবিদ্যুৎ",
      "অধ্যায় ১০: অম্ল, ক্ষারক ও লবণ"
    ]
  },
  {
    subject: "গণিত",
    chapters: [
      "অধ্যায় ১: বাস্তব সংখ্যা",
      "অধ্যায় ২: সেট ও ফাংশন",
      "অধ্যায় ৩: বীজগণিতীয় রাশি",
      "অধ্যায় ৪: সূচক ও লগারিদম",
      "অধ্যায় ৫: এক চলকবিশিষ্ট সমীকরণ",
      "অধ্যায় ৬: রেখা, কোণ ও ত্রিভুজ",
      "অধ্যায় ৭: ব্যবহারিক জ্যামিতি",
      "অধ্যায় ৮: বৃত্ত",
      "অধ্যায় ৯: ত্রিকোণমিতিক অনুপাত",
      "অধ্যায় ১১: বীজগণিতীয় অনুপাত ও সমানুপাত",
      "অধ্যায় ১৬: পরিমিতি",
      "অধ্যায় ১৭: পরিসংখ্যান"
    ]
  },
  {
    subject: "বাংলা",
    chapters: [
      "গল্প: সততার পুরস্কার",
      "গল্প: মিনু",
      "গল্প: নীল নদ আর পিরামিডের দেশ",
      "গল্প: তোলপাড়",
      "গল্প: অমর একুশে",
      "কবিতা: জন্মভূমি",
      "কবিতা: সুখ",
      "কবিতা: মানুষ জাতি",
      "কবিতা: ঝিঙে ফুল",
      "কবিতা: আসমানী"
    ]
  },
  {
    subject: "English",
    chapters: [
      "Unit 1: Hello!",
      "Unit 2: See You!",
      "Unit 3: Saikat's Family",
      "Unit 5: Leisure Time",
      "Unit 6: Eat Healthy",
      "Unit 8: Write to Me Soon!",
      "Unit 9: A Firefighter",
      "Unit 10: My Home District"
    ]
  },
  {
    subject: "আইসিটি",
    chapters: [
      "অধ্যায় ১: প্রাত্যহিক জীবনে তথ্য ও যোগাযোগ প্রযুক্তি",
      "অধ্যায় ২: কম্পিউটার সংশ্লিষ্ট যন্ত্রপাতি",
      "অধ্যায় ৩: নিরাপদ ও নৈতিক ব্যবহার",
      "অধ্যায় ৪: ওয়ার্ড প্রসেসিং"
    ]
  },
  {
    subject: "বাংলাদেশ ও বিশ্বপরিচয়",
    chapters: [
      "অধ্যায় ১: পূর্ব বাংলার আন্দোলন ও জাতীয়তাবাদের উত্থান",
      "অধ্যায় ২: স্বাধীন বাংলাদেশ",
      "অধ্যায় ৩: সৌরজগৎ ও ভূমণ্ডল",
      "অধ্যায় ৪: বাংলাদেশের ভূপ্রকৃতি ও জলবায়ু",
      "অধ্যায় ৫: বাংলাদেশের নদ-নদী ও প্রাকৃতিক সম্পদ",
      "অধ্যায় ৬: রাষ্ট্র, নাগরিকতা ও আইন",
      "অধ্যায় ১০: টেকসই উন্নয়ন অভীষ্ট (SDG)"
    ]
  }
];

function getFallbackChapters(subject: string, classLevel: string): string[] {
  const normSubject = subject.toLowerCase();
  
  for (const item of FALLBACK_NCTB_CHAPTERS) {
    if (normSubject.includes(item.subject.toLowerCase()) || item.subject.toLowerCase().includes(normSubject)) {
      return item.chapters;
    }
  }
  
  // Generic standard NCTB chapter fallback list
  const isEnglish = /^[a-zA-Z\s0-9]+$/.test(subject);
  if (isEnglish) {
    return [
      "Chapter 1: Overview and Introduction",
      "Chapter 2: Core Concepts and Foundations",
      "Chapter 3: Interactive Learning Modules",
      "Chapter 4: Detailed Class Exercises",
      "Chapter 5: Key Equations and Explanations",
      "Chapter 6: Practical Lab Work and Experiments",
      "Chapter 7: Chapter Summary & Assessment Questions"
    ];
  } else {
    return [
      `অধ্যায় ১: ${subject} এর সূচনা ও প্রাথমিক আলোচনা`,
      `অধ্যায় ২: মৌলিক ধারণা ও গুরুত্বপূর্ণ নিয়মাবলী`,
      `অধ্যায় ৩: তাত্ত্বিক আলোচনা ও উদাহরণসমূহ`,
      `অধ্যায় ৪: বাস্তব জীবনে প্রয়োগ ও গুরুত্ব`,
      `অধ্যায় ৫: অধ্যায়ের সংক্ষিপ্ত প্রশ্ন ও উত্তর`,
      `অধ্যায় ৬: সৃজনশীল অনুশীলনী ও সমাধান`,
      `অধ্যায় ৭: সারসংক্ষেপ ও পুনরালোচনা`
    ];
  }
}

// API endpoint to suggest syllabus chapters
app.post("/api/suggest-chapters", async (req, res) => {
  const { subject = "", classLevel = "" } = req.body;
  if (!subject || !classLevel) {
    return res.status(400).json({ error: "Subject and classLevel are required." });
  }

  try {
    const prompt = `Provide a list of 8 to 12 standard NCTB (National Curriculum and Textbook Board, Bangladesh) chapter or syllabus topic names for:
Class Level: ${classLevel}
Subject: ${subject}

The response MUST be a pure JSON array of strings containing the chapter names. Example format:
["অধ্যায় ১: বাস্তব সংখ্যা", "অধ্যায় ২: সেট ও ফাংশন"]

Rules:
1. Return standard NCTB chapter names in Bengali if the inputs are in Bengali, or in English if they are in English.
2. Only return the JSON array. Do not include markdown formatting, backticks (\`\`\`json), or other text.
3. Keep the chapter names brief and accurate to the standard curriculum.`;

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      store: false,
      generation_config: {
        thinking_level: "minimal",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "array",
          items: {
            type: "string",
          },
        },
      },
    });

    const jsonText = interaction.output_text?.trim() || "[]";
    const chapters = JSON.parse(jsonText);
    res.json(chapters);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("Suggest Chapters Error (falling back to NCTB standard curriculum):", msg);
    try {
      const fallbackChapters = getFallbackChapters(subject, classLevel);
      res.json(fallbackChapters);
    } catch {
      res.status(500).json({ error: "Failed to suggest chapters." });
    }
  }
});

// API endpoint to generate stimulus image
app.post("/api/generate-image", async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: "Prompt is required." });
  }

  try {
    const interaction = await ai.interactions.create({
      model: "gemini-3.1-flash-lite-image",
      input: String(prompt),
      response_format: {
        type: "image",
        aspect_ratio: "4:3",
      },
      store: false,
    });

    const img = interaction.output_image;
    if (img?.data) {
      const mimeType = img.mime_type || "image/png";
      return res.json({ imageUrl: `data:${mimeType};base64,${img.data}` });
    }

    throw new Error("No image data returned from Gemini API");
  } catch (error: unknown) {
    const status =
      error && typeof error === "object" && "status" in error
        ? Number((error as { status?: unknown }).status)
        : 0;
    const msg = error instanceof Error ? error.message : String(error);
    console.error("Gemini Image Generation Error:", msg);
    if (status === 429 || msg.includes("429") || msg.toLowerCase().includes("rate limit")) {
      return res.status(429).json({
        error: "AI ছবি তৈরির ফ্রি কোটা শেষ বা সীমাবদ্ধ। অনুগ্রহ করে পরে চেষ্টা করুন অথবা নিজস্ব ছবি আপলোড করুন।",
      });
    }
    res.status(502).json({ error: "ছবি তৈরি করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।" });
  }
});

// ==================== Cloud SQL + Firebase Auth API Routes ====================

app.get("/api/auth/me", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? "";
    const name = typeof req.user!.name === "string" ? req.user!.name : "";
    const emailVerified = req.user!.email_verified === true;
    const user = await getOrCreateUser(uid, email, name, emailVerified);
    res.json({ user });
  } catch (error: unknown) {
    console.error("Failed to fetch/sync user profile:", error);
    const message = error instanceof Error ? error.message : "Failed to load user profile.";
    res.status(500).json({ error: message });
  }
});

app.post("/api/auth/profile", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? "";
    const rawName = typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 120) : "";
    const fallbackName = typeof req.user!.name === "string" ? req.user!.name : "";
    const institute =
      typeof req.body?.institute === "string" ? req.body.institute.trim().slice(0, 160) : "";
    const emailVerified = req.user!.email_verified === true;
    const user = await updateUserProfile(
      uid,
      email,
      rawName || fallbackName,
      institute,
      emailVerified,
    );
    res.json({ user });
  } catch (error: unknown) {
    console.error("Failed to update user profile:", error);
    const message = error instanceof Error ? error.message : "Failed to update profile.";
    res.status(500).json({ error: message });
  }
});

const BANGLA_ANS_MAP: Record<string, number> = {
  ক: 0,
  খ: 1,
  গ: 2,
  ঘ: 3,
  A: 0,
  B: 1,
  C: 2,
  D: 3,
  a: 0,
  b: 1,
  c: 2,
  d: 3,
};

const CQ_GUIDE_ANSWER_RUBRIC = `সৃজনশীল (CQ) প্রশ্নের প্রতিটি অংশের উত্তর অবশ্যই বাংলাদেশের শীর্ষ গাইড বইয়ের মতো পূর্ণাঙ্গ ও সমৃদ্ধ হতে হবে (যেমন নিচের আদর্শ মানদণ্ড):
- (ক) জ্ঞানমূলক (১ নম্বর): ১টি সম্পূর্ণ, সুস্পষ্ট ও নির্ভুল বাক্যে মূল উত্তর। (যেমন: "আলী ইবনে আব্বাস আব্বাসীয় খলিফা মামুনের প্রিয়পাত্র ছিলেন।")
- (খ) অনুধাবনমূলক (২ নম্বর): ২–৩টি পূর্ণাঙ্গ বাক্যে মূল ধারণা ও কারণ স্পষ্টভাবে ব্যাখ্যা। (ন্যূনতম ~২৫–৪৫ শব্দ)
- (গ) প্রয়োগমূলক (৩ নম্বর): ৩–৪টি পূর্ণাঙ্গ বাক্যে উদ্দীপকের চরিত্র/ঘটনার সাথে পাঠ্যবইয়ের মূল বিষয়বস্তুর সরাসরি মিল/সাদৃশ্য বা গাণিতিক সূত্রের ধাপে ধাপে প্রয়োগ। (ন্যূনতম ~৪০–৬৫ শব্দ)
- (ঘ) উচ্চতর দক্ষতামূলক (৪ নম্বর): ৪–৫টি পূর্ণাঙ্গ বাক্যে গভীর তুলনামূলক বিশ্লেষণ, যুক্তি, উদ্দীপক ও পাঠ্যবইয়ের সমন্বয় এবং একটি স্পষ্ট উপসংহার। (ন্যূনতম ~৫৫–৮৫ শব্দ)
কখনোই ১ লাইনে বা অসম্পূর্ণভাবে (খ), (গ) ও (ঘ) এর উত্তর শেষ করবে না।`;

function normalizeCqAnswers(
  raw: unknown,
  fallback?: Record<string, unknown> | null,
): { k?: string; kh?: string; g?: string; gh?: string } | null {
  const src =
    raw && typeof raw === "object"
      ? (raw as Record<string, unknown>)
      : fallback?.answers && typeof fallback.answers === "object"
      ? (fallback.answers as Record<string, unknown>)
      : fallback?.solutionParts && typeof fallback.solutionParts === "object"
      ? (fallback.solutionParts as Record<string, unknown>)
      : null;
  const k = String(
    src?.k ??
      src?.ansK ??
      src?.answerK ??
      src?.answer_k ??
      fallback?.ansK ??
      fallback?.kAns ??
      fallback?.answerK ??
      fallback?.answer_k ??
      "",
  ).trim();
  const kh = String(
    src?.kh ??
      src?.ansKh ??
      src?.answerKh ??
      src?.answer_kh ??
      fallback?.ansKh ??
      fallback?.khAns ??
      fallback?.answerKh ??
      fallback?.answer_kh ??
      "",
  ).trim();
  const g = String(
    src?.g ??
      src?.ansG ??
      src?.answerG ??
      src?.answer_g ??
      fallback?.ansG ??
      fallback?.gAns ??
      fallback?.answerG ??
      fallback?.answer_g ??
      "",
  ).trim();
  const gh = String(
    src?.gh ??
      src?.ansGh ??
      src?.answerGh ??
      src?.answer_gh ??
      fallback?.ansGh ??
      fallback?.ghAns ??
      fallback?.answerGh ??
      fallback?.answer_gh ??
      "",
  ).trim();
  if (!k && !kh && !g && !gh) return null;
  return {
    ...(k ? { k } : {}),
    ...(kh ? { kh } : {}),
    ...(g ? { g } : {}),
    ...(gh ? { gh } : {}),
  };
}

app.post("/api/questions/bulk", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const rawQuestions = req.body?.questions;
    if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
      return res.status(400).json({ error: "কোনো বৈধ প্রশ্ন পাওয়া যায়নি।" });
    }
    if (rawQuestions.length > 2000) {
      return res.status(400).json({ error: "একবারে সর্বোচ্চ ২,০০০টি প্রশ্ন আপলোড করা যাবে।" });
    }

    const formatted = rawQuestions
      .filter(
        (q: unknown): q is Record<string, unknown> =>
          Boolean(q && typeof q === "object" && "stem" in q && "className" in q && "subject" in q),
      )
      .map((q) => {
        const stem = String(q.stem ?? "").trim();
        const className = String(q.className ?? "").trim();
        const subject = String(q.subject ?? "").trim();
        const rawType = String(q.type ?? "MCQ").trim().toUpperCase();
        const isCq = rawType === "CQ";
        const isShort = rawType === "SHORT";
        const rawNature = String(q.nature ?? "").trim();
        const isMath =
          rawNature.toUpperCase() === "MATHEMATICAL" || rawNature.includes("গাণিতিক");

        let correctAns: number | null = null;
        if (!isCq && !isShort) {
          if (
            typeof q.correctAns === "number" &&
            Number.isInteger(q.correctAns) &&
            q.correctAns >= 0 &&
            q.correctAns <= 3
          ) {
            correctAns = q.correctAns;
          } else if (q.correctIndex !== undefined && q.correctIndex !== "") {
            const val = String(q.correctIndex).trim();
            const mapped = val in BANGLA_ANS_MAP ? BANGLA_ANS_MAP[val] : Number(val);
            correctAns = Number.isInteger(mapped) && mapped >= 0 && mapped <= 3 ? mapped : 0;
          }
        }

        const optionsArray =
          isCq || isShort
            ? null
            : Array.isArray(q.options) && q.options.length > 0
            ? q.options.slice(0, 4).map((opt) => String(opt ?? "").trim())
            : [
                String(q.optA ?? "").trim(),
                String(q.optB ?? "").trim(),
                String(q.optC ?? "").trim(),
                String(q.optD ?? "").trim(),
              ];

        const rawCqParts =
          isCq && q.cqParts && typeof q.cqParts === "object"
            ? (q.cqParts as Record<string, unknown>)
            : null;
        const cqParts = rawCqParts
          ? {
              k: String(rawCqParts.k ?? "").trim(),
              kh: String(rawCqParts.kh ?? "").trim(),
              g: String(rawCqParts.g ?? "").trim(),
              gh: String(rawCqParts.gh ?? "").trim(),
            }
          : null;
        const cqAnswers = isCq ? normalizeCqAnswers(q.cqAnswers, q) : null;

        return {
          className,
          subject,
          chapter: String(q.chapter ?? "সাধারণ").trim() || "সাধারণ",
          topic: null,
          type: isCq ? ("CQ" as const) : isShort ? ("SHORT" as const) : ("MCQ" as const),
          nature: isMath ? ("MATHEMATICAL" as const) : ("THEORETICAL" as const),
          sourceTag: String(q.sourceTag ?? "বাল্ক ইমপোর্ট").trim() || "বাল্ক ইমপোর্ট",
          stem,
          options: optionsArray,
          correctAns,
          cqParts,
          cqAnswers,
          explanation: q.explanation ? String(q.explanation).trim() : null,
        };
      })
      .filter((q) => q.stem && q.className && q.subject);

    if (formatted.length === 0) {
      return res.status(400).json({ error: "কোনো বৈধ প্রশ্ন পাওয়া যায়নি।" });
    }

    const totalInserted = await bulkInsertQuestions(formatted);
    res.status(201).json({
      success: true,
      totalInserted,
      message: `${totalInserted}টি প্রশ্ন সফলভাবে ডেটাবেজে যুক্ত হয়েছে!`,
    });
  } catch (error: unknown) {
    console.error("Bulk Import Error:", error);
    const message = error instanceof Error ? error.message : "বাল্ক আপলোড ব্যর্থ হয়েছে।";
    res.status(500).json({ error: message });
  }
});

app.get("/api/questions", async (req, res) => {
  try {
    const rawType = typeof req.query.type === "string" ? req.query.type.toUpperCase() : undefined;
    const rawNature = typeof req.query.nature === "string" ? req.query.nature : undefined;
    const type =
      rawType === "MCQ" || rawType === "CQ" || rawType === "SHORT" ? rawType : undefined;
    const nature =
      rawNature === "THEORETICAL" || rawNature === "MATHEMATICAL" ? rawNature : undefined;

    const rows = await listQuestions({
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      className: typeof req.query.className === "string" ? req.query.className : undefined,
      subject: typeof req.query.subject === "string" ? req.query.subject : undefined,
      chapter: typeof req.query.chapter === "string" ? req.query.chapter : undefined,
      sourceTag: typeof req.query.sourceTag === "string" ? req.query.sourceTag : undefined,
      type,
      nature,
    });
    res.json({ questions: rows });
  } catch (error: unknown) {
    console.error("Failed to list questions:", error);
    const message = error instanceof Error ? error.message : "Failed to load questions.";
    res.status(500).json({ error: message });
  }
});

app.post("/api/questions", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const {
      className,
      subject,
      chapter,
      topic,
      type = "MCQ",
      nature = "THEORETICAL",
      sourceTag,
      stem,
      options,
      correctAns,
      cqParts,
      cqAnswers,
      explanation,
    } = req.body ?? {};

    if (!className || !subject || !chapter || !stem) {
      return res.status(400).json({ error: "className, subject, chapter, and stem are required." });
    }
    if (type !== "MCQ" && type !== "CQ" && type !== "SHORT") {
      return res.status(400).json({ error: "type must be MCQ, CQ, or SHORT." });
    }
    if (nature !== "THEORETICAL" && nature !== "MATHEMATICAL") {
      return res.status(400).json({ error: "nature must be THEORETICAL or MATHEMATICAL." });
    }

    const validOptions =
      type === "MCQ" && Array.isArray(options) ? options.map((o) => String(o)).slice(0, 4) : null;
    const validCorrect =
      type === "MCQ" && Number.isInteger(correctAns) && correctAns >= 0 && correctAns <= 3
        ? correctAns
        : null;
    const validCqParts =
      type === "CQ" && cqParts && typeof cqParts === "object"
        ? {
            k: String(cqParts.k ?? ""),
            kh: String(cqParts.kh ?? ""),
            g: String(cqParts.g ?? ""),
            gh: String(cqParts.gh ?? ""),
          }
        : null;
    const validCqAnswers = type === "CQ" ? normalizeCqAnswers(cqAnswers) : null;

    const created = await createQuestion({
      className: String(className).trim(),
      subject: String(subject).trim(),
      chapter: String(chapter).trim(),
      topic: topic ? String(topic).trim() : null,
      type,
      nature,
      sourceTag: sourceTag ? String(sourceTag).trim() : null,
      stem: String(stem).trim(),
      options: validOptions,
      correctAns: validCorrect,
      cqParts: validCqParts,
      cqAnswers: validCqAnswers,
      explanation: explanation ? String(explanation).trim() : null,
    });
    res.status(201).json({ question: created });
  } catch (error: unknown) {
    console.error("Failed to create question:", error);
    const message = error instanceof Error ? error.message : "Failed to save question.";
    res.status(500).json({ error: message });
  }
});

app.get("/api/question-sets", requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? "",
      typeof req.user!.name === "string" ? req.user!.name : "",
    );
    const rows = await listQuestionSetsForTeacher(user.id);
    res.json({ questionSets: rows });
  } catch (error: unknown) {
    console.error("Failed to list question sets:", error);
    const message = error instanceof Error ? error.message : "Failed to load question sets.";
    res.status(500).json({ error: message });
  }
});

app.post("/api/question-sets", requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? "",
      typeof req.user!.name === "string" ? req.user!.name : "",
    );
    const { title, institute, className, subject, setCode, durationMin, totalMarks, questionIds } =
      req.body ?? {};
    if (!title || !institute || !className || !subject || !Array.isArray(questionIds)) {
      return res
        .status(400)
        .json({ error: "title, institute, className, subject, and questionIds are required." });
    }
    const created = await createQuestionSet({
      title: String(title).trim(),
      institute: String(institute).trim(),
      className: String(className).trim(),
      subject: String(subject).trim(),
      setCode: setCode ? String(setCode).trim() : "ক",
      durationMin: Number.isFinite(Number(durationMin)) ? Number(durationMin) : 30,
      totalMarks: Number.isFinite(Number(totalMarks)) ? Number(totalMarks) : 25,
      questionIds: questionIds.map((id: unknown) => String(id)),
      teacherId: user.id,
    });
    res.status(201).json({ questionSet: created });
  } catch (error: unknown) {
    console.error("Failed to create question set:", error);
    const message = error instanceof Error ? error.message : "Failed to save question set.";
    res.status(500).json({ error: message });
  }
});

app.delete("/api/question-sets/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? "",
      typeof req.user!.name === "string" ? req.user!.name : "",
    );
    const deleted = await deleteQuestionSetForTeacher(req.params.id, user.id);
    if (!deleted) {
      return res.status(404).json({ error: "Question set not found." });
    }
    res.json({ ok: true });
  } catch (error: unknown) {
    console.error("Failed to delete question set:", error);
    const message = error instanceof Error ? error.message : "Failed to delete question set.";
    res.status(500).json({ error: message });
  }
});

app.get("/api/batches", requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? "",
      typeof req.user!.name === "string" ? req.user!.name : "",
    );
    const rows = await listBatchesForTeacher(user.id);
    res.json({ batches: rows });
  } catch (error: unknown) {
    console.error("Failed to list batches:", error);
    const message = error instanceof Error ? error.message : "Failed to load batches.";
    res.status(500).json({ error: message });
  }
});

app.post("/api/batches", requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? "",
      typeof req.user!.name === "string" ? req.user!.name : "",
    );
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name) {
      return res.status(400).json({ error: "Batch name is required." });
    }
    const created = await createBatchForTeacher(name, user.id);
    res.status(201).json({ batch: created });
  } catch (error: unknown) {
    console.error("Failed to create batch:", error);
    const message = error instanceof Error ? error.message : "Failed to create batch.";
    res.status(500).json({ error: message });
  }
});

app.get("/api/online-exams", requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? "",
      typeof req.user!.name === "string" ? req.user!.name : "",
    );
    const rows = await listOnlineExamsForTeacher(user.id);
    res.json({ exams: rows });
  } catch (error: unknown) {
    console.error("Failed to list online exams:", error);
    const message = error instanceof Error ? error.message : "Failed to load online exams.";
    res.status(500).json({ error: message });
  }
});

app.post("/api/online-exams", requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? "",
      typeof req.user!.name === "string" ? req.user!.name : "",
    );
    const {
      title,
      shareSlug,
      whiteLabel = false,
      durationMin = 30,
      negativeMarking = 0.25,
      questionIds,
      batchId = null,
    } = req.body ?? {};
    if (!title || !shareSlug || !Array.isArray(questionIds)) {
      return res.status(400).json({ error: "title, shareSlug, and questionIds are required." });
    }
    const created = await createOnlineExam({
      title: String(title).trim(),
      shareSlug: String(shareSlug).trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-"),
      whiteLabel: Boolean(whiteLabel),
      durationMin: Number.isFinite(Number(durationMin)) ? Number(durationMin) : 30,
      negativeMarking: Number.isFinite(Number(negativeMarking)) ? Number(negativeMarking) : 0.25,
      questionIds: questionIds.map((id: unknown) => String(id)),
      batchId: batchId ? String(batchId) : null,
      teacherId: user.id,
    });
    if (!created) {
      return res.status(404).json({ error: "Batch not found or unauthorized." });
    }
    res.status(201).json({ exam: created });
  } catch (error: unknown) {
    console.error("Failed to create online exam:", error);
    const message = error instanceof Error ? error.message : "Failed to create online exam.";
    res.status(500).json({ error: message });
  }
});

app.get("/api/online-exams/slug/:shareSlug", async (req, res) => {
  try {
    const result = await getOnlineExamBySlug(req.params.shareSlug);
    if (!result) {
      return res.status(404).json({ error: "Exam not found." });
    }
    res.json(result);
  } catch (error: unknown) {
    console.error("Failed to fetch exam by slug:", error);
    const message = error instanceof Error ? error.message : "Failed to load exam.";
    res.status(500).json({ error: message });
  }
});

app.post("/api/online-exams/:examId/submissions", async (req, res) => {
  try {
    const { studentName, studentRoll, answers } = req.body ?? {};
    if (!studentName || !studentRoll || !answers || typeof answers !== "object") {
      return res
        .status(400)
        .json({ error: "studentName, studentRoll, and answers are required." });
    }
    const cleanAnswers: Record<string, number> = {};
    for (const [key, val] of Object.entries(answers as Record<string, unknown>)) {
      if (typeof val === "number" && Number.isInteger(val) && val >= 0 && val <= 3) {
        cleanAnswers[key] = val;
      }
    }
    const created = await createExamSubmission({
      examId: req.params.examId,
      studentName: String(studentName).trim(),
      studentRoll: String(studentRoll).trim(),
      answers: cleanAnswers,
    });
    if (!created) {
      return res.status(404).json({ error: "Exam not found." });
    }
    res.status(201).json({ submission: created });
  } catch (error: unknown) {
    console.error("Failed to submit exam:", error);
    const message = error instanceof Error ? error.message : "Failed to submit answers.";
    res.status(500).json({ error: message });
  }
});

// ==================== SSLCommerz Payment Routes ====================

const SUBSCRIPTION_PLANS: Record<string, { name: string; amount: number }> = {
  monthly: { name: "বেসিক শিক্ষক মাসিক প্যাক", amount: 350 },
  annual: { name: "প্রো শিক্ষক বার্ষিক প্যাক", amount: 2500 },
  school: { name: "প্রাতিষ্ঠানিক স্কুল লাইসেন্স", amount: 8500 },
};

function getSafeBaseUrl(req: express.Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Fallback to host header below
    }
  }
  const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol || "https";
  const host = (req.headers["x-forwarded-host"] as string) || req.get("host") || `localhost:${PORT}`;
  return `${proto.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}

function getSslCommerzHosts() {
  const isLive = process.env.SSLCZ_IS_LIVE === "true";
  return {
    initUrl: isLive
      ? "https://securepay.sslcommerz.com/gwprocess/v4/api.php"
      : "https://sandbox.sslcommerz.com/gwprocess/v4/api.php",
    validateUrl: isLive
      ? "https://securepay.sslcommerz.com/validator/api/validationserverAPI.php"
      : "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php",
  };
}

app.get("/api/payments/history", requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? "",
      typeof req.user!.name === "string" ? req.user!.name : "",
    );
    const rows = await listPaymentsForUser(user.id);
    res.json({ payments: rows, plan: user.plan, classLimit: user.classLimit });
  } catch (error: unknown) {
    console.error("Failed to fetch payment history:", error);
    const message = error instanceof Error ? error.message : "Failed to load payment history.";
    res.status(500).json({ error: message });
  }
});

app.post("/api/payment/init", requireAuth, async (req: AuthRequest, res) => {
  try {
    const storeId = process.env.SSLCZ_STORE_ID?.trim() || "";
    const storePasswd = process.env.SSLCZ_STORE_PASSWD?.trim() || "";
    if (!storeId || !storePasswd) {
      return res.status(503).json({
        error:
          "SSLCommerz পেমেন্ট গেটওয়ে কনফিগার করা হয়নি। Settings → Secrets-এ SSLCZ_STORE_ID ও SSLCZ_STORE_PASSWD যুক্ত করুন।",
      });
    }

    const planId = typeof req.body?.planId === "string" ? req.body.planId : "";
    const plan = SUBSCRIPTION_PLANS[planId];
    if (!plan) {
      return res.status(400).json({ error: "অবৈধ সাবস্ক্রিপশন প্যাকেজ নির্বাচন করা হয়েছে।" });
    }

    const customerPhone =
      typeof req.body?.customerPhone === "string" ? req.body.customerPhone.trim() : "";
    if (!customerPhone || customerPhone.length < 7 || customerPhone.length > 20) {
      return res.status(400).json({ error: "সঠিক মোবাইল নম্বর প্রদান করুন।" });
    }

    const classLimit =
      planId === "monthly" && typeof req.body?.classLimit === "string"
        ? req.body.classLimit.trim().slice(0, 60)
        : "All Classes";

    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? "",
      typeof req.user!.name === "string" ? req.user!.name : "",
    );

    const tranId = `EPB_${Date.now()}_${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    await createPaymentRecord({
      id: tranId,
      userId: user.id,
      planId,
      planName: plan.name,
      classLimit,
      amount: plan.amount,
      currency: "BDT",
    });

    const baseUrl = getSafeBaseUrl(req);
    const formData = new URLSearchParams({
      store_id: storeId,
      store_passwd: storePasswd,
      total_amount: String(plan.amount),
      currency: "BDT",
      tran_id: tranId,
      success_url: `${baseUrl}/api/payment/success`,
      fail_url: `${baseUrl}/api/payment/fail`,
      cancel_url: `${baseUrl}/api/payment/cancel`,
      cus_name: user.name || "Teacher",
      cus_email: user.email || "teacher@example.com",
      cus_phone: customerPhone,
      cus_add1: "Dhaka",
      cus_city: "Dhaka",
      cus_country: "Bangladesh",
      shipping_method: "NO",
      product_name: plan.name,
      product_category: "SaaS Subscription",
      product_profile: "non-physical-goods",
    });

    const { initUrl } = getSslCommerzHosts();
    const sslRes = await fetch(initUrl, {
      method: "POST",
      body: formData,
    });
    const sslData = (await sslRes.json()) as { GatewayPageURL?: string; failedreason?: string };

    if (sslData?.GatewayPageURL) {
      return res.json({ url: sslData.GatewayPageURL, tranId });
    }

    await markPaymentStatus(tranId, "FAILED");
    return res.status(400).json({
      error: sslData?.failedreason || "পেমেন্ট গেটওয়ে চালু করা যায়নি।",
    });
  } catch (error: unknown) {
    console.error("SSLCommerz init error:", error);
    return res.status(500).json({ error: "পেমেন্ট শুরু করতে সার্ভার ত্রুটি হয়েছে।" });
  }
});

app.post("/api/payment/success", async (req, res) => {
  const baseUrl = getSafeBaseUrl(req);
  try {
    const tranId = typeof req.body?.tran_id === "string" ? req.body.tran_id.trim() : "";
    const valId = typeof req.body?.val_id === "string" ? req.body.val_id.trim() : "";
    const storeId = process.env.SSLCZ_STORE_ID?.trim() || "";
    const storePasswd = process.env.SSLCZ_STORE_PASSWD?.trim() || "";

    if (!tranId || !valId || !storeId || !storePasswd) {
      return res.redirect(`${baseUrl}/?payment=failed`);
    }

    const payment = await getPaymentById(tranId);
    if (!payment) {
      return res.redirect(`${baseUrl}/?payment=failed`);
    }

    // Verify directly with SSLCommerz validation server before upgrading user
    const { validateUrl } = getSslCommerzHosts();
    const verifyParams = new URLSearchParams({
      val_id: valId,
      store_id: storeId,
      store_passwd: storePasswd,
      format: "json",
    });
    const verifyRes = await fetch(`${validateUrl}?${verifyParams.toString()}`);
    const verifyData = (await verifyRes.json()) as {
      status?: string;
      tran_id?: string;
      amount?: string;
      currency?: string;
      bank_tran_id?: string;
    };

    const isValidStatus = verifyData?.status === "VALID" || verifyData?.status === "VALIDATED";
    const paidAmount = Number(verifyData?.amount);
    if (
      !isValidStatus ||
      verifyData?.tran_id !== payment.id ||
      !Number.isFinite(paidAmount) ||
      paidAmount < payment.amount
    ) {
      await markPaymentStatus(tranId, "FAILED");
      return res.redirect(`${baseUrl}/?payment=failed`);
    }

    await markPaymentPaidAndUpgradeUser({
      id: payment.id,
      valId,
      bankTranId: typeof verifyData?.bank_tran_id === "string" ? verifyData.bank_tran_id : null,
    });

    return res.redirect(`${baseUrl}/?payment=success&plan=${encodeURIComponent(payment.planId)}`);
  } catch (error) {
    console.error("SSLCommerz validation error:", error);
    return res.redirect(`${baseUrl}/?payment=failed`);
  }
});

app.post("/api/payment/fail", async (req, res) => {
  const baseUrl = getSafeBaseUrl(req);
  const tranId = typeof req.body?.tran_id === "string" ? req.body.tran_id.trim() : "";
  if (tranId) {
    await markPaymentStatus(tranId, "FAILED").catch(() => undefined);
  }
  return res.redirect(`${baseUrl}/?payment=failed`);
});

app.post("/api/payment/cancel", async (req, res) => {
  const baseUrl = getSafeBaseUrl(req);
  const tranId = typeof req.body?.tran_id === "string" ? req.body.tran_id.trim() : "";
  if (tranId) {
    await markPaymentStatus(tranId, "CANCELLED").catch(() => undefined);
  }
  return res.redirect(`${baseUrl}/?payment=cancelled`);
});

// ==================== Optional External OpenCV OMR Proxy ====================

function isSafeExternalOmrUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = parsed.hostname.toLowerCase();
    // Block loopback, link-local metadata, and private IP ranges to prevent SSRF
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "169.254.169.254" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

app.post("/api/omr/evaluate", async (req, res) => {
  const configuredUrl = process.env.OMR_SERVICE_URL?.trim() || "";
  if (!configuredUrl) {
    return res.status(503).json({
      error:
        "বাহ্যিক OpenCV OMR সার্ভিস কনফিগার করা হয়নি। ইন-ব্রাউজার ম্যানুয়াল মূল্যায়ন চালু রয়েছে।",
    });
  }

  const baseUrl = isSafeExternalOmrUrl(configuredUrl);
  if (!baseUrl) {
    return res.status(500).json({ error: "OMR_SERVICE_URL অবৈধ।" });
  }

  const { imageDataUrl, answerKey, negativeMark = 0.25, choicesPerQ = 4 } = req.body ?? {};
  if (
    typeof imageDataUrl !== "string" ||
    !imageDataUrl.startsWith("data:image/") ||
    !Array.isArray(answerKey)
  ) {
    return res.status(400).json({ error: "বৈধ ছবি ও উত্তরপত্র প্রদান করুন।" });
  }

  try {
    const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({ error: "অবৈধ ইমেজ ফরম্যাট।" });
    }
    const mimeType = match[1];
    const buffer = Buffer.from(match[2], "base64");
    if (buffer.length > 8 * 1024 * 1024) {
      return res.status(413).json({ error: "ছবির সাইজ সর্বোচ্চ ৮ MB হতে পারবে।" });
    }

    const form = new FormData();
    form.append("file", new Blob([buffer], { type: mimeType }), "omr-sheet.png");
    form.append("answer_key", JSON.stringify(answerKey.map((k: unknown) => String(k))));
    form.append("negative_mark", String(Number(negativeMark) || 0));
    form.append("choices_per_q", String(Math.min(4, Math.max(2, Number(choicesPerQ) || 4))));

    const target = new URL("/evaluate-omr", baseUrl);
    const response = await fetch(target, { method: "POST", body: form });
    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json(data);
    }
    return res.json(data);
  } catch (error) {
    console.error("OMR proxy error:", error);
    return res.status(502).json({ error: "OMR স্ক্যানিং সার্ভিসের সাথে সংযোগ করা যায়নি।" });
  }
});

// ============================================================
// QUESTION SERVER v1 APIs (Taxonomy, Auto-Generate, Gemini OCR)
// ============================================================

app.get("/api/v1/taxonomy", async (_req, res) => {
  try {
    const allRows = await listQuestions({});
    const treeMap = new Map<
      string,
      Map<string, Map<string, { total: number; mcq: number; cq: number; short: number }>>
    >();
    const sourceSet = new Set<string>();
    let totalMcq = 0;
    let totalCq = 0;
    let totalShort = 0;

    for (const q of allRows) {
      if (q.type === "MCQ") totalMcq += 1;
      if (q.type === "CQ") totalCq += 1;
      if (q.type === "SHORT") totalShort += 1;
      if (q.sourceTag) sourceSet.add(q.sourceTag);

      if (!treeMap.has(q.className)) treeMap.set(q.className, new Map());
      const subjMap = treeMap.get(q.className)!;
      if (!subjMap.has(q.subject)) subjMap.set(q.subject, new Map());
      const chapMap = subjMap.get(q.subject)!;
      const stats = chapMap.get(q.chapter) ?? { total: 0, mcq: 0, cq: 0, short: 0 };
      stats.total += 1;
      if (q.type === "MCQ") stats.mcq += 1;
      if (q.type === "CQ") stats.cq += 1;
      if (q.type === "SHORT") stats.short += 1;
      chapMap.set(q.chapter, stats);
    }

    const classes = Array.from(treeMap.entries()).map(([className, subjMap]) => ({
      className,
      subjects: Array.from(subjMap.entries()).map(([subject, chapMap]) => ({
        subject,
        chapters: Array.from(chapMap.entries()).map(([chapter, stats]) => ({
          chapter,
          ...stats,
        })),
      })),
    }));

    res.json({
      summary: {
        totalQuestions: allRows.length,
        totalMcq,
        totalCq,
        totalShort,
        classCount: classes.length,
        sources: Array.from(sourceSet),
      },
      classes,
    });
  } catch (error: unknown) {
    console.error("Taxonomy error:", error);
    const message = error instanceof Error ? error.message : "ট্যাক্সোনমি লোড করা যায়নি।";
    res.status(500).json({ error: message });
  }
});

app.get("/api/v1/questions", async (req, res) => {
  try {
    const rawType = typeof req.query.type === "string" ? req.query.type.toUpperCase() : undefined;
    const rawNature =
      typeof req.query.nature === "string" ? req.query.nature.toUpperCase() : undefined;
    const type =
      rawType === "MCQ" || rawType === "CQ" || rawType === "SHORT" ? rawType : undefined;
    const nature =
      rawNature === "THEORETICAL" || rawNature === "MATHEMATICAL" ? rawNature : undefined;

    const className =
      typeof req.query.class === "string"
        ? req.query.class
        : typeof req.query.className === "string"
        ? req.query.className
        : undefined;

    const rows = await listQuestions({
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      className,
      subject: typeof req.query.subject === "string" ? req.query.subject : undefined,
      chapter: typeof req.query.chapter === "string" ? req.query.chapter : undefined,
      sourceTag:
        typeof req.query.source === "string"
          ? req.query.source
          : typeof req.query.sourceTag === "string"
          ? req.query.sourceTag
          : undefined,
      type,
      nature,
    });

    res.json({ count: rows.length, questions: rows });
  } catch (error: unknown) {
    console.error("v1 questions error:", error);
    const message = error instanceof Error ? error.message : "প্রশ্ন লোড করতে সমস্যা হয়েছে।";
    res.status(500).json({ error: message });
  }
});

app.post("/api/v1/papers/auto-generate", async (req, res) => {
  try {
    const {
      className,
      subject,
      chapter,
      sourceTag,
      nature,
      mcqCount = 10,
      cqCount = 0,
    } = req.body ?? {};

    const cleanNature =
      nature === "THEORETICAL" || nature === "MATHEMATICAL" ? nature : undefined;

    const pool = await listQuestions({
      className: className && className !== "সকল" && className !== "All" ? String(className) : undefined,
      subject: subject && subject !== "সকল" && subject !== "All" ? String(subject) : undefined,
      chapter: chapter && chapter !== "সকল" && chapter !== "All" ? String(chapter) : undefined,
      sourceTag: sourceTag && sourceTag !== "সকল" && sourceTag !== "All" ? String(sourceTag) : undefined,
      nature: cleanNature,
    });

    const shuffle = <T,>(items: T[]): T[] => {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = crypto.randomInt(0, i + 1);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const desiredMcq = Math.max(0, Math.min(100, Number(mcqCount) || 0));
    const desiredCq = Math.max(0, Math.min(30, Number(cqCount) || 0));

    const seenIds = new Set<string>();
    const pickUnique = (items: typeof pool, limit: number) => {
      const result: typeof pool = [];
      for (const item of shuffle(items)) {
        if (result.length >= limit) break;
        if (!seenIds.has(item.id)) {
          seenIds.add(item.id);
          result.push(item);
        }
      }
      return result;
    };

    const mcqs = pickUnique(
      pool.filter((q) => q.type === "MCQ"),
      desiredMcq
    );
    const cqs = pickUnique(
      pool.filter((q) => q.type === "CQ"),
      desiredCq
    );

    res.json({
      requested: { mcqCount: desiredMcq, cqCount: desiredCq },
      matchedPoolSize: pool.length,
      generated: {
        mcqCount: mcqs.length,
        cqCount: cqs.length,
        mcqs,
        cqs,
        questions: [...mcqs, ...cqs],
      },
    });
  } catch (error: unknown) {
    console.error("Auto-generate paper error:", error);
    const message = error instanceof Error ? error.message : "অটো প্রশ্ন সেট তৈরি করা যায়নি।";
    res.status(500).json({ error: message });
  }
});

async function handleAiExtract(
  req: express.Request,
  res: express.Response,
  persistToDb: boolean
) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "GEMINI_API_KEY কনফিগার করা নেই। Settings > Secrets প্যানেলে API Key যাচাই করুন।",
      });
    }

    const {
      text = "",
      fileDataUrl = "",
      className = "নবম",
      subject = "পদার্থবিজ্ঞান",
      chapter = "সাধারণ অধ্যায়",
      mcqCount = 5,
      cqCount = 1,
      difficulty = "medium",
    } = req.body ?? {};

    const cleanText = typeof text === "string" ? text.trim() : "";
    const cleanFile = typeof fileDataUrl === "string" ? fileDataUrl.trim() : "";

    if (!cleanText && !cleanFile) {
      return res.status(400).json({
        error: "অনুগ্রহ করে বইয়ের অনুচ্ছেদ পেস্ট করুন অথবা একটি ছবি/PDF আপলোড করুন।",
      });
    }

    const safeMcq = Math.max(0, Math.min(20, Number(mcqCount) || 0));
    const safeCq = Math.max(0, Math.min(5, Number(cqCount) || 0));
    if (safeMcq === 0 && safeCq === 0) {
      return res.status(400).json({ error: "কমপক্ষে ১টি MCQ বা সৃজনশীল (CQ) সংখ্যা নির্বাচন করুন।" });
    }

    const difficultyMap: Record<string, string> = {
      easy: "সহজ (Easy)",
      medium: "মাঝারি (Medium / Board Standard)",
      hard: "কঠিন (Hard / Higher Order)",
    };
    const difficultyLabel = difficultyMap[String(difficulty)] || "মাঝারি (Medium / Board Standard)";

    const inputBlocks: Array<
      | { type: "image"; mime_type: string; data: string }
      | { type: "document"; mime_type: string; data: string }
      | { type: "text"; text: string }
    > = [];

    if (cleanFile) {
      const match = cleanFile.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
      if (!match) {
        return res.status(400).json({ error: "অবৈধ ফাইল ফরম্যাট। PNG, JPG, WebP অথবা PDF আপলোড করুন।" });
      }
      const mimeType = match[1].toLowerCase();
      const base64Data = match[2];
      const approxBytes = Math.ceil((base64Data.length * 3) / 4);
      if (approxBytes > 7 * 1024 * 1024) {
        return res.status(413).json({ error: "ফাইলের সাইজ সর্বোচ্চ ৭ MB হতে পারবে।" });
      }

      if (mimeType === "application/pdf") {
        inputBlocks.push({
          type: "document",
          mime_type: "application/pdf",
          data: base64Data,
        });
      } else if (
        mimeType === "image/png" ||
        mimeType === "image/jpeg" ||
        mimeType === "image/jpg" ||
        mimeType === "image/webp"
      ) {
        inputBlocks.push({
          type: "image",
          mime_type: mimeType === "image/jpg" ? "image/jpeg" : mimeType,
          data: base64Data,
        });
      } else {
        return res.status(400).json({
          error: "শুধু PNG, JPG, WebP ছবি অথবা PDF ফাইল সমর্থিত।",
        });
      }
    }

    const promptText = `তুমি বাংলাদেশের NCTB কারিকুলামের একজন অভিজ্ঞ প্রধান পরীক্ষক ও প্রশ্নপ্রণেতা।
প্রদত্ত পাঠ্যবইয়ের ${cleanFile ? "ছবি/PDF" : "অনুচ্ছেদ"} ভালোভাবে বিশ্লেষণ করে নিচের স্পেসিফিকেশন অনুযায়ী হুবহু ইউনিকোড বাংলায় মানসম্মত প্রশ্ন তৈরি করো:

- শ্রেণি: ${className}
- বিষয়: ${subject}
- অধ্যায়: ${chapter}
- কাঠিন্য মাত্রা: ${difficultyLabel}
- বহুনির্বাচনী (MCQ) সংখ্যা: ঠিক ${safeMcq}টি
- সৃজনশীল (CQ) সংখ্যা: ঠিক ${safeCq}টি

গুরুত্বপূর্ণ নিয়ম:
1. সব বাংলা লেখা অবশ্যই বিশুদ্ধ ইউনিকোড বাংলায় হবে (বিজয়/ANSI নয়)।
2. গণিত, পদার্থবিজ্ঞান বা রসায়নের সমীকরণ/সংকেত অবশ্যই KaTeX/LaTeX ফরম্যাটে $...$ দিয়ে লিখবে (যেমন: $v = u + at$, $\\frac{a}{b}$, $H_2SO_4$, $4\\text{ m/s}^2$)।
3. প্রতিটি MCQ-তে ঠিক ৪টি অপশন থাকবে (ক/খ/গ/ঘ প্রিফিক্স ছাড়া শুধু অপশনের মূল লেখা), correctAns হবে ০-৩ এর মধ্যে পূর্ণসংখ্যা (০=ক, ১=খ, ২=গ, ৩=ঘ), এবং প্রতিটি উত্তরের সংক্ষিপ্ত ব্যাখ্যা থাকবে।
4. প্রতিটি সৃজনশীল (CQ) প্রশ্নে বাস্তবসম্মত উদ্দীপক (stem), ৪টি অংশ (k=জ্ঞানমূলক, kh=অনুধাবনমূলক, g=প্রয়োগমূলক, gh=উচ্চতর দক্ষতামূলক) এবং অবশ্যই প্রতিটি অংশের সম্পূর্ণ উত্তর (ansK, ansKh, ansG, ansGh) থাকবে।
${CQ_GUIDE_ANSWER_RUBRIC}
5. nature ফিল্ডে গাণিতিক হলে "MATHEMATICAL" এবং তাত্ত্বিক হলে "THEORETICAL" লিখবে।
6. sourceTag-এ সংক্ষিপ্ত উৎস দাও (যেমন: "AI Generated • ${chapter}")।
${cleanText ? `\nপ্রদত্ত পাঠ্যবইয়ের অনুচ্ছেদ:\n"""\n${cleanText}\n"""` : ""}`;

    inputBlocks.push({ type: "text", text: promptText });

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: inputBlocks,
      system_instruction:
        "You are an expert Bangladeshi NCTB exam setter. Always return strictly valid JSON matching the requested schema using pure Unicode Bengali and inline LaTeX ($...$) for formulas.",
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            mcqs: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  stem: { type: "string" },
                  options: {
                    type: "array",
                    items: { type: "string" },
                  },
                  correctAns: { type: "integer" },
                  explanation: { type: "string" },
                  nature: { type: "string" },
                  sourceTag: { type: "string" },
                },
                required: ["stem", "options", "correctAns", "explanation"],
              },
            },
            cqs: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  stem: { type: "string" },
                  k: { type: "string" },
                  kh: { type: "string" },
                  g: { type: "string" },
                  gh: { type: "string" },
                  ansK: { type: "string" },
                  ansKh: { type: "string" },
                  ansG: { type: "string" },
                  ansGh: { type: "string" },
                  explanation: { type: "string" },
                  nature: { type: "string" },
                  sourceTag: { type: "string" },
                },
                required: ["stem", "k", "kh", "g", "gh", "ansK", "ansKh", "ansG", "ansGh"],
              },
            },
          },
          required: ["mcqs", "cqs"],
        },
      },
    });

    const rawOutput = interaction.output_text?.trim() || "";
    if (!rawOutput) {
      return res.status(502).json({
        error: "AI থেকে কোনো উত্তর পাওয়া যায়নি। অন্য একটি পরিষ্কার ছবি বা অনুচ্ছেদ দিয়ে চেষ্টা করুন।",
      });
    }

    const parsed = JSON.parse(rawOutput) as {
      mcqs?: Array<{
        stem?: string;
        options?: string[];
        correctAns?: number;
        explanation?: string;
        nature?: string;
        sourceTag?: string;
      }>;
      cqs?: Array<{
        stem?: string;
        k?: string;
        kh?: string;
        g?: string;
        gh?: string;
        ansK?: string;
        ansKh?: string;
        ansG?: string;
        ansGh?: string;
        explanation?: string;
        nature?: string;
        sourceTag?: string;
      }>;
    };

    const normalizeNature = (val?: string): "THEORETICAL" | "MATHEMATICAL" =>
      val === "MATHEMATICAL" ? "MATHEMATICAL" : "THEORETICAL";

    const mcqs = (parsed.mcqs ?? []).map((m, idx) => ({
      id: `ai-mcq-${Date.now()}-${idx}`,
      className: String(className).trim(),
      subject: String(subject).trim(),
      chapter: String(chapter).trim(),
      type: "MCQ" as const,
      nature: normalizeNature(m.nature),
      sourceTag: m.sourceTag?.trim() || `AI OCR • ${chapter}`,
      stem: String(m.stem ?? "").trim(),
      options: Array.isArray(m.options)
        ? m.options.slice(0, 4).map((o) => String(o).trim())
        : ["", "", "", ""],
      correctAns:
        typeof m.correctAns === "number" && m.correctAns >= 0 && m.correctAns <= 3
          ? Math.floor(m.correctAns)
          : 0,
      explanation: String(m.explanation ?? "").trim(),
      createdByAi: true,
    }));

    const cqs = (parsed.cqs ?? []).map((c, idx) => ({
      id: `ai-cq-${Date.now()}-${idx}`,
      className: String(className).trim(),
      subject: String(subject).trim(),
      chapter: String(chapter).trim(),
      type: "CQ" as const,
      nature: normalizeNature(c.nature),
      sourceTag: c.sourceTag?.trim() || `AI OCR • ${chapter}`,
      stem: String(c.stem ?? "").trim(),
      cqParts: {
        k: String(c.k ?? "").trim(),
        kh: String(c.kh ?? "").trim(),
        g: String(c.g ?? "").trim(),
        gh: String(c.gh ?? "").trim(),
      },
      cqAnswers: {
        k: String(c.ansK ?? "").trim(),
        kh: String(c.ansKh ?? "").trim(),
        g: String(c.ansG ?? "").trim(),
        gh: String(c.ansGh ?? "").trim(),
      },
      explanation: String(c.explanation ?? "").trim(),
      createdByAi: true,
    }));

    const allQuestions = [...mcqs, ...cqs];
    let savedCount = 0;

    if (persistToDb && allQuestions.length > 0) {
      savedCount = await bulkInsertQuestions(
        allQuestions.map((q) => ({
          className: q.className,
          subject: q.subject,
          chapter: q.chapter,
          type: q.type,
          nature: q.nature,
          sourceTag: q.sourceTag,
          stem: q.stem,
          options: q.type === "MCQ" ? q.options : null,
          correctAns: q.type === "MCQ" ? q.correctAns : null,
          cqParts: q.type === "CQ" ? q.cqParts : null,
          cqAnswers: q.type === "CQ" ? q.cqAnswers : null,
          explanation: q.explanation || null,
        }))
      );
    }

    res.json({
      success: true,
      ...(persistToDb
        ? {
            savedCount,
            message: `${savedCount}টি প্রশ্ন সফলভাবে PostgreSQL প্রশ্ন সার্ভারে সেভ হয়েছে।`,
          }
        : {}),
      meta: {
        className,
        subject,
        chapter,
        difficulty,
        extractedFrom: cleanFile ? "file" : "text",
      },
      mcqs,
      cqs,
      questions: allQuestions,
    });
  } catch (error: unknown) {
    console.error("AI extract error:", error);
    const message =
      error instanceof Error ? error.message : "AI প্রশ্ন এক্সট্র্যাক্ট করতে ব্যর্থ হয়েছে।";
    res.status(500).json({ error: message });
  }
}

app.post("/api/v1/ai/extract-from-image", requireAdmin, (req: AuthRequest, res) =>
  handleAiExtract(req, res, false)
);
app.post("/api/v1/ai/extract-and-save", requireAdmin, (req: AuthRequest, res) =>
  handleAiExtract(req, res, true)
);

app.post("/api/admin/extract-questions", requireAdmin, async (req: AuthRequest, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "সার্ভারে GEMINI_API_KEY সেট করা নেই। Settings > Secrets প্যানেলে API Key যাচাই করুন।",
      });
    }

    const {
      fileDataUrl = "",
      rawText = "",
      className = "নবম",
      subject = "সাধারণ",
      chapter = "সাধারণ",
      sourceTag = "ফাইল ইমপোর্ট",
    } = req.body ?? {};

    const cleanFile = typeof fileDataUrl === "string" ? fileDataUrl.trim() : "";
    const cleanText = typeof rawText === "string" ? rawText.trim() : "";

    if (!cleanFile && !cleanText) {
      return res.status(400).json({ error: "কোনো ফাইল বা টেক্সট পাওয়া যায়নি।" });
    }

    const inputBlocks: Array<
      | { type: "image"; mime_type: string; data: string }
      | { type: "document"; mime_type: string; data: string }
      | { type: "text"; text: string }
    > = [];

    if (cleanFile) {
      const match = cleanFile.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
      if (!match) {
        return res.status(400).json({ error: "অবৈধ ফাইল ফরম্যাট। PDF, JPG, PNG বা WebP আপলোড করুন।" });
      }
      const mimeType = match[1].toLowerCase();
      const base64Data = match[2];
      const approxBytes = Math.ceil((base64Data.length * 3) / 4);
      if (approxBytes > 7 * 1024 * 1024) {
        return res.status(413).json({ error: "ফাইলের সাইজ সর্বোচ্চ ৭ MB হতে পারবে।" });
      }
      if (mimeType === "application/pdf") {
        inputBlocks.push({ type: "document", mime_type: "application/pdf", data: base64Data });
      } else if (
        mimeType === "image/png" ||
        mimeType === "image/jpeg" ||
        mimeType === "image/jpg" ||
        mimeType === "image/webp"
      ) {
        inputBlocks.push({
          type: "image",
          mime_type: mimeType === "image/jpg" ? "image/jpeg" : mimeType,
          data: base64Data,
        });
      } else {
        return res.status(400).json({ error: "শুধু PDF, JPG, PNG বা WebP ফাইল সমর্থিত।" });
      }
    }

    const prompt = `You are an expert Bangladeshi Education Question Extractor.
Extract ALL MCQ and CQ questions from the provided document/image/text into a strict JSON array.
Rules:
1. Keep Bengali text in clean Unicode Bengali. Do NOT use Bijoy/SutonnyMJ encoding.
2. Wrap any math/chemistry/physics equations in LaTeX $...$ (e.g., $v = u + at$, $H_2SO_4$).
3. Remove leading question numbers (like "১.", "01.", "1.") from "stem" and remove "(ক)", "(খ)", "(গ)", "(ঘ)" prefixes from options.
4. For "correctIndex", return one of "ক", "খ", "গ", "ঘ". If the answer is marked/bold/circled in the document, detect it accurately; otherwise default to "ক".
5. For every CQ question, extract k/kh/g/gh sub-questions AND extract or generate FULL, rich guide-book answers in ansK, ansKh, ansG, ansGh following this exact Bengali rubric:
${CQ_GUIDE_ANSWER_RUBRIC}
6. Set "nature" to "গাণিতিক" if mathematical/formula-based, otherwise "তত্ত্বীয়".
7. Return ONLY a JSON array of question objects.${cleanText ? `\n\nInput Text:\n${cleanText}` : ""}`;

    inputBlocks.push({ type: "text", text: prompt });

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: inputBlocks,
      system_instruction:
        "Extract Bangladeshi NCTB MCQ and CQ questions (including complete CQ sub-questions and guide-book answers) accurately as pure Unicode Bengali JSON with LaTeX math ($...$).",
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "array",
          items: {
            type: "object",
            properties: {
              type: { type: "string" },
              nature: { type: "string" },
              stem: { type: "string" },
              optA: { type: "string" },
              optB: { type: "string" },
              optC: { type: "string" },
              optD: { type: "string" },
              correctIndex: { type: "string" },
              k: { type: "string" },
              kh: { type: "string" },
              g: { type: "string" },
              gh: { type: "string" },
              ansK: { type: "string" },
              ansKh: { type: "string" },
              ansG: { type: "string" },
              ansGh: { type: "string" },
              explanation: { type: "string" },
            },
            required: ["stem", "type"],
          },
        },
      },
    });

    const jsonText = interaction.output_text?.trim() || "";
    if (!jsonText) {
      return res.status(422).json({ error: "ফাইল থেকে প্রশ্ন পড়া যায়নি।" });
    }

    const parsedList = JSON.parse(jsonText) as Array<Record<string, unknown>>;
    const enriched = parsedList.map((item) => {
      const qType = String(item.type || "").toUpperCase() === "CQ" ? "CQ" : "MCQ";
      const cqParts =
        qType === "CQ"
          ? {
              k: String(item.k || "").trim(),
              kh: String(item.kh || "").trim(),
              g: String(item.g || "").trim(),
              gh: String(item.gh || "").trim(),
            }
          : undefined;
      const cqAnswers = qType === "CQ" ? normalizeCqAnswers(item.cqAnswers, item) ?? undefined : undefined;
      return {
        className: String(className).trim() || "নবম",
        subject: String(subject).trim() || "সাধারণ",
        chapter: String(chapter).trim() || "সাধারণ",
        type: qType,
        nature: String(item.nature || "").includes("গাণিতিক") ? "গাণিতিক" : "তত্ত্বীয়",
        sourceTag: String(sourceTag).trim() || "ফাইল ইমপোর্ট",
        stem: String(item.stem || "").trim(),
        optA: String(item.optA || "").trim(),
        optB: String(item.optB || "").trim(),
        optC: String(item.optC || "").trim(),
        optD: String(item.optD || "").trim(),
        correctIndex: String(item.correctIndex || "ক").trim() || "ক",
        cqParts,
        cqAnswers,
        explanation: String(item.explanation || "").trim(),
      };
    });

    return res.json({ success: true, questions: enriched });
  } catch (error: unknown) {
    console.error("Extract questions error:", error);
    const message =
      error instanceof Error ? error.message : "প্রশ্ন এক্সট্র্যাক্ট করতে সমস্যা হয়েছে।";
    return res.status(500).json({ error: message });
  }
});

// ==================== Admin Fill Complete CQ Guide-Book Answers ====================
app.post("/api/admin/fill-cq-answers", requireAdmin, async (req: AuthRequest, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "সার্ভারে GEMINI_API_KEY সেট করা নেই। Settings > Secrets প্যানেলে API Key যাচাই করুন।",
      });
    }

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    if (rawItems.length === 0) {
      return res.status(400).json({ error: "কোনো সৃজনশীল প্রশ্ন পাঠানো হয়নি।" });
    }
    const batch = rawItems.slice(0, 20) as Array<Record<string, unknown>>;

    const prompt = `নিচের প্রতিটি সৃজনশীল (CQ) প্রশ্নের জন্য বাংলাদেশের শীর্ষ গাইড বইয়ের আদর্শ মানে সম্পূর্ণ ও সমৃদ্ধ উত্তর তৈরি করো।
${CQ_GUIDE_ANSWER_RUBRIC}

বিশেষ নিয়ম:
- প্রতিটি আইটেমের "index" হুবহু অপরিবর্তিত রাখবে।
- কোনো অংশের উত্তর আগে থেকেই সমৃদ্ধ থাকলে সেটি অক্ষুণ্ণ রেখে শুধু ফাঁকা বা অতিরিক্ত সংক্ষিপ্ত অংশগুলো পূর্ণাঙ্গভাবে লিখবে।
- গণিত/বিজ্ঞানের সমীকরণ $...$ LaTeX ফরম্যাটে লিখবে।
- শুধুমাত্র বিশুদ্ধ ইউনিকোড বাংলা ব্যবহার করবে।

ইনপুট প্রশ্নসমূহ:
${JSON.stringify(
  batch.map((item, idx) => ({
    index: idx,
    className: String(item.className ?? ""),
    subject: String(item.subject ?? ""),
    chapter: String(item.chapter ?? ""),
    stem: String(item.stem ?? ""),
    cqParts: item.cqParts ?? {},
    existingAnswers: item.cqAnswers ?? {},
  })),
  null,
  2,
)}`;

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction:
        "You are an expert Bangladeshi NCTB guide-book author. Return strictly valid JSON containing full, complete guide-book answers (k, kh, g, gh) in pure Unicode Bengali for every CQ item.",
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "array",
          items: {
            type: "object",
            properties: {
              index: { type: "integer" },
              k: { type: "string" },
              kh: { type: "string" },
              g: { type: "string" },
              gh: { type: "string" },
            },
            required: ["index", "k", "kh", "g", "gh"],
          },
        },
      },
    });

    const jsonText = interaction.output_text?.trim() || "";
    if (!jsonText) {
      return res.status(422).json({ error: "AI থেকে পূর্ণাঙ্গ উত্তর পাওয়া যায়নি।" });
    }

    const parsed = JSON.parse(jsonText) as Array<{
      index: number;
      k?: string;
      kh?: string;
      g?: string;
      gh?: string;
    }>;

    return res.json({ success: true, answers: parsed });
  } catch (error: unknown) {
    console.error("Fill CQ answers error:", error);
    const message =
      error instanceof Error ? error.message : "সৃজনশীল উত্তর তৈরি করতে সমস্যা হয়েছে।";
    return res.status(500).json({ error: message });
  }
});

// ==================== Admin NCTB Auto-Seed Route (Google Search Grounded) ====================
function safeSecretEquals(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

app.post("/api/admin/auto-seed", async (req, res) => {
  try {
    // নিরাপত্তা: env-driven SEED_SECRET হেডার অথবা যাচাইকৃত ADMIN Firebase সেশন
    const configuredSecret = (process.env.SEED_SECRET || "").trim();
    const providedSecret =
      typeof req.headers["x-seed-secret"] === "string" ? req.headers["x-seed-secret"].trim() : "";
    const isCronValid =
      Boolean(configuredSecret) && safeSecretEquals(providedSecret, configuredSecret);

    if (!isCronValid) {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "অ্যাডমিন লগইন প্রয়োজন।" });
      }
      const token = authHeader.slice("Bearer ".length).trim();
      let decoded;
      try {
        decoded = await adminAuth.verifyIdToken(token);
      } catch {
        return res.status(401).json({ error: "অবৈধ বা মেয়াদোত্তীর্ণ টোকেন।" });
      }
      if (decoded.email_verified !== true) {
        return res.status(403).json({ error: "অ্যাডমিন অ্যাক্সেসের জন্য ইমেইল ভেরিফিকেশন আবশ্যক।" });
      }
      const dbUser = await getOrCreateUser(
        decoded.uid,
        decoded.email ?? "",
        typeof decoded.name === "string" ? decoded.name : "",
        true,
      );
      if (dbUser.role !== "ADMIN") {
        return res.status(403).json({ error: "শুধুমাত্র অ্যাডমিন এই টুল ব্যবহার করতে পারবেন।" });
      }
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "GEMINI_API_KEY সেট করা নেই।" });
    }

    const className = String(req.body?.className ?? "").trim();
    const subject = String(req.body?.subject ?? "").trim();
    const chapter = String(req.body?.chapter ?? "").trim();
    const shortCount = Math.min(20, Math.max(0, Number(req.body?.shortCount ?? 5) || 0));
    const cqCount = Math.min(10, Math.max(0, Number(req.body?.cqCount ?? 2) || 0));
    const mcqCount = Math.min(30, Math.max(0, Number(req.body?.mcqCount ?? 10) || 0));

    if (!className || !subject || !chapter) {
      return res.status(400).json({ error: "শ্রেণি, বিষয় ও অধ্যায় নির্বাচন করুন।" });
    }
    if (shortCount + cqCount + mcqCount === 0) {
      return res.status(400).json({ error: "কমপক্ষে ১টি প্রশ্নের সংখ্যা নির্ধারণ করুন।" });
    }

    const prompt = `
Using Bangladesh NCTB curriculum (2025-2026) via Google Search grounding, generate accurate, board-standard exam questions for:
Class: ${className}
Subject: ${subject}
Chapter: ${chapter}

Generate EXACTLY:
- ${shortCount} Short Questions (type: "SHORT")
- ${cqCount} Creative Questions (type: "CQ") with k (1 mark), kh (2 marks), g (3 marks, stem-based), gh (4 marks, stem-based analysis) AND complete guide-book answers in cqAnswers ({ k, kh, g, gh }).
${CQ_GUIDE_ANSWER_RUBRIC}
- ${mcqCount} MCQ Questions (type: "MCQ") including some বহুপদী (i., ii., iii.) questions, exactly 4 options, correctAns (integer 0-3), and a brief explanation.

Rules:
1. Write Bengali subjects in clean Unicode Bengali. For math/science formulas use LaTeX $...$.
2. Return ONLY a valid JSON array matching this structure (no prose outside the array):
[
  {
    "type": "SHORT",
    "nature": "THEORETICAL",
    "stem": "সংক্ষিপ্ত প্রশ্ন...",
    "explanation": "সংক্ষিপ্ত উত্তর..."
  },
  {
    "type": "CQ",
    "nature": "THEORETICAL",
    "stem": "সৃজনশীল উদ্দীপক...",
    "cqParts": { "k": "...", "kh": "...", "g": "...", "gh": "..." },
    "cqAnswers": { "k": "...", "kh": "...", "g": "...", "gh": "..." }
  },
  {
    "type": "MCQ",
    "nature": "MATHEMATICAL",
    "stem": "বহুনির্বাচনী প্রশ্ন...",
    "options": ["অপশন ক", "অপশন খ", "অপশন গ", "অপশন ঘ"],
    "correctAns": 1,
    "explanation": "সঠিক উত্তরের ব্যাখ্যা..."
  }
]`;

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      tools: [{ type: "google_search" }],
      store: false,
    });

    const rawText = interaction.output_text?.trim() || "";
    const jsonMatch = rawText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      return res.status(422).json({
        error: "তৈরি করা প্রশ্ন JSON ফরম্যাটে পাওয়া যায়নি। আবার চেষ্টা করুন।",
      });
    }

    const sources: Array<{ url: string; title?: string }> = [];
    const seenUrls = new Set<string>();
    for (const step of interaction.steps ?? []) {
      if (step.type === "model_output") {
        for (const block of step.content ?? []) {
          if (block.type === "text") {
            for (const ann of block.annotations ?? []) {
              if (ann.type === "url_citation" && ann.url && !seenUrls.has(ann.url)) {
                seenUrls.add(ann.url);
                sources.push({ url: ann.url, title: ann.title });
              }
            }
          }
        }
      }
    }

    const parsed = JSON.parse(jsonMatch[0]) as Array<Record<string, unknown>>;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return res.status(422).json({ error: "কোনো বৈধ প্রশ্ন তৈরি হয়নি।" });
    }

    const dbPayload = parsed
      .map((item) => {
        const rawType = String(item.type ?? "").toUpperCase();
        const type: "MCQ" | "CQ" | "SHORT" =
          rawType === "CQ" ? "CQ" : rawType === "SHORT" ? "SHORT" : "MCQ";
        const nature: "MATHEMATICAL" | "THEORETICAL" =
          String(item.nature ?? "").toUpperCase() === "MATHEMATICAL"
            ? "MATHEMATICAL"
            : "THEORETICAL";
        const stem = String(item.stem ?? "").trim();
        if (!stem) return null;

        const rawOpts = Array.isArray(item.options)
          ? item.options.slice(0, 4).map((o) => String(o ?? "").trim())
          : [];
        const options = type === "MCQ" && rawOpts.length === 4 ? rawOpts : null;
        const correctNum = Number(item.correctAns);
        const correctAns =
          type === "MCQ" && Number.isInteger(correctNum) && correctNum >= 0 && correctNum <= 3
            ? correctNum
            : type === "MCQ"
            ? 0
            : null;
        const rawCq =
          type === "CQ" && item.cqParts && typeof item.cqParts === "object"
            ? (item.cqParts as Record<string, unknown>)
            : null;
        const cqParts = rawCq
          ? {
              k: String(rawCq.k ?? "").trim(),
              kh: String(rawCq.kh ?? "").trim(),
              g: String(rawCq.g ?? "").trim(),
              gh: String(rawCq.gh ?? "").trim(),
            }
          : null;
        const cqAnswers = type === "CQ" ? normalizeCqAnswers(item.cqAnswers, item) : null;

        return {
          className,
          subject,
          chapter,
          topic: null,
          type,
          nature,
          sourceTag: "NCTB স্মার্ট সিলেবাস",
          stem,
          options,
          correctAns,
          cqParts,
          cqAnswers,
          explanation: item.explanation ? String(item.explanation).trim() : null,
        };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row));

    if (dbPayload.length === 0) {
      return res.status(422).json({ error: "কোনো বৈধ প্রশ্ন সংরক্ষণ করা যায়নি।" });
    }

    const { insertedCount, skippedCount } = await insertSeedQuestionsAvoidingDuplicates(dbPayload);

    return res.json({
      success: true,
      insertedCount,
      skippedCount,
      sources,
    });
  } catch (err: unknown) {
    const status =
      err && typeof err === "object" && "status" in err
        ? Number((err as { status?: unknown }).status)
        : 0;
    const rawMsg = err instanceof Error ? err.message : String(err);
    console.error("Auto-seed error:", rawMsg);
    const lower = rawMsg.toLowerCase();
    if (
      status === 429 ||
      lower.includes("429") ||
      lower.includes("quota") ||
      lower.includes("rate limit") ||
      lower.includes("rate exceeded") ||
      lower.includes("resource_exhausted")
    ) {
      return res.status(429).json({
        error:
          "AI ফ্রি কোটা বা রেট লিমিট সাময়িকভাবে শেষ হয়েছে। কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন অথবা কোটা আপগ্রেড করুন।",
        rateLimited: true,
      });
    }
    return res.status(500).json({
      error: "অটো-সিড সম্পন্ন করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।",
    });
  }
});

// Setup Vite or static serving
// ==================== Public Syllabus & Plans Endpoints ====================

app.get("/api/syllabus", async (_req, res) => {
  try {
    const items = await listSyllabusItems(true);
    const grouped: Record<string, Array<{ subject: string; chapters: string[] }>> = {};
    const subjMap = new Map<string, Map<string, string[]>>();

    for (const row of items) {
      if (!subjMap.has(row.className)) {
        subjMap.set(row.className, new Map());
      }
      const cls = subjMap.get(row.className)!;
      if (!cls.has(row.subject)) {
        cls.set(row.subject, []);
      }
      cls.get(row.subject)!.push(row.chapter);
    }

    for (const [clsName, subjects] of subjMap.entries()) {
      grouped[clsName] = Array.from(subjects.entries()).map(([subject, chapters]) => ({
        subject,
        chapters,
      }));
    }

    res.json({ items, grouped });
  } catch (error: unknown) {
    console.error("GET /api/syllabus failed:", error);
    res.status(500).json({ error: "সিলেবাস লোড করা যায়নি।" });
  }
});

app.get("/api/plans", async (_req, res) => {
  try {
    const plans = await listSubscriptionPlans(true);
    res.json({ plans });
  } catch (error: unknown) {
    console.error("GET /api/plans failed:", error);
    res.status(500).json({ error: "প্যাকেজ তালিকা লোড করা যায়নি।" });
  }
});

// ==================== Admin Panel CRUD Endpoints ====================

app.get("/api/admin/overview", requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const stats = await getAdminOverviewStats();
    res.json({ stats });
  } catch (error: unknown) {
    console.error("GET /api/admin/overview failed:", error);
    res.status(500).json({ error: "অ্যাডমিন সারাংশ লোড করা যায়নি।" });
  }
});

app.get("/api/admin/users", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const rows = await listAllUsers(search);
    res.json({ users: rows });
  } catch (error: unknown) {
    console.error("GET /api/admin/users failed:", error);
    res.status(500).json({ error: "ব্যবহারকারীর তালিকা লোড করা যায়নি।" });
  }
});

app.patch("/api/admin/users/:id", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ error: "অবৈধ ব্যবহারকারী আইডি।" });
    }
    const body = req.body ?? {};
    const updated = await updateUserByAdmin(userId, {
      name: typeof body.name === "string" ? body.name : undefined,
      institute: body.institute === null ? null : typeof body.institute === "string" ? body.institute : undefined,
      role:
        body.role === "ADMIN" || body.role === "TEACHER" || body.role === "STUDENT"
          ? body.role
          : undefined,
      plan: typeof body.plan === "string" ? body.plan : undefined,
      classLimit:
        body.classLimit === null
          ? null
          : typeof body.classLimit === "string"
          ? body.classLimit
          : undefined,
      approved: typeof body.approved === "boolean" ? body.approved : undefined,
      statusNote:
        body.statusNote === null
          ? null
          : typeof body.statusNote === "string"
          ? body.statusNote
          : undefined,
    });
    if (!updated) {
      return res.status(404).json({ error: "ব্যবহারকারী পাওয়া যায়নি।" });
    }
    res.json({ user: updated });
  } catch (error: unknown) {
    console.error("PATCH /api/admin/users/:id failed:", error);
    res.status(500).json({ error: "প্রোফাইল আপডেট করা যায়নি।" });
  }
});

app.get("/api/admin/syllabus", requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const items = await listSyllabusItems(false);
    res.json({ items });
  } catch (error: unknown) {
    console.error("GET /api/admin/syllabus failed:", error);
    res.status(500).json({ error: "সিলেবাস লোড করা যায়নি।" });
  }
});

app.post("/api/admin/syllabus", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const className = typeof req.body?.className === "string" ? req.body.className.trim() : "";
    const subject = typeof req.body?.subject === "string" ? req.body.subject.trim() : "";
    const chapter = typeof req.body?.chapter === "string" ? req.body.chapter.trim() : "";
    if (!className || !subject || !chapter) {
      return res.status(400).json({ error: "শ্রেণি, বিষয় ও অধ্যায়ের নাম আবশ্যক।" });
    }
    const item = await createSyllabusItem({
      className,
      subject,
      chapter,
      sortOrder: typeof req.body?.sortOrder === "number" ? req.body.sortOrder : 0,
      isActive: req.body?.isActive !== false,
    });
    res.status(201).json({ item });
  } catch (error: unknown) {
    console.error("POST /api/admin/syllabus failed:", error);
    res.status(500).json({ error: "নতুন অধ্যায় যুক্ত করা যায়নি।" });
  }
});

app.put("/api/admin/syllabus/bulk-rename", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const scope = req.body?.scope === "class" ? "class" : req.body?.scope === "subject" ? "subject" : null;
    const className = typeof req.body?.className === "string" ? req.body.className.trim() : "";
    const oldValue = typeof req.body?.oldValue === "string" ? req.body.oldValue.trim() : "";
    const newValue = typeof req.body?.newValue === "string" ? req.body.newValue.trim() : "";
    if (!scope || !oldValue || !newValue || (scope === "subject" && !className)) {
      return res.status(400).json({ error: "অবৈধ রিনেম অনুরোধ।" });
    }
    const updatedCount = await bulkRenameSyllabus({ scope, className, oldValue, newValue });
    res.json({ success: true, updatedCount });
  } catch (error: unknown) {
    console.error("PUT /api/admin/syllabus/bulk-rename failed:", error);
    res.status(500).json({ error: "নাম পরিবর্তন করা যায়নি।" });
  }
});

app.delete("/api/admin/syllabus/bulk-delete", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const scope = req.body?.scope === "class" ? "class" : req.body?.scope === "subject" ? "subject" : null;
    const className = typeof req.body?.className === "string" ? req.body.className.trim() : "";
    const subject = typeof req.body?.subject === "string" ? req.body.subject.trim() : "";
    if (!scope || !className || (scope === "subject" && !subject)) {
      return res.status(400).json({ error: "অবৈধ ডিলিট অনুরোধ।" });
    }
    const deletedCount = await bulkDeleteSyllabus({ scope, className, subject });
    res.json({ success: true, deletedCount });
  } catch (error: unknown) {
    console.error("DELETE /api/admin/syllabus/bulk-delete failed:", error);
    res.status(500).json({ error: "মুছে ফেলা যায়নি।" });
  }
});

app.put("/api/admin/syllabus/:id", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "অবৈধ আইডি।" });
    }
    const item = await updateSyllabusItem(id, {
      className: typeof req.body?.className === "string" ? req.body.className : undefined,
      subject: typeof req.body?.subject === "string" ? req.body.subject : undefined,
      chapter: typeof req.body?.chapter === "string" ? req.body.chapter : undefined,
      sortOrder: typeof req.body?.sortOrder === "number" ? req.body.sortOrder : undefined,
      isActive: typeof req.body?.isActive === "boolean" ? req.body.isActive : undefined,
    });
    if (!item) {
      return res.status(404).json({ error: "আইটেম পাওয়া যায়নি।" });
    }
    res.json({ item });
  } catch (error: unknown) {
    console.error("PUT /api/admin/syllabus/:id failed:", error);
    res.status(500).json({ error: "সিলেবাস আপডেট করা যায়নি।" });
  }
});

app.delete("/api/admin/syllabus/:id", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "অবৈধ আইডি।" });
    }
    const ok = await deleteSyllabusItem(id);
    if (!ok) {
      return res.status(404).json({ error: "আইটেম পাওয়া যায়নি।" });
    }
    res.json({ success: true });
  } catch (error: unknown) {
    console.error("DELETE /api/admin/syllabus/:id failed:", error);
    res.status(500).json({ error: "সিলেবাস মুছে ফেলা যায়নি।" });
  }
});

app.get("/api/admin/plans", requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const plans = await listSubscriptionPlans(false);
    res.json({ plans });
  } catch (error: unknown) {
    console.error("GET /api/admin/plans failed:", error);
    res.status(500).json({ error: "প্যাকেজ লোড করা যায়নি।" });
  }
});

app.post("/api/admin/plans", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = typeof req.body?.id === "string" ? req.body.id.trim() : "";
    const nameBn = typeof req.body?.nameBn === "string" ? req.body.nameBn.trim() : "";
    if (!id || !nameBn) {
      return res.status(400).json({ error: "প্যাকেজ আইডি ও নাম আবশ্যক।" });
    }
    const plan = await upsertSubscriptionPlan({
      id,
      nameBn,
      description: typeof req.body?.description === "string" ? req.body.description : "",
      priceBdt: Number(req.body?.priceBdt) || 0,
      periodLabel: typeof req.body?.periodLabel === "string" ? req.body.periodLabel : "প্রতি মাস",
      durationDays: Number(req.body?.durationDays) || 30,
      classLimit: typeof req.body?.classLimit === "string" ? req.body.classLimit : "সকল শ্রেণি",
      isEnabled: req.body?.isEnabled !== false,
      features: Array.isArray(req.body?.features) ? req.body.features : [],
      permissions: req.body?.permissions,
      sortOrder: typeof req.body?.sortOrder === "number" ? req.body.sortOrder : 10,
    });
    res.status(201).json({ plan });
  } catch (error: unknown) {
    console.error("POST /api/admin/plans failed:", error);
    res.status(500).json({ error: "প্যাকেজ সংরক্ষণ করা যায়নি।" });
  }
});

app.put("/api/admin/plans/:id", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id || "").trim();
    const nameBn = typeof req.body?.nameBn === "string" ? req.body.nameBn.trim() : "";
    if (!id || !nameBn) {
      return res.status(400).json({ error: "প্যাকেজ আইডি ও নাম আবশ্যক।" });
    }
    const plan = await upsertSubscriptionPlan({
      id,
      nameBn,
      description: typeof req.body?.description === "string" ? req.body.description : "",
      priceBdt: Number(req.body?.priceBdt) || 0,
      periodLabel: typeof req.body?.periodLabel === "string" ? req.body.periodLabel : "প্রতি মাস",
      durationDays: Number(req.body?.durationDays) || 30,
      classLimit: typeof req.body?.classLimit === "string" ? req.body.classLimit : "সকল শ্রেণি",
      isEnabled: req.body?.isEnabled !== false,
      features: Array.isArray(req.body?.features) ? req.body.features : [],
      permissions: req.body?.permissions,
      sortOrder: typeof req.body?.sortOrder === "number" ? req.body.sortOrder : 10,
    });
    res.json({ plan });
  } catch (error: unknown) {
    console.error("PUT /api/admin/plans/:id failed:", error);
    res.status(500).json({ error: "প্যাকেজ আপডেট করা যায়নি।" });
  }
});

app.delete("/api/admin/plans/:id", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id || "").trim().toLowerCase();
    if (!id || ["free", "monthly", "annual", "school"].includes(id)) {
      return res.status(400).json({ error: "ডিফল্ট প্যাকেজ মুছে ফেলা যাবে না; প্রয়োজনে অফ করে রাখুন।" });
    }
    const ok = await deleteSubscriptionPlan(id);
    if (!ok) {
      return res.status(404).json({ error: "প্যাকেজ পাওয়া যায়নি।" });
    }
    res.json({ success: true });
  } catch (error: unknown) {
    console.error("DELETE /api/admin/plans/:id failed:", error);
    res.status(500).json({ error: "প্যাকেজ মুছে ফেলা যায়নি।" });
  }
});

// ==================== AI Support Chatbot & Predefined FAQ Endpoints ====================

app.get("/api/support/faqs", async (_req, res) => {
  try {
    const faqs = await listSupportFaqs(true);
    res.json({ faqs });
  } catch (error: unknown) {
    console.error("GET /api/support/faqs failed:", error);
    res.status(500).json({ error: "প্রশ্নোত্তর তালিকা লোড করা যায়নি।" });
  }
});

app.post("/api/support/chat", async (req, res) => {
  try {
    const rawMessage = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!rawMessage) {
      return res.status(400).json({ error: "অনুগ্রহ করে আপনার প্রশ্ন লিখুন।" });
    }
    const message = rawMessage.slice(0, 800);

    const faqs = await listSupportFaqs(true);
    const normalizedMsg = message.toLowerCase().replace(/[?।!.,\s]+/g, " ").trim();

    // নির্দিষ্ট প্রশ্নোত্তরের সাথে সরাসরি মিল থাকলে তাৎক্ষণিক সঠিক উত্তর
    const exactMatch = faqs.find((f) => {
      const nq = f.question.toLowerCase().replace(/[?।!.,\s]+/g, " ").trim();
      return nq === normalizedMsg;
    });
    if (exactMatch) {
      return res.json({
        reply: exactMatch.answer,
        matchedFaqId: exactMatch.id,
        source: "faq",
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "AI সাপোর্ট সেবা বর্তমানে অনুপলব্ধ। অনুগ্রহ করে উপরের নির্দিষ্ট প্রশ্নগুলো নির্বাচন করুন অথবা ০১৪০০ ১০৯৩১০ নম্বরে যোগাযোগ করুন।",
      });
    }

    const faqContext = faqs
      .map((f, i) => `${i + 1}. [${f.category}] প্রশ্ন: ${f.question}\n   উত্তর: ${f.answer}`)
      .join("\n\n");

    const systemInstruction = `তুমি "ইশকুল ২৪/৭ AI সহায়ক" (Ishkool AI Support Assistant)।
বাংলাদেশের শিক্ষক ও শিক্ষাপ্রতিষ্ঠানের প্রশ্নপত্র তৈরি, প্রিন্ট/PDF, OMR, অনলাইন পরীক্ষা, প্যাকেজ ও অ্যাকাউন্ট সংক্রান্ত প্রশ্নের সংক্ষিপ্ত, স্পষ্ট ও আন্তরিক বাংলা উত্তর দাও।

নিচের নির্ধারিত প্রশ্নোত্তর (Knowledge Base) হলো তোমার প্রধান ও বিশ্বস্ত তথ্যসূত্র:
${faqContext}

যোগাযোগের তথ্য:
- ফোন হেল্পলাইন: ০১৪০০ ১০৯৩১০ (শনি–বৃহস্পতি, সকাল ৯:০০টা – রাত ৯:০০টা)
- ইমেইল: ishkooladmin@gmail.com (৩–৪ ঘণ্টার মধ্যে উত্তর)

নিয়মাবলি:
১. সর্বদা সহজ ও প্রমিত বাংলায় ২–৪ বাক্যে সরাসরি উত্তর দাও।
২. নির্ধারিত প্রশ্নোত্তরে উত্তর থাকলে সেটিই অনুসরণ করো, বানিয়ে কোনো মূল্য, অফার বা নীতি বলবে না।
৩. কোনো জটিল টেকনিক্যাল, পেমেন্ট বা অ্যাকাউন্ট অনুমোদন সমস্যার ক্ষেত্রে সরাসরি ০১৪০০ ১০৯৩১০ নম্বরে কল অথবা ishkooladmin@gmail.com এ ইমেইল করতে বলো।`;

    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
    const inputTurns: Array<
      | { type: "user_input"; content: Array<{ type: "text"; text: string }> }
      | { type: "model_output"; content: Array<{ type: "text"; text: string }> }
    > = [];

    for (const h of history) {
      if (!h || typeof h !== "object") continue;
      const text = typeof h.text === "string" ? h.text.trim().slice(0, 800) : "";
      if (!text) continue;
      if (h.role === "user") {
        inputTurns.push({ type: "user_input", content: [{ type: "text", text }] });
      } else if (h.role === "assistant") {
        inputTurns.push({ type: "model_output", content: [{ type: "text", text }] });
      }
    }
    inputTurns.push({ type: "user_input", content: [{ type: "text", text: message }] });

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: inputTurns,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: "minimal",
        max_output_tokens: 400,
      },
      store: false,
    });

    const reply = (interaction.output_text ?? "").trim();
    if (!reply) {
      return res.status(502).json({
        error: "AI থেকে উত্তর পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
      });
    }

    res.json({ reply, source: "ai" });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("POST /api/support/chat failed:", msg);
    res.status(500).json({
      error: "AI চ্যাটবট থেকে উত্তর আনতে সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন অথবা ০১৪০০ ১০৯৩১০ নম্বরে যোগাযোগ করুন।",
    });
  }
});

app.get("/api/admin/support-faqs", requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const faqs = await listSupportFaqs(false);
    res.json({ faqs });
  } catch (error: unknown) {
    console.error("GET /api/admin/support-faqs failed:", error);
    res.status(500).json({ error: "চ্যাটবট প্রশ্নোত্তর লোড করা যায়নি।" });
  }
});

app.post("/api/admin/support-faqs", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
    const answer = typeof req.body?.answer === "string" ? req.body.answer.trim() : "";
    if (!question || !answer) {
      return res.status(400).json({ error: "প্রশ্ন ও উত্তর দুটিই আবশ্যক।" });
    }
    const faq = await createSupportFaq({
      category: typeof req.body?.category === "string" ? req.body.category : "সাধারণ",
      question,
      answer,
      sortOrder: typeof req.body?.sortOrder === "number" ? req.body.sortOrder : 50,
      isActive: req.body?.isActive !== false,
    });
    res.status(201).json({ faq });
  } catch (error: unknown) {
    console.error("POST /api/admin/support-faqs failed:", error);
    res.status(500).json({ error: "প্রশ্নোত্তর যুক্ত করা যায়নি।" });
  }
});

app.put("/api/admin/support-faqs/:id", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "অবৈধ আইডি।" });
    }
    const faq = await updateSupportFaq(id, {
      category: typeof req.body?.category === "string" ? req.body.category : undefined,
      question: typeof req.body?.question === "string" ? req.body.question : undefined,
      answer: typeof req.body?.answer === "string" ? req.body.answer : undefined,
      sortOrder: typeof req.body?.sortOrder === "number" ? req.body.sortOrder : undefined,
      isActive: typeof req.body?.isActive === "boolean" ? req.body.isActive : undefined,
    });
    if (!faq) {
      return res.status(404).json({ error: "প্রশ্নোত্তর পাওয়া যায়নি।" });
    }
    res.json({ faq });
  } catch (error: unknown) {
    console.error("PUT /api/admin/support-faqs/:id failed:", error);
    res.status(500).json({ error: "প্রশ্নোত্তর আপডেট করা যায়নি।" });
  }
});

app.delete("/api/admin/support-faqs/:id", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "অবৈধ আইডি।" });
    }
    const ok = await deleteSupportFaq(id);
    if (!ok) {
      return res.status(404).json({ error: "প্রশ্নোত্তর পাওয়া যায়নি।" });
    }
    res.json({ success: true });
  } catch (error: unknown) {
    console.error("DELETE /api/admin/support-faqs/:id failed:", error);
    res.status(500).json({ error: "প্রশ্নোত্তর মুছে ফেলা যায়নি।" });
  }
});

// ==================== Billing, Offers, Promos & Payment Verification ====================

function isUniqueConstraintError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; cause?: { code?: string } };
  return err.code === "23505" || err.cause?.code === "23505";
}

// Public: Active offer banners for homepage & teacher dashboard
app.get("/api/offers/active", async (_req, res) => {
  try {
    await seedBillingIfEmpty();
    const activeOffers = await listOffers(true);
    res.json({ success: true, offers: activeOffers });
  } catch (error) {
    console.error("GET /api/offers/active failed:", error);
    res.status(500).json({ error: "অফার লোড করা যায়নি।" });
  }
});

// Public: List currently usable promo codes (without internal metrics)
app.get("/api/promo/active", async (_req, res) => {
  try {
    await seedBillingIfEmpty();
    const promos = await listPublicActivePromos();
    res.json({ success: true, promos });
  } catch (error) {
    console.error("GET /api/promo/active failed:", error);
    res.status(500).json({ error: "প্রমো তালিকা লোড করা যায়নি।" });
  }
});

// Public: Validate promo code & compute discounted amount
app.post("/api/promo/validate", async (req, res) => {
  try {
    const rawCode = typeof req.body?.code === "string" ? req.body.code.trim() : "";
    const baseAmount = Number(req.body?.baseAmount ?? req.body?.amount ?? 0);
    if (!rawCode) {
      return res.status(400).json({ valid: false, error: "প্রমো কোড লিখুন।" });
    }
    if (!Number.isFinite(baseAmount) || baseAmount < 0) {
      return res.status(400).json({ valid: false, error: "অবৈধ মূল্য।" });
    }
    await seedBillingIfEmpty();
    const result = await validatePromoCode(rawCode, baseAmount);
    if (!result.valid) {
      return res.status(400).json(result);
    }
    res.json(result);
  } catch (error) {
    console.error("POST /api/promo/validate failed:", error);
    res.status(500).json({ valid: false, error: "প্রমো কোড যাচাই করা যায়নি।" });
  }
});

// Authenticated teacher: View own manual TrxID payment requests
app.get("/api/payment-requests/mine", requireAuth, async (req: AuthRequest, res) => {
  try {
    const decoded = req.user!;
    const dbUser = await getOrCreateUser(
      decoded.uid,
      decoded.email ?? "",
      typeof decoded.name === "string" ? decoded.name : "",
      decoded.email_verified === true,
    );
    const items = await listPaymentRequestsForUser(dbUser?.id ?? null, decoded.email ?? dbUser?.email ?? "");
    res.json({ success: true, requests: items });
  } catch (error) {
    console.error("GET /api/payment-requests/mine failed:", error);
    res.status(500).json({ error: "পেমেন্ট রিকোয়েস্ট ইতিহাস লোড করা যায়নি।" });
  }
});

// Authenticated teacher: Submit manual bKash/Nagad/Rocket payment TrxID request
app.post("/api/payment-requests", requireAuth, async (req: AuthRequest, res) => {
  try {
    const decoded = req.user!;
    const dbUser = await getOrCreateUser(
      decoded.uid,
      decoded.email ?? "",
      typeof decoded.name === "string" ? decoded.name : "",
      decoded.email_verified === true,
    );

    const packageName = typeof req.body?.packageName === "string" ? req.body.packageName.trim().toUpperCase() : "";
    const method = typeof req.body?.method === "string" ? req.body.method.trim() : "";
    const senderPhone = typeof req.body?.senderPhone === "string" ? req.body.senderPhone.trim() : "";
    const trxId = typeof req.body?.trxId === "string" ? req.body.trxId.trim().toUpperCase() : "";
    const instituteName =
      typeof req.body?.instituteName === "string" && req.body.instituteName.trim()
        ? req.body.instituteName.trim()
        : dbUser?.institute || dbUser?.name || decoded.email || "";
    const rawAmount = Number(req.body?.amount);
    const rawBaseAmount = req.body?.baseAmount !== undefined ? Number(req.body.baseAmount) : null;
    const durationDays = Number(req.body?.durationDays ?? 365);
    const rawPromo = typeof req.body?.promoCode === "string" ? req.body.promoCode.trim().toUpperCase() : "";

    if (!["STARTER", "PRO", "INSTITUTE"].includes(packageName)) {
      return res.status(400).json({ error: "সঠিক প্যাকেজ নির্বাচন করুন (STARTER/PRO/INSTITUTE)।" });
    }
    if (!["bKash", "Nagad", "Rocket", "SSLCommerz", "বিকাশ", "নগদ", "রকেট"].includes(method)) {
      return res.status(400).json({ error: "সঠিক পেমেন্ট মাধ্যম নির্বাচন করুন।" });
    }
    if (!senderPhone || !/^[0-9+\s-]{8,20}$/.test(senderPhone)) {
      return res.status(400).json({ error: "সঠিক প্রেরক মোবাইল নম্বর দিন।" });
    }
    if (!trxId || !/^[A-Z0-9-]{4,40}$/.test(trxId)) {
      return res.status(400).json({ error: "সঠিক TrxID প্রদান করুন (শুধু ইংরেজি অক্ষর ও সংখ্যা)।" });
    }
    if (!Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 1000000) {
      return res.status(400).json({ error: "সঠিক পেমেন্ট পরিমাণ দিন।" });
    }
    if (!Number.isInteger(durationDays) || durationDays <= 0 || durationDays > 3650) {
      return res.status(400).json({ error: "সঠিক মেয়াদ (দিন) নির্বাচন করুন।" });
    }

    // Recompute promo discount server-side whenever a promo code is used
    let validatedPromo: string | null = null;
    let finalAmount = Math.round(rawAmount);
    if (rawPromo) {
      const baseForPromo = rawBaseAmount !== null && Number.isFinite(rawBaseAmount) && rawBaseAmount > 0 ? rawBaseAmount : rawAmount;
      const check = await validatePromoCode(rawPromo, baseForPromo);
      if (!check.valid) {
        return res.status(400).json({ error: check.error });
      }
      validatedPromo = check.promo.code;
      if (rawBaseAmount !== null && Number.isFinite(rawBaseAmount) && rawBaseAmount > 0) {
        finalAmount = check.finalAmount;
      }
    }

    const requestRow = await createPaymentRequest({
      userId: dbUser?.id ?? null,
      instituteName,
      teacherEmail: decoded.email ?? dbUser?.email ?? "",
      packageName,
      durationDays,
      amount: finalAmount,
      method,
      senderPhone,
      trxId,
      promoCode: validatedPromo,
    });

    res.status(201).json({
      success: true,
      id: requestRow.id,
      payment: requestRow,
      message: "আপনার পেমেন্ট তথ্য জমা হয়েছে! অ্যাডমিন যাচাই করার সাথে সাথে প্যাকেজ চালু হবে।",
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return res.status(409).json({ error: "এই TrxID দিয়ে ইতোমধ্যে একটি রিকোয়েস্ট জমা আছে।" });
    }
    console.error("POST /api/payment-requests failed:", error);
    res.status(500).json({ error: "পেমেন্ট রিকোয়েস্ট জমা দেওয়া যায়নি।" });
  }
});

// Admin-only: Fetch full billing, offers, promos, payment requests, users, and audit logs
app.get("/api/admin/billing", requireAdmin, async (_req: AuthRequest, res) => {
  try {
    await seedBillingIfEmpty();
    const [allOffers, allPromos, allPayments, allUsers, logs] = await Promise.all([
      listOffers(false),
      listPromoCodes(),
      listPaymentRequests(),
      listAllUsers(),
      listAdminAuditLogs(60),
    ]);

    res.json({
      success: true,
      offers: allOffers,
      promos: allPromos,
      payments: allPayments,
      users: allUsers,
      auditLogs: logs,
    });
  } catch (error) {
    console.error("GET /api/admin/billing failed:", error);
    res.status(500).json({ error: "অ্যাডমিন বিলিং ডেটা লোড করা যায়নি।" });
  }
});

// Admin-only: Mutate offers, promos, payment verification, manual packages, and OMR tokens
app.post("/api/admin/billing", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const adminEmail = req.user?.email ?? "admin";
    const action = typeof req.body?.action === "string" ? req.body.action : "";

    switch (action) {
      case "CREATE_OFFER": {
        const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
        const badgeText = typeof req.body?.badgeText === "string" ? req.body.badgeText.trim() : "";
        const bannerColor = typeof req.body?.bannerColor === "string" ? req.body.bannerColor : "amber";
        if (!title || !badgeText) {
          return res.status(400).json({ error: "অফারের শিরোনাম ও ব্যাজ টেক্সট লিখুন।" });
        }
        const offer = await createOffer({ title, badgeText, bannerColor, isActive: true }, adminEmail);
        return res.status(201).json({ success: true, offer });
      }

      case "TOGGLE_OFFER": {
        const id = typeof req.body?.id === "string" ? req.body.id.trim() : "";
        if (!id) return res.status(400).json({ error: "অবৈধ অফার আইডি।" });
        const offer = await toggleOffer(id, adminEmail);
        if (!offer) return res.status(404).json({ error: "অফার পাওয়া যায়নি।" });
        return res.json({ success: true, offer });
      }

      case "DELETE_OFFER": {
        const id = typeof req.body?.id === "string" ? req.body.id.trim() : "";
        if (!id) return res.status(400).json({ error: "অবৈধ অফার আইডি।" });
        const ok = await deleteOffer(id, adminEmail);
        if (!ok) return res.status(404).json({ error: "অফার পাওয়া যায়নি।" });
        return res.json({ success: true });
      }

      case "CREATE_PROMO": {
        const rawCode = typeof req.body?.code === "string" ? req.body.code.trim().toUpperCase() : "";
        const discountType = req.body?.discountType === "FIXED" ? "FIXED" : req.body?.discountType === "PERCENT" ? "PERCENT" : null;
        const discountVal = Number(req.body?.discountVal);
        const maxUses = Number(req.body?.maxUses ?? 100);
        const rawExpiry = typeof req.body?.expiresAt === "string" && req.body.expiresAt.trim() ? req.body.expiresAt.trim() : null;

        if (!rawCode || !/^[A-Z0-9_-]{3,32}$/.test(rawCode)) {
          return res.status(400).json({ error: "প্রমো কোড ৩–৩২ অক্ষরের ইংরেজি বর্ণ/সংখ্যা হতে হবে।" });
        }
        if (!discountType) {
          return res.status(400).json({ error: "সঠিক ছাড়ের ধরন নির্বাচন করুন (PERCENT/FIXED)।" });
        }
        if (!Number.isFinite(discountVal) || discountVal <= 0) {
          return res.status(400).json({ error: "ছাড়ের মান ০-এর বেশি হতে হবে।" });
        }
        if (discountType === "PERCENT" && discountVal > 100) {
          return res.status(400).json({ error: "শতকরা ছাড় ১০০%-এর বেশি হতে পারবে না।" });
        }
        if (!Number.isInteger(maxUses) || maxUses <= 0 || maxUses > 100000) {
          return res.status(400).json({ error: "ব্যবহারের সীমা একটি সঠিক ধনাত্মক সংখ্যা হতে হবে।" });
        }

        let expiresAt: Date | null = null;
        if (rawExpiry) {
          const parsed = new Date(rawExpiry);
          if (Number.isNaN(parsed.getTime())) {
            return res.status(400).json({ error: "সঠিক মেয়াদের তারিখ নির্বাচন করুন।" });
          }
          expiresAt = parsed;
        }

        const promo = await createPromoCode(
          { code: rawCode, discountType, discountVal, maxUses, expiresAt, isActive: true },
          adminEmail,
        );
        return res.status(201).json({ success: true, promo });
      }

      case "TOGGLE_PROMO": {
        const id = typeof req.body?.id === "string" ? req.body.id.trim() : "";
        if (!id) return res.status(400).json({ error: "অবৈধ প্রমো আইডি।" });
        const promo = await togglePromoCode(id, adminEmail);
        if (!promo) return res.status(404).json({ error: "প্রমো কোড পাওয়া যায়নি।" });
        return res.json({ success: true, promo });
      }

      case "DELETE_PROMO": {
        const id = typeof req.body?.id === "string" ? req.body.id.trim() : "";
        if (!id) return res.status(400).json({ error: "অবৈধ প্রমো আইডি।" });
        const ok = await deletePromoCode(id, adminEmail);
        if (!ok) return res.status(404).json({ error: "প্রমো কোড পাওয়া যায়নি।" });
        return res.json({ success: true });
      }

      case "VERIFY_PAYMENT": {
        const paymentId = typeof req.body?.paymentId === "string" ? req.body.paymentId.trim() : "";
        const approve = req.body?.approve === true;
        const note = typeof req.body?.note === "string" ? req.body.note : null;
        if (!paymentId) return res.status(400).json({ error: "অবৈধ পেমেন্ট আইডি।" });

        const result = await verifyPaymentRequest(paymentId, approve, note, adminEmail);
        if (!result.ok) {
          return res.status(result.code).json({ error: result.error });
        }
        return res.json({ success: true, payment: result.payment });
      }

      case "SET_USER_PACKAGE": {
        const userId = Number(req.body?.userId);
        const plan = typeof req.body?.plan === "string" ? req.body.plan.trim() : "free";
        const durationDays = Number(req.body?.durationDays ?? 30);
        const approved = typeof req.body?.approved === "boolean" ? req.body.approved : true;
        if (!Number.isInteger(userId) || userId <= 0) {
          return res.status(400).json({ error: "অবৈধ ব্যবহারকারী আইডি।" });
        }
        if (!Number.isFinite(durationDays) || durationDays <= 0 || durationDays > 3650) {
          return res.status(400).json({ error: "সঠিক মেয়াদ (দিন) নির্বাচন করুন।" });
        }
        const user = await setUserPackageByAdmin(userId, plan, durationDays, approved, adminEmail);
        if (!user) return res.status(404).json({ error: "ব্যবহারকারী পাওয়া যায়নি।" });
        return res.json({ success: true, user });
      }

      case "ADJUST_OMR_TOKENS": {
        const userId = Number(req.body?.userId);
        const delta = Number(req.body?.delta);
        if (!Number.isInteger(userId) || userId <= 0) {
          return res.status(400).json({ error: "অবৈধ ব্যবহারকারী আইডি।" });
        }
        if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100000) {
          return res.status(400).json({ error: "সঠিক টোকেন পরিমাণ দিন।" });
        }
        const user = await adjustUserOmrTokens(userId, delta, adminEmail);
        if (!user) return res.status(404).json({ error: "ব্যবহারকারী পাওয়া যায়নি।" });
        return res.json({ success: true, user });
      }

      default:
        return res.status(400).json({ error: "অবৈধ অ্যাকশন।" });
    }
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return res.status(409).json({ error: "এই কোড বা তথ্য ইতিমধ্যে সংরক্ষিত রয়েছে।" });
    }
    console.error("POST /api/admin/billing failed:", error);
    res.status(500).json({ error: "অ্যাডমিন অনুরোধ সম্পন্ন করা যায়নি।" });
  }
});

const ALLOWED_BACKUP_SECTIONS = new Set<BackupSection>([
  "users",
  "subjects",
  "questions",
  "billing",
  "full",
]);

// Admin-only: Download JSON backup snapshot by section or full site
app.get("/api/admin/backup", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const rawType = typeof req.query.type === "string" ? req.query.type.trim().toLowerCase() : "full";
    if (!ALLOWED_BACKUP_SECTIONS.has(rawType as BackupSection)) {
      return res.status(400).json({ error: "অবৈধ ব্যাকআপ সেকশন।" });
    }
    const section = rawType as BackupSection;
    const adminEmail = req.user?.email || "admin";
    const payload = await exportBackupData(section, adminEmail);
    const dateTag = new Date().toISOString().slice(0, 10);

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="ishkool-${section}-backup-${dateTag}.json"`,
    );
    return res.status(200).send(JSON.stringify(payload, null, 2));
  } catch (error) {
    console.error("GET /api/admin/backup failed:", error);
    return res.status(500).json({ error: "ব্যাকআপ তৈরি করা যায়নি।" });
  }
});

// Admin-only: Safely restore/import JSON backup snapshot by section or full site
app.post(
  "/api/admin/restore",
  requireAdmin,
  restoreJsonParser,
  async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const rawSection = typeof body.section === "string" ? body.section.trim().toLowerCase() : "";
      if (!ALLOWED_BACKUP_SECTIONS.has(rawSection as BackupSection)) {
        return res.status(400).json({ error: "অবৈধ ইমপোর্ট সেকশন।" });
      }
      if (!body.payload || typeof body.payload !== "object" || Array.isArray(body.payload)) {
        return res.status(400).json({ error: "ব্যাকআপ ফাইলের JSON ফরম্যাট সঠিক নয়।" });
      }
      const section = rawSection as BackupSection;
      const adminEmail = req.user?.email || "admin";
      const adminUid = req.user?.uid || "";

      const summary = await restoreBackupData(
        section,
        body.payload as Record<string, unknown>,
        adminEmail,
        adminUid,
      );

      return res.json({
        success: true,
        summary,
        message: "ডেটা সফলভাবে ইমপোর্ট / রিস্টোর সম্পন্ন হয়েছে!",
      });
    } catch (error) {
      console.error("POST /api/admin/restore failed:", error);
      return res.status(500).json({ error: "ইমপোর্ট সম্পন্ন করা যায়নি।" });
    }
  },
);

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // SPA routing
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
