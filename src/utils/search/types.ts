/**
 * Shape of /{locale}/search-index.json. Keys are one letter because the
 * file is downloaded by every reader who opens search.
 */
export interface SearchIndexEntry {
  /** Title */
  t: string;
  /** Summary (frontmatter description) */
  d: string;
  /** Tags: slugs and translated names, space-separated */
  k: string;
  /** Body as plain text, for full-text matching and excerpts */
  b: string;
  /** URL */
  u: string;
  /** Formatted publication date */
  p: string;
  /** Source-language label for fallback posts, else empty */
  l: string;
}

/** Bumped when the entry shape changes, so stale caches are detectable. */
export const SEARCH_INDEX_VERSION = 2;

export interface SearchIndexFile {
  v: typeof SEARCH_INDEX_VERSION;
  entries: SearchIndexEntry[];
}
