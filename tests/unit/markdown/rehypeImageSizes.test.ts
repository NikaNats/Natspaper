import { describe, it, expect } from "vitest";
import {
  ARTICLE_IMAGE_SIZES,
  ARTICLE_IMAGE_WIDTHS,
  rehypeImageSizes,
} from "../../../src/lib/rehype-image-sizes.mjs";

const img = (properties?: Record<string, unknown>) => ({
  type: "element",
  tagName: "img",
  properties,
  children: [],
});

describe("rehypeImageSizes", () => {
  it("sets sizes and widths on every image, at any depth", () => {
    const first = img({ src: "a.png" });
    const nested = img();
    rehypeImageSizes()({
      type: "root",
      children: [
        first,
        { type: "element", tagName: "p", properties: {}, children: [nested] },
      ],
    });
    for (const node of [first, nested]) {
      expect(node.properties).toMatchObject({
        sizes: ARTICLE_IMAGE_SIZES,
        widths: ARTICLE_IMAGE_WIDTHS,
      });
    }
  });

  it("keeps explicit author values", () => {
    const node = img({ sizes: "50vw", widths: [100] });
    rehypeImageSizes()({ type: "root", children: [node] });
    expect(node.properties).toEqual({ sizes: "50vw", widths: [100] });
  });
});
