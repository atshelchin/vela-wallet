/**
 * One signing surface, as a rule the build enforces (spec 077).
 *
 * A defect the owner reported was invisible to every existing test because it
 * was an absent prop. So it is pinned here, by reading the source.
 *
 * - **B-7** — "设置里的保存公钥到以太坊主网…和转账签名的体验差别很大". The
 *   landing was wired into the request WINDOW, and the backup's sheet is on the
 *   settings page, so the backup got nothing. A surface that mounts the sheet
 *   and forgets the receipt is the whole bug; that is what the first case here
 *   makes impossible to ship again.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '../../..');
const SRC = join(ROOT, 'src');

function walk(dir: string, out: string[] = []): string[] {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) walk(full, out);
		else out.push(full);
	}
	return out;
}

const svelteFiles = walk(SRC).filter((f) => f.endsWith('.svelte'));
const read = (f: string) => readFileSync(f, 'utf8');
const rel = (f: string) => relative(ROOT, f);

/**
 * The file with its comments removed.
 *
 * The wallet page EXPLAINS in a comment why the wiring lives in
 * `<SigningHost>`; without this the checks below would read that sentence as a
 * mount and fail on prose.
 */
const code = (f: string) =>
	read(f)
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/^\s*\/\/.*$/gm, '');

describe('every surface that mounts the signing sheet can show a landing', () => {
	it('passes `receipt` wherever `SigningHost` is mounted', () => {
		// The receipt is a PROP, so a surface can mount the sheet and silently
		// have no landing — which is exactly what the Ethereum backup did. The
		// sheet owns the landing (spec 077 FR-002); this is the rule that every
		// surface asks for it.
		const offenders: string[] = [];
		for (const file of svelteFiles) {
			const text = code(file);
			// The host's own definition, not a mount of it.
			if (file.endsWith('SigningHost.svelte')) continue;
			for (const tag of text.match(/<SigningHost[\s\S]*?\/>/g) ?? []) {
				if (!/receipt=\{/.test(tag)) offenders.push(rel(file));
			}
		}
		expect(offenders).toEqual([]);
	});

	it('mounts the sheet at all — at least the three surfaces that sign', () => {
		// A guard on the guard: if the regex above stopped matching anything, the
		// first case would pass by finding nothing.
		const mounts = svelteFiles.filter(
			(f) => !f.endsWith('SigningHost.svelte') && /<SigningHost/.test(code(f))
		);
		expect(mounts.length).toBeGreaterThanOrEqual(3);
	});
});
