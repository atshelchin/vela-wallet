/**
 * Spec 114 item 6: SignThis never serves a WebAuthn Related Origins list.
 *
 * New Vela passkeys have the rpId `signthis.getvela.app`. A file at
 * `https://signthis.getvela.app/.well-known/webauthn` listing another origin would let that
 * origin — the web wallet, say — ask those passkeys to sign without SignThis (WebAuthn Level 3,
 * Related Origin Requests; Chromium ≥ 128). So no deployment of this build may answer that path:
 * the build writes no such file and no rule that could produce one, and every deployment is
 * static files with no Worker code and no fallback page, so a path with no file is a 404.
 * The zone rule `vela_spec114_no_related_origins_signthis` (infra/cloudflare/getvela-zone-guard.json)
 * blocks the path at the edge too, in case a deploy ever adds one.
 */
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildFiles } from "../build.ts";

const ROOT = join(import.meta.dir, "..");

/** A JSONC file: comments stripped (none of these files has `//` inside a string). */
const jsonc = (path: string) =>
  JSON.parse(readFileSync(path, "utf8").replace(/^\s*\/\/.*$/gm, "")) as Record<string, unknown>;

describe("no Related Origins list (spec 114)", () => {
  test("the build writes no .well-known file, and no header or redirect rule names one", async () => {
    for (const options of [{}, { site: false }]) {
      const { files } = await buildFiles(options);
      const names = [...files.keys()];
      expect(names.length).toBeGreaterThan(3);
      expect(names.filter((n) => /(^|\/)\.well-known(\/|$)/.test(n))).toEqual([]);
      for (const rules of ["_headers", "_redirects"]) {
        const body = files.get(rules);
        if (body) expect(new TextDecoder().decode(body)).not.toMatch(/well-known|webauthn/i);
      }
    }
  });

  test("every deployment is static files with no Worker code and no fallback page", () => {
    const configs = [join(ROOT, "wrangler.jsonc"), ...readdirSync(join(ROOT, "deployments")).filter((n) => n.endsWith(".jsonc")).map((n) => join(ROOT, "deployments", n))];
    expect(configs.some((c) => c.endsWith("getvela.wrangler.jsonc"))).toBe(true);
    for (const config of configs) {
      const c = jsonc(config);
      expect(c.main, `${config}: no Worker code`).toBeUndefined();
      const assets = c.assets as Record<string, unknown>;
      // "none": a path with no file is a 404, never another page (a single-page fallback would
      // answer /.well-known/webauthn with a page of its own).
      expect(assets.not_found_handling, config).toBe("none");
      expect(assets.run_worker_first, config).toBeUndefined();
    }
  });
});
