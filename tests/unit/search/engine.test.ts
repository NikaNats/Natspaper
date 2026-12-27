import { describe, it, expect } from "vitest";
import {
  highlight,
  makeExcerpt,
  prepareEntries,
  search,
} from "@/utils/search/engine";
import type { SearchIndexEntry } from "@/utils/search/types";

const entry = (
  u: string,
  fields: Partial<SearchIndexEntry> = {}
): SearchIndexEntry => ({
  t: "",
  d: "",
  k: "",
  b: "",
  u,
  p: "",
  l: "",
  ...fields,
});

const items = prepareEntries([
  entry("/en/posts/newest", {
    t: "Cooling a laptop",
    d: "Repasting and undervolting.",
    b: "Thermal paste matters. The consensus among owners is clear.",
  }),
  entry("/en/posts/raft", {
    t: "Distributed consensus algorithms",
    d: "Paxos and Raft explained.",
    k: "distributed-systems Distributed Systems",
    b: "Leader election in Raft uses randomized timeouts.",
  }),
  entry("/en/posts/async", {
    t: "Async/await in C#",
    d: "How the state machine works.",
    k: "csharp C#",
    b: "The compiler rewrites an async method into a state machine.",
  }),
  entry("/ka/posts/ka", {
    t: "ლეპტოპის გაგრილება",
    d: "თერმოპასტის შეცვლა.",
    b: "ალგორითმები და თერმული რეჟიმები.",
  }),
]);

const urls = (query: string) => search(items, query).hits.map(h => h.entry.u);

describe("search", () => {
  it("returns every entry in index order for an empty query", () => {
    const { terms, hits } = search(items, "  ");
    expect(terms).toEqual([]);
    expect(hits.map(h => h.entry.u)).toEqual(items.map(i => i.entry.u));
    expect(hits.every(h => h.excerpt === "")).toBe(true);
  });

  it("honours the limit", () => {
    expect(search(items, "", 2).hits).toHaveLength(2);
    expect(search(items, "a", 1).hits).toHaveLength(1);
  });

  it("finds words that appear only in the body (full text)", () => {
    expect(urls("randomized timeouts")).toEqual(["/en/posts/raft"]);
  });

  it("requires every term to match (AND)", () => {
    expect(urls("raft compiler")).toEqual([]);
  });

  it("ranks title matches above body matches", () => {
    // "consensus" is in the raft title and only in the laptop body.
    expect(urls("consensus")).toEqual(["/en/posts/raft", "/en/posts/newest"]);
  });

  it("matches tags, including translated names", () => {
    expect(urls("csharp")).toEqual(["/en/posts/async"]);
  });

  it("is case- and accent-insensitive", () => {
    expect(urls("THÉRMAL")).toEqual(["/en/posts/newest"]);
  });

  it("matches Georgian word stems as substrings", () => {
    expect(urls("ალგორითმ")).toEqual(["/ka/posts/ka"]);
    expect(urls("გაგრილ")).toEqual(["/ka/posts/ka"]);
  });

  it("adds an excerpt only for hits the title and summary do not explain", () => {
    const [bodyHit] = search(items, "randomized").hits;
    expect(bodyHit?.excerpt).toContain("randomized timeouts");
    const [titleHit] = search(items, "cooling").hits;
    expect(titleHit?.excerpt).toBe("");
  });

  it("keeps index order between equal scores", () => {
    const tied = prepareEntries([
      entry("/a", { t: "same words" }),
      entry("/b", { t: "same words" }),
    ]);
    expect(search(tied, "same").hits.map(h => h.entry.u)).toEqual(["/a", "/b"]);
  });

  it("caps how much repeated body text can add", () => {
    const docs = prepareEntries([
      entry("/many", { b: "raft ".repeat(100) }),
      entry("/title", { t: "Raft" }),
    ]);
    expect(search(docs, "raft").hits[0]?.entry.u).toBe("/title");
  });

  it("treats regex metacharacters literally", () => {
    expect(() => search(items, "(.*+?[")).not.toThrow();
    expect(urls("c#")).toEqual(["/en/posts/async"]);
  });
});

describe("makeExcerpt", () => {
  const text = Array.from({ length: 60 }, (_, i) => `word${i}`).join(" ");

  it("returns empty text when nothing matches", () => {
    expect(makeExcerpt(text, ["missing"])).toBe("");
    expect(makeExcerpt("", ["x"])).toBe("");
  });

  it("centres on the match and marks both cuts", () => {
    const excerpt = makeExcerpt(text, ["word30"], 60);
    expect(excerpt).toMatch(/^… /);
    expect(excerpt).toMatch(/ …$/);
    expect(excerpt).toContain("word30");
    expect(excerpt.length).toBeLessThanOrEqual(64);
  });

  it("does not add a leading ellipsis at the start of the text", () => {
    expect(makeExcerpt(text, ["word1"], 40).startsWith("word0")).toBe(true);
  });

  it("never cuts inside a word", () => {
    const excerpt = makeExcerpt(text, ["word30"], 50);
    for (const part of excerpt.replace(/…/g, "").trim().split(" ")) {
      expect(part).toMatch(/^word\d+$/);
    }
  });

  it("maps accent-insensitive matches onto the original text", () => {
    expect(makeExcerpt("Un café crème", ["creme"])).toBe("Un café crème");
  });
});

describe("highlight", () => {
  it("returns the text unmarked without terms or matches", () => {
    expect(highlight("abc", [])).toEqual([{ text: "abc", match: false }]);
    expect(highlight("abc", ["x"])).toEqual([{ text: "abc", match: false }]);
    expect(highlight("", ["x"])).toEqual([]);
  });

  it("marks every occurrence, preserving original case and accents", () => {
    expect(highlight("Café and CAFE", ["cafe"])).toEqual([
      { text: "Café", match: true },
      { text: " and ", match: false },
      { text: "CAFE", match: true },
    ]);
  });

  it("merges overlapping matches", () => {
    expect(highlight("consensus", ["cons", "sensus"])).toEqual([
      { text: "consensus", match: true },
    ]);
  });

  it("marks Georgian stems inside longer words", () => {
    expect(highlight("ალგორითმები", ["ალგორითმ"])).toEqual([
      { text: "ალგორითმ", match: true },
      { text: "ები", match: false },
    ]);
  });

  it("keeps astral characters whole", () => {
    expect(highlight("a😀b", ["😀"])).toEqual([
      { text: "a", match: false },
      { text: "😀", match: true },
      { text: "b", match: false },
    ]);
  });
});
