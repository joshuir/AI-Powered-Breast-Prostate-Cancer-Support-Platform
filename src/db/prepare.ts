// Runs before each hosted build: brings the real database up to date, or makes the built-in copy.
import { rmSync, writeFileSync } from "node:fs";
const FILE = "preview-db.tar.gz", folder = { migrationsFolder: "drizzle" };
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
    await sql.end();
    console.log("Database is up to date.");
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
