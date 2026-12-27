import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  adaptHeadersForHttp,
  headersFor,
  loadVercelConfig,
  matchRedirect,
  negotiateEncoding,
  resolveFile,
  sourceToRegExp,
} from "../../../scripts/serve-dist.js";

/**
 * scripts/serve-dist.js is what E2E, visual and Lighthouse runs test against.
 * If it drifted from Vercel's behaviour, every browser gate would be testing
 * the wrong thing, so its routing and header logic is pinned here.
 */

const config = loadVercelConfig();

describe("serve-dist: vercel.json parity", () => {
  it("applies the production CSP to every HTML route", () => {
    const headers = headersFor("/ka/posts/", config.headers);
    expect(headers["Content-Security-Policy"]).toMatch(/script-src 'sha256-/);
    expect(headers["X-Frame-Options"]).toBe("DENY");
  });

  it("only drops the two directives that cannot work over plain HTTP", () => {
    const adapted = adaptHeadersForHttp({
      "Content-Security-Policy": "default-src 'self'; upgrade-insecure-requests",
      "Strict-Transport-Security": "max-age=63072000",
      "X-Content-Type-Options": "nosniff",
    });
    expect(adapted).toEqual({
      "Content-Security-Policy": "default-src 'self'",
      "X-Content-Type-Options": "nosniff",
    });
  });

  it("redirects / by Accept-Language exactly like the edge", () => {
    expect(matchRedirect("/", { "accept-language": "ka-GE,ka;q=0.9" }, config.redirects))
      .toMatchObject({ destination: "/ka/", status: 307 });
    expect(matchRedirect("/", { "accept-language": "en-US" }, config.redirects))
      .toMatchObject({ destination: "/en/", status: 307 });
    expect(matchRedirect("/rss.xml", {}, config.redirects)).toMatchObject({
      destination: "/en/rss.xml",
      status: 308,
    });
    expect(matchRedirect("/en/", {}, config.redirects)).toBeUndefined();
  });

  it("rejects path-to-regexp named params it cannot translate", () => {
    expect(() => sourceToRegExp("/blog/:slug")).toThrow(/named path params/);
  });

  it("prefers brotli, then gzip", () => {
    expect(negotiateEncoding("gzip, deflate, br, zstd")).toBe("br");
    expect(negotiateEncoding("gzip")).toBe("gzip");
    expect(negotiateEncoding("")).toBeUndefined();
  });
});

describe("serve-dist: file resolution", () => {
  let dist: string;

  beforeAll(() => {
    dist = mkdtempSync(path.join(tmpdir(), "serve-dist-"));
    mkdirSync(path.join(dist, "en/posts"), { recursive: true });
    writeFileSync(path.join(dist, "en/posts/index.html"), "posts");
    writeFileSync(path.join(dist, "robots.txt"), "robots");
  });

  afterAll(() => rmSync(dist, { recursive: true, force: true }));

  it("serves directory index with and without trailing slash", () => {
    expect(resolveFile(dist, "/en/posts")).toBe(path.join(dist, "en/posts/index.html"));
    expect(resolveFile(dist, "/en/posts/")).toBe(path.join(dist, "en/posts/index.html"));
    expect(resolveFile(dist, "/robots.txt")).toBe(path.join(dist, "robots.txt"));
  });

  it("returns undefined for missing files and never escapes dist", () => {
    expect(resolveFile(dist, "/nope/")).toBeUndefined();
    expect(resolveFile(dist, "/../../etc/passwd")).toBeUndefined();
    expect(resolveFile(dist, "/%2e%2e/%2e%2e/etc/passwd")).toBeUndefined();
  });
});
