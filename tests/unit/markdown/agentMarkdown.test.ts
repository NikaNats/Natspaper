import { describe, it, expect, vi } from "vitest";
import { createMockBlogPost } from "@tests/helpers/mockBlogPost";

vi.mock("@/config", () => ({ SITE: { author: "Site Author" } }));

const { toAgentMarkdown } = await import("@/utils/markdown/agentMarkdown");

const URL = "https://example.com/en/posts/a/";

function post(body: string, data: Record<string, unknown> = {}) {
  return {
    ...createMockBlogPost("en/a", new Date("2025-05-01T10:00:00Z"), null, true, {
      data,
    }),
    body,
  };
}

describe("toAgentMarkdown", () => {
  it("adds a metadata header above the source Markdown", () => {
    const md = toAgentMarkdown(post("Body text."), URL, "en-US");
    expect(md).toBe(
      [
        "# Post en/a",
        "",
        "> Test post",
        "",
        "- Author: Test Author",
        "- Published: 2025-05-01",
        "- Language: en-US",
        "- Tags: test",
        `- HTML version: ${URL}`,
        "",
        "Body text.",
        "",
      ].join("\n")
    );
  });

  it("includes the update date and falls back to the site author", () => {
    const md = toAgentMarkdown(
      post("x", {
        author: undefined,
        modDatetime: new Date("2025-05-20T10:00:00Z"),
        tags: [],
      }),
      URL,
      "en-US"
    );
    expect(md).toContain("- Author: Site Author");
    expect(md).toContain("- Updated: 2025-05-20");
    expect(md).not.toContain("- Tags:");
  });

  it("replaces local images with their alt text and keeps remote images", () => {
    const md = toAgentMarkdown(
      post(
        '![Fan curve](../../assets/a.png "title")\n![](./b.png)\n![Remote](https://cdn.org/c.png)'
      ),
      URL,
      "en-US"
    );
    expect(md).toContain("*[Image: Fan curve]*");
    expect(md).not.toContain("b.png");
    expect(md).toContain("![Remote](https://cdn.org/c.png)");
  });
});
