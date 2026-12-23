/**
 * /llms.txt (https://llmstxt.org): a Markdown index of the site for language
 * models and agents, linking the plain-Markdown version of every post.
 */
import type { APIRoute } from "astro";
import { SITE } from "@/config";
import { PostRepository } from "@/utils/post/repository";
import { getPostLocale, getPostUrl } from "@/utils/post/postUrl";
import { SUPPORTED_LANGS } from "@/i18n/config";

export const GET: APIRoute = async () => {
  const origin = SITE.website.replace(/\/$/, "");
  const posts = await PostRepository.getSorted();

  const sections = SUPPORTED_LANGS.map(lang => {
    const items = posts
      .filter(post => getPostLocale(post.id) === lang)
      .map(post => {
        const md = `${origin}${getPostUrl(lang, post.id)}.md`;
        return `- [${post.data.title}](${md}): ${post.data.description}`;
      });
    if (items.length === 0) return "";
    const language = lang === "ka" ? "Georgian" : "English";
    return `## Posts (${language})\n\n${items.join("\n")}`;
  }).filter(Boolean);

  const body = [
    `# ${SITE.title}`,
    "",
    `> ${SITE.desc}`,
    "",
    `Written by ${SITE.author}. Each post links to a plain-Markdown copy; the HTML page at the same address without ".md" is the canonical version.`,
    "",
    ...sections.flatMap(s => [s, ""]),
    "## Optional",
    "",
    `- [RSS feed (English)](${origin}/en/rss.xml): full text of every post`,
    `- [Sitemap](${origin}/sitemap-index.xml)`,
    "",
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
};
