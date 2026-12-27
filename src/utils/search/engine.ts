/**
 * The one search engine behind the header dialog and the /search page.
 *
 * - AND semantics: every query term must appear somewhere in the post
 *   (title, summary, tags or body text).
 * - Substring matching on normalized text (see ./normalize), which handles
 *   prefixes, accents and Georgian inflection without a stemmer.
 * - Ranking: a hit in the title outweighs tags, which outweigh the summary,
 *   which outweighs the body; a hit at a word start scores higher than one
 *   inside a word. Ties keep index order (newest first).
 * - Body-only hits get a short excerpt around the first match, so the
 *   reader sees why the post was returned.
 *
 * At the size of this blog (tens of posts, well under 100 KB of text per
 * locale) a linear scan takes well under a millisecond, so there is no
 * inverted index to build, ship or keep in sync. Revisit (e.g. Pagefind)
 * only if the index grows past a few hundred posts.
 */
import { normalizeText, normalizeWithMap, tokenizeQuery } from "./normalize";
import type { SearchIndexEntry } from "./types";

export interface PreparedEntry {
  entry: SearchIndexEntry;
  /** Normalized fields, computed once when the index loads. */
  title: string;
  description: string;
  keywords: string;
  body: string;
}

export interface SearchHit {
  entry: SearchIndexEntry;
  score: number;
  /** Plain-text excerpt around the first body match, or "" if not needed. */
  excerpt: string;
}

export interface SearchResult {
  terms: string[];
  hits: SearchHit[];
}

const WEIGHTS = { title: 12, keywords: 6, description: 4, body: 1 } as const;
const WORD_START_BONUS = 2;
/** Body occurrences beyond this add nothing (stops long posts dominating). */
const MAX_BODY_OCCURRENCES = 5;

export function prepareEntries(entries: SearchIndexEntry[]): PreparedEntry[] {
  return entries.map(entry => ({
    entry,
    title: normalizeText(entry.t),
    description: normalizeText(entry.d),
    keywords: normalizeText(entry.k),
    body: normalizeText(entry.b),
  }));
}

const WORD_CHAR = /[\p{L}\p{N}]/u;

function isWordStart(text: string, index: number): boolean {
  return index === 0 || !WORD_CHAR.test(text[index - 1] ?? "");
}

function countOccurrences(text: string, term: string, limit: number): number {
  let count = 0;
  let from = 0;
  while (count < limit) {
    const at = text.indexOf(term, from);
    if (at === -1) break;
    count++;
    from = at + term.length;
  }
  return count;
}

function fieldScore(text: string, term: string, weight: number): number {
  const at = text.indexOf(term);
  if (at === -1) return 0;
  return weight * (isWordStart(text, at) ? WORD_START_BONUS : 1);
}

/** Score of one term in one entry; 0 means the term is absent. */
function termScore(item: PreparedEntry, term: string): number {
  const body = countOccurrences(item.body, term, MAX_BODY_OCCURRENCES);
  return (
    fieldScore(item.title, term, WEIGHTS.title) +
    fieldScore(item.keywords, term, WEIGHTS.keywords) +
    fieldScore(item.description, term, WEIGHTS.description) +
    body * WEIGHTS.body
  );
}

export function search(
  items: PreparedEntry[],
  query: string,
  limit = Number.POSITIVE_INFINITY
): SearchResult {
  const terms = tokenizeQuery(query);
  if (terms.length === 0) {
    return {
      terms,
      hits: items
        .slice(0, limit)
        .map(({ entry }) => ({ entry, score: 0, excerpt: "" })),
    };
  }

  const scored: { item: PreparedEntry; score: number; order: number }[] = [];
  items.forEach((item, order) => {
    let score = 0;
    for (const term of terms) {
      const s = termScore(item, term);
      if (s === 0) return;
      score += s;
    }
    scored.push({ item, score, order });
  });

  scored.sort((a, b) => b.score - a.score || a.order - b.order);

  return {
    terms,
    hits: scored.slice(0, limit).map(({ item, score }) => ({
      entry: item.entry,
      score,
      excerpt: needsExcerpt(item, terms)
        ? makeExcerpt(item.entry.b, terms)
        : "",
    })),
  };
}

/** An excerpt is shown only when the visible fields don't explain the hit. */
function needsExcerpt(item: PreparedEntry, terms: string[]): boolean {
  return terms.some(
    term => !item.title.includes(term) && !item.description.includes(term)
  );
}

const EXCERPT_LENGTH = 160;

/**
 * About `EXCERPT_LENGTH` characters of `text` around the earliest match of
 * any term, cut at word boundaries, with "…" where text was cut.
 */
export function makeExcerpt(
  text: string,
  terms: string[],
  length = EXCERPT_LENGTH
): string {
  if (!text) return "";
  const { text: normalized, map } = normalizeWithMap(text);
  let first = -1;
  for (const term of terms) {
    const at = normalized.indexOf(term);
    if (at !== -1 && (first === -1 || at < first)) first = at;
  }
  if (first === -1) return "";

  const center = map[first] ?? 0;
  let start = Math.max(0, center - Math.floor(length / 3));
  let end = Math.min(text.length, start + length);
  start = Math.max(0, end - length);

  if (start > 0) {
    const space = text.indexOf(" ", start);
    if (space !== -1 && space < center) start = space + 1;
  }
  if (end < text.length) {
    const space = text.lastIndexOf(" ", end);
    if (space > center) end = space;
  }

  return `${start > 0 ? "… " : ""}${text.slice(start, end).trim()}${
    end < text.length ? " …" : ""
  }`;
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

/**
 * Splits `text` into plain and matching segments for the given normalized
 * terms. Works on the original text, so accents and case are preserved in
 * the output while matching stays accent- and case-insensitive. Overlapping
 * matches are merged. Rendering is left to the caller (no HTML here, so
 * nothing to escape).
 */
export function highlight(text: string, terms: string[]): HighlightSegment[] {
  if (!text) return [];
  if (terms.length === 0) return [{ text, match: false }];

  const { text: normalized, map } = normalizeWithMap(text);
  const ranges: [number, number][] = [];
  for (const term of terms) {
    let from = 0;
    while (from <= normalized.length - term.length) {
      const at = normalized.indexOf(term, from);
      if (at === -1) break;
      const start = map[at] ?? 0;
      const lastUnit = at + term.length - 1;
      const lastChar = map[lastUnit] ?? start;
      // End after the whole original character the last unit came from.
      const codePoint = text.codePointAt(lastChar) ?? 0;
      ranges.push([start, lastChar + (codePoint > 0xffff ? 2 : 1)]);
      from = at + term.length;
    }
  }
  if (ranges.length === 0) return [{ text, match: false }];

  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor)
      segments.push({ text: text.slice(cursor, start), match: false });
    segments.push({ text: text.slice(start, end), match: true });
    cursor = end;
  }
  if (cursor < text.length)
    segments.push({ text: text.slice(cursor), match: false });
  return segments;
}
