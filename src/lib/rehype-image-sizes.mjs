// src/lib/rehype-image-sizes.mjs
/**
 * Rehype plugin: tells Astro how wide Markdown images really render.
 *
 * Without it, Astro derives `sizes` from the file's intrinsic width, so a
 * 4000px photo gets `sizes="(min-width: 4000px) 4000px, 100vw"` and browsers
 * download a viewport-wide file for a column that is never wider than 736px.
 *
 * - `sizes`: the article column (768px frame minus its padding), full
 *   viewport width below that.
 * - `widths`: 1x-3x phones, the column at 1x/2x, and one larger file for the
 *   zoom lightbox. Astro drops widths above the intrinsic one.
 *
 * Explicit author values are never overridden.
 */

export const ARTICLE_IMAGE_SIZES = "(min-width: 768px) 736px, 100vw";
export const ARTICLE_IMAGE_WIDTHS = [480, 750, 1200, 1480, 2048];

export function rehypeImageSizes() {
  return function transform(tree) {
    const visit = node => {
      if (node.type === "element" && node.tagName === "img") {
        node.properties ??= {};
        node.properties.sizes ??= ARTICLE_IMAGE_SIZES;
        node.properties.widths ??= [...ARTICLE_IMAGE_WIDTHS];
      }
      for (const child of node.children ?? []) visit(child);
    };
    visit(tree);
  };
}
