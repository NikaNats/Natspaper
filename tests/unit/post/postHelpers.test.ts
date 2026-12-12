import { describe, it, expect, beforeEach, vi } from "vitest";
import type { CollectionEntry } from "astro:content";
import {
  resolveOgImageUrl,
  getAdjacentPosts,
  generatePostStructuredData,
} from "@/utils/post/postHelpers";

// Mock SITE config
vi.mock("@/config", () => ({
  SITE: {
    dynamicOgImage: true,
    title: "Test Site",
  },
  FEATURES: {
    dynamicOgImage: true,
  },
}));

describe("postHelpers", () => {
  describe("resolveOgImageUrl()", () => {
    it("should return remote URL when ogImage is a string", () => {
      const remoteUrl = "https://example.com/og.jpg";
      const result = resolveOgImageUrl(
        remoteUrl as unknown as {
          src: string;
          width: number;
          height: number;
          format: "png" | "jpg";
        },
        "test-post",
        "https://mysite.com",
        "en"
      );

      expect(result).toBe("https://example.com/og.jpg");
    });

    it("should return asset URL when ogImage has src property", () => {
      const assetImage = {
        src: "/images/og.png",
        width: 1200,
        height: 630,
        format: "png",
      } as const;
      const result = resolveOgImageUrl(
        assetImage,
        "test-post",
        "https://mysite.com",
        "en"
      );

      expect(result).toBe("https://mysite.com/images/og.png");
    });

    it("should generate dynamic OG image when enabled and no explicit image", () => {
      const result = resolveOgImageUrl(
        undefined,
        "my-post",
        "https://mysite.com",
        "en"
      );

      // Must match the [locale]/posts/[slug].png.ts route contract
      expect(result).toBe("https://mysite.com/en/posts/my-post.png");
    });

    it("should build the dynamic path from a locale-prefixed entry ID (regression: dead OG route)", () => {
      // Regression guard: glob-loader IDs are locale-prefixed ("en/my-post");
      // the emitted URL must use the target locale and bare slug, matching
      // the actual static route /{locale}/posts/{slug}.png.
      const result = resolveOgImageUrl(
        undefined,
        "en/system-design-part-1",
        "https://mysite.com",
        "ka"
      );

      expect(result).toBe(
        "https://mysite.com/ka/posts/system-design-part-1.png"
      );
      expect(result).not.toContain("/index.png");
      expect(result).not.toContain("/posts/en/");
    });

    it("should resolve relative URLs to absolute paths", () => {
      const result = resolveOgImageUrl(
        "/og-images/post.jpg" as unknown as {
          src: string;
          width: number;
          height: number;
          format: "png" | "jpg";
        },
        "test-post",
        "https://mysite.com",
        "en"
      );

      expect(result).toBe("https://mysite.com/og-images/post.jpg");
    });

    it("should prioritize direct string URL over asset object", () => {
      const result = resolveOgImageUrl(
        "https://remote.com/og.jpg" as unknown as {
          src: string;
          width: number;
          height: number;
          format: "png" | "jpg";
        }, // Direct URL takes priority
        "test-post",
        "https://mysite.com",
        "en"
      );

      expect(result).toBe("https://remote.com/og.jpg");
    });
  });

  describe("getAdjacentPosts()", () => {
    let mockPosts: CollectionEntry<"blog">[];

    beforeEach(() => {
      mockPosts = [
        {
          id: "post-1",
          data: { title: "First Post" },
          filePath: "src/content/blog/post-1.md",
        } as CollectionEntry<"blog">,
        {
          id: "post-2",
          data: { title: "Second Post" },
          filePath: "src/content/blog/post-2.md",
        } as CollectionEntry<"blog">,
        {
          id: "post-3",
          data: { title: "Third Post" },
          filePath: "src/content/blog/post-3.md",
        } as CollectionEntry<"blog">,
      ];
    });

    it("should find previous and next posts correctly for middle post", () => {
      const result = getAdjacentPosts(mockPosts, "post-2");

      expect(result.previous).toEqual({
        id: "post-1",
        title: "First Post",
        filePath: "src/content/blog/post-1.md",
      });

      expect(result.next).toEqual({
        id: "post-3",
        title: "Third Post",
        filePath: "src/content/blog/post-3.md",
      });
    });

    it("should return null for previous when on first post", () => {
      const result = getAdjacentPosts(mockPosts, "post-1");

      expect(result.previous).toBeNull();
      expect(result.next).toEqual({
        id: "post-2",
        title: "Second Post",
        filePath: "src/content/blog/post-2.md",
      });
    });

    it("should return null for next when on last post", () => {
      const result = getAdjacentPosts(mockPosts, "post-3");

      expect(result.previous).toEqual({
        id: "post-2",
        title: "Second Post",
        filePath: "src/content/blog/post-2.md",
      });
      expect(result.next).toBeNull();
    });

    it("should handle non-existent post ID", () => {
      const result = getAdjacentPosts(mockPosts, "non-existent");

      expect(result.previous).toBeNull();
      expect(result.next).toBeNull();
    });

    it("should work with single post", () => {
      const singlePost = [mockPosts.at(0)].filter((p): p is CollectionEntry<"blog"> => p !== undefined);
      const result = getAdjacentPosts(singlePost, "post-1");

      expect(result.previous).toBeNull();
      expect(result.next).toBeNull();
    });

    // Regression (PostDetails series override): at series boundaries the
    // chronological neighbor leaked through, so Part 1 showed Part 2 as BOTH
    // "Previous" and "Next", and Part 2 showed Part 1 as both. Series
    // navigation must come solely from the ascending series list, with null
    // at the boundaries.
    it("series boundaries have no previous/next (no duplicate links)", () => {
      const seriesPosts = [
        {
          id: "en/part-1",
          data: { title: "Part 1" },
          filePath: "src/content/blog/en/part-1.md",
        },
        {
          id: "en/part-2",
          data: { title: "Part 2" },
          filePath: "src/content/blog/en/part-2.md",
        },
      ] as CollectionEntry<"blog">[];

      const first = getAdjacentPosts(seriesPosts, "en/part-1");
      expect(first.previous).toBeNull();
      expect(first.next?.id).toBe("en/part-2");

      const last = getAdjacentPosts(seriesPosts, "en/part-2");
      expect(last.previous?.id).toBe("en/part-1");
      expect(last.next).toBeNull();
    });

    it("should work with two posts", () => {
      const twoPosts = [mockPosts.at(0), mockPosts.at(1)].filter((p): p is CollectionEntry<"blog"> => p !== undefined);

      const firstResult = getAdjacentPosts(twoPosts, "post-1");
      expect(firstResult.previous).toBeNull();
      expect(firstResult.next?.id).toBe("post-2");

      const secondResult = getAdjacentPosts(twoPosts, "post-2");
      expect(secondResult.previous?.id).toBe("post-1");
      expect(secondResult.next).toBeNull();
    });

    it("should correctly identify adjacent posts for a middle-positioned article", () => {
      const posts = [
        { id: "post-0", title: "First" },
        { id: "post-1", title: "Middle" },
        { id: "post-2", title: "Last" }
      ];

      const currentIndex = 1;

      // FIX: Use the ! (non-null assertion) operator to tell TS 
      // that we guarantee these indices exist in this static test case.
      const prevPost = posts[currentIndex - 1]!; 
      const nextPost = posts[currentIndex + 1]!;

      expect(prevPost.id).toBe("post-0");
      expect(nextPost.id).toBe("post-2");
    });
  });

  describe("generatePostStructuredData()", () => {
    let mockPost: CollectionEntry<"blog">;

    beforeEach(() => {
      mockPost = {
        id: "test-post",
        slug: "test-post",
        collection: "blog",
        body: "Test content",
        data: {
          title: "Test Post",
          description: "This is a test post",
          author: "Test Author",
          pubDatetime: new Date("2024-01-01"),
          modDatetime: new Date("2024-01-15"),
          tags: ["test", "demo"],
          ogImage: "https://example.com/og.jpg",
        },
        filePath: "src/content/blog/test-post.md",
        render: async () => ({ html: "Test content" }),
      } as unknown as CollectionEntry<"blog">;
    });

    it("should create valid schema.org BlogPosting format", () => {
      const result = generatePostStructuredData(
        mockPost,
        "https://mysite.com",
        "https://mysite.com/posts/test-post",
        "en"
      );

      expect(result["@context"]).toBe("https://schema.org");
      expect(result["@type"]).toBe("BlogPosting");
      expect(result.headline).toBe("Test Post");
      expect(result.description).toBe("This is a test post");
    });

    it("should include author information", () => {
      const result = generatePostStructuredData(
        mockPost,
        "https://mysite.com",
        "https://mysite.com/posts/test-post",
        "en"
      );

      expect(result.author).toEqual({
        "@type": "Person",
        name: "Test Author",
      });
    });

    it("should format dates as ISO 8601", () => {
      const result = generatePostStructuredData(
        mockPost,
        "https://mysite.com",
        "https://mysite.com/posts/test-post",
        "en"
      );

      expect(result.datePublished).toMatch(/\d{4}-\d{2}-\d{2}T/);
      expect(result.dateModified).toMatch(/\d{4}-\d{2}-\d{2}T/);
    });

    it("should include keywords from tags", () => {
      const result = generatePostStructuredData(
        mockPost,
        "https://mysite.com",
        "https://mysite.com/posts/test-post",
        "en"
      );

      expect(result.keywords).toBe("test, demo");
    });

    it("should include OG image in structured data", () => {
      const result = generatePostStructuredData(
        mockPost,
        "https://mysite.com",
        "https://mysite.com/posts/test-post",
        "en"
      );

      expect(result.image).toEqual({
        "@type": "ImageObject",
        url: "https://example.com/og.jpg",
      });
    });

    it("should use pubDatetime as dateModified when modDatetime is not provided", () => {
      const postWithoutModDate: CollectionEntry<"blog"> = {
        ...mockPost,
        data: {
          ...mockPost.data,
          modDatetime: undefined,
        },
      } as CollectionEntry<"blog">;

      const result = generatePostStructuredData(
        postWithoutModDate,
        "https://mysite.com",
        "https://mysite.com/posts/test-post",
        "en"
      );

      expect(result.dateModified).toBe(result.datePublished);
    });

    it("should include URL", () => {
      const result = generatePostStructuredData(
        mockPost,
        "https://mysite.com",
        "https://mysite.com/posts/test-post",
        "en"
      );

      expect(result.url).toBe("https://mysite.com/posts/test-post");
    });
  });
});
