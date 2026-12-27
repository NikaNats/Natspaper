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

const TOP_LEVEL_SCALAR_RE = /^([A-Za-z_][\w-]*):(.*)$/;

/** The raw frontmatter block of a Markdown file, or null if there is none. */
export function extractFrontmatter(source: string): string | null {
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (lines[0] !== "---") return null;
  const end = lines.indexOf("---", 1);
  return end === -1 ? null : lines.slice(1, end).join("\n");
}

function unquote(value: string): string {
  const comment = value.search(/\s#/);
  const bare = (comment === -1 ? value : value.slice(0, comment)).trim();
  const quote = bare[0];
  return bare.length >= 2 &&
    (quote === '"' || quote === "'") &&
    bare.endsWith(quote)
    ? bare.slice(1, -1)
    : bare;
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

interface TimestampParts {
  date: string;
  time?: string;
  zone?: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^(\d{1,2}):(\d{2})(:\d{2}(?:\.\d+)?)?$/;
const ZONE_RE = /(?:Z|[+-]\d{1,2}(?::?\d{2})?)$/i;

/** Split a YAML timestamp into date, time and UTC offset, or null. */
function splitTimestamp(value: string): TimestampParts | null {
  const trimmed = value.trim();
  const separator = trimmed.search(/[T ]/i);
  const date = separator === -1 ? trimmed : trimmed.slice(0, separator);
  if (!DATE_RE.test(date)) return null;
  if (separator === -1) return { date };

  let time = trimmed.slice(separator + 1);
  const zone = ZONE_RE.exec(time)?.[0];
  if (zone) time = time.slice(0, -zone.length);
  time = time.trim();
  if (!TIME_RE.test(time)) return null;
  return zone ? { date, time, zone } : { date, time };
}

/** "Z", "+4", "-0530", "+04:00" → "Z", "+04:00", "-05:30", "+04:00" */
function normalizeZone(zone: string): string {
  if (zone.toUpperCase() === "Z") return "Z";
  const digits = zone.slice(1).replace(":", "");
  const hours = digits.length <= 2 ? digits : digits.slice(0, -2);
  const minutes = digits.length <= 2 ? "00" : digits.slice(-2);
  return `${zone[0]}${hours.padStart(2, "0")}:${minutes}`;
}

/** True if a timestamp string names its UTC offset (`Z` or `+04:00`). */
export function hasExplicitOffset(value: string): boolean {
  return splitTimestamp(value)?.zone !== undefined;
}

/**
 * Parse a frontmatter timestamp the way Astro's YAML loader does: a value
 * without an offset is UTC (YAML 1.1 timestamp rules), not local time as
 * `new Date("2026-01-01T09:00")` would assume.
 */
export function parseFrontmatterDate(value: string): Date | null {
  const parts = splitTimestamp(value);
  if (!parts) return null;
  const [hours = "", minutes = "", seconds = ":00"] =
    TIME_RE.exec(parts.time ?? "00:00")?.slice(1) ?? [];
  const zone = parts.zone ? normalizeZone(parts.zone) : "Z";
  const date = new Date(
    `${parts.date}T${hours.padStart(2, "0")}:${minutes}${seconds}${zone}`
  );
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
