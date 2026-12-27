import { boolean, customType, index, integer, jsonb, pgEnum, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

const at = (name: string) => timestamp(name, { withTimezone: true });
const bytea = customType<{ data: Buffer; driverData: Uint8Array }>({ dataType: () => "bytea", fromDriver: (v) => Buffer.from(v), toDriver: (v) => v });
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
  demo: boolean("demo").notNull().default(false), // fictional account. Never mixes with real people (see src/server/demo.ts)
  createdAt: created(),
  deleteAfter: at("delete_after"), // set when someone asks to delete their account; removed by the daily clean-up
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
  editedAt: at("edited_at"),
  linkState: text("link_state"), // ok | blocked | broken, from the daily check
  linkCheckedAt: at("link_checked_at"),
  stamp: text("stamp"), // what the page said about its own last change
  changedAt: at("changed_at"), // the publisher changed the page since we last read it
});

export type Block = { id?: string; h?: string; p?: string; list?: string[]; urgent?: boolean; cite?: string[] };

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
  editedAt: at("edited_at"), // set when staff edit it here. The seed never overwrites an edited row
  hidden: boolean("hidden").notNull().default(false),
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
  // Public profile. Shown in the specialist directory only when `published` and verified.
  title: text("title").notNull().default("Dr"),
  bio: text("bio").notNull().default(""),
  cancers: jsonb("cancers").$type<string[]>().notNull().default([]),
  languages: jsonb("languages").$type<string[]>().notNull().default(["English"]),
  location: text("location").notNull().default(""),
  offersVirtual: boolean("offers_virtual").notNull().default(true),
  offersInPerson: boolean("offers_in_person").notNull().default(true),
  published: boolean("published").notNull().default(false),
  qualifications: text("qualifications").notNull().default(""), // e.g. MBChB, FWACS
  certifications: jsonb("certifications").$type<string[]>().notNull().default([]), // e.g. ESMO certification, with the year
  experienceYears: integer("experience_years"),
  affiliations: jsonb("affiliations").$type<string[]>().notNull().default([]), // hospitals they work at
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
  lastViewedAt: at("last_viewed_at"), // when the clinician last opened the record, to show what changed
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
  editedAt: at("edited_at"), // set when staff edit it here. The seed never overwrites an edited row
  hidden: boolean("hidden").notNull().default(false),
  seedKey: text("seed_key"), // the question as first written, so an edited one is not added twice
});

export const glossary = pgTable("glossary", {
  slug: text("slug").primaryKey(),
  term: text("term").notNull(),
  meaning: text("meaning").notNull(),
  specialtyId: uuid("specialty_id").references(() => specialties.id),
  sourceId: uuid("source_id").references(() => sources.id),
  category: text("category").notNull().default("General"),
  aliases: jsonb("aliases").$type<string[]>().notNull().default([]),
  related: jsonb("related").$type<string[]>().notNull().default([]),
  article: text("article"), // slug of the encyclopaedia entry this word belongs to
  editedAt: at("edited_at"), // set when staff edit it here. The seed never overwrites an edited row
  hidden: boolean("hidden").notNull().default(false),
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
  system: text("system"), // body system, for the encyclopaedia filter
  embedding: jsonb("embedding").$type<number[]>(), // only when an OpenAI key is set at build time
  meaning: jsonb("meaning").$type<number[]>(), // our own word-meaning vector, always present after a build
}, (t) => [index("search_vis_idx").on(t.visibility)]);

/** Daily totals only. No visitor, account or IP address is ever stored here. */
export const dailyCounts = pgTable("daily_counts", {
  day: text("day").notNull(),
  metric: text("metric").notNull(),
  label: text("label").notNull().default(""),
  count: integer("count").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.day, t.metric, t.label] })]);

/** Encyclopaedia entries: one per cancer type, plus key concepts. Seeded from src/content/cancers.ts. */
export const articles = pgTable("articles", {
  slug: text("slug").primaryKey(),
  kind: text("kind").notNull().default("cancer"), // cancer | concept
  title: text("title").notNull(),
  aliases: jsonb("aliases").$type<string[]>().notNull().default([]),
  system: text("system").notNull(),
  summary: text("summary").notNull(),
  facts: jsonb("facts").$type<[string, string][]>().notNull().default([]),
  body: jsonb("body").$type<Block[]>().notNull(),
  centre: text("centre"), // slug of a full specialty centre, when there is one
  related: jsonb("related").$type<string[]>().notNull().default([]),
  version: integer("version").notNull().default(1),
  review: reviewStatus("review").notNull().default("AWAITING_REVIEW"),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: at("reviewed_at"),
  sort: integer("sort").notNull().default(0),
  editedAt: at("edited_at"), // set when staff edit it here. The seed never overwrites an edited row
  hidden: boolean("hidden").notNull().default(false),
});
export const articleSources = pgTable("article_sources", {
  article: text("article").notNull().references(() => articles.slug, { onDelete: "cascade" }),
  sourceId: uuid("source_id").notNull().references(() => sources.id),
}, (t) => [primaryKey({ columns: [t.article, t.sourceId] })]);

// ---- Phase 2 to 5: patient records, assessments, appointments. Clinical text is sealed (AES-256-GCM). ----
export const profiles = pgTable("profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  dateOfBirth: text("date_of_birth"), // YYYY-MM-DD
  sex: text("sex"), // female | male | intersex | not_said
  phone: text("phone"),
  region: text("region"),
  updatedAt: at("updated_at").notNull().defaultNow(),
  health: text("health"), // sealed JSON: history, medicines, allergies and more (see HealthSchema)
  healthUpdatedAt: at("health_updated_at"),
  contact: text("contact"), // sealed JSON: emergency contact, language, preferred way to be contacted
});

export const urgencyEnum = pgEnum("urgency", ["EMERGENCY", "URGENT", "SOON", "ROUTINE"]);
export const assessments = pgTable("assessments", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientId: uuid("patient_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  urgency: urgencyEnum("urgency").notNull(),
  mode: text("mode").notNull(), // ai | practice
  model: text("model"),
  sealed: text("sealed").notNull(), // answers and result
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: at("reviewed_at"),
  reviewNote: text("review_note"), // sealed
  createdAt: created(),
}, (t) => [index("assessments_patient_idx").on(t.patientId, t.createdAt)]);

export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientId: uuid("patient_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  uploadedBy: uuid("uploaded_by").notNull().references(() => users.id),
  kind: text("kind").notNull(),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  data: text("data").notNull(), // sealed base64
  note: text("note").notNull().default(""),
  studyDate: text("study_date"), // YYYY-MM-DD, when the scan or test was done
  bodyPart: text("body_part").notNull().default(""),
  createdAt: created(),
  ready: boolean("ready").notNull().default(true), // false while a large file is still arriving
}, (t) => [index("documents_patient_idx").on(t.patientId)]);

/** A clinician's feedback on one document, with optional numbered marks on an image. Both sealed. */
export const documentReviews = pgTable("document_reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  documentId: uuid("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").notNull().references(() => users.id),
  body: text("body").notNull(),
  marks: text("marks"), // sealed JSON [{ x, y, label }] with x and y from 0 to 1
  createdAt: created(),
}, (t) => [index("document_reviews_doc_idx").on(t.documentId)]);

export const clinicalNotes = pgTable("clinical_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientId: uuid("patient_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").notNull().references(() => users.id),
  shared: boolean("shared").notNull().default(false), // shown to the patient
  body: text("body").notNull(), // sealed
  createdAt: created(),
}, (t) => [index("notes_patient_idx").on(t.patientId)]);

export const followUps = pgTable("follow_ups", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientId: uuid("patient_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").notNull().references(() => users.id),
  title: text("title").notNull(),
  detail: text("detail").notNull().default(""),
  dueOn: text("due_on").notNull(), // YYYY-MM-DD
  doneAt: at("done_at"),
  createdAt: created(),
  remindedOn: text("reminded_on"), // YYYY-MM-DD of the last reminder
}, (t) => [index("follow_patient_idx").on(t.patientId)]);

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  body: text("body").notNull(), // never clinical detail: it may be emailed
  url: text("url"),
  readAt: at("read_at"),
  createdAt: created(),
}, (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)]);

/** Weekly opening hours. Minutes after midnight, Accra time (GMT, no daylight saving). */
export const availability = pgTable("availability", {
  id: uuid("id").primaryKey().defaultRandom(),
  practitionerId: uuid("practitioner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  weekday: integer("weekday").notNull(), // 0 Sunday to 6 Saturday
  startMin: integer("start_min").notNull(),
  endMin: integer("end_min").notNull(),
  slotMin: integer("slot_min").notNull().default(30),
  mode: text("mode").notNull().default("BOTH"), // BOTH | VIRTUAL | IN_PERSON
}, (t) => [index("availability_idx").on(t.practitionerId)]);

export const apptMode = pgEnum("appt_mode", ["VIRTUAL", "IN_PERSON"]);
export const apptStatus = pgEnum("appt_status", ["CONFIRMED", "CANCELLED", "COMPLETED", "MISSED"]);
export const appointments = pgTable("appointments", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientId: uuid("patient_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  practitionerId: uuid("practitioner_id").notNull().references(() => users.id),
  startsAt: at("starts_at").notNull(),
  endsAt: at("ends_at").notNull(),
  mode: apptMode("mode").notNull(),
  status: apptStatus("status").notNull().default("CONFIRMED"),
  reason: text("reason").notNull().default(""), // sealed
  location: text("location").notNull().default(""),
  videoLink: text("video_link").notNull().default(""),
  cancelledBy: uuid("cancelled_by").references(() => users.id),
  cancelReason: text("cancel_reason"),
  reminderSentAt: at("reminder_sent_at"), // no longer used: see `reminders`
  createdAt: created(),
}, (t) => [index("appt_patient_idx").on(t.patientId, t.startsAt), index("appt_practitioner_idx").on(t.practitionerId, t.startsAt)]);

/** One row for each reminder a person should get about an appointment. Rebuilt by planReminders in src/server/reminders.ts. */
export const reminders = pgTable("reminders", {
  id: uuid("id").primaryKey().defaultRandom(),
  appointmentId: uuid("appointment_id").notNull().references(() => appointments.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  minutes: integer("minutes").notNull(), // how long before the appointment
  dueAt: at("due_at").notNull(),
  sentAt: at("sent_at"),
  emailId: text("email_id"), // set when the email provider already holds this email and will send it on time
}, (t) => [uniqueIndex("reminders_once_idx").on(t.appointmentId, t.userId, t.minutes), index("reminders_due_idx").on(t.dueAt)]);

/** No row means the defaults in src/content/reminders.ts. */
export const reminderPrefs = pgTable("reminder_prefs", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  minutes: jsonb("minutes").$type<number[]>().notNull(),
  inApp: boolean("in_app").notNull().default(true),
  email: boolean("email").notNull().default(true),
});

/** Profile photographs: a small square JPEG made in the browser, sealed like other personal data. */
export const photos = pgTable("photos", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  data: text("data").notNull(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

/** Large files are kept in sealed pieces, so an MRI or CT file can be sent and read a little at a time. */
export const documentParts = pgTable("document_parts", {
  documentId: uuid("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
  n: integer("n").notNull(),
  size: integer("size").notNull(),
  data: bytea("data").notNull(),
}, (t) => [primaryKey({ columns: [t.documentId, t.n] })]);

/** Private messages between one patient and one clinician. Message text is sealed. */
export const conversations = pgTable("conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientId: uuid("patient_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  practitionerId: uuid("practitioner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: created(),
  lastAt: at("last_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("conversations_pair_idx").on(t.patientId, t.practitionerId), index("conversations_practitioner_idx").on(t.practitionerId, t.lastAt)]);
export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(), // sealed
  documentId: uuid("document_id").references(() => documents.id, { onDelete: "set null" }),
  readAt: at("read_at"),
  createdAt: created(),
}, (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)]);

/** Short-lived set-up notes that let two browsers connect a video visit directly. Never the call itself. Deleted within a day. */
export const callSignals = pgTable("call_signals", {
  id: serial("id").primaryKey(),
  appointmentId: uuid("appointment_id").notNull().references(() => appointments.id, { onDelete: "cascade" }),
  fromId: uuid("from_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  createdAt: created(),
}, (t) => [index("call_signals_idx").on(t.appointmentId, t.id)]);

/** Every saved version of a page, word, question or source, so any change can be seen and undone. */
export const contentRevisions = pgTable("content_revisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(), // article | topic | term | faq | source | setting
  ref: text("ref").notNull(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
  author: text("author").notNull(),
  note: text("note").notNull().default(""),
  createdAt: created(),
}, (t) => [index("content_revisions_idx").on(t.kind, t.ref, t.createdAt)]);
export const siteSettings = pgTable("site_settings", { key: text("key").primaryKey(), value: text("value").notNull(), updatedAt: at("updated_at").notNull().defaultNow() });

/** Word meanings for search, worked out from our own pages at build time (src/server/meaning.ts). */
export const searchWords = pgTable("search_words", { word: text("word").primaryKey(), v: jsonb("v").$type<number[]>().notNull() });
