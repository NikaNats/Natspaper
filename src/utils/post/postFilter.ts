import type { CollectionEntry } from "astro:content";
import { FEATURES } from "@/config";
import { isPublishedAt } from "./schedule";

/**
 * Decide whether a blog post is part of the current build.
 *
 * 1. Drafts are never published. The only exception is a dev server started
 *    with SHOW_DRAFTS=true (previewing drafts, E2E fixtures); a production
 *    build ignores the variable.
 * 2. The dev server shows every non-draft post, scheduled ones included, so
 *    authors can preview them.
 * 3. A production build includes a post once its `pubDatetime` (minus the
 *    scheduling margin) has passed at build time. Future-dated posts go live
 *    when the scheduled-publish workflow redeploys the site; see
 *    `./schedule.ts` and `.github/workflows/scheduled-publish.yml`.
 */
const postFilter = ({ data }: CollectionEntry<"blog">) => {
  if (import.meta.env.DEV) {
    const showDrafts = process.env.SHOW_DRAFTS === "true";
    return !data.draft || showDrafts;
  }

  return isPublishedAt(data, Date.now(), FEATURES.scheduledPostMargin);
};

export default postFilter;
