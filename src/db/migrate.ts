import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db, sql } from ".";
migrate(db, { migrationsFolder: "drizzle" }).then(() => sql.end()).then(() => console.log("Migrated"), (e) => { console.error(e); process.exit(1); });
