import { wordmark, partitionDiagram } from "./brand-art.mjs";
import { writeFile } from "node:fs/promises";
import sharp from "sharp";
import { brand, nnPath, monogram } from "../src/brand.mjs";

const save = (file, data) =>
  writeFile(
    new URL("../public/" + file, import.meta.url),
    typeof data === "string" ? data.trimEnd().replace(/[ \t]+$/gm, "") : data
  );
const render = size =>
  sharp(Buffer.from(monogram({ compact: size <= 48 })))
    .resize(size)
    .removeAlpha()
    .png()
    .toBuffer();

await save("favicon.svg", monogram({ adaptive: true, compact: true }));
await save(
  "nn.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" width="336" height="216" viewBox="0 0 336 216"><path fill="${brand.colors.ink}" d="${nnPath}"/></svg>`
);
await save("logo.svg", monogram());
await save("apple-touch-icon.png", await render(180));
await save("logo.png", await render(512));

// ICO directory entries point to independent, lossless PNG frames.
const sizes = [16, 32, 48];
const frames = await Promise.all(sizes.map(render));
const directory = Buffer.alloc(6 + 16 * sizes.length);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(sizes.length, 4);
let offset = directory.length;
for (const [i, frame] of frames.entries()) {
  const entry = 6 + i * 16;
  directory[entry] = directory[entry + 1] = sizes[i];
  directory.writeUInt16LE(1, entry + 4);
  directory.writeUInt16LE(24, entry + 6);
  directory.writeUInt32LE(frame.length, entry + 8);
  directory.writeUInt32LE(offset, entry + 12);
  offset += frame.length;
}
await save("favicon.ico", Buffer.concat([directory, ...frames]));
for (const [i, size] of sizes.entries()) {
  await save(`favicon-${size}x${size}.png`, frames[i]);
}

await save("nikanats.svg", await wordmark());
await save("raft-partition.svg", partitionDiagram());
