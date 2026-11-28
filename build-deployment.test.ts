import { describe, expect, test } from "bun:test";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readExtensionArgs } from "./build-extension.ts";
import { type BuildResult, buildFiles, optionsOf, readArgs, readProfile } from "./build.ts";
import { bytesToHex, sha256 } from "./src/core/index.ts";
import { DEPLOYMENT_WORDS } from "./src/page/deployment-words.ts";

// A deployment's own version (DEPLOY.md §1.6): its options are compiled in, so it has its own H;
// a build without them is byte for byte what it was before they existed.

const ROOT = import.meta.dir;
const PROFILE = join(ROOT, "deployments/getvela.json");
const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const hex = (bytes: Uint8Array) => bytesToHex(sha256(bytes)).slice(2);
const script = (result: BuildResult) => decode(result.files.get(`b/${result.H}/${result.js}`)!);
const profileBuild = (text: string, extra: string[] = []) => {
  const dir = mkdtempSync(join(tmpdir(), "signthis-profile-"));
  try {
    writeFileSync(join(dir, "p.json"), text);
    return buildFiles(optionsOf(["--profile", join(dir, "p.json"), "--no-site", ...extra]).options);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

let plain: BuildResult;
let plainSite: BuildResult;
let vela: BuildResult;

describe("a build without options", () => {
  test("builds", async () => {
    plain = await buildFiles({ site: false });
    plainSite = await buildFiles({});
    vela = await buildFiles(optionsOf(["--profile", PROFILE, "--no-site"]).options);
  });

  test("holds no byte of a deployment: not its modules, not its words", () => {
    const js = script(plain);
    const absent = [
      ...["deployment.ts", "deployment-view.ts", "deployment-words.ts", "deployment-check.ts"].map((module) => `// src/page/${module}`),
      "DEPLOYMENT",
      "unknown_requester",
      "wrong_host",
      ...Object.values(DEPLOYMENT_WORDS).flatMap((words) => [words.askerNoApp, words.refusedAsker, words.list.knownDestination]),
    ];
    // (Not toContain: on a failure it would print the whole script.)
    expect(absent.filter((text) => js.includes(text))).toEqual([]);
  });

  test("every use of the flag folds away and leaves nothing behind", () => {
    const js = script(plain);
    expect(js.includes("SIGNTHIS_")).toBe(false);
    expect(js.match(/\bif \(false\)|\bfalse \|\||\|\| false\b|\bfalse &&|\.\.\.\[\]/g)).toBeNull();
  });
});

describe("Vela's profile (deployments/getvela.json)", () => {
  test("its own H; the stylesheet and the page's template are the default build's", () => {
    expect(vela.H).not.toBe(plain.H);
    expect(vela.css).toBe(plain.css);
    expect(vela.deployment).toEqual({
      rpId: "getvela.app",
      known: { origins: ["chrome-extension://bjbdmnmpgcfkocfcfdocopkioacojkhl", "https://getvela.app", "https://signthis.getvela.app", "https://wallet.getvela.app"], apps: ["vela"], others: "warn" },
      dev: false,
    });
  });

  test("the options are in the script for anyone to read, and the explainer is the default", () => {
    const js = script(vela);
    const has = (text: string) => js.includes(text);
    expect(has('var DEPLOYMENT = { rpId: "getvela.app", known: { origins: ["chrome-extension://bjbdmnmpgcfkocfcfdocopkioacojkhl", "https://getvela.app", "https://signthis.getvela.app", "https://wallet.getvela.app"], apps: ["vela"], others: "warn" }, dev: false };')).toBe(true);
    expect(has('"https://elume.dev"')).toBe(true);
    expect(has("SIGNTHIS_")).toBe(false);
    expect(has(DEPLOYMENT_WORDS["zh-CN"].ackAsker)).toBe(true);
  });

  test("with the site: every page says it is getvela.app's own deployment, and the demo signs for getvela.app", async () => {
    const full = await buildFiles(optionsOf(["--profile", PROFILE]).options);
    // the site cannot change the page
    expect(full.H).toBe(vela.H);
    expect(decode(full.files.get("_redirects")!)).toBe("/ /index.html 200\n");
    for (const page of ["index.html", "developers.html", "security.html", "docs/deploy.html", "docs/deploy.zh.html"]) {
      const html = decode(full.files.get(page)!);
      expect(html).toContain('<p class="own-site">');
      expect(html).toContain("<code>getvela.app</code>");
      expect(html).toContain('<a href="https://signthis.dev/" translate="no">signthis.dev</a>');
    }
    const home = decode(full.files.get("index.html")!);
    expect(home).toContain("This is not the official SignThis site.");
    // the section about domains shows this rpId, not the official demo's corrected to "yours.example"
    expect(home).toContain("<mark>getvela.app</mark>");
    expect(home).not.toContain("yours.example");
    // the script knows the rpId the page was built for: the demo asks for it, not for the host name
    const script = decode(full.files.get([...full.files.keys()].find((n) => /^s\/site\.[0-9a-f]{64}\.js$/.test(n))!)!);
    expect(script).toContain('ownerOf("getvela.app", location.hostname)');
    // the official build says none of this
    const official = decode(plainSite.files.get("index.html")!);
    expect(official).not.toContain("own-site");
    expect(official).toContain("yours.example");
  }, 30_000);

  test("--no-site: only what the deployment serves", () => {
    expect([...vela.files.keys()].sort()).toEqual(["_headers", `b/${vela.H}/${vela.css}`, `b/${vela.H}/${vela.js}`, `b/${vela.H}/sign.html`, "releases.json"].sort());
    const headers = decode(vela.files.get("_headers")!);
    expect(headers).toContain("frame-ancestors 'none'");
    expect(headers).toContain("/b/*\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable, no-transform\n  Access-Control-Allow-Origin: *");
    expect(headers).not.toContain("/s/*");
    const releases = JSON.parse(decode(vela.files.get("releases.json")!)).releases as { H: string }[];
    expect(releases.map((r) => r.H)).toEqual([vela.H]);
  });

  test("reproducible: the same profile gives the same bytes; its order, spacing and \"about\" do not count", async () => {
    const again = await buildFiles(optionsOf(["--profile", PROFILE, "--no-site"]).options);
    for (const [name, bytes] of vela.files) if (name !== "releases.json") expect(`${name} ${hex(again.files.get(name)!)}`).toBe(`${name} ${hex(bytes)}`);
    const profile = JSON.parse(readFileSync(PROFILE, "utf8"));
    const shuffled = { others: profile.others, knownApps: profile.knownApps, knownOrigins: [...profile.knownOrigins].reverse(), rpId: profile.rpId, about: "other words" };
    expect((await profileBuild(JSON.stringify(shuffled))).H).toBe(vela.H);
  });

  test(
    "reproducible: a copy of the sources and the profile in another directory gives the same H",
    () => {
      const work = mkdtempSync(join(tmpdir(), "signthis-profile-rebuild-"));
      try {
        for (const path of ["build.ts", "package.json", "tsconfig.json", "src", "deployments", ...readdirSync(ROOT).filter((n) => n.endsWith(".md"))]) {
          cpSync(join(ROOT, path), join(work, path), { recursive: true, filter: (p) => !p.endsWith(".test.ts") });
        }
        const run = Bun.spawnSync([process.execPath, "run", "build.ts", "--profile", "deployments/getvela.json", "--outdir", join(work, "out-getvela")], { cwd: work, stdout: "pipe", stderr: "pipe" });
        expect(run.exitCode).toBe(0);
        expect(run.stdout.toString()).toContain(`H = ${vela.H}`);
        expect(hex(new Uint8Array(readFileSync(join(work, "out-getvela", "b", vela.H, "sign.html"))))).toBe(vela.H);
      } finally {
        rmSync(work, { recursive: true, force: true });
      }
    },
    30_000,
  );

  test("each option changes H: another policy, another list, a development build", async () => {
    const profile = JSON.parse(readFileSync(PROFILE, "utf8"));
    const refuse = await profileBuild(JSON.stringify({ ...profile, others: "refuse" }));
    const more = await profileBuild(JSON.stringify({ ...profile, knownApps: ["vela", "velatest"] }));
    const dev = await profileBuild(JSON.stringify(profile), ["--dev-localhost"]);
    const hs = new Set([plain.H, vela.H, refuse.H, more.H, dev.H]);
    expect(hs.size).toBe(5);
    expect(dev.deployment?.dev).toBe(true);
  });

  test("the wrangler configuration beside the profile serves the profile build, files only", () => {
    const text = readFileSync(join(ROOT, "deployments/getvela.wrangler.jsonc"), "utf8");
    const config = JSON.parse(text.replace(/^\s*\/\/.*$/gm, ""));
    expect(config).toEqual({
      name: "signthis-getvela",
      compatibility_date: "2026-11-13",
      // Wrangler resolves it from the configuration's own folder: the repository's out-getvela/.
      assets: { directory: "../out-getvela", html_handling: "none", not_found_handling: "none" },
      routes: [{ pattern: "signthis.getvela.app", custom_domain: true }],
      workers_dev: false,
      preview_urls: false,
    });
    expect(readFileSync(join(ROOT, ".gitignore"), "utf8").split("\n")).toContain("out-getvela");
  });
});

describe("the command line", () => {
  test("strict: an unknown flag, a missing value, a flag given twice", () => {
    expect(() => readArgs(["--rpid", "getvela.app"])).toThrow("unknown argument");
    expect(() => readArgs(["--rp-id"])).toThrow("needs a value");
    expect(() => readArgs(["--rp-id", "--no-site"])).toThrow("needs a value");
    expect(() => readArgs(["--others", "warn", "--others", "refuse"])).toThrow("twice");
    expect(readArgs(["--known-app", "a", "--known-app", "b"]).get("--known-app")).toEqual(["a", "b"]);
  });

  test("the options one by one are the profile's", async () => {
    const flags = optionsOf([
      "--rp-id", "getvela.app",
      "--known-origin", "https://wallet.getvela.app",
      "--known-origin", "https://getvela.app",
      "--known-origin", "https://signthis.getvela.app",
      "--known-origin", "chrome-extension://bjbdmnmpgcfkocfcfdocopkioacojkhl",
      "--known-app", "vela",
      "--others", "warn",
      "--no-site",
    ]);
    expect((await buildFiles(flags.options)).H).toBe(vela.H);
    // A deployment built from flags lists no earlier versions; a profile lists <profile>.releases.json.
    expect(flags.options.history).toBeNull();
    expect(optionsOf(["--profile", PROFILE]).options.history).toBe(join(ROOT, "deployments/getvela.releases.json"));
  });

  test("a profile holds the whole deployment: no other deployment flag beside it; only its own keys", () => {
    expect(() => optionsOf(["--profile", PROFILE, "--rp-id", "getvela.app"])).toThrow("cannot be combined");
    expect(() => optionsOf(["--profile", PROFILE, "--explainer", "https://explain.example"])).toThrow("cannot be combined");
    expect(() => readProfile('{"rpid": "getvela.app"}')).toThrow("no key");
    expect(() => readProfile("[]")).toThrow("JSON object");
    expect(readProfile('{"rpId": "getvela.app", "explainer": "https://explain.example"}')).toEqual({
      deployment: { rpId: "getvela.app", knownOrigins: undefined, knownApps: undefined, others: undefined },
      explainer: "https://explain.example",
    });
  });

  test("bad options stop the build", async () => {
    await expect(profileBuild('{"rpId": "GetVela.app"}')).rejects.toThrow("lowercase");
    await expect(profileBuild('{"rpId": "app"}')).rejects.toThrow("two labels");
    await expect(profileBuild('{"knownApps": ["vela"]}')).rejects.toThrow('"refuse" or "warn"');
    await expect(profileBuild('{"rpId": "getvela.app", "knownOrigins": ["http://localhost:8788"], "others": "warn"}')).rejects.toThrow("--dev-localhost");
    expect((await profileBuild('{"rpId": "getvela.app", "knownOrigins": ["http://localhost:8788"], "others": "warn"}', ["--dev-localhost"])).deployment?.dev).toBe(true);
  });

  test("the extension build takes none of a deployment's options", () => {
    for (const flag of ["--profile", "--rp-id", "--known-origin", "--known-app", "--others", "--dev-localhost", "--no-site"]) {
      expect(() => readExtensionArgs([flag, "x"])).toThrow("not of the extension");
    }
    expect(() => readExtensionArgs(["--bogus", "x"])).toThrow("unknown argument");
    expect(readExtensionArgs(["--version", "1.2.3"])("--version")).toBe("1.2.3");
  });
});
