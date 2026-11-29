import { defineConfig } from "vitest/config";
import { fileURLToPath } from "url";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      // `server-only` throws outside the React Server Components bundler; stub it for tests.
      "server-only": fileURLToPath(new URL("./tests/stubs/server-only.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // Live AI tests live in tests/live and only run via `npm run test:ai-live`.
    include: process.argv.includes("tests/live") ? ["**/*.live.test.ts"] : ["tests/**/*.test.ts"],
    exclude: process.argv.includes("tests/live") ? ["**/node_modules/**"] : ["**/node_modules/**", "tests/live/**"],
  },
});
