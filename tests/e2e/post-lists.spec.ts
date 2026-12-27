import { test, expect } from "@playwright/test";

/** Summaries in post lists must be readable in full on a phone. */
test.use({ viewport: { width: 390, height: 844 } });

for (const locale of ["en", "ka"]) {
  for (const path of ["", "posts/", "search/", "archives/"]) {
    test(`/${locale}/${path} shows every summary in full`, async ({ page }) => {
      await page.goto(`/${locale}/${path}`);
      const summaries = page.locator(".post-row__desc, .post-card__description");
      await expect(summaries.first()).toBeVisible();
      const cut = await summaries.evaluateAll(items =>
        items
          .filter(item => item.scrollHeight > item.clientHeight + 1)
          .map(item => item.textContent?.trim())
      );
      expect(cut).toEqual([]);
    });
  }
}
