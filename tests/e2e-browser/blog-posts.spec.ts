// tests/e2e-browser/blog-posts.spec.ts

import { test, expect, type Page, type Locator } from "@playwright/test";

// --- Best Practice: Page Object Model (POM) ---
// This class encapsulates the "how" (locators and actions) from the "what" (the test's intent).
// It makes tests DRY, readable, and easy to maintain.
class BlogPage {
  readonly page: Page;
  readonly postCards: Locator;
  readonly postTitle: Locator;
  readonly postDateTime: Locator;
  readonly postContent: Locator;
  readonly postTagLinks: Locator;
  readonly tagArchiveTitle: Locator;

  constructor(page: Page) {
    this.page = page;

    // Decouple selectors using data-testid attributes
    this.postCards = page.getByTestId("post-card");
    this.postTitle = page.locator("h1").first();
    this.postDateTime = page.getByTestId("post-datetime");
    this.postContent = page.getByTestId("post-content");
    this.postTagLinks = page.getByTestId("post-tag-link");
    this.tagArchiveTitle = page.getByTestId("tag-archive-title");
  }

  /**
   * Navigates to the blog post list page with robust waiting.
   */
  async goto() {
    await this.page.goto("/en/posts");
    await expect(this.postCards.first()).toBeVisible({ timeout: 15000 });
  }

  /**
   * Clicks the first post card and waits for the detail page to load.
   * @returns The title text of the post that was clicked.
   */
  async viewFirstPost(): Promise<string> {
    const firstPostCard = this.postCards.first();
    const titleText =
      (await firstPostCard.getByRole("heading").textContent()) || "";

    await firstPostCard.getByRole("link").click();

    await this.page.waitForLoadState("networkidle", { timeout: 10000 });
    await expect(this.postTitle).toBeVisible({ timeout: 10000 });

    return titleText;
  }
}

// --- Critical User Journey Tests ---
test.describe("Critical User Journey: Blog Posts", () => {
  let blogPage: BlogPage;

  test.beforeEach(async ({ page, browserName }) => {
    // Skip WebKit when local dev server HMR interferes with client-side navigation
    test.skip(
      browserName === "webkit",
      "Skipping WebKit due to local HMR router timing"
    );

    blogPage = new BlogPage(page);
    await blogPage.goto();
  });

  test("should allow a user to view a blog post and its details", async () => {
    const postCount = await blogPage.postCards.count();
    test.skip(postCount === 0, "No blog posts found to test.");

    await test.step("Verify post card on list page", async () => {
      const firstPostCard = blogPage.postCards.first();
      await expect(firstPostCard.getByRole("heading")).toBeVisible();
      await expect(firstPostCard.locator("time")).toBeVisible();
    });

    await test.step("Navigate and verify post detail page", async () => {
      await blogPage.viewFirstPost();

      await expect(blogPage.postTitle).toBeVisible();
      await expect(blogPage.postDateTime).toBeVisible();
      await expect(blogPage.postContent).toBeVisible();

      // Check for tags
      const tagCount = await blogPage.postTagLinks.count();
      if (tagCount > 0) {
        await expect(blogPage.postTagLinks.first()).toBeEnabled();
      }
    });
  });

  test("should allow navigation from a post's tag to the tag archive page", async ({
    page,
  }) => {
    // Clickable tag links live in the article footer (summary cards render
    // tags as plain text: a link cannot be nested inside the card's link).
    await blogPage.viewFirstPost();

    const firstTag = blogPage.postTagLinks.first();
    await expect(firstTag).toBeVisible();

    const href = await firstTag.getAttribute("href");
    expect(href).toMatch(/^\/en\/tags\/[^/]+\/$/);
    const tagName = ((await firstTag.textContent()) ?? "").replace("#", "").trim();
    expect(tagName).not.toBe("");

    await firstTag.click();
    await page.waitForURL(`**${href}`);

    // The archive heading comes from the page's `title` slot in Main.astro
    await expect(blogPage.tagArchiveTitle).toBeVisible();
    await expect(blogPage.tagArchiveTitle).toContainText(tagName, {
      ignoreCase: true,
    });
    // Exactly one page heading: the slot replaced Main's default <h1>.
    // (Scoped to <main>: CSS locators pierce the dev toolbar's shadow DOM.)
    await expect(
      page.getByRole("main").getByRole("heading", { level: 1 })
    ).toHaveCount(1);
    await expect(blogPage.postCards.first()).toBeVisible();
  });
});

// --- W3C MathML Core Verification ---
test.describe("W3C MathML Core Verification", { tag: "@fixtures" }, () => {
  test("should render native MathML tags without legacy KaTeX HTML spans", async ({
    page,
  }) => {
    await page.goto("/en/posts/how-to-add-latex-equations-in-blog-posts");
    await page.waitForLoadState("networkidle");

    // 1. Assert presence of native <math> elements
    const mathNodes = page.locator("article math");
    const count = await mathNodes.count();
    expect(count).toBeGreaterThan(0);

    // 2. Validate semantic MathML sub-elements (<mi>, <mo>, <mfrac>, <msup>)
    const firstMath = mathNodes.first();
    await expect(firstMath).toBeVisible();
    await expect(firstMath.locator("mi, mo, mn, msup").first()).toBeAttached();

    // 3. Ensure no legacy KaTeX span classes exist in the DOM
    const legacySpans = page.locator(".katex-html, .katex-display, .vlist-t");
    await expect(legacySpans).toHaveCount(0);
  });
});

// --- Native landmark & ARIA in HTML Verification ---
// Publishing landmarks use implicit semantics (named nav/section) instead of
// DPUB-ARIA doc-* roles: universally exposed to AT and accepted by every
// role table, with zero landmark-navigability loss.
test.describe("Native Landmark & ARIA in HTML Semantics Verification", { tag: "@fixtures" }, () => {
  test("should expose named native landmarks on academic posts", async ({
    page,
  }) => {
    await page.goto("/en/posts/distributed-consensus-algorithms");
    await page.waitForLoadState("networkidle");

    // 1. Table of Contents: named navigation landmark must be attached to DOM
    const toc = page.locator('nav[aria-label="Table of Contents"], nav[aria-label="Table of contents"]');
    if ((await toc.count()) > 0) {
      await expect(toc.first()).toBeAttached();

      // On desktop, the sidebar is visible; on mobile, the collapsible details container is visible
      const sidebar = page.locator(".article-sidebar");
      if (await sidebar.isVisible()) {
        await expect(sidebar.locator("nav[aria-label]").first()).toBeVisible();
      } else {
        const mobileDetails = page.locator("details:has(nav[aria-label])");
        if ((await mobileDetails.count()) > 0) {
          await expect(mobileDetails.first()).toBeVisible();
        }
      }
    }

    // 2. Bibliography landmark: named region via aria-labelledby
    const bibliography = page.locator('section[aria-labelledby="refs-heading"]');
    await expect(bibliography).toBeVisible();

    // 3. Inline reference links carry accessible names and fragment targets
    const inlineRef = page.locator("a.citation-ref").first();
    if ((await inlineRef.count()) > 0) {
      await expect(inlineRef).toBeAttached();
      await expect(inlineRef).toHaveAttribute("href", /^#ref-/);
      const name = await inlineRef.getAttribute("aria-label");
      expect(name).toBeTruthy();
      // WCAG 2.5.3 Label in Name: the accessible name starts with the
      // visible text ("[3]"), so voice-control users can say what they see.
      const visible = (await inlineRef.innerText()).trim();
      expect(name?.startsWith(visible)).toBe(true);
    }

    // 4. Audit-clean contract: no doc-* roles anywhere on the page
    await expect(page.locator('[role^="doc-"]')).toHaveCount(0);
  });

  test("should expose the series box as a named region on series posts", async ({
    page,
  }) => {
    // Navigate to a series article
    await page.goto("/en/posts/system-design-part-1");
    await page.waitForLoadState("networkidle");

    // 1. Series box structural division: region named by its heading
    const seriesSection = page.locator('section[aria-labelledby="series-heading"]');
    if ((await seriesSection.count()) > 0) {
      await expect(seriesSection.first()).toBeVisible();

      // 2. Series title is a plain heading (no role override)
      const seriesTitle = seriesSection.locator("h2").first();
      await expect(seriesTitle).toBeVisible();
      expect(await seriesTitle.getAttribute("role")).toBeNull();
    }
  });

  test("should conform to ARIA in HTML for disabled pagination links", async ({
    page,
  }) => {
    // On page 1 of posts listing, previous button is disabled
    await page.goto("/en/posts");
    await page.waitForLoadState("networkidle");

    // ARIA in HTML: aria-disabled is only allowed on an element with a role,
    // so the disabled "Previous" <span> must carry role="link" and keep the
    // same accessible name as the enabled link.
    const pagination = page.getByTestId("pagination");
    await expect(pagination).toBeVisible();

    const disabledPrev = pagination.locator(
      'span[role="link"][aria-disabled="true"]'
    );
    await expect(disabledPrev).toHaveCount(1);
    await expect(disabledPrev).toHaveAttribute("aria-label", "Previous Page");
    await expect(
      page.getByRole("link", { name: "Previous Page", disabled: true })
    ).toBeVisible();
  });
});