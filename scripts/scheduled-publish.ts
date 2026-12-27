#!/usr/bin/env node
/**
 * Scheduled publishing: deploy when a future-dated post becomes due
 * ================================================================
 * The site is static, so a post with a future `pubDatetime` only appears
 * after a production build that runs once that time has come. This script
 * runs on a cron (.github/workflows/scheduled-publish.yml) and:
 *
 * 1. reads `draft` and `pubDatetime` from every post (no dependencies, so the
 *    job needs no `pnpm install`);
 * 2. asks the live site when it was built (`/api/health.json` `timestamp`),
 *    falling back to the last successful deploy run;
 * 3. if a post is due now but was not due at that build, dispatches the
 *    Production Deployment workflow (cd-deploy.yml), with every quality gate.
 *
 * Usage:
 *   node scripts/scheduled-publish.ts            # in GitHub Actions
 *   node scripts/scheduled-publish.ts --dry-run  # locally: print the plan
 *
 * Env: SITE_URL, LIVE_BUILT_AT (ISO time; overrides the live lookup), GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_REF_NAME,
 *      GITHUB_STEP_SUMMARY (all but SITE_URL are set by Actions).
 */

import { appendFile, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readScheduleFields } from "../src/utils/content/frontmatterScalars.ts";
import {
  decideScheduledDeploy,
  type DeployRun,
  type ScheduledPost,
} from "../src/utils/post/schedule.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT_DIR = path.join(ROOT, "src/content/blog");
const DEPLOY_WORKFLOW = "cd-deploy.yml";
const DRY_RUN = process.argv.includes("--dry-run");

const env = {
  siteUrl: process.env.SITE_URL ?? "https://natspaper.vercel.app",
  token: process.env.GITHUB_TOKEN,
  repo: process.env.GITHUB_REPOSITORY,
  ref: process.env.GITHUB_REF_NAME ?? "master",
  summary: process.env.GITHUB_STEP_SUMMARY,
};

interface Post extends ScheduledPost {
  file: string;
}

async function readPosts(): Promise<Post[]> {
  const entries = await readdir(CONTENT_DIR, {
    recursive: true,
    withFileTypes: true,
  });
  const posts: Post[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || !/\.mdx?$/.test(entry.name)) continue;
    const absolute = path.join(entry.parentPath, entry.name);
    const file = path.relative(CONTENT_DIR, absolute);
    const fields = readScheduleFields(await readFile(absolute, "utf8"));
    // The build (Zod schema) and the content tests reject these; never let
    // one broken file block publishing of the others.
    if (!fields?.pubDatetime) {
      console.warn(`::warning file=${file}::No readable pubDatetime, skipped`);
      continue;
    }
    posts.push({ file, draft: fields.draft, pubDatetime: fields.pubDatetime });
  }
  return posts;
}

async function github<T>(endpoint: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`https://api.github.com${endpoint}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${env.token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...init?.headers,
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`GitHub ${endpoint}: HTTP ${response.status}`);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

interface WorkflowRun {
  status: string;
  conclusion: string | null;
  created_at: string;
  run_started_at?: string;
}

async function recentDeployRuns(): Promise<WorkflowRun[]> {
  if (!env.token || !env.repo) return [];
  const data = await github<{ workflow_runs: WorkflowRun[] }>(
    `/repos/${env.repo}/actions/workflows/${DEPLOY_WORKFLOW}/runs?per_page=20`
  );
  return data.workflow_runs;
}

/** When the live site was built, from its health endpoint. */
async function liveBuildTime(runs: WorkflowRun[]): Promise<number> {
  const override = Date.parse(process.env.LIVE_BUILT_AT ?? "");
  if (!Number.isNaN(override)) return override;
  try {
    const url = new URL("/api/health.json", env.siteUrl);
    url.searchParams.set("t", String(Date.now())); // bypass the 60 s cache
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { timestamp } = (await response.json()) as { timestamp?: string };
    const builtAt = Date.parse(timestamp ?? "");
    if (Number.isNaN(builtAt)) throw new Error("no timestamp");
    return builtAt;
  } catch (error) {
    console.warn(
      `::warning::Could not read the live build time (${String(error)}); using the last successful deploy run`
    );
  }
  const lastSuccess = runs.find(run => run.conclusion === "success");
  const startedAt = Date.parse(
    lastSuccess?.run_started_at ?? lastSuccess?.created_at ?? ""
  );
  if (Number.isNaN(startedAt)) {
    throw new Error("Cannot tell when the live site was built.");
  }
  return startedAt;
}

async function main(): Promise<void> {
  const now = Date.now();
  const [posts, runs] = await Promise.all([readPosts(), recentDeployRuns()]);
  const liveBuiltAt = await liveBuildTime(runs);
  const recentRuns: DeployRun[] = runs.map(run => ({
    status: run.status,
    conclusion: run.conclusion,
    createdAt: Date.parse(run.created_at),
  }));

  const decision = decideScheduledDeploy({
    posts,
    liveBuiltAt,
    now,
    recentRuns,
  });

  const lines = [
    "### Scheduled publishing",
    "",
    `- Live build: ${new Date(liveBuiltAt).toISOString()}`,
    `- Now: ${new Date(now).toISOString()}`,
    ...decision.due.map(
      post => `- Due: \`${post.file}\` (${post.pubDatetime.toISOString()})`
    ),
    `- Decision: **${decision.action}**${"reason" in decision ? `: ${decision.reason}` : ""}`,
  ];
  console.log(lines.join("\n"));
  if (env.summary) await appendFile(env.summary, `${lines.join("\n")}\n`);

  if (decision.action === "fail") {
    console.error(`::error::${decision.reason}`);
    process.exitCode = 1;
    return;
  }
  if (decision.action !== "deploy" || DRY_RUN) return;

  if (!env.token || !env.repo) {
    throw new Error("GITHUB_TOKEN and GITHUB_REPOSITORY are required.");
  }
  await github(
    `/repos/${env.repo}/actions/workflows/${DEPLOY_WORKFLOW}/dispatches`,
    { method: "POST", body: JSON.stringify({ ref: env.ref }) }
  );
  console.log(`Dispatched ${DEPLOY_WORKFLOW} on ${env.ref}.`);
}

await main();
