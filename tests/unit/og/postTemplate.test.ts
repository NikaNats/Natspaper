// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { CollectionEntry } from "astro:content";
import generatePostOgImage from "@/utils/og/templates/post";

const WIDTH = 1200;
const PADDING = 80;

const render = (title: string) =>
  generatePostOgImage({
    id: /[ა-ჰ]/u.test(title) ? "ka/example" : "en/example",
    data: { title, author: "Test Author" },
  } as CollectionEntry<"blog">);

/** Largest x reached by any glyph (text is embedded as SVG paths). */
function rightEdge(svg: string): number {
  const glyphs = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map(m => m[1] ?? "");
  const xs = glyphs.flatMap(d =>
    [...d.matchAll(/[ML]\s*(-?[\d.]+)/g)].map(m => Number(m[1]))
  );
  return Math.max(...xs);
}

describe("post OG image template", () => {
  it("renders a 1200x630 SVG", async () => {
    const svg = await render("Short title");
    expect(svg).toMatch(/^<svg width="1200" height="630"/);
  });

  it.each([
    "Cooling the Lenovo Legion 5 Pro from June 9 to November 16: What Worked and Where I Went Wrong",
    "The Architecture of Asynchrony: How C# Async/Await Works",
    "როგორ მუშაობს ასინქრონული პროგრამირება თანამედროვე .NET-ში",
  ])("wraps the title inside the right padding: %s", async title => {
    const edge = rightEdge(await render(title));
    expect(edge).toBeGreaterThan(PADDING);
    expect(edge).toBeLessThanOrEqual(WIDTH - PADDING);
  });
});
