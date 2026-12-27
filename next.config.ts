import type { NextConfig } from "next";
const headers = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];
// On Vercel the public address is known at build time. APP_URL overrides it, for example for a custom domain.
const APP_URL = process.env.APP_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:4200");
const config: NextConfig = {
  env: { APP_URL },
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: { "/**": ["./preview-db.tar.gz", "./preview-db.key", "./node_modules/@electric-sql/pglite/dist/*.{wasm,data,js,tar.gz}"] },
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "5mb" } }, // medical documents up to 4 MB
  headers: async () => [{ source: "/(.*)", headers }, { source: "/visit/:id", headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(self), display-capture=(self), geolocation=()" }] }],
};
export default config;
