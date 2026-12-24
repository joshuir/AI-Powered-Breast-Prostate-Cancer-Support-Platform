import "server-only";
import { sql as raw } from "drizzle-orm";
import { db } from "@/db";
import { sha256 } from "./crypto";

/** True while under the limit. Keys are hashed, so no email or IP address is stored. */
export async function allow(key: string, limit: number, minutes: number) {
  const rows = await db.execute<{ count: number }>(raw`
    insert into rate_limits (key, count, reset_at) values (${sha256(key)}, 1, now() + make_interval(mins => ${minutes}))
    on conflict (key) do update set
      count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
      reset_at = case when rate_limits.reset_at < now() then excluded.reset_at else rate_limits.reset_at end
    returning count`);
  return Number(rows[0].count) <= limit;
}
export const clearLimit = (key: string) => db.execute(raw`delete from rate_limits where key = ${sha256(key)}`);
