import { describe, expect, it } from 'vitest';
import * as links from './app-links';

describe('the web wallet link', () => {
	it('carries no campaign tags: the wallet counts nothing (spec 111 D10)', () => {
		const url = new URL(links.WEB_WALLET);
		expect(url.origin).toBe('https://wallet.getvela.app');
		expect(url.search).toBe('');
	});
});

describe('no store links (spec 111 D8)', () => {
	it('offers no App Store, Google Play or Chrome Web Store link', () => {
		expect(Object.keys(links).sort()).toEqual(['WEB_WALLET', 'rybbitEvent']);
		expect(JSON.stringify(links)).not.toMatch(/apps\.apple\.com|play\.google\.com|chromewebstore/);
	});
});
