import { test, expect } from "@playwright/test";
import { ensureMenuOpen } from "../helpers/menu";

/** Alignment and grouping that only show in the rendered page. */

for (const path of ["/en/", "/ka/archives/", "/en/tags/"]) {
  test(`the footer starts at the logo's left edge (${path})`, async ({
    page,
  }) => {
    await page.goto(path);
    const logo = page.getByTestId("site-header").locator("nav > a").first();
    await expect(logo).toHaveAccessibleName("NikaNats");
    await expect(logo).toHaveText("");
    await expect(logo.locator('img[src="/nn.svg"]')).toHaveCSS("width", "40px");
    const copyright = page.locator("footer p").first();
    const left = async (el: typeof logo) => (await el.boundingBox())!.x;
    expect(Math.abs((await left(copyright)) - (await left(logo)))).toBeLessThan(
      1
    );
  });
}

test("the phone menu keeps theme and language in one row below the pages", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ka/");
  await ensureMenuOpen(page);
  // Let the overlay finish sliding in, so all boxes are read at rest.
  await expect(page.locator("#mobile-menu-overlay")).toHaveCSS("opacity", "1");

  const box = async (testId: string) =>
    (await page.getByTestId(testId).boundingBox())!;
  const lastPage = (await page
    .getByTestId("nav-menu")
    .locator("ul")
    .first()
    .locator("li")
    .last()
    .boundingBox())!;
  const [theme, language] = await Promise.all(
    ["theme-toggle", "language-picker"].map(box)
  );
  const middle = (b: { y: number; height: number }) => b.y + b.height / 2;
  expect(Math.abs(middle(theme!) - middle(language!))).toBeLessThan(2);
  expect(theme!.y).toBeGreaterThan(lastPage.y + lastPage.height + 24);
});

test("the archive has one row per post under its year", async ({ page }) => {
  await page.goto("/en/archives/");
  const years = await page
    .locator("main h2")
    .evaluateAll(items => items.map(item => Number(item.textContent)));
  expect(years.length).toBeGreaterThan(0);
  expect(years).toEqual(years.toSorted((a, b) => b - a));
  await expect(page.locator(".archive-row").first()).toContainText("min read");
});
