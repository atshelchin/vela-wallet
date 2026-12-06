import { describe, expect, it } from 'vitest';
import * as links from './app-links';
import { webWalletLink } from './app-links';

describe('webWalletLink', () => {
	it('tags the visit with this site and the place that linked it', () => {
		const url = new URL(webWalletLink('get-started-web'));
		expect(url.origin).toBe('https://wallet.getvela.app');
		expect(Object.fromEntries(url.searchParams)).toEqual({
			utm_source: 'getvela.app',
			utm_medium: 'site',
			utm_campaign: 'get-started-web'
		});
	});
});

describe('no store links (spec 111 D8)', () => {
	it('offers no App Store, Google Play or Chrome Web Store link', () => {
		expect(Object.keys(links).sort()).toEqual(['WEB_WALLET', 'rybbitEvent', 'webWalletLink']);
		expect(JSON.stringify(links)).not.toMatch(/apps\.apple\.com|play\.google\.com|chromewebstore/);
	});
});
