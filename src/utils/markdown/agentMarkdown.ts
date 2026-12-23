/**
 * Plain-Markdown rendering of a post for language models and agents
 * (served at /{locale}/posts/{slug}.md and listed in /llms.txt).
 *
 * The source Markdown is returned as written, with a short header carrying
 * the metadata a reader would otherwise get from the HTML page. Local image
 * paths ("../../assets/...") mean nothing outside the repository, so each
 * local image becomes its alt text.
 */
import type { CollectionEntry } from "astro:content";
import { SITE } from "@/config";

const LOCAL_IMAGE = /!\[([^\]]*)\]\((?!https?:\/\/)[^)\s]+(?:\s+"[^"]*")?\)/g;

export function toAgentMarkdown(
  post: CollectionEntry<"blog">,
  canonicalUrl: string,
  lang: string
): string {
  const { title, description, pubDatetime, modDatetime, tags, author } =
    post.data;
  const body = (post.body ?? "").replace(
    LOCAL_IMAGE,
    (_m: string, alt: string) => (alt.trim() ? `*[Image: ${alt.trim()}]*` : "")
  );
  const meta = [
    `- Author: ${author ?? SITE.author}`,
    `- Published: ${pubDatetime.toISOString().slice(0, 10)}`,
    modDatetime ? `- Updated: ${modDatetime.toISOString().slice(0, 10)}` : "",
    `- Language: ${lang}`,
    tags?.length ? `- Tags: ${tags.join(", ")}` : "",
    `- HTML version: ${canonicalUrl}`,
  ].filter(Boolean);

  return `# ${title}\n\n> ${description}\n\n${meta.join("\n")}\n\n${body.trim()}\n`;
}
