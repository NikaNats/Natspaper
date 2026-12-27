/**
 * Build-time side of search: turns published posts into the entries of
 * /{locale}/search-index.json. Runs only during the static build (it imports
 * the content layer); the browser side lives in ./engine and ./loader.
 */
import { SITE } from "@/config";
import { searchKeywords } from "@/i18n";
import { LANGUAGES, type Lang } from "@/i18n/config";
import { formatDate } from "@/utils/i18n/date";
import { getPostSlug, getPostUrl } from "@/utils/post/postUrl";
import type { PostWithFallback } from "@/utils/post/repository";
import { markdownToPlainText } from "./plainText";
import {
  SEARCH_INDEX_VERSION,
  type SearchIndexEntry,
  type SearchIndexFile,
} from "./types";

export function toSearchEntry(
  { post, isFallback, originalLocale }: PostWithFallback,
  locale: Lang
): SearchIndexEntry {
  const { title, description, tags, pubDatetime, timezone } = post.data;
  return {
    t: title,
    d: description,
    k: searchKeywords(tags ?? []),
    b: markdownToPlainText(post.body),
    u: getPostUrl(locale, getPostSlug(post.id)),
    p: formatDate(pubDatetime, locale, "short", timezone ?? SITE.timezone),
    l: isFallback && originalLocale ? LANGUAGES[originalLocale] : "",
  };
}

export function buildSearchIndex(
  posts: PostWithFallback[],
  locale: Lang
): SearchIndexFile {
  return {
    v: SEARCH_INDEX_VERSION,
    entries: posts.map(post => toSearchEntry(post, locale)),
  };
}
