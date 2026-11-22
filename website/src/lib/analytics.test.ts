import { describe, expect, it } from 'vitest';
import { ANALYTICS_TAG, countsVisitors } from './analytics.ts';

describe('visitor statistics', () => {
	it('counts the real site and its sandbox only', () => {
		expect(countsVisitors('https://sub3.dev')).toBe(true);
		expect(countsVisitors('https://sub3.dev/sandbox')).toBe(true);
		expect(countsVisitors('https://staging.sub3.dev/sandbox')).toBe(false);
		expect(countsVisitors('https://demo.sub3.dev/')).toBe(false);
		expect(countsVisitors('http://localhost:5317')).toBe(false);
	});

	it('is the tag Rybbit asks for', () => {
		expect(ANALYTICS_TAG).toBe(
			'<script src="https://tj.appsdata.org/api/script.js" data-site-id="d1b98320b26a" defer></script>'
		);
	});
});
