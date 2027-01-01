/**
 * Component tests: article building blocks (KeyPoints, Bibliography,
 * tables of contents, SeriesBox, PostListItem, RelatedPosts).
 */
import { describe, expect, it } from "vitest";
import type { MarkdownHeading } from "astro";
import { getI18n } from "@/i18n";
import KeyPoints from "@/components/post/KeyPoints.astro";
import Bibliography from "@/components/post/Bibliography.astro";
import TableOfContents from "@/components/post/TableOfContents.astro";
import MobileTableOfContents from "@/components/post/MobileTableOfContents.astro";
import SeriesBox from "@/components/post/SeriesBox.astro";
import PostListItem from "@/components/post/PostListItem.astro";
import RelatedPosts from "@/components/post/RelatedPosts.astro";
import PostSummaryCard from "@/components/post/PostSummaryCard.astro";
import PostHero from "@/components/post/PostHero.astro";
import PostIllustration from "@/components/post/PostIllustration.astro";
import { createMockBlogPost } from "@tests/helpers/mockBlogPost";
import { renderDom } from "./helpers/render";

const en = getI18n("en").t;
const ka = getI18n("ka").t;

describe("PostIllustration", () => {
  it.each([
    ["cooling-lenovo-legion-5-pro", true],
    [
      "the-architecture-of-asynchrony-a-definitive-treatise-on-csharp-async-await",
      false,
    ],
  ] as const)("renders decorative artwork for %s", async (slug, cooling) => {
    const dom = await renderDom(PostIllustration, { props: { slug } });
    const art = dom.querySelector("svg.art")!;
    expect(art.classList.contains("cooling")).toBe(cooling);
    expect(art.getAttribute("aria-hidden")).toBe("true");
    expect(art.getAttribute("focusable")).toBe("false");
    expect(art.getAttribute("viewBox")).toBe("0 0 720 300");
    expect(art.querySelector("path")).not.toBeNull();
  });

  it("omits the SVG for posts without custom artwork", async () => {
    const dom = await renderDom(PostIllustration, { props: { slug: "other" } });
    expect(dom.querySelector("svg")).toBeNull();
  });
});

describe("KeyPoints", () => {
  it("renders nothing without points", async () => {
    const dom = await renderDom(KeyPoints, { props: { locale: "en" } });
    expect(dom.querySelector("aside")).toBeNull();
  });

  it("lists each point under a labelled, localized heading", async () => {
    const dom = await renderDom(KeyPoints, {
      props: { locale: "ka", lang: "en", points: ["One", "Two"] },
    });
    const aside = dom.querySelector("[data-testid='key-points']")!;
    const heading = aside.querySelector("h2")!;
    expect(aside.getAttribute("aria-labelledby")).toBe(heading.id);
    expect(heading.textContent?.trim()).toBe(ka("post.keyPoints"));
    expect(aside.querySelector("ul")!.getAttribute("lang")).toBe("en");
    expect([...aside.querySelectorAll("li")].map(li => li.textContent)).toEqual([
      "One",
      "Two",
    ]);
  });
});

describe("Bibliography", () => {
  const references = [
    {
      id: "knuth",
      title: "The Art of Computer Programming",
      author: "Knuth, D.",
      year: 1968,
      journal: "Addison-Wesley",
      doi: "10.1000/taocp",
    },
    {
      id: "web",
      title: "A web source",
      author: "Doe, J.",
      year: 2024,
      url: "https://example.org/source",
    },
  ];

  it("numbers references and gives each an anchor id", async () => {
    const dom = await renderDom(Bibliography, {
      props: { references, locale: "en" },
    });
    const items = dom.querySelectorAll("li");
    expect([...items].map(li => li.id)).toEqual(["ref-knuth", "ref-web"]);
    expect(items[0]!.textContent).toContain("[1]");
    expect(items[1]!.textContent).toContain("[2]");
    expect(items[0]!.querySelector("cite")!.textContent).toBe(
      "The Art of Computer Programming"
    );
  });

  it("links DOIs through doi.org and external sources in a new tab", async () => {
    const dom = await renderDom(Bibliography, {
      props: { references, locale: "en" },
    });
    const [doi, source] = [...dom.querySelectorAll("a")];
    expect(doi!.getAttribute("href")).toBe("https://doi.org/10.1000/taocp");
    expect(source!.getAttribute("href")).toBe("https://example.org/source");
    expect(source!.getAttribute("target")).toBe("_blank");
    expect(source!.getAttribute("rel")).toBe("noopener noreferrer");
    expect(source!.textContent?.trim()).toBe(en("post.viewSource"));
  });

  it("names its region with the localized heading", async () => {
    const dom = await renderDom(Bibliography, {
      props: { references, locale: "ka" },
    });
    const section = dom.querySelector("section")!;
    const heading = dom.querySelector(`#${section.getAttribute("aria-labelledby")}`);
    expect(heading?.textContent?.trim()).toBe(ka("post.references"));
  });
});

const headings: MarkdownHeading[] = [
  { depth: 1, slug: "title", text: "Title" },
  { depth: 2, slug: "intro", text: "Intro" },
  { depth: 3, slug: "detail", text: "Detail" },
  { depth: 4, slug: "too-deep", text: "Too deep" },
  { depth: 2, slug: "outro", text: "Outro" },
];

describe.each([
  ["TableOfContents", TableOfContents, "ml-3"],
  ["MobileTableOfContents", MobileTableOfContents, "ps-4"],
] as const)("%s", (_name, Component, nestedClass) => {
  it("renders nothing when there are no h2/h3 headings", async () => {
    const dom = await renderDom(Component, {
      props: { headings: [{ depth: 1, slug: "t", text: "T" }] },
    });
    expect(dom.querySelector("nav")).toBeNull();
  });

  it("links only h2 and h3 headings, indenting h3", async () => {
    const dom = await renderDom(Component, { props: { headings } });
    const nav = dom.querySelector("nav")!;
    expect(nav.getAttribute("aria-label")).toBe(en("a11y.tableOfContents"));

    const links = [...nav.querySelectorAll("a")];
    expect(links.map(a => a.getAttribute("href"))).toEqual([
      "#intro",
      "#detail",
      "#outro",
    ]);
    const nested = links.map(a => a.closest("li")!.classList.contains(nestedClass));
    expect(nested).toEqual([false, true, false]);
  });
});

describe("SeriesBox", () => {
  const series = { id: "async", title: "Async in .NET" };
  const parts = ["part-1", "part-2", "part-3"].map((id, i) => ({
    post: createMockBlogPost(`en/${id}.md`, new Date(2025, 0, i + 1), null, true, {
      slug: id,
      data: { title: `Part ${i + 1}`, series: { ...series, order: i + 1 } },
    }),
    isFallback: i === 2,
    originalLocale: "en" as const,
  }));

  it("shows the series title and the reader's position", async () => {
    const dom = await renderDom(SeriesBox, {
      props: { seriesParts: parts, currentPostId: "en/part-2.md", locale: "en" },
    });
    expect(dom.querySelector("h2")!.textContent?.trim()).toBe("Async in .NET");
    expect(dom.textContent).toContain(
      en("post.seriesPartOf", { current: 2, total: 3 })
    );
  });

  it("marks the current part with aria-current instead of a link", async () => {
    const dom = await renderDom(SeriesBox, {
      props: { seriesParts: parts, currentPostId: "en/part-2.md", locale: "ka" },
    });
    const current = dom.querySelector("[aria-current='page']")!;
    expect(current.tagName).toBe("SPAN");
    expect(current.textContent).toContain("Part 2");

    const hrefs = [...dom.querySelectorAll("nav a")].map(a => a.getAttribute("href"));
    expect(hrefs).toEqual(["/ka/posts/part-1", "/ka/posts/part-3"]);
  });

  it("flags parts shown from the fallback language", async () => {
    const dom = await renderDom(SeriesBox, {
      props: { seriesParts: parts, currentPostId: "en/part-1.md", locale: "ka" },
    });
    const links = [...dom.querySelectorAll("nav a")];
    expect(links[0]!.textContent).not.toMatch(/\ben\b/);
    expect(links[1]!.textContent).toMatch(/\ben\b/);
  });
});

describe("PostListItem", () => {
  const base = {
    title: "Hello",
    description: "A first post",
    pubDatetime: new Date("2025-05-15T08:00:00Z"),
    slug: "hello",
  };

  it("links the whole row to the localized post URL", async () => {
    const dom = await renderDom(PostListItem, { props: base, locale: "ka" });
    const row = dom.querySelector("[data-testid='home-post-item']")!;
    expect(row.querySelector("a")!.getAttribute("href")).toBe("/ka/posts/hello");
    expect(row.querySelector("h3")!.textContent?.trim()).toBe("Hello");
    expect(row.querySelector("time")!.getAttribute("datetime")).toBe(
      "2025-05-15T08:00:00.000Z"
    );
  });

  it("supports an h2 title and an undivided row", async () => {
    const dom = await renderDom(PostListItem, {
      props: { ...base, headingLevel: 2, divided: false, keywords: "dotnet" },
    });
    const row = dom.querySelector("li")!;
    expect(row.querySelector("h2")).not.toBeNull();
    expect(row.classList.contains("post-row--plain")).toBe(true);
    expect(row.getAttribute("data-keywords")).toBe("dotnet");
  });

  it("names the source language of a fallback post", async () => {
    const dom = await renderDom(PostListItem, {
      props: { ...base, isFallback: true, originalLocale: "en" },
      locale: "ka",
    });
    const badge = dom.querySelector(".post-row__lang")!;
    expect(badge.getAttribute("lang")).toBe("en");
    expect(badge.textContent).toContain("English");
    expect(dom.querySelector("h3")!.getAttribute("lang")).toBe("en");
  });
});

describe("RelatedPosts", () => {
  it("renders nothing without items", async () => {
    const dom = await renderDom(RelatedPosts, {
      props: { items: [], locale: "en" },
    });
    expect(dom.querySelector("section")).toBeNull();
  });

  it("lists related posts as plain rows under a localized heading", async () => {
    const items = [
      { post: createMockBlogPost("en/first.md", new Date("2025-01-01")) },
      { post: createMockBlogPost("en/second.md", new Date("2025-02-01")) },
    ];
    const dom = await renderDom(RelatedPosts, {
      props: { items, locale: "en" },
    });
    expect(dom.querySelector("h2")!.textContent?.trim()).toBe(en("post.related"));
    const rows = dom.querySelectorAll("li.post-row--plain");
    expect(rows).toHaveLength(2);
    expect(rows[0]!.querySelector("a")!.getAttribute("href")).toBe(
      "/en/posts/first"
    );
  });
});

describe("PostSummaryCard", () => {
  const base = {
    title: "Async",
    description: "How async works",
    pubDatetime: new Date("2025-05-15T08:00:00Z"),
    slug: "async",
  };

  it("makes the whole card one labelled link to the post", async () => {
    const dom = await renderDom(PostSummaryCard, { props: base, locale: "ka" });
    const link = dom.querySelector("[data-testid='post-card'] a")!;
    expect(link.getAttribute("href")).toBe("/ka/posts/async");
    expect(link.hasAttribute("aria-label")).toBe(false);
    expect(link.querySelector("h2")!.textContent?.trim()).toBe(base.title);
    expect(link.querySelector(".post-card__description")!.textContent?.trim()).toBe(
      base.description
    );
  });

  it("shows at most three tags and counts the rest", async () => {
    const dom = await renderDom(PostSummaryCard, {
      props: { ...base, variant: "h3", tags: ["a", "b", "c", "d", "e"] },
    });
    expect(dom.querySelector("h3")).not.toBeNull();
    expect(dom.querySelectorAll("[role='listitem']")).toHaveLength(3);
    expect(dom.querySelector(".post-card__tag-overflow")!.textContent).toBe("+2");
  });

  it("shows reading time only when the post body is given", async () => {
    const without = await renderDom(PostSummaryCard, { props: base });
    const withWords = await renderDom(PostSummaryCard, {
      props: { ...base, body: "word ".repeat(1200) },
    });
    expect(without.querySelector(".post-meta")!.textContent).not.toContain("min read");
    expect(withWords.querySelector(".post-meta")!.textContent).toMatch(/\d min read/);
    expect(withWords.querySelector(".post-meta")!.textContent).not.toContain("words");
  });

  it("badges a fallback post with its source language", async () => {
    const dom = await renderDom(PostSummaryCard, {
      props: { ...base, isFallback: true, originalLocale: "en" },
      locale: "ka",
    });
    const badge = dom.querySelector(".post-card__badge span")!;
    expect(badge.getAttribute("lang")).toBe("en");
    expect(badge.textContent).toBe("English");
  });
});

describe("PostHero", () => {
  const base = {
    slug: "async",
    contentLang: "en-US",
    title: "Async",
    pubDatetime: new Date("2025-05-15T08:00:00Z"),
    readingTimeText: "5 min read",
  };

  it("renders the title in the content language with its transition name", async () => {
    const dom = await renderDom(PostHero, { props: base, locale: "ka" });
    const h1 = dom.querySelector("[data-testid='post-title']")!;
    expect(h1.getAttribute("lang")).toBe("en-US");
    expect(h1.textContent?.trim()).toBe("Async");
    expect(h1.getAttribute("style")).toContain("view-transition-name");
    expect(dom.textContent).toContain("5 min read");
  });

  it("adds a lede only when there is a description", async () => {
    const without = await renderDom(PostHero, { props: base });
    expect(without.querySelector(".post-hero__lede")).toBeNull();

    const dom = await renderDom(PostHero, {
      props: { ...base, description: "A short summary." },
    });
    expect(dom.querySelector(".post-hero__lede")!.textContent?.trim()).toBe(
      "A short summary."
    );
  });
});
