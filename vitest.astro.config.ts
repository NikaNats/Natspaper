import { getViteConfig } from "astro/config";
import path from "node:path";

// Component tests render .astro files through the Astro Container API, which
// needs Astro's own Vite plugins (unlike the plain unit-test config).
export default getViteConfig({
  resolve: {
    alias: { "@tests": path.resolve(import.meta.dirname, "./tests") },
  },
  test: {
    globals: true,
    environment: "node",
    include: ["tests/component/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "lcov"],
      // Separate from the unit report (coverage/lcov.info); Sonar reads both.
      reportsDirectory: "coverage/component",
      // Server-rendered component logic (frontmatter and template branches).
      // Client <script> behaviour is exercised by Playwright, not here.
      include: ["src/components/**/*.astro"],
      thresholds: {
        lines: 75,
        statements: 75,
        functions: 75,
        branches: 70,
      },
    },
  },
} as Parameters<typeof getViteConfig>[0]);
