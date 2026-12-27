#!/usr/bin/env node

/**
 * Production-parity static server for `dist/`
 * ===========================================
 * Serves the production build the way Vercel does, so E2E, visual and
 * Lighthouse runs exercise the artifact that ships rather than the dev
 * server:
 *
 *  - every `headers` rule from vercel.json (CSP hashes, X-Frame-Options,
 *    Cache-Control ...) is applied, later rules overriding earlier ones;
 *  - `redirects` (including `has: [{ type: "header" }]` conditions) are
 *    honoured;
 *  - `/foo` and `/foo/` resolve to `foo/index.html`, unknown paths get
 *    `404.html` with status 404.
 *
 *  - text responses are brotli/gzip-compressed per Accept-Encoding, as on the
 *    edge, so Lighthouse transfer-size budgets measure what visitors download;
 *  - `/_vercel/*` (Web Analytics, Speed Insights) is stubbed with an empty
 *    200/204, because those endpoints only exist on Vercel's edge and a 404
 *    would show up as a console error that production never has.
 *
 * Plain-HTTP adjustments (documented, deliberate): `upgrade-insecure-requests`
 * is removed from the CSP and `Strict-Transport-Security` is dropped, because
 * both would make the browser rewrite http://127.0.0.1 subresources to https
 * and fail every request. Every other directive is served byte-for-byte, so a
 * stale CSP hash still breaks the page here exactly as it would in production.
 *
 * Zero dependencies on purpose: it runs inside the Playwright container and
 * the Lighthouse job without `pnpm install`.
 *
 * Usage: node scripts/serve-dist.js [--port 4321] [--dir dist]
 * Env:   PORT, DIST_DIR
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".webmanifest": "application/manifest+json",
};

/**
 * vercel.json `source` patterns in this repo are regex-compatible
 * path-to-regexp strings (groups only, no `:named` params). Refuse anything
 * else instead of silently matching it wrong.
 */
export function sourceToRegExp(source) {
  if (/(^|\/):[A-Za-z]/.test(source)) {
    throw new Error(
      `serve-dist: named path params are not supported (${source}); extend sourceToRegExp`
    );
  }
  return new RegExp(`^${source}$`);
}

/**
 * Strip directives that cannot work over plain HTTP (see header comment).
 * @param {Record<string, string>} headers
 * @returns {Record<string, string>}
 */
export function adaptHeadersForHttp(headers) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const [key, value] of Object.entries(headers)) {
    const lower = key.toLowerCase();
    if (lower === "strict-transport-security") continue;
    if (lower === "content-security-policy") {
      out[key] = value
        .split(";")
        .map(d => d.trim())
        .filter(d => d && d !== "upgrade-insecure-requests")
        .join("; ");
      continue;
    }
    out[key] = value;
  }
  return out;
}

export function loadVercelConfig(file = path.join(projectRoot, "vercel.json")) {
  const config = JSON.parse(fs.readFileSync(file, "utf8"));
  return {
    headers: (config.headers ?? []).map(rule => ({
      re: sourceToRegExp(rule.source),
      headers: rule.headers,
    })),
    redirects: (config.redirects ?? []).map(rule => ({
      re: sourceToRegExp(rule.source),
      has: rule.has ?? [],
      destination: rule.destination,
      status: rule.statusCode ?? (rule.permanent ? 308 : 307),
    })),
  };
}

/** @returns {Record<string, string>} */
export function headersFor(pathname, rules) {
  /** @type {Record<string, string>} */
  const merged = {};
  for (const rule of rules) {
    if (!rule.re.test(pathname)) continue;
    for (const { key, value } of rule.headers) merged[key] = value;
  }
  return adaptHeadersForHttp(merged);
}

export function matchRedirect(pathname, requestHeaders, rules) {
  for (const rule of rules) {
    if (!rule.re.test(pathname)) continue;
    const conditionsMet = rule.has.every(cond => {
      if (cond.type !== "header") return false;
      const actual = requestHeaders[cond.key.toLowerCase()];
      if (actual === undefined) return false;
      return cond.value === undefined || new RegExp(cond.value).test(actual);
    });
    if (conditionsMet) return rule;
  }
  return undefined;
}

/** Map a URL path to a file inside distDir, Vercel-style. */
export function resolveFile(distDir, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return undefined; // malformed escape sequence
  }
  // Normalise as a rooted POSIX path first so `..` can never climb out.
  const base = path.join(distDir, path.posix.normalize(`/${decoded}`));
  if (base !== distDir && !base.startsWith(distDir + path.sep)) return undefined;
  const candidates = [base, path.join(base, "index.html"), `${base}.html`];
  for (const candidate of candidates) {
    try {
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch {
      // try next candidate
    }
  }
  return undefined;
}

const COMPRESSIBLE = /^(text\/|application\/(json|xml|manifest\+json)|image\/svg\+xml)/;

/** Pick the encoding the edge would use: brotli first, then gzip. */
export function negotiateEncoding(acceptEncoding = "") {
  if (/\bbr\b/.test(acceptEncoding)) return "br";
  if (/\bgzip\b/.test(acceptEncoding)) return "gzip";
  return undefined;
}

function compress(body, encoding) {
  return encoding === "br"
    ? zlib.brotliCompressSync(body, {
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 },
      })
    : zlib.gzipSync(body, { level: 9 });
}

export function createServer({ distDir, config }) {
  const cache = new Map();

  return http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const { pathname } = url;

    if (pathname.startsWith("/_vercel/")) {
      const isScript = pathname.endsWith(".js");
      res.writeHead(isScript ? 200 : 204, isScript ? { "Content-Type": MIME[".js"] } : {});
      res.end();
      return;
    }

    const redirect = matchRedirect(pathname, req.headers, config.redirects);
    if (redirect) {
      res.writeHead(redirect.status, { Location: redirect.destination });
      res.end();
      return;
    }

    let file = resolveFile(distDir, pathname);
    let status = 200;
    if (!file) {
      file = path.join(distDir, "404.html");
      status = 404;
    }

    const contentType = MIME[path.extname(file)] ?? "application/octet-stream";
    const headers = {
      ...headersFor(pathname, config.headers),
      "Content-Type": contentType,
    };

    fs.readFile(file, (err, raw) => {
      if (err) {
        res.writeHead(500, { "Content-Type": "text/plain" });
        res.end("serve-dist: read error");
        return;
      }
      let body = raw;
      const encoding = COMPRESSIBLE.test(contentType)
        ? negotiateEncoding(req.headers["accept-encoding"])
        : undefined;
      if (encoding) {
        const key = `${encoding}:${file}`;
        if (!cache.has(key)) cache.set(key, compress(raw, encoding));
        body = cache.get(key);
        headers["Content-Encoding"] = encoding;
        headers["Vary"] = "Accept-Encoding";
      }
      headers["Content-Length"] = body.length;
      res.writeHead(status, headers);
      res.end(req.method === "HEAD" ? undefined : body);
    });
  });
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--port") opts.port = Number(argv[++i]);
    else if (argv[i] === "--dir") opts.dir = argv[++i];
  }
  return opts;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const opts = parseArgs(process.argv.slice(2));
  const port = opts.port ?? Number(process.env.PORT ?? 4321);
  const distDir = path.resolve(projectRoot, opts.dir ?? process.env.DIST_DIR ?? "dist");

  if (!fs.existsSync(path.join(distDir, "index.html"))) {
    console.error(`serve-dist: ${distDir} has no index.html. Run \`pnpm build:prod\` first.`);
    process.exit(1);
  }

  createServer({ distDir, config: loadVercelConfig() }).listen(port, "127.0.0.1", () => {
    console.warn(`serve-dist: ${path.relative(projectRoot, distDir)}/ on http://127.0.0.1:${port}`);
  });
}
