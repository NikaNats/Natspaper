import { describe, expect, it } from "vitest";
import { oklchToHex, oklchToRgb } from "../../../src/utils/core/oklch";

describe("oklchToHex", () => {
  it("maps the achromatic extremes to black and white", () => {
    expect(oklchToHex(0, 0, 0)).toBe("#000000");
    expect(oklchToHex(1, 0, 0)).toBe("#ffffff");
  });

  it("matches CSS Color 4 reference values for saturated primaries", () => {
    // oklch() of pure sRGB red/green/blue per the CSS Color 4 spec.
    expect(oklchToHex(0.62796, 0.25768, 29.2339)).toBe("#ff0000");
    expect(oklchToHex(0.86644, 0.29483, 142.4953)).toBe("#00ff00");
    expect(oklchToHex(0.45201, 0.31321, 264.052)).toBe("#0000ff");
  });

  it("ignores hue when chroma is zero", () => {
    expect(oklchToHex(0.5, 0, 0)).toBe(oklchToHex(0.5, 0, 200));
  });

  it("clips out-of-gamut colours to the sRGB cube instead of overflowing", () => {
    const channels = oklchToRgb(0.7, 0.4, 150);
    for (const v of channels) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(255);
    }
  });
});
