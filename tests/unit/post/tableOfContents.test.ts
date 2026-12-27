import { describe, expect, it } from "vitest";
import { getTocHeadings } from "@/utils/post/tableOfContents";

describe("getTocHeadings", () => {
  it("keeps h2 and h3 in document order and drops other levels", () => {
    const headings = [1, 2, 3, 4, 2, 5, 3].map((depth, i) => ({
      depth,
      slug: `h${i}`,
      text: `H${i}`,
    }));
    expect(getTocHeadings(headings).map(h => h.slug)).toEqual([
      "h1",
      "h2",
      "h4",
      "h6",
    ]);
  });

  it("returns an empty list when there is nothing to show", () => {
    expect(getTocHeadings([])).toEqual([]);
    expect(getTocHeadings([{ depth: 1, slug: "t", text: "T" }])).toEqual([]);
  });
});
