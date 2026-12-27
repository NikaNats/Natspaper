/**
 * Scheduled publishing rules
 * ==========================
 * The site is a static build, so "publishing" a future-dated post means
 * running a new production build once its time has come. Two places need the
 * same answer to "is this post live yet?":
 *
 * - `postFilter`, which decides what a build includes;
 * - `scripts/scheduled-publish.ts`, which runs on a GitHub Actions cron and
 *   starts a production deploy when a post became due after the live build.
 *
 * Both import this module, so they cannot drift apart. It must stay free of
 * `@/` aliases and runtime imports: the cron job runs it directly with Node's
 * built-in TypeScript type stripping, without installing dependencies.
 */

/**
 * A post goes live this long before its `pubDatetime`, so the deploy that
 * publishes it (build + CDN propagation, ~10 minutes) finishes close to the
 * scheduled time instead of after it.
 */
export const SCHEDULED_POST_MARGIN_MS = 15 * 60 * 1000;

/** The fields of a post that decide whether it is published. */
export interface ScheduledPost {
  draft?: boolean | undefined;
  pubDatetime: Date;
}

/** True once `now` has reached the post's publish time minus the margin. */
export function isPublishTimeReached(
  pubDatetime: Date,
  now: number,
  marginMs: number = SCHEDULED_POST_MARGIN_MS
): boolean {
  const publishAt = pubDatetime.getTime();
  // An invalid date never becomes due (the content schema rejects it anyway).
  if (Number.isNaN(publishAt)) return false;
  return now >= publishAt - marginMs;
}

/** True when a production build made at `now` should include the post. */
export function isPublishedAt(
  post: ScheduledPost,
  now: number,
  marginMs: number = SCHEDULED_POST_MARGIN_MS
): boolean {
  return !post.draft && isPublishTimeReached(post.pubDatetime, now, marginMs);
}

/**
 * Posts that a build made now would include but the live build (made at
 * `liveBuiltAt`) left out because they were still scheduled. A non-empty
 * result means the site needs a new deploy.
 *
 * Comparing against the live build time, rather than "posts due in the last
 * N minutes", keeps this self-healing: a cron run that GitHub delayed or
 * skipped, or a deploy that failed, is caught up by the next run.
 */
export function findNewlyDuePosts<T extends ScheduledPost>(
  posts: readonly T[],
  liveBuiltAt: number,
  now: number,
  marginMs: number = SCHEDULED_POST_MARGIN_MS
): T[] {
  return posts.filter(
    post =>
      isPublishedAt(post, now, marginMs) &&
      !isPublishedAt(post, liveBuiltAt, marginMs)
  );
}

/** The parts of a GitHub Actions run of the deploy workflow that matter here. */
export interface DeployRun {
  /** queued, in_progress, waiting, pending, requested or completed */
  status: string;
  /** success, failure, cancelled, ... once completed; otherwise null */
  conclusion: string | null;
  /** When the run was created, in ms since the epoch */
  createdAt: number;
}

export type ScheduledDeployDecision<T> =
  | { action: "deploy"; due: T[] }
  | { action: "skip"; due: T[]; reason: string }
  | { action: "fail"; due: T[]; reason: string };

/** A deploy that fails this many times for the same due post stops retrying. */
export const MAX_FAILED_DEPLOYS = 2;

const ACTIVE_RUN_STATUSES = new Set([
  "queued",
  "in_progress",
  "waiting",
  "pending",
  "requested",
]);

/**
 * Decide whether the scheduled-publish job should start a production deploy.
 *
 * - Nothing newly due: skip.
 * - A deploy is already queued or running: skip; if it built too early, the
 *   next cron run sees the post still missing and deploys again.
 * - Deploys started after the post became due keep failing: stop and fail
 *   the job so the owner is notified, instead of redeploying every 15 minutes.
 */
export function decideScheduledDeploy<T extends ScheduledPost>(input: {
  posts: readonly T[];
  liveBuiltAt: number;
  now: number;
  recentRuns: readonly DeployRun[];
  marginMs?: number;
}): ScheduledDeployDecision<T> {
  const marginMs = input.marginMs ?? SCHEDULED_POST_MARGIN_MS;
  const due = findNewlyDuePosts(
    input.posts,
    input.liveBuiltAt,
    input.now,
    marginMs
  );
  if (due.length === 0) {
    return { action: "skip", due, reason: "No scheduled post is newly due." };
  }

  if (input.recentRuns.some(run => ACTIVE_RUN_STATUSES.has(run.status))) {
    return {
      action: "skip",
      due,
      reason: "A production deploy is already queued or running.",
    };
  }

  const firstDueAt = Math.min(
    ...due.map(post => post.pubDatetime.getTime() - marginMs)
  );
  const failedSinceDue = input.recentRuns.filter(
    run =>
      run.status === "completed" &&
      run.conclusion === "failure" &&
      run.createdAt >= firstDueAt
  ).length;
  if (failedSinceDue >= MAX_FAILED_DEPLOYS) {
    return {
      action: "fail",
      due,
      reason: `${failedSinceDue} production deploys failed since the post became due. Fix the deploy, then run it by hand.`,
    };
  }

  return { action: "deploy", due };
}
