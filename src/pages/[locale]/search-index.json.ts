/**
 * Static search index for the header search dialog: one small JSON file per
 * locale, fetched the first time the dialog opens (never on page load).
 */
import type { APIRoute } from "astro";
import { SUPPORTED_LANGS, LANGUAGES, type Lang } from "@/i18n/config";
import { getI18n } from "@/i18n";
import { SITE } from "@/config";
import { PostRepository } from "@/utils/post/repository";
import { getPostSlug, getPostUrl } from "@/utils/post";
import postFilter from "@/utils/post/postFilter";
import { formatDate } from "@/utils/i18n/date";

export interface SearchIndexEntry {
  /** Title */
  t: string;
  /** Description */
  d: string;
  /** Tags (slug and translated name), space-separated */
  k: string;
  /** URL */
  u: string;
  /** Formatted publication date */
  p: string;
  /** Source-language label for fallback posts, else empty */
  l: string;
}

export function getStaticPaths() {
  return SUPPORTED_LANGS.map(locale => ({ params: { locale } }));
}

export const GET: APIRoute = async ({ params }) => {
  const locale = (params.locale as Lang) || "en";
  const { tTag } = getI18n(locale);
  const posts = (await PostRepository.getByLocaleWithFallback(locale)).filter(
    ({ post }) => postFilter(post)
  );

  const entries: SearchIndexEntry[] = posts.map(
    ({ post, isFallback, originalLocale }) => ({
      t: post.data.title,
      d: post.data.description,
      k: post.data.tags.map((tag: string) => `${tag} ${tTag(tag)}`).join(" "),
      u: getPostUrl(locale, getPostSlug(post.id)),
      p: formatDate(
        post.data.pubDatetime,
        locale,
        "short",
        post.data.timezone ?? SITE.timezone
      ),
      l: isFallback && originalLocale ? LANGUAGES[originalLocale] : "",
    })
  );

  return new Response(JSON.stringify(entries), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
