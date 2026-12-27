import { describe, it, expect } from "vitest";
import { buildSearchIndex, toSearchEntry } from "@/utils/search/buildIndex";
import { parseSearchIndex } from "@/utils/search/loader";
import { SEARCH_INDEX_VERSION } from "@/utils/search/types";
import { createMockBlogPost } from "@tests/helpers/mockBlogPost";

const post = createMockBlogPost(
  "en/raft-explained",
  new Date("2026-03-01T10:00:00Z"),
  null,
  true,
  {
    data: {
      title: "Raft explained",
      description: "Leader election, step by step.",
      tags: ["distributed-systems"],
    },
    body: "## Terms\n\nEach **term** starts with an [election](https://x.y).",
  }
);

describe("toSearchEntry", () => {
  it("includes the body as plain text and the localized URL", () => {
    const entry = toSearchEntry(
      { post, isFallback: false, originalLocale: "en" },
      "en"
    );
    expect(entry).toMatchObject({
      t: "Raft explained",
      d: "Leader election, step by step.",
      b: "Terms Each term starts with an election.",
      u: "/en/posts/raft-explained",
      l: "",
    });
    expect(entry.k).toContain("distributed-systems");
    expect(entry.p).not.toBe("");
  });

  it("labels fallback posts with their source language", () => {
    const entry = toSearchEntry(
      { post, isFallback: true, originalLocale: "en" },
      "ka"
    );
    expect(entry.u).toBe("/ka/posts/raft-explained");
    expect(entry.l).toBe("English");
  });
});

describe("buildSearchIndex", () => {
  it("produces a versioned file the browser loader accepts", () => {
    const file = buildSearchIndex(
      [{ post, isFallback: false, originalLocale: "en" }],
      "en"
    );
    expect(file.v).toBe(SEARCH_INDEX_VERSION);
    expect(parseSearchIndex(JSON.parse(JSON.stringify(file)))).toHaveLength(1);
  });
});
