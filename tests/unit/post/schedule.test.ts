/**
 * Scheduled publishing rules (src/utils/post/schedule.ts)
 *
 * The build (`postFilter`) and the cron job (`scripts/scheduled-publish.ts`)
 * share these functions, so these tests pin the behaviour of both.
 */
import { describe, it, expect } from "vitest";
import {
  SCHEDULED_POST_MARGIN_MS,
  MAX_FAILED_DEPLOYS,
  decideScheduledDeploy,
  findNewlyDuePosts,
  isPublishTimeReached,
  isPublishedAt,
  type DeployRun,
} from "@/utils/post/schedule";

const MIN = 60_000;
const PUB = new Date("2027-01-10T09:00:00+04:00"); // 05:00 UTC
const at = (offsetMin: number) => PUB.getTime() + offsetMin * MIN;
const post = (file: string, pubDatetime = PUB, draft = false) => ({
  file,
  pubDatetime,
  draft,
});

describe("isPublishTimeReached", () => {
  it("uses a 15 minute margin by default", () => {
    expect(SCHEDULED_POST_MARGIN_MS).toBe(15 * MIN);
  });

  it.each([
    [-16, false],
    [-15, true],
    [-1, true],
    [0, true],
    [60 * 24 * 365, true],
  ])("at %i min from pubDatetime → %s", (offset, expected) => {
    expect(isPublishTimeReached(PUB, at(offset))).toBe(expected);
  });

  it("honours a custom margin, including zero", () => {
    expect(isPublishTimeReached(PUB, at(-1), 0)).toBe(false);
    expect(isPublishTimeReached(PUB, at(0), 0)).toBe(true);
    expect(isPublishTimeReached(PUB, at(-59), 60 * MIN)).toBe(true);
  });

  it("never publishes an invalid date", () => {
    expect(isPublishTimeReached(new Date("nope"), Date.now())).toBe(false);
  });

  it("compares instants, so the author's offset is respected", () => {
    // 09:00 in Tbilisi is 05:00 UTC: due at 04:45 UTC, not at 08:45 UTC.
    expect(
      isPublishTimeReached(PUB, Date.parse("2027-01-10T04:45:00Z"))
    ).toBe(true);
    expect(
      isPublishTimeReached(PUB, Date.parse("2027-01-10T04:44:59Z"))
    ).toBe(false);
  });
});

describe("isPublishedAt", () => {
  it("never publishes drafts, however old", () => {
    expect(isPublishedAt(post("a", PUB, true), at(10_000))).toBe(false);
  });

  it("publishes a non-draft once due", () => {
    expect(isPublishedAt(post("a"), at(0))).toBe(true);
    expect(isPublishedAt({ pubDatetime: PUB }, at(-30))).toBe(false);
  });
});

describe("findNewlyDuePosts", () => {
  const posts = [
    post("old", new Date("2020-01-01T00:00:00Z")),
    post("scheduled"),
    post("later", new Date(at(24 * 60))),
    post("draft", PUB, true),
  ];

  it("returns posts due now that the live build left out", () => {
    const due = findNewlyDuePosts(posts, at(-60), at(1));
    expect(due.map(p => p.file)).toEqual(["scheduled"]);
  });

  it("is empty when the live build already includes them", () => {
    expect(findNewlyDuePosts(posts, at(-10), at(30))).toEqual([]);
  });

  it("catches up after missed cron runs", () => {
    const due = findNewlyDuePosts(posts, at(-60), at(3 * 24 * 60));
    expect(due.map(p => p.file)).toEqual(["scheduled", "later"]);
  });
});

describe("decideScheduledDeploy", () => {
  const posts = [post("scheduled")];
  const base = { posts, liveBuiltAt: at(-60), now: at(0) };
  const run = (
    status: string,
    conclusion: string | null,
    createdAtMin: number
  ): DeployRun => ({ status, conclusion, createdAt: at(createdAtMin) });

  it("deploys when a post is newly due", () => {
    const decision = decideScheduledDeploy({ ...base, recentRuns: [] });
    expect(decision.action).toBe("deploy");
    expect(decision.due).toEqual(posts);
  });

  it("skips when nothing is due", () => {
    const decision = decideScheduledDeploy({
      ...base,
      now: at(-30),
      recentRuns: [],
    });
    expect(decision).toMatchObject({ action: "skip", due: [] });
  });

  it.each(["queued", "in_progress", "waiting", "pending", "requested"])(
    "skips while a deploy is %s",
    status => {
      const decision = decideScheduledDeploy({
        ...base,
        recentRuns: [run(status, null, -5)],
      });
      expect(decision.action).toBe("skip");
    }
  );

  it("retries after a single failed deploy", () => {
    const decision = decideScheduledDeploy({
      ...base,
      recentRuns: [run("completed", "failure", -5)],
    });
    expect(decision.action).toBe("deploy");
  });

  it(`stops after ${MAX_FAILED_DEPLOYS} failed deploys since the post became due`, () => {
    const decision = decideScheduledDeploy({
      ...base,
      recentRuns: [
        run("completed", "failure", -2),
        run("completed", "failure", -10),
      ],
    });
    expect(decision.action).toBe("fail");
  });

  it("ignores failures from before the post became due", () => {
    const decision = decideScheduledDeploy({
      ...base,
      recentRuns: [
        run("completed", "failure", -100),
        run("completed", "failure", -200),
        run("completed", "cancelled", -5),
      ],
    });
    expect(decision.action).toBe("deploy");
  });
});
