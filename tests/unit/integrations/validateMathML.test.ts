import { describe, expect, it } from "vitest";
import { collectMathTagNames } from "../../../src/integrations/validateMathML";

/**
 * Regression (security-audit run-1): the lazy-regex implementation
 * rescanned to EOF for every unclosed "<math" start (quadratic on
 * raw-text payloads like <style><math>…</style> with no </math>).
 * The linear scan must return identical tag names for well-formed
 * blocks and terminate promptly on unclosed fragments.
 */
describe("collectMathTagNames", () => {
  it("collects tag names from well-formed blocks", () => {
    const html =
      "<p>x</p><math><mrow><mi>y</mi><mo>+</mo><mn>1</mn></mrow></math><math><mi>z</mi></math>";
    // Open and close tags both contribute (matchAll over the block slice).
    expect(collectMathTagNames(html)).toEqual([
      "math", // <math>
      "mrow", // <mrow>
      "mi", // <mi>
      "mi", // </mi>
      "mo", // <mo>
      "mo", // </mo>
      "mn", // <mn>
      "mn", // </mn>
      "mrow", // </mrow>
      "math", // </math>
      "math", // <math>
      "mi", // <mi>
      "mi", // </mi>
      "math", // </math>
    ]);
  });

  it("returns empty for unclosed fragments without rescanning forever", () => {
    const html = `<style>${"<math>".repeat(4000)}</style><p>no math here</p>`;
    expect(collectMathTagNames(html)).toEqual([]);
  });

  it("stops at the first unclosed start after complete blocks", () => {
    const html = "<math><mi>a</mi></math>" + "<math>".repeat(4000);
    expect(collectMathTagNames(html)).toEqual(["math", "mi", "mi", "math"]);
  });

  it("matches case-insensitively like the previous regex", () => {
    expect(collectMathTagNames("<MATH><MI>x</MI></MATH>")).toEqual([
      "math",
      "mi",
      "mi",
      "math",
    ]);
  });
});
