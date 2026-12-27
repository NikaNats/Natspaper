/**
 * Markdown → searchable plain text, for the full-text part of the search
 * index. It keeps every word a reader can see (prose, headings, list items,
 * table cells, code, image alt text, link text) and drops the syntax around
 * it, so a search for "consensus" or "useEffect" finds the post that
 * mentions it in the body, and snippets read as sentences.
 *
 * A line-oriented strip is enough here: the result is only matched and
 * excerpted, never rendered, and posts are authored in this repository.
 */

const RULES: [RegExp, string][] = [
  // HTML comments (editor notes) and raw tags.
  [/<!--[\s\S]*?-->/g, " "],
  [/<\/?[a-z][^>]*>/gi, " "],
  // Code fence lines (``` or ~~~ plus info string); the code itself stays.
  [/^[ \t]*(?:`{3,}|~{3,}).*$/gm, " "],
  // Display-math fences on their own line.
  [/^[ \t]*\$\$[ \t]*$/gm, " "],
  // Images: keep the alt text.
  [/!\[([^\]]*)\]\([^)]*\)/g, "$1"],
  [/!\[([^\]]*)\]\[[^\]]*\]/g, "$1"],
  // Links: keep the text.
  [/\[([^\]]+)\]\([^)]*\)/g, "$1"],
  [/\[([^\]]+)\]\[[^\]]*\]/g, "$1"],
  // Reference definitions and bare autolinks.
  [/^[ \t]*\[[^\]]+\]:\s*\S+.*$/gm, " "],
  [/<(https?:\/\/[^>]+)>/g, "$1"],
  // Callout markers ("> [!NOTE]").
  [/\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/gi, " "],
  // Block prefixes: headings, quotes, list bullets, numbered items.
  [/^[ \t]*#{1,6}[ \t]+/gm, ""],
  [/^[ \t]*(?:>[ \t]?)+/gm, ""],
  [/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/gm, ""],
  // Thematic breaks and table separator rows.
  [/^[ \t]*(?:[-*_][ \t]*){3,}$/gm, " "],
  [/^[ \t|:-]*-{3,}[ \t|:-]*$/gm, " "],
  // Emphasis and inline code markers (the words inside stay). Underscores
  // count only at word edges, so snake_case identifiers survive.
  [/(\*{1,3}|~~)(?=\S)([^\n]*?\S)\1/g, "$2"],
  [/(?<![\p{L}\p{N}_])(_{1,3})(?=\S)([^\n]*?\S)\1(?![\p{L}\p{N}_])/gu, "$2"],
  [/`+/g, ""],
  // Table pipes.
  [/\s*\|\s*/g, " "],
  // HTML entities that commonly appear in prose.
  [/&nbsp;/g, " "],
  [/&amp;/g, "&"],
  [/&lt;/g, "<"],
  [/&gt;/g, ">"],
  [/&quot;/g, '"'],
];

export function markdownToPlainText(markdown: string | undefined): string {
  if (!markdown) return "";
  let text = markdown.replace(/\r\n?/g, "\n");
  for (const [pattern, replacement] of RULES) {
    text = text.replace(pattern, replacement);
  }
  return text.replace(/\s+/g, " ").trim();
}
