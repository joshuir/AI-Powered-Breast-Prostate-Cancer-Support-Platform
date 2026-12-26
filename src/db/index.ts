import "server-only";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { drizzle as overPglite } from "drizzle-orm/pglite";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * With DATABASE_URL set, this is the real database.
 * Without it, the public pages run on a small built-in copy, loaded fresh each time the server starts.
 * Nothing entered there would last, so real accounts and forms stay closed (see `accountsOpen`).
 * The fictional demo accounts work in both (see `demoOn` and src/server/demo.ts).
 */
const url = process.env.DATABASE_URL;
export const accountsOpen = Boolean(url);
/** Demo accounts are on while this is a test version. They stop at launch, or with DEMO_ACCOUNTS=off. */
export const demoOn = process.env.DEMO_ACCOUNTS !== "off" && process.env.SITE_INDEXABLE !== "true";
/** Signed-in pages have data to work with. Without a real database, anyone signed in is a demo account. */
export const dataOpen = accountsOpen || demoOn;

type Store = { __sql?: postgres.Sql; __lite?: PGlite };
const store = globalThis as unknown as Store;

function real(address: string) {
  const u = new URL(address);
  u.searchParams.delete("channel_binding"); // some hosts add options this driver does not know
  u.searchParams.delete("sslmode");
  const local = ["localhost", "127.0.0.1"].includes(u.hostname);
  return postgres(u.toString(), { max: process.env.VERCEL ? 3 : 10, prepare: !process.env.VERCEL, idle_timeout: 20, ssl: local ? false : "verify-full" });
}
function builtIn() {
  const file = path.join(process.cwd(), "preview-db.tar.gz");
  const saved = existsSync(file) ? new Blob([new Uint8Array(readFileSync(file))]) : undefined;
  return new PGlite({ loadDataDir: saved, extensions: { pg_trgm } });
}

export type Db = PostgresJsDatabase<typeof schema>;
export const sql = url ? (store.__sql ??= real(url)) : (undefined as unknown as postgres.Sql);
export const lite = url ? undefined : (store.__lite ??= builtIn());
export const db: Db = (() => {
  if (!lite) return drizzle(sql, { schema });
  const d = overPglite(lite, { schema }), run = d.execute.bind(d);
  // same result shape as the real driver: a list of rows
  Object.assign(d, { execute: async (q: Parameters<typeof run>[0]) => (await run(q)).rows });
  return d as unknown as Db;
})();
