import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Regression (security-audit run-1, confirmed informational
 * astro-vercel-adapter.sourcemap-public-static-copy): production builds
 * must not emit JavaScript source maps into dist — the Vercel adapter
 * copies the whole dist tree into publicly served .vercel/output/static.
 * Development builds keep maps for local debugging ergonomics.
 */
vi.mock("@tailwindcss/vite", () => ({
  default: () => ({ name: "tailwindcss-mock" }),
}));

describe("getViteConfig sourcemap gating", () => {
  const savedNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    if (savedNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = savedNodeEnv;
    vi.resetModules();
  });

  async function loadConfig(nodeEnv: string) {
    process.env.NODE_ENV = nodeEnv;
    vi.resetModules();
    const mod = await import("../../../config/vite");
    return mod.getViteConfig();
  }

  it("disables sourcemaps in production", async () => {
    const config = await loadConfig("production");
    expect(config.build.sourcemap).toBe(false);
  });

  it("keeps sourcemaps outside production", async () => {
    const config = await loadConfig("development");
    expect(config.build.sourcemap).toBe(true);
  });
});
