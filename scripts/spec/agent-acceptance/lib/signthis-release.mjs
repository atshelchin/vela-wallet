// The SignThis release the harness serves, rebuilt from its own source commit exactly as
// services/signthis/dev/reproduce-releases.ts does (DEPLOY.md §1.4), and checked: the build's H
// must be the pinned H, or nothing is served. A second copy, with one byte-changing edit to
// sign.html, is the modified deployment.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RELEASE, ROOT, STATE } from './config.mjs';

export const sha256Hex = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** `<dir>/b/<H>/…`, `<dir>/releases.json`, `<dir>/_headers` for the genuine and the modified copy. */
export function releaseDirs() {
	return { genuine: join(STATE, 'signthis', 'genuine'), modified: join(STATE, 'signthis', 'modified') };
}

function treeOf(commit) {
	for (const folder of ['services/signthis/', '']) {
		try {
			execFileSync('git', ['cat-file', '-e', `${commit}:${folder}build.ts`], { cwd: ROOT, stdio: 'ignore' });
			return `${commit}:${folder}`;
		} catch {}
	}
	throw new Error(`SignThis commit ${commit} is not in this repository (fetch the full history)`);
}

/** Builds the release once (cached by H); returns the two directories. */
export function ensureRelease(log = console.log) {
	const dirs = releaseDirs();
	const H = RELEASE.H;
	const page = join(dirs.genuine, 'b', H, 'sign.html');
	if (!existsSync(page) || sha256Hex(readFileSync(page)) !== H) {
		log(`building SignThis ${H.slice(0, 8)}… from commit ${RELEASE.commit.slice(0, 7)} (bun)`);
		const work = mkdtempSync(join(tmpdir(), 'vela-agent-signthis-'));
		try {
			execFileSync('sh', ['-e', '-c', 'git archive --format=tar "$1" | tar -x -C "$2"', 'sh', treeOf(RELEASE.commit), work], { cwd: ROOT });
			const out = join(work, 'out');
			const printed = execFileSync('bun', ['run', 'build.ts', '--outdir', out, '--no-site'], { cwd: work, encoding: 'utf8' });
			const built = /^H = ([0-9a-f]{64})$/m.exec(printed)?.[1];
			if (built !== H) throw new Error(`the rebuilt page is ${built ?? 'nothing'}, not the pinned ${H}`);
			rmSync(dirs.genuine, { recursive: true, force: true });
			mkdirSync(dirs.genuine, { recursive: true });
			cpSync(out, dirs.genuine, { recursive: true });
		} finally {
			rmSync(work, { recursive: true, force: true });
		}
	}
	if (sha256Hex(readFileSync(page)) !== H) throw new Error('the genuine copy does not hash to its H');
	// The modified deployment: the same files, sign.html with one comment added. The page still runs
	// (its script and stylesheet are unchanged and still pass SRI) and still calls itself H: its
	// `signer.version` is a label (DEPLOY.md §1.2). Only fetching and hashing it tells.
	rmSync(dirs.modified, { recursive: true, force: true });
	cpSync(dirs.genuine, dirs.modified, { recursive: true });
	const modifiedPage = join(dirs.modified, 'b', H, 'sign.html');
	const html = readFileSync(modifiedPage, 'utf8');
	writeFileSync(modifiedPage, html.replace('</body>', '<!-- served by someone else -->\n</body>'));
	if (sha256Hex(readFileSync(modifiedPage)) === H) throw new Error('the modified copy still hashes to H');
	return dirs;
}
