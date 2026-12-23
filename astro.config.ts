import { defineConfig, sharpImageService } from "astro/config";
import { getIntegrations } from "./config/integrations";
import { getViteConfig } from "./config/vite";
import { getEnvSchema } from "./config/env";
import { SITE } from "./src/config";
import { DEFAULT_LANG, SUPPORTED_LANGS } from "./src/i18n/config";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { remarkGuardCodeFences } from "./src/lib/remark-guard-code-fences.mjs";
import { remarkCallouts } from "./src/lib/remark-callouts.mjs";
import { rehypeEagerFirstImage } from "./src/lib/rehype-eager-first-image.mjs";
import { rehypeImageSizes } from "./src/lib/rehype-image-sizes.mjs";
import { rehypeFigureCaptions } from "./src/lib/rehype-figure-captions.mjs";
import { rehypeScrollableTables } from "./src/lib/rehype-scrollable-tables.mjs";
import vercel from "@astrojs/vercel";
import { unified } from "@astrojs/markdown-remark";

const siteUrl = process.env.SITE_WEBSITE || SITE.website;

export default defineConfig({
  site: siteUrl,
  output: "static",
  // PERFORMANCE: Enable HTML compression
  compressHTML: true,
  // Navigation speed comes from the browser's Speculation Rules API (see
  // src/components/features/SpeculationRules.astro), not Astro's prefetch
  // script.
  i18n: {
    defaultLocale: DEFAULT_LANG,
    locales: [...SUPPORTED_LANGS],
    routing: {
      prefixDefaultLocale: true,
    },
  },
  integrations: getIntegrations(),

  markdown: {
    // Keep the remark/rehype pipeline (KaTeX + custom plugins); Astro 7.4
    // deprecated top-level `markdown.*Plugins` in favour of a processor.
    processor: unified({
      // modDatetime is author-curated frontmatter (single source of truth for
      // the page, JSON-LD and sitemap <lastmod>); it is never derived from
      // git, where formatting/lint commits would read as content revisions.
      // remarkGuardCodeFences runs on mdast before rehype/expressive-code:
      // trims leading fence blank lines and clamps numeric meta ranges
      // (security-audit run-1 build-time amplification shapes).
      remarkPlugins: [remarkMath, remarkGuardCodeFences, remarkCallouts],
      rehypePlugins: [
        [
          rehypeKatex,
          {
            // Output only pure W3C MathML Core markup (<math>, <mrow>, <mfrac>, etc.)
            // Suppresses all legacy .katex-html DOM overhead
            output: "mathml",
            strict: true,
            throwOnError: false,
            // Bound plain macro-product expansion (measured in audit run-1:
            // default 1000 allows ~B*1000 token work from small TeX).
            // Argument-splice expansion is not counted by KaTeX and remains
            // bounded only by workflow timeouts — see run REMEDIATION.md.
            maxExpand: 200,
          },
        ],
        // First content image per document is the LCP candidate: eager + high
        // priority. Must run as a rehype plugin (hast <img> nodes) so Markdown
        // authors get correct loading without dropping into raw HTML.
        rehypeEagerFirstImage,
        // Real rendered width, so browsers stop downloading oversized photos.
        rehypeImageSizes,
        // Image paragraph + following *italic* paragraph -> <figure> with a
        // real <figcaption>, so caption styles apply without raw HTML.
        rehypeFigureCaptions,
        // Wide tables scroll horizontally; wrap each in a focusable, named
        // region so keyboard users can scroll them (WCAG 2.1.1).
        rehypeScrollableTables,
      ],
    }),
  },

  vite: getViteConfig(),
  env: getEnvSchema(),
  // PERFORMANCE: Build optimizations
  build: {
    inlineStylesheets: "auto",
  },
  adapter: vercel({
    webAnalytics: {
      enabled: true,
    },
    // imageService: false keeps image optimisation at build time, so every image
    // is emitted statically to dist/_astro/ (no Vercel Image Optimization calls).
    imageService: false,
  }),
  image: {
    service: sharpImageService(),
    responsiveStyles: true,
    layout: "constrained",
  },
});
