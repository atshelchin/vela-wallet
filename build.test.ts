import { describe, expect, test } from "bun:test";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, buildFiles, type BuildResult } from "./build.ts";
import { bytesToHex, sha256 } from "./src/core/index.ts";
import { base64Encode } from "./src/page/base64url.ts";
import { CSP } from "./src/page/html.ts";
import { pageVersion } from "./src/page/version.ts";

const ROOT = import.meta.dir;
const DEPLOY_CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; form-action 'none'";

const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const hex = (bytes: Uint8Array) => bytesToHex(sha256(bytes)).slice(2);

/** Every file under `dir`, relative path → bytes. */
function readTree(dir: string, prefix = ""): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>();
  for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    const path = `${prefix}${entry.name}`;
    if (entry.isDirectory()) {
      for (const [k, v] of readTree(dir, `${path}/`)) out.set(k, v);
    } else {
      out.set(path, new Uint8Array(readFileSync(join(dir, path))));
    }
  }
  return out;
}

let first: BuildResult;
const html = () => decode(first.files.get("sign.html")!);

describe("build", () => {
  test("builds", async () => {
    first = await buildFiles();
    expect(first.H).toMatch(/^[0-9a-f]{64}$/);
  });

  test("reproducible: a second build gives byte-identical files", async () => {
    const second = await buildFiles();
    expect([...second.files.keys()].sort()).toEqual([...first.files.keys()].sort());
    for (const [name, bytes] of first.files) {
      expect(`${name} ${hex(second.files.get(name)!)}`).toBe(`${name} ${hex(bytes)}`);
    }
  });

  test(
    "reproducible: a copy of the sources in another directory gives the same H",
    () => {
      const work = mkdtempSync(join(tmpdir(), "signthis-rebuild-"));
      try {
        for (const path of ["build.ts", "package.json", "tsconfig.json", "src"]) {
          cpSync(join(ROOT, path), join(work, path), { recursive: true, filter: (p) => !p.endsWith(".test.ts") });
        }
        const out = join(work, "out");
        const run = Bun.spawnSync([process.execPath, "run", join(work, "build.ts"), "--out", out], { cwd: work, stdout: "pipe", stderr: "pipe" });
        expect(run.exitCode).toBe(0);
        const tree = readTree(out);
        for (const [name, bytes] of first.files) {
          // releases.json carries the source commit, which a copy without .git does not have.
          if (name === "releases.json") continue;
          expect(`${name} ${hex(tree.get(name)!)}`).toBe(`${name} ${hex(bytes)}`);
        }
      } finally {
        rmSync(work, { recursive: true, force: true });
      }
    },
    30_000,
  );

  test("writes the tree DEPLOY.md §1 describes", async () => {
    const out = mkdtempSync(join(tmpdir(), "signthis-dist-"));
    try {
      const result = await build(out);
      const names = [...readTree(out).keys()].sort();
      expect(names).toEqual(
        [
          "_headers",
          "releases.json",
          "sign.html",
          result.js,
          result.css,
          `b/${result.H}/sign.html`,
          `b/${result.H}/${result.js}`,
          `b/${result.H}/${result.css}`,
        ].sort(),
      );
      expect(hex(new Uint8Array(readFileSync(join(out, "b", result.H, "sign.html"))))).toBe(result.H);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  test("file names carry the SHA-256 of their bytes; H is the SHA-256 of sign.html", () => {
    expect(first.js).toBe(`sign.${hex(first.files.get(first.js)!)}.js`);
    expect(first.css).toBe(`sign.${hex(first.files.get(first.css)!)}.css`);
    expect(first.H).toBe(hex(first.files.get("sign.html")!));
    expect(first.files.get(first.css)).toEqual(new Uint8Array(readFileSync(join(ROOT, "src/page/sign.css"))));
  });
});

describe("sign.html", () => {
  test("declares exactly the CSP of DEPLOY.md §1.1 in a <meta>", () => {
    expect(CSP).toBe(DEPLOY_CSP);
    const metas = [...html().matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g)];
    expect(metas.length).toBe(1);
    expect(metas[0]![1]).toBe(DEPLOY_CSP);
    // The policy comes before anything it governs.
    expect(html().indexOf("Content-Security-Policy")).toBeLessThan(html().indexOf("<link"));
  });

  test("loads the script and the stylesheet with SRI over their exact bytes", () => {
    const sri = (bytes: Uint8Array) => `sha256-${base64Encode(sha256(bytes))}`;
    expect(html()).toContain(`<script src="${first.js}" integrity="${sri(first.files.get(first.js)!)}" defer></script>`);
    expect(html()).toContain(`<link rel="stylesheet" href="${first.css}" integrity="${sri(first.files.get(first.css)!)}">`);
    // The SRI value agrees with an independent implementation.
    const independent = new Bun.CryptoHasher("sha256").update(first.files.get(first.js)!).digest("base64");
    expect(html()).toContain(`sha256-${independent}`);
  });

  test("no inline script, no inline style, no inline handler, no other subresource", () => {
    const doc = html();
    expect(doc.match(/<script/g)!.length).toBe(1);
    expect(doc).toMatch(/<script src="[^"]+" integrity="[^"]+" defer><\/script>/);
    expect(doc).not.toMatch(/<style/i);
    expect(doc).not.toMatch(/\sstyle=/i);
    expect(doc).not.toMatch(/\son[a-z]+=/i);
    expect(doc).not.toMatch(/<(img|iframe|object|embed|video|audio|source|base|form)\b/i);
    expect(doc.match(/<link/g)!.length).toBe(1);
    expect(doc).not.toMatch(/https?:/);
  });

  test("the page computes the same H from its own <script> and <link>", () => {
    const doc = html();
    const attr = (tag: string, name: string) => new RegExp(`<${tag}[^>]* ${name}="([^"]*)"`).exec(doc)![1]!;
    const fake = {
      querySelector(selector: string) {
        const tag = selector.includes("script") ? "script" : "link";
        return { getAttribute: (name: string) => attr(tag, name) };
      },
    };
    expect(pageVersion(fake)).toBe(`0x${first.H}`);
    expect(pageVersion({ querySelector: () => null })).toBeNull();
  });

  test("the script is not minified and names no machine path", () => {
    const js = decode(first.files.get(first.js)!);
    expect(js).toContain("// src/page/sign.ts");
    expect(js).toContain("// src/core/request.ts");
    expect(js.split("\n").length).toBeGreaterThan(1000);
    expect(js).not.toContain(ROOT);
    expect(js).not.toMatch(/\/(Users|home|Volumes|private|tmp)\//);
    // The dev harness is not part of the page.
    expect(js).not.toContain("dev/");
  });
});

describe("explainer (SPEC §4.1)", () => {
  test("the default explainer is compiled into the script", () => {
    const js = decode(first.files.get(first.js)!);
    expect(js).toContain('"https://elume.dev"');
    expect(js).not.toContain("SIGNTHIS_EXPLAINER");
  });

  test("another explainer gives another script and another H; only an https origin is accepted", async () => {
    const other = await buildFiles({ explainer: "https://explain.example" });
    expect(other.H).not.toBe(first.H);
    expect(decode(other.files.get(other.js)!)).toContain('"https://explain.example"');
    expect(decode(other.files.get(other.js)!)).not.toContain("elume");
    await expect(buildFiles({ explainer: "https://explain.example/path" })).rejects.toThrow("https origin");
    await expect(buildFiles({ explainer: "http://explain.example" })).rejects.toThrow("https origin");
  });
});

describe("_headers and releases.json", () => {
  test("frame-ancestors and X-Frame-Options on every path; immutable versions", () => {
    const headers = decode(first.files.get("_headers")!);
    const rules = headers.split(/\n(?=\/)/);
    const all = rules.find((r) => r.startsWith("/*\n"))!;
    expect(all).toContain("  Content-Security-Policy: frame-ancestors 'none'");
    expect(all).toContain("  X-Frame-Options: DENY");
    const versions = rules.find((r) => r.startsWith("/b/*\n"))!;
    expect(versions).toContain("  Cache-Control: public, max-age=31536000, immutable");
    // No Cross-Origin-Opener-Policy: it would cut window.opener, which the postMessage channel needs.
    expect(headers).not.toContain("Cross-Origin-Opener-Policy");
  });

  test("releases.json lists this version with its files", () => {
    const list = JSON.parse(decode(first.files.get("releases.json")!)) as { releases: Record<string, unknown>[] };
    const entry = list.releases.find((r) => r.H === first.H)!;
    expect(entry.files).toEqual(["sign.html", first.js, first.css]);
    expect(entry.revoked).toBe(false);
    expect(Object.keys(entry).sort()).toEqual(["H", "commit", "date", "dirty", "files", "revoked"]);
  });
});
