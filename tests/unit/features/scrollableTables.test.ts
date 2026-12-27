import { describe, expect, it } from "vitest";
import { markEdges } from "@/utils/features/scrollableTables";

function region(scrollWidth: number, clientWidth: number, scrollLeft: number) {
  const el = document.createElement("div");
  Object.defineProperties(el, {
    scrollWidth: { value: scrollWidth },
    clientWidth: { value: clientWidth },
    scrollLeft: { value: scrollLeft },
  });
  markEdges(el);
  return el.getAttributeNames().sort();
}

describe("markEdges", () => {

  it("marks nothing when the table fits", () => {
    expect(region(390, 390, 0)).toEqual([]);
  });

  it("points to the end before scrolling", () => {
    expect(region(640, 390, 0)).toEqual(["data-more-end", "data-overflow"]);
  });

  it("points both ways in the middle", () => {
    expect(region(640, 390, 100)).toEqual([
      "data-more-end",
      "data-more-start",
      "data-overflow",
    ]);
  });

  it("drops the end hint at the end, also at a fractional position", () => {
    expect(region(640, 390, 249.5)).toEqual([
      "data-more-start",
      "data-overflow",
    ]);
  });
});
