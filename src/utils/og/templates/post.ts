import { brand, nnPath } from "@/brand.mjs";
import type { Lang } from "@/i18n/config";
import satori from "satori";
import { SITE } from "@/config";
import type { CollectionEntry } from "astro:content";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

// ============================================================================
// 1. FONTS (module-level cache: read from disk once per build)
// ============================================================================
// Satori has no system fonts: every glyph must come from a font passed in.
// Inter Latin has no Georgian block (U+10A0–U+10FF), so Georgian titles and
// author names rendered as tofu. Satori falls back across the `fonts` list per
// glyph, so Inter stays primary and Noto Sans Georgian covers Georgian.
// Satori accepts TTF/OTF/WOFF (not WOFF2).
const require = createRequire(join(process.cwd(), "package.json"));

const FONT_SOURCES = [
  {
    name: "Inter",
    path: join(process.cwd(), "public/fonts/inter-latin-700-normal.woff"),
  },
  {
    name: "Noto Sans Georgian",
    // Resolved through the package's `exports` map (hermetic: no CDN).
    path: require.resolve("@fontsource/noto-sans-georgian/files/noto-sans-georgian-georgian-700-normal.woff"),
  },
  {
    name: "Source Serif",
    path: require.resolve("@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff"),
  },
] as const;

type SatoriFont = {
  name: string;
  data: ArrayBuffer;
  weight: 700;
  style: "normal";
};

let fontsPromise: Promise<SatoriFont[]> | null = null;

/** Load all OG fonts once; concurrent callers share one in-flight read. */
function loadFonts(): Promise<SatoriFont[]> {
  fontsPromise ??= Promise.all(
    FONT_SOURCES.map(async ({ name, path }) => {
      const file = await readFile(path);
      return {
        name,
        // Copy into a standalone ArrayBuffer (Satori requires ArrayBuffer)
        data: Uint8Array.from(file).buffer,
        weight: 700 as const,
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

export async function renderCard(
  locale: Lang,
  title?: string,
  author?: string
) {
  const { width, height, inset } = brand.card;
  const { ink, paper } = brand.colors;
  const accent = "#D2B796";
  const copy = brand[locale];
  const heading = title || copy.headline;
  const size = Math.min(
    locale === "ka" ? 74 : 90,
    Math.floor((locale === "ka" ? 480 : 575) / Math.sqrt(heading.length))
  );
  const logo = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="84" height="54" viewBox="0 0 336 216"><path fill="${paper}" d="${nnPath}"/></svg>`
  ).toString("base64");
  const row = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: width - 2 * inset,
  };
  const div = (style: Record<string, unknown>, children: unknown) => ({
    type: "div",
    props: { style, children },
  });
  const markup = div(
    {
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      width,
      height,
      boxSizing: "border-box",
      padding: inset,
      backgroundColor: ink,
      color: paper,
      fontFamily: "Inter",
      fontWeight: 700,
    },
    [
      div({ ...row, fontSize: 36 }, [
        div({ display: "flex", alignItems: "center" }, [
          {
            type: "img",
            props: {
              width: 84,
              height: 54,
              src: "data:image/svg+xml;base64," + logo,
            },
          },
          div({ marginLeft: 18, letterSpacing: -1 }, brand.site),
        ]),
        div({ fontSize: 23, color: accent }, locale.toUpperCase()),
      ]),
      div(
        {
          display: "flex",
          width: row.width,
          fontFamily: locale === "ka" ? "Noto Sans Georgian" : "Source Serif",
          fontSize: size,
          lineHeight: 1.15,
          letterSpacing: locale === "ka" ? 0 : -1,
          wordBreak: "break-word",
        },
        heading
      ),
      div(
        {
          ...row,
          borderTop: "2px solid " + accent,
          paddingTop: 22,
          fontSize: 28,
        },
        [
          div({}, !author || author === SITE.author ? copy.name : author),
          div({ fontSize: 21, color: accent }, copy.topics),
        ]
      ),
    ]
  );
  return satori(markup, { width, height, fonts: await loadFonts() });
}

export default function generatePostOgImage(post: CollectionEntry<"blog">) {
  return renderCard(
    post.id.startsWith("ka/") ? "ka" : "en",
    post.data.title,
    post.data.author
  );
}
