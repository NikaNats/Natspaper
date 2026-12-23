import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockBlogPost } from "@tests/helpers/mockBlogPost";
import type { CollectionEntry } from "astro:content";

const posts: CollectionEntry<"blog">[] = [];

vi.mock("@/utils/post/repository", () => ({
  PostRepository: { getSorted: vi.fn(async () => posts) },
}));

const { getIndexableLocales, getPostAlternateLocales } = await import(
  "@/utils/seo/locales"
);

const PAST = new Date("2025-01-01T00:00:00Z");

describe("getIndexableLocales", () => {
  beforeEach(() => {
    posts.length = 0;
  });

  it("keeps only the default locale while no other locale has a native post", async () => {
    posts.push(createMockBlogPost("en/first", PAST));
    expect(await getIndexableLocales()).toEqual(["en"]);
  });

  it("adds a locale as soon as it has one native post", async () => {
    posts.push(
      createMockBlogPost("en/first", PAST),
      createMockBlogPost("ka/pirveli", PAST)
    );
    expect(await getIndexableLocales()).toEqual(["en", "ka"]);
  });

  it("always includes the default locale, even with no posts", async () => {
    expect(await getIndexableLocales()).toEqual(["en"]);
  });
});

describe("getPostAlternateLocales", () => {
  beforeEach(() => {
    posts.length = 0;
    posts.push(
      createMockBlogPost("en/shared", PAST),
      createMockBlogPost("ka/shared", PAST),
      createMockBlogPost("en/english-only", PAST)
    );
  });

  it("lists every locale the post exists in natively", async () => {
    expect(await getPostAlternateLocales("en/shared")).toEqual(["en", "ka"]);
    expect(await getPostAlternateLocales("shared")).toEqual(["en", "ka"]);
  });

  it("returns a single locale for an untranslated post", async () => {
    expect(await getPostAlternateLocales("english-only")).toEqual(["en"]);
  });

  it("returns nothing for an unknown slug", async () => {
    expect(await getPostAlternateLocales("missing")).toEqual([]);
  });
});
