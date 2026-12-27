/**
 * Text normalization shared by the search index, the search dialog and the
 * search page, so every surface matches exactly the same way.
 *
 * Matching is case- and accent-insensitive: "Résumé" matches "resume".
 * Georgian needs no special casing rules beyond `toLowerCase()`, which also
 * folds the rare Mtavruli capitals (U+1C90–U+1CBF) to Mkhedruli.
 */

const COMBINING_MARK = /\p{M}/gu;

/** Lower-cases, decomposes and drops combining marks. */
export function normalizeText(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(COMBINING_MARK, "");
}

/**
 * Normalized text plus, for every UTF-16 unit of it, the index of the
 * original character it came from. Lets a match found in normalized text be
 * mapped back onto the original for highlighting and snippets, even when
 * normalization changed the length (e.g. "é" → "e", "ﬁ" → "fi").
 */
export interface NormalizedText {
  text: string;
  /** `map[i]` = offset in the original of normalized unit `i`. */
  map: number[];
}

export function normalizeWithMap(value: string): NormalizedText {
  let text = "";
  const map: number[] = [];
  let offset = 0;
  for (const char of value) {
    const normalized = normalizeText(char);
    for (let i = 0; i < normalized.length; i++) map.push(offset);
    text += normalized;
    offset += char.length;
  }
  return { text, map };
}

/** Longest query that is processed; anything after it is ignored. */
export const MAX_QUERY_LENGTH = 200;
/** Most terms a query is split into; extra terms are ignored. */
export const MAX_TERMS = 12;

/**
 * Splits a query into unique normalized terms. Terms are whitespace-
 * separated, so "c#", "async/await" and "ალგორითმ" stay intact; partial
 * words still match because terms are matched as substrings, which also
 * covers Georgian suffixes ("ალგორითმ" finds "ალგორითმები").
 */
export function tokenizeQuery(query: string): string[] {
  const terms = normalizeText(query.slice(0, MAX_QUERY_LENGTH))
    .split(/\s+/u)
    .filter(Boolean);
  return [...new Set(terms)].slice(0, MAX_TERMS);
}
