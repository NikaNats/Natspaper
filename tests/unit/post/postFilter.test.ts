/**
 * postFilter: what a build includes.
 * Production builds follow the schedule; the dev server previews everything
 * but drafts (unless SHOW_DRAFTS=true).
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { createMockBlogPost } from "@tests/helpers/mockBlogPost";
import postFilter from "@/utils/post/postFilter";
import { SCHEDULED_POST_MARGIN_MS } from "@/utils/post/schedule";
import { FEATURES } from "@/config";

const NOW = new Date("2027-01-10T05:00:00Z");
const PAST = new Date("2026-01-01T00:00:00Z");
const FUTURE = new Date("2027-01-11T05:00:00Z");

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("config", () => {
  it("uses the margin the scheduled-publish job uses", () => {
    expect(FEATURES.scheduledPostMargin).toBe(SCHEDULED_POST_MARGIN_MS);
  });
});

describe("postFilter in a production build", () => {
  const filter = (pub: Date, draft = false) =>
    postFilter(createMockBlogPost("en/p", pub, null, !draft));

  function production() {
    vi.stubEnv("DEV", false);
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  }

  it("includes past posts and excludes future ones", () => {
    production();
    expect(filter(PAST)).toBe(true);
    expect(filter(FUTURE)).toBe(false);
  });

  it("includes a post within the margin before its time", () => {
    production();
    expect(filter(new Date(NOW.getTime() + 14 * 60_000))).toBe(true);
    expect(filter(new Date(NOW.getTime() + 16 * 60_000))).toBe(false);
  });

  it("excludes drafts even with SHOW_DRAFTS=true", () => {
    production();
    vi.stubEnv("SHOW_DRAFTS", "true");
    expect(filter(PAST, true)).toBe(false);
  });
});

describe("postFilter on the dev server", () => {
  it("shows scheduled posts for preview", () => {
    vi.stubEnv("DEV", true);
    expect(postFilter(createMockBlogPost("en/p", FUTURE))).toBe(true);
  });

  it("hides drafts unless SHOW_DRAFTS=true", () => {
    vi.stubEnv("DEV", true);
    const draft = createMockBlogPost("en/p", PAST, null, false);
    expect(postFilter(draft)).toBe(false);
    vi.stubEnv("SHOW_DRAFTS", "true");
    expect(postFilter(draft)).toBe(true);
  });
});
