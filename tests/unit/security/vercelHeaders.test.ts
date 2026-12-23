import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Vercel applies every header rule whose source matches, in file order, and
 * a later rule overrides an earlier one for the same header key. The
 * catch-all "/(.*)" rule therefore has to come first; anywhere else its
 * `Cache-Control: max-age=0` would override the immutable caching of
 * hashed assets.
 */
interface HeaderRule {
  source: string;
  headers: Array<{ key: string; value: string }>;
}

const vercel = JSON.parse(
  readFileSync(path.resolve(__dirname, "../../../vercel.json"), "utf8")
) as { headers: HeaderRule[] };

/** Effective headers for a path: later matching rules win per key. */
function effectiveHeaders(pathname: string): Map<string, string> {
  const result = new Map<string, string>();
  for (const rule of vercel.headers) {
    // Every source in vercel.json is written as a path regex.
    if (!new RegExp(`^${rule.source}$`).test(pathname)) continue;
    for (const { key, value } of rule.headers) {
      result.set(key.toLowerCase(), value);
    }
  }
  return result;
}

describe("vercel.json header precedence", () => {
  it("puts the catch-all rule first", () => {
    expect(vercel.headers[0]?.source).toBe("/(.*)");
  });

  it.each([
    "/_astro/index.Bx1.css",
    "/_astro/hoisted.D2k.js",
    "/fonts/inter-latin-400-normal.woff2",
  ])("keeps %s immutable", pathname => {
    expect(effectiveHeaders(pathname).get("cache-control")).toContain(
      "immutable"
    );
  });

  it("serves the Markdown copies as text/markdown and keeps them out of the index", () => {
    const headers = effectiveHeaders("/en/posts/some-post.md");
    expect(headers.get("content-type")).toContain("text/markdown");
    expect(headers.get("x-robots-tag")).toContain("noindex");
  });

  it("sends the isolation and permissions headers on HTML pages", () => {
    const headers = effectiveHeaders("/en/posts/some-post/");
    expect(headers.get("cross-origin-opener-policy")).toBe("same-origin");
    expect(headers.get("permissions-policy")).toContain("camera=()");
    expect(headers.get("content-security-policy")).toContain(
      "default-src 'self'"
    );
  });
});
