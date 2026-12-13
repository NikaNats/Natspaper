/**
 * Guard contributor code fences before Expressive Code processes them.
 *
 * security-audit run-1 measured three build-time amplification shapes in
 * the installed expressive-code 0.44.4 pipeline, all reachable from one
 * small fork-PR MDX fence:
 *  - leading blank lines: the block constructor trims them with
 *    Array.shift() in a loop (Theta(B^2) moves; ~4.4s at B=100k lines)
 *  - text-marker ranges {1-999999999}: parse-numeric-range materializes
 *    every integer in the range before any line-bound check
 *  - collapse ranges: parseSections compares each range against every
 *    accepted section (Theta(S^2) comparisons)
 *
 * This remark plugin runs on mdast, strictly before rehype/expressive-code,
 * and neutralizes all three while preserving semantics for well-formed
 * fences: leading blank lines are trimmed (the constructor trims them
 * anyway), numeric meta ranges are clamped to the block's actual line
 * count (annotations outside the block are no-ops downstream), range
 * counts and total expanded elements are budgeted.
 */

const MAX_RANGES_PER_GROUP = 2000;
const MAX_EXPANDED_ELEMENTS = 100000;

function sanitizeBraceGroup(inner, lineCount, budget) {
  // Only pure numeric range lists are rewritten; anything else (flags,
  // words) passes through untouched.
  if (!/^[\d\s,\-]+$/.test(inner)) return inner;
  const out = [];
  for (const rawItem of inner.split(",")) {
    const item = rawItem.trim();
    if (!item) continue;
    const m = /^(\d+)(?:-(\d+))?$/.exec(item);
    if (!m) {
      out.push(item);
      continue;
    }
    if (out.length >= MAX_RANGES_PER_GROUP) break;
    const isRange = m[2] !== undefined;
    const start = Number(m[1]);
    if (start < 1 || start > lineCount) continue;
    let end = isRange ? Math.min(Number(m[2]), lineCount) : start;
    if (end < start) end = start;
    const expanded = end - start + 1;
    if (expanded > budget.remaining) {
      if (budget.remaining <= 0) break;
      end = start + budget.remaining - 1;
    }
    budget.remaining -= end - start + 1;
    out.push(isRange ? `${start}-${end}` : String(start));
  }
  return out.join(",");
}

function sanitizeMeta(meta, lineCount) {
  const budget = { remaining: MAX_EXPANDED_ELEMENTS };
  return meta.replace(/\{([^{}]*)\}/g, (whole, inner) => {
    const cleaned = sanitizeBraceGroup(inner, lineCount, budget);
    return cleaned === inner ? whole : `{${cleaned}}`;
  });
}

function guardCodeNode(node) {
  if (typeof node.value === "string") {
    // Drop leading blank lines (also collapses \r\n runs). Trailing
    // blanks are linear-time downstream (pop), so they are left alone.
    node.value = node.value.replace(/^(\r?\n)+/, "");
  }
  if (typeof node.meta === "string" && node.meta.includes("{")) {
    const lineCount =
      typeof node.value === "string" && node.value.length > 0
        ? node.value.split("\n").length
        : 1;
    node.meta = sanitizeMeta(node.meta, lineCount);
  }
}

function walk(node) {
  if (!node || typeof node !== "object") return;
  if (node.type === "code") guardCodeNode(node);
  if (Array.isArray(node.children)) {
    for (const child of node.children) walk(child);
  }
}

export function remarkGuardCodeFences() {
  return tree => {
    walk(tree);
  };
}
