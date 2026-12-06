#!/usr/bin/env node
/**
 * Logo build-declaration generator (spec 111 B3, Appendix B).
 *
 * Source  <-  assets/logos/{chains,tokens}/*.png                     (repo root)
 * Output  ->  app-ios/scripts/logos-input.xcfilelist   (declared reads)
 *             app-ios/scripts/logos-output.xcfilelist  (declared writes)
 *
 * The core names a logo by its path under `assets/` (`logos/chains/eip155-1.png`,
 * `logos/tokens/USDC.png`, `MarkView.logo_asset`); the Xcode build phase
 * `Bundle logos` (`bundle-logos.sh`) copies each one into VelaWallet.app at the
 * same relative path, so `Marks` resolves the core's path against the bundle.
 * The repository keeps ONE copy of the logos, in assets/ — exactly as the
 * locale catalogs (`gen-catalog-filelists.mjs`).
 *
 * `--check` fails when either list would change, and when a logo PNG has been
 * copied under app-ios/ (the duplicate this arrangement exists to avoid).
 *
 * NEVER hand-edit the .xcfilelists — change assets/logos, rerun this.
 */

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const APP_ROOT = join(import.meta.dirname, '..');
const REPO_ROOT = join(APP_ROOT, '..');
const SOURCE_DIR = join(REPO_ROOT, 'assets');
const KINDS = ['logos/chains', 'logos/tokens'];
const INPUT_LIST = join(APP_ROOT, 'scripts', 'logos-input.xcfilelist');
const OUTPUT_LIST = join(APP_ROOT, 'scripts', 'logos-output.xcfilelist');

/** SRCROOT is app-ios/VelaWallet, so ../../ reaches the repo root. */
const INPUT_PREFIX = '$(SRCROOT)/../../assets';
const OUTPUT_PREFIX = '$(TARGET_BUILD_DIR)/$(UNLOCALIZED_RESOURCES_FOLDER_PATH)';

function logos() {
	const out = [];
	for (const kind of KINDS) {
		let entries;
		try {
			entries = readdirSync(join(SOURCE_DIR, kind));
		} catch {
			throw new Error(`logo folder not found: ${join(SOURCE_DIR, kind)}`);
		}
		for (const file of entries.filter((f) => f.endsWith('.png')).sort()) out.push(`${kind}/${file}`);
	}
	if (!out.length) throw new Error(`no logos under ${join(SOURCE_DIR, 'logos')}`);
	return out;
}

function render(prefix, files) {
	return `${files.map((f) => `${prefix}/${f}`).join('\n')}\n`;
}

function read(path) {
	try {
		return readFileSync(path, 'utf8');
	} catch {
		return null;
	}
}

/** A logo copied into app-ios: the second copy this build phase replaces. */
function trackedLogosUnderAppIos(files) {
	const names = new Set(files.map((f) => basename(f)));
	let tracked;
	try {
		tracked = execFileSync('git', ['ls-files', '--', 'app-ios'], { cwd: REPO_ROOT, encoding: 'utf8' });
	} catch {
		return [];
	}
	return tracked
		.split('\n')
		.filter((p) => names.has(basename(p)) && !p.includes('.xcassets/'))
		.sort();
}

function generate() {
	const files = logos();
	writeFileSync(INPUT_LIST, render(INPUT_PREFIX, files));
	writeFileSync(OUTPUT_LIST, render(OUTPUT_PREFIX, files));
	console.log(`wrote ${files.length} entries -> ${basename(INPUT_LIST)}, ${basename(OUTPUT_LIST)}`);
}

function check() {
	const files = logos();
	const drift = [];
	for (const [path, prefix] of [
		[INPUT_LIST, INPUT_PREFIX],
		[OUTPUT_LIST, OUTPUT_PREFIX]
	]) {
		const actual = read(path);
		if (actual === null) drift.push(`missing: ${basename(path)}`);
		else if (actual !== render(prefix, files)) drift.push(`stale:   ${basename(path)}`);
	}
	for (const path of trackedLogosUnderAppIos(files)) {
		drift.push(`tracked logo copy under app-ios (must not exist): ${path}`);
	}
	if (drift.length) {
		console.error(`logo declaration drift — run \`node app-ios/scripts/gen-logo-filelists.mjs\`:\n  ${drift.join('\n  ')}`);
		process.exit(1);
	}
	console.log(`logo file lists in sync (${files.length})`);
}

try {
	if (process.argv.includes('--check')) check();
	else generate();
} catch (error) {
	console.error(error instanceof Error ? error.message : String(error));
	process.exit(1);
}
