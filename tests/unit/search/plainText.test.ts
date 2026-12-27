import { describe, it, expect } from "vitest";
import { markdownToPlainText } from "@/utils/search/plainText";

describe("markdownToPlainText", () => {
  it("returns empty text for missing bodies", () => {
    expect(markdownToPlainText(undefined)).toBe("");
    expect(markdownToPlainText("")).toBe("");
  });

  it("strips headings, emphasis, lists and quotes but keeps the words", () => {
    const md = [
      "## Raft *in* practice",
      "",
      "> A **leader** is _elected_.",
      "",
      "- first item",
      "1. numbered item",
      "- [x] done task",
    ].join("\n");
    expect(markdownToPlainText(md)).toBe(
      "Raft in practice A leader is elected. first item numbered item done task"
    );
  });

  it("keeps link text and image alt text, drops URLs", () => {
    expect(
      markdownToPlainText(
        "See [the docs](https://example.com) and ![a diagram](../img.png)."
      )
    ).toBe("See the docs and a diagram.");
  });

  it("keeps code but drops fences and backticks", () => {
    const md = '```ts title="x.ts"\nconst answer = 42;\n```\nUse `await` here.';
    expect(markdownToPlainText(md)).toBe("const answer = 42; Use await here.");
  });

  it("keeps snake_case identifiers intact", () => {
    expect(markdownToPlainText("call `max_retry_count` or my_var_name")).toBe(
      "call max_retry_count or my_var_name"
    );
  });

  it("drops HTML comments, tags, callout markers and table syntax", () => {
    const md = [
      "<!-- editor note -->",
      "> [!NOTE]",
      "> Remember this.",
      "",
      "| Name | Value |",
      "| :--- | ----: |",
      "| a    | 1     |",
      "",
      "<kbd>Ctrl</kbd> &amp; more",
    ].join("\n");
    expect(markdownToPlainText(md)).toBe(
      "Remember this. Name Value a 1 Ctrl & more"
    );
  });

  it("handles Georgian prose", () => {
    expect(markdownToPlainText("## შესავალი\n\n**კონსენსუსი** არის…")).toBe(
      "შესავალი კონსენსუსი არის…"
    );
  });
});
