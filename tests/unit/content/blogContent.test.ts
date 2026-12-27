/**
 * Validates the real blog posts in src/content/blog with the cross-file
 * rules (validateContent). Run on its own with `pnpm content:check`.
 */
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { validateContent } from "@/utils/content/validateContent";

const CONTENT_DIR = path.resolve(import.meta.dirname, "../../../src/content/blog");

const files = readdirSync(CONTENT_DIR, { recursive: true, encoding: "utf8" })
  .filter(name => /\.mdx?$/.test(name))
  .map(name => ({
    path: name.split(path.sep).join("/"),
    source: readFileSync(path.join(CONTENT_DIR, name), "utf8"),
  }));

describe("blog content", () => {
  it("has posts to validate", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it("passes every cross-file content rule", () => {
    expect(validateContent(files)).toEqual([]);
  });
});
