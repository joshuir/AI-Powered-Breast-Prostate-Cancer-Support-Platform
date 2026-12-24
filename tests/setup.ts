import { randomBytes } from "node:crypto";
process.env.DATABASE_URL ??= "postgres://platform:local_only@localhost:5432/platform_test";
process.env.APP_ENCRYPTION_KEY ??= randomBytes(32).toString("base64");
process.env.APP_URL ??= "http://localhost:4200";
process.env.SETUP_TOKEN ??= "test-setup-code";
process.env.MAIL_MODE = "file";
