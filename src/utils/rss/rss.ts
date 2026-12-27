/**
 * RSS utility functions for HTML escaping and description sanitization
 */
import { parseMarkdownLinks } from "./sanitizeMarkdownUrls";

/**
 * Escape HTML special characters to prevent XSS attacks and XML parsing errors.
 * @param text - Text to escape
 * @returns HTML-escaped text
 */
export function escapeHtml(text: string): string {
  const htmlEscapeMap: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return text.replaceAll(/[&<>"']/g, char => htmlEscapeMap[char] || char);
}

/**
 * Returns true when the character immediately following `<` indicates a real
 * HTML tag: a letter (start/void tag), `/` (closing tag), or `!` (comment /
 * doctype).  Any other character — such as a digit or space — means the `<`
 * is a literal operator (e.g. `x < 5`) and must NOT be stripped.
 */
function isHtmlTagOpener(c: string): boolean {
  const code = c.codePointAt(0) ?? 0;
  return (
    c === "/" ||
    c === "!" ||
    (code >= 65 && code <= 90) || // A-Z
    (code >= 97 && code <= 122) // a-z
  );
}

/**
 * Strip real HTML tags while keeping bare `<` / `>` operators.
 *
 * The naive approach of treating every `<…>` span as a tag incorrectly strips
 * content like `x < 5 && y > 2` (data-loss bug). Only enter tag-skip mode when
 * `<` is immediately followed by a character that can legally open an HTML tag
 * (letter, `/`, `!`).
 */
function stripHtmlTags(description: string): string {
  const chars = Array.from(description);
  const len = chars.length;
  let out = "";
  let i = 0;

  while (i < len) {
    const next = chars[i + 1];
    if (chars[i] === "<" && next !== undefined && isHtmlTagOpener(next)) {
      i++;
      while (i < len && chars[i] !== ">") i++;
      if (i < len) i++; // consume the closing `>`
    } else {
      out += chars[i];
      i++;
    }
  }
  return out;
}

/**
 * Markdown links `[text](url)` -> `text`, images `![alt](url)` -> `alt`.
 * The URL is dropped entirely, so no unsafe scheme can survive into a feed.
 *
 * Uses the balanced-bracket parser from sanitizeMarkdownUrls: the previous
 * first-`]` scan left nested links (`[see [inner] text](url)`) untouched,
 * leaking raw Markdown and the URL itself into feed descriptions.
 */
function stripMarkdownLinks(text: string): string {
  const links = parseMarkdownLinks(text);
  if (links.length === 0) return text;

  let out = "";
  let cursor = 0;
  for (const link of links) {
    let segmentEnd = link.startIndex;
    // Image syntax: drop the "!" immediately preceding the bracket.
    if (segmentEnd > cursor && text[segmentEnd - 1] === "!") {
      segmentEnd--;
    }
    out += text.slice(cursor, segmentEnd) + link.text;
    cursor = link.endIndex;
  }
  return out + text.slice(cursor);
}

/** Is `ch` an ASCII letter or digit (for intra-word `_` emphasis rules)? */
function isAlphaNumeric(ch: string | undefined): boolean {
  if (ch === undefined) return false;
  const code = ch.codePointAt(0) ?? 0;
  return (
    (code >= 48 && code <= 57) || // 0-9
    (code >= 65 && code <= 90) || // A-Z
    (code >= 97 && code <= 122) // a-z
  );
}

// Longest markers first so "***x***" is not consumed as "**" + "*x".
const EMPHASIS_MARKERS = ["***", "___", "**", "__", "*", "_"] as const;
const MAX_EMPHASIS_NESTING = 4;

/**
 * Find a paired emphasis span opening at `start`. Returns its inner text and
 * the index just past the closer, or null when the text there is literal.
 */
function matchEmphasisSpan(
  text: string,
  start: number
): { inner: string; end: number } | null {
  for (const marker of EMPHASIS_MARKERS) {
    if (!text.startsWith(marker, start)) continue;
    // Intra-word "_" / "__" are literal (snake_case), per CommonMark: an
    // opener may not follow, and a closer may not precede, an alphanumeric.
    const underscore = marker.startsWith("_");
    if (underscore && isAlphaNumeric(text[start - 1])) continue;
    const close = text.indexOf(marker, start + marker.length);
    if (close === -1) continue;
    if (underscore && isAlphaNumeric(text[close + marker.length])) continue;
    const inner = text.slice(start + marker.length, close);
    // Empty spans ("****", or a lone re-read of "**") are literal text, not
    // emphasis: emitting nothing would silently delete the markers.
    if (inner.length === 0) continue;
    return { inner, end: close + marker.length };
  }
  return null;
}

/**
 * Remove emphasis markers from *paired* spans only: `**x**`, `__x__`,
 * `***x***`, `*x*`, `_x_` -> `x`. Unpaired markers are literal text and are
 * kept (`2 * 3 = 6`), as are intra-word underscores (`snake_case_name`) —
 * the previous blanket `replaceAll("*", "")` / `replaceAll("_", "")`
 * mangled identifiers and arithmetic in feed descriptions.
 */
function stripEmphasis(text: string, depth = 0): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const span =
      depth < MAX_EMPHASIS_NESTING ? matchEmphasisSpan(text, i) : null;
    if (span) {
      out += stripEmphasis(span.inner, depth + 1);
      i = span.end;
    } else {
      out += text[i];
      i++;
    }
  }
  return out;
}

/** Remove code spans: `code` -> (dropped). */
function stripCodeSpans(text: string): string {
  let out = "";
  let inCode = false;
  for (const char of text) {
    if (char === "`") inCode = !inCode;
    else if (!inCode) out += char;
  }
  return out;
}

/**
 * Convert a frontmatter description to plain text: HTML tags and markdown
 * syntax are removed, literal `<`/`>`/`&` are KEPT, and nothing is escaped.
 *
 * Escaping is deliberately left to the serializer, because each output format
 * escapes differently and exactly once:
 *   - `@astrojs/rss` (fast-xml-parser) entity-encodes every text value itself;
 *     pre-escaped input there is double-escaped (`&amp;amp;`).
 *   - Hand-built XML (the Atom feed) wraps this with {@link escapeHtml}.
 *
 * Uses simple, safe string operations instead of complex regex to avoid ReDoS:
 * explicit loops, literal replacements, no nested quantifiers.
 *
 * @param description - Raw description text (may contain markdown/HTML)
 * @returns Plain text, at most 500 code points
 */
export function toPlainText(description: string): string {
  if (!description) return "";

  const noLinks = stripMarkdownLinks(stripHtmlTags(description));

  // Bold/italic: paired markers only — unpaired "*" / intra-word "_" stay.
  const noEmphasis = stripEmphasis(noLinks);

  // Safe truncation: count code points, not UTF-16 units or bytes
  return Array.from(stripCodeSpans(noEmphasis)).slice(0, 500).join("").trim();
}

/**
 * Plain-text description escaped for direct interpolation into HTML/XML.
 * Equivalent to `escapeHtml(toPlainText(description))`.
 *
 * Never pass this to a serializer that escapes on its own (e.g.
 * `@astrojs/rss`) — use {@link toPlainText} there.
 */
export function sanitizeDescription(description: string): string {
  return escapeHtml(toPlainText(description));
}
