import { describe, expect, it } from 'vitest';
import type { ExplainResult } from '#lib/account/types.ts';
import { cacheEntry, readCacheEntry } from './cache.ts';

const NOTHING = {
	explanation: { locale: 'en', lines: [], outcome: 'nothing_to_add' },
	evidence: [],
	charged: null
} as unknown as ExplainResult;

describe('the explanations kept this session', () => {
	it('keep whether the visitor asked: a nothing-to-add asked for is said again, not hidden', () => {
		expect(readCacheEntry(cacheEntry(NOTHING, true))).toEqual({ result: NOTHING, asked: true });
		expect(readCacheEntry(cacheEntry(NOTHING, false))?.asked).toBe(false);
	});
	it('read an entry kept before (the bare result) as not asked, and nothing as nothing', () => {
		expect(readCacheEntry(JSON.stringify(NOTHING))).toEqual({ result: NOTHING, asked: false });
		expect(readCacheEntry(null)).toBeNull();
		expect(readCacheEntry('{broken')).toBeNull();
	});
});
