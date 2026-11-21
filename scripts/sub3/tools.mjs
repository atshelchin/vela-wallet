// The outside code the sub3 scripts run, kept in a private directory and checked:
//
// - The directory (default ~/.cache/elume-sub3-tools, or SUB3_TOOLS) is created
//   with mode 0700 and refused if another user owns it or others can read or
//   write it: the scripts run code from it with a wallet key in the process.
// - npm packages are installed at exact versions with install scripts disabled,
//   from an environment with every key removed. npm checks each tarball's
//   integrity against the registry.
// - sub3's CLI is its published source, https://sub3.dev/examples/cli/sub3.mjs
//   (create-product.md: "the source is cli/sub3.mjs"; every site's /sub3.mjs is
//   that file with only its default network changed), run only if its SHA-256
//   is the pinned one below. After reviewing a new version, pin it here or pass
//   SUB3_CLI_SHA256.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

export const CLI_URL = 'https://sub3.dev/examples/cli/sub3.mjs';
/** sub3 CLI source as reviewed on 2026-11-20. */
export const CLI_SHA256 = 'da7890ed7c863fb91a04cef2ff6958744a142fbfd897380455987a3bb0ed5937';

const SECRET = /KEY|SECRET|TOKEN|PASSWORD/i;

/** The environment without anything that looks like a secret. */
export const withoutSecrets = (env = process.env) =>
	Object.fromEntries(Object.entries(env).filter(([name]) => !SECRET.test(name)));

/** The private tools directory, created or checked. */
export function toolsDir() {
	const dir = path.resolve(
		process.env.SUB3_TOOLS ?? path.join(homedir(), '.cache', 'elume-sub3-tools')
	);
	if (!existsSync(dir)) mkdirSync(dir, { recursive: true, mode: 0o700 });
	const stat = statSync(dir);
	if (!stat.isDirectory()) throw new Error(`${dir} is not a directory`);
	if (typeof process.getuid === 'function' && stat.uid !== process.getuid()) {
		throw new Error(`${dir} belongs to another user: refusing to run code from it`);
	}
	if (stat.mode & 0o077) {
		// Ours, but too open: close it rather than trust what is in it now.
		throw new Error(
			`${dir} is readable or writable by others (mode ${(stat.mode & 0o777).toString(8)}); chmod 700 it or delete it`
		);
	}
	return dir;
}

/** Installs exact package versions into the tools directory, without install scripts. */
export function install(dir, packages) {
	if (!existsSync(path.join(dir, 'package.json'))) {
		writeFileSync(path.join(dir, 'package.json'), '{"private":true,"type":"module"}\n', {
			mode: 0o600
		});
	}
	const missing = packages.filter((spec) => {
		const name = spec.slice(0, spec.lastIndexOf('@'));
		return !existsSync(path.join(dir, 'node_modules', name, 'package.json'));
	});
	if (!missing.length) return;
	execFileSync(
		'npm',
		['install', '--no-audit', '--no-fund', '--ignore-scripts', '--save-exact', ...missing],
		{
			cwd: dir,
			stdio: 'inherit',
			env: withoutSecrets()
		}
	);
}

/** sub3's CLI source, checked against the pinned SHA-256, written into the tools directory. */
export async function sub3Cli(dir) {
	const response = await fetch(CLI_URL);
	if (!response.ok) throw new Error(`${CLI_URL} answered ${response.status}`);
	const source = Buffer.from(await response.arrayBuffer());
	const digest = createHash('sha256').update(source).digest('hex');
	const expected = process.env.SUB3_CLI_SHA256 ?? CLI_SHA256;
	if (digest !== expected) {
		throw new Error(
			`sub3's CLI changed (sha256 ${digest}, pinned ${expected}). Review ${CLI_URL}, then pin the new hash (SUB3_CLI_SHA256).`
		);
	}
	const file = path.join(dir, 'sub3-cli.mjs');
	writeFileSync(file, source, { mode: 0o600 });
	chmodSync(file, 0o600);
	return file;
}
