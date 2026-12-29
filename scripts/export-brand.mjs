import { mkdir, writeFile, copyFile, readdir, unlink } from "node:fs/promises";
import sharp from "sharp";
import { brand, nnPath } from "../src/brand.mjs";
import { wordmark } from "./brand-art.mjs";

const root = "NikaNats-11";
const { ink, paper } = brand.colors;
for (const d of ["logos", "social", "icons", "og/en", "og/ka"])
  await mkdir(root + "/" + d, { recursive: true });
const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const png = (source, width, file) =>
  sharp(Buffer.from(source), { density: 288 })
    .resize(width)
    .png()
    .toFile(root + "/" + file + ".png");
for (const [name, color] of Object.entries({
  black: "#000000",
  white: "#ffffff",
  ink,
  ivory: paper,
})) {
  const mark = svg(336, 216, `<path d="${nnPath}" fill="${color}"/>`);
  for (const [kind, art] of [
    ["NN", mark],
    ["NikaNats", await wordmark(color)],
  ]) {
    const file = "logos/" + kind + "-" + name;
    await writeFile(root + "/" + file + ".svg", art);
    await png(art, kind === "NN" ? 1344 : 1584, file);
  }
}
for (const name of [
  "apple-touch-icon.png",
  "logo.png",
  "logo.svg",
  "favicon.ico",
  "favicon.svg",
  ...[16, 32, 48].map(n => "favicon-" + n + "x" + n + ".png"),
])
  await copyFile("public/" + name, root + "/icons/" + name);
for (const [site, w, h] of [
  ["LinkedIn", 1584, 396],
  ["X", 1500, 500],
  ["Facebook", 1702, 630],
  ["GitHub-README", 1600, 400],
]) {
  for (const light of [false, true]) {
    const fg = light ? ink : paper,
      bg = light ? paper : ink;
    const lines = Array.from(
      { length: 18 },
      (_, i) =>
        `<path d="M${-w * 0.19 + i * w * 0.018} 0l${h * 0.74} ${h}" stroke="${fg}" stroke-opacity="${0.04 + i * 0.009}" stroke-width="2"/>`
    ).join("");
    const scale = (w * 0.375) / 264;
    const content = `<rect width="${w}" height="${h}" fill="${bg}"/>${lines}<g transform="translate(${w * 0.393} ${h * 0.46 - 32 * scale}) scale(${scale})">${await wordmark(fg)}</g>`;
    await sharp(Buffer.from(svg(w, h, content)))
      .png()
      .toFile(root + "/social/" + site + (light ? "-light" : "-dark") + ".png");
  }
}
await sharp("public/logo.svg")
  .resize(1080)
  .png()
  .toFile(root + "/social/NN-1080.png");
for (const locale of ["en", "ka"]) {
  const dir = "dist/" + locale + "/";
  const output = root + "/og/" + locale + "/";
  const cards = new Set(["home.png"]);
  await copyFile(dir + "og.png", output + "home.png");
  for (const file of await readdir(dir + "posts")) {
    if (!file.endsWith(".png")) continue;
    await copyFile(dir + "posts/" + file, output + file);
    cards.add(file);
  }
  // Only prune generated cards after all current cards copied successfully.
  for (const file of await readdir(output, { withFileTypes: true })) {
    if (file.isFile() && file.name.endsWith(".png") && !cards.has(file.name))
      await unlink(output + file.name);
  }
}
const { readFile } = await import("node:fs/promises");
const guide = await readFile("BRANDING.md", "utf8");
await writeFile(root + "/Guide.md", guide.split("## Editorial checklist")[0]);
