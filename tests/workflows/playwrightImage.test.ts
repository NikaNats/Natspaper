import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

/**
 * Playwright container ↔ @playwright/test version guard
 *
 * CI runs every browser job inside mcr.microsoft.com/playwright:vX.Y.Z-noble.
 * The browsers in that image are built for exactly one Playwright release; a
 * Dependabot bump of @playwright/test without the image bump would fail every
 * browser job with "Executable doesn't exist". Visual baselines are also tied
 * to the image's renderer and fonts. This test makes the mismatch a clear,
 * fast unit-test failure instead.
 */

const ROOT = path.resolve(__dirname, "../..");
const WORKFLOW_DIR = path.join(ROOT, ".github/workflows");
const require = createRequire(import.meta.url);
const installed = (require("@playwright/test/package.json") as { version: string }).version;

const workflows = readdirSync(WORKFLOW_DIR).filter(f => /\.ya?ml$/.test(f));
const IMAGE_RE = /mcr\.microsoft\.com\/playwright:v([\d.]+)-(\w+)/g;

describe("Playwright container image", () => {
  const refs = workflows.flatMap(file =>
    [...readFileSync(path.join(WORKFLOW_DIR, file), "utf8").matchAll(IMAGE_RE)].map(m => ({
      file,
      version: m[1],
      distro: m[2],
    }))
  );

  it("is used by the CI browser jobs", () => {
    expect(refs.some(r => r.file === "ci.yml")).toBe(true);
  });

  it.each(refs.map(r => [r.file, r.version, r.distro] as const))(
    "%s pins v%s, matching installed @playwright/test",
    (_file, version, distro) => {
      expect(version).toBe(installed);
      expect(distro).toBe("noble");
    }
  );
});
