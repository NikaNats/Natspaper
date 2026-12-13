import type { CollectionEntry } from "astro:content";
import { slugifyStr } from "../core/slugify";
import postFilter from "./postFilter";
import { getI18n } from "@/i18n";

interface Tag {
  tag: string;
  tagName: string;
}

/**
 * Get unique tags from posts
 *
 * @param posts - Array of blog posts
 * @param locale - Optional locale for tag name translation (e.g., "en", "ka")
 *                If provided, tag names will be translated to the specified language
 * @returns Array of unique tags with slug and display name
 */
const getUniqueTags = (posts: CollectionEntry<"blog">[], locale?: string) => {
  // Linear dedup via Set: the previous findIndex-inside-filter was
  // O(T^2) in total tag occurrences (security-audit run-1 measured
  // quadratic aggregation on unbounded tag cardinality).
  const seen = new Set<string>();
  const tags: Tag[] = [];
  for (const post of posts.filter(postFilter)) {
    for (const tag of post.data.tags) {
      const tagSlug = slugifyStr(tag);
      if (seen.has(tagSlug)) continue;
      seen.add(tagSlug);
      // If locale is provided, use translated name, otherwise use original tag
      const tagName = locale
        ? getI18n(locale as "en" | "ka").tTag(tagSlug)
        : tag;
      tags.push({ tag: tagSlug, tagName });
    }
  }
  return tags.sort((tagA, tagB) => tagA.tag.localeCompare(tagB.tag));
};

export default getUniqueTags;
