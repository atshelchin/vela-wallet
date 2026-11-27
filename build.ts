// Builds one version of the signing page (DEPLOY.md §1) and the site beside it:
// `bun run build.ts [--outdir <dir>] [--explainer <origin>] [--page-origin <origin>]`.
//
//   <out>/sign.html                 the page; H = SHA-256 of these bytes
//   <out>/sign.<sha256>.js          src/page/sign.ts bundled for the browser, not minified
//   <out>/sign.<sha256>.css         src/page/sign.css, byte for byte
//   <out>/b/<H>/                    the same three files: the content-addressed version
//   <out>/releases.json             every version: H, file names, source commit, date, revoked
//   <out>/_headers                  response headers a <meta> cannot set (frame-ancestors, …)
//   <out>/_redirects                "/" shows index.html on a host that serves every file at its exact path
//   <out>/index.html, developers.html, security.html, docs/, s/
//                                   the site: homepage, its two other pages, specification pages, its
//                                   own hashed files (src/site/build-site.ts)
//
// Reproducible: the output depends only on the source files and this Bun version. Nothing reads
// the clock or the machine; paths in the bundle are relative to the repository. The source commit
// and its date go into releases.json only, which is not part of H.
//
// --explainer sets the explainer of SPEC §4.1 (an https origin; default src/page/explainer.ts).
// It is compiled into the script, so a build with another explainer has another H.
//
// The site is built after the page, from its own sources, into other file names: it cannot change
// a byte of the page's three files or H (build.test.ts checks this). --page-origin tells the
// site's demo to open the signing page on another origin (for local testing); by default the demo
// opens <this site>/b/<H>/sign.html, the deployment of DEPLOY.md §1.2.

import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { bytesToHex, sha256 } from "./src/core/index.ts";
import { base64Encode } from "./src/page/base64url.ts";
import { DEFAULT_EXPLAINER, isExplainerOrigin } from "./src/page/explainer.ts";
import { signHtml } from "./src/page/html.ts";
import { buildSite } from "./src/site/build-site.ts";

const ROOT = import.meta.dir;

/** The Bun version DEPLOY.md §1.4 pins (package.json "packageManager"). */
export const PINNED_BUN = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).packageManager as string).replace(/^bun@/, "");

export interface Release {
  H: string;
  files: string[];
  commit: string | null;
  /** The working tree had changes not in `commit`. */
  dirty: boolean;
  date: string | null;
  revoked: boolean;
}

export interface BuildResult {
  H: string;
  js: string;
  css: string;
  files: Map<string, Uint8Array>;
}

const encoder = new TextEncoder();

function sri(bytes: Uint8Array): string {
  return `sha256-${base64Encode(sha256(bytes))}`;
}

function hex(bytes: Uint8Array): string {
  return bytesToHex(sha256(bytes)).slice(2);
}

export interface BuildOptions {
  /** The explainer's origin (SPEC §4.1). */
  explainer?: string;
  /** Build the site too (default true). The signing page's files are the same either way. */
  site?: boolean;
  /** Where the site's demo opens the signing page: "" (default) for the site's own origin. */
  pageOrigin?: string;
}

/** Bundles the page script: one file, browser target, no minification, no source map. */
async function bundle(options: BuildOptions): Promise<Uint8Array> {
  const explainer = options.explainer ?? DEFAULT_EXPLAINER;
  if (!isExplainerOrigin(explainer)) {
    throw new Error(`the explainer must be an https origin with no path: ${explainer}`);
  }
  const result = await Bun.build({
    entrypoints: [join(ROOT, "src/page/sign.ts")],
    root: ROOT,
    target: "browser",
    format: "iife",
    minify: false,
    sourcemap: "none",
    splitting: false,
    // explainer.ts reads this name; the build always sets it, so the address is visible in the script.
    define: { SIGNTHIS_EXPLAINER: JSON.stringify(explainer) },
  });
  if (!result.success || result.outputs.length !== 1) {
    throw new AggregateError(result.logs, "bundling src/page/sign.ts failed");
  }
  return new Uint8Array(await result.outputs[0]!.arrayBuffer());
}

function git(...args: string[]): string | null {
  try {
    const run = Bun.spawnSync(["git", ...args], { cwd: ROOT, stdout: "pipe", stderr: "ignore" });
    return run.exitCode === 0 ? run.stdout.toString().trim() : null;
  } catch {
    return null;
  }
}

/** The source commit of this build, read from git when there is one. */
function sourceInfo(): { commit: string | null; dirty: boolean; date: string | null } {
  const commit = git("rev-parse", "HEAD");
  if (commit === null) {
    return { commit: null, dirty: true, date: null };
  }
  return { commit, dirty: (git("status", "--porcelain") ?? "x") !== "", date: git("log", "-1", "--format=%cI", "HEAD") };
}

/**
 * releases.json: the versions listed in the repository's own releases.json (if any; that file is
 * where a version is marked revoked), with this build's version added when it is new.
 */
function releases(current: Release): string {
  const historyFile = join(ROOT, "releases.json");
  const history: Release[] = existsSync(historyFile) ? JSON.parse(readFileSync(historyFile, "utf8")).releases : [];
  const list = history.some((r) => r.H === current.H) ? history : [...history, current];
  return `${JSON.stringify({ releases: list }, null, 2)}\n`;
}

/** DEPLOY.md §1.2. Format: Cloudflare Pages / Netlify `_headers`. */
function headers(): string {
  return [
    "/*",
    "  Content-Security-Policy: frame-ancestors 'none'",
    "  X-Frame-Options: DENY",
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: no-referrer",
    "/b/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    // A requester fetches a version and checks its hash before opening it (DEPLOY.md §1.5).
    "  Access-Control-Allow-Origin: *",
    "/releases.json",
    "  Cache-Control: no-cache",
    "  Access-Control-Allow-Origin: *",
    // The site's own files are named by their hash, like a version.
    "/s/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
  ].join("\n");
}

/** Builds every output file in memory. */
export async function buildFiles(options: BuildOptions = {}): Promise<BuildResult> {
  const jsBytes = await bundle(options);
  const cssBytes = new Uint8Array(readFileSync(join(ROOT, "src/page/sign.css")));
  const js = `sign.${hex(jsBytes)}.js`;
  const css = `sign.${hex(cssBytes)}.css`;
  const htmlBytes = encoder.encode(signHtml({ js, jsIntegrity: sri(jsBytes), css, cssIntegrity: sri(cssBytes) }));
  const H = hex(htmlBytes);

  const files = new Map<string, Uint8Array>();
  for (const dir of ["", `b/${H}/`]) {
    files.set(`${dir}sign.html`, htmlBytes);
    files.set(`${dir}${js}`, jsBytes);
    files.set(`${dir}${css}`, cssBytes);
  }
  const source = sourceInfo();
  files.set("releases.json", encoder.encode(releases({ H, files: ["sign.html", js, css], ...source, revoked: false })));
  files.set("_headers", encoder.encode(headers()));
  if (options.site !== false) {
    // The page must be served at exactly …/sign.html (DEPLOY.md §1.2), so the host is set not to
    // rewrite .html paths; "/" then needs this one rule to show the homepage. 200: no redirect.
    files.set("_redirects", encoder.encode("/ /index.html 200\n"));
    for (const [name, bytes] of await buildSite({ root: ROOT, bun: PINNED_BUN, pageOrigin: options.pageOrigin, H })) {
      if (files.has(name)) throw new Error(`the site would overwrite ${name}`);
      files.set(name, bytes);
    }
  }
  return { H, js, css, files };
}

/** Builds into `outDir`, which is emptied first. */
export async function build(outDir: string, options: BuildOptions = {}): Promise<BuildResult> {
  const result = await buildFiles(options);
  rmSync(outDir, { recursive: true, force: true });
  for (const [name, bytes] of result.files) {
    const path = join(outDir, name);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, bytes);
  }
  return result;
}

if (import.meta.main) {
  if (Bun.version !== PINNED_BUN) {
    console.warn(`warning: Bun ${Bun.version} is not the pinned ${PINNED_BUN}; H may differ from a pinned build`);
  }
  const option = (...names: string[]): string | undefined => {
    const at = process.argv.findIndex((arg) => names.includes(arg));
    if (at === -1) return undefined;
    const value = process.argv[at + 1];
    if (value === undefined || value.startsWith("--")) throw new Error(`${process.argv[at]} needs a value`);
    return value;
  };
  // --out is the earlier name of --outdir.
  const outDir = option("--outdir", "--out") ?? join(ROOT, "dist");
  const result = await build(outDir, { explainer: option("--explainer"), pageOrigin: option("--page-origin") });
  for (const [name, bytes] of [...result.files].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`${String(bytes.length).padStart(8)}  ${name}`);
  }
  console.log(`H = ${result.H}`);
}
