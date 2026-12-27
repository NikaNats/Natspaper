/**
 * OKLCH -> sRGB hex conversion (CSS Color 4 reference matrices).
 *
 * The design tokens ship OKLCH to the browser but keep an sRGB hex in
 * `$extensions["com.natspaper.srgb"]` for the APCA audit, Expressive Code,
 * Giscus and the theme-color meta. Those hexes are only trustworthy while
 * they equal what the browser actually paints, so this converter is what
 * the token tests and the APCA audit use to catch the two drifting apart.
 */

/** Linear-light sRGB channel -> gamma-encoded 8-bit value, clamped. */
function encode(linear: number): number {
  const c = Math.min(1, Math.max(0, linear));
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  return Math.round(v * 255);
}

/** OKLCH (L 0-1, C, H in degrees) -> 8-bit sRGB channels (gamut-clipped). */
export function oklchToRgb(
  l: number,
  c: number,
  h: number
): [number, number, number] {
  const rad = (h * Math.PI) / 180;
  const a = c * Math.cos(rad);
  const b = c * Math.sin(rad);

  const l3 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m3 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s3 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    encode(4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3),
    encode(-1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3),
    encode(-0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3),
  ];
}

/** OKLCH -> `#rrggbb` (lower-case). */
export function oklchToHex(l: number, c: number, h: number): string {
  return `#${oklchToRgb(l, c, h)
    .map(v => v.toString(16).padStart(2, "0"))
    .join("")}`;
}
