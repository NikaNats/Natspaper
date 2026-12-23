import { getLastPathSegment, trimChar } from "@/utils/core/slugify";

const FNV_PRIME_32 = 16777619;
const FNV_OFFSET_BASIS_32 = 2166136261;

function hashToBase36(value: string): string {
  let hash = FNV_OFFSET_BASIS_32;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.codePointAt(index) ?? 0;
    hash = Math.imul(hash, FNV_PRIME_32);
  }

  return (hash >>> 0).toString(36);
}

function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") end--;
  return value.slice(0, end);
}

export function sanitizeTransitionToken(value: string): string {
  const collapsed = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-{2,}/g, "-");
  return trimChar(collapsed, "-");
}

export function getPostTitleTransitionName(postSlug: string): string {
  const normalizedPath = trimTrailingSlashes(postSlug);
  const slugSegment = getLastPathSegment(normalizedPath);

  if (!slugSegment) {
    return "post-title-post";
  }

  const sanitizedSlug = sanitizeTransitionToken(slugSegment);
  if (sanitizedSlug) {
    return `post-title-${sanitizedSlug}`;
  }

  return `post-title-h${hashToBase36(slugSegment)}`;
}

/**
 * `style` attribute value that names an element for native cross-document
 * View Transitions. Used instead of Astro's `transition:name`, which emits a
 * separate inline <style> block per name: one per post and per tag, so the
 * CSP hash list (style-src-elem) would grow with every post. A style
 * attribute is covered by style-src-attr and adds nothing to the policy.
 */
export function viewTransitionStyle(name: string): string {
  const ident = sanitizeTransitionToken(name) || `vt-${hashToBase36(name)}`;
  return `view-transition-name: ${ident}`;
}

/** Shared name for a tag chip and its archive heading, so they morph. */
export function getTagTransitionName(tagSlug: string): string {
  return `tag-${tagSlug}`;
}
