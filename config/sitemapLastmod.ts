import fs from "node:fs";
import path from "node:path";

/**
 * Sitemap `<lastmod>` resolution for blog posts.
 *
 * Google and Bing only trust `lastmod` when it is "consistently and verifiably
 * accurate"; stamping every URL with the build time teaches crawlers to ignore
 * it. So:
 *   - post URLs get `modDatetime ?? pubDatetime` from frontmatter — the same
 *     value rendered as `article:modified_time`;
 *   - every other URL gets no `lastmod` at all (omitting it is correct when
 *     there is no meaningful content-change date).
 *
 * The sitemap integration runs in the Astro config, outside the content layer,
 * so frontmatter is read directly from disk. Only the two top-level date keys
 * are needed, which keeps this free of a YAML dependency.
 */

const CONTENT_DIR = path.resolve("src/content/blog");
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/;

function readDateKey(frontmatter: string, key: string): Date | undefined {
  const match = new RegExp(String.raw`^${key}:\s*["']?([^"'\r\n#]+)`, "m").exec(
    frontmatter
  );
  const raw = match?.[1]?.trim();
  if (!raw || raw === "null" || raw === "~") return undefined;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** Drafts are never built, so they must not count as published versions. */
function isDraft(file: string): boolean {
  const fm = FRONTMATTER.exec(fs.readFileSync(file, "utf8"))?.[1] ?? "";
  return /^draft:\s*true\s*(?:#.*)?$/m.test(fm);
}

/** Every published post file under `dir`. */
function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.mdx?$/.test(entry.name) && !isDraft(full) ? [full] : [];
  });
}

/**
 * Build a `"{locale}/{slug}"` → last-modified date map, where a locale without
 * its own translation inherits the date of the version its page renders
 * (DEFAULT_LANG first, then any) — mirroring `getByLocaleWithFallback`.
 */
export function buildPostLastmodMap(
  locales: readonly string[],
  defaultLocale: string,
  contentDir: string = CONTENT_DIR
): Map<string, Date> {
  // slug → locale → date
  const bySlug = new Map<string, Map<string, Date>>();

  for (const file of walk(contentDir)) {
    const rel = path.relative(contentDir, file).split(path.sep);
    const [locale, ...rest] = rel;
    if (!locale || rest.length === 0) continue;
    const slug = rest.join("/").replace(/\.mdx?$/, "").split("/").pop();
    if (!slug) continue;

    const fm = FRONTMATTER.exec(fs.readFileSync(file, "utf8"))?.[1];
    if (!fm) continue;
    const date = readDateKey(fm, "modDatetime") ?? readDateKey(fm, "pubDatetime");
    if (!date) continue;

    const versions = bySlug.get(slug) ?? new Map<string, Date>();
    versions.set(locale, date);
    bySlug.set(slug, versions);
  }

  const result = new Map<string, Date>();
  for (const [slug, versions] of bySlug) {
    const fallback =
      versions.get(defaultLocale) ?? versions.values().next().value;
    for (const locale of locales) {
      const date = versions.get(locale) ?? fallback;
      if (date) result.set(`${locale}/${slug}`, date);
    }
  }
  return result;
}

/**
 * Keys (`"{locale}/{slug}"`) of posts that exist *natively* in that locale —
 * i.e. a source file is present, as opposed to a locale-fallback rendering of
 * another locale's post. Fallback pages are `noindex` (PostDetails →
 * Seo.astro) and must not be submitted to crawlers as indexable URLs.
 */
export function buildNativePostKeys(
  contentDir: string = CONTENT_DIR
): Set<string> {
  const keys = new Set<string>();
  for (const file of walk(contentDir)) {
    const rel = path.relative(contentDir, file).split(path.sep);
    const [locale, ...rest] = rel;
    if (!locale || rest.length === 0) continue;
    const slug = rest.join("/").replace(/\.mdx?$/, "").split("/").pop();
    if (slug) keys.add(`${locale}/${slug}`);
  }
  return keys;
}

/**
 * True when `/{locale}/posts/{slug}` renders a fallback (noindex) copy: the
 * slug exists natively in some locale, but not in this one. Numeric segments
 * are pagination (`/posts/2/`), never post slugs to exclude.
 */
export function isFallbackPostSlug(
  nativeKeys: ReadonlySet<string>,
  locale: string,
  slug: string
): boolean {
  if (/^\d+$/.test(slug)) return false;
  if (nativeKeys.has(`${locale}/${slug}`)) return false;
  for (const key of nativeKeys) {
    if (key.endsWith(`/${slug}`)) return true;
  }
  return false;
}

/**
 * Sitemap inclusion policy for a built page URL:
 * - the bare origin (a noindex language-redirect stub) is excluded;
 * - 404 pages are excluded;
 * - archives are excluded when the feature is disabled (URLs carry a
 *   trailing slash, so normalize before comparing);
 * - locale-fallback post pages are excluded (they are noindex by design);
 * - the About/CV page is excluded (it is unlisted: noindex, no site links);
 * - search and single-tag pages are excluded (noindex: they only repeat links
 *   that the posts listing already has).
 */
/**
 * Locales with at least one native (non-draft) post, plus the default.
 * Mirrors getIndexableLocales() in src/utils/seo/locales.ts, which decides
 * the same thing at render time for robots/hreflang.
 */
export function indexableLocalesFromKeys(
  nativeKeys: ReadonlySet<string>,
  defaultLocale: string
): Set<string> {
  const locales = new Set<string>([defaultLocale]);
  for (const key of nativeKeys) {
    const locale = key.split("/")[0];
    if (locale) locales.add(locale);
  }
  return locales;
}

export function shouldIncludeSitemapPage(
  url: string,
  nativeKeys: ReadonlySet<string>,
  indexableLocales: ReadonlySet<string>
): boolean {
  const pathname = new URL(url).pathname;
  if (pathname === "/") return false;
  if (pathname.includes("/404")) return false;
  const normalized = pathname.replace(/\/$/, "");
  // Interface-only locales (no native post yet) are noindex.
  const pageLocale = normalized.split("/")[1];
  if (pageLocale && !indexableLocales.has(pageLocale)) return false;
  // Navigation indexes that repeat the post list carry noindex.
  if (/^\/[^/]+\/(?:archives|tags)$/.test(normalized)) return false;
  if (/^\/[^/]+\/about$/.test(normalized)) return false;
  if (/^\/[^/]+\/(?:search|tags\/.+)$/.test(normalized)) return false;
  const postMatch = /^\/([^/]+)\/posts\/([^/]+)$/.exec(normalized);
  if (postMatch?.[1] && postMatch[2]) {
    if (isFallbackPostSlug(nativeKeys, postMatch[1], postMatch[2])) {
      return false;
    }
  }
  return true;
}

/**
 * Resolve `lastmod` for a sitemap URL, or `undefined` for non-post pages.
 * Matches `/{locale}/posts/{slug}/` but not paginated `/{locale}/posts/2/`.
 */
export function lastmodForUrl(
  url: string,
  map: ReadonlyMap<string, Date>
): string | undefined {
  const match = /\/([a-z]{2}(?:-[A-Za-z]+)?)\/posts\/([^/]+)\/?$/.exec(
    new URL(url).pathname
  );
  if (!match) return undefined;
  return map.get(`${match[1]}/${match[2]}`)?.toISOString();
}
