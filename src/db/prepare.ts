// Runs before each hosted build: brings the real database up to date, or makes the built-in copy.
import { rmSync, writeFileSync } from "node:fs";
const FILE = "preview-db.tar.gz", folder = { migrationsFolder: "drizzle" };
/** With an OpenAI key, gives every public document an embedding for meaning-based search. Skipped otherwise. */
async function embedPublic(db: Awaited<typeof import(".")>["db"]) {
  if (!process.env.OPENAI_API_KEY) return console.log("No OPENAI_API_KEY: meaning-based search is off.");
  const { embed } = await import("@/server/ai");
  const { searchDocuments } = await import("./schema");
  const { and, eq, isNull } = await import("drizzle-orm");
  const todo = await db.select().from(searchDocuments).where(and(eq(searchDocuments.visibility, "PUBLIC"), isNull(searchDocuments.embedding)));
  if (!todo.length) return console.log("Embeddings are up to date.");
  try {
    const vs = await embed(todo.map((d) => `${d.title}. ${d.summary}. ${d.body}`));
    for (const [i, d] of todo.entries()) await db.update(searchDocuments).set({ embedding: vs[i] }).where(eq(searchDocuments.id, d.id));
    console.log(`Embedded ${todo.length} documents.`);
  } catch (e) { console.log("Embeddings skipped:", (e as Error).message); } // the site still works with word search
}
async function main() {
  rmSync(FILE, { force: true });
  const { db, sql, lite } = await import(".");
  const { seed } = await import("./seed");
  if (lite) {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const { drizzle } = await import("drizzle-orm/pglite");
    await migrate(drizzle(lite), folder);
    await seed();
    writeFileSync(FILE, Buffer.from(await (await lite.dumpDataDir("gzip")).arrayBuffer()));
    await lite.close();
    console.log("No DATABASE_URL: built-in copy made. Accounts stay closed.");
  } else {
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    await migrate(db, folder);
    await seed();
    await embedPublic(db);
    await sql.end();
    console.log("Database is up to date.");
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
