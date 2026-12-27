import type { MarkdownHeading } from "astro";

/**
 * Headings shown in a table of contents: h2 and h3 only. The h1 is the
 * article title, and deeper levels would turn the list into noise.
 * Shared by the desktop rail and the mobile disclosure so they never differ.
 */
export function getTocHeadings(
  headings: readonly MarkdownHeading[]
): MarkdownHeading[] {
  return headings.filter(h => h.depth === 2 || h.depth === 3);
}
