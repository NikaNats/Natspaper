import { test, expect, type Page } from "@playwright/test";

/**
 * Code blocks and tables on phones. Runs in every project; the viewport is
 * set here so desktop projects check the phone layout too.
 */
const CODE_POST =
  "posts/the-architecture-of-asynchrony-a-definitive-treatise-on-csharp-async-await/";
const TABLE_POST = "posts/cooling-lenovo-legion-5-pro/";

test.use({ viewport: { width: 360, height: 780 } });

/** Identifiers (3+ characters) that wrapped in the middle. */
const splitIdentifiers = (page: Page) =>
  page.locator(".expressive-code").evaluateAll(blocks => {
    const split: string[] = [];
    for (const block of blocks) {
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        if (!node.parentElement?.closest(".code")) continue;
        for (const match of node.data.matchAll(/[A-Za-z_]\w{2,}/g)) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const tops = Array.from(range.getClientRects(), r =>
            Math.round(r.top)
          );
          if (new Set(tops).size > 1) split.push(match[0]);
        }
      }
    }
    return split;
  });

for (const locale of ["en", "ka"]) {
  test(`${locale}: code fits a phone without cutting identifiers`, async ({
    page,
  }) => {
    await page.goto(`/${locale}/${CODE_POST}`);
    await expect(page.locator(".expressive-code .gutter").first()).toBeHidden();
    expect(await splitIdentifiers(page)).toEqual([]);

    const right = await page
      .locator(".expressive-code")
      .evaluateAll(blocks =>
        Math.max(...blocks.map(b => b.getBoundingClientRect().right))
      );
    expect(right).toBeLessThanOrEqual(360.5);
  });
}

test("a reader can switch a code block to scrolling and back", async ({
  page,
}) => {
  await page.goto(`/en/${CODE_POST}`);
  const block = page.locator(".expressive-code").first();
  const pre = block.locator("pre");
  const overflow = () =>
    pre.evaluate(el => el.scrollWidth - el.clientWidth > 1);
  const toggle = block.getByRole("button", { name: "Wrap long lines" });

  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(await overflow()).toBe(false);

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  expect(await overflow()).toBe(true);
  // Every line is one row: nothing may still wrap while scrolling is on.
  const rows = await block.locator(".ec-line .code").evaluateAll(lines =>
    lines.map(line => {
      const range = document.createRange();
      range.selectNodeContents(line);
      const lineHeight = parseFloat(getComputedStyle(line).lineHeight);
      return Math.round(range.getBoundingClientRect().height / lineHeight);
    })
  );
  expect(Math.max(...rows)).toBe(1);

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(await overflow()).toBe(false);
});

test("the wrap switch is labelled in Georgian on Georgian pages", async ({
  page,
}) => {
  await page.goto(`/ka/${CODE_POST}`);
  await expect(
    page.getByRole("button", { name: "გრძელი ხაზების გადატანა" }).first()
  ).toBeVisible();
});

test("a wide table shows where it continues and keeps its first column", async ({
  page,
}) => {
  await page.goto(`/en/${TABLE_POST}`);
  const table = page.locator(".table-scroll").first();
  await expect(table).toHaveAttribute("data-more-end", "");
  await expect(table).not.toHaveAttribute("data-more-start", "");

  const firstCell = table.locator("td").first();
  const offset = async () =>
    (await firstCell.boundingBox())!.x - (await table.boundingBox())!.x;
  const before = await offset();

  await table.evaluate(el => {
    el.scrollLeft = el.scrollWidth;
  });
  await expect(table).toHaveAttribute("data-more-start", "");
  await expect(table).not.toHaveAttribute("data-more-end", "");
  expect(Math.abs((await offset()) - before)).toBeLessThan(1);
});
