import { test, expect, type Page } from "@playwright/test";

/**
 * Search E2E: full-text matching (English and Georgian), the search page
 * and error handling, for the header dialog and /{locale}/search/.
 *
 * The queries are words that appear only in the body of published posts
 * (not in any title, summary or tag), so a hit proves full-text search.
 */

const INDEX = "**/search-index.json";

async function openDialog(page: Page) {
  const input = page.getByTestId("search-dialog-input");
  await page.locator("body").press("/");
  await expect(input).toBeFocused();
  return input;
}

test.describe("Search dialog", () => {
  test("finds English posts by words from the body, with an excerpt", async ({
    page,
  }) => {
    await page.goto("/en/");
    const input = await openDialog(page);
    await input.fill("impellers");

    const result = page
      .getByTestId("search-dialog-results")
      .locator('a[href="/en/posts/cooling-lenovo-legion-5-pro"]');
    await expect(result).toBeVisible();
    await expect(result.locator(".search-result__excerpt mark")).toHaveText(
      /impellers/i
    );
  });

  test("finds Georgian posts by a word stem from the body", async ({ page }) => {
    await page.goto("/ka/");
    const input = await openDialog(page);
    await input.fill("მიკროსკოპ");

    const result = page
      .getByTestId("search-dialog-results")
      .locator('a[href="/ka/posts/cooling-lenovo-legion-5-pro"]');
    await expect(result).toBeVisible();
    await expect(result.locator("mark").first()).toHaveText("მიკროსკოპ");
  });

  test("Enter opens the active result", async ({ page }) => {
    await page.goto("/en/");
    const input = await openDialog(page);
    await input.fill("impellers");
    await expect(page.getByRole("option").first()).toBeVisible();
    await input.press("Enter");
    await expect(page).toHaveURL(/\/en\/posts\/cooling-lenovo-legion-5-pro/);
  });

  test("shows an error with a working retry when the index fails", async ({
    page,
  }) => {
    await page.route(INDEX, route => route.fulfill({ status: 503 }));
    await page.goto("/en/");
    const input = await openDialog(page);

    const status = page.getByTestId("search-dialog").getByRole("status");
    const retry = page.getByTestId("search-dialog-retry");
    await expect(status).toHaveText(/couldn.t load/i);
    await expect(retry).toBeVisible();

    await page.unroute(INDEX);
    await retry.click();
    await expect(retry).toBeHidden();
    await input.fill("impellers");
    await expect(page.getByRole("option").first()).toBeVisible();
  });
});

test.describe("Search page", () => {
  test("?q= runs a full-text search on load", async ({ page }) => {
    await page.goto("/en/search/?q=impellers");
    const results = page.getByTestId("search-results");
    const row = results.locator(
      'li:has(a[href="/en/posts/cooling-lenovo-legion-5-pro"])'
    );
    await expect(row).toBeVisible();
    await expect(row.locator(".search__excerpt mark")).toHaveText(/impellers/i);
    await expect(page.getByTestId("search-partial")).toBeHidden();
  });

  test("falls back to titles and summaries when the index fails", async ({
    page,
  }) => {
    await page.route(INDEX, route => route.abort("failed"));
    await page.goto("/en/search/");
    await expect(page.getByTestId("search-partial")).toBeVisible();

    await page.getByTestId("search-input").fill("legion");
    await expect(
      page
        .getByTestId("search-results")
        .locator('li:has(a[href="/en/posts/cooling-lenovo-legion-5-pro"])')
    ).toBeVisible();

    await page.getByTestId("search-input").fill("impellers");
    await expect(page.getByTestId("search-empty")).toBeVisible();
  });
});
