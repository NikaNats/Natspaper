import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { finalizeDistIntegration } from "../../../src/integrations/finalizeDist";

/**
 * Regression: finalizeDist hardcoded `<cwd>/dist` instead of using the
 * `dir` Astro passes to `astro:build:done`. With a non-default outDir the
 * integration copied (or warned about) the wrong directory and a custom
 * outDir build silently lost its root `404.html`.
 */
describe("finalizeDistIntegration", () => {
  const tmpDirs: string[] = [];

  afterEach(() => {
    for (const dir of tmpDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  function makeOutDir() {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "finalize-dist-"));
    tmpDirs.push(outDir);
    fs.mkdirSync(path.join(outDir, "404"), { recursive: true });
    fs.writeFileSync(path.join(outDir, "404", "index.html"), "not found");
    return outDir;
  }

  it("copies 404/index.html to 404.html under the hook-provided dir", () => {
    const outDir = makeOutDir();
    const integration = finalizeDistIntegration();
    const hook = integration.hooks?.["astro:build:done"] as
      | ((args: unknown) => void)
      | undefined;
    expect(hook).toBeTypeOf("function");

    hook!({
      dir: pathToFileURL(outDir + path.sep),
      logger: { info: vi.fn(), warn: vi.fn() },
    });

    expect(fs.readFileSync(path.join(outDir, "404.html"), "utf8")).toBe(
      "not found"
    );
  });

  it("strips .js.map files from the output before the adapter copies it", () => {
    // Regression (security-audit run-1, confirmed informational
    // astro-vercel-adapter.sourcemap-public-static-copy): Vite emits
    // .js.map files into dist/_astro and the Vercel adapter recursively
    // copies the whole dist tree into .vercel/output/static, publicly
    // serving the maps under immutable caching. finalizeDist runs its
    // build:done hook before that copy, so it must remove *.map files.
    const outDir = makeOutDir();
    const astroDir = path.join(outDir, "_astro");
    fs.mkdirSync(path.join(astroDir, "nested"), { recursive: true });
    fs.writeFileSync(path.join(astroDir, "page.js.map"), "{}");
    fs.writeFileSync(path.join(astroDir, "nested", "chunk.js.map"), "{}");
    fs.writeFileSync(path.join(astroDir, "page.js"), "bundle");

    const integration = finalizeDistIntegration();
    const hook = integration.hooks?.["astro:build:done"] as
      | ((args: unknown) => void)
      | undefined;
    expect(hook).toBeTypeOf("function");

    hook!({
      dir: pathToFileURL(outDir + path.sep),
      logger: { info: vi.fn(), warn: vi.fn() },
    });

    expect(fs.existsSync(path.join(astroDir, "page.js.map"))).toBe(false);
    expect(fs.existsSync(path.join(astroDir, "nested", "chunk.js.map"))).toBe(
      false
    );
    expect(fs.existsSync(path.join(astroDir, "page.js"))).toBe(true);
    expect(fs.readFileSync(path.join(outDir, "404.html"), "utf8")).toBe(
      "not found"
    );
  });
});
