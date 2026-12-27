/**
 * Content Collection Configuration
 * =================================
 * Defines the schema for all content collections using Zod.
 * This is the single source of truth for frontmatter validation.
 *
 * Schema Design Principles:
 * - Explicit defaults prevent undefined values in components
 * - SEO constraints (title length, description range) are enforced here
 * - Optional fields use `.optional()` with sensible defaults where appropriate
 * - Image validation ensures OG images meet social media requirements
 * - Cross-file rules (file names, timestamp offsets, series) live in
 *   src/utils/content/validateContent.ts and run with `pnpm content:check`
 *
 * @see https://docs.astro.build/en/guides/content-collections/
 */

import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";
import { SITE } from "./config";

/**
 * Reusable Zod schemas for common patterns
 * Centralizing these prevents duplication and ensures consistency
 */
const schemas = {
  /** Non-empty trimmed string */
  nonEmptyString: z.string().trim().min(1, "Cannot be empty"),

  /** Valid slug format (lowercase, hyphens, no spaces) */
  slug: z
    .string()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must be lowercase with hyphens only"
    ),

  /**
   * Standards-compliant absolute URL validator
   * Replaces deprecated z.string().url() with native WHATWG URL parser
   */
  absoluteUrl: z.string().refine(
    value => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Must be a valid absolute HTTP or HTTPS URL" }
  ),

  /** IANA timezone string */
  timezone: z.string().refine(
    tz => {
      try {
        Intl.DateTimeFormat(undefined, { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    },
    { message: "Must be a valid IANA timezone (e.g., 'America/New_York')" }
  ),

  /** Reference schema for academic citations */
  reference: z.object({
    id: z
      .string()
      .describe("Internal ID to match in-text citations (e.g., 'hoare1974')"),
    title: z.string(),
    author: z.string(),
    year: z.number().int(),
    journal: z.string().optional(),
    url: z
      .string()
      .refine(
        value => {
          try {
            const parsed = new URL(value);
            return parsed.protocol === "http:" || parsed.protocol === "https:";
          } catch {
            return false;
          }
        },
        { message: "Must be a valid absolute URL" }
      )
      .optional(),
    doi: z
      .string()
      .optional()
      .describe("Digital Object Identifier for academic papers"),
  }),
} as const;

/**
 * Blog Collection Schema
 *
 * Validates frontmatter for all blog posts.
 * All fields are documented for contributor clarity.
 */
const blog = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
  schema: ({ image }) =>
    z
      .object({
        /**
         * Post author name
         * @default Site author from config
         */
        author: z.string().default(SITE.author),

        /**
         * Publication date (required for sorting and display)
         * Must be a valid date that can be parsed
         */
        pubDatetime: z.date({
          message: "Publication date must be a valid date",
        }),

        /**
         * Last modification date (shown if different from pubDatetime)
         * @optional
         */
        modDatetime: z.date().optional().nullable(),

        /**
         * Post title - constrained for SEO best practices
         * Google truncates titles > 60 chars, we allow up to 100 for flexibility
         */
        title: z
          .string()
          .min(5, "Title must be at least 5 characters")
          .max(100, "Title exceeds 100 characters (SEO impact)"),

        /**
         * Featured posts appear in hero/highlighted sections
         * @default false
         */
        featured: z.boolean().default(false),

        /**
         * Draft posts are excluded from production builds
         * @default false
         */
        draft: z.boolean().default(false),

        /**
         * Tags for categorization and filtering
         * At least one tag is required for discoverability
         * @default ["others"]
         */
        tags: z
          .array(z.string().trim().toLowerCase().max(100))
          .min(1, "At least one tag is required")
          // Generous cardinality ceiling (real posts use single digits);
          // bounds build-time tag aggregation work on contributor content
          // (security-audit run-1 quadratic-aggregation candidate).
          .max(100, "At most 100 tags per post")
          // "AI" and "ai " both normalise to "ai"; keep one so tag pages and
          // JSON-LD keywords do not list it twice.
          .transform(tags => [...new Set(tags)])
          .default(["others"]),

        /**
         * Custom OpenGraph image for social sharing
         * Must meet minimum dimensions for proper display on social platforms
         * @optional Falls back to auto-generated OG image
         */
        ogImage: image()
          .refine(img => img.width >= 1200 && img.height >= 630, {
            message:
              "OpenGraph image must be at least 1200x630 pixels for social media",
          })
          .optional(),

        /**
         * Meta description for SEO
         * Google shows ~155-160 chars in SERP, minimum 10 for meaningful content
         */
        description: z
          .string()
          .min(10, "Description must be at least 10 characters")
          .max(
            160,
            "Description exceeds 160 characters (will be truncated in SERP)"
          ),

        /**
         * One short sentence for post lists (home, posts, topics, search).
         * Lists fall back to `description`, which they may cut off. The limit
         * keeps it within two lines on a phone; Georgian letters are wider,
         * so validateContent.ts holds Georgian posts to 70.
         * @optional
         */
        summary: z.string().trim().min(10).max(85).optional(),

        /**
         * Optional TL;DR: 1–4 short key points shown in a "Key points" box
         * under the article header. Omit it for short posts.
         * @optional
         */
        tldr: z.array(z.string().trim().min(1)).min(1).max(4).optional(),

        /**
         * Canonical URL for cross-posted content
         * Use when republishing content from another source
         * @optional
         */
        canonicalURL: schemas.absoluteUrl.optional(),

        /**
         * Override timezone for date display
         * Useful for posts about events in specific timezones
         * @optional Falls back to site timezone
         */
        timezone: schemas.timezone.optional(),

        /**
         * Hide the "Edit this page" link for this specific post
         * Useful for posts that shouldn't be community-edited
         * @default false
         */
        hideEditPost: z.boolean().default(false),

        /**
         * Series information for grouping related posts
         * @optional
         */
        series: z
          .object({
            id: z
              .string()
              .describe(
                "Unique identifier for the series (e.g., 'system-design')"
              ),
            order: z
              .number()
              .int()
              .positive()
              .describe("The sequence number in the series"),
            title: z.string().describe("The display name of the series group"),
          })
          .optional(),

        /**
         * Academic references for citations
         * Structured data for proper SEO and semantic markup
         * @optional
         */
        references: z
          .array(schemas.reference)
          .refine(
            refs => new Set(refs.map(ref => ref.id)).size === refs.length,
            {
              message: "Reference ids must be unique (citations link by id)",
            }
          )
          .optional(),
      })
      .refine(
        post => !post.modDatetime || post.modDatetime >= post.pubDatetime,
        {
          message: "modDatetime cannot be earlier than pubDatetime",
          path: ["modDatetime"],
        }
      ),
});

export const collections = { blog };
