import { defineConfig, devices, type Project } from "@playwright/test";

/**
 * Playwright configuration: E2E, cross-browser and visual regression
 *
 * Two targets, picked with E2E_TARGET:
 *
 *  - prod (default in CI): the production build in `dist/`, served by
 *    scripts/serve-dist.js with the real vercel.json headers (CSP, redirects).
 *    This is what ships, so this is what CI tests. Runs everything except
 *    `@fixtures`.
 *  - dev (default locally): the Astro dev server with SHOW_DRAFTS=true. Draft
 *    posts are the fixtures for MathML, series, bibliography and pagination,
 *    and production builds never include them, so tests tagged `@fixtures`
 *    run here. `@prod` and `@visual` tests need the build and are skipped.
 *
 * Tags:  @fixtures  needs draft fixture posts (dev only)
 *        @prod      checks the built artifact (prod only)
 *        @visual    pixel baselines (prod only, `visual-*` projects only)
 *
 * Browsers: Chromium, Firefox and WebKit on desktop, plus Pixel 7 (Chromium)
 * and iPhone 15 (WebKit, i.e. Mobile Safari). CI runs them in the official
 * Playwright container whose tag matches @playwright/test, so browser builds
 * and fonts are identical locally (pnpm test:e2e:docker) and in CI.
 *
 *   pnpm test:e2e               dev target, all browsers you have installed
 *   pnpm test:e2e:prod          build, then prod target
 *   pnpm test:e2e:docker        prod target inside the CI container
 *   pnpm test:visual            visual baselines inside the CI container
 *   pnpm test:visual:update     regenerate baselines inside the CI container
 */

const isCI = !!process.env["CI"];
const target = (process.env["E2E_TARGET"] ?? (isCI ? "prod" : "dev")) as
  "prod" | "dev";
const port = Number(process.env["PORT"] ?? 4321);
const baseURL = process.env["BASE_URL"] ?? `http://127.0.0.1:${port}`;

const E2E_MATCH = ["e2e/**/*.spec.ts", "e2e-browser/**/*.spec.ts"];
const targetGrepInvert = target === "prod" ? /@fixtures/ : /@prod|@visual/;

const e2eProject = (name: string, device: Project["use"]): Project => ({
  name,
  testMatch: E2E_MATCH,
  grepInvert: targetGrepInvert,
  use: device,
});

const visualProject = (name: string, device: Project["use"]): Project => ({
  name,
  testMatch: ["visual/**/*.visual.ts"],
  // Visual baselines only make sense against the deterministic build.
  grep: target === "prod" ? /@visual/ : /$^/,
  use: device,
});

export default defineConfig({
  testDir: "./tests",

  /* One baseline per project, no OS suffix: baselines are only ever produced
     in the pinned Linux container, never on a developer's host OS. */
  snapshotPathTemplate:
    "{testDir}/visual/__screenshots__/{projectName}/{arg}{ext}",

  fullyParallel: true,
  forbidOnly: isCI,

  /* A static server is not flaky the way the dev server was: one retry in CI
     is enough to separate flakes (reported as "flaky") from real failures. */
  retries: isCI ? 1 : 0,

  /* GitHub-hosted runners have 4 vCPUs; the static server handles it. */
  workers: isCI ? 2 : undefined,

  timeout: 60 * 1000,
  globalTimeout: 30 * 60 * 1000,

  expect: {
    toHaveScreenshot: {
      // Sub-pixel text anti-aliasing differs by a handful of pixels between
      // runs on the same image; anything larger is a real change.
      maxDiffPixelRatio: 0.002,
      threshold: 0.05,
      animations: "disabled",
      caret: "hide",
      scale: "css",
    },
  },

  reporter: isCI
    ? [
        ["blob"],
        ["github"],
        ["list"],
        ["junit", { outputFile: "test-results/e2e-junit.xml" }],
      ]
    : [["html", { open: "never" }], ["list"]],

  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },

  projects: [
    e2eProject("chromium", { ...devices["Desktop Chrome"] }),
    e2eProject("firefox", { ...devices["Desktop Firefox"] }),
    e2eProject("webkit", { ...devices["Desktop Safari"] }),
    e2eProject("Mobile Chrome", { ...devices["Pixel 7"] }),
    e2eProject("Mobile Safari", { ...devices["iPhone 15"] }),

    visualProject("visual-desktop", { ...devices["Desktop Chrome"] }),
    visualProject("visual-mobile-safari", { ...devices["iPhone 15"] }),
  ],

  webServer: process.env["BASE_URL"]
    ? undefined
    : target === "prod"
      ? {
          command: `node scripts/serve-dist.js --port ${port}`,
          url: `${baseURL}/en/`,
          reuseExistingServer: !isCI,
          timeout: 30 * 1000,
        }
      : {
          command: `node scripts/build-tokens.js && npx astro dev --port ${port} --host 127.0.0.1`,
          url: `${baseURL}/en/`,
          reuseExistingServer: !isCI,
          timeout: 180 * 1000,
          stdout: "ignore",
          stderr: "pipe",
          env: {
            NODE_ENV: "development",
            SHOW_DRAFTS: "true",
          },
        },
});
