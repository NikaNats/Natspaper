/**
 * Reading Time Calculator
 *
 * Estimates reading time from the words a reader actually reads. Markdown
 * syntax, URLs, image references, HTML tags and LaTeX source are removed
 * first, and words are counted with `Intl.Segmenter`, which follows the
 * Unicode word-boundary rules for every script (Georgian, Latin, CJK alike)
 * instead of assuming spaces separate words.
 *
 * The post page and the post cards both go through `countWords`, so they
 * always show the same estimate.
 *
 * @module readingTime
 */

export interface ReadingTimeResult {
  /** Estimated reading time in minutes */
  minutes: number;
  /** Total word count */
  words: number;
  /** Human-readable text (e.g., "5 min read") */
  displayText: string;
}

/**
 * Calculate reading time for given content
 *
 * @param content - The content to analyze (can be markdown, HTML, or plain text)
 * @param wordsPerMinute - Reading speed (default: 200 WPM, average adult reading speed)
 * @returns Object with minutes, words, and displayText
 *
 * @example
 * ```ts
 * const result = calculateReadingTime("# Hello World\n\nThis is a test post with some content.");
 * console.log(result.displayText); // "1 min read"
 * console.log(result.words); // 11
 * ```
 */
import { FEATURES } from "@/config";
import { getI18n } from "@/i18n";
import type { Lang } from "@/i18n/config";
import { formatNumber, formatReadingTimeLocalized } from "@/utils/i18n/date";

const segmenters = new Map<string, Intl.Segmenter>();

function wordSegmenter(locale: string): Intl.Segmenter {
  let segmenter = segmenters.get(locale);
  if (!segmenter) {
    segmenter = new Intl.Segmenter(locale, { granularity: "word" });
    segmenters.set(locale, segmenter);
  }
  return segmenter;
}

/** Remove every `open ... close` span (comments, display math). */
function stripDelimited(text: string, open: string, close: string): string {
  let out = "";
  let from = 0;
  for (;;) {
    const start = text.indexOf(open, from);
    if (start === -1) return out + text.slice(from);
    const end = text.indexOf(close, start + open.length);
    if (end === -1) return out + text.slice(from);
    out += `${text.slice(from, start)} `;
    from = end + close.length;
  }
}

const isSpace = (char: string | undefined) => !char || /\s/.test(char);
const isDigit = (char: string | undefined) =>
  !!char && char >= "0" && char <= "9";

/**
 * Remove inline `$...$` math from one line, using Pandoc's rule so prices
 * survive: the opening `$` is followed by a non-space, the closing `$` is
 * preceded by a non-space and not followed by a digit.
 */
function stripInlineMath(line: string): string {
  let out = "";
  let from = 0;
  let open = line.indexOf("$");
  while (open !== -1) {
    const escaped = line[open - 1] === "\\";
    let close = escaped || isSpace(line[open + 1]) ? -1 : open + 1;
    while (close !== -1) {
      close = line.indexOf("$", close + 1);
      if (close === -1) break;
      if (!isSpace(line[close - 1]) && !isDigit(line[close + 1])) break;
    }
    if (close === -1) {
      open = line.indexOf("$", open + 1);
      continue;
    }
    out += `${line.slice(from, open)} `;
    from = close + 1;
    open = line.indexOf("$", from);
  }
  return out + line.slice(from);
}

const FENCE_RE = /^\s*(?:```|~~~)/;
const LINK_DEFINITION_RE = /^\s{0,3}\[[^\]]+\]:\s/;

/**
 * Reduce Markdown to the text a reader reads. Code inside fences is kept
 * (readers do read code); the fence lines and info strings are not. Written
 * as linear scans rather than backtracking regexes, since it runs on every
 * post at build time.
 */
export function toReadableText(markdown: string): string {
  const text = stripDelimited(
    stripDelimited(markdown, "<!--", "-->"),
    "$$",
    "$$"
  );
  return (
    text
      .split("\n")
      // Fence lines with their info string (```ts title="x.ts") and
      // reference-style link definitions ([id]: https://...) are not read
      .filter(line => !FENCE_RE.test(line) && !LINK_DEFINITION_RE.test(line))
      .map(stripInlineMath)
      .join("\n")
      // Images: alt text and URL are not read
      .replaceAll(/!\[[^[\]]*\]\([^()]*\)/g, " ")
      // Links: keep the text, drop the URL
      .replaceAll(/\[([^[\]]*)\]\([^()]*\)/g, "$1")
      .replaceAll(/<\/?[A-Za-z][^>]*>/g, " ")
      .replaceAll(/\bhttps?:\/\/\S+/g, " ")
  );
}

/** Number of words a reader reads in a Markdown/plain-text document. */
export function countWords(content: string, locale: Lang = "en"): number {
  if (!content || typeof content !== "string") return 0;
  let words = 0;
  for (const segment of wordSegmenter(locale).segment(
    toReadableText(content)
  )) {
    if (segment.isWordLike) words++;
  }
  return words;
}

/**
 * Localized "N min read" label. Number formatting and the suffix both come
 * from the i18n layer, so Georgian pages render "5 წთ კითხვა".
 */
function readingTimeLabel(minutes: number, locale: Lang): string {
  const { t, lang } = getI18n(locale);
  return formatReadingTimeLocalized(minutes, lang, t("post.readingTime"));
}

/**
 * Guard against non-finite / non-positive rates: `words / 0` is Infinity and
 * `words / NaN` is NaN, both of which leaked through as "∞ min read" /
 * "NaN min read" labels. Any unusable rate falls back to the site default.
 */
function normalizeWordsPerMinute(wordsPerMinute: number): number {
  return Number.isFinite(wordsPerMinute) && wordsPerMinute > 0
    ? wordsPerMinute
    : FEATURES.readingTimeWPM;
}

export function calculateReadingTime(
  content: string,
  // REFACTORED: Default value comes from global settings
  wordsPerMinute: number = FEATURES.readingTimeWPM,
  locale: Lang = "en"
): ReadingTimeResult {
  if (!content || typeof content !== "string") {
    return {
      minutes: 1,
      words: 0,
      displayText: readingTimeLabel(1, locale),
    };
  }

  const words = countWords(content, locale);

  // Calculate minutes: round up to ensure minimum accuracy
  // Math.ceil ensures "1 word" = "1 min read" (not "0 min read")
  const minutes = Math.max(
    1,
    Math.ceil(words / normalizeWordsPerMinute(wordsPerMinute))
  );

  return {
    minutes,
    words,
    displayText: readingTimeLabel(minutes, locale),
  };
}

/**
 * Format reading time with word count
 *
 * @param result - Result from calculateReadingTime() (computed for the same locale)
 * @param locale - UI locale for number formatting and the "words" label
 * @returns Formatted string like "5 min read • 1,234 words"
 *
 * @example
 * ```ts
 * const result = calculateReadingTime(post.body);
 * const formatted = formatReadingTime(result);
 * console.log(formatted); // "5 min read • 1,234 words"
 * ```
 */
export function formatReadingTime(
  result: ReadingTimeResult,
  locale: Lang = "en"
): string {
  const { t, lang } = getI18n(locale);
  const wordCount = formatNumber(result.words, lang);
  return `${result.displayText} • ${wordCount} ${t("post.words")}`;
}

/**
 * Get reading time display for templates
 *
 * Convenience function that combines calculation and formatting.
 * Useful for direct use in Astro components.
 *
 * @param content - The content to analyze
 * @param includeWordCount - Whether to include word count in output
 * @param locale - UI locale (defaults to English)
 * @returns Formatted string like "5 min read" or "5 min read • 1,234 words"
 *
 * @example
 * ```astro
 * ---
 * import { getReadingTimeDisplay } from "@/utils/readingTime";
 * const readingTime = getReadingTimeDisplay(post.body);
 * ---
 * <span>{readingTime}</span>
 * ```
 */
export function getReadingTimeDisplay(
  content: string,
  includeWordCount: boolean = true,
  locale: Lang = "en"
): string {
  const result = calculateReadingTime(content, FEATURES.readingTimeWPM, locale);
  return includeWordCount
    ? formatReadingTime(result, locale)
    : result.displayText;
}

/**
 * Calculate reading time from word count
 *
 * @param wordCount - Number of words in the content
 * @param wordsPerMinute - Reading speed (default: 200 WPM)
 * @returns Object with minutes, words, and displayText
 */
export function calculateReadingTimeFromWords(
  wordCount: number,
  wordsPerMinute: number = FEATURES.readingTimeWPM,
  locale: Lang = "en"
): ReadingTimeResult {
  // NaN <= 0 is false, so non-finite counts need an explicit guard —
  // otherwise minutes/words propagate NaN/Infinity into the label.
  if (!Number.isFinite(wordCount) || wordCount <= 0) {
    return {
      minutes: 1,
      words: 0,
      displayText: readingTimeLabel(1, locale),
    };
  }

  // Calculate minutes: round up to ensure minimum accuracy
  const minutes = Math.max(
    1,
    Math.ceil(wordCount / normalizeWordsPerMinute(wordsPerMinute))
  );

  return {
    minutes,
    words: wordCount,
    displayText: readingTimeLabel(minutes, locale),
  };
}
