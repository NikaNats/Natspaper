import type { AstroIntegration } from "astro";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Finalize the dist/ output after a static build.
 *
 * Static hosts (Vercel, Netlify, GitHub Pages, nginx `error_page`) look for
 * a root-level `404.html`. Astro's default directory URL format emits the
 * root not-found page as `dist/404/index.html`, which those hosts never
 * consult. This integration copies it to `dist/404.html` so the branded
 * bilingual 404 is served for unmatched routes.
 */
/**
 * Remove Vite-emitted `.map` files from the output tree. The Vercel
 * adapter's copy integration (appended after this hook) recursively copies
 * dist/ into publicly served `.vercel/output/static`, so any surviving
 * source map would be downloadable under immutable caching. This hook runs
 * before that copy, making it the last owned opportunity to strip them;
 * production Vite config already disables sourcemaps (belt and braces for
 * build paths that still emit them, e.g. dashboard-selected build commands).
 * Symlinks are not followed.
 */
function stripSourceMaps(dir: string): number {
  let removed = 0;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      removed += stripSourceMaps(fullPath);
    } else if (entry.isFile() && entry.name.endsWith(".map")) {
      fs.unlinkSync(fullPath);
      removed++;
    }
  }
  return removed;
}

export function finalizeDistIntegration(): AstroIntegration {
  return {
    name: "finalize-dist",
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        // Use Astro's configured outDir (the hook's `dir`), not a hardcoded
        // `<cwd>/dist` — the two diverge whenever `build.outDir` is customized.
        const outDir = dir
          ? fileURLToPath(dir)
          : path.resolve(process.cwd(), "dist");

        const stripped = stripSourceMaps(outDir);
        if (stripped > 0) {
          logger.info(`Stripped ${stripped} source map(s) from build output`);
        }

        const source = path.join(outDir, "404", "index.html");
        const target = path.join(outDir, "404.html");

        if (fs.existsSync(source)) {
          fs.copyFileSync(source, target);
          logger.info("Copied 404/index.html → 404.html");
        } else if (!fs.existsSync(target)) {
          logger.warn(
            "No root 404 page found (expected 404/index.html in the build output directory); static hosts will serve their default error page."
          );
        }
      },
    },
  };
}
