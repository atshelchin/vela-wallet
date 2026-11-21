/**
 * Every static title and section heading the core can emit (its generated
 * CORE_TITLES) has a Chinese entry; dynamic patterns that have one fill in
 * the core's values untouched.
 */
import { describe, expect, it } from 'vitest';
import { CORE_TITLES } from '#lib/core/generated/titles/core-titles.ts';
import { coreTitle } from './index.ts';
import { zh } from './zh.ts';

describe('core titles', () => {
	const needed = CORE_TITLES.filter((t) => t.kind !== 'label' && !t.dynamic).map((t) => t.text);

	it('reads the core’s list', () => {
		expect(needed.length).toBeGreaterThan(100);
	});

	it('has a Chinese title for every static title and section', () => {
		expect(needed.filter((t) => !zh[t])).toEqual([]);
	});

	// Drift: the steps show every statement's label through these tables, so every title,
	// label and section the core can emit — static or a pattern — has a Chinese entry.
	it('has a Chinese entry for every title, label and section the core can emit', () => {
		expect(CORE_TITLES.filter((t) => !zh[t.text]).map((t) => `${t.kind}: ${t.text}`)).toEqual([]);
	});

	it('says a label in Chinese, and a contract section by its heading', () => {
		expect(coreTitle('Bytecode', 'zh', 'zh-CN')).toEqual({
			text: '字节码',
			original: false,
			lang: 'zh-CN'
		});
		expect(coreTitle('Call 2 value', 'zh', 'zh-CN').text).toBe('调用 2 的金额');
		expect(coreTitle('Called contract: 0xAbC on chain 1', 'zh', 'zh-CN').text).toBe(
			'被调用的合约：0xAbC（链 1）'
		);
		// A heading that is not a title of its own: the core's title, marked.
		expect(coreTitle('Something new: 0xAbC', 'zh', 'zh-CN').original).toBe(true);
	});

	it('translates only patterns the core has, with matching placeholders', () => {
		const dynamic = new Set(CORE_TITLES.filter((t) => t.dynamic).map((t) => t.text));
		// An English plural ending ("raw unit{}") has no place in Chinese: dropped on purpose.
		const dropped: Record<string, number[]> = {
			"{} {} ({} raw unit{}; decimals {} as the token's contract answers)": [3]
		};
		for (const [key, value] of Object.entries(zh)) {
			if (!key.includes('{}')) continue;
			expect(dynamic.has(key), key).toBe(true);
			const n = key.split('{}').length - 1;
			const used = new Set([...value.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1])));
			const want = [...Array(n).keys()].filter((i) => !dropped[key]?.includes(i));
			expect([...used].sort(), key).toEqual(want);
		}
	});

	it('fills a dynamic title with the core’s own values', () => {
		expect(coreTitle('DELEGATECALL to 0xAbC', 'zh', 'zh-CN').text).toBe('DELEGATECALL 到 0xAbC');
	});

	it('shows a title it does not know as the core’s English, marked', () => {
		expect(coreTitle('A title added tomorrow', 'zh', 'zh-CN')).toEqual({
			text: 'A title added tomorrow',
			original: true,
			lang: 'en'
		});
		expect(coreTitle('Upgradeable proxy', 'en', 'en').text).toBe('Upgradeable proxy');
	});

	it('a title whose leading value the core left empty reads in Chinese (send-eth)', () => {
		expect(coreTitle('plain transfer, by shape', 'zh', 'zh-CN')).toEqual({
			text: '普通转账（按形式判断）',
			original: false,
			lang: 'zh-CN'
		});
		expect(coreTitle('Call 2: plain transfer, by shape', 'zh', 'zh-CN').original).toBe(false);
	});
});
