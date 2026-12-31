import crypto from 'crypto';
import { and, asc, count, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  adminAuditLogs,
  batches,
  offers,
  onlineExams,
  paymentRequests,
  payments,
  promoCodes,
  questions,
  questionSets,
  subjectCatalog,
  submissions,
  subscriptionPlans,
  supportFaqs,
  syllabusItems,
  users,
  type CqAnswers,
  type CqParts,
  type PlanPermissions,
} from './schema.ts';
import { SAMPLE_QUESTIONS } from '../data/sampleQuestions.ts';
import { NCTB_SYLLABUS_6_TO_10 } from '../data/nctbSyllabus.ts';
import { CURRICULUM_3_TO_12 } from '../data/curriculum3To12.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database error (${context}):`, error);
  throw new Error('Database query failed. Please try again later.', { cause: error });
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function isAdminEmail(email: string): boolean {
  const configured = (process.env.ADMIN_EMAIL ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (configured.length === 0) return false;
  return configured.includes(email.trim().toLowerCase());
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  name?: string,
  emailVerified = false,
) {
  try {
    const safeName = (name ?? '').trim();
    const safeEmail = email.trim();
    const grantAdmin = emailVerified && isAdminEmail(safeEmail);
    const [row] = await db
      .insert(users)
      .values({
        uid,
        email: safeEmail,
        name: safeName,
        role: grantAdmin ? 'ADMIN' : 'TEACHER',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: safeEmail,
          ...(safeName ? { name: safeName } : {}),
          ...(grantAdmin ? { role: 'ADMIN' as const } : {}),
        },
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('getOrCreateUser', error);
  }
}

export async function updateUserProfile(
  uid: string,
  email: string,
  name?: string,
  institute?: string,
  emailVerified = false,
) {
  try {
    const safeName = (name ?? '').trim();
    const safeInstitute = (institute ?? '').trim();
    const safeEmail = email.trim();
    const grantAdmin = emailVerified && isAdminEmail(safeEmail);
    const [row] = await db
      .insert(users)
      .values({
        uid,
        email: safeEmail,
        name: safeName,
        institute: safeInstitute || null,
        role: grantAdmin ? 'ADMIN' : 'TEACHER',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: safeEmail,
          ...(safeName ? { name: safeName } : {}),
          ...(safeInstitute ? { institute: safeInstitute } : {}),
          ...(grantAdmin ? { role: 'ADMIN' as const } : {}),
        },
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('updateUserProfile', error);
  }
}

export async function bulkInsertQuestions(rows: CreateQuestionInput[]) {
  try {
    const CHUNK_SIZE = 500;
    let totalInserted = 0;

    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, i + CHUNK_SIZE).map((input) => ({
        id: generateId('q'),
        className: input.className,
        subject: input.subject,
        chapter: input.chapter,
        topic: input.topic ?? null,
        type: input.type,
        nature: input.nature,
        sourceTag: input.sourceTag ?? null,
        stem: input.stem,
        options: input.options ?? null,
        correctAns: typeof input.correctAns === 'number' ? input.correctAns : null,
        cqParts: input.cqParts ?? null,
        cqAnswers: input.cqAnswers ?? null,
        explanation: input.explanation ?? null,
      }));
      const inserted = await db
        .insert(questions)
        .values(chunk)
        .onConflictDoNothing({ target: questions.id })
        .returning({ id: questions.id });
      totalInserted += inserted.length;
    }

    return totalInserted;
  } catch (error) {
    wrapDbError('bulkInsertQuestions', error);
  }
}

export async function seedSampleQuestionsIfMissing() {
  try {
    for (const q of SAMPLE_QUESTIONS) {
      await db
        .insert(questions)
        .values({
          id: q.id,
          className: q.className,
          subject: q.subject,
          chapter: q.chapter,
          topic: null,
          type: q.type,
          nature: q.nature === 'গাণিতিক' ? 'MATHEMATICAL' : 'THEORETICAL',
          sourceTag: q.sourceTag,
          stem: q.stem,
          options: q.options ?? null,
          correctAns: typeof q.correctIndex === 'number' ? q.correctIndex : null,
          cqParts: q.cqParts ?? null,
          cqAnswers: q.cqAnswers ?? null,
          explanation: q.explanation ?? null,
        })
        .onConflictDoNothing({ target: questions.id });
    }
  } catch (error) {
    wrapDbError('seedSampleQuestionsIfMissing', error);
  }
}

export interface QuestionFilters {
  search?: string;
  className?: string;
  subject?: string;
  chapter?: string;
  type?: 'MCQ' | 'CQ' | 'SHORT';
  nature?: 'THEORETICAL' | 'MATHEMATICAL';
  sourceTag?: string;
}

export async function listQuestions(filters: QuestionFilters = {}) {
  try {
    const conditions = [];

    if (filters.className && filters.className !== 'All') {
      conditions.push(eq(questions.className, filters.className));
    }
    if (filters.subject && filters.subject !== 'All') {
      conditions.push(eq(questions.subject, filters.subject));
    }
    if (filters.chapter && filters.chapter !== 'All') {
      conditions.push(ilike(questions.chapter, `%${filters.chapter}%`));
    }
    if (filters.type) {
      conditions.push(eq(questions.type, filters.type));
    }
    if (filters.nature) {
      conditions.push(eq(questions.nature, filters.nature));
    }
    if (filters.sourceTag && filters.sourceTag !== 'All') {
      conditions.push(ilike(questions.sourceTag, `%${filters.sourceTag}%`));
    }
    if (filters.search && filters.search.trim()) {
      const pattern = `%${filters.search.trim()}%`;
      conditions.push(
        or(
          ilike(questions.stem, pattern),
          ilike(questions.chapter, pattern),
          ilike(questions.subject, pattern),
          ilike(questions.sourceTag, pattern),
        )!,
      );
    }

    return await db
      .select()
      .from(questions)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(questions.createdAt));
  } catch (error) {
    wrapDbError('listQuestions', error);
  }
}

export interface CreateQuestionInput {
  className: string;
  subject: string;
  chapter: string;
  topic?: string | null;
  type: 'MCQ' | 'CQ' | 'SHORT';
  nature: 'THEORETICAL' | 'MATHEMATICAL';
  sourceTag?: string | null;
  stem: string;
  options?: string[] | null;
  correctAns?: number | null;
  cqParts?: CqParts | null;
  cqAnswers?: CqAnswers | null;
  explanation?: string | null;
}

export async function insertSeedQuestionsAvoidingDuplicates(rows: CreateQuestionInput[]) {
  try {
    if (rows.length === 0) return { insertedCount: 0, skippedCount: 0 };
    const { className, subject, chapter } = rows[0];
    const existing = await db
      .select({ stem: questions.stem, type: questions.type })
      .from(questions)
      .where(
        and(
          eq(questions.className, className),
          eq(questions.subject, subject),
          eq(questions.chapter, chapter),
        ),
      );
    const seen = new Set(
      existing.map((r) => `${r.type}::${r.stem.trim().toLowerCase()}`),
    );
    const uniqueRows = rows.filter((r) => {
      const key = `${r.type}::${r.stem.trim().toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    if (uniqueRows.length === 0) {
      return { insertedCount: 0, skippedCount: rows.length };
    }

    const insertedCount = await bulkInsertQuestions(uniqueRows);
    return {
      insertedCount,
      skippedCount: rows.length - uniqueRows.length,
    };
  } catch (error) {
    wrapDbError('insertSeedQuestionsAvoidingDuplicates', error);
  }
}

export async function createQuestion(input: CreateQuestionInput) {
  try {
    const [row] = await db
      .insert(questions)
      .values({
        id: generateId('q'),
        className: input.className,
        subject: input.subject,
        chapter: input.chapter,
        topic: input.topic ?? null,
        type: input.type,
        nature: input.nature,
        sourceTag: input.sourceTag ?? null,
        stem: input.stem,
        options: input.options ?? null,
        correctAns: typeof input.correctAns === 'number' ? input.correctAns : null,
        cqParts: input.cqParts ?? null,
        cqAnswers: input.cqAnswers ?? null,
        explanation: input.explanation ?? null,
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createQuestion', error);
  }
}

export async function listQuestionSetsForTeacher(teacherId: number) {
  try {
    return await db
      .select()
      .from(questionSets)
      .where(eq(questionSets.teacherId, teacherId))
      .orderBy(desc(questionSets.createdAt));
  } catch (error) {
    wrapDbError('listQuestionSetsForTeacher', error);
  }
}

export interface CreateQuestionSetInput {
  title: string;
  institute: string;
  className: string;
  subject: string;
  setCode?: string;
  durationMin?: number;
  totalMarks?: number;
  questionIds: string[];
  teacherId: number;
}

export async function createQuestionSet(input: CreateQuestionSetInput) {
  try {
    const [row] = await db
      .insert(questionSets)
      .values({
        id: generateId('qs'),
        title: input.title,
        institute: input.institute,
        className: input.className,
        subject: input.subject,
        setCode: input.setCode || 'ক',
        durationMin: input.durationMin ?? 30,
        totalMarks: input.totalMarks ?? 25,
        questionIds: input.questionIds,
        teacherId: input.teacherId,
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createQuestionSet', error);
  }
}

export async function deleteQuestionSetForTeacher(id: string, teacherId: number) {
  try {
    const deleted = await db
      .delete(questionSets)
      .where(and(eq(questionSets.id, id), eq(questionSets.teacherId, teacherId)))
      .returning({ id: questionSets.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('deleteQuestionSetForTeacher', error);
  }
}

export async function listBatchesForTeacher(teacherId: number) {
  try {
    return await db
      .select()
      .from(batches)
      .where(eq(batches.teacherId, teacherId));
  } catch (error) {
    wrapDbError('listBatchesForTeacher', error);
  }
}

export async function createBatchForTeacher(name: string, teacherId: number) {
  try {
    const [row] = await db
      .insert(batches)
      .values({
        id: generateId('batch'),
        name,
        teacherId,
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createBatchForTeacher', error);
  }
}

export async function listOnlineExamsForTeacher(teacherId: number) {
  try {
    return await db
      .select({
        id: onlineExams.id,
        title: onlineExams.title,
        shareSlug: onlineExams.shareSlug,
        whiteLabel: onlineExams.whiteLabel,
        durationMin: onlineExams.durationMin,
        negativeMarking: onlineExams.negativeMarking,
        questionIds: onlineExams.questionIds,
        batchId: onlineExams.batchId,
        createdAt: onlineExams.createdAt,
        batchName: batches.name,
      })
      .from(onlineExams)
      .innerJoin(batches, eq(onlineExams.batchId, batches.id))
      .where(eq(batches.teacherId, teacherId))
      .orderBy(desc(onlineExams.createdAt));
  } catch (error) {
    wrapDbError('listOnlineExamsForTeacher', error);
  }
}

export async function createOnlineExam(input: {
  title: string;
  shareSlug: string;
  whiteLabel: boolean;
  durationMin: number;
  negativeMarking: number;
  questionIds: string[];
  batchId?: string | null;
  teacherId: number;
}) {
  try {
    if (input.batchId) {
      const [ownedBatch] = await db
        .select({ id: batches.id })
        .from(batches)
        .where(and(eq(batches.id, input.batchId), eq(batches.teacherId, input.teacherId)));
      if (!ownedBatch) {
        return null;
      }
    }

    const [row] = await db
      .insert(onlineExams)
      .values({
        id: generateId('exam'),
        title: input.title,
        shareSlug: input.shareSlug,
        whiteLabel: input.whiteLabel,
        durationMin: input.durationMin,
        negativeMarking: input.negativeMarking,
        questionIds: input.questionIds,
        batchId: input.batchId ?? null,
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createOnlineExam', error);
  }
}

export async function getOnlineExamBySlug(shareSlug: string) {
  try {
    const [exam] = await db
      .select()
      .from(onlineExams)
      .where(eq(onlineExams.shareSlug, shareSlug));
    if (!exam) return null;

    const examQuestions = exam.questionIds.length
      ? await db
          .select({
            id: questions.id,
            className: questions.className,
            subject: questions.subject,
            chapter: questions.chapter,
            type: questions.type,
            nature: questions.nature,
            sourceTag: questions.sourceTag,
            stem: questions.stem,
            options: questions.options,
            cqParts: questions.cqParts,
          })
          .from(questions)
          .where(inArray(questions.id, exam.questionIds))
      : [];

    return { exam, questions: examQuestions };
  } catch (error) {
    wrapDbError('getOnlineExamBySlug', error);
  }
}

export async function createExamSubmission(input: {
  examId: string;
  studentName: string;
  studentRoll: string;
  answers: Record<string, number>;
}) {
  try {
    const [exam] = await db
      .select()
      .from(onlineExams)
      .where(eq(onlineExams.id, input.examId));
    if (!exam) return null;

    const examQuestions = exam.questionIds.length
      ? await db
          .select({
            id: questions.id,
            type: questions.type,
            correctAns: questions.correctAns,
          })
          .from(questions)
          .where(inArray(questions.id, exam.questionIds))
      : [];

    let correct = 0;
    let wrong = 0;
    let skipped = 0;

    for (const q of examQuestions) {
      if (q.type !== 'MCQ' || typeof q.correctAns !== 'number') continue;
      const picked = input.answers[q.id];
      if (typeof picked !== 'number' || Number.isNaN(picked)) {
        skipped += 1;
      } else if (picked === q.correctAns) {
        correct += 1;
      } else {
        wrong += 1;
      }
    }

    const score = Number((correct - wrong * exam.negativeMarking).toFixed(2));

    const [row] = await db
      .insert(submissions)
      .values({
        id: generateId('sub'),
        examId: exam.id,
        studentName: input.studentName,
        studentRoll: input.studentRoll,
        answers: input.answers,
        score,
        correct,
        wrong,
        skipped,
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createExamSubmission', error);
  }
}

export async function createPaymentRecord(input: {
  id: string;
  userId: number;
  planId: string;
  planName: string;
  classLimit?: string | null;
  amount: number;
  currency?: string;
}) {
  try {
    const [row] = await db
      .insert(payments)
      .values({
        id: input.id,
        userId: input.userId,
        planId: input.planId,
        planName: input.planName,
        classLimit: input.classLimit ?? null,
        amount: input.amount,
        currency: input.currency || 'BDT',
        status: 'PENDING',
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createPaymentRecord', error);
  }
}

export async function getPaymentById(id: string) {
  try {
    const [row] = await db.select().from(payments).where(eq(payments.id, id));
    return row ?? null;
  } catch (error) {
    wrapDbError('getPaymentById', error);
  }
}

export async function markPaymentStatus(
  id: string,
  status: 'FAILED' | 'CANCELLED',
) {
  try {
    const [row] = await db
      .update(payments)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(payments.id, id), eq(payments.status, 'PENDING')))
      .returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('markPaymentStatus', error);
  }
}

export async function markPaymentPaidAndUpgradeUser(input: {
  id: string;
  valId: string;
  bankTranId?: string | null;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(payments).where(eq(payments.id, input.id));
      if (!existing) return null;

      if (existing.status !== 'PAID') {
        await tx
          .update(payments)
          .set({
            status: 'PAID',
            valId: input.valId,
            bankTranId: input.bankTranId ?? null,
            updatedAt: new Date(),
          })
          .where(eq(payments.id, input.id));

        await tx
          .update(users)
          .set({
            plan: existing.planId,
            classLimit: existing.classLimit,
          })
          .where(eq(users.id, existing.userId));
      }

      return existing;
    });
  } catch (error) {
    wrapDbError('markPaymentPaidAndUpgradeUser', error);
  }
}

export async function listPaymentsForUser(userId: number) {
  try {
    return await db
      .select()
      .from(payments)
      .where(eq(payments.userId, userId))
      .orderBy(desc(payments.createdAt));
  } catch (error) {
    wrapDbError('listPaymentsForUser', error);
  }
}

// ==================== Admin Panel Queries ====================

export async function getUserByUid(uid: string) {
  try {
    const [row] = await db.select().from(users).where(eq(users.uid, uid));
    return row ?? null;
  } catch (error) {
    wrapDbError('getUserByUid', error);
  }
}

export async function listAllUsers(search?: string) {
  try {
    const trimmed = search?.trim();
    const whereClause = trimmed
      ? or(
          ilike(users.name, `%${trimmed}%`),
          ilike(users.email, `%${trimmed}%`),
          ilike(users.institute, `%${trimmed}%`),
        )
      : undefined;
    return await db
      .select()
      .from(users)
      .where(whereClause)
      .orderBy(desc(users.createdAt));
  } catch (error) {
    wrapDbError('listAllUsers', error);
  }
}

export interface AdminUserUpdateInput {
  name?: string;
  institute?: string | null;
  role?: 'ADMIN' | 'TEACHER' | 'STUDENT';
  plan?: string;
  classLimit?: string | null;
  approved?: boolean;
  statusNote?: string | null;
}

export async function updateUserByAdmin(id: number, input: AdminUserUpdateInput) {
  try {
    const updates: Record<string, unknown> = {};
    if (typeof input.name === 'string') updates.name = input.name.trim().slice(0, 120);
    if (input.institute !== undefined) {
      updates.institute = input.institute ? input.institute.trim().slice(0, 160) : null;
    }
    if (input.role === 'ADMIN' || input.role === 'TEACHER' || input.role === 'STUDENT') {
      updates.role = input.role;
    }
    if (typeof input.plan === 'string' && input.plan.trim()) {
      updates.plan = input.plan.trim().slice(0, 64);
    }
    if (input.classLimit !== undefined) {
      updates.classLimit = input.classLimit ? input.classLimit.trim().slice(0, 120) : null;
    }
    if (typeof input.approved === 'boolean') updates.approved = input.approved;
    if (input.statusNote !== undefined) {
      updates.statusNote = input.statusNote ? input.statusNote.trim().slice(0, 240) : null;
    }
    if (Object.keys(updates).length === 0) {
      const [existing] = await db.select().from(users).where(eq(users.id, id));
      return existing ?? null;
    }
    const [row] = await db.update(users).set(updates).where(eq(users.id, id)).returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('updateUserByAdmin', error);
  }
}

export async function seedSyllabusIfEmpty() {
  try {
    const [{ total }] = await db.select({ total: count() }).from(syllabusItems);
    if (Number(total) > 0) return;
    const rows: Array<{
      className: string;
      subject: string;
      chapter: string;
      sortOrder: number;
      isActive: boolean;
    }> = [];
    let order = 1;
    for (const [className, subjects] of Object.entries(NCTB_SYLLABUS_6_TO_10)) {
      for (const subj of subjects) {
        for (const chapter of subj.chapters) {
          rows.push({
            className,
            subject: subj.subject,
            chapter,
            sortOrder: order++,
            isActive: true,
          });
        }
      }
    }
    if (rows.length > 0) {
      await db.insert(syllabusItems).values(rows);
    }
  } catch (error) {
    wrapDbError('seedSyllabusIfEmpty', error);
  }
}

export async function listSyllabusItems(activeOnly = false) {
  try {
    await seedSyllabusIfEmpty();
    return await db
      .select()
      .from(syllabusItems)
      .where(activeOnly ? eq(syllabusItems.isActive, true) : undefined)
      .orderBy(
        asc(syllabusItems.sortOrder),
        asc(syllabusItems.className),
        asc(syllabusItems.subject),
        asc(syllabusItems.id),
      );
  } catch (error) {
    wrapDbError('listSyllabusItems', error);
  }
}

export async function createSyllabusItem(input: {
  className: string;
  subject: string;
  chapter: string;
  sortOrder?: number;
  isActive?: boolean;
}) {
  try {
    const [row] = await db
      .insert(syllabusItems)
      .values({
        className: input.className.trim(),
        subject: input.subject.trim(),
        chapter: input.chapter.trim(),
        sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : 0,
        isActive: input.isActive !== false,
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createSyllabusItem', error);
  }
}

export async function updateSyllabusItem(
  id: number,
  input: {
    className?: string;
    subject?: string;
    chapter?: string;
    sortOrder?: number;
    isActive?: boolean;
  },
) {
  try {
    const updates: Record<string, unknown> = {};
    if (typeof input.className === 'string' && input.className.trim()) {
      updates.className = input.className.trim();
    }
    if (typeof input.subject === 'string' && input.subject.trim()) {
      updates.subject = input.subject.trim();
    }
    if (typeof input.chapter === 'string' && input.chapter.trim()) {
      updates.chapter = input.chapter.trim();
    }
    if (typeof input.sortOrder === 'number' && Number.isFinite(input.sortOrder)) {
      updates.sortOrder = Math.floor(input.sortOrder);
    }
    if (typeof input.isActive === 'boolean') updates.isActive = input.isActive;
    const [row] = await db
      .update(syllabusItems)
      .set(updates)
      .where(eq(syllabusItems.id, id))
      .returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('updateSyllabusItem', error);
  }
}

export async function deleteSyllabusItem(id: number) {
  try {
    const deleted = await db
      .delete(syllabusItems)
      .where(eq(syllabusItems.id, id))
      .returning({ id: syllabusItems.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('deleteSyllabusItem', error);
  }
}

export async function bulkRenameSyllabus(input: {
  scope: 'class' | 'subject';
  className: string;
  oldValue: string;
  newValue: string;
}) {
  try {
    const cleanNew = input.newValue.trim();
    if (!cleanNew) return 0;
    if (input.scope === 'class') {
      const rows = await db
        .update(syllabusItems)
        .set({ className: cleanNew })
        .where(eq(syllabusItems.className, input.oldValue.trim()))
        .returning({ id: syllabusItems.id });
      return rows.length;
    }
    const rows = await db
      .update(syllabusItems)
      .set({ subject: cleanNew })
      .where(
        and(
          eq(syllabusItems.className, input.className.trim()),
          eq(syllabusItems.subject, input.oldValue.trim()),
        ),
      )
      .returning({ id: syllabusItems.id });
    return rows.length;
  } catch (error) {
    wrapDbError('bulkRenameSyllabus', error);
  }
}

export async function bulkDeleteSyllabus(input: {
  scope: 'class' | 'subject';
  className: string;
  subject?: string;
}) {
  try {
    if (input.scope === 'class') {
      const rows = await db
        .delete(syllabusItems)
        .where(eq(syllabusItems.className, input.className.trim()))
        .returning({ id: syllabusItems.id });
      return rows.length;
    }
    const rows = await db
      .delete(syllabusItems)
      .where(
        and(
          eq(syllabusItems.className, input.className.trim()),
          eq(syllabusItems.subject, (input.subject ?? '').trim()),
        ),
      )
      .returning({ id: syllabusItems.id });
    return rows.length;
  } catch (error) {
    wrapDbError('bulkDeleteSyllabus', error);
  }
}

export const DEFAULT_SUBSCRIPTION_PLANS: Array<{
  id: string;
  nameBn: string;
  description: string;
  priceBdt: number;
  periodLabel: string;
  durationDays: number;
  classLimit: string;
  isEnabled: boolean;
  features: string[];
  permissions: PlanPermissions;
  sortOrder: number;
}> = [
  {
    id: 'free',
    nameBn: 'ফ্রি ট্রায়াল প্যাক',
    description: 'প্ল্যাটফর্মের ফিচারগুলো পরীক্ষা করার জন্য আদর্শ।',
    priceBdt: 0,
    periodLabel: 'চিরকাল',
    durationDays: 3650,
    classLimit: 'ক্লাস ৮ ও ৯',
    isEnabled: true,
    features: [
      '৩টি পর্যন্ত পিডিএফ প্রশ্ন তৈরি',
      'ক্লাস ৮ ও ৯ সিলেবাস অ্যাক্সেস',
      'লোগো ও ওএমআর তৈরি টেস্ট',
    ],
    permissions: {
      allowPdfExport: true,
      allowOmr: false,
      allowOnlineExam: false,
      allowWatermark: false,
      allowSmartboard: false,
      allowUnlimitedQuestions: false,
    },
    sortOrder: 1,
  },
  {
    id: 'monthly',
    nameBn: 'বেসিক শিক্ষক মাসিক প্যাক',
    description: 'নির্দিষ্ট শ্রেণির শিক্ষকদের জন্য সম্পূর্ণ আনলিমিটেড প্যাক।',
    priceBdt: 350,
    periodLabel: 'প্রতি মাস',
    durationDays: 30,
    classLimit: '১টি নির্দিষ্ট শ্রেণি',
    isEnabled: true,
    features: [
      '১টি নির্দিষ্ট শ্রেণিতে আনলিমিটেড প্রশ্ন তৈরি',
      'আনলিমিটেড পিডিএফ ডাউনলোড ও কপি',
      'প্রতিষ্ঠানের নাম ও লোগো অটো-সেভ',
      'রিয়েল-টাইম এআই ক্যামেরা ওএমআর মূল্যায়ন',
    ],
    permissions: {
      allowPdfExport: true,
      allowOmr: true,
      allowOnlineExam: false,
      allowWatermark: true,
      allowSmartboard: false,
      allowUnlimitedQuestions: true,
    },
    sortOrder: 2,
  },
  {
    id: 'annual',
    nameBn: 'প্রো শিক্ষক বার্ষিক প্যাক',
    description: 'সবচেয়ে জনপ্রিয় প্যাকেজ, সকল শ্রেণির কন্টেন্ট অ্যাক্সেস সহ।',
    priceBdt: 2500,
    periodLabel: 'প্রতি বছর',
    durationDays: 365,
    classLimit: 'সকল শ্রেণি (ষষ্ঠ-দশম)',
    isEnabled: true,
    features: [
      'সকল শ্রেণির (ষষ্ঠ-দশম) আনলিমিটেড প্রশ্ন তৈরি',
      'সম্পূর্ণ এডিটেবল সমাধান পত্র (Answer Keys)',
      'ওএমআর রিডার ২৫০ ফ্রি লাইভ রিফিল টোকেন',
      'অনলাইন কুইজ ট্র্যাকার ও লাইভ ট্র্যাকিং',
      'ভিআইপি কাস্টমার সাপোর্ট ও গাইডলাইন',
    ],
    permissions: {
      allowPdfExport: true,
      allowOmr: true,
      allowOnlineExam: true,
      allowWatermark: true,
      allowSmartboard: true,
      allowUnlimitedQuestions: true,
    },
    sortOrder: 3,
  },
  {
    id: 'school',
    nameBn: 'প্রাতিষ্ঠানিক স্কুল লাইসেন্স',
    description: 'সম্পূর্ণ স্কুল বা মাদ্রাসার সকল শিক্ষকদের জন্য আনলিমিটেড অ্যাকাউন্ট।',
    priceBdt: 8500,
    periodLabel: 'প্রতি বছর',
    durationDays: 365,
    classLimit: 'সকল শ্রেণি + আনলিমিটেড শিক্ষক',
    isEnabled: true,
    features: [
      'সকল শ্রেণির জন্য আনলিমিটেড প্রশ্নপত্র',
      'আনলিমিটেড শিক্ষক আইডি ক্রিয়েশন',
      'ওএমআর মূল্যায়ন ১০০% ফ্রি আনলিমিটেড',
      'পরীক্ষার জন্য বাল্ক স্টুডেন্ট রোল জেনারেশন',
      'নিজস্ব ডেডিকেটেড সাপোর্ট টিম',
    ],
    permissions: {
      allowPdfExport: true,
      allowOmr: true,
      allowOnlineExam: true,
      allowWatermark: true,
      allowSmartboard: true,
      allowUnlimitedQuestions: true,
    },
    sortOrder: 4,
  },
];

export async function seedPlansIfEmpty() {
  try {
    const [{ total }] = await db.select({ total: count() }).from(subscriptionPlans);
    if (Number(total) > 0) return;
    await db.insert(subscriptionPlans).values(DEFAULT_SUBSCRIPTION_PLANS);
  } catch (error) {
    wrapDbError('seedPlansIfEmpty', error);
  }
}

export async function listSubscriptionPlans(enabledOnly = false) {
  try {
    await seedPlansIfEmpty();
    return await db
      .select()
      .from(subscriptionPlans)
      .where(enabledOnly ? eq(subscriptionPlans.isEnabled, true) : undefined)
      .orderBy(asc(subscriptionPlans.sortOrder), asc(subscriptionPlans.id));
  } catch (error) {
    wrapDbError('listSubscriptionPlans', error);
  }
}

export interface UpsertPlanInput {
  id: string;
  nameBn: string;
  description?: string;
  priceBdt: number;
  periodLabel?: string;
  durationDays?: number;
  classLimit?: string;
  isEnabled?: boolean;
  features?: string[];
  permissions?: PlanPermissions;
  sortOrder?: number;
}

const DEFAULT_PERMISSIONS: PlanPermissions = {
  allowPdfExport: true,
  allowOmr: false,
  allowOnlineExam: false,
  allowWatermark: false,
  allowSmartboard: false,
  allowUnlimitedQuestions: false,
};

export async function upsertSubscriptionPlan(input: UpsertPlanInput) {
  try {
    const cleanId = input.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);
    if (!cleanId) throw new Error('Invalid plan id');
    const safeFeatures = Array.isArray(input.features)
      ? input.features.map((f) => String(f).trim()).filter(Boolean).slice(0, 30)
      : [];
    const perms: PlanPermissions = {
      allowPdfExport: input.permissions?.allowPdfExport ?? DEFAULT_PERMISSIONS.allowPdfExport,
      allowOmr: input.permissions?.allowOmr ?? DEFAULT_PERMISSIONS.allowOmr,
      allowOnlineExam: input.permissions?.allowOnlineExam ?? DEFAULT_PERMISSIONS.allowOnlineExam,
      allowWatermark: input.permissions?.allowWatermark ?? DEFAULT_PERMISSIONS.allowWatermark,
      allowSmartboard: input.permissions?.allowSmartboard ?? DEFAULT_PERMISSIONS.allowSmartboard,
      allowUnlimitedQuestions:
        input.permissions?.allowUnlimitedQuestions ?? DEFAULT_PERMISSIONS.allowUnlimitedQuestions,
    };
    const values = {
      id: cleanId,
      nameBn: input.nameBn.trim().slice(0, 120),
      description: (input.description ?? '').trim().slice(0, 300),
      priceBdt: Math.max(0, Math.round(Number(input.priceBdt) || 0)),
      periodLabel: (input.periodLabel ?? 'প্রতি মাস').trim().slice(0, 40),
      durationDays: Math.max(1, Math.round(Number(input.durationDays) || 30)),
      classLimit: (input.classLimit ?? 'সকল শ্রেণি').trim().slice(0, 80),
      isEnabled: input.isEnabled !== false,
      features: safeFeatures,
      permissions: perms,
      sortOrder: typeof input.sortOrder === 'number' ? Math.floor(input.sortOrder) : 10,
      updatedAt: new Date(),
    };
    const [row] = await db
      .insert(subscriptionPlans)
      .values(values)
      .onConflictDoUpdate({
        target: subscriptionPlans.id,
        set: {
          nameBn: values.nameBn,
          description: values.description,
          priceBdt: values.priceBdt,
          periodLabel: values.periodLabel,
          durationDays: values.durationDays,
          classLimit: values.classLimit,
          isEnabled: values.isEnabled,
          features: values.features,
          permissions: values.permissions,
          sortOrder: values.sortOrder,
          updatedAt: values.updatedAt,
        },
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('upsertSubscriptionPlan', error);
  }
}

export async function deleteSubscriptionPlan(id: string) {
  try {
    const cleanId = id.trim().toLowerCase();
    const deleted = await db
      .delete(subscriptionPlans)
      .where(eq(subscriptionPlans.id, cleanId))
      .returning({ id: subscriptionPlans.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('deleteSubscriptionPlan', error);
  }
}

export async function getAdminOverviewStats() {
  try {
    await seedSyllabusIfEmpty();
    await seedPlansIfEmpty();
    const [
      [{ totalUsers }],
      [{ approvedUsers }],
      [{ totalQuestions }],
      [{ totalPlans }],
      [{ enabledPlans }],
      allSyllabus,
    ] = await Promise.all([
      db.select({ totalUsers: count() }).from(users),
      db.select({ approvedUsers: count() }).from(users).where(eq(users.approved, true)),
      db.select({ totalQuestions: count() }).from(questions),
      db.select({ totalPlans: count() }).from(subscriptionPlans),
      db
        .select({ enabledPlans: count() })
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.isEnabled, true)),
      db
        .select({
          className: syllabusItems.className,
          subject: syllabusItems.subject,
        })
        .from(syllabusItems),
    ]);
    const classSet = new Set(allSyllabus.map((r) => r.className));
    const subjectSet = new Set(allSyllabus.map((r) => `${r.className}::${r.subject}`));
    return {
      totalUsers: Number(totalUsers),
      approvedUsers: Number(approvedUsers),
      pendingUsers: Number(totalUsers) - Number(approvedUsers),
      totalQuestions: Number(totalQuestions),
      totalClasses: classSet.size,
      totalSubjects: subjectSet.size,
      totalChapters: allSyllabus.length,
      totalPlans: Number(totalPlans),
      enabledPlans: Number(enabledPlans),
    };
  } catch (error) {
    wrapDbError('getAdminOverviewStats', error);
  }
}

// ==================== Support Chatbot FAQ Queries ====================

export const DEFAULT_SUPPORT_FAQS: Array<{
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}> = [
  {
    category: 'প্রশ্ন তৈরি',
    question: '১ ক্লিকে প্রশ্নপত্র তৈরি করার নিয়ম কী?',
    answer:
      'সাইডবার থেকে "প্রশ্ন স্টুডিও (৪-ধাপ)" অথবা "১ ক্লিকে প্রশ্ন তৈরি" মেনুতে যান। শ্রেণি, বিষয়, অধ্যায়, প্রশ্নের ধরন (বহুনির্বাচনী/সৃজনশীল/সংক্ষিপ্ত) ও নম্বর নির্ধারণ করে প্রশ্ন বাছাই করলেই সাথে সাথে বোর্ড-স্ট্যান্ডার্ড প্রশ্নপত্র তৈরি হয়ে যাবে।',
    sortOrder: 1,
    isActive: true,
  },
  {
    category: 'প্রিন্ট ও PDF',
    question: 'প্রশ্ন এক পেইজে না আসলে কীভাবে ঠিক করব?',
    answer:
      'প্রিভিউর উপরে লাল/হলুদ সতর্কবার্তা দেখলে "১ পেইজে অটো-ফিট" বাটনে ক্লিক করুন অথবা "এডিট মোডে গ্যাপ ঠিক করুন" এ গিয়ে প্রশ্নের নিচের গ্যাপ, অপশনের গ্যাপ, লাইনের উচ্চতা ও মার্জিন কমিয়ে নিন। ১ পেইজে ফিট হলে PDF ডাউনলোড ও প্রিন্ট ঠিক ১ পেইজেই হবে।',
    sortOrder: 2,
    isActive: true,
  },
  {
    category: 'কাস্টমাইজেশন',
    question: 'প্রশ্নপত্রে স্কুলের নাম, লোগো ও জলছাপ কীভাবে দেব?',
    answer:
      'সাইডবারের "আমার প্রতিষ্ঠান" মেনুতে স্কুলের নাম, ঠিকানা ও লোগো আপলোড করুন। আর প্রশ্নপত্র স্টুডিওর ডান পাশের "ব্র্যান্ডিং" সেকশন থেকে লোগো ও কাস্টম জলছাপ (Watermark) চালু করে লেখা, স্বচ্ছতা, আকার, কোণ ও রঙ পরিবর্তন করতে পারবেন।',
    sortOrder: 3,
    isActive: true,
  },
  {
    category: 'প্রশ্ন তৈরি',
    question: 'সংক্ষিপ্ত ও সৃজনশীল প্রশ্ন একসাথে তৈরি করা যায়?',
    answer:
      'হ্যাঁ! "সংক্ষিপ্ত + সৃজনশীল" অথবা "সমন্বিত প্রশ্ন" নির্বাচন করলে প্রতি অংশের আলাদা নম্বর স্বয়ংক্রিয়ভাবে হিসাব হবে (যেমন: ১৫×২=৩০, ৮×১০=৮০, পূর্ণমান ১১০) এবং প্রতিটি অংশ পুনরায় ০১। থেকে শুরু হবে।',
    sortOrder: 4,
    isActive: true,
  },
  {
    category: 'OMR ও পরীক্ষা',
    question: 'OMR শিট তৈরি ও মূল্যায়ন কীভাবে করব?',
    answer:
      'সাইডবারের "OMR সংক্রান্ত" সেকশন থেকে "OMR তৈরি" বা "OMR শিট ও Evaluator" নির্বাচন করে সহজেই MCQ-এর জন্য OMR শিট প্রিন্ট এবং উত্তরপত্র মূল্যায়ন করতে পারবেন।',
    sortOrder: 5,
    isActive: true,
  },
  {
    category: 'OMR ও পরীক্ষা',
    question: 'অনলাইন পরীক্ষা ও ব্যাচ কীভাবে পরিচালনা করব?',
    answer:
      'লগইন করার পর "ব্যাচ ও কুইক পরীক্ষা" মেনু থেকে ব্যাচ তৈরি করুন এবং প্রশ্নের সেট দিয়ে শেয়ারেবল লিংক বানান। শিক্ষার্থীরা সেই লিংকে পরীক্ষা দিলে স্বয়ংক্রিয়ভাবে নম্বর ও মেরিট লিস্ট হিসাব হবে।',
    sortOrder: 6,
    isActive: true,
  },
  {
    category: 'প্যাকেজ ও পেমেন্ট',
    question: 'সাবস্ক্রিপশন প্যাকেজ ও পেমেন্ট কীভাবে কাজ করে?',
    answer:
      '"আমার সাবস্ক্রিপশন" পেজে বর্তমানে চালু থাকা প্যাকেজ ও সুবিধাসমূহ দেখতে পারবেন। SSLCommerz এর মাধ্যমে বিকাশ, নগদ, রকেট বা কার্ডে নিরাপদে পেমেন্ট করা যায়। (ওপেন অ্যাক্সেস চালু থাকা অবস্থায় মূল ফিচারগুলো সবার জন্য উন্মুক্ত।)',
    sortOrder: 7,
    isActive: true,
  },
  {
    category: 'অ্যাকাউন্ট',
    question: 'লগইন বা স্কুল প্রোফাইল অনুমোদনে সমস্যা হলে কী করব?',
    answer:
      'উপরে ডান পাশের "লগইন / রেজিস্টার" বাটনে ক্লিক করে Google অথবা ইমেইল-পাসওয়ার্ড দিয়ে লগইন করুন। ইমেইল ভেরিফিকেশন বা অনুমোদন সংক্রান্ত যেকোনো সমস্যায় ০১৪০০ ১০৯৩১০ নম্বরে কল অথবা ishkooladmin@gmail.com এ ইমেইল করুন।',
    sortOrder: 8,
    isActive: true,
  },
  {
    category: 'যোগাযোগ',
    question: 'সরাসরি সাপোর্ট বা যোগাযোগের সময় ও ঠিকানা কী?',
    answer:
      'ফোন হেল্পলাইন: ০১৪০০ ১০৯৩১০ (শনিবার থেকে বৃহস্পতিবার, সকাল ৯:০০টা – রাত ৯:০০টা)। ইমেইল: ishkooladmin@gmail.com (সাধারণত ৩–৪ ঘণ্টার মধ্যে উত্তর দেওয়া হয়)। আমাদের AI চ্যাটবট ২৪/৭ সক্রিয়।',
    sortOrder: 9,
    isActive: true,
  },
];

export async function seedSupportFaqsIfEmpty() {
  try {
    const [{ total }] = await db.select({ total: count() }).from(supportFaqs);
    if (Number(total) > 0) return;
    await db.insert(supportFaqs).values(DEFAULT_SUPPORT_FAQS);
  } catch (error) {
    wrapDbError('seedSupportFaqsIfEmpty', error);
  }
}

export async function listSupportFaqs(activeOnly = false) {
  try {
    await seedSupportFaqsIfEmpty();
    return await db
      .select()
      .from(supportFaqs)
      .where(activeOnly ? eq(supportFaqs.isActive, true) : undefined)
      .orderBy(asc(supportFaqs.sortOrder), asc(supportFaqs.id));
  } catch (error) {
    wrapDbError('listSupportFaqs', error);
  }
}

export async function createSupportFaq(input: {
  category?: string;
  question: string;
  answer: string;
  sortOrder?: number;
  isActive?: boolean;
}) {
  try {
    const [row] = await db
      .insert(supportFaqs)
      .values({
        category: (input.category || 'সাধারণ').trim().slice(0, 60),
        question: input.question.trim().slice(0, 300),
        answer: input.answer.trim().slice(0, 1500),
        sortOrder: typeof input.sortOrder === 'number' ? Math.floor(input.sortOrder) : 50,
        isActive: input.isActive !== false,
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createSupportFaq', error);
  }
}

export async function updateSupportFaq(
  id: number,
  input: {
    category?: string;
    question?: string;
    answer?: string;
    sortOrder?: number;
    isActive?: boolean;
  },
) {
  try {
    const updates: Record<string, unknown> = {};
    if (typeof input.category === 'string' && input.category.trim()) {
      updates.category = input.category.trim().slice(0, 60);
    }
    if (typeof input.question === 'string' && input.question.trim()) {
      updates.question = input.question.trim().slice(0, 300);
    }
    if (typeof input.answer === 'string' && input.answer.trim()) {
      updates.answer = input.answer.trim().slice(0, 1500);
    }
    if (typeof input.sortOrder === 'number' && Number.isFinite(input.sortOrder)) {
      updates.sortOrder = Math.floor(input.sortOrder);
    }
    if (typeof input.isActive === 'boolean') updates.isActive = input.isActive;
    if (Object.keys(updates).length === 0) {
      const [existing] = await db.select().from(supportFaqs).where(eq(supportFaqs.id, id));
      return existing ?? null;
    }
    const [row] = await db
      .update(supportFaqs)
      .set(updates)
      .where(eq(supportFaqs.id, id))
      .returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('updateSupportFaq', error);
  }
}

export async function deleteSupportFaq(id: number) {
  try {
    const deleted = await db
      .delete(supportFaqs)
      .where(eq(supportFaqs.id, id))
      .returning({ id: supportFaqs.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('deleteSupportFaq', error);
  }
}

// ==================== Billing, Offers, Promos, Payments & Audit Logs ====================

const ALLOWED_BANNER_COLORS = new Set(['amber', 'sky', 'emerald', 'rose']);
const ALLOWED_PACKAGE_PLANS = new Set(['FREE', 'STARTER', 'PRO', 'INSTITUTE', 'free', 'starter', 'pro', 'institute']);

export async function createAdminAuditLog(
  adminEmail: string,
  action: string,
  target: string,
  details: string,
) {
  try {
    await db.insert(adminAuditLogs).values({
      adminEmail: adminEmail.trim().slice(0, 160),
      action: action.trim().slice(0, 80),
      target: target.trim().slice(0, 160),
      details: details.trim().slice(0, 500),
    });
  } catch (error) {
    console.error('Failed to write admin audit log:', error);
  }
}

export async function listAdminAuditLogs(limit = 60) {
  try {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    return await db
      .select()
      .from(adminAuditLogs)
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(safeLimit);
  } catch (error) {
    wrapDbError('listAdminAuditLogs', error);
  }
}

export async function seedBillingIfEmpty() {
  try {
    const [offerCountRow] = await db.select({ total: count() }).from(offers);
    if ((offerCountRow?.total ?? 0) === 0) {
      await db.insert(offers).values([
        {
          id: generateId('off'),
          title: 'নববর্ষ ও বার্ষিক পরীক্ষা স্পেশাল অফার — সকল প্রো ও ইনস্টিটিউট প্যাকেজে বিশাল ছাড়!',
          badgeText: '৪০% ছাড়',
          bannerColor: 'amber',
          isActive: true,
        },
        {
          id: generateId('off'),
          title: 'প্রথম ১০০টি বিদ্যালয়ের জন্য ফ্রি OMR মূল্যায়ন প্যাক ও অনলাইন সাপোর্ট!',
          badgeText: 'ফ্রি OMR',
          bannerColor: 'sky',
          isActive: false,
        },
      ]);
    }

    const [promoCountRow] = await db.select({ total: count() }).from(promoCodes);
    if ((promoCountRow?.total ?? 0) === 0) {
      await db.insert(promoCodes).values([
        {
          id: generateId('prm'),
          code: 'ISHKOOL40',
          discountType: 'PERCENT',
          discountVal: 40,
          maxUses: 200,
          usedCount: 0,
          isActive: true,
          expiresAt: new Date('2026-12-31T23:59:59.000Z'),
        },
        {
          id: generateId('prm'),
          code: 'WELCOME500',
          discountType: 'FIXED',
          discountVal: 500,
          maxUses: 50,
          usedCount: 50,
          isActive: false,
          expiresAt: new Date('2026-12-31T23:59:59.000Z'),
        },
      ]);
    }
  } catch (error) {
    console.error('seedBillingIfEmpty warning:', error);
  }
}

export async function listOffers(activeOnly = false) {
  try {
    return await db
      .select()
      .from(offers)
      .where(activeOnly ? eq(offers.isActive, true) : undefined)
      .orderBy(desc(offers.createdAt));
  } catch (error) {
    wrapDbError('listOffers', error);
  }
}

export async function createOffer(
  input: { title: string; badgeText: string; bannerColor?: string; isActive?: boolean },
  adminEmail: string,
) {
  try {
    const color = ALLOWED_BANNER_COLORS.has(input.bannerColor ?? '') ? input.bannerColor! : 'amber';
    const [row] = await db
      .insert(offers)
      .values({
        id: generateId('off'),
        title: input.title.trim().slice(0, 220),
        badgeText: input.badgeText.trim().slice(0, 40),
        bannerColor: color,
        isActive: typeof input.isActive === 'boolean' ? input.isActive : true,
      })
      .returning();
    await createAdminAuditLog(
      adminEmail,
      'CREATE_OFFER',
      row.badgeText,
      `অফার তৈরি করা হয়েছে: "${row.title}" (${row.bannerColor})`,
    );
    return row;
  } catch (error) {
    wrapDbError('createOffer', error);
  }
}

export async function toggleOffer(id: string, adminEmail: string) {
  try {
    const [existing] = await db.select().from(offers).where(eq(offers.id, id));
    if (!existing) return null;
    const nextState = !existing.isActive;
    const [updated] = await db
      .update(offers)
      .set({ isActive: nextState })
      .where(eq(offers.id, id))
      .returning();
    await createAdminAuditLog(
      adminEmail,
      'TOGGLE_OFFER',
      existing.badgeText,
      `অফার স্ট্যাটাস পরিবর্তন: ${nextState ? 'চালু (ON)' : 'বন্ধ (OFF)'}`,
    );
    return updated;
  } catch (error) {
    wrapDbError('toggleOffer', error);
  }
}

export async function deleteOffer(id: string, adminEmail: string) {
  try {
    const [deleted] = await db.delete(offers).where(eq(offers.id, id)).returning();
    if (!deleted) return false;
    await createAdminAuditLog(
      adminEmail,
      'DELETE_OFFER',
      deleted.badgeText,
      `অফার মুছে ফেলা হয়েছে: "${deleted.title}"`,
    );
    return true;
  } catch (error) {
    wrapDbError('deleteOffer', error);
  }
}

export async function listPromoCodes() {
  try {
    return await db.select().from(promoCodes).orderBy(desc(promoCodes.createdAt));
  } catch (error) {
    wrapDbError('listPromoCodes', error);
  }
}

export async function createPromoCode(
  input: {
    code: string;
    discountType: 'PERCENT' | 'FIXED';
    discountVal: number;
    maxUses: number;
    expiresAt: Date | null;
    isActive?: boolean;
  },
  adminEmail: string,
) {
  const [row] = await db
    .insert(promoCodes)
    .values({
      id: generateId('prm'),
      code: input.code,
      discountType: input.discountType,
      discountVal: input.discountVal,
      maxUses: input.maxUses,
      usedCount: 0,
      isActive: typeof input.isActive === 'boolean' ? input.isActive : true,
      expiresAt: input.expiresAt,
    })
    .returning();
  await createAdminAuditLog(
    adminEmail,
    'CREATE_PROMO',
    row.code,
    `প্রমো তৈরি: ${row.discountType === 'PERCENT' ? `${row.discountVal}%` : `৳${row.discountVal}`} ছাড় (সীমা: ${row.maxUses})`,
  );
  return row;
}

export async function togglePromoCode(id: string, adminEmail: string) {
  try {
    const [existing] = await db.select().from(promoCodes).where(eq(promoCodes.id, id));
    if (!existing) return null;
    const nextState = !existing.isActive;
    const [updated] = await db
      .update(promoCodes)
      .set({ isActive: nextState })
      .where(eq(promoCodes.id, id))
      .returning();
    await createAdminAuditLog(
      adminEmail,
      'TOGGLE_PROMO',
      existing.code,
      `প্রমো কোড স্ট্যাটাস পরিবর্তন: ${nextState ? 'চালু (ON)' : 'বন্ধ (OFF)'}`,
    );
    return updated;
  } catch (error) {
    wrapDbError('togglePromoCode', error);
  }
}

export async function deletePromoCode(id: string, adminEmail: string) {
  try {
    const [deleted] = await db.delete(promoCodes).where(eq(promoCodes.id, id)).returning();
    if (!deleted) return false;
    await createAdminAuditLog(
      adminEmail,
      'DELETE_PROMO',
      deleted.code,
      `প্রমো কোড মুছে ফেলা হয়েছে: ${deleted.code}`,
    );
    return true;
  } catch (error) {
    wrapDbError('deletePromoCode', error);
  }
}

export async function validatePromoCode(rawCode: string, baseAmount: number) {
  try {
    const code = rawCode.trim().toUpperCase();
    const [promo] = await db.select().from(promoCodes).where(eq(promoCodes.code, code));
    if (!promo) {
      return { valid: false as const, error: 'প্রমো কোডটি সঠিক নয়।' };
    }
    if (!promo.isActive) {
      return { valid: false as const, error: 'প্রমো কোডটি বর্তমানে বন্ধ রয়েছে।' };
    }
    if (promo.expiresAt && promo.expiresAt.getTime() < Date.now()) {
      return { valid: false as const, error: 'প্রমো কোডটির মেয়াদ শেষ হয়ে গেছে।' };
    }
    if (promo.usedCount >= promo.maxUses) {
      return { valid: false as const, error: 'প্রমো কোডটির ব্যবহারের সীমা শেষ হয়ে গেছে।' };
    }

    const rawDiscount =
      promo.discountType === 'PERCENT'
        ? (baseAmount * Math.min(100, Math.max(0, promo.discountVal))) / 100
        : Math.max(0, promo.discountVal);
    const discountAmount = Math.round(Math.min(baseAmount, rawDiscount));
    const finalAmount = Math.max(0, Math.round(baseAmount - discountAmount));

    return {
      valid: true as const,
      promo: {
        code: promo.code,
        discountType: promo.discountType,
        discountVal: promo.discountVal,
        expiresAt: promo.expiresAt,
      },
      baseAmount,
      discountAmount,
      finalAmount,
    };
  } catch (error) {
    wrapDbError('validatePromoCode', error);
  }
}

export async function listPaymentRequests() {
  try {
    return await db
      .select()
      .from(paymentRequests)
      .orderBy(desc(paymentRequests.createdAt));
  } catch (error) {
    wrapDbError('listPaymentRequests', error);
  }
}

export async function listPublicActivePromos() {
  try {
    const rows = await db
      .select({
        code: promoCodes.code,
        discountType: promoCodes.discountType,
        discountVal: promoCodes.discountVal,
        maxUses: promoCodes.maxUses,
        usedCount: promoCodes.usedCount,
        expiresAt: promoCodes.expiresAt,
      })
      .from(promoCodes)
      .where(eq(promoCodes.isActive, true))
      .orderBy(desc(promoCodes.createdAt));

    const now = Date.now();
    return rows
      .filter((r) => r.usedCount < r.maxUses && (!r.expiresAt || r.expiresAt.getTime() >= now))
      .map((r) => ({
        code: r.code,
        discountType: r.discountType,
        discountVal: r.discountVal,
        expiresAt: r.expiresAt,
      }));
  } catch (error) {
    wrapDbError('listPublicActivePromos', error);
  }
}

export async function listPaymentRequestsForUser(userId: number | null, email: string) {
  try {
    const cleanEmail = email.trim();
    const conditions = [];
    if (userId) conditions.push(eq(paymentRequests.userId, userId));
    if (cleanEmail) conditions.push(ilike(paymentRequests.teacherEmail, cleanEmail));
    if (conditions.length === 0) return [];

    return await db
      .select({
        id: paymentRequests.id,
        packageName: paymentRequests.packageName,
        durationDays: paymentRequests.durationDays,
        amount: paymentRequests.amount,
        method: paymentRequests.method,
        senderPhone: paymentRequests.senderPhone,
        trxId: paymentRequests.trxId,
        promoCode: paymentRequests.promoCode,
        status: paymentRequests.status,
        adminNote: paymentRequests.adminNote,
        createdAt: paymentRequests.createdAt,
        verifiedAt: paymentRequests.verifiedAt,
      })
      .from(paymentRequests)
      .where(conditions.length === 1 ? conditions[0] : or(...conditions))
      .orderBy(desc(paymentRequests.createdAt));
  } catch (error) {
    wrapDbError('listPaymentRequestsForUser', error);
  }
}

export async function createPaymentRequest(input: {
  userId: number | null;
  instituteName: string;
  teacherEmail: string;
  packageName: string;
  durationDays: number;
  amount: number;
  method: string;
  senderPhone: string;
  trxId: string;
  promoCode?: string | null;
}) {
  const [row] = await db
    .insert(paymentRequests)
    .values({
      id: generateId('payreq'),
      userId: input.userId,
      instituteName: input.instituteName.trim().slice(0, 160),
      teacherEmail: input.teacherEmail.trim().slice(0, 160),
      packageName: input.packageName.trim().toUpperCase().slice(0, 40),
      durationDays: input.durationDays,
      amount: input.amount,
      method: input.method.trim().slice(0, 40),
      senderPhone: input.senderPhone.trim().slice(0, 30),
      trxId: input.trxId.trim().toUpperCase().slice(0, 80),
      promoCode: input.promoCode ? input.promoCode.trim().toUpperCase().slice(0, 32) : null,
      status: 'PENDING',
    })
    .returning();
  return row;
}

export async function verifyPaymentRequest(
  paymentId: string,
  approve: boolean,
  adminNote: string | null,
  adminEmail: string,
) {
  return await db.transaction(async (tx) => {
    const nextStatus = approve ? 'APPROVED' : 'REJECTED';
    const cleanNote = adminNote ? adminNote.trim().slice(0, 300) : null;

    // Atomic transition from PENDING prevents double-approval race conditions
    const [updated] = await tx
      .update(paymentRequests)
      .set({
        status: nextStatus,
        adminNote: cleanNote,
        verifiedAt: new Date(),
      })
      .where(and(eq(paymentRequests.id, paymentId), eq(paymentRequests.status, 'PENDING')))
      .returning();

    if (!updated) {
      const [exists] = await tx
        .select({ id: paymentRequests.id, status: paymentRequests.status })
        .from(paymentRequests)
        .where(eq(paymentRequests.id, paymentId));
      if (!exists) {
        return { ok: false as const, code: 404, error: 'পেমেন্ট রিকোয়েস্ট পাওয়া যায়নি।' };
      }
      return {
        ok: false as const,
        code: 409,
        error: `এই পেমেন্টটি ইতিমধ্যে ${exists.status === 'APPROVED' ? 'অনুমোদিত' : 'বাতিল'} করা হয়েছে।`,
      };
    }

    if (approve) {
      const normalizedPlan = updated.packageName.trim().toLowerCase();
      const durationMs = Math.max(1, updated.durationDays) * 24 * 60 * 60 * 1000;
      const newExpiry = new Date(Date.now() + durationMs);

      if (updated.userId) {
        await tx
          .update(users)
          .set({
            plan: normalizedPlan,
            planExpiresAt: newExpiry,
            approved: true,
            statusNote: `TrxID: ${updated.trxId} যাচাইকৃত`,
          })
          .where(eq(users.id, updated.userId));
      } else if (updated.teacherEmail) {
        await tx
          .update(users)
          .set({
            plan: normalizedPlan,
            planExpiresAt: newExpiry,
            approved: true,
            statusNote: `TrxID: ${updated.trxId} যাচাইকৃত`,
          })
          .where(ilike(users.email, updated.teacherEmail));
      }

      if (updated.promoCode) {
        await tx
          .update(promoCodes)
          .set({
            usedCount: sql`${promoCodes.usedCount} + 1`,
          })
          .where(
            and(
              eq(promoCodes.code, updated.promoCode.toUpperCase()),
              sql`${promoCodes.usedCount} < ${promoCodes.maxUses}`,
            ),
          );
      }
    }

    await tx.insert(adminAuditLogs).values({
      adminEmail: adminEmail.trim().slice(0, 160),
      action: approve ? 'APPROVE_PAYMENT' : 'REJECT_PAYMENT',
      target: updated.trxId,
      details: `${updated.instituteName || updated.teacherEmail} — ${updated.packageName} (৳${updated.amount})${cleanNote ? ` | নোট: ${cleanNote}` : ''}`,
    });

    return { ok: true as const, payment: updated };
  });
}

export async function setUserPackageByAdmin(
  userId: number,
  plan: string,
  durationDays: number,
  approved: boolean,
  adminEmail: string,
) {
  try {
    const cleanPlan = ALLOWED_PACKAGE_PLANS.has(plan.trim())
      ? plan.trim().toLowerCase()
      : 'free';
    const isFree = cleanPlan === 'free';
    const expiresAt = isFree
      ? null
      : new Date(Date.now() + Math.max(1, Math.min(3650, Math.floor(durationDays))) * 86400000);

    const [updated] = await db
      .update(users)
      .set({
        plan: cleanPlan,
        planExpiresAt: expiresAt,
        approved,
      })
      .where(eq(users.id, userId))
      .returning();

    if (!updated) return null;

    await createAdminAuditLog(
      adminEmail,
      'SET_USER_PACKAGE',
      updated.email,
      `প্যাকেজ: ${cleanPlan.toUpperCase()}, মেয়াদ: ${isFree ? 'সীমাহীন' : `${durationDays} দিন`}, স্ট্যাটাস: ${approved ? 'সক্রিয়' : 'নিষ্ক্রিয়'}`,
    );
    return updated;
  } catch (error) {
    wrapDbError('setUserPackageByAdmin', error);
  }
}

export async function adjustUserOmrTokens(
  userId: number,
  delta: number,
  adminEmail: string,
) {
  try {
    const safeDelta = Math.trunc(delta);
    const [updated] = await db
      .update(users)
      .set({
        omrTokens: sql`GREATEST(0, ${users.omrTokens} + ${safeDelta})`,
      })
      .where(eq(users.id, userId))
      .returning();

    if (!updated) return null;

    await createAdminAuditLog(
      adminEmail,
      'ADJUST_OMR_TOKENS',
      updated.email,
      `OMR টোকেন ${safeDelta >= 0 ? `+${safeDelta}` : safeDelta} (বর্তমান ব্যালেন্স: ${updated.omrTokens})`,
    );
    return updated;
  } catch (error) {
    wrapDbError('adjustUserOmrTokens', error);
  }
}

export type BackupSection = 'users' | 'subjects' | 'questions' | 'billing' | 'full';

function parseSafeDate(value: unknown): Date | null {
  if (!value) return null;
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d;
}

function asTrimmedString(value: unknown, fallback = '', maxLen = 500): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function asFiniteNumber(value: unknown, fallback: number, min = 0, max = 1_000_000): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeStringArray(value: unknown, maxItems = 500): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, 300))
    .filter(Boolean)
    .slice(0, maxItems);
}

export async function exportBackupData(section: BackupSection, adminEmail: string) {
  try {
    const payload: Record<string, unknown> = {
      app: 'Ishkool Backup',
      version: 1,
      section,
      exportedAt: new Date().toISOString(),
    };

    if (section === 'users' || section === 'full') {
      payload.users = await db
        .select({
          uid: users.uid,
          name: users.name,
          email: users.email,
          institute: users.institute,
          role: users.role,
          plan: users.plan,
          planExpiresAt: users.planExpiresAt,
          omrTokens: users.omrTokens,
          classLimit: users.classLimit,
          approved: users.approved,
          statusNote: users.statusNote,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(asc(users.createdAt));
    }

    if (section === 'subjects' || section === 'full') {
      const dbSubjects = await db
        .select()
        .from(subjectCatalog)
        .orderBy(asc(subjectCatalog.className), asc(subjectCatalog.id));
      const dbSyllabus = await db
        .select()
        .from(syllabusItems)
        .orderBy(asc(syllabusItems.className), asc(syllabusItems.sortOrder), asc(syllabusItems.id));

      if (dbSubjects.length > 0) {
        payload.subjects = dbSubjects;
      } else {
        payload.subjects = Object.entries(CURRICULUM_3_TO_12).flatMap(([className, subs]) =>
          subs.map((s) => ({
            className,
            name: s.name,
            version: s.version,
            group: s.group,
            icon: s.icon,
            chapters: s.chapters,
          })),
        );
      }
      payload.syllabusItems = dbSyllabus;
    }

    if (section === 'questions' || section === 'full') {
      payload.questions = await db
        .select()
        .from(questions)
        .orderBy(asc(questions.createdAt));
    }

    if (section === 'billing' || section === 'full') {
      const [offerRows, promoRows, paymentRows, paymentRequestRows, planRows] =
        await Promise.all([
          db.select().from(offers).orderBy(asc(offers.createdAt)),
          db.select().from(promoCodes).orderBy(asc(promoCodes.createdAt)),
          db.select().from(payments).orderBy(asc(payments.createdAt)),
          db.select().from(paymentRequests).orderBy(asc(paymentRequests.createdAt)),
          db.select().from(subscriptionPlans).orderBy(asc(subscriptionPlans.sortOrder)),
        ]);
      payload.offers = offerRows;
      payload.promoCodes = promoRows;
      payload.payments = paymentRows;
      payload.paymentRequests = paymentRequestRows;
      payload.subscriptionPlans = planRows;
    }

    await createAdminAuditLog(
      adminEmail,
      'EXPORT_BACKUP',
      section,
      `ব্যাকআপ ডাউনলোড (${section})`,
    );

    return payload;
  } catch (error) {
    wrapDbError('exportBackupData', error);
  }
}

export async function restoreBackupData(
  section: BackupSection,
  rawPayload: Record<string, unknown>,
  adminEmail: string,
  adminUid: string,
) {
  try {
    const summary: Record<string, number> = {};

    // ১. ইউজার ও বিদ্যালয় প্রোফাইল ইমপোর্ট
    if ((section === 'users' || section === 'full') && Array.isArray(rawPayload.users)) {
      let countUsers = 0;
      for (const entry of rawPayload.users) {
        if (!entry || typeof entry !== 'object') continue;
        const u = entry as Record<string, unknown>;
        const email = asTrimmedString(u.email, '', 254).toLowerCase();
        if (!email || !email.includes('@')) continue;
        const uid = asTrimmedString(u.uid, '', 128) || `restored_${crypto.createHash('sha256').update(email).digest('hex').slice(0, 20)}`;
        const name = asTrimmedString(u.name, '', 160);
        const institute = typeof u.institute === 'string' ? u.institute.trim().slice(0, 250) : null;
        const classLimit = typeof u.classLimit === 'string' ? u.classLimit.trim().slice(0, 120) : null;
        const statusNote = typeof u.statusNote === 'string' ? u.statusNote.trim().slice(0, 500) : null;
        const plan = asTrimmedString(u.plan, 'free', 60).toLowerCase() || 'free';
        const planExpiresAt = parseSafeDate(u.planExpiresAt);
        const omrTokens = Math.trunc(asFiniteNumber(u.omrTokens, 10, 0, 1_000_000));
        const approved = typeof u.approved === 'boolean' ? u.approved : true;
        const rawRole = asTrimmedString(u.role, 'TEACHER', 20).toUpperCase();
        const role: 'ADMIN' | 'TEACHER' | 'STUDENT' =
          uid === adminUid
            ? 'ADMIN'
            : rawRole === 'ADMIN' || rawRole === 'STUDENT'
            ? rawRole
            : 'TEACHER';

        await db
          .insert(users)
          .values({
            uid,
            email,
            name,
            institute,
            role,
            plan,
            planExpiresAt,
            omrTokens,
            classLimit,
            approved,
            statusNote,
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: {
              email,
              ...(name ? { name } : {}),
              institute,
              plan,
              planExpiresAt,
              omrTokens,
              classLimit,
              approved,
              statusNote,
            },
          });
        countUsers++;
      }
      summary.users = countUsers;
    }

    // ২. সাবজেক্ট ও অধ্যায় ক্যাটালগ ইমপোর্ট
    if ((section === 'subjects' || section === 'full') && Array.isArray(rawPayload.subjects)) {
      let countSubjects = 0;
      for (const entry of rawPayload.subjects) {
        if (!entry || typeof entry !== 'object') continue;
        const s = entry as Record<string, unknown>;
        const className = asTrimmedString(s.className, '', 120);
        const name = asTrimmedString(s.name, '', 200);
        if (!className || !name) continue;
        const version = asTrimmedString(s.version, 'বাংলা ভার্শন', 80) || 'বাংলা ভার্শন';
        const group = asTrimmedString(s.group, 'আবশ্যিক', 80) || 'আবশ্যিক';
        const icon = asTrimmedString(s.icon, '📘', 16) || '📘';
        const chapters = sanitizeStringArray(s.chapters, 500);

        await db
          .insert(subjectCatalog)
          .values({ className, name, version, group, icon, chapters })
          .onConflictDoUpdate({
            target: [subjectCatalog.className, subjectCatalog.name],
            set: { version, group, icon, chapters },
          });
        countSubjects++;
      }
      summary.subjects = countSubjects;
    }

    // ৩. প্রশ্নব্যাংক ইমপোর্ট (৫০০টি করে ব্যাচ)
    if ((section === 'questions' || section === 'full') && Array.isArray(rawPayload.questions)) {
      const CHUNK = 500;
      let totalInserted = 0;
      const validList = rawPayload.questions.filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === 'object' && typeof (item as Record<string, unknown>).stem === 'string' && String((item as Record<string, unknown>).stem).trim().length > 0,
      );

      for (let i = 0; i < validList.length; i += CHUNK) {
        const chunk = validList.slice(i, i + CHUNK).map((q) => {
          const rawType = asTrimmedString(q.type, 'MCQ', 16).toUpperCase();
          const type: 'MCQ' | 'CQ' | 'SHORT' =
            rawType === 'CQ' ? 'CQ' : rawType === 'SHORT' ? 'SHORT' : 'MCQ';
          const rawNature = asTrimmedString(q.nature, 'THEORETICAL', 24).toUpperCase();
          const nature: 'THEORETICAL' | 'MATHEMATICAL' =
            rawNature === 'MATHEMATICAL' ? 'MATHEMATICAL' : 'THEORETICAL';
          const id = asTrimmedString(q.id, '', 128) || generateId('q');
          const options = Array.isArray(q.options)
            ? q.options.filter((opt): opt is string => typeof opt === 'string').slice(0, 8)
            : null;
          const correctAns =
            typeof q.correctAns === 'number' && Number.isInteger(q.correctAns) && q.correctAns >= 0 && q.correctAns < 8
              ? q.correctAns
              : null;
          const cqParts =
            q.cqParts && typeof q.cqParts === 'object' && !Array.isArray(q.cqParts)
              ? (q.cqParts as CqParts)
              : null;
          const cqAnswers =
            q.cqAnswers && typeof q.cqAnswers === 'object' && !Array.isArray(q.cqAnswers)
              ? (q.cqAnswers as CqAnswers)
              : null;

          return {
            id,
            className: asTrimmedString(q.className, 'নবম', 100) || 'নবম',
            subject: asTrimmedString(q.subject, 'সাধারণ', 160) || 'সাধারণ',
            chapter: asTrimmedString(q.chapter, 'সাধারণ', 240) || 'সাধারণ',
            topic: typeof q.topic === 'string' && q.topic.trim() ? q.topic.trim().slice(0, 200) : null,
            type,
            nature,
            sourceTag: typeof q.sourceTag === 'string' && q.sourceTag.trim() ? q.sourceTag.trim().slice(0, 200) : null,
            stem: String(q.stem).trim().slice(0, 10000),
            options,
            correctAns,
            cqParts,
            cqAnswers,
            explanation: typeof q.explanation === 'string' && q.explanation.trim() ? q.explanation.trim().slice(0, 10000) : null,
          };
        });

        const inserted = await db
          .insert(questions)
          .values(chunk)
          .onConflictDoNothing()
          .returning({ id: questions.id });
        totalInserted += inserted.length;
      }
      summary.questions = totalInserted;
    }

    // ৪. অফার, প্রমো কোড ও বিলিং ইমপোর্ট
    if (section === 'billing' || section === 'full') {
      if (Array.isArray(rawPayload.offers)) {
        let countOffers = 0;
        for (const entry of rawPayload.offers) {
          if (!entry || typeof entry !== 'object') continue;
          const o = entry as Record<string, unknown>;
          const title = asTrimmedString(o.title, '', 200);
          if (!title) continue;
          const id = asTrimmedString(o.id, '', 128) || generateId('off');
          const badgeText = asTrimmedString(o.badgeText, 'অফার', 80) || 'অফার';
          const bannerColor = asTrimmedString(o.bannerColor, 'amber', 32) || 'amber';
          const isActive = typeof o.isActive === 'boolean' ? o.isActive : true;

          await db
            .insert(offers)
            .values({ id, title, badgeText, bannerColor, isActive })
            .onConflictDoUpdate({
              target: offers.id,
              set: { title, badgeText, bannerColor, isActive },
            });
          countOffers++;
        }
        summary.offers = countOffers;
      }

      if (Array.isArray(rawPayload.promoCodes)) {
        let countPromos = 0;
        for (const entry of rawPayload.promoCodes) {
          if (!entry || typeof entry !== 'object') continue;
          const p = entry as Record<string, unknown>;
          const code = asTrimmedString(p.code, '', 60).toUpperCase();
          if (!code) continue;
          const id = asTrimmedString(p.id, '', 128) || generateId('promo');
          const rawType = asTrimmedString(p.discountType, 'PERCENT', 20).toUpperCase();
          const discountType = rawType === 'FLAT' ? 'FLAT' : 'PERCENT';
          const discountVal = asFiniteNumber(p.discountVal, 10, 0, discountType === 'PERCENT' ? 100 : 1_000_000);
          const maxUses = Math.trunc(asFiniteNumber(p.maxUses, 100, 1, 1_000_000));
          const usedCount = Math.trunc(asFiniteNumber(p.usedCount, 0, 0, 1_000_000));
          const isActive = typeof p.isActive === 'boolean' ? p.isActive : true;
          const expiresAt = parseSafeDate(p.expiresAt);

          await db
            .insert(promoCodes)
            .values({ id, code, discountType, discountVal, maxUses, usedCount, isActive, expiresAt })
            .onConflictDoUpdate({
              target: promoCodes.code,
              set: { discountType, discountVal, maxUses, isActive, expiresAt },
            });
          countPromos++;
        }
        summary.promoCodes = countPromos;
      }

      if (Array.isArray(rawPayload.paymentRequests)) {
        let countReq = 0;
        for (const entry of rawPayload.paymentRequests) {
          if (!entry || typeof entry !== 'object') continue;
          const pr = entry as Record<string, unknown>;
          const trxId = asTrimmedString(pr.trxId, '', 120);
          const packageName = asTrimmedString(pr.packageName, '', 160);
          if (!trxId || !packageName) continue;
          const id = asTrimmedString(pr.id, '', 128) || generateId('preq');
          const instituteName = asTrimmedString(pr.instituteName, '', 250);
          const teacherEmail = asTrimmedString(pr.teacherEmail, '', 254);
          const durationDays = Math.trunc(asFiniteNumber(pr.durationDays, 365, 1, 3650));
          const amount = asFiniteNumber(pr.amount, 0, 0, 10_000_000);
          const method = asTrimmedString(pr.method, 'bkash', 60) || 'bkash';
          const senderPhone = asTrimmedString(pr.senderPhone, '', 40);
          const promoCode = typeof pr.promoCode === 'string' && pr.promoCode.trim() ? pr.promoCode.trim().slice(0, 60) : null;
          const rawStatus = asTrimmedString(pr.status, 'PENDING', 24).toUpperCase();
          const status = rawStatus === 'APPROVED' || rawStatus === 'REJECTED' ? rawStatus : 'PENDING';
          const adminNote = typeof pr.adminNote === 'string' && pr.adminNote.trim() ? pr.adminNote.trim().slice(0, 500) : null;
          const verifiedAt = parseSafeDate(pr.verifiedAt);

          await db
            .insert(paymentRequests)
            .values({
              id,
              userId: null,
              instituteName,
              teacherEmail,
              packageName,
              durationDays,
              amount,
              method,
              senderPhone,
              trxId,
              promoCode,
              status,
              adminNote,
              verifiedAt,
            })
            .onConflictDoNothing({ target: paymentRequests.trxId });
          countReq++;
        }
        summary.paymentRequests = countReq;
      }

      if (Array.isArray(rawPayload.subscriptionPlans)) {
        let countPlans = 0;
        for (const entry of rawPayload.subscriptionPlans) {
          if (!entry || typeof entry !== 'object') continue;
          const pl = entry as Record<string, unknown>;
          const id = asTrimmedString(pl.id, '', 60);
          const nameBn = asTrimmedString(pl.nameBn, '', 160);
          if (!id || !nameBn || !pl.permissions || typeof pl.permissions !== 'object') continue;
          const perms = pl.permissions as Record<string, unknown>;
          await db
            .insert(subscriptionPlans)
            .values({
              id,
              nameBn,
              description: asTrimmedString(pl.description, '', 500),
              priceBdt: Math.trunc(asFiniteNumber(pl.priceBdt, 0, 0, 10_000_000)),
              periodLabel: asTrimmedString(pl.periodLabel, 'প্রতি মাস', 80),
              durationDays: Math.trunc(asFiniteNumber(pl.durationDays, 30, 1, 3650)),
              classLimit: asTrimmedString(pl.classLimit, 'সকল শ্রেণি', 120),
              isEnabled: typeof pl.isEnabled === 'boolean' ? pl.isEnabled : true,
              features: sanitizeStringArray(pl.features, 40),
              permissions: {
                allowPdfExport: Boolean(perms.allowPdfExport),
                allowOmr: Boolean(perms.allowOmr),
                allowOnlineExam: Boolean(perms.allowOnlineExam),
                allowWatermark: Boolean(perms.allowWatermark),
                allowSmartboard: Boolean(perms.allowSmartboard),
                allowUnlimitedQuestions: Boolean(perms.allowUnlimitedQuestions),
              },
              sortOrder: Math.trunc(asFiniteNumber(pl.sortOrder, 0, 0, 1000)),
            })
            .onConflictDoUpdate({
              target: subscriptionPlans.id,
              set: {
                nameBn,
                description: asTrimmedString(pl.description, '', 500),
                priceBdt: Math.trunc(asFiniteNumber(pl.priceBdt, 0, 0, 10_000_000)),
                periodLabel: asTrimmedString(pl.periodLabel, 'প্রতি মাস', 80),
                durationDays: Math.trunc(asFiniteNumber(pl.durationDays, 30, 1, 3650)),
                classLimit: asTrimmedString(pl.classLimit, 'সকল শ্রেণি', 120),
                isEnabled: typeof pl.isEnabled === 'boolean' ? pl.isEnabled : true,
                features: sanitizeStringArray(pl.features, 40),
                sortOrder: Math.trunc(asFiniteNumber(pl.sortOrder, 0, 0, 1000)),
                updatedAt: new Date(),
              },
            });
          countPlans++;
        }
        summary.subscriptionPlans = countPlans;
      }
    }

    const detailParts = Object.entries(summary)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');
    await createAdminAuditLog(
      adminEmail,
      'RESTORE_BACKUP',
      section,
      detailParts || 'কোনো নতুন রেকর্ড ইমপোর্ট হয়নি',
    );

    return summary;
  } catch (error) {
    wrapDbError('restoreBackupData', error);
  }
}

