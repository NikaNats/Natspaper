/**
 * Test Suite: remarkCallouts plugin
 * GitHub-style "> [!NOTE]" blockquotes become labelled <aside> callouts.
 */

import { describe, it, expect } from "vitest";
import { remarkCallouts } from "../../../src/lib/remark-callouts.mjs";

type Node = {
  type: string;
  value?: string;
  children?: Node[];
  data?: { hName?: string; hProperties?: { className?: string[] } };
};

function blockquote(text: string, extra: Node[] = []): Node {
  return {
    type: "blockquote",
    children: [
      { type: "paragraph", children: [{ type: "text", value: text }] },
      ...extra,
    ],
  };
}

function run(tree: Node, path = "/repo/src/content/blog/en/post.md") {
  (remarkCallouts as unknown as () => (t: Node, f: unknown) => void)()(tree, {
    path,
  });
  return tree;
}

describe("remarkCallouts", () => {
  it("turns a [!NOTE] blockquote into a labelled aside", () => {
    const quote = blockquote("[!NOTE]\nRemember this.");
    run({ type: "root", children: [quote] });

    expect(quote.data?.hName).toBe("aside");
    expect(quote.data?.hProperties?.className).toEqual([
      "callout",
      "callout--note",
    ]);
    const [title, body] = quote.children ?? [];
    expect(title?.children?.[0]?.value).toBe("Note");
    expect(body?.children?.[0]?.value).toBe("Remember this.");
  });

  it("is case-insensitive and supports every type", () => {
    for (const type of ["tip", "important", "warning", "caution"]) {
      const quote = blockquote(`[!${type}] text`);
      run({ type: "root", children: [quote] });
      expect(quote.data?.hProperties?.className).toContain(`callout--${type}`);
    }
  });

  it("drops the marker paragraph when it holds only the marker", () => {
    const quote = blockquote("[!WARNING]", [
      { type: "paragraph", children: [{ type: "text", value: "Body" }] },
    ]);
    run({ type: "root", children: [quote] });
    expect(quote.children?.length).toBe(2); // title + body
    expect(quote.children?.[1]?.children?.[0]?.value).toBe("Body");
  });

  it("uses Georgian labels for files under /ka/", () => {
    const quote = blockquote("[!TIP] x");
    run(
      { type: "root", children: [quote] },
      "/repo/src/content/blog/ka/post.md"
    );
    expect(quote.children?.[0]?.children?.[0]?.value).toBe("რჩევა");
  });

  it("leaves ordinary blockquotes alone", () => {
    const quote = blockquote("Just a quote [!NOTE] later");
    run({ type: "root", children: [quote] });
    expect(quote.data).toBeUndefined();
    expect(quote.children?.length).toBe(1);
  });
});
