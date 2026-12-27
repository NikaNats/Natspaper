/**
 * Static full-text search index: one JSON file per locale, fetched the first
 * time a reader opens search (never on page load). Shape: ./utils/search/types.
 */
import type { APIRoute } from "astro";
import { SUPPORTED_LANGS, type Lang } from "@/i18n/config";
import { PostRepository } from "@/utils/post/repository";
import { buildSearchIndex } from "@/utils/search/buildIndex";

export function getStaticPaths() {
  return SUPPORTED_LANGS.map(locale => ({ params: { locale } }));
}

export const GET: APIRoute = async ({ params }) => {
  const locale = params.locale as Lang;
  // The repository is the single visibility gate (drafts and scheduled
  // posts are already excluded).
  const posts = await PostRepository.getByLocaleWithFallback(locale);

  return new Response(JSON.stringify(buildSearchIndex(posts, locale)), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
