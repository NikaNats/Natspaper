import { expect, test } from "@playwright/test";
import { readdirSync } from "node:fs";

// Compare roles, not tag names: a card title may be an h2 or an h3.
// Each browser, viewport and locale gets its own reference values.
const type = ["font-family", "font-size", "font-weight", "line-height", "letter-spacing"];
const menuLinks = '[data-testid="nav-menu"] > ul:first-child > li > a';
const roles = {
  [menuLinks]: type,
  ".main-heading": type,
  ".post-card__title": type,
  ".post-card__description": type,
  ".post-card__meta time": type,
  ".post-card": ["padding-block-start", "padding-block-end"],
  ".post-card__article": ["display"],
  ".post-card__article > svg": ["border-radius", "margin-block-end"],
  ".app-prose > p": type,
  ".app-prose h2": type,
  ".table-scroll": ["border-radius", "border-top-width", "background-color"],
  ".table-scroll th": [...type, "padding", "background-color"],
  ".table-scroll td": ["font-size", "line-height", "padding"],
  ".table-scroll td:first-child": [...type, "color"],
};

for (const locale of ["en", "ka"]) {
  test(`@prod /${locale}/ shared elements keep the same styles across pages`, async ({ page }) => {
    // The sitemap omits noindex pages such as tag archives.
    const paths = readdirSync(`dist/${locale}`, { recursive: true, encoding: "utf8" })
      .map(file => file.replaceAll("\\", "/"))
      .filter(file => /(^|\/)index\.html$/.test(file))
      .map(file => `/${locale}/${file.replace(/index\.html$/, "")}`)
      .sort();
    expect(paths).toContain(`/${locale}/`);
    expect(paths).toContain(`/${locale}/posts/`);
    expect(paths.some(path => path.includes("/tags/") && !path.endsWith("/tags/"))).toBe(true);

    const checked = new Set<string>();
    const reference = new Map<string, { source: string; styles: Record<string, string> }>();
    for (const path of paths) {
      await test.step(path, async () => {
        const response = await page.goto(path, { waitUntil: "domcontentloaded" });
        expect(response?.status(), path).toBe(200);
        expect(new URL(page.url()).pathname).toBe(path);
        const { samples, dividers, cards, tables, misplacedArt, spacing } = await page.evaluate(rules => {
          const samples = Object.entries(rules).flatMap(([selector, properties]) =>
            Array.from(document.querySelectorAll(selector), (element, index) => {
              const style = getComputedStyle(element);
              return {
                selector, index, lang: element.closest("[lang]")?.getAttribute("lang"),
                styles: Object.fromEntries(properties.map(key => [key, style.getPropertyValue(key)])),
              };
            })
          );
          const dividers = Array.from(document.querySelectorAll(".post-card, .post-card__link, .post-card__article"))
            .flatMap(element => {
              const style = getComputedStyle(element);
              return style.borderBlockStartWidth !== "0px" || style.borderBlockEndWidth !== "0px"
                ? [element.className + ": " + element.textContent?.trim().slice(0, 70)]
                : [];
            });
          const misplacedArt = Array.from(document.querySelectorAll(".post-card__article > svg"))
            .flatMap(svg => {
              const art = svg.getBoundingClientRect();
              const card = svg.parentElement!;
              const meta = card.querySelector(".post-card__meta")?.getBoundingClientRect();
              const fullWidth = Math.abs(art.width - card.getBoundingClientRect().width) < 1;
              const wide = Math.abs(art.height - art.width / 2.4) < 1;
              return meta && art.width > 0 && fullWidth && wide && art.bottom < meta.top
                ? []
                : [{
                    title: card.querySelector(".post-card__title")?.textContent?.trim(),
                    width: art.width, height: art.height, cardWidth: card.getBoundingClientRect().width,
                    bottom: art.bottom, metadataTop: meta?.top,
                  }];
            });
          const spacing = Array.from(document.querySelectorAll(".post-card__article")).flatMap(card => {
            const gaps = [];
            for (const [selector, expected] of [
              ["svg.art", 16], [".post-card__meta", 8], [".post-card__title", 12],
            ] as const) {
              const item = card.querySelector(selector);
              const next = item?.nextElementSibling;
              if (item && next) {
                gaps.push({ selector, expected, actual: next.getBoundingClientRect().top - item.getBoundingClientRect().bottom });
              }
            }
            const nextCard = card.closest(".post-card")?.nextElementSibling?.querySelector(".post-card__article");
            if (nextCard) {
              gaps.push({ selector: "between cards", expected: 64, actual: nextCard.getBoundingClientRect().top - card.getBoundingClientRect().bottom });
            }
            return gaps;
          });
          return {
            samples, dividers, misplacedArt, spacing,
            cards: document.querySelectorAll(".post-card").length,
            tables: document.querySelectorAll(".app-prose table").length,
          };
        }, roles);

        for (const { selector, expected, actual } of spacing) {
          expect.soft(actual, `${path} gap after ${selector}`).toBeCloseTo(expected, 1);
        }
        expect.soft(dividers, `${path} unexpected card dividers`).toEqual([]);
        expect.soft(misplacedArt, `${path} expected full-width 2.4:1 art above metadata`).toEqual([]);
        const count = (selector: string) => samples.filter(s => s.selector === selector).length;
        const route = path.slice(locale.length + 2);
        if (/^(?:posts\/(?:\d+\/)?|tags\/[^/]+\/(?:\d+\/)?)?$/.test(route)) {
          expect.soft(cards, `${path} article cards`).toBeGreaterThan(0);
        }
        expect.soft(count(menuLinks), path).toBeGreaterThanOrEqual(2);
        for (const part of [".post-card__title", ".post-card__article", ".post-card__meta time"]) {
          expect.soft(count(part), `${path} ${part}`).toBe(cards);
        }
        expect.soft(count(".table-scroll"), path).toBe(tables);
        for (const { selector, index, styles, lang } of samples) {
          checked.add(selector);
          const source = `${path} ${selector} [${index}]`;
          if (selector === ".post-card__article > svg") {
            expect.soft(styles["border-radius"], source).toBe("12px");
          }
          const key = `${selector}:${lang}`;
          const first = reference.get(key);
          if (!first) reference.set(key, { source, styles });
          else expect.soft(styles, `${source} compared with ${first.source}`).toEqual(first.styles);
        }
      });
    }
    // A renamed selector must not silently disable a check.
    expect(Object.keys(roles).filter(selector => !checked.has(selector))).toEqual([]);
  });
}
