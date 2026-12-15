import { describe, expect, test } from "bun:test";
import { appendFileSync, cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readExtensionArgs } from "./build-extension.ts";
import { build, buildFiles, type BuildResult, optionsOf, readArgs } from "./build.ts";
import { bytesToHex, sha256 } from "./src/core/index.ts";
import { base64Encode } from "./src/page/base64url.ts";
import { CSP } from "./src/page/html.ts";
import { pageVersion } from "./src/page/version.ts";
import { DEVELOPERS_CSP, DOC_CSP, homeCsp, SECURITY_CSP } from "./src/site/build-site.ts";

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

/** The signing page's own files: sign.html, its script and stylesheet, at the root and under b/<H>/. */
const pageFiles = (result: BuildResult) => [...result.files.keys()].filter((name) => /^(b\/[0-9a-f]{64}\/)?sign\./.test(name)).sort();

/** The sources a rebuild needs: the build, the sources, and the documents the site renders. */
function copySources(work: string): void {
  for (const path of ["build.ts", "package.json", "tsconfig.json", "src", ...readdirSync(ROOT).filter((n) => n.endsWith(".md"))]) {
    cpSync(join(ROOT, path), join(work, path), { recursive: true, filter: (p) => !p.endsWith(".test.ts") });
  }
}

function buildIn(work: string, ...args: string[]): Map<string, Uint8Array> {
  const out = join(work, "out");
  const run = Bun.spawnSync([process.execPath, "run", join(work, "build.ts"), "--outdir", out, ...args], { cwd: work, stdout: "pipe", stderr: "pipe" });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  return readTree(out);
}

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
        copySources(work);
        const tree = buildIn(work);
        expect([...tree.keys()].sort()).toEqual([...first.files.keys()].sort());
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
      const names = [...readTree(out).keys()].filter((n) => !/^(index\.html|developers\.html|security\.html|docs\/|s\/)/.test(n)).sort();
      expect(names).toEqual(
        [
          "_headers",
          "_redirects",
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

describe("one build (DEPLOY.md §1.6)", () => {
  test("the script holds nothing of a deployment's options: no list, no policy, no fixed rpId", () => {
    const js = decode(first.files.get(first.js)!);
    const absent = [
      "SIGNTHIS_DEPLOY",
      "DEPLOYMENT",
      "knownOrigins",
      "knownApps",
      "known: {",
      // the policy for the others, as the build wrote it: others: "warn" / others: "refuse"
      'others: "',
      '"warn"',
      "Others",
      "standing",
      "verdictOf",
      "unknown_requester",
      "wrong_host",
      "placeAllowed",
      "localhost\", \"127.0.0.1",
      "// src/page/deployment",
      // the words of a list: "not on this page's list", "the unknown requester"
      "this page's list",
      "unknown requester",
    ];
    // (Not toContain: on a failure it would print the whole script.)
    expect(absent.filter((text) => js.includes(text))).toEqual([]);
    // What replaces them is in it: the rule for the rpId and the line about who asks.
    expect(js).toContain("// src/page/rp-id.ts");
    expect(js).toContain("// src/page/asker.ts");
  });

  test("two builds into different directories give the same H and the same files", async () => {
    const a = mkdtempSync(join(tmpdir(), "signthis-one-a-"));
    const b = mkdtempSync(join(tmpdir(), "signthis-one-b-"));
    try {
      const one = await build(join(a, "out"), optionsOf(["--outdir", join(a, "out")]).options);
      const two = await build(join(b, "elsewhere"), optionsOf(["--outdir", join(b, "elsewhere"), "--no-site"]).options);
      expect(one.H).toBe(first.H);
      expect(two.H).toBe(one.H);
      for (const name of ["sign.html", one.js, one.css]) {
        const x = new Uint8Array(readFileSync(join(a, "out", "b", one.H, name)));
        const y = new Uint8Array(readFileSync(join(b, "elsewhere", "b", two.H, name)));
        expect(`${name} ${hex(y)}`).toBe(`${name} ${hex(x)}`);
      }
      expect(hex(new Uint8Array(readFileSync(join(b, "elsewhere", "b", two.H, "sign.html"))))).toBe(one.H);
    } finally {
      rmSync(a, { recursive: true, force: true });
      rmSync(b, { recursive: true, force: true });
    }
  });

  test("the command line takes no deployment option; the extension's takes none of the site's", () => {
    for (const flag of ["--profile", "--rp-id", "--known-origin", "--known-app", "--others", "--dev-localhost"]) {
      expect(() => readArgs([flag, "x"])).toThrow("unknown argument");
    }
    expect(readArgs(["--no-site", "--outdir", "x"]).has("--no-site")).toBe(true);
    expect(() => readArgs(["--outdir", "a", "--outdir", "b"])).toThrow("twice");
    expect(() => readArgs(["--outdir"])).toThrow("needs a value");
    expect(() => optionsOf(["--no-site", "--page-origin", "http://localhost:8791"])).toThrow("--no-site");
    for (const flag of ["--no-site", "--page-origin"]) {
      expect(() => readExtensionArgs([flag, "x"])).toThrow("not of the extension");
    }
    expect(() => readExtensionArgs(["--profile", "x"])).toThrow("unknown argument");
  });

  test("Vela's copy is deployed from the ordinary build output, the one signthis.dev's is", () => {
    expect(existsSync(join(ROOT, "deployments/getvela.json"))).toBe(false);
    const jsonc = (path: string) => JSON.parse(readFileSync(join(ROOT, path), "utf8").replace(/^\s*\/\/.*$/gm, ""));
    const vela = jsonc("deployments/getvela.wrangler.jsonc");
    const official = jsonc("wrangler.jsonc");
    expect(vela).toEqual({
      name: "signthis-getvela",
      compatibility_date: "2026-11-13",
      // Wrangler resolves it from the configuration's own folder: the repository's out/.
      assets: { directory: "../out", html_handling: "none", not_found_handling: "none" },
      routes: [{ pattern: "signthis.getvela.app", custom_domain: true }],
      workers_dev: false,
      preview_urls: false,
    });
    expect(join(ROOT, "deployments", vela.assets.directory)).toBe(join(ROOT, official.assets.directory));
    expect({ ...vela.assets, directory: "" }).toEqual({ ...official.assets, directory: "" });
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
    expect(versions).toContain("  Cache-Control: public, max-age=31536000, immutable, no-transform");
    // sign.html is asked for again each time: a copy changed on the way must not stay in a browser.
    const page = rules.find((r) => r.startsWith("/b/:version/sign.html\n"))!;
    expect(page).toContain("  ! Cache-Control");
    expect(page).toContain("  Cache-Control: no-cache, no-transform");
    expect(page).not.toContain("immutable");
    expect(rules.indexOf(page)).toBeGreaterThan(rules.indexOf(versions));
    // Every path forbids a network in front of the host to change the bytes it serves.
    for (const rule of rules) expect(rule).toContain("no-transform");
    // No Cross-Origin-Opener-Policy: it would cut window.opener, which the postMessage channel needs.
    expect(headers).not.toContain("Cross-Origin-Opener-Policy");
  });

  test("releases.json lists this version with its files", () => {
    const list = JSON.parse(decode(first.files.get("releases.json")!)) as { releases: Record<string, unknown>[] };
    const entry = list.releases.find((r) => r.H === first.H)!;
    expect(entry.files).toEqual(["sign.html", first.js, first.css]);
    expect(entry.revoked).toBe(false);
    expect(Object.keys(entry).sort()).toEqual(["H", "commit", "date", "dirty", "files", "protocol", "revoked"]);
    // This source implements SIGNTHIS-PROTOCOL-002 (DEPLOY.md §1.2): a release listed without
    // `protocol` implements -001, and every release from the first -002 one on names it.
    expect(entry.protocol).toBe("SIGNTHIS-PROTOCOL-002");
    const repo = (JSON.parse(readFileSync(join(import.meta.dir, "releases.json"), "utf8")) as { releases: Record<string, unknown>[] }).releases;
    const first002 = repo.findIndex((r) => r.protocol === "SIGNTHIS-PROTOCOL-002");
    expect(first002).toBeGreaterThan(-1);
    for (const [i, r] of repo.entries()) expect([r.H, r.protocol ?? "SIGNTHIS-PROTOCOL-001"]).toEqual([r.H, i < first002 ? "SIGNTHIS-PROTOCOL-001" : "SIGNTHIS-PROTOCOL-002"]);
  });
});

describe("the site beside the signing page", () => {
  const site = (name: string) => decode(first.files.get(name)!);
  const siteFiles = () => [...first.files.keys()].filter((n) => /^(index\.html|developers\.html|security\.html|docs\/|s\/)/.test(n));
  /** The pages drawn by the site's script, with their policy. */
  const scripted: Record<string, string> = { "index.html": homeCsp(), "developers.html": DEVELOPERS_CSP, "security.html": SECURITY_CSP };

  test("index.html, developers.html, security.html, the ten document pages, and the site's own hashed files", () => {
    const names = siteFiles();
    for (const page of Object.keys(scripted)) expect(names).toContain(page);
    expect(names.filter((n) => n.startsWith("docs/")).length).toBe(10);
    const own = names.filter((n) => n.startsWith("s/"));
    expect(own.map((n) => n.replace(/[0-9a-f]{64}/, "<sha256>")).sort()).toEqual(["s/mark.<sha256>.svg", "s/site.<sha256>.css", "s/site.<sha256>.js"]);
    for (const name of own) expect(name).toContain(hex(first.files.get(name)!));
  });

  test("H and the page's three files are the same with and without the site", async () => {
    const without = await buildFiles({ site: false });
    expect(without.H).toBe(first.H);
    expect(pageFiles(without)).toEqual(pageFiles(first));
    for (const name of pageFiles(first)) expect(hex(without.files.get(name)!)).toBe(hex(first.files.get(name)!));
    expect([...without.files.keys()].some((n) => /^(index\.html|developers\.html|security\.html|docs\/|s\/)/.test(n))).toBe(false);
  });

  test(
    "H does not move when the site's sources and the documents change",
    () => {
      const work = mkdtempSync(join(tmpdir(), "signthis-site-change-"));
      try {
        copySources(work);
        appendFileSync(join(work, "src/site/site.css"), "\n/* changed */\n");
        const en = join(work, "src/site/i18n/en.ts");
        writeFileSync(en, readFileSync(en, "utf8").replace('heroTry: "Sign one for real"', 'heroTry: "Sign one now"'));
        appendFileSync(join(work, "SPEC.md"), "\nOne more paragraph.\n");
        writeFileSync(join(work, "src/site/mark.svg"), readFileSync(join(work, "src/site/mark.svg"), "utf8").replace("#1b1a17", "#123456"));
        const tree = buildIn(work, "--page-origin", "http://localhost:8791");
        expect(hex(tree.get("sign.html")!)).toBe(first.H);
        for (const name of pageFiles(first)) expect(`${name} ${hex(tree.get(name)!)}`).toBe(`${name} ${hex(first.files.get(name)!)}`);
        // …while the site itself did change.
        expect(decode(tree.get("index.html")!)).not.toBe(site("index.html"));
        expect(decode(tree.get("docs/spec.html")!)).toContain("One more paragraph.");
      } finally {
        rmSync(work, { recursive: true, force: true });
      }
    },
    60_000,
  );

  test("the homepage, the developers page and the security page declare their own strict CSP, load only their own files, with SRI", () => {
    expect(homeCsp()).toBe("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'");
    expect(SECURITY_CSP).toBe(homeCsp());
    // The developers page fetches nothing.
    expect(DEVELOPERS_CSP).toBe("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'");
    const sri = (bytes: Uint8Array) => `sha256-${base64Encode(sha256(bytes))}`;
    const js = siteFiles().find((n) => n.endsWith(".js"))!;
    const css = siteFiles().find((n) => n.endsWith(".css"))!;
    for (const [name, csp] of Object.entries(scripted)) {
      const doc = site(name);
      const metas = [...doc.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g)];
      expect(metas.map((m) => m[1])).toEqual([csp]);
      expect(doc.indexOf("Content-Security-Policy")).toBeLessThan(doc.indexOf("<link"));
      expect(doc).toContain(`<script src="${js}" integrity="${sri(first.files.get(js)!)}" defer></script>`);
      expect(doc).toContain(`<link rel="stylesheet" href="${css}" integrity="${sri(first.files.get(css)!)}">`);
      expect(doc).toContain(`<body data-page="${name === "index.html" ? "home" : name.replace(".html", "")}">`);
    }
  });

  test("no inline script, style or handler; no subresource from anywhere else", () => {
    for (const name of siteFiles().filter((n) => n.endsWith(".html"))) {
      const doc = site(name);
      expect(doc.match(/<script/g)?.length ?? 0).toBe(name in scripted ? 1 : 0);
      expect(doc).not.toMatch(/<style/i);
      expect(doc).not.toMatch(/<[a-z][^>]*\sstyle=/i);
      expect(doc).not.toMatch(/<[a-z][^>]*\son[a-z]+=/i);
      expect(doc).not.toMatch(/<(iframe|object|embed|video|audio|source|base|form)\b/i);
      expect(doc).not.toMatch(/<(script|link|img)\b[^>]*(src|href)="(https?:)?\/\//);
      if (!(name in scripted)) {
        expect([...doc.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g)].map((m) => m[1])).toEqual([DOC_CSP]);
      }
    }
    expect(DOC_CSP).not.toContain("script-src");
  });

  test("the site's script is not minified and names no machine path; the DOM is built without HTML strings", () => {
    const js = site(siteFiles().find((n) => n.endsWith(".js"))!);
    expect(js).toContain("// src/site/site.ts");
    expect(js).not.toContain(ROOT);
    expect(js).not.toMatch(/\/(Users|home|Volumes|private|tmp)\//);
    // The dev harness is not part of the site (its logic is copied into src/requester/).
    expect(js.match(/^ {2}\/\/ dev\//m)).toBeNull();
    expect(js).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/);
    expect(js).not.toContain("SIGNTHIS_PAGE_ORIGIN");
  });

  test("--page-origin reaches the demo and connect-src only; a path or another scheme is refused", async () => {
    const other = await buildFiles({ pageOrigin: "http://localhost:8791" });
    expect(other.H).toBe(first.H);
    const doc = decode(other.files.get("index.html")!);
    expect(doc).toContain(`content="${homeCsp("http://localhost:8791")}"`);
    expect(homeCsp("http://localhost:8791")).toContain("connect-src 'self' http://localhost:8791;");
    const js = [...other.files.keys()].find((n) => n.startsWith("s/site.") && n.endsWith(".js"))!;
    expect(decode(other.files.get(js)!)).toContain('"http://localhost:8791"');
    await expect(buildFiles({ pageOrigin: "http://localhost:8791/b" })).rejects.toThrow("origin");
    await expect(buildFiles({ pageOrigin: "javascript:alert(1)" })).rejects.toThrow("origin");
  });

  test("_headers: the site's files are immutable; every rule for the page is unchanged", () => {
    const headers = decode(first.files.get("_headers")!);
    expect(headers).toBe(
      [
        "/*",
        "  Content-Security-Policy: frame-ancestors 'none'",
        "  X-Frame-Options: DENY",
        "  X-Content-Type-Options: nosniff",
        "  Referrer-Policy: no-referrer",
        "  Cache-Control: public, max-age=0, must-revalidate, no-transform",
        "/b/*",
        "  ! Cache-Control",
        "  Cache-Control: public, max-age=31536000, immutable, no-transform",
        "  Access-Control-Allow-Origin: *",
        "/b/:version/sign.html",
        "  ! Cache-Control",
        "  Cache-Control: no-cache, no-transform",
        "/releases.json",
        "  ! Cache-Control",
        "  Cache-Control: no-cache, no-transform",
        "  Access-Control-Allow-Origin: *",
        "/s/*",
        "  ! Cache-Control",
        "  Cache-Control: public, max-age=31536000, immutable, no-transform",
        "",
      ].join("\n"),
    );
  });
});
