#!/usr/bin/env node
/**
 * Renders every Mermaid diagram in docs/diagrams/*.mmd to docs/diagrams/png/<name>.png
 * using the Mermaid CLI, fetched on demand through npx (no project dependency is added).
 * The first run may download a headless Chromium for Puppeteer.
 *
 * Usage:
 *   pnpm docs:diagrams                 # render all diagrams
 *   pnpm docs:diagrams erd-full seq-*  # render selected diagrams (names or simple globs)
 *
 * Output size: mermaid-cli 12 removed the old `-w/--width` option. By default this script
 * disables Mermaid's `useMaxWidth`, so each diagram is rendered at its intrinsic size
 * (text stays legible however large the diagram is) on a white background.
 *
 * Environment:
 *   MERMAID_CLI_VERSION   override the pinned @mermaid-js/mermaid-cli version
 *   MERMAID_SCALE=2       Puppeteer scale factor (default 1; 2 gives sharper, larger PNGs)
 *   MERMAID_SIZE=1600     instead fit each PNG within this many pixels (largest side)
 *   MERMAID_NO_SANDBOX=1  launch Chromium with --no-sandbox (needed in some containers/CI)
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MERMAID_CLI_VERSION = process.env.MERMAID_CLI_VERSION ?? "12.2.0";
const BACKGROUND = "white";
const SCALE = process.env.MERMAID_SCALE ?? "1";
const SIZE = process.env.MERMAID_SIZE;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(root, "docs", "diagrams");
const outDir = path.join(srcDir, "png");

if (!existsSync(srcDir)) {
  console.error(`No diagram directory found at ${path.relative(root, srcDir)}`);
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

/** Converts a simple glob (only `*` wildcards) to a RegExp. */
function globToRegExp(pattern) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`);
}

const filters = process.argv.slice(2).map((p) => globToRegExp(p.replace(/\.mmd$/, "")));
const files = readdirSync(srcDir)
  .filter((f) => f.endsWith(".mmd"))
  .sort()
  .filter((f) => filters.length === 0 || filters.some((re) => re.test(f.replace(/\.mmd$/, ""))));

if (files.length === 0) {
  console.error("No matching .mmd files to render.");
  process.exit(1);
}

// Temporary config files (Mermaid config, optional Puppeteer config).
const tmp = mkdtempSync(path.join(tmpdir(), "voltmart-diagrams-"));
const natural = { useMaxWidth: false };
const mermaidConfig = path.join(tmp, "mermaid.json");
writeFileSync(
  mermaidConfig,
  JSON.stringify(
    SIZE
      ? {}
      : { flowchart: natural, sequence: natural, er: natural, class: natural, state: natural },
  ),
);
let puppeteerConfig = null;
if (process.env.MERMAID_NO_SANDBOX === "1" || process.env.MERMAID_NO_SANDBOX === "true") {
  puppeteerConfig = path.join(tmp, "puppeteer.json");
  writeFileSync(puppeteerConfig, JSON.stringify({ args: ["--no-sandbox", "--disable-setuid-sandbox"] }));
}

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const pkg = `@mermaid-js/mermaid-cli@${MERMAID_CLI_VERSION}`;
console.log(`Rendering ${files.length} diagram(s) with ${pkg} -> ${path.relative(root, outDir)}/`);

const failed = [];
for (const [i, file] of files.entries()) {
  const name = file.replace(/\.mmd$/, "");
  const input = path.join(srcDir, file);
  const output = path.join(outDir, `${name}.png`);
  const args = ["-y", pkg, "-i", input, "-o", output, "-b", BACKGROUND, "-c", mermaidConfig, "-s", SCALE, "-q"];
  if (SIZE) args.push("--size", SIZE);
  if (puppeteerConfig) args.push("-p", puppeteerConfig);

  process.stdout.write(`[${i + 1}/${files.length}] ${name} ... `);
  rmSync(output, { force: true });
  const result = spawnSync(npx, args, {
    cwd: root,
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  if (result.status === 0 && existsSync(output)) {
    console.log("ok");
  } else {
    console.log("FAILED");
    const detail = [result.error?.message, result.stderr, result.stdout].filter(Boolean).join("\n").trim();
    if (detail) console.error(detail.split("\n").map((l) => `    ${l}`).join("\n"));
    failed.push(name);
  }
}

rmSync(tmp, { recursive: true, force: true });

console.log(`\nRendered ${files.length - failed.length}/${files.length} diagram(s).`);
if (failed.length) {
  console.error(`Failed: ${failed.join(", ")}`);
  process.exit(1);
}
