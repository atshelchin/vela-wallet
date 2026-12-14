/**
 * The core's fixed value formats, in the page's words: a name's label, numbers grouped the same
 * way in every step and language, a provider's timestamp in the page's time convention.
 */
import { describe, expect, it } from 'vitest';
import { valueOf } from './values.ts';

const row = (title: string, value: string) =>
	({ label: title, coreTitle: title, value, detail: null }) as never;

describe('values', () => {
	it('a profile’s name has its label in Chinese', () => {
		expect(valueOf(row('profile', 'Name: DexRouter'), 'zh', 'zh-CN')).toBe('名称：DexRouter');
	});
	it('gas and byte counts are grouped in both languages, as the step’s digest groups them', () => {
		expect(valueOf(row('Gas used (simulated)', '227305'), 'zh', 'zh-CN')).toBe('227,305');
		expect(valueOf(row('Gas used (simulated)', '227305'), 'en', 'en')).toBe('227,305');
		expect(valueOf(row('Calldata', '2186 bytes'), 'zh', 'zh-CN')).toBe('2,186 字节');
		expect(valueOf(row('Calldata', '2186 bytes'), 'en', 'en')).toBe('2,186 bytes');
		// Nothing to change: the core's own text.
		expect(valueOf(row('Calldata', '164 bytes'), 'en', 'en')).toBeNull();
	});
	it('a first transaction: its block grouped, its time in the page’s zone, never raw ISO', () => {
		const v = 'First transaction: 0x4d90…1234 in block 25599885 (2026-07-24T03:23:47.000000Z)';
		expect(valueOf(row('profile', v), 'zh', 'zh-CN')).toBe(
			'首笔交易：区块 25,599,885 中的 0x4d90…1234，2026年7月24日 03:23（UTC）'
		);
		expect(valueOf(row('profile', v), 'en', 'en')).toBe(
			'First transaction: 0x4d90…1234 in block 25,599,885 (Jul 24, 2026, 03:23 UTC)'
		);
	});
	it('an age is said as when it was created', () => {
		expect(
			valueOf(
				row('age', 'Age: created 12 days (86400 blocks) before block 25599885'),
				'zh',
				'zh-CN'
			)
		).toBe('创建于区块 25,599,885 之前 12 天（86,400 个区块）');
	});
});
