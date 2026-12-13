#!/usr/bin/env node
/**
 * DTCG 2025.10 Design Tokens Compiler for Natspaper
 *
 * Converts tokens/design-tokens.tokens.json into the CSS custom properties
 * consumed by src/styles/global.css (the @theme inline mapping turns them
 * into Tailwind utilities).
 *
 * Implements:
 * - DTCG alias resolution ({group.token} references) with cycle detection
 * - Composite type serialization (dimension, color, shadow, fontFamily)
 * - Deterministic output; the semantic variable-name contract is explicit
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentFile = path.resolve(fileURLToPath(import.meta.url));
const rootDir = path.resolve(path.dirname(currentFile), "..");
const tokenFilePath = path.join(rootDir, "tokens", "design-tokens.tokens.json");
const outputCssPath = path.join(
  rootDir,
  "src",
  "styles",
  "tokens.generated.css"
);

/**
 * Semantic tokens -> the exact CSS custom property names the stylesheet
 * contract consumes. Registering every semantic token here keeps the
 * generated output aligned with the existing variables (--foreground,
 * --code-bg, --accent, ...) instead of leaking DTCG group names into the
 * cascade, and makes adding a token a deliberate, reviewed act.
 */
const SEMANTIC_VAR_NAMES = {
  "surface.background": "--background",
  "surface.muted": "--muted",
  "surface.border": "--border",
  "surface.codeBg": "--code-bg",
  "text.primary": "--foreground",
  "text.secondary": "--text-secondary",
  "accent.default": "--accent",
  "accent.foreground": "--accent-foreground",
};

/**
 * Token values are interpolated into a shipped stylesheet. Anything that
 * is not a finite number where a number belongs (or a grammar-shaped hex /
 * allowlisted unit) is a compile error, never emitted CSS — a crafted
 * token value must not be able to terminate a declaration with `;`/`}`
 * and inject arbitrary rules (security-audit run-1 measured this reaching
 * the built CSS bundle end-to-end).
 */
function assertFiniteNumber(value, context) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(
      `[DTCG 2025.10] Token ${context} must be a finite number, got: ${JSON.stringify(value)}`
    );
  }
  return value;
}

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const ALLOWED_CSS_UNITS = new Set([
  "px", "rem", "em", "%", "vw", "vh", "svw", "svh", "dvw", "dvh",
  "vmin", "vmax", "ch", "ex", "cm", "mm", "in", "pt", "pc",
  "s", "ms", "deg", "rad", "grad", "turn", "fr",
]);

/** `[r, g, b]` 0-1 components (+ optional alpha) -> legacy rgb()/rgba(). */
function srgbComponentsToCss(val) {
  const [r, g, b] = val.components.map(c =>
    Math.round(assertFiniteNumber(c, "sRGB component") * 255)
  );
  const alpha = val.alpha ?? 1;
  assertFiniteNumber(alpha, "sRGB alpha");
  return alpha < 1
    ? `rgba(${r}, ${g}, ${b}, ${alpha})`
    : `rgb(${r}, ${g}, ${b})`;
}

/**
 * Serialize a DTCG color value to CSS Color Module Level 5 notation.
 * OKLCH tokens (computed byte-exact from the original sRGB hexes, origin
 * kept in each token's $extensions) serialize natively; the sRGB hex form
 * remains supported for legacy tokens.
 */
function colorToCss(val) {
  if (!val || typeof val !== "object") return val;

  if (val.colorSpace === "oklch" && Array.isArray(val.components)) {
    const [l, c, h] = val.components.map((v, i) =>
      assertFiniteNumber(v, `oklch component ${i}`)
    );
    let alpha = "";
    if (val.alpha !== undefined) {
      assertFiniteNumber(val.alpha, "oklch alpha");
      if (val.alpha < 1) alpha = ` / ${val.alpha}`;
    }
    return `oklch(${l} ${c} ${h}${alpha})`;
  }
  if ("hex" in val) {
    if (typeof val.hex !== "string" || !HEX_COLOR_RE.test(val.hex)) {
      throw new Error(
        `[DTCG 2025.10] Invalid hex color token value: ${JSON.stringify(val.hex)}`
      );
    }
    return val.hex;
  }
  if ("components" in val) return srgbComponentsToCss(val);
  return val;
}

const dimensionToCss = d => {
  assertFiniteNumber(d.value, "dimension value");
  if (!ALLOWED_CSS_UNITS.has(d.unit)) {
    throw new Error(
      `[DTCG 2025.10] Invalid CSS unit in dimension token: ${JSON.stringify(d.unit)}`
    );
  }
  return `${d.value}${d.unit}`;
};

/** DTCG shadow composite type. */
function shadowToCss(val) {
  const spread = val.spread ? dimensionToCss(val.spread) : "0px";
  const inset = val.inset ? "inset " : "";
  const parts = [
    dimensionToCss(val.offsetX),
    dimensionToCss(val.offsetY),
    dimensionToCss(val.blur),
    spread,
    colorToCss(val.color),
  ];
  return inset + parts.join(" ");
}

/** Serialize a non-alias object `$value` (dimension, color or shadow). */
function objectValueToCss(val) {
  if ("value" in val && "unit" in val) return dimensionToCss(val);
  if ("hex" in val || "components" in val) return colorToCss(val);
  if ("blur" in val && "offsetX" in val && "offsetY" in val) {
    return shadowToCss(val);
  }
  return val;
}

export function compileTokens(sourceJson) {
  const root =
    typeof sourceJson === "string" ? JSON.parse(sourceJson) : sourceJson;

  function resolveAlias(ref, visited) {
    if (typeof ref !== "string" || !ref.startsWith("{") || !ref.endsWith("}")) {
      return ref;
    }

    if (visited.has(ref)) {
      throw new Error(
        `[DTCG 2025.10] Circular reference detected: ${Array.from(visited).join(" -> ")} -> ${ref}`
      );
    }
    visited.add(ref);

    let current = root;
    for (const part of ref.slice(1, -1).split(".")) {
      if (current && typeof current === "object" && part in current) {
        current = current[part];
      } else {
        throw new Error(`[DTCG 2025.10] Unresolvable token reference: ${ref}`);
      }
    }

    if (current && typeof current === "object" && "$value" in current) {
      return resolveValue(current, visited);
    }
    throw new Error(`[DTCG 2025.10] Reference target is not a token: ${ref}`);
  }

  function resolveValue(node, visited = new Set()) {
    const val = node.$value;

    if (typeof val === "string" && val.startsWith("{")) {
      return resolveAlias(val, visited);
    }

    if (Array.isArray(val)) {
      // DTCG fontFamily: quote multi-word family names, escaping embedded
      // backslashes/quotes so an entry cannot break out of its CSS string.
      return val
        .map(f => {
          const name = String(f);
          const escaped = name.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
          return name.includes(" ") || /["\\]/.test(name)
            ? `"${escaped}"`
            : escaped;
        })
        .join(", ");
    }

    if (val && typeof val === "object") {
      return objectValueToCss(val);
    }

    if (typeof val === "number") {
      return assertFiniteNumber(val, "scalar value");
    }
    if (typeof val === "string" && /[;{}<>\n\r]/.test(val)) {
      throw new Error(
        `[DTCG 2025.10] Unsafe token value containing CSS terminators: ${JSON.stringify(val)}`
      );
    }

    return val;
  }

  function emitTheme(theme) {
    const lines = [];
    const groups = root.semantic?.[theme] ?? {};
    for (const [group, tokens] of Object.entries(groups)) {
      for (const [name, token] of Object.entries(tokens)) {
        // Reserved $-prefixed properties ($type, $description, ...) are group
        // metadata, not tokens — the DTCG schema reserves all "$" names.
        if (name.startsWith("$")) continue;
        const varName = SEMANTIC_VAR_NAMES[`${group}.${name}`];
        if (!varName) {
          throw new Error(
            `[DTCG 2025.10] Unmapped semantic token "${group}.${name}": register its CSS variable in SEMANTIC_VAR_NAMES in scripts/build-tokens.js`
          );
        }
        const cssValue = String(resolveValue(token));
        // Choke-point guard: no serialized value may terminate its own
        // declaration or the enclosing block, whatever shape produced it.
        if (/[;{}<>\n\r]/.test(cssValue)) {
          throw new Error(
            `[DTCG 2025.10] Unsafe token value for "${group}.${name}": ${JSON.stringify(cssValue)}`
          );
        }
        lines.push(`  ${varName}: ${cssValue};`);
      }
    }
    return lines;
  }

  const lightVars = emitTheme("light");
  const darkVars = emitTheme("dark");

  return `/* Auto-generated by scripts/build-tokens.js from tokens/design-tokens.tokens.json (DTCG 2025.10). DO NOT EDIT. */

:root {
${lightVars.join("\n")}
}

html[data-theme="dark"] {
${darkVars.join("\n")}
}

/* No-JS fallback: ThemeManager's inline script always sets data-theme, so
   this only matches when JavaScript is disabled or blocked. It keeps the
   dark palette in sync with the tokens instead of a hand-copied <noscript>. */
@media (prefers-color-scheme: dark) {
  html:not([data-theme]) {
${darkVars.map(line => `  ${line}`).join("\n")}
  }
}
`;
}

// CLI execution (skipped when imported by tests)
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === currentFile
) {
  try {
    const rawTokens = fs.readFileSync(tokenFilePath, "utf8");
    const outputCss = compileTokens(rawTokens);
    fs.writeFileSync(outputCssPath, outputCss, "utf8");
    console.log(
      "✅ [DTCG 2025.10] Compiled design tokens -> src/styles/tokens.generated.css"
    );
  } catch (err) {
    console.error("❌ [DTCG 2025.10] Compilation failed:", err.message);
    process.exit(1);
  }
}
