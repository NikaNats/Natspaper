import { test, expect, type Page } from "@playwright/test";

/**
 * Visual regression (@visual)
 *
 * Pixel baselines for the pages a visitor sees first, in both locales and
 * both colour schemes. They run against the production build only, inside
 * the pinned Playwright container (mcr.microsoft.com/playwright, same tag as
 * @playwright/test), so fonts and anti-aliasing match CI exactly.
 *
 * Update baselines after an intended UI change:
 *   pnpm test:visual:update        # Docker, same image as CI
 * or run the "Update visual baselines" workflow on the PR branch.
 * Never regenerate them on a host OS: they would not match CI.
 */

const PAGES = [
  { name: "home-en", path: "/en/", fullPage: true },
  { name: "home-ka", path: "/ka/", fullPage: true },
  { name: "posts-en", path: "/en/posts/", fullPage: true },
  { name: "posts-ka", path: "/ka/posts/", fullPage: true },
  { name: "tags-ka", path: "/ka/tags/", fullPage: true },
  { name: "tags-en", path: "/en/tags/", fullPage: true },
  { name: "archives-en", path: "/en/archives/", fullPage: true },
  { name: "archives-ka", path: "/ka/archives/", fullPage: true },
  { name: "not-found", path: "/en/this-page-does-not-exist/", fullPage: true },
  // Long articles: the first screen (title, meta, lead) is what regresses.
  { name: "post-en", path: "/en/posts/cooling-lenovo-legion-5-pro/", fullPage: false },
  {
    name: "post-ka",
    path: "/ka/posts/the-architecture-of-asynchrony-a-definitive-treatise-on-csharp-async-await/",
    fullPage: false,
  },
] as const;

const CODE_POST =
  "/en/posts/the-architecture-of-asynchrony-a-definitive-treatise-on-csharp-async-await/";

const TABLE_POST = "/ka/posts/cooling-lenovo-legion-5-pro/";

/** Settle everything that can differ between two otherwise identical loads. */
async function stabilise(page: Page) {
  await page.evaluate(async () => {
    // Lazy images below the fold would otherwise be blank in full-page shots.
    for (const img of Array.from(document.images)) img.loading = "eager";
    await Promise.all(
      Array.from(document.images)
        .filter(img => !img.complete)
        .map(
          img =>
            new Promise(resolve => {
              img.addEventListener("load", resolve, { once: true });
              img.addEventListener("error", resolve, { once: true });
            })
        )
    );
    await document.fonts.ready;
  });
}

/** The build year in the footer changes every January; never diff it. */
const dynamicRegions = (page: Page) => [page.locator("footer p").first()];

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`${colorScheme} theme`, { tag: "@visual" }, () => {
    test.use({ colorScheme });

    for (const { name, path, fullPage } of PAGES) {
      test(name, async ({ page }) => {
        await page.goto(path, { waitUntil: "networkidle" });
        await stabilise(page);
        await expect(page).toHaveScreenshot(`${name}-${colorScheme}.png`, {
          fullPage,
          mask: dynamicRegions(page),
        });
      });
    }

    test("code block", async ({ page }) => {
      await page.goto(CODE_POST, { waitUntil: "networkidle" });
      await stabilise(page);
      const block = page.locator(".expressive-code").first();
      await block.scrollIntoViewIfNeeded();
      await expect(block).toHaveScreenshot(`code-block-${colorScheme}.png`);
    });

    test("table", async ({ page }) => {
      await page.goto(TABLE_POST, { waitUntil: "networkidle" });
      await stabilise(page);
      const table = page.locator(".table-scroll").first();
      await table.scrollIntoViewIfNeeded();
      await expect(table).toHaveScreenshot(`table-${colorScheme}.png`);
    });
  });
}
