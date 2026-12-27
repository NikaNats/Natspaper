import { describe, it, expect } from "vitest";
import {
  validateContent,
  type ContentFile,
} from "@/utils/content/validateContent";

const VALID_FM = [
  "title: A valid post",
  "pubDatetime: 2026-01-10T09:00:00+04:00",
  "description: Long enough description",
  "tags:",
  "  - test",
];

function file(path: string, lines: string[] = VALID_FM): ContentFile {
  return { path, source: `---\n${lines.join("\n")}\n---\n\nBody text.\n` };
}

const messages = (files: ContentFile[]) =>
  validateContent(files).map(issue => `${issue.path}: ${issue.message}`);

describe("validateContent", () => {
  it("accepts well-formed posts in every locale", () => {
    expect(messages([file("en/a-post.md"), file("ka/a-post.md")])).toEqual(
      []
    );
  });

  describe("file layout", () => {
    it("rejects an unknown locale folder", () => {
      expect(messages([file("fr/a-post.md")])[0]).toMatch(/locale folder/);
    });

    it("rejects a post outside any locale folder", () => {
      expect(messages([file("a-post.md")]).join()).toMatch(/locale folder/);
    });

    it.each(["My-Post.md", "my_post.md", "my post.md", "-post.md"])(
      "rejects the file name %j",
      name => {
        expect(messages([file(`en/${name}`)])[0]).toMatch(/slug/);
      }
    );
  });

  describe("frontmatter", () => {
    it("requires a frontmatter block", () => {
      expect(
        messages([{ path: "en/a.md", source: "# No frontmatter" }])
      ).toEqual(["en/a.md: Missing frontmatter block (--- ... ---) at the top of the file."]);
    });

    it("reports invalid YAML", () => {
      expect(messages([file("en/a.md", ["title: [unclosed"])])[0]).toMatch(
        /not valid YAML/
      );
    });

    it("requires a mapping", () => {
      expect(messages([file("en/a.md", ["- just", "- a list"])])[0]).toMatch(
        /mapping/
      );
    });
  });

  describe("summary", () => {
    const withSummary = (locale: string, length: number) =>
      messages([
        file(`${locale}/a-post.md`, [
          ...VALID_FM,
          `summary: ${"ა".repeat(length)}`,
        ]),
      ]);

    it("holds Georgian summaries to 70 characters", () => {
      expect(withSummary("ka", 70)).toEqual([]);
      expect(withSummary("ka", 71)[0]).toMatch(/at most 70/);
    });

    it("leaves other locales to the schema limit", () => {
      expect(withSummary("en", 85)).toEqual([]);
    });
  });

  describe("timestamps", () => {
    it("requires an explicit UTC offset on pubDatetime", () => {
      const lines = VALID_FM.map(line =>
        line.startsWith("pubDatetime")
          ? "pubDatetime: 2026-01-10T09:00:00"
          : line
      );
      expect(messages([file("en/a.md", lines)])).toEqual([
        'en/a.md: pubDatetime "2026-01-10T09:00:00" has no UTC offset and would be read as UTC. Write it as "2026-01-10T09:00:00Z" or with the local offset, e.g. "2026-01-10T09:00:00+04:00".',
      ]);
    });

    it("checks modDatetime too", () => {
      const result = messages([
        file("en/a.md", [...VALID_FM, "modDatetime: 2026-02-01"]),
      ]);
      expect(result.join()).toMatch(/modDatetime .* no UTC offset/);
    });

    it("rejects an unparseable timestamp", () => {
      const result = messages([
        file("en/a.md", [...VALID_FM, "modDatetime: next week"]),
      ]);
      expect(result.join()).toMatch(/modDatetime is not a valid timestamp/);
    });

    it("allows a null modDatetime", () => {
      expect(
        messages([file("en/a.md", [...VALID_FM, "modDatetime: null"])])
      ).toEqual([]);
    });
  });

  describe("scheduler compatibility", () => {
    it("flags a draft flag the quick reader cannot see", () => {
      // A flow mapping hides `draft` from the line-based reader.
      const lines = ["{title: x, pubDatetime: 2026-01-10T09:00:00Z, draft: true}"];
      expect(messages([file("en/a.md", lines)]).join()).toMatch(
        /scheduled-publish job could not read/
      );
    });

    it("flags a multi-line pubDatetime", () => {
      const lines = VALID_FM.map(line =>
        line.startsWith("pubDatetime")
          ? "pubDatetime: >-\n  2026-01-10T09:00:00Z"
          : line
      );
      expect(messages([file("en/a.md", lines)]).join()).toMatch(
        /scheduled-publish job could not read/
      );
    });
  });

  describe("series", () => {
    const series = (id: string, order: number, title: string) => [
      ...VALID_FM,
      "series:",
      `  id: ${id}`,
      `  order: ${order}`,
      `  title: ${title}`,
    ];

    it("accepts distinct parts of one series", () => {
      expect(
        messages([
          file("en/part-1.md", series("sd", 1, "System Design")),
          file("en/part-2.md", series("sd", 2, "System Design")),
        ])
      ).toEqual([]);
    });

    it("rejects two posts claiming the same part", () => {
      expect(
        messages([
          file("en/part-1.md", series("sd", 1, "System Design")),
          file("en/part-one.md", series("sd", 1, "System Design")),
        ])
      ).toEqual([
        'en/part-one.md: Series "sd" already has part 1 in en/part-1.md.',
      ]);
    });

    it("rejects inconsistent series titles within a locale", () => {
      expect(
        messages([
          file("en/part-1.md", series("sd", 1, "System Design")),
          file("en/part-2.md", series("sd", 2, "Systems Design")),
        ])[0]
      ).toMatch(/titled "Systems Design" here but "System Design"/);
    });

    it("lets each locale title the series in its own language", () => {
      expect(
        messages([
          file("en/part-1.md", series("sd", 1, "System Design")),
          file("ka/part-1.md", series("sd", 1, "სისტემური დიზაინი")),
        ])
      ).toEqual([]);
    });

    it("rejects a translation placed at a different part", () => {
      expect(
        messages([
          file("en/part-1.md", series("sd", 1, "System Design")),
          file("ka/part-1.md", series("sd", 2, "სისტემური დიზაინი")),
        ])
      ).toEqual(["ka/part-1.md: Series id/order differs from en/part-1.md."]);
    });
  });

  it("allows a draft translation of a published post", () => {
    expect(
      messages([
        file("en/a-post.md"),
        file("ka/a-post.md", [...VALID_FM, "draft: true"]),
      ])
    ).toEqual([]);
  });
});
