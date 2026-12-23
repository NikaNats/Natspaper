#!/usr/bin/env node
/**
 * CSP Hash Generator for Astro SSG
 * =================================
 * Scans all built HTML files, extracts inline <script> and <style> contents,
 * computes SHA-256 hashes, and updates vercel.json CSP headers.
 *
 * Run: node scripts/generate-csp-hashes.js
 * Integrated into: pnpm build:prod (after astro build, before verify-build)
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const distDir = path.join(projectRoot, "dist");
const vercelJsonPath = path.join(projectRoot, "vercel.json");

// ── 1. Recursively find all HTML files ──────────────────────────────
function findHtmlFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findHtmlFiles(fullPath));
    } else if (entry.name.endsWith(".html")) {
      results.push(fullPath);
    }
  }
  return results;
}

// ── 2. Extract inline script/style contents ─────────────────────────

/**
 * JavaScript MIME type essences (WHATWG MIME Sniffing §4.6). A <script> whose
 * type is one of these (or absent/empty) is a classic script.
 */
const JS_MIME_TYPES = new Set([
  "application/ecmascript",
  "application/javascript",
  "application/x-ecmascript",
  "application/x-javascript",
  "text/ecmascript",
  "text/javascript",
  "text/javascript1.0",
  "text/javascript1.1",
  "text/javascript1.2",
  "text/javascript1.3",
  "text/javascript1.4",
  "text/javascript1.5",
  "text/jscript",
  "text/livescript",
  "text/x-ecmascript",
  "text/x-javascript",
]);

/** Non-classic script types that CSP script-src still governs. */
const CSP_GOVERNED_TYPES = new Set(["module", "importmap", "speculationrules"]);

/**
 * Whether CSP `script-src` applies to an inline <script> with this opening
 * tag (WHATWG HTML "prepare the script element").
 *
 * Any other type — notably `application/ld+json` structured data — is a
 * *data block*: the browser never executes it and CSP never checks it.
 * Hashing data blocks is not just useless, it is dangerous here: every post
 * has unique JSON-LD, so each new post would add a hash to the single global
 * CSP header until it outgrows edge/browser header limits (8–16 KB).
 */
export function isCspGovernedScript(openingTag) {
  const typeMatch = /\stype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(
    openingTag
  );
  if (!typeMatch) return true; // no type attribute → classic script
  const raw = (typeMatch[1] ?? typeMatch[2] ?? typeMatch[3] ?? "").trim();
  if (raw === "") return true;
  const essence = raw.toLowerCase().split(";")[0].trim();
  return JS_MIME_TYPES.has(essence) || CSP_GOVERNED_TYPES.has(essence);
}

/**
 * Linear HTML comment stripper (monotonic indexOf scan). Semantically
 * identical to /<!--[\s\S]*?-->\/g — including leaving an unclosed
 * trailing comment in place — without the quadratic rescans that lazy
 * `[\s\S]*?` suffers on adversarial unclosed `<!--` runs
 * (security-audit run-1 measured the regex form).
 */
function stripHtmlComments(html) {
  let out = "";
  let pos = 0;
  for (;;) {
    const start = html.indexOf("<!--", pos);
    if (start === -1) {
      out += html.slice(pos);
      break;
    }
    const end = html.indexOf("-->", start + 4);
    if (end === -1) {
      out += html.slice(pos);
      break;
    }
    out += html.slice(pos, start);
    pos = end + 3;
  }
  return out;
}

function findAllPositions(lower, needle) {
  const positions = [];
  let i = lower.indexOf(needle);
  while (i !== -1) {
    positions.push(i);
    i = lower.indexOf(needle, i + needle.length);
  }
  return positions;
}

/**
 * Linear paired-block scanner equivalent to the previous global lazy
 * regexes: finds `<open...>` … first-close pairs in document order.
 * All cursors (open search, `>` search, closer pointer) only move
 * forward, so total work is O(n) even with many unclosed starts —
 * the lazy-regex form rescanned to EOF per unclosed start (quadratic).
 * `acceptOpening(openingTag)` mirrors the old lookaheads/governance:
 * a rejected opening still consumes through its closer, exactly like
 * a regex match that is then skipped by the caller.
 */
function scanPairedBlocks(clean, lower, openNeedle, closeNeedle, acceptOpening) {
  const closers = findAllPositions(lower, closeNeedle);
  const contents = [];
  let pos = 0;
  let gt = -1;
  let ci = 0;
  for (;;) {
    const start = lower.indexOf(openNeedle, pos);
    if (start === -1) break;
    if (gt < start) gt = lower.indexOf(">", start);
    if (gt === -1) break;
    while (ci < closers.length && closers[ci] <= gt) ci++;
    if (ci >= closers.length) break;
    const closer = closers[ci];
    const opening = clean.slice(start, gt + 1);
    if (!acceptOpening || acceptOpening(opening)) {
      // Hash the RAW bytes between the tags — browsers hash the exact
      // document bytes, so trimming here would silently break the CSP.
      // Empty content is skipped only because hashing "" is meaningless,
      // not because whitespace is insignificant.
      const content = clean.slice(gt + 1, closer);
      if (content.trim().length > 0) contents.push(content);
    }
    pos = closer + closeNeedle.length;
  }
  return contents;
}

export function extractInlineContents(html) {
  // Strip HTML comments FIRST. Comments may legitimately contain the literal
  // text "<script>" (e.g. JSDoc-style notes rendered into output); a naive
  // scan otherwise matches inside the comment and hashes everything from
  // there to the next </script> instead of the real script bytes — producing
  // CSP hashes that never match what the browser executes.
  const clean = stripHtmlComments(html);
  const lower = clean.toLowerCase();

  // Match <script>...</script> WITHOUT a src attribute (inline only).
  // NOTE: `\ssrc=` (whitespace + attribute name + equals) is deliberate.
  // A word-boundary pattern like \bsrc\b also matches data-src, which
  // would wrongly exclude inline scripts carrying that attribute.
  const scripts = scanPairedBlocks(clean, lower, "<script", "</script", opening =>
    !/\ssrc=/i.test(opening.slice("<script".length)) && isCspGovernedScript(opening)
  );

  // Match all <style>...</style> blocks. <style> elements cannot have an
  // href attribute, so no exclusion lookahead is needed (a data-href-style
  // attribute would otherwise be misdetected, same class of bug as src).
  const styles = scanPairedBlocks(clean, lower, "<style", "</style", null);

  return { scripts, styles };
}

/**
 * Whether the document contains an inline governed module script
 * (used by main()'s fail-closed check). Linear monotonic scan over
 * opening tags; replaces a lazy-regex test with the same rescan hazard.
 */
export function hasInlineModuleScript(html) {
  const clean = stripHtmlComments(html);
  const lower = clean.toLowerCase();
  let pos = 0;
  let gt = -1;
  for (;;) {
    const start = lower.indexOf("<script", pos);
    if (start === -1) return false;
    if (gt < start) gt = lower.indexOf(">", start);
    if (gt === -1) return false;
    const opening = clean.slice(start, gt + 1);
    if (!/\ssrc=/i.test(opening.slice("<script".length)) && isCspGovernedScript(opening)) {
      const typeMatch = /\stype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(opening);
      const raw = (typeMatch?.[1] ?? typeMatch?.[2] ?? typeMatch?.[3] ?? "")
        .trim()
        .toLowerCase()
        .split(";")[0]
        .trim();
      if (raw === "module") return true;
    }
    pos = gt + 1;
  }
}

// ── 3. Compute SHA-256 hash in CSP format ───────────────────────────
export function cspHash(content) {
  const hash = crypto.createHash("sha256").update(content, "utf8").digest("base64");
  return `'sha256-${hash}'`;
}

// ── 4. Main ─────────────────────────────────────────────────────────
// Guarded so tests can import the pure helpers above without side effects.
const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) main();

function main() {
const htmlFiles = findHtmlFiles(distDir);
if (htmlFiles.length === 0) {
  console.error("❌ No HTML files found in dist/. Please run 'astro build' first.");
  process.exit(1);
}

const scriptHashes = new Set();
const styleHashes = new Set();

// Inline *module* scripts make Astro's ClientRouter inject a
// `data:application/javascript,` sentinel, which this CSP (no `data:` in
// script-src) blocks. Fail the build rather than ship broken navigation.
const inlineModuleOffenders = [];

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  if (hasInlineModuleScript(html)) {
    inlineModuleOffenders.push(path.relative(projectRoot, file));
  }
  const { scripts, styles } = extractInlineContents(html);
  scripts.forEach(s => scriptHashes.add(cspHash(s)));
  styles.forEach(s => styleHashes.add(cspHash(s)));
}

if (inlineModuleOffenders.length > 0) {
  console.error(
    `❌ ${inlineModuleOffenders.length} HTML file(s) contain inline <script type="module">, ` +
      `which requires 'data:' in script-src for Astro's ClientRouter.\n` +
      `   Keep processed scripts external (config/vite.ts assetsInlineLimit) or use is:inline.\n` +
      inlineModuleOffenders.slice(0, 10).map(f => `   - ${f}`).join("\n")
  );
  process.exit(1);
}

console.log(`🔐 CSP Hash Generation`);
console.log(`   HTML files scanned: ${htmlFiles.length}`);
console.log(`   Unique script hashes: ${scriptHashes.size}`);
console.log(`   Unique style hashes: ${styleHashes.size}`);

// ── 5. Build new CSP ────────────────────────────────────────────────
// script-src: hash-gated inline scripts + same-origin files. No `data:`:
// it would let any injected `<script src="data:...">` run and defeat the
// hashes. Astro's ClientRouter only needs `data:` for its inline-module
// sentinel, which is never emitted because config/vite.ts keeps processed
// scripts external (assetsInlineLimit) — enforced below.
const scriptSrc = [
  ...scriptHashes,
  "'self'",
  "https://giscus.app",
  "https://va.vercel-scripts.com",
].join(" ");

// Styles, split per CSP Level 3 (style-src-elem / style-src-attr):
// - style-src-elem: <style> elements and stylesheets. Every inline <style>
//   in the build is hashed (Astro's transition:name scopes, component
//   styles), so there is no 'unsafe-inline' for elements. Pages are full
//   document loads (native View Transitions, no client router), so no
//   <style> is created at runtime.
// - style-src-attr: style="" attributes. Expressive Code writes its token
//   colours as inline custom properties (style="--0:#ADBAC7;..."), which
//   cannot be hashed without 'unsafe-hashes' on hundreds of values, so
//   attributes keep 'unsafe-inline'. CSS in an attribute cannot run script.
// - style-src: fallback for browsers without the split directives. It must
//   NOT carry hashes: any hash source makes CSP3 browsers ignore
//   'unsafe-inline' in the same directive.
const styleSrc = ["'unsafe-inline'", "'self'", "https://giscus.app"].join(" ");
const styleSrcElem = [
  ...styleHashes,
  "'self'",
  "https://giscus.app",
].join(" ");
const styleSrcAttr = "'unsafe-inline'";

const newCsp = [
  "default-src 'self'",
  `script-src ${scriptSrc}`,
  `style-src ${styleSrc}`,
  `style-src-elem ${styleSrcElem}`,
  `style-src-attr ${styleSrcAttr}`,
  // Every image is self-hosted (content, avatar, OG cards); data: covers
  // inline SVG backgrounds. Giscus avatars render inside its own iframe.
  "img-src 'self' data:",
  // Fonts are self-hosted @fontsource files (src/styles/fonts.css).
  "font-src 'self'",
  "connect-src 'self' https://giscus.app https://va.vercel-scripts.com https://vitals.vercel-insights.com",
  "frame-src https://giscus.app",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

// Budget guard: response headers share an ~8 KB limit at many CDNs/proxies
// (and 16 KB in browsers). The policy is per-site, not per-page, so it must
// stay roughly constant as content grows; fail loudly if it ever creeps up.
const CSP_BUDGET_BYTES = 4096;
const cspBytes = Buffer.byteLength(newCsp, "utf8");
if (cspBytes > CSP_BUDGET_BYTES) {
  console.error(
    `❌ Content-Security-Policy is ${cspBytes} bytes (budget ${CSP_BUDGET_BYTES}). ` +
      `An inline script is probably varying per page; move it to a bundled ` +
      `<script> or make its content static.`
  );
  process.exit(1);
}

// ── 6. Update vercel.json ───────────────────────────────────────────
const vercelConfig = JSON.parse(fs.readFileSync(vercelJsonPath, "utf8"));

for (const headerBlock of vercelConfig.headers) {
  if (headerBlock.source === "/(.*)") {
    const cspHeader = headerBlock.headers.find(
      h => h.key === "Content-Security-Policy"
    );
    if (cspHeader) {
      cspHeader.value = newCsp;
    }
  }
}

fs.writeFileSync(vercelJsonPath, JSON.stringify(vercelConfig, null, 2) + "\n");
console.log(`✅ vercel.json updated with ${scriptHashes.size} script + ${styleHashes.size} style hashes`);
}
