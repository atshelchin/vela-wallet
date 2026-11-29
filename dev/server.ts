// DEV ONLY — `bun run dev`: serves dist/ (the signing page) and the requester harness on localhost.
//
//   http://localhost:8787/   dist/, with the response headers of dist/_headers applied
//   http://localhost:8788/   dev/requester.html, bundled by Bun's built-in HTML bundler
//   http://localhost:8788/airkeys-sim   dev/airkeys-sim.html, the AirKeys side (AirKeys PROTOCOL §9)
//   http://localhost:8788/camera-requester   dev/camera-requester.html, a requester on another device (CHANNELS.md §3.3)
//
// Two ports, so the harness is a different origin from the page, as a real requester is.
// The page's rpId is its host name: "localhost". The harness on localhost:8788 is a site of that
// rpId (CHANNELS.md §2.1); reached as 127.0.0.1:8788 it is another origin, and the page says so.
//
// SIGNTHIS_DIST=<dir> serves another build instead of dist/ (one built with --outdir <dir>).

import { existsSync, readFileSync, statSync } from "node:fs";
import { join, normalize, resolve } from "node:path";
import simulator from "./airkeys-sim.html";
import cameraRequester from "./camera-requester.html";
import harness from "./requester.html";

const ROOT = join(import.meta.dir, "..");
const DIST = process.env.SIGNTHIS_DIST === undefined ? join(ROOT, "dist") : resolve(process.env.SIGNTHIS_DIST);
const PAGE_PORT = Number(process.env.PAGE_PORT ?? 8787);
const HARNESS_PORT = Number(process.env.HARNESS_PORT ?? 8788);

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
};

/** Rules of a Cloudflare Pages / Netlify `_headers` file: a path pattern, then indented headers. */
function readHeaderRules(): { pattern: string; headers: [string, string | null][] }[] {
  const file = join(DIST, "_headers");
  if (!existsSync(file)) return [];
  const rules: { pattern: string; headers: [string, string | null][] }[] = [];
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (line.trim() === "") continue;
    if (!line.startsWith(" ")) {
      rules.push({ pattern: line.trim(), headers: [] });
    } else if (line.trim().startsWith("! ")) {
      // "! Name": a rule takes back a header an earlier, wider rule set (the build writes it so
      // that /b/* answers with one Cache-Control, not two).
      rules.at(-1)?.headers.push([line.trim().slice(2).trim(), null]);
    } else {
      const colon = line.indexOf(":");
      rules.at(-1)?.headers.push([line.slice(0, colon).trim(), line.slice(colon + 1).trim()]);
    }
  }
  return rules;
}

/** A pattern is a path, a path ending in `*` (any rest), or a path with `:name` for one segment. */
function matches(pattern: string, path: string): boolean {
  if (pattern.endsWith("*")) return path.startsWith(pattern.slice(0, -1));
  if (!pattern.includes(":")) return path === pattern;
  const want = pattern.split("/");
  const have = path.split("/");
  return want.length === have.length && want.every((part, i) => (part.startsWith(":") ? have[i] !== "" : part === have[i]));
}

Bun.serve({
  port: PAGE_PORT,
  hostname: "localhost",
  fetch(request) {
    const path = decodeURIComponent(new URL(request.url).pathname);
    const file = normalize(join(DIST, path));
    if (!file.startsWith(DIST) || !existsSync(file) || !statSync(file).isFile() || path.endsWith("/_headers")) {
      return new Response("not found", { status: 404 });
    }
    const headers = new Headers({ "Content-Type": TYPES[file.slice(file.lastIndexOf("."))] ?? "application/octet-stream" });
    // Read the rules on every request, so a rebuild needs no restart.
    for (const rule of readHeaderRules()) {
      if (matches(rule.pattern, path)) {
        for (const [name, value] of rule.headers) {
          if (value === null) headers.delete(name);
          else headers.append(name, value);
        }
      }
    }
    return new Response(Bun.file(file), { headers });
  },
});

Bun.serve({
  port: HARNESS_PORT,
  hostname: "localhost",
  development: true,
  routes: { "/": harness, "/airkeys-sim": simulator, "/camera-requester": cameraRequester },
});

console.log(`signing page:  http://localhost:${PAGE_PORT}/sign.html   (and /b/<H>/sign.html)   from ${DIST}`);
console.log(`harness:       http://localhost:${HARNESS_PORT}/`);
console.log(`AirKeys sim:   http://localhost:${HARNESS_PORT}/airkeys-sim`);
console.log(`camera:        http://localhost:${HARNESS_PORT}/camera-requester`);
