/**
 * Dependency-free reader for top-level frontmatter scalars
 * ========================================================
 * The scheduled-publish cron job needs only `draft` and `pubDatetime` from
 * each post, and runs without `pnpm install` to stay fast and cheap. This
 * reader handles exactly the shapes those keys take (`key: value`, optionally
 * quoted) and ignores everything else.
 *
 * It is not a YAML parser. The content validation suite parses every post
 * with a real YAML parser and fails if this reader disagrees with it, so an
 * unusual frontmatter layout is caught in CI instead of silently mis-scheduling
 * a post.
 *
 * Keep it free of `@/` aliases and runtime imports (see `post/schedule.ts`).
 */

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const TOP_LEVEL_SCALAR_RE = /^([A-Za-z_][\w-]*):[ \t]*(.*?)[ \t]*$/;

/** The raw frontmatter block of a Markdown file, or null if there is none. */
export function extractFrontmatter(source: string): string | null {
  return FRONTMATTER_RE.exec(source.replace(/^\uFEFF/, ""))?.[1] ?? null;
}

function unquote(value: string): string {
  const withoutComment = value.replace(/\s+#.*$/, "");
  const quoted = /^(["'])(.*)\1$/.exec(withoutComment);
  return quoted ? (quoted[2] ?? "") : withoutComment;
}

/**
 * Top-level `key: value` pairs with a value on the same line. Keys whose value
 * is a nested block (`series:`, `tags:`) map to an empty string.
 */
export function readTopLevelScalars(frontmatter: string): Map<string, string> {
  const scalars = new Map<string, string>();
  for (const line of frontmatter.split(/\r?\n/)) {
    const match = TOP_LEVEL_SCALAR_RE.exec(line);
    if (match?.[1] !== undefined) {
      scalars.set(match[1], unquote(match[2] ?? ""));
    }
  }
  return scalars;
}

const EXPLICIT_OFFSET_RE =
  /\d:\d{2}(?::\d{2}(?:\.\d+)?)?[ \t]*(?:Z|[+-]\d{1,2}(?::?\d{2})?)$/i;
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME_RE =
  /^\d{4}-\d{2}-\d{2}[Tt ]\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:[ \t]*(?:Z|[+-]\d{1,2}(?::?\d{2})?))?$/i;

/** True if a timestamp string names its UTC offset (`Z` or `+04:00`). */
export function hasExplicitOffset(value: string): boolean {
  return EXPLICIT_OFFSET_RE.test(value.trim());
}

/**
 * Parse a frontmatter timestamp the way Astro's YAML loader does: a value
 * without an offset is UTC (YAML 1.1 timestamp rules), not local time as
 * `new Date("2026-01-01T09:00")` would assume.
 */
export function parseFrontmatterDate(value: string): Date | null {
  const trimmed = value.trim();
  if (DATE_ONLY_RE.test(trimmed)) return new Date(`${trimmed}T00:00:00Z`);
  if (!DATE_TIME_RE.test(trimmed)) return null;

  let iso = trimmed.replace(/^(\d{4}-\d{2}-\d{2})[Tt ]/, "$1T");
  iso = iso.replace(/T(\d):/, "T0$1:");
  iso = iso.replace(/[ \t]+(?=[Zz+-])/, "");
  iso = iso.replace(/([+-])(\d)(?=(?::?\d{2})?$)/, "$10$2");
  iso = iso.replace(/([+-]\d{2})$/, "$1:00");
  if (!hasExplicitOffset(iso)) iso += "Z";

  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** The scheduling fields of one post, read without a YAML parser. */
export interface ScheduleFields {
  draft: boolean;
  pubDatetime: Date | null;
}

export function readScheduleFields(source: string): ScheduleFields | null {
  const frontmatter = extractFrontmatter(source);
  if (frontmatter === null) return null;
  const scalars = readTopLevelScalars(frontmatter);
  const pub = scalars.get("pubDatetime");
  return {
    draft: scalars.get("draft")?.toLowerCase() === "true",
    pubDatetime: pub ? parseFrontmatterDate(pub) : null,
  };
}
