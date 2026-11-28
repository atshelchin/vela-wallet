// Builds one version of the signing page (DEPLOY.md §1) and the site beside it:
// `bun run build.ts [--outdir <dir>] [--explainer <origin>] [--page-origin <origin>]`,
// and a deployment's own version (DEPLOY.md §1.6):
// `bun run build.ts --profile <file.json> [--dev-localhost] [--no-site] [--outdir <dir>]`, or the
// same options one by one: `--rp-id <domain> --known-origin <origin>… --known-app <name>…
// --others refuse|warn`.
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
// A deployment's options (src/page/deployment.ts: the rpId, the known requesters and the policy for
// the others) are checked here and compiled into the script, so a deployment has its own H. Without
// them the script is byte for byte what it was before they existed. A profile is a JSON file with
// the keys rpId, knownOrigins, knownApps, others, explainer (and "about", text that is ignored); its
// releases.json lists the versions in <profile>.releases.json beside it, when there is one.
// --dev-localhost makes a development build (also runs on localhost; never deploy it).
// --no-site writes only what a deployment serves: b/<H>/, releases.json and _headers.
//
// The site is built after the page, from its own sources, into other file names: it cannot change
// a byte of the page's three files or H (build.test.ts checks this). --page-origin tells the
// site's demo to open the signing page on another origin (for local testing); by default the demo
// opens <this site>/b/<H>/sign.html, the deployment of DEPLOY.md §1.2.

import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { bytesToHex, sha256 } from "./src/core/index.ts";
import { base64Encode } from "./src/page/base64url.ts";
import type { Deployment } from "./src/page/deployment.ts";
import { type DeploymentInput, readDeployment } from "./src/page/deployment-check.ts";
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
  /** The deployment compiled in, as checked; null for a build without options. */
  deployment: Deployment | null;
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
  /** A deployment's options (DEPLOY.md §1.6), checked by readDeployment. Absent: none. */
  deployment?: DeploymentInput;
  /** Also write the page's three files at the root of the output, beside b/<H>/ (default true). */
  rootCopy?: boolean;
  /** The releases.json whose versions this one's lists (default: the repository's); null: none. */
  history?: string | null;
}

/** Bundles the page script: one file, browser target, no minification, no source map. */
async function bundle(options: BuildOptions, deployment: Deployment | null): Promise<Uint8Array> {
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
    define: {
      // explainer.ts reads this name; the build always sets it, so the address is visible in the script.
      SIGNTHIS_EXPLAINER: JSON.stringify(explainer),
      // deployment.ts: the flag every use of a deployment's options stands behind (false folds each
      // use back to the code as it was), and the options themselves, in the script for anyone to read.
      SIGNTHIS_DEPLOYED: deployment === null ? "false" : "true",
      SIGNTHIS_DEPLOYMENT: deployment === null ? "undefined" : JSON.stringify(deployment),
    },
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
function releases(current: Release, historyFile: string | null): string {
  const history: Release[] = historyFile !== null && existsSync(historyFile) ? JSON.parse(readFileSync(historyFile, "utf8")).releases : [];
  const list = history.some((r) => r.H === current.H) ? history : [...history, current];
  return `${JSON.stringify({ releases: list }, null, 2)}\n`;
}

/** DEPLOY.md §1.2. Format: Cloudflare Pages / Netlify `_headers`. */
function headers(site: boolean): string {
  return [
    "/*",
    "  Content-Security-Policy: frame-ancestors 'none'",
    "  X-Frame-Options: DENY",
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: no-referrer",
    // no-transform on every path: a network in front of the host must not change a byte (some add
    // a script to pages for their own statistics; the page's CSP stops it running, but the bytes
    // served would no longer be the bytes that were hashed).
    "  Cache-Control: public, max-age=0, must-revalidate, no-transform",
    "/b/*",
    "  ! Cache-Control",
    "  Cache-Control: public, max-age=31536000, immutable, no-transform",
    // A requester fetches a version and checks its hash before opening it (DEPLOY.md §1.5).
    "  Access-Control-Allow-Origin: *",
    "/releases.json",
    "  ! Cache-Control",
    "  Cache-Control: no-cache, no-transform",
    "  Access-Control-Allow-Origin: *",
    // The site's own files are named by their hash, like a version.
    ...(site ? ["/s/*", "  ! Cache-Control", "  Cache-Control: public, max-age=31536000, immutable, no-transform"] : []),
    "",
  ].join("\n");
}

/** Builds every output file in memory. */
export async function buildFiles(options: BuildOptions = {}): Promise<BuildResult> {
  const deployment = readDeployment(options.deployment ?? {});
  const jsBytes = await bundle(options, deployment);
  const cssBytes = new Uint8Array(readFileSync(join(ROOT, "src/page/sign.css")));
  const js = `sign.${hex(jsBytes)}.js`;
  const css = `sign.${hex(cssBytes)}.css`;
  const htmlBytes = encoder.encode(signHtml({ js, jsIntegrity: sri(jsBytes), css, cssIntegrity: sri(cssBytes) }));
  const H = hex(htmlBytes);

  const files = new Map<string, Uint8Array>();
  for (const dir of options.rootCopy === false ? [`b/${H}/`] : ["", `b/${H}/`]) {
    files.set(`${dir}sign.html`, htmlBytes);
    files.set(`${dir}${js}`, jsBytes);
    files.set(`${dir}${css}`, cssBytes);
  }
  const source = sourceInfo();
  const history = options.history === undefined ? join(ROOT, "releases.json") : options.history;
  files.set("releases.json", encoder.encode(releases({ H, files: ["sign.html", js, css], ...source, revoked: false }, history)));
  files.set("_headers", encoder.encode(headers(options.site !== false)));
  if (options.site !== false) {
    // The page must be served at exactly …/sign.html (DEPLOY.md §1.2), so the host is set not to
    // rewrite .html paths; "/" then needs this one rule to show the homepage. 200: no redirect.
    files.set("_redirects", encoder.encode("/ /index.html 200\n"));
    for (const [name, bytes] of await buildSite({ root: ROOT, bun: PINNED_BUN, pageOrigin: options.pageOrigin, H, rpId: deployment?.rpId ?? undefined })) {
      if (files.has(name)) throw new Error(`the site would overwrite ${name}`);
      files.set(name, bytes);
    }
  }
  return { H, js, css, files, deployment };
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

/** The keys a profile may hold (DEPLOY.md §1.6). */
const PROFILE_KEYS = ["about", "rpId", "knownOrigins", "knownApps", "others", "explainer"];

/** Reads a profile: a JSON object of the keys above, nothing else. */
export function readProfile(text: string): { deployment: DeploymentInput; explainer?: string } {
  const profile: unknown = JSON.parse(text);
  if (typeof profile !== "object" || profile === null || Array.isArray(profile)) throw new Error("a profile is a JSON object");
  for (const key of Object.keys(profile)) {
    if (!PROFILE_KEYS.includes(key)) throw new Error(`a profile has no key ${JSON.stringify(key)} (keys: ${PROFILE_KEYS.join(", ")})`);
  }
  const { rpId, knownOrigins, knownApps, others, explainer } = profile as Record<string, unknown>;
  if (explainer !== undefined && typeof explainer !== "string") throw new Error("the explainer must be a string");
  return { deployment: { rpId, knownOrigins, knownApps, others }, explainer };
}

/** The flags of the command line: each takes one value, unless it is a switch. */
const VALUE_FLAGS = ["--outdir", "--out", "--explainer", "--page-origin", "--profile", "--rp-id", "--known-origin", "--known-app", "--others"];
const SWITCHES = ["--dev-localhost", "--no-site"];

/** Reads the command line strictly: an unknown flag, or one without its value, stops the build. */
export function readArgs(argv: string[]): Map<string, string[]> {
  const args = new Map<string, string[]>();
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i]!;
    if (SWITCHES.includes(flag)) {
      args.set(flag, []);
    } else if (VALUE_FLAGS.includes(flag)) {
      const value = argv[++i];
      if (value === undefined || value.startsWith("--")) throw new Error(`${flag} needs a value`);
      args.set(flag, [...(args.get(flag) ?? []), value]);
    } else {
      throw new Error(`unknown argument: ${flag}`);
    }
  }
  for (const [flag, values] of args) {
    if (values.length > 1 && flag !== "--known-origin" && flag !== "--known-app") throw new Error(`${flag} is given twice`);
  }
  return args;
}

/** The build options and the output directory a command line asks for. */
export function optionsOf(argv: string[]): { outDir: string; options: BuildOptions } {
  const args = readArgs(argv);
  const one = (flag: string) => args.get(flag)?.[0];
  const outDir = one("--outdir") ?? one("--out") ?? join(ROOT, "dist");
  const site = !args.has("--no-site");
  const dev = args.has("--dev-localhost") ? true : undefined;
  if (!site && args.has("--page-origin")) throw new Error("--page-origin is for the site, which --no-site leaves out");
  const options: BuildOptions = { explainer: one("--explainer"), pageOrigin: one("--page-origin"), site, rootCopy: site };
  const profilePath = one("--profile");
  if (profilePath !== undefined) {
    for (const flag of ["--explainer", "--rp-id", "--known-origin", "--known-app", "--others"]) {
      if (args.has(flag)) throw new Error(`${flag} cannot be combined with --profile: the profile holds the whole deployment`);
    }
    const profile = readProfile(readFileSync(profilePath, "utf8"));
    options.explainer = profile.explainer;
    options.deployment = { ...profile.deployment, dev };
    options.history = profilePath.replace(/\.json$/, "") + ".releases.json";
  } else {
    options.deployment = { rpId: one("--rp-id"), knownOrigins: args.get("--known-origin"), knownApps: args.get("--known-app"), others: one("--others"), dev };
    // A deployment built from flags has no history of its own; without options, the repository's.
    if (readDeployment(options.deployment) !== null) options.history = null;
  }
  return { outDir, options };
}

if (import.meta.main) {
  if (Bun.version !== PINNED_BUN) {
    console.warn(`warning: Bun ${Bun.version} is not the pinned ${PINNED_BUN}; H may differ from a pinned build`);
  }
  const { outDir, options } = optionsOf(process.argv.slice(2));
  const result = await build(outDir, options);
  for (const [name, bytes] of [...result.files].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`${String(bytes.length).padStart(8)}  ${name}`);
  }
  if (result.deployment !== null) {
    console.log(`deployment: ${JSON.stringify(result.deployment)}`);
    if (result.deployment.dev) console.warn("warning: a development build (--dev-localhost): it also runs on localhost. Never deploy it.");
  }
  console.log(`H = ${result.H}`);
}
