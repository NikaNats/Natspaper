import { describe, it, expect } from "vitest";
import {
  extractFrontmatter,
  hasExplicitOffset,
  parseFrontmatterDate,
  readScheduleFields,
  readTopLevelScalars,
} from "@/utils/content/frontmatterScalars";

describe("extractFrontmatter", () => {
  it("returns the block between the --- fences", () => {
    expect(extractFrontmatter("---\na: 1\n---\nbody")).toBe("a: 1");
  });

  it("handles CRLF line endings and a BOM", () => {
    expect(extractFrontmatter("\uFEFF---\r\na: 1\r\n---\r\nbody")).toBe(
      "a: 1"
    );
  });

  it("returns null without frontmatter", () => {
    expect(extractFrontmatter("# Title\n\ntext")).toBeNull();
    expect(extractFrontmatter("text\n---\na: 1\n---")).toBeNull();
  });
});

describe("readTopLevelScalars", () => {
  const scalars = readTopLevelScalars(
    [
      'title: "Quoted: with colon"',
      "draft: true # still writing",
      "single: 'one'",
      "tags:",
      "  - nested",
      "series:",
      "  id: not-top-level",
    ].join("\n")
  );

  it("reads quoted and plain values and strips comments", () => {
    expect(scalars.get("title")).toBe("Quoted: with colon");
    expect(scalars.get("draft")).toBe("true");
    expect(scalars.get("single")).toBe("one");
  });

  it("ignores nested keys", () => {
    expect(scalars.get("tags")).toBe("");
    expect(scalars.has("id")).toBe(false);
  });
});

describe("hasExplicitOffset", () => {
  it.each([
    ["2026-01-10T09:00:00Z", true],
    ["2026-01-10T09:00:00.000z", true],
    ["2026-01-10T09:00:00+04:00", true],
    ["2026-01-10T09:00:00-0530", true],
    ["2026-01-10T09:00:00", false],
    ["2026-01-10", false],
  ])("%s → %s", (value, expected) => {
    expect(hasExplicitOffset(value)).toBe(expected);
  });
});

describe("parseFrontmatterDate", () => {
  it.each([
    ["2026-01-10T09:00:00Z", "2026-01-10T09:00:00.000Z"],
    ["2026-01-10T09:00:00.250Z", "2026-01-10T09:00:00.250Z"],
    ["2026-01-10T09:00:00+04:00", "2026-01-10T05:00:00.000Z"],
    ["2026-01-10 9:00:00 +4", "2026-01-10T05:00:00.000Z"],
    ["2026-01-10T09:00:00-0530", "2026-01-10T14:30:00.000Z"],
    ["2026-01-10T09:00", "2026-01-10T09:00:00.000Z"],
    ["2026-01-10", "2026-01-10T00:00:00.000Z"],
  ])("%s → %s", (value, iso) => {
    expect(parseFrontmatterDate(value)?.toISOString()).toBe(iso);
  });

  it("reads a value without an offset as UTC, like YAML, not local time", () => {
    expect(parseFrontmatterDate("2026-06-01T12:00:00")?.toISOString()).toBe(
      "2026-06-01T12:00:00.000Z"
    );
  });

  it.each(["", "tomorrow", "2026-13-45T99:00:00Z", "10/01/2026"])(
    "rejects %j",
    value => {
      expect(parseFrontmatterDate(value)).toBeNull();
    }
  );
});

describe("readScheduleFields", () => {
  it("reads draft and pubDatetime", () => {
    const fields = readScheduleFields(
      "---\ntitle: x\npubDatetime: 2026-01-10T09:00:00Z\ndraft: True\n---\n"
    );
    expect(fields?.draft).toBe(true);
    expect(fields?.pubDatetime?.toISOString()).toBe(
      "2026-01-10T09:00:00.000Z"
    );
  });

  it("defaults draft to false and tolerates a missing date", () => {
    expect(readScheduleFields("---\ntitle: x\n---\n")).toEqual({
      draft: false,
      pubDatetime: null,
    });
  });

  it("returns null without frontmatter", () => {
    expect(readScheduleFields("no frontmatter")).toBeNull();
  });
});
