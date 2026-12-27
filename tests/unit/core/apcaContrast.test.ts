import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseHex, calcAPCA } from "../../../src/utils/core/apca";
import { oklchToHex } from "../../../src/utils/core/oklch";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../.."
);
const TOKENS_PATH = path.join(ROOT, "tokens", "design-tokens.tokens.json");

function tokenSrgb(json: any, ...trail: string[]): string {
  let node = json;
  for (const part of trail) node = node[part];
  return node.$extensions["com.natspaper.srgb"];
}

// Standard WCAG 2.1 relative luminance converter
function getLuminance(r: number, g: number, b: number): number {
  const a = [r, g, b].map(v => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return (a[0]! * 0.2126) + (a[1]! * 0.7152) + (a[2]! * 0.0722);
}

function getWcagRatio(hex1: string, hex2: string): number {
  const c1 = parseHex(hex1);
  const c2 = parseHex(hex2);
  const l1 = getLuminance(c1.r, c1.g, c1.b);
  const l2 = getLuminance(c2.r, c2.g, c2.b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// Regression: invalid/4/8-digit hex silently parsed as black or misaligned
// channels (parseInt on NaN → 0), so the audit measured the wrong color.
describe("parseHex()", () => {
  it("expands #rgb and ignores alpha in #rgba/#rrggbbaa", () => {
    expect(parseHex("#abc")).toEqual({ r: 170, g: 187, b: 204 });
    expect(parseHex("#abcd")).toEqual({ r: 170, g: 187, b: 204 });
    expect(parseHex("#11223344")).toEqual({ r: 17, g: 34, b: 51 });
    expect(parseHex("112233")).toEqual({ r: 17, g: 34, b: 51 });
  });

  it("throws on invalid input instead of returning black", () => {
    expect(() => parseHex("not-a-color")).toThrow(TypeError);
    expect(() => parseHex("")).toThrow(TypeError);
    expect(() => parseHex("#12")).toThrow(TypeError);
    expect(() => parseHex("#12345")).toThrow(TypeError);
  });
});

describe("Design System Contrast Gates", () => {
  const lightBg = "#FBFAF7";
  const lightPrimaryText = "#1E1A16";
  const lightSecondaryText = "#5A544F";
  const darkBg = "#141517";
  const darkPrimaryText = "#EBEBEB";
  const darkBorder = "#65686E";
  const darkSecondaryText = "#CACED4";
  const darkAccent = "#84BBFF";

  it("satisfies WCAG 2.2 AA Hard Gate (≥ 4.5:1) for body text", () => {
    expect(getWcagRatio(lightPrimaryText, lightBg)).toBeGreaterThanOrEqual(4.5);
    expect(getWcagRatio(darkPrimaryText, darkBg)).toBeGreaterThanOrEqual(4.5);
    expect(getWcagRatio(lightSecondaryText, lightBg)).toBeGreaterThanOrEqual(4.5);
  });

  it("satisfies WCAG 2.2 Non-Text Contrast (≥ 3.0:1) for structural borders in dark mode", () => {
    expect(getWcagRatio(darkBorder, darkBg)).toBeGreaterThanOrEqual(3.0);
  });

  it("stays linked to the token file (single source of truth)", () => {
    const json = JSON.parse(fs.readFileSync(TOKENS_PATH, "utf8"));
    expect(tokenSrgb(json, "semantic", "light", "surface", "background")).toBe(lightBg);
    expect(tokenSrgb(json, "semantic", "light", "text", "primary")).toBe(lightPrimaryText);
    expect(tokenSrgb(json, "semantic", "light", "text", "secondary")).toBe(lightSecondaryText);
    expect(tokenSrgb(json, "semantic", "dark", "surface", "background")).toBe(darkBg);
    expect(tokenSrgb(json, "semantic", "dark", "text", "primary")).toBe(darkPrimaryText);
    expect(tokenSrgb(json, "semantic", "dark", "surface", "border")).toBe(darkBorder);
    expect(tokenSrgb(json, "semantic", "dark", "text", "secondary")).toBe(darkSecondaryText);
    expect(tokenSrgb(json, "semantic", "dark", "accent", "default")).toBe(darkAccent);
  });

  it("keeps every token's sRGB hex equal to the OKLCH value the browser paints", () => {
    // The audit reads the hexes; the browser paints the OKLCH. Dark tokens
    // once drifted by up to 20 levels per channel, so the audit passed
    // colours that never shipped (border 2.5:1 rendered vs 3.4:1 audited).
    const json = JSON.parse(fs.readFileSync(TOKENS_PATH, "utf8"));
    const drifted: string[] = [];
    const walk = (node: any, trail: string[]) => {
      if (!node || typeof node !== "object") return;
      const hex = node.$extensions?.["com.natspaper.srgb"];
      if (hex && node.$value?.colorSpace === "oklch") {
        const [l, c, h] = node.$value.components;
        const painted = oklchToHex(l, c, h);
        if (painted !== hex.toLowerCase()) drifted.push(`${trail.join(".")}: ${hex} vs ${painted}`);
      }
      for (const [key, child] of Object.entries(node)) {
        if (!key.startsWith("$")) walk(child, [...trail, key]);
      }
    };
    walk(json, []);
    expect(drifted).toEqual([]);
  });

  it("meets the preferred APCA targets for dark-mode secondary text and links", () => {
    // Reverse polarity: secondary text |Lc| >= 75, accent links |Lc| >= 60,
    // and the dark label on accent fills |Lc| >= 60.
    expect(calcAPCA(parseHex(darkSecondaryText), parseHex(darkBg))).toBeLessThanOrEqual(-75);
    expect(calcAPCA(parseHex(darkAccent), parseHex(darkBg))).toBeLessThanOrEqual(-60);
    expect(calcAPCA(parseHex(darkBg), parseHex(darkAccent))).toBeGreaterThanOrEqual(60);
  });

  it("satisfies APCA Readability Criterion for body text", () => {
    const lightLc = calcAPCA(parseHex(lightPrimaryText), parseHex(lightBg));
    const darkLc = calcAPCA(parseHex(darkPrimaryText), parseHex(darkBg));

    // Light mode normal polarity: Lc >= 75
    expect(lightLc).toBeGreaterThanOrEqual(75);
    // Dark mode reverse polarity: Lc between -75 and -95 (avoids halation)
    expect(darkLc).toBeLessThanOrEqual(-75);
    expect(darkLc).toBeGreaterThanOrEqual(-95);
  });
});
