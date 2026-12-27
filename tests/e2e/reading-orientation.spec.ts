import { test, expect } from "@playwright/test";

/**
 * "Where am I?" cues: the current section in the header and the current
 * heading in the article outline. Both were in the markup but invisible
 * (class conflicts, a clipped indicator, an active entry scrolled out of the
 * rail), so these checks look at what is actually rendered.
 */

const LONG_POST =
  "/posts/the-architecture-of-asynchrony-a-definitive-treatise-on-csharp-async-await/";

test.use({ viewport: { width: 1440, height: 900 } });

test("the header marks the current section", async ({ page, isMobile }) => {
  test.skip(isMobile, "the desktop header is under test");
  await page.goto("/en/posts/");
  const nav = page.getByTestId("nav-menu");
  const current = nav.locator('a[aria-current="page"]');
  await expect(current).toHaveText("Posts");
  await expect(current).toHaveCSS("text-decoration-line", "underline");

  const color = (name: string) =>
    nav
      .getByRole("link", { name, exact: true })
      .evaluate(el => getComputedStyle(el).color);
  expect(await color("Posts")).not.toBe(await color("Topics"));
});

for (const locale of ["en", "ka"]) {
  test(`the outline follows the reader (${locale})`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the rail needs a wide viewport");
    await page.goto(`/${locale}${LONG_POST}`);
    const rail = page.locator(".toc-nav");

    for (const progress of [0, 0.3, 0.6, 0.9]) {
      await page.evaluate(p => {
        const { scrollHeight } = document.documentElement;
        const top = (scrollHeight - window.innerHeight) * p;
        window.scrollTo({ top, behavior: "instant" });
      }, progress);

      await expect
        .poll(() =>
          rail.evaluate(nav => {
            const active = nav.querySelector("a[aria-current]");
            const marker = nav.querySelector("#toc-indicator");
            const plain = nav.querySelector("a:not([aria-current])");
            if (!active || !marker || !plain) return "missing";
            const box = nav.getBoundingClientRect();
            const link = active.getBoundingClientRect();
            const bar = marker.getBoundingClientRect();
            if (link.top < box.top - 1 || link.bottom > box.bottom + 1)
              return "active entry outside the rail";
            if (bar.left < box.left) return "indicator clipped";
            if (Math.abs(bar.top - link.top) > 2) return "indicator misplaced";
            if (getComputedStyle(active).color === getComputedStyle(plain).color)
              return "no highlight";
            return "ok";
          })
        )
        .toBe("ok");
    }
  });
}
