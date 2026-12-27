/**
 * Unit Tests for Reading Time Calculator
 *
 * Tests cover:
 * - countWords() / toReadableText(): what counts as a word (Markdown noise,
 *   URLs, code, LaTeX, scripts other than Latin)
 * - calculateReadingTime() with various content lengths
 * - formatReadingTime() for display formatting
 * - getReadingTimeDisplay() convenience function
 * - calculateReadingTimeFromWords() for word count input
 *
 * @module tests/unit/post/readingTime.test
 */

import { describe, it, expect, vi } from "vitest";

// Mock the FEATURES config before importing the module
vi.mock("@/config", () => ({
  FEATURES: {
    readingTimeWPM: 200,
  },
}));

// Import after mock is set up
import {
  calculateReadingTime,
  countWords,
  toReadableText,
  formatReadingTime,
  getReadingTimeDisplay,
  calculateReadingTimeFromWords,
  type ReadingTimeResult,
} from "@/utils/post/readingTime";

describe("Reading Time Calculator", () => {
  describe("calculateReadingTime()", () => {
    describe("Basic word counting", () => {
      it("should count words correctly", () => {
        const content = "This sentence has exactly six words.";
        const result = calculateReadingTime(content);
        // 6 words at 200 WPM = 0.03 min, rounded up to 1
        expect(result.words).toBe(6);
        expect(result.minutes).toBe(1);
      });

      it("should switch minutes exactly at the WPM boundary", () => {
        const words = (n: number) => new Array(n).fill("word").join(" ");
        expect(calculateReadingTime(words(200)).minutes).toBe(1);
        expect(calculateReadingTime(words(201)).minutes).toBe(2);
        expect(calculateReadingTime(words(400)).minutes).toBe(2);
        expect(calculateReadingTime(words(401)).minutes).toBe(3);
      });

      it("should return minimum 1 minute for short content", () => {
        const content = "Hello world";
        const result = calculateReadingTime(content);
        expect(result.minutes).toBe(1);
        expect(result.displayText).toBe("1 min read");
      });

      it("should calculate correct time for longer content", () => {
        // 400 words at 200 WPM = 2 minutes
        const words = new Array(400).fill("word").join(" ");
        const result = calculateReadingTime(words);
        expect(result.words).toBe(400);
        expect(result.minutes).toBe(2);
        expect(result.displayText).toBe("2 min read");
      });

      it("should round up to next minute", () => {
        // 250 words at 200 WPM = 1.25 min, rounds up to 2
        const words = new Array(250).fill("word").join(" ");
        const result = calculateReadingTime(words);
        expect(result.minutes).toBe(2);
      });
    });

    describe("Edge cases", () => {
      it("should handle empty string", () => {
        const result = calculateReadingTime("");
        expect(result.words).toBe(0);
        expect(result.minutes).toBe(1);
        expect(result.displayText).toBe("1 min read");
      });

      it("should handle null/undefined gracefully", () => {
        // TypeScript would catch this, but test runtime behavior
        const result = calculateReadingTime(null as unknown as string);
        expect(result.minutes).toBe(1);
        expect(result.words).toBe(0);
      });

      // Regression: wpm 0/NaN produced "∞ min read" / "NaN min read".
      it.each([0, -5, NaN, Infinity])(
        "should fall back to the default rate for unusable WPM %s",
        wpm => {
          const result = calculateReadingTime(
            new Array(400).fill("word").join(" "),
            wpm
          );
          expect(result.minutes).toBe(2);
          expect(result.displayText).toBe("2 min read");
        }
      );

      it("should handle whitespace-only content", () => {
        const result = calculateReadingTime("   \n\t   ");
        expect(result.words).toBe(0);
        expect(result.minutes).toBe(1);
      });

      it.each([
        ["multiple spaces between words", "word1    word2     word3", 3],
        ["newlines and tabs", "word1\nword2\tword3\n\nword4", 4],
        ["leading/trailing whitespace", "   hello world   ", 2],
      ])("should handle %s", (_name, content, words) => {
        expect(calculateReadingTime(content).words).toBe(words);
      });
    });

    describe("Custom WPM", () => {
      it("should use custom words per minute", () => {
        // 100 words at 100 WPM = 1 minute
        const words = new Array(100).fill("word").join(" ");
        const result = calculateReadingTime(words, 100);
        expect(result.minutes).toBe(1);
      });

      it("should calculate faster reading speed", () => {
        // 400 words at 400 WPM = 1 minute
        const words = new Array(400).fill("word").join(" ");
        const result = calculateReadingTime(words, 400);
        expect(result.minutes).toBe(1);
      });

      it("should calculate slower reading speed", () => {
        // 200 words at 100 WPM = 2 minutes
        const words = new Array(200).fill("word").join(" ");
        const result = calculateReadingTime(words, 100);
        expect(result.minutes).toBe(2);
      });
    });

    describe("Content types", () => {
      it("should count only the prose of markdown, not its syntax", () => {
        const markdown = [
          "# Heading",
          "",
          "This is a **bold** paragraph with [a link](https://example.com).",
          "",
          "- List item one",
          "> Quoted line",
        ].join("\n");
        // Heading(1) + This is a bold paragraph with a link(8)
        // + List item one(3) + Quoted line(2)
        expect(calculateReadingTime(markdown).words).toBe(14);
      });

      it("should strip HTML tags", () => {
        const html =
          "<p>This is <strong>HTML</strong> content with <a href='#'>links</a>.</p>";
        expect(calculateReadingTime(html).words).toBe(6);
      });

      it("should count Georgian words", () => {
        expect(calculateReadingTime("გამარჯობა, ლამაზო მსოფლიო!").words).toBe(3);
      });

      it("should segment scripts written without spaces", () => {
        // "Hello world" in Chinese is two words, not one space-free token.
        expect(countWords("你好世界", "en")).toBeGreaterThanOrEqual(2);
      });

      it("should not count emoji or punctuation as words", () => {
        expect(calculateReadingTime("Hello 👋 World 🌍 — Test 🧪 !").words).toBe(
          3
        );
      });
    });

    describe("countWords() / toReadableText()", () => {
      it("returns 0 for empty or non-string input", () => {
        expect(countWords("")).toBe(0);
        expect(countWords(undefined as unknown as string)).toBe(0);
      });

      it("drops image references entirely", () => {
        expect(
          countWords("Before ![A long descriptive alt text](./img.png) after")
        ).toBe(2);
      });

      it("keeps link text but drops the URL", () => {
        expect(
          countWords("Read [the Raft paper](https://raft.github.io/raft.pdf)")
        ).toBe(4);
      });

      it("drops bare URLs and reference definitions", () => {
        expect(
          countWords(
            "See https://example.com/a/very/long/path?with=query now\n\n[ref]: https://example.com"
          )
        ).toBe(2);
      });

      it("keeps code but not the fence lines or their meta", () => {
        const md = [
          "Intro text.",
          '```ts title="example.ts" {1-3}',
          "const total = await sum(items);",
          "```",
        ].join("\n");
        expect(toReadableText(md)).not.toContain("title");
        // Intro text (2) + const total await sum items (5)
        expect(countWords(md)).toBe(7);
      });

      it("drops LaTeX source, display and inline", () => {
        const md =
          "Euler wrote $e^{i\\pi} + 1 = 0$ once.\n\n$$\n\\int_0^1 x^2 \\, dx\n$$\nDone.";
        // Euler wrote once Done
        expect(countWords(md)).toBe(4);
      });

      it("does not mistake prices for inline math", () => {
        expect(countWords("It costs $5 and $10 total")).toBe(6);
      });

      it("drops HTML comments", () => {
        expect(countWords("Visible <!-- hidden draft note --> text")).toBe(2);
      });

      it("agrees between calculateReadingTime and countWords", () => {
        const md = "Some **markdown** with [links](https://x.y) and `code`.";
        expect(calculateReadingTime(md).words).toBe(countWords(md));
      });
    });

    describe("Display text formatting", () => {
      it("should format singular minute correctly", () => {
        const content = "short";
        const result = calculateReadingTime(content);
        expect(result.displayText).toBe("1 min read");
      });

      it("should format plural minutes correctly", () => {
        const words = new Array(600).fill("word").join(" ");
        const result = calculateReadingTime(words);
        expect(result.displayText).toBe("3 min read");
      });
    });
  });

  describe("formatReadingTime()", () => {
    it("should format result with word count", () => {
      const result: ReadingTimeResult = {
        minutes: 5,
        words: 1000,
        displayText: "5 min read",
      };
      const formatted = formatReadingTime(result);
      expect(formatted).toBe("5 min read • 1,000 words");
    });

    it("should format large word counts with locale separators", () => {
      const result: ReadingTimeResult = {
        minutes: 50,
        words: 10000,
        displayText: "50 min read",
      };
      const formatted = formatReadingTime(result);
      expect(formatted).toBe("50 min read • 10,000 words");
    });

    it("should handle zero words", () => {
      const result: ReadingTimeResult = {
        minutes: 1,
        words: 0,
        displayText: "1 min read",
      };
      const formatted = formatReadingTime(result);
      expect(formatted).toBe("1 min read • 0 words");
    });
  });

  describe("getReadingTimeDisplay()", () => {
    it("should return full format with word count by default", () => {
      const words = new Array(500).fill("word").join(" ");
      const result = getReadingTimeDisplay(words);
      expect(result).toMatch(/min read/);
      expect(result).toMatch(/words/);
      expect(result).toMatch(/•/);
    });

    it("should return simple format without word count", () => {
      const words = new Array(500).fill("word").join(" ");
      const result = getReadingTimeDisplay(words, false);
      expect(result).toMatch(/min read/);
      expect(result).not.toMatch(/words/);
      expect(result).not.toMatch(/•/);
    });

    it("should handle empty content", () => {
      const result = getReadingTimeDisplay("");
      expect(result).toMatch(/1 min read/);
    });
  });

  describe("calculateReadingTimeFromWords()", () => {
    describe("Basic calculations", () => {
      it("should calculate from word count", () => {
        const result = calculateReadingTimeFromWords(400);
        expect(result.words).toBe(400);
        expect(result.minutes).toBe(2);
        expect(result.displayText).toBe("2 min read");
      });

      it("should return minimum 1 minute", () => {
        const result = calculateReadingTimeFromWords(50);
        expect(result.minutes).toBe(1);
      });

      it("should round up correctly", () => {
        // 250 words at 200 WPM = 1.25 min, rounds to 2
        const result = calculateReadingTimeFromWords(250);
        expect(result.minutes).toBe(2);
      });
    });

    describe("Edge cases", () => {
      it("should handle zero words", () => {
        const result = calculateReadingTimeFromWords(0);
        expect(result.words).toBe(0);
        expect(result.minutes).toBe(1);
      });

      it("should handle negative words", () => {
        const result = calculateReadingTimeFromWords(-100);
        expect(result.minutes).toBe(1);
        expect(result.words).toBe(0);
      });

      // Regression: NaN/Infinity word counts propagated into the label.
      it.each([NaN, Infinity, -Infinity])(
        "should handle non-finite word count %s",
        count => {
          const result = calculateReadingTimeFromWords(count);
          expect(result.minutes).toBe(1);
          expect(result.words).toBe(0);
          expect(result.displayText).toBe("1 min read");
        }
      );
    });

    describe("Custom WPM", () => {
      it("should use custom reading speed", () => {
        // 100 words at 100 WPM = 1 minute
        const result = calculateReadingTimeFromWords(100, 100);
        expect(result.minutes).toBe(1);
      });

      it("should calculate with fast reading speed", () => {
        // 500 words at 500 WPM = 1 minute
        const result = calculateReadingTimeFromWords(500, 500);
        expect(result.minutes).toBe(1);
      });
    });

    describe("Display text", () => {
      it("should format singular minute", () => {
        const result = calculateReadingTimeFromWords(100);
        expect(result.displayText).toBe("1 min read");
      });

      it("should format plural minutes", () => {
        const result = calculateReadingTimeFromWords(1000);
        expect(result.displayText).toBe("5 min read");
      });
    });
  });

  describe("Integration scenarios", () => {
    it("should produce consistent results for same content", () => {
      const content = "This is a consistent test with multiple words.";
      const result1 = calculateReadingTime(content);
      const result2 = calculateReadingTime(content);
      expect(result1).toEqual(result2);
    });

    it("should handle real blog post content", () => {
      const blogPost = `
# Introduction to TypeScript

TypeScript is a strongly typed programming language that builds on JavaScript, 
giving you better tooling at any scale.

## Why TypeScript?

TypeScript adds additional syntax to JavaScript to support a tighter integration 
with your editor. Catch errors early in your editor.

### Key Benefits

1. **Type Safety**: Catch errors at compile time
2. **Better IDE Support**: Autocompletion and refactoring
3. **Self-documenting Code**: Types serve as documentation

## Getting Started

To get started with TypeScript, you can install it via npm:

\`\`\`bash
npm install -g typescript
\`\`\`

Then create a simple \`hello.ts\` file and compile it.
      `.trim();

      const result = calculateReadingTime(blogPost);
      expect(result.words).toBe(94);
      expect(result.minutes).toBe(1);
      expect(result.displayText).toBe("1 min read");
    });
  });

  describe("localization", () => {
    it("defaults to English when no locale is given", () => {
      expect(calculateReadingTime("one two three").displayText).toBe(
        "1 min read"
      );
    });

    it("renders Georgian labels and number formatting for ka", () => {
      const result = calculateReadingTimeFromWords(1234, 200, "ka");
      expect(result.displayText).toBe("7 წთ კითხვა");
      expect(formatReadingTime(result, "ka")).toMatch(
        /^7 წთ კითხვა • 1\s?234 სიტყვა$/u
      );
    });

    it("getReadingTimeDisplay passes the locale through", () => {
      expect(getReadingTimeDisplay("word ".repeat(10), false, "ka")).toBe(
        "1 წთ კითხვა"
      );
      expect(getReadingTimeDisplay("word ".repeat(10), true, "ka")).toBe(
        "1 წთ კითხვა • 10 სიტყვა"
      );
    });
  });
});
