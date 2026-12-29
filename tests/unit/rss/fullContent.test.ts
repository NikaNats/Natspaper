import { describe, it, expect, vi } from "vitest";
import { createMockBlogPost } from "@tests/helpers/mockBlogPost";

const renderToString = vi.fn(
  async () =>
    '<p>Hi <a href="#ref-1">[1]</a></p><script>x()</script><button>Copy</button>'
);
vi.mock("astro/container", () => ({
  experimental_AstroContainer: { create: vi.fn(async () => ({ renderToString })) },
}));

const { makePortable, renderFeedHtml } = await import(
  "@/utils/rss/fullContent"
);

const ORIGIN = "https://example.com";
const POST = `${ORIGIN}/en/posts/a/`;

describe("makePortable", () => {
  it("removes scripts, styles and buttons", () => {
    const html =
      "<p>a</p><script>alert(1)</script><style>p{}</style><button>Copy</button>";
    expect(makePortable(html, POST, ORIGIN)).toBe("<p>a</p>");
  });

  it("removes elements whose end tag has whitespace, attributes or another case", () => {
    const html =
      "<p>a</p><script>x()</script ><SCRIPT>y()</SCRIPT foo><style>p{}</style\n>";
    expect(makePortable(html, POST, ORIGIN)).toBe("<p>a</p>");
  });

  it("removes a script spliced back together by a previous removal", () => {
    const html = "<p>a</p><scr<script></script>ipt>alert(1)</script>";
    expect(makePortable(html, POST, ORIGIN)).toBe("<p>a</p>");
  });

  it("makes root-relative href and src absolute", () => {
    const html = '<a href="/en/tags/x/">t</a><img src="/_astro/i.webp">';
    expect(makePortable(html, POST, ORIGIN)).toBe(
      `<a href="${ORIGIN}/en/tags/x/">t</a><img src="${ORIGIN}/_astro/i.webp">`
    );
  });

  it("rewrites every srcset candidate", () => {
    const html = '<img srcset="/_astro/a.webp 400w, /_astro/b.webp 800w">';
    expect(makePortable(html, POST, ORIGIN)).toBe(
      `<img srcset="${ORIGIN}/_astro/a.webp 400w, ${ORIGIN}/_astro/b.webp 800w">`
    );
  });

  it("points in-page anchors at the post URL", () => {
    expect(makePortable('<a href="#ref-1">1</a>', POST, ORIGIN)).toBe(
      `<a href="${POST}#ref-1">1</a>`
    );
  });

  it("leaves absolute and protocol-relative URLs alone", () => {
    const html = '<a href="https://other.org/x">o</a><img src="//cdn.org/i.png">';
    expect(makePortable(html, POST, ORIGIN)).toBe(html);
  });
});

describe("renderFeedHtml", () => {
  it("renders the post content and makes it portable", async () => {
    const post = createMockBlogPost("en/a", new Date("2025-01-01T00:00:00Z"));
    const html = await renderFeedHtml(post, POST, ORIGIN);
    expect(html).toBe(`<p>Hi <a href="${POST}#ref-1">[1]</a></p>`);
    expect(renderToString).toHaveBeenCalledOnce();
  });
});
