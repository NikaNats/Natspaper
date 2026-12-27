/**
 * Cross-file content validation
 * =============================
 * The Zod schema in `src/content.config.ts` validates one post at a time,
 * during the build. This module checks what a per-entry schema cannot see:
 *
 * - file layout: `<locale>/<slug>.md(x)`, a supported locale, a URL-safe slug;
 * - timestamps that name their UTC offset, so a scheduled post goes live at
 *   the moment the author meant (`2026-01-10T09:00` is read as UTC, which is
 *   13:00 in Tbilisi);
 * - agreement between the scheduler's dependency-free frontmatter reader and
 *   a real YAML parser, so a post is never mis-scheduled silently;
 * - Georgian summaries short enough for two lines on a phone (the schema
 *   does not know the locale);
 * - series parts that are unique and consistently titled within a locale;
 * - translations that agree on series membership (a draft translation is
 *   fine: readers get the published language as a fallback).
 *
 * It runs in the unit test suite (`pnpm content:check`), so CI rejects bad
 * content before a build or a scheduled deploy picks it up.
 */

import { parse } from "yaml";
import { SUPPORTED_LANGS } from "@/i18n/config";
import {
  extractFrontmatter,
  hasExplicitOffset,
  parseFrontmatterDate,
  readScheduleFields,
} from "./frontmatterScalars";

export interface ContentFile {
  /** Path relative to `src/content/blog`, with forward slashes */
  path: string;
  source: string;
}

export interface ContentIssue {
  path: string;
  message: string;
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Schema limit is 85; Georgian letters are wider, so fewer fit. */
const MAX_GEORGIAN_SUMMARY = 70;
const TIMESTAMP_KEYS = ["pubDatetime", "modDatetime"] as const;

interface ParsedPost {
  path: string;
  locale: string;
  slug: string;
  data: Record<string, unknown>;
}

interface Series {
  id: string;
  order: number;
  title: string;
}

function asSeries(value: unknown): Series | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { id, order, title } = value as Record<string, unknown>;
  return typeof id === "string" &&
    typeof order === "number" &&
    typeof title === "string"
    ? { id, order, title }
    : undefined;
}

function checkTimestamps(
  data: Record<string, unknown>,
  report: (message: string) => void
): void {
  for (const key of TIMESTAMP_KEYS) {
    const value = data[key];
    if (value === undefined || value === null) continue;
    if (typeof value !== "string" || parseFrontmatterDate(value) === null) {
      report(`${key} is not a valid timestamp: ${JSON.stringify(value)}`);
    } else if (!hasExplicitOffset(value)) {
      const example = /T|\s\d/.test(value) ? value : `${value}T00:00:00`;
      report(
        `${key} "${value}" has no UTC offset and would be read as UTC. Write it as "${example}Z" or with the local offset, e.g. "${example}+04:00".`
      );
    }
  }
}

/** Fail if the scheduler's quick reader disagrees with the YAML parser. */
function checkScheduleReader(
  file: ContentFile,
  data: Record<string, unknown>,
  report: (message: string) => void
): void {
  const quick = readScheduleFields(file.source);
  const draft = data.draft === true;
  const pub =
    typeof data.pubDatetime === "string"
      ? parseFrontmatterDate(data.pubDatetime)
      : null;
  if (
    quick?.draft !== draft ||
    quick.pubDatetime?.getTime() !== pub?.getTime()
  ) {
    report(
      "Write `draft` and `pubDatetime` as plain top-level `key: value` lines; the scheduled-publish job could not read them."
    );
  }
}

function parsePost(
  file: ContentFile,
  report: (message: string) => void
): ParsedPost | undefined {
  const [locale = "", ...rest] = file.path.split("/");
  const name = rest.join("/");
  const slug = name.replace(/\.mdx?$/, "");

  if (!(SUPPORTED_LANGS as readonly string[]).includes(locale)) {
    report(
      `Posts live in a locale folder (${SUPPORTED_LANGS.join(", ")}), not "${locale}".`
    );
  }
  if (!SLUG_RE.test(slug)) {
    report(
      `File name "${name}" must be a lowercase, hyphenated slug (it becomes the URL).`
    );
  }

  const frontmatter = extractFrontmatter(file.source);
  if (frontmatter === null) {
    report("Missing frontmatter block (--- ... ---) at the top of the file.");
    return undefined;
  }

  let data: unknown;
  try {
    // YAML 1.2 core schema keeps timestamps as strings, so the offset
    // check below sees exactly what the author wrote.
    data = parse(frontmatter);
  } catch (error) {
    report(`Frontmatter is not valid YAML: ${(error as Error).message}`);
    return undefined;
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    report("Frontmatter must be a YAML mapping of keys to values.");
    return undefined;
  }

  const record = data as Record<string, unknown>;
  checkTimestamps(record, report);
  checkScheduleReader(file, record, report);
  if (
    locale === "ka" &&
    typeof record.summary === "string" &&
    record.summary.trim().length > MAX_GEORGIAN_SUMMARY
  ) {
    report(
      `summary has ${record.summary.trim().length} characters; Georgian summaries take at most ${MAX_GEORGIAN_SUMMARY}.`
    );
  }
  return { path: file.path, locale, slug, data: record };
}

function checkSeries(posts: ParsedPost[], issues: ContentIssue[]): void {
  const parts = new Map<string, ParsedPost>();
  const titles = new Map<string, string>();
  for (const post of posts) {
    const series = asSeries(post.data.series);
    if (!series) continue;

    const partKey = `${post.locale}\u0000${series.id}\u0000${series.order}`;
    const clash = parts.get(partKey);
    if (clash) {
      issues.push({
        path: post.path,
        message: `Series "${series.id}" already has part ${series.order} in ${clash.path}.`,
      });
    } else {
      parts.set(partKey, post);
    }

    const titleKey = `${post.locale}\u0000${series.id}`;
    const title = titles.get(titleKey);
    if (title === undefined) {
      titles.set(titleKey, series.title);
    } else if (title !== series.title) {
      issues.push({
        path: post.path,
        message: `Series "${series.id}" is titled "${series.title}" here but "${title}" in other parts.`,
      });
    }
  }
}

function checkTranslations(posts: ParsedPost[], issues: ContentIssue[]): void {
  const bySlug = Map.groupBy(posts, post => post.slug);
  for (const versions of bySlug.values()) {
    const [first, ...others] = versions;
    if (!first) continue;
    const firstSeries = asSeries(first.data.series);
    for (const other of others) {
      const series = asSeries(other.data.series);
      if (
        series?.id !== firstSeries?.id ||
        series?.order !== firstSeries?.order
      ) {
        issues.push({
          path: other.path,
          message: `Series id/order differs from ${first.path}.`,
        });
      }
    }
  }
}

/** Validate every blog post together. An empty result means all is well. */
export function validateContent(files: readonly ContentFile[]): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const posts: ParsedPost[] = [];

  for (const file of files) {
    const post = parsePost(file, message =>
      issues.push({ path: file.path, message })
    );
    if (post) posts.push(post);
  }

  checkSeries(posts, issues);
  checkTranslations(posts, issues);
  return issues;
}
