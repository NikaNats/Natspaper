/**
 * Component tests: head and sharing features (Seo, StructuredData, Socials,
 * ShareLinks).
 */
import { describe, expect, it } from "vitest";
import { getI18n } from "@/i18n";
import { SITE } from "@/config";
import { SHARE_LINKS } from "@/data/socials";
import Seo from "@/components/features/Seo.astro";
import StructuredData from "@/components/features/StructuredData.astro";
import Socials from "@/components/features/Socials.astro";
import ShareLinks from "@/components/features/ShareLinks.astro";
import IconGitHub from "@/assets/icons/IconGitHub.svg";
import { render, renderDom, SITE_ORIGIN, type Dom } from "./helpers/render";

const en = getI18n("en").t;

const meta = (dom: Dom, key: string) =>
  dom
    .querySelector(`meta[name='${key}'], meta[property='${key}']`)
    ?.getAttribute("content");

describe("Seo", () => {
  it("appends the site name once and includes the author on the home page", async () => {
    const page = await renderDom(Seo, { props: { title: "Async" } });
    expect(page.querySelector("title")!.textContent).toBe(`Async | ${SITE.title}`);

    const already = await renderDom(Seo, {
      props: { title: `Async | ${SITE.title}` },
    });
    expect(already.querySelector("title")!.textContent).toBe(
      `Async | ${SITE.title}`
    );

    const home = await renderDom(Seo, { props: {} });
    expect(home.querySelector("title")!.textContent).toBe(
      `${SITE.author} — ${SITE.title}`
    );
    expect(meta(home, "description")).toBe(SITE.desc);
  });

  it("truncates long descriptions to 160 characters", async () => {
    const dom = await renderDom(Seo, {
      props: { title: "T", description: "x".repeat(200) },
    });
    const description = meta(dom, "description")!;
    expect(description).toHaveLength(160);
    expect(description.endsWith("...")).toBe(true);
  });

  it("derives canonical and og:url from the request path", async () => {
    const dom = await renderDom(Seo, {
      props: { title: "T" },
      locale: "ka",
      path: "posts/hello/",
    });
    const canonical = `${SITE_ORIGIN}/ka/posts/hello/`;
    expect(dom.querySelector("link[rel='canonical']")!.getAttribute("href")).toBe(
      canonical
    );
    expect(meta(dom, "og:url")).toBe(canonical);
    expect(meta(dom, "og:locale")).toBe("ka_GE");
  });

  it("emits hreflang for every real locale plus x-default", async () => {
    const dom = await renderDom(Seo, {
      props: { title: "T" },
      locale: "ka",
      path: "posts/hello/",
    });
    const alternates = Object.fromEntries(
      [...dom.querySelectorAll("link[rel='alternate']")].map(l => [
        l.getAttribute("hreflang"),
        l.getAttribute("href"),
      ])
    );
    expect(alternates["x-default"]).toBe(`${SITE_ORIGIN}/en/posts/hello/`);
    expect(Object.keys(alternates)).toHaveLength(3);
    expect(meta(dom, "og:locale:alternate")).toBe("en_US");
  });

  it("drops hreflang for noindex pages and single-locale pages", async () => {
    const noindex = await renderDom(Seo, { props: { title: "T", noindex: true } });
    expect(noindex.querySelector("link[rel='alternate']")).toBeNull();
    expect(meta(noindex, "robots")).toBe("noindex, follow");

    const single = await renderDom(Seo, {
      props: { title: "T", alternateLocales: ["en"] },
    });
    expect(single.querySelector("link[rel='alternate']")).toBeNull();
    expect(single.querySelector("meta[property='og:locale:alternate']")).toBeNull();
  });

  it("keeps an external canonical without advertising local translations", async () => {
    const canonicalURL = "https://original.example/en/posts/hello/";
    const dom = await renderDom(Seo, {
      props: { title: "T", canonicalURL },
      path: "posts/hello/",
    });
    expect(dom.querySelector("link[rel='canonical']")?.getAttribute("href")).toBe(canonicalURL);
    expect(meta(dom, "og:url")).toBe(canonicalURL);
    expect(dom.querySelector("link[hreflang]")).toBeNull();
    expect(meta(dom, "og:locale:alternate")).toBeUndefined();
  });

  it("marks articles with their timestamps and content language", async () => {
    const dom = await renderDom(Seo, {
      props: {
        title: "T",
        pubDatetime: new Date("2025-05-15T08:00:00Z"),
        modDatetime: new Date("2025-06-01T08:00:00Z"),
        contentLang: "en-US",
      },
      locale: "ka",
    });
    expect(meta(dom, "og:type")).toBe("article");
    expect(meta(dom, "article:published_time")).toBe("2025-05-15T08:00:00.000Z");
    expect(meta(dom, "article:modified_time")).toBe("2025-06-01T08:00:00.000Z");
    // An English article shown under /ka/ describes English content.
    expect(meta(dom, "og:locale")).toBe("en_US");
  });

  it("resolves the social image against the site origin", async () => {
    const dom = await renderDom(Seo, {
      props: { title: "T", ogImage: "/en/posts/hello.png" },
    });
    expect(meta(dom, "og:image")).toBe(`${SITE_ORIGIN}/en/posts/hello.png`);
    expect(meta(dom, "twitter:image")).toBe(`${SITE_ORIGIN}/en/posts/hello.png`);
  });
});

describe("StructuredData", () => {
  it("serializes JSON-LD that cannot break out of its script tag", async () => {
    const html = await render(StructuredData, {
      props: { data: { "@type": "Article", headline: "</script><b>x</b>" } },
    });
    expect(html).not.toContain("</script><b>");
    const json = html.match(/<script\b[^>]*>(.*)<\/script\b[^>]*>/is)![1]!;
    expect(JSON.parse(json)).toEqual({
      "@type": "Article",
      headline: "</script><b>x</b>",
    });
  });
});

describe("Socials", () => {
  it("renders rel=me links with a string or computed title", async () => {
    const dom = await renderDom(Socials, {
      props: {
        links: [
          { href: "https://github.com/me", linkTitle: "GitHub", icon: IconGitHub },
          {
            href: "mailto:me@example.com",
            linkTitle: (site: string) => `Mail ${site}`,
            icon: IconGitHub,
          },
        ],
      },
    });
    const links = [...dom.querySelectorAll("a")];
    expect(links.map(a => a.getAttribute("aria-label"))).toEqual([
      "GitHub",
      `Mail ${SITE.title}`,
    ]);
    for (const a of links) {
      expect(a.getAttribute("rel")).toBe("me noopener noreferrer");
    }
  });
});

describe("ShareLinks", () => {
  it("shares the current page URL on every configured platform", async () => {
    const dom = await renderDom(ShareLinks, { path: "posts/hello/" });
    const links = [...dom.querySelectorAll("a")];
    expect(links).toHaveLength(SHARE_LINKS.length);
    const encoded = encodeURIComponent(`${SITE_ORIGIN}/en/posts/hello/`);
    for (const [i, a] of links.entries()) {
      expect(a.getAttribute("href")).toBe(`${SHARE_LINKS[i]!.href}${encoded}`);
      expect(a.getAttribute("aria-label")).toBe(
        en(SHARE_LINKS[i]!.titleKey, { platform: SHARE_LINKS[i]!.name })
      );
    }
    expect(dom.textContent).toContain(en("post.shareThisPost"));
  });
});
