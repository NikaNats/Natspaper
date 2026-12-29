import satori from "satori";
import { readFile } from "node:fs/promises";
import { brand, nnPath } from "../src/brand.mjs";

const { ink, paper, accent } = brand.colors;

export async function wordmark(color = ink) {
  const lettering = await satori(
    {
      type: "div",
      props: {
        style: { fontSize: 44, fontWeight: 700, color, letterSpacing: -1.5 },
        children: brand.site,
      },
    },
    {
      width: 240,
      height: 64,
      fonts: [
        {
          name: "Inter",
          weight: 700,
          data: await readFile(
            new URL(
              "../public/fonts/inter-latin-700-normal.woff",
              import.meta.url
            )
          ),
        },
      ],
    }
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 264 64" width="264" height="64" role="img" aria-label="${brand.site}">
  <path fill="${color}" transform="translate(2 12) scale(.18)" d="${nnPath}"/>
  <g transform="translate(76 5)">${lettering}</g>
</svg>`;
}

// Diagrams use symbolic labels so both editions share a single figure.
// Solid and dashed outlines keep quorum membership legible in grayscale.
export function partitionDiagram() {
  const node = (id, x, active) => `
    <circle cx="${x}" cy="106" r="34" fill="${active ? accent : paper}" stroke="${active ? accent : ink}" stroke-width="2"/>
    <text x="${x}" y="116" fill="${active ? paper : ink}">${id}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="240" viewBox="0 0 720 240" font-family="monospace" font-size="30" text-anchor="middle" fill="${ink}">
  <title>Raft · A B | C D E</title>
  <rect width="720" height="240" fill="${paper}"/>
  <g fill="none" stroke-width="3">
    <rect x="24" y="24" width="248" height="192" rx="12" stroke="${ink}" stroke-dasharray="9 8"/>
    <rect x="328" y="24" width="368" height="192" rx="12" stroke="${accent}"/>
    <path d="M88 106H208 M392 106H632" stroke="${ink}"/>
  </g>
  ${[..."ABCDE"].map((id, i) => node(id, [88, 208, 392, 512, 632][i], i >= 2)).join("")}
  <text x="148" y="188">2 &lt; 3</text>
  <text x="512" y="188" fill="${accent}">3 ≥ 3</text>
</svg>`;
}
