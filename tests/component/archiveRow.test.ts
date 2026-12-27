import { describe, expect, it } from "vitest";
import ArchiveRow from "@/components/post/ArchiveRow.astro";
import { renderDom } from "./helpers/render";

const props = {
  title: "A post",
  pubDatetime: new Date("2025-05-15T22:00:00Z"),
  timezone: "America/New_York",
  slug: "a-post",
  body: "word ".repeat(450),
};

const textOf = (el: { textContent: string | null }) => el.textContent?.trim();

describe("ArchiveRow", () => {
  it("shows the day, the title and the reading time in one link", async () => {
    const dom = await renderDom(ArchiveRow, { props });
    const link = dom.querySelector("li > a")!;
    expect(link.getAttribute("href")).toMatch(/^\/en\/posts\/a-post\/?$/);
    // No year: the heading above the list gives it.
    expect(textOf(link.querySelector("time")!)).toBe("May 15");
    expect(textOf(link.querySelector("h3")!)).toBe("A post");
    expect(textOf(link.querySelector(".archive-row__time")!)).toBe(
      "3 min read"
    );
  });

  it("is localized and marks the language of a fallback title", async () => {
    const dom = await renderDom(ArchiveRow, {
      props: { ...props, originalLocale: "en" },
      locale: "ka",
    });
    expect(textOf(dom.querySelector("time")!)).toMatch(/^15 მაი/);
    expect(dom.querySelector("h3")!.getAttribute("lang")).toBe("en");
  });
});
