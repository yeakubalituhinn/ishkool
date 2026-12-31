import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const roleEnum = pgEnum('Role', ['ADMIN', 'TEACHER', 'STUDENT']);
export const questionTypeEnum = pgEnum('QuestionType', ['MCQ', 'CQ', 'SHORT']);
export const questionNatureEnum = pgEnum('QuestionNature', ['THEORETICAL', 'MATHEMATICAL']);
export const paymentStatusEnum = pgEnum('PaymentStatus', ['PENDING', 'PAID', 'FAILED', 'CANCELLED']);

export interface CqParts {
  k: string;
  kh: string;
  g: string;
  gh: string;
}

export interface CqAnswers {
  k?: string;
  kh?: string;
  g?: string;
  gh?: string;
}

export interface PlanPermissions {
  allowPdfExport: boolean;
  allowOmr: boolean;
  allowOnlineExam: boolean;
  allowWatermark: boolean;
  allowSmartboard: boolean;
  allowUnlimitedQuestions: boolean;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  name: text('name').notNull().default(''),
  email: text('email').notNull(),
  institute: text('institute'),
  role: roleEnum('role').notNull().default('TEACHER'),
  plan: text('plan').notNull().default('free'),
  planExpiresAt: timestamp('plan_expires_at'),
  omrTokens: integer('omr_tokens').notNull().default(10),
  classLimit: text('class_limit'),
  approved: boolean('approved').notNull().default(true),
  statusNote: text('status_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const syllabusItems = pgTable('syllabus_items', {
  id: serial('id').primaryKey(),
  className: text('class_name').notNull(),
  subject: text('subject').notNull(),
  chapter: text('chapter').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const subjectCatalog = pgTable(
  'subject_catalog',
  {
    id: serial('id').primaryKey(),
    className: text('class_name').notNull(),
    name: text('name').notNull(),
    version: text('version').notNull().default('বাংলা ভার্শন'),
    group: text('group_name').notNull().default('আবশ্যিক'),
    icon: text('icon').notNull().default('📘'),
    chapters: jsonb('chapters').$type<string[]>().notNull().default([]),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('subject_catalog_class_name_uidx').on(table.className, table.name),
  ],
);

export const subscriptionPlans = pgTable('subscription_plans', {
  id: text('id').primaryKey(),
  nameBn: text('name_bn').notNull(),
  description: text('description').notNull().default(''),
  priceBdt: integer('price_bdt').notNull().default(0),
  periodLabel: text('period_label').notNull().default('প্রতি মাস'),
  durationDays: integer('duration_days').notNull().default(30),
  classLimit: text('class_limit').notNull().default('সকল শ্রেণি'),
  isEnabled: boolean('is_enabled').notNull().default(true),
  features: jsonb('features').$type<string[]>().notNull().default([]),
  permissions: jsonb('permissions').$type<PlanPermissions>().notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const supportFaqs = pgTable('support_faqs', {
  id: serial('id').primaryKey(),
  category: text('category').notNull().default('সাধারণ'),
  question: text('question').notNull(),
  answer: text('answer').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const questions = pgTable('questions', {
  id: text('id').primaryKey(),
  className: text('class_name').notNull(),
  subject: text('subject').notNull(),
  chapter: text('chapter').notNull(),
  topic: text('topic'),
  type: questionTypeEnum('type').notNull().default('MCQ'),
  nature: questionNatureEnum('nature').notNull().default('THEORETICAL'),
  sourceTag: text('source_tag'),
  stem: text('stem').notNull(),
  options: jsonb('options').$type<string[] | null>(),
  correctAns: integer('correct_ans'),
  cqParts: jsonb('cq_parts').$type<CqParts | null>(),
  cqAnswers: jsonb('cq_answers').$type<CqAnswers | null>(),
  explanation: text('explanation'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const questionSets = pgTable('question_sets', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  institute: text('institute').notNull(),
  className: text('class_name').notNull(),
  subject: text('subject').notNull(),
  setCode: text('set_code').notNull().default('ক'),
  durationMin: integer('duration_min').notNull().default(30),
  totalMarks: integer('total_marks').notNull().default(25),
  questionIds: text('question_ids').array().notNull().default([]),
  teacherId: integer('teacher_id')
    .references(() => users.id)
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const batches = pgTable('batches', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  teacherId: integer('teacher_id')
    .references(() => users.id)
    .notNull(),
});

export const onlineExams = pgTable('online_exams', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  shareSlug: text('share_slug').notNull().unique(),
  whiteLabel: boolean('white_label').notNull().default(false),
  durationMin: integer('duration_min').notNull(),
  negativeMarking: real('negative_marking').notNull().default(0.25),
  questionIds: text('question_ids').array().notNull().default([]),
  batchId: text('batch_id').references(() => batches.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const submissions = pgTable('submissions', {
  id: text('id').primaryKey(),
  examId: text('exam_id')
    .references(() => onlineExams.id)
    .notNull(),
  studentName: text('student_name').notNull(),
  studentRoll: text('student_roll').notNull(),
  answers: jsonb('answers').$type<Record<string, number>>().notNull(),
  score: real('score').notNull(),
  correct: integer('correct').notNull(),
  wrong: integer('wrong').notNull(),
  skipped: integer('skipped').notNull(),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
});

export const payments = pgTable('payments', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  planId: text('plan_id').notNull(),
  planName: text('plan_name').notNull(),
  classLimit: text('class_limit'),
  amount: integer('amount').notNull(),
  currency: text('currency').notNull().default('BDT'),
  status: paymentStatusEnum('status').notNull().default('PENDING'),
  valId: text('val_id'),
  bankTranId: text('bank_tran_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const offers = pgTable('offers', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  badgeText: text('badge_text').notNull(),
  bannerColor: text('banner_color').notNull().default('amber'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const promoCodes = pgTable('promo_codes', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  discountType: text('discount_type').notNull().default('PERCENT'),
  discountVal: real('discount_val').notNull(),
  maxUses: integer('max_uses').notNull().default(100),
  usedCount: integer('used_count').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const paymentRequests = pgTable('payment_requests', {
  id: text('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  instituteName: text('institute_name').notNull().default(''),
  teacherEmail: text('teacher_email').notNull().default(''),
  packageName: text('package_name').notNull(),
  durationDays: integer('duration_days').notNull().default(365),
  amount: real('amount').notNull(),
  method: text('method').notNull(),
  senderPhone: text('sender_phone').notNull(),
  trxId: text('trx_id').notNull().unique(),
  promoCode: text('promo_code'),
  status: text('status').notNull().default('PENDING'),
  adminNote: text('admin_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  verifiedAt: timestamp('verified_at'),
});

export const adminAuditLogs = pgTable('admin_audit_logs', {
  id: serial('id').primaryKey(),
  adminEmail: text('admin_email').notNull(),
  action: text('action').notNull(),
  target: text('target').notNull(),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  questionSets: many(questionSets),
  batches: many(batches),
  payments: many(payments),
  paymentRequests: many(paymentRequests),
}));

export const paymentRequestsRelations = relations(paymentRequests, ({ one }) => ({
  user: one(users, {
    fields: [paymentRequests.userId],
    references: [users.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  user: one(users, {
    fields: [payments.userId],
    references: [users.id],
  }),
}));

export const questionSetsRelations = relations(questionSets, ({ one }) => ({
  teacher: one(users, {
    fields: [questionSets.teacherId],
    references: [users.id],
  }),
}));

export const batchesRelations = relations(batches, ({ one, many }) => ({
  teacher: one(users, {
    fields: [batches.teacherId],
    references: [users.id],
  }),
  exams: many(onlineExams),
}));

export const onlineExamsRelations = relations(onlineExams, ({ one, many }) => ({
  batch: one(batches, {
    fields: [onlineExams.batchId],
    references: [batches.id],
  }),
  submissions: many(submissions),
}));

export const submissionsRelations = relations(submissions, ({ one }) => ({
  exam: one(onlineExams, {
    fields: [submissions.examId],
    references: [onlineExams.id],
  }),
}));
