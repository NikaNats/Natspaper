import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  buildPostLastmodMap,
  buildNativePostKeys,
  indexableLocalesFromKeys,
  isFallbackPostSlug,
  lastmodForUrl,
  shouldIncludeSitemapPage,
} from "../../../config/sitemapLastmod";

let dir: string;

function write(rel: string, frontmatter: string) {
  const file = path.join(dir, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `---\n${frontmatter}\n---\n\nBody\n`);
}

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "lastmod-"));
  write("en/edited.md", "pubDatetime: 2025-01-15T10:00:00.000Z\nmodDatetime: 2025-03-01T00:00:00.000Z");
  write("en/plain.md", 'title: "x"\npubDatetime: 2025-02-01T00:00:00.000Z\nmodDatetime: null');
  write("ka/plain.md", "pubDatetime: 2025-04-01T00:00:00.000Z");
  write("en/hidden.md", "pubDatetime: 2025-06-01T00:00:00.000Z\ndraft: true");
  write("ka/edited.md", "pubDatetime: 2025-06-01T00:00:00.000Z\ndraft: true");
  write("ka/ka-only.mdx", 'pubDatetime: "2025-05-01T00:00:00.000Z"');
});

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("buildPostLastmodMap", () => {
  it("prefers modDatetime and falls back to pubDatetime", () => {
    const map = buildPostLastmodMap(["en", "ka"], "en", dir);
    expect(map.get("en/edited")?.toISOString()).toBe("2025-03-01T00:00:00.000Z");
    expect(map.get("en/plain")?.toISOString()).toBe("2025-02-01T00:00:00.000Z");
  });

  it("uses each locale's own translation when it exists", () => {
    const map = buildPostLastmodMap(["en", "ka"], "en", dir);
    expect(map.get("ka/plain")?.toISOString()).toBe("2025-04-01T00:00:00.000Z");
  });

  it("gives fallback pages the date of the version they render", () => {
    const map = buildPostLastmodMap(["en", "ka"], "en", dir);
    expect(map.get("ka/edited")?.toISOString()).toBe("2025-03-01T00:00:00.000Z");
    expect(map.get("en/ka-only")?.toISOString()).toBe("2025-05-01T00:00:00.000Z");
  });
});

describe("native post keys / sitemap inclusion", () => {
  // Fixtures: en/edited, en/plain, ka/plain, ka/ka-only.
  // Built lazily: describe bodies run at collection time, before beforeAll
  // writes the fixture files into `dir`.
  const nativeKeys = () => buildNativePostKeys(dir);

  it("records only locales with a source file", () => {
    expect(nativeKeys()).toEqual(
      new Set(["en/edited", "en/plain", "ka/plain", "ka/ka-only"])
    );
  });

  it("flags fallback slugs but not native, numeric, or unknown ones", () => {
    const keys = nativeKeys();
    expect(isFallbackPostSlug(keys, "ka", "edited")).toBe(true);
    expect(isFallbackPostSlug(keys, "en", "ka-only")).toBe(true);
    expect(isFallbackPostSlug(keys, "ka", "plain")).toBe(false);
    expect(isFallbackPostSlug(keys, "ka", "2")).toBe(false);
    expect(isFallbackPostSlug(keys, "ka", "unknown")).toBe(false);
  });

  // Regression: built sitemap URLs end with "/", so the archives check
  // (`endsWith("/archives")`) never matched; and noindex fallback post pages
  // were submitted as indexable sitemap URLs.
  const both = new Set(["en", "ka"]);

  it("excludes fallback posts, archives, 404s, and the bare origin", () => {
    const inc = (u: string) =>
      shouldIncludeSitemapPage(u, nativeKeys(), both);
    expect(inc("https://example.com/ka/posts/edited/")).toBe(false);
    expect(inc("https://example.com/ka/posts/plain/")).toBe(true);
    expect(inc("https://example.com/ka/posts/2/")).toBe(true);
    expect(inc("https://example.com/en/archives/")).toBe(false);
    expect(inc("https://example.com/en/404/")).toBe(false);
    expect(inc("https://example.com/")).toBe(false);
    expect(inc("https://example.com/en/")).toBe(true);
  });

  it("keeps the unlisted About/CV page out of the sitemap", () => {
    const inc = (u: string) => shouldIncludeSitemapPage(u, nativeKeys(), both);
    expect(inc("https://example.com/en/about/")).toBe(false);
    expect(inc("https://example.com/ka/about/")).toBe(false);
    expect(inc("https://example.com/en/posts/about-me/")).toBe(true);
  });
});

describe("drafts and thin pages", () => {
  // Fixtures: en/hidden and ka/edited are drafts.
  it("ignores drafts in both maps", () => {
    const keys = buildNativePostKeys(dir);
    expect(keys.has("en/hidden")).toBe(false);
    // The ka translation is a draft, so /ka/posts/edited is an English fallback.
    expect(isFallbackPostSlug(keys, "ka", "edited")).toBe(true);
    expect(buildPostLastmodMap(["en", "ka"], "en", dir).has("en/hidden")).toBe(
      false
    );
  });

  it("excludes search, the tag index and single-tag pages", () => {
    const inc = (u: string) =>
      shouldIncludeSitemapPage(u, buildNativePostKeys(dir), new Set(["en"]));
    expect(inc("https://example.com/en/search/")).toBe(false);
    expect(inc("https://example.com/en/tags/dotnet/")).toBe(false);
    expect(inc("https://example.com/en/tags/dotnet/2/")).toBe(false);
    expect(inc("https://example.com/en/tags/")).toBe(false);
  });

  it("drops every page of a locale that has no native post yet", () => {
    const enOnly = new Set(["en"]);
    const inc = (u: string) =>
      shouldIncludeSitemapPage(u, buildNativePostKeys(dir), enOnly);
    expect(inc("https://example.com/ka/")).toBe(false);
    expect(inc("https://example.com/ka/posts/plain/")).toBe(false);
    expect(inc("https://example.com/en/")).toBe(true);
  });

  it("derives indexable locales from native post keys", () => {
    expect(indexableLocalesFromKeys(new Set(["en/a"]), "en")).toEqual(
      new Set(["en"])
    );
    expect(indexableLocalesFromKeys(new Set(["ka/b"]), "en")).toEqual(
      new Set(["en", "ka"])
    );
  });
});

describe("lastmodForUrl", () => {
  const map = new Map([["en/edited", new Date("2025-03-01T00:00:00.000Z")]]);

  it("resolves post URLs", () => {
    expect(lastmodForUrl("https://example.com/en/posts/edited/", map)).toBe(
      "2025-03-01T00:00:00.000Z"
    );
  });

  it("returns undefined for non-post and unknown URLs (lastmod omitted)", () => {
    expect(lastmodForUrl("https://example.com/en/", map)).toBeUndefined();
    expect(lastmodForUrl("https://example.com/en/posts/2/", map)).toBeUndefined();
    expect(lastmodForUrl("https://example.com/en/tags/astro/", map)).toBeUndefined();
  });
});
