// Browser-safe public API of the search module (build-time code lives in
// ./buildIndex and is imported directly by the index route).
export { normalizeText, tokenizeQuery } from "./normalize";
export {
  search,
  highlight,
  makeExcerpt,
  prepareEntries,
  type PreparedEntry,
  type SearchHit,
  type HighlightSegment,
} from "./engine";
export {
  loadSearchIndex,
  parseSearchIndex,
  type SearchLoadError,
  type SearchLoadResult,
} from "./loader";
export type { SearchIndexEntry, SearchIndexFile } from "./types";
