import satori from "satori";
import { html } from "satori-html";
import { SITE } from "@/config";
import type { CollectionEntry } from "astro:content";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

// ============================================================================
// 1. FONTS (module-level cache: read from disk once per build)
// ============================================================================
// Satori has no system fonts: every glyph must come from a font passed in.
// The Latin fonts have no Georgian block (U+10A0–U+10FF). Satori falls back
// across the `fonts` list per glyph, so Noto Serif Georgian covers Georgian.
// Satori accepts TTF/OTF/WOFF (not WOFF2).
const require = createRequire(join(process.cwd(), "package.json"));

const FONT_SOURCES = [
  {
    // Primary: the article serif, so shared links look like the site.
    name: "Source Serif 4",
    weight: 600,
    path: require.resolve("@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff"),
  },
  {
    name: "Noto Serif Georgian",
    weight: 600,
    // Resolved through the package's `exports` map (hermetic: no CDN).
    path: require.resolve("@fontsource/noto-serif-georgian/files/noto-serif-georgian-georgian-600-normal.woff"),
  },
  {
    name: "Inter",
    weight: 700,
    path: join(process.cwd(), "public/fonts/inter-latin-700-normal.woff"),
  },
] as const;

type SatoriFont = {
  name: string;
  data: ArrayBuffer;
  weight: 600 | 700;
  style: "normal";
};

/** Light-theme surface, text and accent colours (tokens/design-tokens). */
const COLORS = {
  background: "#FBFAF7",
  foreground: "#1E1A16",
  secondary: "#5A544F",
  accent: "#145EC1",
} as const;

let fontsPromise: Promise<SatoriFont[]> | null = null;

/** Load all OG fonts once; concurrent callers share one in-flight read. */
function loadFonts(): Promise<SatoriFont[]> {
  fontsPromise ??= Promise.all(
    FONT_SOURCES.map(async ({ name, weight, path }) => {
      const file = await readFile(path);
      return {
        name,
        // Copy into a standalone ArrayBuffer (Satori requires ArrayBuffer)
        data: Uint8Array.from(file).buffer,
        weight,
        style: "normal" as const,
      };
    })
  ).catch(error => {
    fontsPromise = null; // allow a retry instead of caching the failure
    console.error("❌ [OG Image] Failed to load local fonts:", error);
    throw error;
  });
  return fontsPromise;
}

// ============================================================================
// 2. MAIN GENERATOR
// ============================================================================

export default async function generatePostOgImage(
  post: CollectionEntry<"blog">
) {
  const fonts = await loadFonts();

  const { title, author } = post.data;
  // Long titles step down a size so they stay within three lines.
  const titleSize = title.length > 70 ? 60 : 76;

  const markup = html`<div
    style="display: flex; flex-direction: column; justify-content: space-between; width: 100%; height: 100%; padding: 72px 80px; background-color: ${COLORS.background}; color: ${COLORS.foreground};"
  >
    <div style="display: flex; font-family: Inter; font-size: 30px;">
      ${SITE.title}
    </div>
    <div
      style="display: block; width: 1040px; font-family: 'Source Serif 4'; font-size: ${titleSize}px; line-height: 1.15; letter-spacing: -0.02em; line-clamp: 4;"
    >
      ${title}
    </div>
    <div style="display: flex; align-items: center; font-size: 30px;">
      <div
        style="display: flex; width: 56px; height: 4px; margin-right: 24px; background-color: ${COLORS.accent};"
      ></div>
      <div style="display: flex; color: ${COLORS.secondary};">${author}</div>
    </div>
  </div>`;

  return satori(markup, {
    width: 1200,
    height: 630,
    embedFont: true,
    fonts,
  });
}
