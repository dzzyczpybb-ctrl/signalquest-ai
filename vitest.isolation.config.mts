import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Talks to the real development database, so it only runs when asked:
// npm run test:isolation
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    include: ["tests/isolation/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
