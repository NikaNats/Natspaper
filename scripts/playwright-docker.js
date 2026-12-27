#!/usr/bin/env node

/**
 * Run Playwright inside the same container image CI uses
 * =======================================================
 * The image tag is derived from the installed @playwright/test version, so
 * browser builds, system libraries and fonts match CI exactly. Use it for
 * WebKit/Mobile Safari on Windows or macOS, and always for visual baselines:
 * screenshots taken on a host OS never match the Linux CI renderer.
 *
 * The production server (scripts/serve-dist.js) runs inside the container via
 * the Playwright webServer config, so no host networking is needed.
 *
 *   node scripts/playwright-docker.js [playwright test args...]
 *   pnpm test:e2e:docker -- --project webkit
 *   pnpm test:visual:update
 */

import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { version } = require("@playwright/test/package.json");
const image = `mcr.microsoft.com/playwright:v${version}-noble`;

const args = [
  "run",
  "--rm",
  "--init",
  "--ipc=host",
  "-v",
  `${projectRoot}:/work`,
  "-w",
  "/work",
  "-e",
  "E2E_TARGET=prod",
  "-e",
  "CI",
];

// Keep files written to the bind mount owned by the host user on Linux/macOS.
if (typeof process.getuid === "function") {
  args.push("--user", `${process.getuid()}:${process.getgid()}`, "-e", "HOME=/tmp");
}

args.push(image, "npx", "playwright", "test", ...process.argv.slice(2));

console.warn(`playwright-docker: ${image}`);
const result = spawnSync("docker", args, { stdio: "inherit" });
if (result.error) {
  console.error(`playwright-docker: could not start docker (${result.error.message})`);
  process.exit(1);
}
process.exit(result.status ?? 1);
