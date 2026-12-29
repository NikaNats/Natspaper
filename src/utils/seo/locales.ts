/**
 * Which locales count as real, indexable versions of the site.
 *
 * A locale is indexable once it has at least one published post written in
 * it (not a fallback). Until then its pages are interface translations
 * around content in another language: they stay reachable for visitors but
 * carry `noindex`, are left out of the sitemap, and are never advertised as
 * an hreflang alternate. Publishing the first native post in a locale turns
 * all of that on without a code change.
 *
 * Google: hreflang must point to indexable pages that return the same set of
 * alternates; an alternate that is noindex or canonicalized elsewhere makes
 * the whole cluster ignored.
 */
import { DEFAULT_LANG, SUPPORTED_LANGS, type Lang } from "@/i18n/config";
import { PostRepository } from "@/utils/post/repository";
import { getPostLocale, getPostSlug, getPostUrl } from "@/utils/post/postUrl";

/** Locales with at least one published native post; the default always. */
export async function getIndexableLocales(): Promise<Lang[]> {
  const posts = await PostRepository.getSorted();
  const withContent = new Set<Lang>([DEFAULT_LANG]);
  for (const post of posts) {
    const locale = getPostLocale(post.id);
    if (locale) withContent.add(locale);
  }
  return SUPPORTED_LANGS.filter(lang => withContent.has(lang));
}

/** Only native translations whose canonical URL points back to the local page. */
export async function getPostAlternateLocales(
  slug: string,
  site: URL
): Promise<Lang[]> {
  const posts = await PostRepository.getSorted();
  const bare = getPostSlug(slug);
  const locales = new Set<Lang>();
  for (const post of posts) {
    if (getPostSlug(post.id) !== bare) continue;
    const locale = getPostLocale(post.id);
    if (!locale) continue;
    const canonical = post.data.canonicalURL;
    if (
      canonical &&
      canonical !== new URL(getPostUrl(locale, bare) + "/", site).href
    )
      continue;
    locales.add(locale);
  }
  return SUPPORTED_LANGS.filter(lang => locales.has(lang));
}
