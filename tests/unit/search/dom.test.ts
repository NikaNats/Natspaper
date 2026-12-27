import { describe, it, expect } from "vitest";
import { renderHighlighted } from "@/utils/search/dom";

describe("renderHighlighted", () => {
  it("wraps matches in <mark> and inserts text, never HTML", () => {
    const el = document.createElement("span");
    el.textContent = "old";
    renderHighlighted(el, "<b>Raft</b> and raft", ["raft"]);
    expect(el.innerHTML).toBe(
      "&lt;b&gt;<mark>Raft</mark>&lt;/b&gt; and <mark>raft</mark>"
    );
  });
});
