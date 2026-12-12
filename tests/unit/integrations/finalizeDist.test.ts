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
});
