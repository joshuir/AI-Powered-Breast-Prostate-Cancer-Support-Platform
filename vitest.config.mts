import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src"), "server-only": path.resolve(import.meta.dirname, "tests/empty.ts") } },
  test: { fileParallelism: false, setupFiles: ["tests/setup.ts"], coverage: { provider: "v8", include: ["src/server/**", "src/db/**"], reporter: ["text"] } },
});
