import { boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

const at = (name: string) => timestamp(name, { withTimezone: true });
const created = () => at("created_at").notNull().defaultNow();

export const roleEnum = pgEnum("role", ["SUPER_ADMIN", "PLATFORM_ADMIN", "CLINICAL_ADMIN", "DOCTOR", "RADIOLOGIST", "SPECIALIST_NURSE", "COORDINATOR", "SUPPORT", "PATIENT"]);
export const userStatus = pgEnum("user_status", ["INVITED", "ACTIVE", "SUSPENDED"]);
export const tokenKind = pgEnum("token_kind", ["VERIFY_EMAIL", "RESET_PASSWORD", "INVITE"]);
export const specialtyStatus = pgEnum("specialty_status", ["DRAFT", "LIVE", "RETIRED"]);
export const reviewStatus = pgEnum("review_status", ["AWAITING_REVIEW", "APPROVED", "OUTDATED"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(), // always stored lower case
  name: text("name").notNull(),
  role: roleEnum("role").notNull().default("PATIENT"),
  status: userStatus("status").notNull().default("ACTIVE"),
  passwordHash: text("password_hash"),
  emailVerifiedAt: at("email_verified_at"),
  mfaSecret: text("mfa_secret"), // encrypted
  mfaEnabledAt: at("mfa_enabled_at"),
  mfaLastStep: integer("mfa_last_step"), // stops a code being used twice
  createdAt: created(),
}, (t) => [uniqueIndex("users_email_idx").on(t.email)]);

export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  mfaPassed: boolean("mfa_passed").notNull().default(false),
  userAgent: text("user_agent"),
  createdAt: created(),
  lastSeenAt: at("last_seen_at").notNull().defaultNow(),
  expiresAt: at("expires_at").notNull(),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const recoveryCodes = pgTable("recovery_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").notNull(),
  usedAt: at("used_at"),
});

export const authTokens = pgTable("auth_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: tokenKind("kind").notNull(),
  expiresAt: at("expires_at").notNull(),
  usedAt: at("used_at"),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: at("reset_at").notNull(),
});

/** Append-only: a database trigger refuses UPDATE and DELETE. Never put clinical detail in `detail`. */
export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id"),
  actorLabel: text("actor_label").notNull(),
  action: text("action").notNull(),
  subjectType: text("subject_type"),
  subjectId: text("subject_id"),
  detail: jsonb("detail").$type<Record<string, string | number | boolean | null>>(),
  createdAt: created(),
}, (t) => [index("audit_created_idx").on(t.createdAt)]);

/** One row per cancer category. New categories are added as data, not code. */
export const specialties = pgTable("specialties", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(), // "Breast cancer"
  centreName: text("centre_name").notNull(),
  intro: text("intro").notNull(),
  theme: text("theme").notNull(), // key of a colour theme in the design system
  status: specialtyStatus("status").notNull().default("DRAFT"),
  sort: integer("sort").notNull().default(0),
});

/** Symptoms, risk factors, document types, practitioner types and so on, per specialty. */
export const specialtyItems = pgTable("specialty_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  specialtyId: uuid("specialty_id").notNull().references(() => specialties.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  label: text("label").notNull(),
  sort: integer("sort").notNull().default(0),
}, (t) => [index("specialty_items_idx").on(t.specialtyId, t.kind)]);

export const sources = pgTable("sources", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  organisation: text("organisation").notNull(),
  title: text("title").notNull(),
  url: text("url").notNull(),
  published: text("published"), // as stated by the publisher; null when no date is given
  checkedOn: text("checked_on").notNull(), // ISO date we last read it
  review: reviewStatus("review").notNull().default("AWAITING_REVIEW"),
});

export type Block = { h?: string; p?: string; list?: string[]; urgent?: boolean; cite?: string[] };

export const topics = pgTable("topics", {
  id: uuid("id").primaryKey().defaultRandom(),
  specialtyId: uuid("specialty_id").notNull().references(() => specialties.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  group: text("group").notNull(), // Understand | Find out | Treat and recover
  summary: text("summary").notNull(),
  body: jsonb("body").$type<Block[]>().notNull(),
  version: integer("version").notNull().default(1),
  review: reviewStatus("review").notNull().default("AWAITING_REVIEW"),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: at("reviewed_at"),
  sort: integer("sort").notNull().default(0),
}, (t) => [uniqueIndex("topics_slug_idx").on(t.specialtyId, t.slug)]);

export const topicSources = pgTable("topic_sources", {
  topicId: uuid("topic_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
  sourceId: uuid("source_id").notNull().references(() => sources.id),
}, (t) => [primaryKey({ columns: [t.topicId, t.sourceId] })]);

export const practitioners = pgTable("practitioners", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  profession: text("profession").notNull(),
  registrationBody: text("registration_body").notNull(),
  registrationNumber: text("registration_number").notNull(),
  verifiedAt: at("verified_at"),
  verifiedBy: uuid("verified_by").references(() => users.id),
});

/** Who is responsible for a patient. Clinical record access depends on an open row here. */
export const careAssignments = pgTable("care_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientId: uuid("patient_id").notNull().references(() => users.id),
  practitionerId: uuid("practitioner_id").notNull().references(() => users.id),
  specialtyId: uuid("specialty_id").notNull().references(() => specialties.id),
  assignedBy: uuid("assigned_by").references(() => users.id),
  startedAt: at("started_at").notNull().defaultNow(),
  endedAt: at("ended_at"),
}, (t) => [index("care_patient_idx").on(t.patientId), index("care_practitioner_idx").on(t.practitionerId)]);

export const consents = pgTable("consents", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // terms | health_data
  version: text("version").notNull(),
  givenAt: at("given_at").notNull().defaultNow(),
  withdrawnAt: at("withdrawn_at"),
});

export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  topic: text("topic").notNull(),
  message: text("message").notNull(),
  handledAt: at("handled_at"),
  handledBy: uuid("handled_by").references(() => users.id),
  createdAt: created(),
});

export const faqs = pgTable("faqs", {
  id: uuid("id").primaryKey().defaultRandom(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  sort: integer("sort").notNull().default(0),
});

export const glossary = pgTable("glossary", {
  slug: text("slug").primaryKey(),
  term: text("term").notNull(),
  meaning: text("meaning").notNull(),
  specialtyId: uuid("specialty_id").references(() => specialties.id),
  sourceId: uuid("source_id").references(() => sources.id),
});

/**
 * One index for everything that can be searched. `visibility` decides who can match a row:
 *  PUBLIC  anyone
 *  STAFF   people holding `permission`
 *  PATIENT the patient in `patientId`, and clinicians with an open care assignment for them
 */
export const visibilityEnum = pgEnum("visibility", ["PUBLIC", "STAFF", "PATIENT"]);
export const searchDocuments = pgTable("search_documents", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(), // topic | faq | term | page | person | record | appointment
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  body: text("body").notNull(),
  url: text("url").notNull(),
  specialty: text("specialty"),
  visibility: visibilityEnum("visibility").notNull(),
  permission: text("permission"),
  patientId: uuid("patient_id").references(() => users.id, { onDelete: "cascade" }),
}, (t) => [index("search_vis_idx").on(t.visibility)]);

/** Daily totals only. No visitor, account or IP address is ever stored here. */
export const dailyCounts = pgTable("daily_counts", {
  day: text("day").notNull(),
  metric: text("metric").notNull(),
  label: text("label").notNull().default(""),
  count: integer("count").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.day, t.metric, t.label] })]);
