/**
 * The web has two destinations (spec 111). One list — the tab bars and the
 * sidebars on every route read it, so a destination cannot come back on one
 * of them alone.
 */
import { describe, expect, it } from 'vitest';
import { WEB_DESTINATIONS } from './destinations';

describe('the web shell', () => {
	it('has the wallet and Settings, and nothing else', () => {
		expect(WEB_DESTINATIONS).toEqual(['wallet', 'settings']);
	});
});
