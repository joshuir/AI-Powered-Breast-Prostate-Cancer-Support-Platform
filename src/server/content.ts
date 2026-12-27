import "server-only";
import { cache } from "react";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { faqs, sources, specialties, specialtyItems, topics, topicSources, users } from "@/db/schema";

export const getSpecialties = cache(() => db.select().from(specialties).where(eq(specialties.status, "LIVE")).orderBy(asc(specialties.sort)));
export const getSpecialty = cache(async (slug: string) => (await getSpecialties()).find((s) => s.slug === slug));
export const getTopics = cache((specialtyId: string) => db.select().from(topics).where(and(eq(topics.specialtyId, specialtyId), eq(topics.hidden, false))).orderBy(asc(topics.sort)));
export const getItems = cache((specialtyId: string) => db.select().from(specialtyItems).where(eq(specialtyItems.specialtyId, specialtyId)).orderBy(asc(specialtyItems.sort)));
export const getFaqs = cache(() => db.select().from(faqs).where(eq(faqs.hidden, false)).orderBy(asc(faqs.sort)));
export const getTopic = cache(async (centre: string, slug: string) => {
  const s = await getSpecialty(centre);
  if (!s) return null;
  const [t] = await db.select().from(topics).where(and(eq(topics.specialtyId, s.id), eq(topics.slug, slug)));
  if (!t || t.hidden) return null;
  const links = await db.select().from(topicSources).where(eq(topicSources.topicId, t.id));
  const found = links.length ? await db.select().from(sources).where(inArray(sources.id, links.map((l) => l.sourceId))) : [];
  const order = [...new Set(t.body.flatMap((b) => b.cite ?? []))];
  const refs = order.map((k) => found.find((f) => f.key === k)!).filter(Boolean);
  const reviewer = t.reviewedBy ? (await db.select({ name: users.name }).from(users).where(eq(users.id, t.reviewedBy)))[0]?.name : null;
  return { specialty: s, topic: t, refs, reviewer };
});
