import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * The files served to programs (spec 111 D16; whitepaper A.13), against the
 * production build in the local Worker: every address `llms.txt` lists answers
 * 200, unredirected, with the repository's file byte for byte.
 */

const REPO = join(import.meta.dirname, '../../..');

/** `- [title](https://getvela.app<path>): …` → the path and the repository file it must be. */
function listed(llms: string): string[] {
	return [...llms.matchAll(/\]\(https:\/\/getvela\.app(\/[^)]+)\): /g)].map((m) => m[1]);
}

const SOURCE: Record<string, string> = {
	'/whitepaper.md': 'app-web/getvela.app/src/content/docs/whitepaper.md',
	'/zh/whitepaper.md': 'app-web/getvela.app/src/content/docs/zh/whitepaper.md'
};
function sourceOf(path: string): string {
	if (SOURCE[path]) return SOURCE[path];
	const m =
		/^\/spec\/SIGNTHIS-PROTOCOL-001\/((SPEC|CHANNELS|DEPLOY|TOKENS|EXAMPLES)(\.zh)?\.md)$/.exec(
			path
		);
	if (m) return `services/signthis/${m[1]}`;
	return `docs${path}`;
}

test('llms.txt and every file it lists are served as committed', async ({ request }) => {
	const llms = await request.get('/llms.txt', { maxRedirects: 0 });
	expect(llms.status()).toBe(200);
	const paths = listed(await llms.text());
	expect(paths).toContain('/whitepaper.md');
	expect(paths).toContain('/spec/VELA-ACCOUNT-001/vectors.json');
	expect(paths.length).toBeGreaterThanOrEqual(18);
	for (const path of [...paths, '/llms-full.txt']) {
		const res = await request.get(path, { maxRedirects: 0 });
		expect(res.status(), path).toBe(200);
		if (path === '/llms-full.txt') {
			expect(await res.text()).toContain(
				readFileSync(join(REPO, SOURCE['/whitepaper.md']), 'utf8').trimEnd()
			);
			continue;
		}
		expect((await res.body()).equals(readFileSync(join(REPO, sourceOf(path)))), path).toBe(true);
		if (path.endsWith('.json'))
			expect(res.headers()['content-type'], path).toContain('application/json');
	}
});
