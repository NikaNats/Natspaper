import { describe, expect, it } from "vitest";
import { remarkGuardCodeFences } from "../../../src/lib/remark-guard-code-fences.mjs";

/**
 * Regression (security-audit run-1): expressive-code fence handling was
 * quadratic/exponential-adjacent on contributor input (leading blank
 * lines via shift(), unbounded numeric-range expansion, collapse-range
 * triangular scans). The guard normalizes all three at mdast stage.
 */
function runGuard(codeNode: Record<string, unknown>) {
  const tree = { type: "root", children: [codeNode] };
  const transform = remarkGuardCodeFences();
  transform(tree);
  return codeNode;
}

describe("remarkGuardCodeFences", () => {
  it("trims leading blank lines from fence values", () => {
    const node = runGuard({
      type: "code",
      lang: "text",
      meta: null,
      value: "\n\n\nconst a = 1;",
    });
    expect(node.value).toBe("const a = 1;");
  });

  it("leaves well-formed fences untouched", () => {
    const node = runGuard({
      type: "code",
      lang: "csharp",
      meta: 'title="x.cs" ins={6, 9, 13, 23-25}',
      value: "line1\nline2\nline3\nline4\nline5\nline6\nline7\nline8\nline9\nline10\nline11\nline12\nline13\nline14\nline15\nline16\nline17\nline18\nline19\nline20\nline21\nline22\nline23\nline24\nline25",
    });
    expect(node.meta).toBe('title="x.cs" ins={6,9,13,23-25}');
    expect(String(node.value).startsWith("line1")).toBe(true);
  });

  it("clamps numeric ranges to the block line count", () => {
    const node = runGuard({
      type: "code",
      lang: "js",
      meta: "{1-999999999}",
      value: "a\nb\nc",
    });
    expect(node.meta).toBe("{1-3}");
  });

  it("drops ranges starting beyond the block and budgets expansion", () => {
    const node = runGuard({
      type: "code",
      lang: "js",
      meta: "collapse={1-2,500-600}",
      value: "a\nb\nc",
    });
    expect(node.meta).toBe("collapse={1-2}");
  });

  it("caps collapse range cardinality per group", () => {
    const ranges = Array.from({ length: 3000 }, (_, i) => `${i + 1}-${i + 1}`).join(
      ","
    );
    const value = Array.from({ length: 3000 }, () => "x").join("\n");
    const node = runGuard({
      type: "code",
      lang: "js",
      meta: `collapse={${ranges}}`,
      value,
    });
    const cleaned = String(node.meta).replace(/^collapse=\{/, "").replace(/\}$/, "");
    expect(cleaned.split(",").length).toBeLessThanOrEqual(2000);
  });

  it("leaves meta without brace groups untouched", () => {
    const plain = runGuard({
      type: "code",
      lang: "js",
      meta: 'title="plain name"',
      value: "a\nb",
    });
    expect(plain.meta).toBe('title="plain name"');
  });
});
