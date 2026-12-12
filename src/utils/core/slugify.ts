/**
 * Simple kebab-case converter. Replaces lodash.kebabcase to remove dependency.
 * Handles: spaces, camelCase, PascalCase, special chars, consecutive separators,
 * letter-number transitions, and dots.
 */
/**
 * Trims every leading/trailing occurrence of `char` with a linear scan
 * (regex alternatives such as /^-+|-+$/ backtrack super-linearly).
 */
export function trimChar(str: string, char: string): string {
  let start = 0;
  let end = str.length;
  while (start < end && str[start] === char) start++;
  while (end > start && str[end - 1] === char) end--;
  return str.slice(start, end);
}

function toKebabCase(str: string): string {
  // Unicode-aware letter classes (\p{L}): the ASCII-only \w stripped every
  // non-ASCII letter, so a Georgian tag like "ტექნოლოგია" slugified to ""
  // and distinct non-ASCII tags collided on the empty slug (getUniqueTags).
  const hyphenated = str
    .replaceAll(".", "-") // dots → hyphens (Node.js → Node-js)
    .replace(/([\p{Ll}])(\p{Lu})/gu, "$1-$2") // camelCase → camel-Case
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1-$2") // HTMLParser → HTML-Parser
    .replace(/(\p{L})(\p{N})/gu, "$1-$2") // letter→number: Web3 → Web-3
    .replace(/(\p{N})(\p{L})/gu, "$1-$2") // number→letter: 3D → 3-D
    .replace(/[\s_]/g, "-") // spaces/underscores → hyphen
    .replace(/[^\p{L}\p{N}\p{M}-]/gu, "") // keep letters/digits/marks + hyphen
    .replace(/-{2,}/g, "-"); // collapse consecutive hyphens
  return trimChar(hyphenated, "-").toLowerCase();
}

export const slugifyStr = (str: string) => {
  const cleanStr = str.replaceAll("C#", "CSharp").replaceAll("c#", "csharp");
  return toKebabCase(cleanStr);
};

export const slugifyAll = (arr: string[]) => arr.map(str => slugifyStr(str));

/**
 * Safely extracts the last segment of a path/slug.
 * Guaranteed to return a non-empty string.
 *
 * @param path - The path or slug to extract from (e.g., "en/posts/my-post")
 * @returns The last segment (e.g., "my-article"), or the original path if no segments exist
 *
 * @example
 * getLastPathSegment("en/posts/my-article") // Returns: "my-article"
 * getLastPathSegment("simple-slug") // Returns: "simple-slug"
 * getLastPathSegment("") // Returns: ""
 */
export function getLastPathSegment(path: string | undefined): string {
  if (!path) return "";
  const last = path.split("/").at(-1);
  // Guaranteed to return a string (never undefined)
  return last ?? path;
}
