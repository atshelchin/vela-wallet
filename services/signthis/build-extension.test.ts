import { describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildFiles, type BuildResult } from "./build.ts";
import { buildExtension, EXTENSION_CSP, type ExtensionBuild, extensionId, manifest, readKey, writeExtension } from "./build-extension.ts";
import { crc32, ICON_SIZES, parseMark, png, rasterize } from "./src/extension/icons.ts";
import { zip } from "./src/extension/zip.ts";
import { CSP } from "./src/page/html.ts";

const ROOT = import.meta.dir;
const hex = (bytes: Uint8Array) => new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

let web: BuildResult;
let ext: ExtensionBuild;
const manifestOf = (build: ExtensionBuild) => JSON.parse(decode(build.files.get("manifest.json")!)) as Record<string, unknown>;

describe("the extension package (DEPLOY.md §1.3)", () => {
  test("builds", async () => {
    web = await buildFiles({ site: false });
    ext = await buildExtension();
    expect(ext.H).toBe(web.H);
  });

  test("holds the web build's three files byte for byte, so H is the same", () => {
    for (const name of ["sign.html", web.js, web.css]) {
      expect(`${name} ${hex(ext.files.get(name)!)}`).toBe(`${name} ${hex(web.files.get(name)!)}`);
    }
    expect(hex(ext.files.get("sign.html")!)).toBe(web.H);
  });

  test("besides them only manifest.json and icons", () => {
    expect([...ext.files.keys()].sort()).toEqual(["icon128.png", "icon16.png", "icon32.png", "icon48.png", "manifest.json", "sign.html", web.css, web.js].sort());
    for (const name of ext.files.keys()) expect(name).toMatch(/^(sign\.html|sign\.[0-9a-f]{64}\.(js|css)|manifest\.json|icon(16|32|48|128)\.png)$/);
  });

  test("the manifest: exactly the keys decided on; no background, no content script, no remote host required", () => {
    const m = manifestOf(ext);
    expect(Object.keys(m).sort()).toEqual(
      ["action", "content_security_policy", "description", "icons", "manifest_version", "minimum_chrome_version", "name", "optional_host_permissions", "optional_permissions", "options_ui", "permissions", "version", "web_accessible_resources"].sort(),
    );
    expect(m.manifest_version).toBe(3);
    expect(m).not.toHaveProperty("background");
    expect(m).not.toHaveProperty("content_scripts");
    expect(m).not.toHaveProperty("host_permissions");
    expect(m).not.toHaveProperty("externally_connectable");
    expect(m.permissions).toEqual(["storage"]);
    // Native messaging (CHANNELS.md §5) is asked for on a click, never granted at install.
    expect(m.optional_permissions).toEqual(["nativeMessaging"]);
    expect(m.optional_host_permissions).toEqual(["https://*/*"]);
    expect(m.minimum_chrome_version).toBe("122");
  });

  test("only sign.html is web accessible; the toolbar icon and the options open it", () => {
    const m = manifestOf(ext) as { web_accessible_resources: unknown; action: Record<string, unknown>; options_ui: unknown };
    expect(m.web_accessible_resources).toEqual([{ resources: ["sign.html"], matches: ["<all_urls>"] }]);
    expect(m.action.default_popup).toBe("sign.html");
    expect(m.options_ui).toEqual({ page: "sign.html", open_in_tab: true });
  });

  test("the extension pages' policy is the page's own plus frame-ancestors 'none'", () => {
    const m = manifestOf(ext) as { content_security_policy: Record<string, string> };
    expect(m.content_security_policy).toEqual({ extension_pages: `${CSP}; frame-ancestors 'none'` });
    expect(EXTENSION_CSP).not.toMatch(/https?:|unsafe|wasm/);
    expect(decode(ext.files.get("sign.html")!)).toContain(`content="${CSP}"`);
  });

  test("every file the manifest names is in the package", () => {
    const m = manifestOf(ext) as { icons: Record<string, string>; action: { default_icon: Record<string, string> } };
    for (const name of [...Object.values(m.icons), ...Object.values(m.action.default_icon)]) expect(ext.files.has(name)).toBe(true);
  });

  test("reproducible: two builds give identical bytes, zip included", async () => {
    const second = await buildExtension();
    expect([...second.files.keys()].sort()).toEqual([...ext.files.keys()].sort());
    for (const [name, bytes] of ext.files) expect(`${name} ${hex(second.files.get(name)!)}`).toBe(`${name} ${hex(bytes)}`);
    expect(hex(second.zip)).toBe(hex(ext.zip));
  });

  test("writes extension/ and the zip, and the zip holds exactly the package", async () => {
    const out = mkdtempSync(join(tmpdir(), "signthis-extension-"));
    try {
      await writeExtension(out);
      expect(readdirSync(out).sort()).toEqual(["extension", "signthis-extension.zip"]);
      expect(readdirSync(join(out, "extension")).sort()).toEqual([...ext.files.keys()].sort());
      for (const [name, bytes] of ext.files) expect(hex(new Uint8Array(readFileSync(join(out, "extension", name))))).toBe(hex(bytes));
      const run = Bun.spawnSync(["unzip", "-Z1", join(out, "signthis-extension.zip")], { stdout: "pipe" });
      if (run.exitCode === 0) expect(run.stdout.toString().trim().split("\n").sort()).toEqual([...ext.files.keys()].sort());
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});

describe("the extension id", () => {
  /** The id by DEPLOY.md §1.3's rule, computed here on its own: SHA-256 of the key's bytes, first 16 bytes, 0–f as a–p. */
  const idByRule = (keyBase64: string) =>
    [...new Bun.CryptoHasher("sha256").update(Buffer.from(keyBase64, "base64")).digest("hex").slice(0, 32)].map((c) => "abcdefghijklmnop"[parseInt(c, 16)]).join("");

  /** A throwaway public key made for this test, as DEPLOY.md §1.3 makes one (RSA 2048, DER SubjectPublicKeyInfo). Its private key is dropped. */
  async function throwawayKey(): Promise<string> {
    const pair = await crypto.subtle.generateKey(
      { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
      true,
      ["sign", "verify"],
    );
    return Buffer.from(await crypto.subtle.exportKey("spki", pair.publicKey)).toString("base64");
  }

  test("the build function takes a key only when given one; without, Chrome would derive the id from the folder", () => {
    expect(ext.id).toBeNull();
    expect(manifestOf(ext)).not.toHaveProperty("key");
  });

  test("a key fixes the id: SHA-256 of the key bytes, first 16 bytes, in letters a–p; H does not change", async () => {
    const key = await throwawayKey();
    const keyed = await buildExtension({ key });
    expect(manifestOf(keyed).key).toBe(key);
    expect(keyed.id).toBe(extensionId(key));
    expect(keyed.id).toBe(idByRule(key));
    expect(keyed.id).toMatch(/^[a-p]{32}$/);
    expect(keyed.H).toBe(ext.H);
    // Another key, another id.
    expect(extensionId(await throwawayKey())).not.toBe(keyed.id);
  });

  test("this repository's extension.pub gives akjipodoldpmankbgdefhiljmfjeemhl, the id DEPLOY.md states", () => {
    const key = readKey(readFileSync(join(ROOT, "extension.pub"), "utf8"));
    expect(Buffer.from(key, "base64").subarray(0, 4).toString("hex")).toBe("30820122"); // an RSA 2048 SubjectPublicKeyInfo
    expect(extensionId(key)).toBe("akjipodoldpmankbgdefhiljmfjeemhl");
    expect(idByRule(key)).toBe("akjipodoldpmankbgdefhiljmfjeemhl");
    for (const doc of ["DEPLOY.md", "DEPLOY.zh.md"]) expect(readFileSync(join(ROOT, doc), "utf8")).toContain("`akjipodoldpmankbgdefhiljmfjeemhl`");
  });

  test("the commands of DEPLOY.md §1.3 make a key pair, an extension.pub the build reads, and print its id", () => {
    const deploy = readFileSync(join(ROOT, "DEPLOY.md"), "utf8");
    const block = /```sh\n(openssl genpkey[\s\S]*?)```/.exec(deploy)?.[1];
    expect(block).toBeDefined();
    if (Bun.spawnSync(["sh", "-c", "command -v openssl && command -v xxd"]).exitCode !== 0) return; // no openssl here: nothing to run
    const dir = mkdtempSync(join(tmpdir(), "signthis-key-"));
    try {
      const run = Bun.spawnSync(["sh", "-e", "-c", block!], { cwd: dir, stdout: "pipe", stderr: "pipe" });
      expect(run.stderr.toString()).not.toMatch(/error/i);
      expect(run.exitCode).toBe(0);
      expect(readdirSync(dir).sort()).toEqual(["extension-key.pem", "extension.pub"]);
      const key = readKey(readFileSync(join(dir, "extension.pub"), "utf8"));
      expect(run.stdout.toString().trim()).toBe(extensionId(key));
      expect(() => readKey(readFileSync(join(dir, "extension-key.pem"), "utf8"))).toThrow("private key");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("the command line reads extension.pub, puts it in the manifest and prints the id", () => {
    const out = mkdtempSync(join(tmpdir(), "signthis-extension-cli-"));
    try {
      const run = Bun.spawnSync(["bun", join(ROOT, "build-extension.ts"), "--outdir", out], { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
      expect(run.exitCode).toBe(0);
      expect(run.stdout.toString()).toContain("id = akjipodoldpmankbgdefhiljmfjeemhl  origin chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl");
      const m = JSON.parse(readFileSync(join(out, "extension", "manifest.json"), "utf8")) as { key: string };
      expect(m.key).toBe(readKey(readFileSync(join(ROOT, "extension.pub"), "utf8")));
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  test("a PEM public key is unwrapped; a private key is refused", async () => {
    const key = await throwawayKey();
    const pem = `-----BEGIN PUBLIC KEY-----\n${key.match(/.{1,64}/g)!.join("\n")}\n-----END PUBLIC KEY-----\n`;
    expect(readKey(pem)).toBe(key);
    expect(() => readKey(`-----BEGIN PRIVATE KEY-----\n${key}\n-----END PRIVATE KEY-----`)).toThrow("private key");
    expect(() => readKey("not base64!")).toThrow();
  });

  test("the version is 1 to 4 integers", () => {
    expect(() => manifest({ version: "1.0.0.0.0", key: null })).toThrow();
    expect(() => manifest({ version: "v1", key: null })).toThrow();
    expect((manifest({ version: "2.3", key: null }) as { version: string }).version).toBe("2.3");
  });
});

describe("icons and zip", () => {
  test("the icons are PNGs of their size, drawn from mark.svg", () => {
    for (const size of ICON_SIZES) {
      const bytes = ext.files.get(`icon${size}.png`)!;
      expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const view = new DataView(bytes.buffer, bytes.byteOffset);
      expect([view.getUint32(16), view.getUint32(20)]).toEqual([size, size]);
    }
    const mark = parseMark(readFileSync(join(ROOT, "src/site/mark.svg"), "utf8"));
    expect(mark.shapes.length).toBeGreaterThan(0);
  });

  test("the drawing: corners transparent, the middle opaque", () => {
    const mark = parseMark('<svg viewBox="0 0 10 10"><rect x="1" y="1" width="8" height="8" rx="2" fill="#ff0000"/></svg>');
    const rgba = rasterize(mark, 10);
    expect([...rgba.subarray(0, 4)]).toEqual([0, 0, 0, 0]);
    const mid = (5 * 10 + 5) * 4;
    expect([...rgba.subarray(mid, mid + 4)]).toEqual([255, 0, 0, 255]);
  });

  test("a shape the drawing does not know stops the build", () => {
    expect(() => parseMark('<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="2"/></svg>')).toThrow("circle");
    expect(() => parseMark('<svg viewBox="0 0 10 10"><path d="M1 1C2 2 3 3 4 4" fill="none" stroke="#000000" stroke-linecap="round"/></svg>')).toThrow();
    expect(() => parseMark('<svg viewBox="0 0 10 10"><rect width="1" height="1" fill="red"/></svg>')).toThrow("#rrggbb");
  });

  test("PNG and CRC-32 agree with independent decoders", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    const image = png(Uint8Array.from({ length: 2 * 2 * 4 }, (_, i) => i * 8), 2, 2);
    // Bun's zlib inflates the stored stream back to the filtered rows.
    const idat = image.subarray(8 + 25 + 8, image.length - 12 - 4);
    expect([...Bun.inflateSync(idat.subarray(2, idat.length - 4))]).toEqual([0, 0, 8, 16, 24, 32, 40, 48, 56, 0, 64, 72, 80, 88, 96, 104, 112, 120]);
  });

  test("the zip is the same for the same files in any order", () => {
    const a = zip(new Map([["b.txt", Uint8Array.of(1)], ["a.txt", Uint8Array.of(2, 3)]]));
    const b = zip(new Map([["a.txt", Uint8Array.of(2, 3)], ["b.txt", Uint8Array.of(1)]]));
    expect(hex(a)).toBe(hex(b));
    expect(() => zip(new Map([["../x", Uint8Array.of(1)]]))).toThrow();
  });
});
