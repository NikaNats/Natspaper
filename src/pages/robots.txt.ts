// src/pages/robots.txt.ts
import type { APIRoute } from "astro";
import { SITE, FEATURES } from "@/config";

/**
 * robots.txt (RFC 9309)
 * =====================
 * Crawlers obey only the most specific group that names them, so every group
 * repeats the shared Disallow rules. Groups that only "Allow" what is already
 * allowed change nothing, so each group here states a real policy:
 *
 * 1. Everyone (search engines included): the whole site except /api/.
 * 2. AI search and answer engines that cite and link to sources
 *    (ChatGPT search, Claude search, Perplexity, ...): same as everyone.
 * 3. Fetches a person triggers from an AI assistant (ChatGPT-User,
 *    Claude-User, ...): same as everyone. These may ignore robots.txt anyway.
 * 4. AI model training crawlers and opt-out tokens (GPTBot, ClaudeBot,
 *    Google-Extended, Applebot-Extended, CCBot, ...): FEATURES.aiTraining.
 *
 * User-agent list: Search Engine Journal, "Complete crawler list for AI user
 * agents" (November 2026).
 */

interface RobotsGroup {
  comment: string;
  userAgents: readonly string[];
  allow?: readonly string[];
  disallow?: readonly string[];
}

/** Paths no crawler needs: machine endpoints, not pages. */
const RESTRICTED_PATHS = ["/api/"] as const;

export const AI_SEARCH_AGENTS = [
  "OAI-SearchBot",
  "Claude-SearchBot",
  "PerplexityBot",
  "DuckAssistBot",
  "Amzn-SearchBot",
  "MistralAI-Index",
  "Meta-WebIndexer",
] as const;

export const AI_USER_AGENTS = [
  "ChatGPT-User",
  "Claude-User",
  "Perplexity-User",
  "Google-Agent",
  "MistralAI-User",
  "Meta-ExternalFetcher",
] as const;

export const AI_TRAINING_AGENTS = [
  "GPTBot",
  "ClaudeBot",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "Meta-ExternalAgent",
  "MistralAI-Training",
  "Bytespider",
] as const;

export function buildRobotsTxt(
  siteUrl: string,
  aiTraining: "allow" | "disallow"
): string {
  const everyone = { allow: ["/"], disallow: RESTRICTED_PATHS };
  const groups: RobotsGroup[] = [
    {
      comment: "All crawlers, search engines included",
      userAgents: ["*"],
      ...everyone,
    },
    {
      comment: "AI search and answer engines (cite and link to the source)",
      userAgents: AI_SEARCH_AGENTS,
      ...everyone,
    },
    {
      comment: "Fetches a person asks an AI assistant to make",
      userAgents: AI_USER_AGENTS,
      ...everyone,
    },
    {
      comment: `AI model training: ${aiTraining === "allow" ? "allowed" : "not allowed"}`,
      userAgents: AI_TRAINING_AGENTS,
      ...(aiTraining === "allow" ? everyone : { disallow: ["/"] }),
    },
  ];

  const lines: string[] = [
    `# robots.txt for ${siteUrl} (RFC 9309)`,
    `# Site summary for language models: ${siteUrl}/llms.txt`,
    "",
  ];

  for (const group of groups) {
    lines.push(`# ${group.comment}`);
    for (const agent of group.userAgents) lines.push(`User-agent: ${agent}`);
    for (const path of group.allow ?? []) lines.push(`Allow: ${path}`);
    for (const path of group.disallow ?? []) lines.push(`Disallow: ${path}`);
    lines.push("");
  }

  lines.push(`Sitemap: ${siteUrl}/sitemap-index.xml`);
  return lines.join("\n") + "\n";
}

export const GET: APIRoute = ({ site }) => {
  const origin = (site?.href ?? SITE.website).replace(/\/$/, "");
  return new Response(buildRobotsTxt(origin, FEATURES.aiTraining), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control":
        "public, max-age=86400, s-maxage=86400, stale-while-revalidate=3600",
    },
  });
};
