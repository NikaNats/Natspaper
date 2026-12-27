/**
 * Component test: PostMeta.astro
 * "Updated" must show for any later modification, including the same day,
 * and must never replace the publication date.
 */
import { describe, expect, it } from "vitest";
import PostMeta from "@/components/post/PostMeta.astro";
import type { Lang } from "@/i18n/config";
import { renderDom } from "./helpers/render";

async function facts(props: Record<string, unknown>, locale: Lang = "en") {
  const dom = await renderDom(PostMeta, { props, locale });
  return [...dom.querySelectorAll(".post-meta__item")].map(item =>
    item.textContent?.replaceAll(/\s+/g, " ").trim()
  );
}

describe("PostMeta", () => {
  const pubDatetime = "2025-05-15T10:00:00Z";

  it("reads date, reading time, update", async () => {
    const props = {
      pubDatetime,
      modDatetime: "2025-05-20T10:00:00Z",
      readingTime: "12 min read",
    };
    expect(await facts(props)).toEqual([
      "May 15, 2025",
      "12 min read",
      "Updated May 20, 2025",
    ]);
  });

  it("is localized", async () => {
    const [published, updated] = await facts(
      { pubDatetime, modDatetime: "2025-05-20T10:00:00Z" },
      "ka"
    );
    expect(published).toMatch(/^15 მაი/);
    expect(updated).toMatch(/^განახლდა 20 მაი/);
  });

  it("shows a same-day update", async () => {
    const modDatetime = "2025-05-15T15:00:00Z";
    expect(await facts({ pubDatetime, modDatetime })).toEqual([
      "May 15, 2025",
      "Updated May 15, 2025",
    ]);
  });

  it.each([undefined, null, pubDatetime])(
    "shows only the publication date when modDatetime is %s",
    async modDatetime => {
      expect(await facts({ pubDatetime, modDatetime })).toEqual([
        "May 15, 2025",
      ]);
    }
  );

  it("keeps machine-readable dates and the post's own time zone", async () => {
    const dom = await renderDom(PostMeta, {
      props: {
        pubDatetime: "2025-05-15T22:00:00Z",
        timezone: "America/New_York",
      },
    });
    const time = dom.querySelector("time")!;
    expect(time.getAttribute("datetime")).toBe("2025-05-15T22:00:00.000Z");
    expect(time.textContent).toBe("May 15, 2025");
  });
});
