import type { CollectionEntry } from "astro:content";
import { FEATURES } from "@/config";

/**
 * Determine if a blog post should be published.
 *
 * Logic:
 * 1. Drafts are never published. The only exception is a dev server started
 *    with SHOW_DRAFTS=true (previewing drafts, E2E fixtures); a production
 *    build ignores the variable.
 * 2. Compares the post's UTC timestamp vs Current UTC timestamp.
 * 3. Applies a margin to allow caching slightly before the exact second.
 */
const postFilter = ({ data }: CollectionEntry<"blog">) => {
  // 1. Drafts are never published
  const showDrafts = import.meta.env.DEV && process.env.SHOW_DRAFTS === "true";
  if (data.draft && !showDrafts) {
    return false;
  }

  // 2. In development, show all non-draft posts immediately
  if (import.meta.env.DEV) {
    return true;
  }

  // 3. Scheduling Logic (Production)
  // Astro/Zod parses frontmatter dates as UTC. We compare against Date.now() (also UTC).
  const publishTime = data.pubDatetime.getTime();
  const now = Date.now();

  // Allow posts to appear slightly before schedule (e.g., 15 mins)
  // to account for build times and cache warming.
  const marginMs = FEATURES.scheduledPostMargin;
  const effectivePublishTime = publishTime - marginMs;

  return now > effectivePublishTime;
};

export default postFilter;
