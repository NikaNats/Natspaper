import { test, expect, type Page } from "@playwright/test";

/**
 * Production build gate (@prod)
 *
 * Runs only against `dist/` served by scripts/serve-dist.js, which applies the
 * real vercel.json headers. It walks every page in the sitemap and fails on
 * anything a visitor would hit in production but the dev server hides:
 *
 *  - a page missing from the build (non-200),
 *  - a CSP violation (stale sha256 hash in vercel.json, a new inline script),
 *  - an uncaught script error or console error,
 *  - a same-origin subresource (CSS, JS, font, image) that 404s,
 *  - an internal link that points at a page the build did not emit.
 */

const SKIPPED_CONSOLE_PATTERNS = [
  // Vercel injects /_vercel/* (analytics, speed insights) only on its edge.
  /\/_vercel\//,
  // Firefox logs this when the crawl navigates before a transition starts.
  /Skipped ViewTransition due to document being hidden/,
  // Report-only policies (the staged Trusted Types rollout) never block
  // anything; they are collected separately below and attached as a warning.
  /Report-Only policy/i,
  /\[Report Only\]/,
  /^CSP report-only:/,
  // Chromium warns that a report-only policy without `report-to` is inert.
  /was delivered in report-only mode, but does not specify a 'report-to'/,
  // URL-less duplicate of a failed request; the response listener below
  // reports same-origin failures with their path.
  /^Failed to load resource:/,
];

const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1] ?? "");

async function sitemapPaths(page: Page): Promise<string[]> {
  const index = await page.request.get("/sitemap-index.xml");
  expect(index.status()).toBe(200);
  const sitemapUrls = locs(await index.text());

  const paths = new Set<string>();
  for (const sitemapUrl of sitemapUrls) {
    const res = await page.request.get(new URL(sitemapUrl).pathname);
    expect(res.status(), sitemapUrl).toBe(200);
    for (const loc of locs(await res.text())) paths.add(new URL(loc).pathname);
  }
  return [...paths].sort();
}

test.describe("Production build", { tag: "@prod" }, () => {
  test("security headers from vercel.json are served", async ({ request }) => {
    const res = await request.get("/en/");
    expect(res.status()).toBe(200);
    const headers = res.headers();
    expect(headers["content-security-policy"]).toContain("script-src");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
  });

  test("root redirects by Accept-Language like the Vercel edge", async ({ request }) => {
    const ka = await request.get("/", {
      headers: { "Accept-Language": "ka-GE,ka;q=0.9" },
      maxRedirects: 0,
    });
    expect(ka.status()).toBe(307);
    expect(ka.headers()["location"]).toBe("/ka/");

    const en = await request.get("/", {
      headers: { "Accept-Language": "de-DE" },
      maxRedirects: 0,
    });
    expect(en.headers()["location"]).toBe("/en/");
  });

  test("unknown routes serve the 404 page with status 404", async ({ request }) => {
    const res = await request.get("/en/posts/this-post-does-not-exist/");
    expect(res.status()).toBe(404);
    expect(await res.text()).toContain("404");
  });

  test("every sitemap page loads cleanly: no CSP violations, errors or broken links", async ({
    page,
  }) => {
    test.slow();
    const paths = await sitemapPaths(page);
    expect(paths.length, "sitemap should list the published pages").toBeGreaterThan(5);
    expect(paths.some(p => p.startsWith("/ka/")), "Georgian pages in sitemap").toBe(true);

    const problems: string[] = [];
    const internalLinks = new Set<string>();
    let current = "";
    const origin = new URL(test.info().project.use.baseURL ?? "http://127.0.0.1:4321").origin;

    page.on("console", msg => {
      if (msg.type() !== "error") return;
      const text = msg.text();
      if (SKIPPED_CONSOLE_PATTERNS.some(re => re.test(text))) return;
      problems.push(`${current} console: ${text}`);
    });
    page.on("pageerror", err => problems.push(`${current} pageerror: ${err.message}`));
    page.on("response", res => {
      const url = new URL(res.url());
      if (url.origin !== origin) return;
      if (SKIPPED_CONSOLE_PATTERNS.some(re => re.test(url.pathname))) return;
      if (res.status() >= 400 && res.request().resourceType() !== "document") {
        problems.push(`${current} ${res.status()} ${url.pathname}`);
      }
    });

    // Record violations in the page itself: console wording differs per engine.
    // Enforced violations fail the test; report-only ones are surfaced as an
    // annotation so the Trusted Types rollout can be tracked without blocking.
    const reportOnly = new Set<string>();
    page.on("console", msg => {
      const text = msg.text();
      if (text.startsWith("CSP report-only:")) reportOnly.add(`${current} ${text}`);
    });
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", e => {
        const what = `${e.effectiveDirective} blocked ${e.blockedURI || "inline"} (${e.sourceFile || "?"}:${e.lineNumber})`;
        if (e.disposition === "report") console.warn(`CSP report-only: ${what}`);
        else console.error(`CSP violation: ${what}`);
      });
    });

    for (const path of paths) {
      current = path;
      const res = await page.goto(path, { waitUntil: "load" });
      if (res?.status() !== 200) {
        problems.push(`${path} status ${res?.status()}`);
        continue;
      }
      const hrefs = await page.$$eval("a[href]", anchors =>
        anchors.map(a => (a as HTMLAnchorElement).href)
      );
      for (const href of hrefs) {
        const url = new URL(href);
        if (url.origin === origin) internalLinks.add(url.pathname);
      }
    }

    for (const link of internalLinks) {
      const res = await page.request.get(link, { maxRedirects: 5 });
      if (res.status() >= 400) problems.push(`broken internal link ${link} (${res.status()})`);
    }

    if (reportOnly.size > 0) {
      test.info().annotations.push({
        type: "warning",
        description: `${reportOnly.size} report-only CSP violation(s):\n${[...reportOnly].join("\n")}`,
      });
    }

    expect(problems, problems.join("\n")).toEqual([]);
  });
});
