import { describe, it, expect } from "vitest";
import { escapeHtml, sanitizeDescription, toPlainText } from "@/utils/rss";

/**
 * Feed escaping contract: descriptions are converted to plain text once and
 * escaped exactly once, by whichever serializer emits them.
 * Regression for double-escaped Atom summaries (`&amp;amp;`) and the RSS
 * feed rendering a literal `<![CDATA[` wrapper.
 */
describe("toPlainText()", () => {
  it("keeps literal ampersands, quotes and comparison operators unescaped", () => {
    expect(toPlainText(`Tom & Jerry's "show": x < 5 && y > 2`)).toBe(
      `Tom & Jerry's "show": x < 5 && y > 2`
    );
  });

  it("strips HTML tags and markdown syntax", () => {
    expect(
      toPlainText("Read <b>this</b> [**guide**](https://example.com) `now`")
    ).toBe("Read this guide");
  });

  it("drops link URLs entirely, so no unsafe scheme survives", () => {
    const result = toPlainText("[click](javascript:alert(1))");
    expect(result).toBe("click");
    expect(result).not.toContain("javascript:");
  });

  it("truncates by code point, not UTF-16 unit (Georgian/emoji safe)", () => {
    const result = toPlainText("ა".repeat(600));
    expect(Array.from(result)).toHaveLength(500);
  });

  // Regression: blanket replaceAll("*"/"_") mangled identifiers/arithmetic,
  // and the first-`]` link scan leaked nested-link URLs into descriptions.
  it("keeps unpaired markers and intra-word underscores literal", () => {
    expect(toPlainText("2 * 3 = 6")).toBe("2 * 3 = 6");
    expect(toPlainText("use snake_case_name here")).toBe(
      "use snake_case_name here"
    );
    expect(toPlainText("**unclosed")).toBe("**unclosed");
  });

  it("strips paired emphasis of every flavor", () => {
    expect(toPlainText("**bold** and *italic*")).toBe("bold and italic");
    expect(toPlainText("***both*** __strong__ _em_")).toBe("both strong em");
  });

  it("strips nested markdown links and images, dropping URLs", () => {
    expect(
      toPlainText("[see [inner] text](https://example.com/x) end")
    ).toBe("see [inner] text end");
    expect(toPlainText("![alt text](img.png) caption")).toBe(
      "alt text caption"
    );
  });

  it("returns an empty string for empty input", () => {
    expect(toPlainText("")).toBe("");
  });
});

describe("sanitizeDescription()", () => {
  it("is exactly escapeHtml(toPlainText(x)): one level of escaping", () => {
    const input = `Tom & Jerry's <script>x</script> [link](https://a.b)`;
    expect(sanitizeDescription(input)).toBe(escapeHtml(toPlainText(input)));
    expect(sanitizeDescription("Tom & Jerry")).toBe("Tom &amp; Jerry");
  });

  it("never produces double-escaped entities", () => {
    const once = sanitizeDescription(`a & b's`);
    expect(once).not.toContain("&amp;amp;");
    expect(once).not.toContain("&amp;#39;");
  });
});
