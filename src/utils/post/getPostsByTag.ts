import type { CollectionEntry } from "astro:content";
import getSortedPosts from "./getSortedPosts";
import { slugifyAll } from "../core/slugify";

// Tags pages call getPostsByTag once per distinct tag. Slugifying every
// post's tags on every call made aggregation O(D*T) (security-audit run-1
// measured quadratic growth on unbounded tag cardinality). Cache each
// post's slugified tags by object identity — repository memoization
// returns stable post references within a build, so this turns the
// fan-out into O(T) slugify work plus O(D*P) cheap includes() checks.
const slugCache = new WeakMap<object, string[]>();

function slugsOf(post: CollectionEntry<"blog">): string[] {
  let slugs = slugCache.get(post);
  if (!slugs) {
    slugs = slugifyAll(post.data.tags);
    slugCache.set(post, slugs);
  }
  return slugs;
}

const getPostsByTag = (posts: CollectionEntry<"blog">[], tag: string) =>
  getSortedPosts(posts.filter(post => slugsOf(post).includes(tag)));

export default getPostsByTag;
