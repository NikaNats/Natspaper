/**
 * Component tests: small UI primitives (LinkButton, Pagination, Breadcrumb,
 * Tag, EditPost, LanguagePicker, Footer).
 */
import { describe, expect, it } from "vitest";
import { getI18n } from "@/i18n";
import LinkButton from "@/components/ui/LinkButton.astro";
import Pagination from "@/components/ui/Pagination.astro";
import Breadcrumb from "@/components/ui/Breadcrumb.astro";
import Tag from "@/components/post/Tag.astro";
import EditPost from "@/components/features/EditPost.astro";
import LanguagePicker from "@/components/features/LanguagePicker.astro";
import Footer from "@/components/layout/Footer.astro";
import NavMenu from "@/components/layout/NavMenu.astro";
import { renderDom, SITE_ORIGIN } from "./helpers/render";

const en = getI18n("en").t;
const ka = getI18n("ka").t;

describe("LinkButton", () => {
  it("renders a link with the slot content when href is set", async () => {
    const dom = await renderDom(LinkButton, {
      props: { href: "/en/posts/", ariaLabel: "All posts" },
      slots: { default: "Posts" },
    });
    const a = dom.querySelector("a")!;
    expect(a.getAttribute("href")).toBe("/en/posts/");
    expect(a.getAttribute("aria-label")).toBe("All posts");
    expect(a.textContent?.trim()).toBe("Posts");
    expect(a.hasAttribute("rel")).toBe(false);
  });

  it("adds noopener noreferrer to external links only", async () => {
    const external = await renderDom(LinkButton, {
      props: { href: "https://github.com/NikaNats" },
    });
    expect(external.querySelector("a")!.getAttribute("rel")).toBe(
      "noopener noreferrer"
    );

    const sameOrigin = await renderDom(LinkButton, {
      props: { href: `${SITE_ORIGIN}/en/tags/` },
    });
    expect(sameOrigin.querySelector("a")!.hasAttribute("rel")).toBe(false);
  });

  it("lets an explicit rel win over the external default", async () => {
    const dom = await renderDom(LinkButton, {
      props: { href: "https://x.com/me", rel: "me noopener noreferrer" },
    });
    expect(dom.querySelector("a")!.getAttribute("rel")).toBe(
      "me noopener noreferrer"
    );
  });

  it("renders a disabled, unfocusable link without href", async () => {
    const dom = await renderDom(LinkButton, {
      props: { ariaLabel: "Previous Page" },
      slots: { default: "Prev" },
    });
    expect(dom.querySelector("a")).toBeNull();
    const span = dom.querySelector("span[role='link']")!;
    expect(span.getAttribute("aria-disabled")).toBe("true");
    expect(span.getAttribute("aria-label")).toBe("Previous Page");
    expect(span.hasAttribute("tabindex")).toBe(false);
  });
});

describe("Pagination", () => {
  it("renders nothing for a single page", async () => {
    const dom = await renderDom(Pagination, {
      props: { currentPage: 1, totalPages: 1 },
    });
    expect(dom.querySelector("nav")).toBeNull();
  });

  it("disables Prev on the first page and links Next with rel=next", async () => {
    const dom = await renderDom(Pagination, {
      props: { currentPage: 1, totalPages: 3, nextUrl: "/en/posts/2/" },
    });
    const nav = dom.querySelector("[data-testid='pagination']")!;
    expect(nav.getAttribute("aria-label")).toBe(en("a11y.pagination"));
    expect(nav.textContent).toContain(
      en("pagination.pageOf", { current: 1, total: 3 })
    );

    const links = nav.querySelectorAll("a");
    expect(links).toHaveLength(1);
    expect(links[0]!.getAttribute("href")).toBe("/en/posts/2/");
    expect(links[0]!.getAttribute("rel")).toBe("next");

    const prev = nav.querySelector("span[aria-disabled='true']")!;
    expect(prev.getAttribute("aria-label")).toBe(en("pagination.previousPage"));
  });

  it("links both directions on a middle page", async () => {
    const dom = await renderDom(Pagination, {
      props: {
        currentPage: 2,
        totalPages: 3,
        prevUrl: "/ka/posts/",
        nextUrl: "/ka/posts/3/",
      },
      locale: "ka",
    });
    const rels = [...dom.querySelectorAll("a")].map(a => a.getAttribute("rel"));
    expect(rels).toEqual(["prev", "next"]);
    expect(dom.querySelector("nav")!.getAttribute("aria-label")).toBe(
      ka("a11y.pagination")
    );
  });
});

describe("Breadcrumb", () => {
  const items = [
    { label: "Home", href: "/en/" },
    { label: "Posts", href: "/en/posts/" },
    { label: "Current post" },
  ];

  it("links every crumb but the current page, with schema.org positions", async () => {
    const dom = await renderDom(Breadcrumb, { props: { items } });
    const crumbs = dom.querySelectorAll("li[itemprop='itemListElement']");
    expect(crumbs).toHaveLength(3);

    expect([...dom.querySelectorAll("a")].map(a => a.getAttribute("href"))).toEqual([
      "/en/",
      "/en/posts/",
    ]);
    const positions = [...dom.querySelectorAll("meta[itemprop='position']")].map(
      m => m.getAttribute("content")
    );
    expect(positions).toEqual(["1", "2", "3"]);
    expect(crumbs[2]!.querySelector("a")).toBeNull();
    expect(crumbs[2]!.textContent).toContain("Current post");
  });

  it("hides separators from assistive technology", async () => {
    const dom = await renderDom(Breadcrumb, { props: { items } });
    const separators = dom.querySelectorAll("span[aria-hidden='true']");
    expect(separators).toHaveLength(items.length - 1);
  });
});

describe("Tag", () => {
  it("links to the tag page of the current locale", async () => {
    const dom = await renderDom(Tag, {
      props: { tag: "dotnet", tagName: ".NET" },
      locale: "ka",
    });
    const a = dom.querySelector("[data-testid='post-tag-link']")!;
    expect(a.getAttribute("href")).toBe("/ka/tags/dotnet/");
    expect(a.textContent?.trim()).toBe(".NET");
    expect(a.getAttribute("style")).toContain("view-transition-name");
  });

  it("switches size variants", async () => {
    const sm = await renderDom(Tag, { props: { tag: "a", tagName: "A" } });
    const lg = await renderDom(Tag, {
      props: { tag: "a", tagName: "A", size: "lg" },
    });
    expect(sm.querySelector("a")!.className).toContain("text-sm");
    expect(lg.querySelector("a")!.className).toContain("text-base");
  });
});

describe("EditPost", () => {
  it("opens the edit URL in a new tab safely", async () => {
    const dom = await renderDom(EditPost, {
      props: { href: "https://github.com/x/edit/main/post.md", text: "Edit" },
    });
    const a = dom.querySelector("a")!;
    expect(a.getAttribute("target")).toBe("_blank");
    expect(a.getAttribute("rel")).toBe("noopener noreferrer");
    expect(a.textContent).toContain("Edit");
  });
});

describe("LanguagePicker", () => {
  it("labels each language link with hreflang and a localized name", async () => {
    const dom = await renderDom(LanguagePicker, {
      props: { links: [{ code: "ka", name: "ქართული", url: "/ka/" }] },
    });
    const a = dom.querySelector("[data-testid='lang-ka']")!;
    expect(a.getAttribute("href")).toBe("/ka/");
    expect(a.getAttribute("hreflang")).toBe("ka");
    expect(a.textContent?.trim()).toBe("KA");
    expect(a.getAttribute("aria-label")).toBe(
      `KA: ${en("nav.switchLanguage", { language: "ქართული" })}`
    );
  });
});

describe("Footer", () => {
  it("uses the given copyright text", async () => {
    const dom = await renderDom(Footer, { props: { copyrightText: "© Me" } });
    expect(dom.querySelector("p")!.textContent).toBe("© Me");
  });

  it("builds a localized copyright line and accessibility link", async () => {
    const dom = await renderDom(Footer, { locale: "ka" });
    const footer = dom.querySelector("footer")!;
    expect(footer.getAttribute("lang")).toBe("ka");
    expect(footer.textContent).toContain(ka("footer.copyright"));
    expect(footer.textContent).toContain(String(new Date().getFullYear()));
    const hrefs = [...footer.querySelectorAll("a")].map(a => a.getAttribute("href"));
    expect(hrefs).toContain("/ka/accessibility/");
  });

  it("links the RSS feed of the page's own language", async () => {
    const dom = await renderDom(Footer, { locale: "ka" });
    const rss = [...dom.querySelectorAll("a")].find(a => a.textContent?.trim() === "RSS");
    expect(rss?.getAttribute("href")).toBe("/ka/rss.xml");
  });

  it("drops the top margin when asked", async () => {
    const dom = await renderDom(Footer, { props: { noMarginTop: true } });
    expect(dom.querySelector("footer")!.className).not.toContain("mt-auto");
  });
});

describe("NavMenu", () => {
  const props = (currentPath: string, locale: "en" | "ka" = "en") => ({
    currentPath,
    locale,
    otherLanguageLinks: [{ code: "ka", name: "ქართული", url: "/ka/" }],
  });

  it("prefixes every section link with the locale", async () => {
    const dom = await renderDom(NavMenu, { props: props("/ka/", "ka"), locale: "ka" });
    const hrefs = [...dom.querySelectorAll("li > a")].map(a => a.getAttribute("href"));
    expect(hrefs).toEqual(
      expect.arrayContaining(["/ka/posts", "/ka/tags", "/ka/archives", "/ka/search/"])
    );
  });

  it("highlights the section of the current page, including sub-pages", async () => {
    const dom = await renderDom(NavMenu, { props: props("/en/tags/dotnet/") });
    const active = [...dom.querySelectorAll("a.active-nav")].map(a =>
      a.getAttribute("href")
    );
    expect(active).toEqual(["/en/tags"]);
    // A page below the section, not the section page itself.
    expect(dom.querySelector(".active-nav")?.getAttribute("aria-current")).toBe("true");
  });

  it("marks the section page itself as the current page", async () => {
    const dom = await renderDom(NavMenu, { props: props("/en/posts/") });
    const current = [...dom.querySelectorAll("a[aria-current]")];
    expect(current.map(a => a.getAttribute("href"))).toEqual(["/en/posts"]);
    expect(current[0]?.getAttribute("aria-current")).toBe("page");
  });

  it("never mixes the active and the plain link styles", async () => {
    // Both on one element is decided by stylesheet order, which hid the
    // active state completely.
    const dom = await renderDom(NavMenu, { props: props("/en/posts/") });
    const classes = dom.querySelector(".active-nav")!.classList;
    expect(classes.contains("text-accent")).toBe(true);
    expect(classes.contains("text-foreground")).toBe(false);
    expect(classes.contains("no-underline")).toBe(false);
  });

  it("highlights nothing on the home page", async () => {
    const dom = await renderDom(NavMenu, { props: props("/en/") });
    expect(dom.querySelector(".active-nav")).toBeNull();
  });

  it("labels the theme toggle for both target themes", async () => {
    const dom = await renderDom(NavMenu, { props: props("/en/") });
    const button = dom.querySelector("[data-testid='theme-toggle']")!;
    expect(button.getAttribute("aria-label")).toBe(en("nav.toggleTheme"));
    expect(button.getAttribute("data-light-label")).toBe(en("nav.light"));
    expect(button.getAttribute("data-dark-label")).toBe(en("nav.dark"));
  });
});
