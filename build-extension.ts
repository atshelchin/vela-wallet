// Builds the Chrome extension package of the signing page (DEPLOY.md §1.3):
// `bun run build-extension.ts [--outdir <dir>] [--explainer <origin>] [--version <x.y.z>] [--key <base64>]`.
//
//   <out>/extension/sign.html              the web build's three files, byte for byte: the same H
//   <out>/extension/sign.<sha256>.js
//   <out>/extension/sign.<sha256>.css
//   <out>/extension/manifest.json          Manifest V3, below
//   <out>/extension/icon{16,32,48,128}.png drawn from src/site/mark.svg (src/extension/icons.ts)
//   <out>/signthis-extension.zip           the same files, for upload (src/extension/zip.ts)
//
// Nothing else: no background script, no content script, no remote code. The page itself finds
// out at run time that it runs in the extension (src/page/extension.ts).
//
// The manifest asks for as little as it can:
//   permissions                 "storage": the rpId setting (chrome.storage.local). No install warning.
//   optional_host_permissions   "https://*/*": so that the page can ask, on a click, for the one
//                               https://<rpId>/* Chrome requires before it lets an extension use a
//                               web rpId. Optional: nothing is granted at install.
//   optional_permissions        "nativeMessaging": so that the page can talk to a desktop app's host
//                               (CHANNELS.md §5), asked for on a click the first time an app uses it.
//                               Optional: nothing is granted at install.
//   web_accessible_resources    sign.html only, for every site: a requester opens it with
//                               window.open or a link. Its script and stylesheet need not be listed.
//   content_security_policy     the page's own policy plus frame-ancestors 'none': no site can
//                               frame it (a <meta> policy cannot say that).
//   action, options_ui          the toolbar icon and the extension's options both open sign.html.
//   key                         only with --key or a file extension.pub (DEPLOY.md §1.3): the public
//                               key that fixes the extension id for an unpacked install.
//
// The web build's options about the site (build.ts --no-site, --page-origin) do not apply here and
// stop this build: the package holds the page's three files only, the web build's byte for byte,
// and the extension's rpId is a setting the person chooses (DEPLOY.md §2).
//
// Reproducible: the same commit gives the same bytes (build-extension.test.ts checks this).
// `bun run build` empties dist/, extension included: build the extension after it.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildFiles, PINNED_BUN } from "./build.ts";
import { CSP } from "./src/page/html.ts";
import { icons } from "./src/extension/icons.ts";
import { zip } from "./src/extension/zip.ts";

const ROOT = import.meta.dir;

/** The policy of the extension's pages: sign.html's own, and no framing. */
export const EXTENSION_CSP = `${CSP}; frame-ancestors 'none'`;

/** The Chrome version that lets an extension page use a web rpId it holds host permission for. */
export const MINIMUM_CHROME = "122";

export interface ExtensionOptions {
  /** The explainer's origin (SPEC §4.1); must be the web build's for the same H. */
  explainer?: string;
  /** The manifest's version: one to four dot-separated integers. */
  version?: string;
  /** Base64 of the DER SubjectPublicKeyInfo whose hash is the extension id. */
  key?: string;
}

export interface ExtensionBuild {
  H: string;
  /** The package: file name → bytes. */
  files: Map<string, Uint8Array>;
  zip: Uint8Array;
  /** The extension id the key gives, or null without a key (Chrome then derives it from the folder). */
  id: string | null;
}

/** The extension id Chrome derives from a public key: SHA-256 of its bytes, first 16 bytes, in letters a–p. */
export function extensionId(keyBase64: string): string {
  const digest = new Bun.CryptoHasher("sha256").update(Buffer.from(keyBase64, "base64")).digest();
  return [...digest.subarray(0, 16)].map((b) => "abcdefghijklmnop"[b >> 4]! + "abcdefghijklmnop"[b & 15]!).join("");
}

/** A `key` value: base64 of a DER SubjectPublicKeyInfo, on one line. A PEM block is accepted and unwrapped. */
export function readKey(text: string): string {
  const body = text.replace(/-----(BEGIN|END) PUBLIC KEY-----/g, "").replace(/\s+/g, "");
  if (/PRIVATE/.test(text)) throw new Error("that is a private key: the package takes the public key only");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(body) || Buffer.from(body, "base64").length < 32) throw new Error("the key must be base64 of a public key (SubjectPublicKeyInfo)");
  return body;
}

export function manifest(options: { version: string; key: string | null }): object {
  if (!/^\d{1,9}(\.\d{1,9}){0,3}$/.test(options.version)) throw new Error(`the version must be 1 to 4 dot-separated integers: ${options.version}`);
  const icon = (sizes: readonly number[]) => Object.fromEntries(sizes.map((size) => [String(size), `icon${size}.png`]));
  return {
    manifest_version: 3,
    name: "SignThis",
    description: "See what you sign: a signing page for passkey smart accounts, fixed at install.",
    version: options.version,
    minimum_chrome_version: MINIMUM_CHROME,
    icons: icon([16, 32, 48, 128]),
    action: { default_title: "SignThis", default_icon: icon([16, 32]), default_popup: "sign.html" },
    options_ui: { page: "sign.html", open_in_tab: true },
    permissions: ["storage"],
    optional_permissions: ["nativeMessaging"],
    optional_host_permissions: ["https://*/*"],
    web_accessible_resources: [{ resources: ["sign.html"], matches: ["<all_urls>"] }],
    content_security_policy: { extension_pages: EXTENSION_CSP },
    ...(options.key === null ? {} : { key: options.key }),
  };
}

/** The web build's options about the site (build.ts): refused here. */
const WEB_FLAGS = ["--no-site", "--page-origin"];

/** Reads the command line strictly; returns the value of each flag given. */
export function readExtensionArgs(argv: string[]): (name: string) => string | undefined {
  const values = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i]!;
    if (WEB_FLAGS.includes(flag)) {
      throw new Error(`${flag} is an option of the web build (build.ts), not of the extension: the package holds the page's three files only, the web build's byte for byte (DEPLOY.md §1.3)`);
    }
    if (!["--outdir", "--explainer", "--version", "--key"].includes(flag)) throw new Error(`unknown argument: ${flag}`);
    const value = argv[++i];
    if (value === undefined || value.startsWith("--")) throw new Error(`${flag} needs a value`);
    if (values.has(flag)) throw new Error(`${flag} is given twice`);
    values.set(flag, value);
  }
  return (name) => values.get(name);
}

/** Builds the package in memory. */
export async function buildExtension(options: ExtensionOptions = {}): Promise<ExtensionBuild> {
  const web = await buildFiles({ explainer: options.explainer, site: false });
  const files = new Map<string, Uint8Array>();
  for (const name of ["sign.html", web.js, web.css]) files.set(name, web.files.get(name)!);
  for (const [name, bytes] of icons(readFileSync(join(ROOT, "src/site/mark.svg"), "utf8"))) files.set(name, bytes);
  const key = options.key === undefined ? null : readKey(options.key);
  files.set("manifest.json", new TextEncoder().encode(`${JSON.stringify(manifest({ version: options.version ?? "1.0.0", key }), null, 2)}\n`));
  return { H: web.H, files, zip: zip(files), id: key === null ? null : extensionId(key) };
}

/** Writes <outDir>/extension/ (emptied first) and <outDir>/signthis-extension.zip. */
export async function writeExtension(outDir: string, options: ExtensionOptions = {}): Promise<ExtensionBuild> {
  const result = await buildExtension(options);
  const dir = join(outDir, "extension");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const [name, bytes] of result.files) writeFileSync(join(dir, name), bytes);
  writeFileSync(join(outDir, "signthis-extension.zip"), result.zip);
  return result;
}

if (import.meta.main) {
  if (Bun.version !== PINNED_BUN) {
    console.warn(`warning: Bun ${Bun.version} is not the pinned ${PINNED_BUN}; H may differ from a pinned build`);
  }
  const option = readExtensionArgs(process.argv.slice(2));
  const keyFile = join(ROOT, "extension.pub");
  const key = option("--key") ?? (existsSync(keyFile) ? readFileSync(keyFile, "utf8") : undefined);
  const outDir = option("--outdir") ?? join(ROOT, "dist");
  const result = await writeExtension(outDir, { explainer: option("--explainer"), version: option("--version"), key });
  for (const [name, bytes] of [...result.files].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`${String(bytes.length).padStart(8)}  extension/${name}  ${new Bun.CryptoHasher("sha256").update(bytes).digest("hex")}`);
  }
  console.log(`${String(result.zip.length).padStart(8)}  signthis-extension.zip  ${new Bun.CryptoHasher("sha256").update(result.zip).digest("hex")}`);
  console.log(`H = ${result.H}`);
  console.log(result.id === null ? "id: none fixed (no key): Chrome derives it from the folder an unpacked copy is loaded from" : `id = ${result.id}  origin chrome-extension://${result.id}`);
}
