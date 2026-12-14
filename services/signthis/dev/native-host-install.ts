// DEV ONLY — installs dev/native-host.ts as the native messaging host dev.signthis.<app> into a
// throwaway browser profile, never into a person's own (DEPLOY.md §1.3):
//
//   bun dev/native-host-install.ts --profile <user data dir> --app <app> --scenario <file.json>
//                                  [--origin chrome-extension://<id>/]
//
// Chrome and Chromium look for hosts in <user data dir>/NativeMessagingHosts/, so a browser
// started with --user-data-dir=<dir> finds a host written there. The profile must be under the
// temporary directory: this script refuses any other place, the person's Chrome folders above all.
// It writes the manifest and a small shell script that starts the host with this Bun.

import { chmodSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/** The id of this repository's extension.pub (DEPLOY.md §1.3). */
export const EXTENSION_ORIGIN = "chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/";

/** True for a profile directory this script may write into: one under the temporary directory. */
export function isThrowaway(profile: string): boolean {
  const roots = ["/tmp", "/private/tmp", "/private/var/folders", tmpdir()].flatMap((r) => {
    try {
      return [r, realpathSync(r)];
    } catch {
      return [r];
    }
  });
  let path = resolve(profile);
  try {
    path = realpathSync(path);
  } catch {
    // Not there yet: judged by its path.
  }
  return roots.some((root) => path === root || path.startsWith(`${root}/`)) && !/NativeMessagingHosts|Google\/Chrome|google-chrome|Chromium/i.test(path);
}

export function hostManifest(app: string, path: string, origin: string = EXTENSION_ORIGIN): object {
  if (!/^[a-z0-9]{1,32}$/.test(app)) throw new Error(`not an app tag: ${app}`);
  return { name: `dev.signthis.${app}`, description: `SignThis test host for ${app}`, path, type: "stdio", allowed_origins: [origin] };
}

export function install(options: { profile: string; app: string; scenario: string; origin?: string }): { manifest: string; launcher: string } {
  if (!isThrowaway(options.profile)) throw new Error(`refused: ${options.profile} is not a throwaway profile under the temporary directory`);
  const dir = join(resolve(options.profile), "NativeMessagingHosts");
  mkdirSync(dir, { recursive: true });
  const launcher = join(dir, `dev.signthis.${options.app}.sh`);
  const host = join(import.meta.dir, "native-host.ts");
  writeFileSync(launcher, `#!/bin/sh\nexec ${JSON.stringify(process.execPath)} ${JSON.stringify(host)} --scenario ${JSON.stringify(resolve(options.scenario))} "$@"\n`);
  chmodSync(launcher, 0o755);
  const manifest = join(dir, `dev.signthis.${options.app}.json`);
  writeFileSync(manifest, `${JSON.stringify(hostManifest(options.app, launcher, options.origin), null, 2)}\n`);
  return { manifest, launcher };
}

if (import.meta.main) {
  const arg = (name: string) => {
    const at = process.argv.indexOf(name);
    return at > 0 ? process.argv[at + 1] : undefined;
  };
  const profile = arg("--profile");
  const app = arg("--app");
  const scenario = arg("--scenario");
  if (profile === undefined || app === undefined || scenario === undefined) {
    console.error("usage: bun dev/native-host-install.ts --profile <dir> --app <app> --scenario <file.json> [--origin <origin>]");
    process.exit(2);
  }
  const written = install({ profile, app, scenario, origin: arg("--origin") });
  console.log(written.manifest);
}
