import type { AstroIntegration } from "astro";
import fs from "node:fs";
import path from "node:path";

const MATHML_CORE_ELEMENTS = new Set([
  "math",
  "mrow",
  "mi",
  "mn",
  "mo",
  "ms",
  "mspace",
  "mtext",
  "mfrac",
  "msqrt",
  "mroot",
  "mstyle",
  "merror",
  "mpadded",
  "mphantom",
  "msub",
  "msup",
  "msubsup",
  "munder",
  "mover",
  "munderover",
  "mmultiscripts",
  "mtable",
  "mtr",
  "mtd",
  "maction",
  "annotation",
  "semantics",
]);

function listHtmlFiles(dirPath: string): string[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries.flatMap(entry => {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) return listHtmlFiles(fullPath);
    return entry.isFile() && entry.name.endsWith(".html") ? [fullPath] : [];
  });
}

/** Lowercased tag names used inside every <math>…</math> block of `html`. */
export function collectMathTagNames(html: string): string[] {
  // Linear indexOf scan (monotonic cursors). The previous global lazy
  // regex /<math[\s\S]*?<\/math>/gi rescanned to EOF for every unclosed
  // "<math" start — quadratic on pages whose raw-text content (e.g. a
  // <style> block in contributor MDX) contains literal "<math>" text
  // with no later "</math>" (security-audit run-1, measured). Semantics
  // match the non-greedy regex: first closer after each start wins, and
  // scanning resumes after it; an unclosed start ends the scan.
  const lower = html.toLowerCase();
  const names: string[] = [];
  let pos = 0;
  for (;;) {
    const start = lower.indexOf("<math", pos);
    if (start === -1) break;
    const closeStart = lower.indexOf("</math>", start);
    if (closeStart === -1) break;
    const closeEnd = closeStart + "</math>".length;
    const block = html.slice(start, closeEnd);
    for (const m of block.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9-]*)/g)) {
      names.push(m[1]!.toLowerCase());
    }
    pos = closeEnd;
  }
  return names;
}

export function validateMathMLIntegration(): AstroIntegration {
  return {
    name: "validate-mathml",
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        let outDirPath = dir.pathname;
        // Windows: file URL pathname like /C:/... -> C:/...
        const winMatch = /^\/([A-Z]:\/.*)/.exec(outDirPath);
        if (winMatch) outDirPath = winMatch[1]!;

        for (const fullPath of listHtmlFiles(outDirPath)) {
          const html = fs.readFileSync(fullPath, "utf-8");
          if (!html.includes("<math")) continue;
          for (const tag of collectMathTagNames(html)) {
            if (!MATHML_CORE_ELEMENTS.has(tag)) {
              logger.warn(
                `Non-MathML Core element detected in ${path.relative(outDirPath, fullPath)}: <${tag}>`
              );
            }
          }
        }
      },
    },
  };
}
