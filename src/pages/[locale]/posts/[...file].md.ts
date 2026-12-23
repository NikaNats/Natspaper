/**
 * Markdown version of each post: /{locale}/posts/{slug}.md
 *
 * Serves the post as plain Markdown (text/markdown) for language models,
 * agents and readers who want the source, linked from the HTML page with
 * <link rel="alternate" type="text/markdown"> and listed in /llms.txt.
 * Only native posts get one; a locale fallback has no Markdown of its own.
 * vercel.json marks these responses noindex so search engines index the
 * HTML page, which is the canonical version.
 */

import type { APIRoute, GetStaticPaths } from "astro";
import type { CollectionEntry } from "astro:content";
import { PostRepository } from "@/utils/post/repository";
import { getPostLocale, getPostSlug, getPostUrl } from "@/utils/post/postUrl";
import { LOCALE_CODES, type Lang } from "@/i18n/config";
import { SITE } from "@/config";
import { toAgentMarkdown } from "@/utils/markdown/agentMarkdown";

export const getStaticPaths = (async () => {
  const posts = await PostRepository.getSorted();
  return posts.flatMap(post => {
    const locale = getPostLocale(post.id);
    if (!locale) return [];
    return [
      {
        params: { locale, file: getPostSlug(post.id) },
        props: { post, locale },
      },
    ];
  });
}) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) => {
  const { post, locale } = props as {
    post: CollectionEntry<"blog">;
    locale: Lang;
  };
  const url = new URL(`${getPostUrl(locale, post.id)}/`, SITE.website).href;
  return new Response(toAgentMarkdown(post, url, LOCALE_CODES[locale]), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
};
