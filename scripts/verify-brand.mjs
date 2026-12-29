import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { Window } from "happy-dom";
import sharp from "sharp";
import { brand, cardPath, descriptionFor } from "../src/brand.mjs";

const read = path => readFileSync("dist/" + path);
async function checkSize(input, width, height = width) {
  const info = await sharp(input).metadata();
  assert.deepEqual(
    [info.width, info.height, info.space],
    [width, height, "srgb"]
  );
  return info;
}
for (const [file, size] of [
  ["apple-touch-icon.png", 180],
  ["logo.png", 512],
  ["favicon-16x16.png", 16],
  ["favicon-32x32.png", 32],
  ["favicon-48x48.png", 48],
]) {
  assert.equal((await checkSize(read(file), size)).hasAlpha, false);
}
const ico = read("favicon.ico");
assert.equal(ico.readUInt16LE(4), 3);
for (const [index, size] of [16, 32, 48].entries()) {
  const offset = 6 + 16 * index;
  const start = ico.readUInt32LE(offset + 12);
  await checkSize(
    ico.subarray(start, start + ico.readUInt32LE(offset + 8)),
    size
  );
}
const svg = read("favicon.svg").toString();
assert.match(svg, /prefers-color-scheme:\s*dark/);
for (const size of [16, 24, 32, 48]) {
  for (const dark of [true, false]) {
    // Apply each branch explicitly because librsvg doesn't emulate browser preferences.
    const pixels = await sharp(
      Buffer.from(
        svg.replace(
          /<style>@media [^{]+\{(.*)\}<\/style>/,
          dark ? "<style>$1</style>" : ""
        )
      )
    )
      .resize(size)
      .greyscale()
      .removeAlpha()
      .raw()
      .toBuffer();
    assert.equal(pixels[0] > 128, dark);
    assert(
      Math.abs(
        pixels[0] - pixels[Math.floor(size / 2) * size + Math.floor(size / 2)]
      ) > 150
    );
  }
}

assert(
  read("nikanats.svg")
    .toString()
    .includes('aria-label="' + brand.site + '"')
);
const templateTraces =
  /astro-?paper|satnaing|Alberto Perdomo|lorem ipsum|yourdomain\.com/i;
for (const file of readdirSync("dist", { recursive: true })) {
  if (/\.(html|xml|webmanifest|txt|md|svg)$/i.test(file)) {
    const output = read(file).toString();
    assert.doesNotMatch(output, templateTraces, file);
    // Hosting and repository identifiers remain stable until external migration.
    assert.doesNotMatch(
      output
        .replaceAll("natspaper.vercel.app", "")
        .replaceAll("github.com/NikaNats/Natspaper/", "")
        // Present only when comments are configured, as in production.
        .replaceAll(/data-giscus-repo="NikaNats\/Natspaper"/gi, ""),
      /natspaper/i,
      file
    );
  }
}

const window = new Window({ settings: { disableJavaScriptEvaluation: true } });
const images = new Set();
const pages = new Map();
for (const locale of ["en", "ka"]) {
  for (const file of readdirSync("dist/" + locale, { recursive: true }).filter(
    f => f.endsWith("index.html")
  )) {
    const path =
      "/" +
      locale +
      "/" +
      file.replaceAll("\\", "/").replace(/index.html$/, "");
    const head = window.document.createElement("template");
    const html = read(path + "index.html").toString();
    head.innerHTML = html.split("</head>")[0].split("<head>").at(-1);
    const select = selector => head.content.querySelector(selector);
    const meta = name =>
      select('[property="' + name + '"],[name="' + name + '"]')?.getAttribute(
        "content"
      );
    const canonical = select('link[rel="canonical"]')?.getAttribute("href");
    assert.match(canonical, /^https?:\/\//, path);
    assert.equal(meta("og:url"), canonical, path);
    const image = meta("og:image");
    assert.match(image, /^https:\/\//, path);
    for (const key of ["title", "description", "image", "image:alt"]) {
      assert(meta("og:" + key), path + " " + key);
      assert.equal(meta("twitter:" + key), meta("og:" + key), path);
    }
    assert.equal(meta("twitter:card"), "summary_large_image");
    const schema = JSON.parse(
      select('script[type="application/ld+json"]').textContent
    );
    const graph = schema["@graph"] ?? [schema];
    const entity = type => graph.find(e => e["@type"] === type);
    if (path === "/" + locale + "/") {
      const site = entity("WebSite");
      assert.equal(site.name, brand.site);
      assert.equal(site.publisher.name, brand.site);
      assert(site.author.sameAs.every(url => url.startsWith("https://")));
      assert(html.includes('src="/nn.svg"'), path);
      assert(html.includes(brand[locale].intro), path);
      assert.equal(meta("description"), descriptionFor(locale));
      assert.equal(new URL(image).pathname, cardPath(locale));
      assert(meta("og:title").includes(brand[locale].name));
    }
    if (meta("og:type") === "article") {
      const post = entity("BlogPosting");
      assert(post.author.name && post.datePublished, path);
      assert.equal(post.publisher.name, brand.site);
      assert.equal(post.image, image, path);
    }
    if (meta("og:image:type") === "image/png") {
      assert.equal(meta("og:image:width"), "1200");
      assert.equal(meta("og:image:height"), "630");
      images.add(new URL(image).pathname);
    }
    const links = Array.from(
      head.content.querySelectorAll("link[hreflang]"),
      link => link.getAttribute("href")
    );
    if (links.length) {
      assert(select('link[hreflang="x-default"]') && links.includes(canonical), path);
      assert(!meta("robots").startsWith("noindex"), path);
    }
    pages.set(path, { canonical, links });
  }
}
const origin = new URL(pages.get("/en/").canonical).origin;
assert.match(origin, /^https:\/\//);
for (const [path, { canonical, links }] of pages) {
  if (canonical !== new URL(path, origin).href) {
    assert.equal(links.length, 0, path + " canonicalized elsewhere");
  }
  for (const href of links)
    assert.equal(pages.get(new URL(href).pathname)?.canonical, href, path);
}
for (const path of images) {
  const png = read(path);
  await checkSize(png, 1200, 630);
  assert(png.length < 300000, path);
  const byline = await sharp(
    await sharp(png)
      .extract({ left: brand.card.inset, top: 514, width: 380, height: 38 })
      .png()
      .toBuffer()
  ).stats();
  assert(byline.channels[0].max > 200, path + " missing author");
  // Detect overflow into the right margin, including long article headlines.
  const stats = await sharp(
    await sharp(png)
      .extract({ left: 1140, top: 0, width: 60, height: 630 })
      .png()
      .toBuffer()
  ).stats();
  assert(
    stats.channels.every(c => c.min === c.max),
    path
  );
}
await window.happyDOM.close();
console.log(
  "Brand checks passed for",
  pages.size,
  "pages and",
  images.size,
  "cards."
);
