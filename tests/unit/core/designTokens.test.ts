// tests/unit/core/designTokens.test.ts
// Regression tests for the DTCG 2025.10 design-token pipeline: file
// conformance, alias resolution, cycle detection, and the generated CSS
// variable contract consumed by @theme inline in global.css.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compileTokens } from "../../../scripts/build-tokens.js";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../.."
);
const TOKENS_PATH = path.join(ROOT, "tokens", "design-tokens.tokens.json");

describe("DTCG 2025.10 Design Tokens Format Specification", () => {
  it("conforms to the DTCG JSON file structure", () => {
    const rawContent = fs.readFileSync(TOKENS_PATH, "utf8");
    const json = JSON.parse(rawContent);

    expect(json.$schema).toContain(
      "https://www.designtokens.org/schemas/2025.10/format.json"
    );
    expect(json.primitive).toBeDefined();
    expect(json.semantic).toBeDefined();
    expect(json.semantic.light).toBeDefined();
    expect(json.semantic.dark).toBeDefined();
  });

  it("resolves alias references cleanly without circular dependencies", () => {
    const rawContent = fs.readFileSync(TOKENS_PATH, "utf8");
    const compiledCss = compileTokens(rawContent);

    // Dual-gate tokens: opaque semantic surfaces (WCAG 2.2 AA + APCA).
    expect(compiledCss).toContain("--background: oklch(0.985 0.004 85);");
    expect(compiledCss).toContain("--accent: oklch(0.5 0.17 258);");
    expect(compiledCss).toContain("--border: oklch(0.85 0.01 85);");

    // Dark mode semantic tokens (near-black OLED-safe, off-white text)
    expect(compiledCss).toContain('html[data-theme="dark"] {');
    expect(compiledCss).toContain("--background: oklch(0.1955 0.0043 264.4688);");
    expect(compiledCss).toContain("--accent: oklch(0.7806 0.1136 254.2595);");
  });

  it("emits the exact CSS variable contract the stylesheets consume", () => {
    const rawContent = fs.readFileSync(TOKENS_PATH, "utf8");
    const compiledCss = compileTokens(rawContent);

    // The @theme inline mapping in global.css binds to these names; a
    // generated --codeBg/--primary/--default would silently break theming.
    for (const varName of [
      "--background:",
      "--foreground:",
      "--accent:",
      "--muted:",
      "--border:",
      "--text-secondary:",
      "--code-bg:",
      "--accent-foreground:",
    ]) {
      expect(compiledCss).toContain(varName);
    }
    expect(compiledCss).toContain("--foreground: oklch(0.22 0.01 60);");
    expect(compiledCss).toContain("--code-bg: oklch(0.955 0.005 85);");
    expect(compiledCss).toMatch(
      /html\[data-theme="dark"\] \{[^}]*--foreground: oklch\(0\.9401 0 0\);/
    );
  });

  it("flips accent-foreground to dark-on-light in dark mode (WCAG 1.4.3)", () => {
    const compiledCss = compileTokens(fs.readFileSync(TOKENS_PATH, "utf8"));
    // White on the light dark-mode accent is ~2.4:1; it must use the dark bg.
    expect(compiledCss).toContain("--accent-foreground: oklch(1 0 0);");
    expect(compiledCss).toMatch(
      /html\[data-theme="dark"\] \{[^}]*--accent-foreground: oklch\(0\.1955 0\.0043 264\.4688\);/
    );
  });

  it("emits a prefers-color-scheme fallback for pages without data-theme (no JS)", () => {
    const compiledCss = compileTokens(fs.readFileSync(TOKENS_PATH, "utf8"));
    expect(compiledCss).toMatch(
      /@media \(prefers-color-scheme: dark\) \{\s*html:not\(\[data-theme\]\) \{[^}]*--background: oklch\(0\.1955 0\.0043 264\.4688\);/
    );
  });

  it("detects and throws on circular alias references", () => {
    // The cycle must live inside a group the compiler actually walks
    // (semantic light/dark) for the guard to be exercised.
    const invalidCircularTokens = {
      semantic: {
        light: {
          surface: {
            background: { $value: "{semantic.light.text.primary}" },
          },
          text: {
            primary: { $value: "{semantic.light.surface.background}" },
          },
        },
        dark: {},
      },
    };

    expect(() => compileTokens(invalidCircularTokens)).toThrow(
      /Circular reference detected/
    );
  });

  it("throws on unresolvable alias paths", () => {
    const invalidMissingTokens = {
      semantic: {
        light: {
          surface: {
            background: { $value: "{primitive.color.nonexistent}" },
          },
        },
        dark: {},
      },
    };

    expect(() => compileTokens(invalidMissingTokens)).toThrow(
      /Unresolvable token reference/
    );
  });

  it("throws on semantic tokens missing a CSS variable mapping", () => {
    const unmappedTokens = {
      semantic: {
        light: {
          surface: {
            newThing: { $value: { colorSpace: "srgb", hex: "#ffffff" } },
          },
        },
        dark: {},
      },
    };

    expect(() => compileTokens(unmappedTokens)).toThrow(
      /Unmapped semantic token/
    );
  });

  // Regression (security-audit run-1): token scalars were interpolated
  // verbatim into shipped CSS, allowing '; }' rule injection from a
  // crafted token value (measured end-to-end: payload reached the built
  // stylesheet bundle). Malformed values must now throw at compile time.
  const withLightToken = (token: unknown) => ({
    semantic: {
      light: { text: { primary: token } },
      dark: {},
    },
  });

  it("throws on a non-numeric oklch component payload", () => {
    const payload = withLightToken({
      $type: "color",
      $value: {
        colorSpace: "oklch",
        components: [
          "0.44); } body::after{content:'x'} :root{--x:oklch(0.44",
          0.015,
          260,
        ],
      },
    });
    expect(() => compileTokens(payload)).toThrow(/finite number/);
  });

  it("throws on a malformed hex color payload", () => {
    const payload = withLightToken({
      $type: "color",
      $value: { colorSpace: "srgb", hex: "#fff; } body{display:none} :root{--x:#fff" },
    });
    expect(() => compileTokens(payload)).toThrow(/Invalid hex color/);
  });

  it("throws on a dimension with a breakout unit", () => {
    const payload = withLightToken({
      $type: "dimension",
      $value: { value: 1, unit: "rem; } body{display:none}" },
    });
    expect(() => compileTokens(payload)).toThrow(/Invalid CSS unit/);
  });

  it("throws on a scalar string containing CSS terminators", () => {
    const payload = withLightToken({
      $type: "color",
      $value: "red; } body{display:none}",
    });
    expect(() => compileTokens(payload)).toThrow(/Unsafe token value/);
  });

  it("escapes quotes/backslashes in fontFamily entries", () => {
    const doc = {
      primitive: {
        font: { base: { $type: "fontFamily", $value: ['A"B\\C'] } },
      },
      semantic: {
        light: { text: { primary: { $value: "{primitive.font.base}" } } },
        dark: {},
      },
    };
    const css = compileTokens(doc);
    expect(css).toContain('"A\\"B\\\\C"');
  });
});