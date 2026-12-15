/**
 * §35 (review 1-1): getvela.app's headers are one list. The static assets'
 * `_headers` `/*` block is exactly `SITE_HEADERS`; the Worker's responses get
 * the same from `applySiteHeaders`. And the privacy page says the wallet
 * collects no usage statistics (spec 111 D10) and sends no reports (D18).
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SITE_HEADERS, applySiteHeaders } from './security-headers';

function block(file: string, path: string): Record<string, string> {
	const lines = readFileSync(new URL(file, import.meta.url), 'utf8').split('\n');
	const start = lines.findIndex((l) => l.trim() === path);
	expect(start, `${path} in ${file}`).toBeGreaterThanOrEqual(0);
	const out: Record<string, string> = {};
	for (const line of lines.slice(start + 1)) {
		if (!/^\s+\S/.test(line)) break;
		const at = line.indexOf(':');
		out[line.slice(0, at).trim()] = line.slice(at + 1).trim();
	}
	return out;
}

describe('getvela.app headers', () => {
	it('the static rules are the one list', () => {
		expect(block('../../_headers', '/*')).toEqual(SITE_HEADERS);
	});

	it('deny passkeys, framing and web fonts on every response', () => {
		expect(SITE_HEADERS['Permissions-Policy']).toBe(
			'publickey-credentials-get=(), publickey-credentials-create=()'
		);
		expect(SITE_HEADERS['Content-Security-Policy']).toBe("frame-ancestors 'none'; font-src 'none'");
		expect(SITE_HEADERS['X-Frame-Options']).toBe('DENY');
		expect(SITE_HEADERS['X-Content-Type-Options']).toBe('nosniff');
	});

	it('applySiteHeaders sets the one list', () => {
		const bare = new Headers();
		applySiteHeaders(bare);
		expect(Object.fromEntries(bare)).toEqual(
			Object.fromEntries(Object.entries(SITE_HEADERS).map(([k, v]) => [k.toLowerCase(), v]))
		);
	});

	it('serves no Related Origins list for the passkeys (spec 113 N2)', () => {
		// `https://getvela.app/.well-known/webauthn` would let the origins it
		// lists use getvela.app's passkeys. The site has no such route or file;
		// the zone blocks the path as well (infra/cloudflare/getvela-zone-guard.json).
		for (const path of ['../routes/.well-known/webauthn', '../../static/.well-known/webauthn']) {
			expect(existsSync(new URL(path, import.meta.url)), path).toBe(false);
		}
	});
});

describe('the privacy page', () => {
	const page = readFileSync(
		new URL('../routes/privacy/+page.svelte', import.meta.url),
		'utf8'
	).replace(/\s+/g, ' ');

	it('says the wallet collects no usage statistics (spec 111 D10)', () => {
		expect(page).toContain('The web wallet collects no usage statistics');
		// The opt-in era's words are gone.
		expect(page).not.toContain('Share anonymous usage statistics');
		expect(page).not.toContain('only if you turn them on');
		expect(page).not.toContain('tj.appsdata.org/api/track');
	});

	it('says the wallet sends no reports (spec 111 D18)', () => {
		expect(page).toContain('The web wallet sends no bug or crash reports');
		expect(page).not.toMatch(/\/api\/bug/);
		expect(page).not.toContain('Cloudflare R2');
	});
});
